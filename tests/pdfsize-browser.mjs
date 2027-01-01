/* A page of a PDF is as tall as its sheet (b257).

   "… add as seven separate pages of my notebook … the same size as the PDF pages" (his change 16). The pictures had the right shape, the pages had not: each was as long as every page of
   Margin, so under a sheet of A4 came a quarter of a page of lined paper, under a slide two thirds, and only then the next one. Since b257 such a page has a height of its own (`t` in its
   look): A4 ends where the sheet ends, a slide has half a page to write under it. Tried here: the heights; that pages from before keep theirs; that the finger goes from page to page without
   a jump and never sees a hole; the last page; handwriting at the foot, also what another device wrote below it.   Run: node tests/browser-run.mjs pdfsize */
import { openTab, openNote, call, ev, sleep, kit, penStroke, line, touchDrag } from "./_browser.mjs";
import { writeFileSync } from "node:fs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, D = +process.env.MARGIN_DPR || 1, SHOT = process.env.MARGIN_SHOT || process.env.SHOT || "";
const tab = await openTab({ width: W, height: H, dpr: D, bars: true }), cdp = tab.cdp;
const listen = () => ev(cdp, `window.__errs || (window.__errs = [], addEventListener("error", e => __errs.push(e.message)), addEventListener("unhandledrejection", e => __errs.push("promise: " + (e.reason && e.reason.message || e.reason)))); 1`), errs = () => ev(cdp, `(window.__errs || []).slice(0, 3)`); await listen();
const snap = async n => { if (SHOT) writeFileSync(`${SHOT}/pdfsize_${n}.png`, Buffer.from((await cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64")); };
const makePdf = (sizes, tag) => { const o = [], add = s => o.push(s), kids = sizes.map((_, i) => `${3 + i * 2} 0 R`).join(" ");
  add("<< /Type /Catalog /Pages 2 0 R >>"); add(`<< /Type /Pages /Kids [${kids}] /Count ${sizes.length} >>`);
  sizes.forEach(([w, h], i) => { const c = `BT /F1 20 Tf 40 ${h - 60} Td (${tag} sheet ${i + 1}) Tj ET 2 w 6 6 ${w - 12} ${h - 12} re S`; add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Contents ${4 + i * 2} 0 R /Resources << /Font << /F1 ${3 + sizes.length * 2} 0 R >> >> >>`); add(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`); });
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"); let s = "%PDF-1.4\n"; const at = []; o.forEach((b, i) => { at.push(s.length); s += `${i + 1} 0 obj\n${b}\nendobj\n`; }); const x = s.length;
  return s + `xref\n0 ${o.length + 1}\n0000000000 65535 f \n` + at.map(n => String(n).padStart(10, "0") + " 00000 n \n").join("") + `trailer << /Size ${o.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`; };
const A4 = [595, 842], SLIDE = [960, 540], rep = (a, n) => Array.from({ length: n }, () => a);
const fixture = () => call(cdp, async function(){ const C = MarginCore, nb = await C.createNotebook("__pdfsize " + Date.now(), "slate"), s1 = (await C.sectionsIn(nb.id))[0], first = (await C.notesIn(nb.id))[0]; await C.saveNote(first.id, { title: "S1P1", sectionId: s1.id, html: "<p>Typed words on the page before</p>" }); return { nbId: nb.id, pages: [{ id: first.id, n: 1 }] }; });
const open = async (fx, k) => { await openNote(cdp, fx, k, { immerse: false }); await listen(); await ev(cdp, `window.confirm = () => true; if (document.body.dataset.focus !== "1") document.getElementById("focusBtn").click(); 1`); await sleep(900); };
const until = async (js, ms = 9000) => { for (let t = 0; t < ms; t += 100){ const v = await ev(cdp, js); if (v) return v; await sleep(100); } return null; };
const bring = async (name, body) => { await call(cdp, function(name, body){ document.getElementById("hint").textContent = ""; const i = document.getElementById("anyFile"), d = new DataTransfer(); d.items.add(new File([body], name, { type: "application/pdf" })); i.files = d.files; i.dispatchEvent(new Event("change", { bubbles: true })); }, name, body);
  await until(`!!document.querySelector("#ffDlg[open] .ffrow")`); await call(cdp, function(){ [...document.querySelectorAll("#ffDlg .ffrow")].filter(x => x.querySelector("b").textContent.startsWith("As pages"))[0].click(); }); await until(`/(page is|pages are) there/.test(document.getElementById("hint").textContent) && document.querySelector("#body figure.pdfpage img") && document.querySelector("#body figure.pdfpage img").naturalWidth`); await sleep(900); };
const pages = nb => call(cdp, async nb => { const C = MarginCore; return C.sortPages(await C.notesIn(nb)).map((n, i) => ({ id: n.id, n: i + 1, title: n.title, pdf: /pdfpage/.test(n.html || ""), t: (n.look || {}).t || 0 })); }, nb);
/* the page in hand and its neighbours as they stand on the screen, in units of a page */
const now = () => call(cdp, function(){ const z = parseFloat(document.getElementById("paper").style.getPropertyValue("--z")) || 1, R = e => { if (!e || !e.getBoundingClientRect().height) return null; const r = e.getBoundingClientRect(); return { top: r.top, h: Math.round(r.height / z * 10) / 10, b: r.bottom }; }, s = document.getElementById("body").closest(".sheet"), f = s.querySelector("figure.pdfpage"), n = document.getElementById("nextPeek").hidden ? null : document.getElementById("nextPeekPage");
  return { id: document.getElementById("body").dataset.noteId, z, page: R(s), pic: R(f), next: R(n), nextPic: n && R(n.querySelector("figure.pdfpage")), gap: n ? Math.round((n.getBoundingClientRect().top - s.getBoundingClientRect().bottom) / z * 10) / 10 : null }; });
const zoom = async pct => { await call(cdp, function(pct){ const is = () => parseFloat(document.getElementById("zoomLabel").textContent) || 100, b = k => document.getElementById(k); for (let i = 0; i < 80 && is() < pct - 3; i++) b("zoomIn").click(); for (let i = 0; i < 80 && is() > pct + 3; i++) b("zoomOut").click(); }, pct); await sleep(700); };
const top = async () => { await call(cdp, function(){ const p = document.getElementById("paper"), s = document.getElementById("body").closest(".sheet").getBoundingClientRect(); p.scrollTop += s.top - p.getBoundingClientRect().top; }); await sleep(500); };
/* watched frame by frame while the finger pulls: every picture that is there in two frames has moved as far as every other one, and no more than a finger can; and nothing but paper (or the line between two pages) in the middle of the screen */
const watch = last => call(cdp, function(last){ const R = window.__w = { on: true, n: 0, jumps: [], holes: [], last: {}, turned: [], sum: 0 }, p = document.getElementById("paper"); (function f(){ if (!R.on) return; R.n++; const b = p.getBoundingClientRect(), now = {}, id = document.getElementById("body").dataset.noteId; if (R.turned[R.turned.length - 1] !== id) R.turned.push(id);
  for (const g of p.querySelectorAll("figure.pdfpage[data-img]")){ const r = g.getBoundingClientRect(); if (r.bottom > b.top - 300 && r.top < b.bottom + 300 && r.height > 50) now[g.getAttribute("data-img")] = r.top; }
  const d = Object.keys(now).filter(k => k in R.last).map(k => now[k] - R.last[k]); if (d.length){ const lo = Math.min(...d), hi = Math.max(...d); if (hi - lo > 1.6) R.jumps.push([R.n, "apart", lo, hi]); if (Math.max(Math.abs(lo), Math.abs(hi)) > 190) R.jumps.push([R.n, "far", lo, hi]); R.sum += Math.abs(lo); } R.last = now;
  const boxes = [document.getElementById("body").closest(".sheet"), document.getElementById("prevPeekPage"), document.getElementById("nextPeekPage")].filter(e => e && e.offsetParent !== null).map(e => e.getBoundingClientRect()).filter(r => r.height > 30), x = b.top + b.height * .5, edges = [b.top + 4, x, b.bottom - 4];
  edges.forEach((y, i) => { if (!(i && id === last) && !boxes.some(r => r.top <= y + 30 && r.bottom >= y - 30)) R.holes.push([R.n, ["top", "middle", "foot"][i], id]); }); requestAnimationFrame(f); })(); }, last);          /* last: under the last page there is nothing, that is no hole */
const watched = () => ev(cdp, `(function(){ var R = __w; R.on = false; return { frames: R.n, turned: R.turned, jumps: R.jumps.slice(0, 4), nj: R.jumps.length, holes: R.holes.slice(0, 4), nh: R.holes.length, way: Math.round(R.sum) }; })()`);
/* stops in time: a pull below the last page would add one */
const pull = async (up, n, end) => { for (let i = 0; i < n; i++){ const a = await now(); if (end && a.id === end && (up ? a.page.b < H * 1.5 : a.page.top > H * .1)) break; await touchDrag(cdp, { x: W / 2, y0: up ? H * .78 : H * .34, y1: up ? H * .34 : H * .78, steps: 16, lift: true }); await sleep(320); } await sleep(700); };
const near = (a, b, e = 3) => a != null && Math.abs(a - b) <= e;
try {
  let fx = await fixture(); await open(fx, 0); await bring("paper.pdf", makePdf(rep(A4, 4), "Paper")); let p = await pages(fx.nbId), a = await now(); await snap("a4");
  T.head("a PDF of four sheets of A4:"); console.log("  " + JSON.stringify(a));
  T.eq("the page is as tall as the sheet and one line more", a.pic && near(a.pic.h, 792 * 842 / 595 + 2) && near(a.page.h, a.pic.h + 28), a); T.eq("the next sheet begins right below it", a.next && a.nextPic && (a.nextPic.top - a.pic.b) / a.z < 60, a.nextPic && (a.nextPic.top - a.pic.b) / a.z); T.eq("the one below is as tall before it is in hand", a.next && near(a.next.h, a.page.h, 1), [a.next, a.page]);
  await open({ nbId: fx.nbId, pages: p }, 0); const w = await now(); T.eq("the typed page before them is as tall as ever", near(w.page.h, 1500, 30) || w.page.h > 1500, w.page);

  T.head("through all of them with the finger, and back:");
  await open({ nbId: fx.nbId, pages: p }, 1); await zoom(100); await top(); await watch(p[p.length - 1].id); await pull(true, 30, p[p.length - 1].id); const d1 = await watched(); console.log("  down " + JSON.stringify(d1));
  T.eq("he comes to the last one", d1.turned[d1.turned.length - 1] === p[p.length - 1].id && d1.turned.length === 4, [d1.turned.length, d1.turned.map(x => p.findIndex(y => y.id === x) + 1)]); T.eq("nothing jumps on the way", !d1.nj, d1.jumps); T.eq("and nowhere is a hole instead of paper", !d1.nh, d1.holes); await snap("last");
  await watch(p[p.length - 1].id); await pull(false, 30, p[1].id); const d2 = await watched(); console.log("  up " + JSON.stringify(d2)); T.eq("and back to the first, without a jump and without a hole", d2.turned.includes(p[1].id) && !d2.nj && !d2.nh, d2);

  T.head("a PDF of slides:");
  fx = await fixture(); await open(fx, 0); await bring("slides.pdf", makePdf(rep(SLIDE, 5), "Slide")); p = await pages(fx.nbId); a = await now(); await snap("slides"); T.eq("half a page to write under each, no more", a.pic && near(a.page.h, 900, 2) && near(a.pic.h, 792 * 540 / 960 + 2), a);
  await zoom(100); await top(); await watch(p[p.length - 1].id); await pull(true, 30, p[p.length - 1].id); const d3 = await watched(); console.log("  " + JSON.stringify(d3)); T.eq("through all five without a jump and without a hole", d3.turned.length === 5 && !d3.nj && !d3.nh, d3);

  T.head("the last one, with the page made smaller:");
  await zoom(60); await open({ nbId: fx.nbId, pages: p }, p.length - 1); await sleep(900); a = await now(); T.eq("opened, it stays the page in hand", a.id === p[p.length - 1].id, [a.id, p.map(x => x.id).indexOf(a.id)]); await snap("small"); await zoom(100);

  T.head("handwriting at the foot of a slide's page:");
  await open({ nbId: fx.nbId, pages: p }, 2); await top(); let q = await now(); const y = Math.min(q.page.b - 40, H - 60), yu = (y - q.page.top) / q.z; await penStroke(cdp, line(W / 2 - 70, y, W / 2 + 70, y)); await sleep(1300);
  const ink = id => call(cdp, async id => { const a = await MarginCore.getPageInk(id); return ((a && a.strokes) || []).map(s => { const b = MarginCore.inkBounds([s]); return [Math.round(b.minY), Math.round(b.maxY)]; }); }, id);
  let s1 = await ink(p[2].id); T.eq("it is kept where it was written, and the page is no longer for it", s1.length === 1 && near(s1[0][0], yu, 12) && near((await now()).page.h, 900, 2), [s1, yu]);

  T.head("twice with the pen at the foot, as on every page: the window at the nib offers half a page more");
  await open({ nbId: fx.nbId, pages: p }, 1); await top(); q = await now(); const offers = async y => { for (let k = 0; k < 2; k++){ await penStroke(cdp, [[W / 2 + 40, y]]); await sleep(90); } await sleep(700); return call(cdp, function(){ const b = [...document.querySelectorAll("button")].filter(b => /half a sheet longer/.test(b.title || b.getAttribute("aria-label") || "") && b.getBoundingClientRect().width)[0]; if (b) b.setAttribute("data-t", "more"); return !!b; }); }, shut = async () => { await ev(cdp, `document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); 1`); await sleep(500); };
  const onSheet = await offers(q.page.top + 300 * q.z); await shut(); const foot = q.page.b - 24 * q.z < H - 8, atFoot = foot && await offers(q.page.b - 24 * q.z); if (atFoot){ await ev(cdp, `document.querySelector('[data-t="more"]').click(); 1`); await sleep(900); } const longer = (await now()).page.h; T.eq("not on the sheet, but under it, and the page is half a page longer then", !onSheet && (!foot || (atFoot && near(longer, 1650, 3))), [onSheet, atFoot, longer]); await shut();

  T.head("a device with an older build wrote below the foot:");
  await call(cdp, async function(id){ const C = MarginCore, s = C.newStroke("pen", "ink", 3); s.pts = []; for (let i = 0; i <= 20; i++) s.pts.push(200 + i * 10, 1290 + (i % 3), .5); await C.saveInk(id, { strokes: [s] }); }, p[3].id);
  await open({ nbId: fx.nbId, pages: p }, 3); await sleep(900); a = await now(); T.eq("the page has become long enough for it", (await ink(p[3].id)).some(x => x[0] > 1200) && a.page.h >= 1300 && a.page.h < 1400, [a.page, await ink(p[3].id)]);
  T.eq("the other device is told", (await call(cdp, id => MarginCore.getMeta("px:" + id, 0), p[3].id)) > 300);

  T.head("a PDF from before (b256):");
  await call(cdp, async function(id){ const n = await MarginCore.getNote(id); await MarginCore.saveNote(id, { look: { f: 1 } }); }, p[4].id); await open({ nbId: fx.nbId, pages: p }, 4); a = await now(); T.eq("keeps the length it had", near(a.page.h, 1500, 2), a.page);
  T.eq("nothing went wrong unseen", !(await errs()).length, await errs());
} catch (e) { T.eq("the run went to its end", false, String(e && e.stack || e).slice(0, 500)); await snap("fail"); }
const bad = T.done(); await tab.close(); process.exit(bad ? 1 : 0);
