/* A long lecture: does the app grow? (2 Jan 2027)
   A tablet with 4 GB gives a page some hundred megabytes. What is not let go after a page is turned, a stroke undone, a window closed adds up over three hours, and then Chrome closes the app in the middle of a
   sentence. So: the same pages again and again, with everything one does in a lecture, and after each lap the browser is told to tidy up and is asked what is left: memory of the program, elements, listeners,
   pictures lent out (blob addresses), surfaces to draw on and their points.
   The first lap fills what is kept on purpose (pages that wait, steps to undo). From the second lap on nothing may go on growing.
   Run: node tests/browser-run.mjs soak            LAPS=12 for an evening of it */
import { openTab, makeFixture, openNote, call, ev, sleep, kit, waitFor, penStroke, line, pinch, paperBox } from "./_browser.mjs";
const T = kit(), LAPS = Number(process.env.LAPS || 3), PAGES = Number(process.env.PAGES || 6), t = await openTab({ width: 876, height: 1300, dpr: 1, bars: true }), c = t.cdp;
await c.send("Page.addScriptToEvaluateOnNewDocument", { source: `(() => { const u = window.__urls = new Map(), mk = URL.createObjectURL.bind(URL), rv = URL.revokeObjectURL.bind(URL); URL.createObjectURL = b => { const a = mk(b); u.set(a, (b && b.size) || 0); return a; }; URL.revokeObjectURL = a => { u.delete(a); rv(a); };
  const cv = window.__cvs = new Set(), ce = Document.prototype.createElement; Document.prototype.createElement = function(n){ const e = ce.apply(this, arguments); if (/^canvas$/i.test(n)) cv.add(new WeakRef(e)); return e; }; })();` });
const fx = await makeFixture(c, { pages: PAGES, lines: 26 }); await openNote(c, fx, 0, { immerse: false }); await c.send("Performance.enable"); await c.send("HeapProfiler.enable");
/* half of the pages come out of a PDF, each a large picture with a file behind it; and the microphone listens all the time, as in a lecture */
const makePdf = n => { const o = [], add = s => o.push(s); add("<< /Type /Catalog /Pages 2 0 R >>"); add(`<< /Type /Pages /Kids [${Array.from({ length: n }, (_, i) => `${3 + i * 2} 0 R`).join(" ")}] /Count ${n} >>`);
  for (let i = 0; i < n; i++) { const q = Array.from({ length: 30 }, (_, k) => `BT /F1 11 Tf 40 ${780 - k * 24} Td (Sheet ${i + 1} line ${k} the quick brown fox jumps over the lazy dog) Tj ET`).join("\n"); add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${4 + i * 2} 0 R /Resources << /Font << /F1 ${3 + n * 2} 0 R >> >> >>`); add(`<< /Length ${q.length} >>\nstream\n${q}\nendstream`); }
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"); let s = "%PDF-1.4\n"; const at = []; o.forEach((b, i) => { at.push(s.length); s += `${i + 1} 0 obj\n${b}\nendobj\n`; }); const x = s.length;
  return s + `xref\n0 ${o.length + 1}\n0000000000 65535 f \n` + at.map(n => String(n).padStart(10, "0") + " 00000 n \n").join("") + `trailer << /Size ${o.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`; };
await call(c, async function(b){ const d = new DataTransfer(); d.items.add(new File([b], "lecture.pdf", { type: "application/pdf" })); const i = document.getElementById("ffFile"); i.files = d.files; i.dispatchEvent(new Event("change")); }, makePdf(PAGES));
await waitFor(c, `[...document.querySelectorAll("#ffDlg[open] .ffrow")].some(r => /As pages to write on/.test(r.textContent))`, "the PDF is read", 60000); await ev(c, `[...document.querySelectorAll("#ffDlg[open] .ffrow")].find(r => /As pages to write on/.test(r.textContent)).click(), true`);
await waitFor(c, `/pages are there/.test(document.getElementById("hint").textContent)`, "its pages are there", 90000); await sleep(800);
fx.pages = await call(c, async nb => MarginCore.sortPages(await MarginCore.notesIn(nb)).map(n => ({ id: n.id, pdf: /pdfpage/.test(n.html) })), fx.nbId); const own = fx.pages.filter(p => !p.pdf).slice(0, PAGES / 2), pdf = fx.pages.filter(p => p.pdf).slice(0, PAGES / 2); fx.pages = own.flatMap((p, i) => [p, pdf[i]]);
await ev(c, `(document.getElementById("recBtn").click(), true)`); await sleep(1500); const heard = () => ev(c, `document.getElementById("recBtn").textContent`); console.log("  the microphone: " + await heard() + "; " + pdf.length + " of " + fx.pages.length + " pages come out of a PDF");
const look = async () => {
  for (let i = 0; i < 3; i++) { await c.send("HeapProfiler.collectGarbage"); await sleep(250); }
  const m = Object.fromEntries((await c.send("Performance.getMetrics")).metrics.map(x => [x.name, x.value])), w = await call(c, function(){ let n = 0, px = 0; for (const r of window.__cvs){ const e = r.deref(); if (!e) window.__cvs.delete(r); else { n++; px += e.width * e.height; } } document.querySelectorAll("canvas").forEach(e => { px += 0; }); let b = 0; window.__urls.forEach(v => b += v); return { cvs: n, mpx: px / 1e6, urls: window.__urls.size, umb: b / 1048576, all: document.getElementsByTagName("*").length }; });
  return { mb: m.JSHeapUsedSize / 1048576, nodes: m.Nodes, ears: m.JSEventListeners, docs: m.Documents, ...w };
};
const to = async i => { await ev(c, `(location.hash = "#/nb/${fx.nbId}/note/${fx.pages[i].id}", true)`); await waitFor(c, `document.getElementById("body").dataset.noteId === ${JSON.stringify(fx.pages[i].id)}`, "page " + i); await sleep(260); };
const tap = id => ev(c, `(() => { const b = document.getElementById("${id}"); if (b && !b.disabled){ if (/^g(Undo|Redo)$/.test(b.id)){ const o = { bubbles: true, pointerId: 7, pointerType: "mouse" }; b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); } else b.click(); } return !!b; })()`), shut = () => ev(c, `document.querySelectorAll("dialog[open]").forEach(d => d.close()), true`);
const lap = async k => { for (let i = 0; i < PAGES; i++) {
  await to(i); const b = await paperBox(c), x = Math.round(b.l + b.w * .55), y = Math.round(b.t + b.h * .45);
  for (let s = 0; s < 4; s++) await penStroke(c, line(x + s * 22, y + (k % 5) * 30, x + s * 22 + 16, y + 14 + (k % 5) * 30, 10), { stepMs: 3 });
  await sleep(120); await tap("gUndo"); await tap("gUndo"); await tap("gRedo");
  if (i % 3 === 0) { await ev(c, `(() => { const b = document.getElementById("body"); b.focus(); const r = document.createRange(); r.selectNodeContents(b); r.collapse(false); const g = getSelection(); g.removeAllRanges(); g.addRange(r); return true; })()`); await c.send("Input.insertText", { text: " lap" + k }); await sleep(80); await ev(c, `document.activeElement.blur(), true`); }
  if (i % 3 === 1) { await pinch(c, { cx: x, cy: y, d0: 120, d1: 300, steps: 8 }); await sleep(500); await pinch(c, { cx: x, cy: y, d0: 300, d1: 120, steps: 8 }); await sleep(120); }
  if (i % 5 === 2) for (const id of ["setBtn", "switchBtn", "outlineBtn", "tagBtn"]) { await tap(id); await sleep(90); await shut(); await sleep(40); }
  if (i % 5 === 4) { await ev(c, `(location.hash = "#/home", true)`); await sleep(350); }
  await sleep(150);
} await to(0); await sleep(900); };
try {
  const all = []; console.log("  lap   program   elements   listeners   surfaces   points   lent out");
  for (let k = 0; k <= LAPS; k++) { await lap(k); const m = await look(); all.push(m); console.log(`  ${String(k).padStart(3)}  ${m.mb.toFixed(1).padStart(6)} MB  ${String(m.nodes).padStart(8)}  ${String(m.ears).padStart(9)}  ${String(m.cvs).padStart(8)}  ${m.mpx.toFixed(1).padStart(6)} M  ${String(m.urls).padStart(4)} (${m.umb.toFixed(1)} MB)`); }
  const a = all[1], z = all[all.length - 1], n = all.length - 2, per = f => (z[f] - a[f]) / n;
  T.eq("the memory of the program grows by less than 1.5 MB in a lap of " + PAGES + " pages", per("mb") < 1.5, per("mb").toFixed(2));
  T.eq("no elements are left behind (fewer than 150 in a lap)", per("nodes") < 150, per("nodes").toFixed(0)); T.eq("no listeners (fewer than 25)", per("ears") < 25, per("ears").toFixed(0));
  T.eq("no surfaces to draw on (at most three more than after the first lap)", z.cvs <= a.cvs + 3, [a.cvs, z.cvs]); T.eq("no pictures stay lent out", per("urls") < .5, per("urls").toFixed(1)); T.eq("the recording went on all the time", /Stop/.test(await heard()), await heard()); T.eq("one document only", z.docs <= a.docs, [a.docs, z.docs]);
} catch (e) { T.eq("the suite ran to its end", false, e && e.stack || e); } finally { await t.close(); }
T.done();
