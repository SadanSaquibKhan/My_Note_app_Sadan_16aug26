/* A PDF, two ways; and pages that come and go are steps for Undo (b241).

   His changes 16 and 17, 29 Dec 2026: "When I add any PDF to my notebook there should be two options: one … will appear like an icon and I can open it and go
   back to my notebook … the second … seven pages of PDF … add as seven separate pages of my notebook … the same size as the PDF pages." And: "Everything
   should be undoable."   b240: the paper clip only hung the file on the page (at the top of a page of handwriting, out of sight); the pages came from another
   button, all to the front of the notebook.   Run: node tests/browser-run.mjs pdfpages */
import { openTab, openNote, call, ev, sleep, kit } from "./_browser.mjs";
import { writeFileSync } from "node:fs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, SHOT = process.env.SHOT || "";
const tab = await openTab({ width: W, height: H, dpr: +process.env.MARGIN_DPR || 1, bars: true }), cdp = tab.cdp, errs = () => ev(cdp, `(window.__errs || []).slice(0, 3)`);
await ev(cdp, `window.__errs = []; addEventListener("error", e => __errs.push(e.message)); addEventListener("unhandledrejection", e => __errs.push("promise: " + (e.reason && e.reason.message || e.reason))); 1`);
const snap = async n => { if (SHOT) writeFileSync(`${SHOT}/pdf_${n}.png`, Buffer.from((await cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64")); };
/* a real PDF, written by hand: pages of different sizes with a line of words and a frame on each */
const SIZES = [[595, 842], [595, 842], [842, 595], [420, 595]], WORDS = ["Attention photon first sheet", "Second sheet with a transimpedance amplifier", "A wide third sheet lying on its side", "The fourth sheet is small"];
const makePdf = () => {
  const o = [], add = s => o.push(s), kids = SIZES.map((_, i) => `${3 + i * 2} 0 R`).join(" ");
  add("<< /Type /Catalog /Pages 2 0 R >>"); add(`<< /Type /Pages /Kids [${kids}] /Count ${SIZES.length} >>`);
  SIZES.forEach(([w, h], i) => { const c = `BT /F1 20 Tf 40 ${h - 60} Td (${WORDS[i]}) Tj ET 2 w 20 20 ${w - 40} ${h - 40} re S`;
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Contents ${4 + i * 2} 0 R /Resources << /Font << /F1 ${3 + SIZES.length * 2} 0 R >> >> >>`); add(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`); });
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  let s = "%PDF-1.4\n"; const at = []; o.forEach((b, i) => { at.push(s.length); s += `${i + 1} 0 obj\n${b}\nendobj\n`; }); const x = s.length;
  return s + `xref\n0 ${o.length + 1}\n0000000000 65535 f \n` + at.map(n => String(n).padStart(10, "0") + " 00000 n \n").join("") + `trailer << /Size ${o.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
};
const PDF = makePdf();
/* three pages with a line of handwriting on each, nothing typed */
const fixture = () => call(cdp, async function(){
  const C = MarginCore, nb = await C.createNotebook("__pdf " + Date.now(), "slate"), s1 = (await C.sectionsIn(nb.id))[0], first = (await C.notesIn(nb.id))[0], ids = [first.id];
  for (let k = 2; k <= 3; k++) ids.push((await C.createNote(nb.id, "S1P" + k, s1.id)).id);
  for (const id of ids){ await C.saveNote(id, { title: "S1P" + (ids.indexOf(id) + 1), sectionId: s1.id, html: "<p><br></p>" }); const k = await C.getPageInk(id, { create: true }), s = C.newStroke("pen", "blue", 3), p = []; for (let j = 0; j < 20; j++) p.push(200 + j * 14, 900 + Math.sin(j) * 9, .5); s.pts = p; await C.saveAsset(k.id, { strokes: [s] }); }
  return { nbId: nb.id, pages: ids.map((id, n) => ({ id, n: n + 1 })) }; });
const open = async (fx, k) => { await openNote(cdp, fx, k, { immerse: false }); await ev(cdp, `window.confirm = () => true; if (document.body.dataset.focus !== "1") document.getElementById("focusBtn").click(); 1`); await sleep(700); };
const give = (input, name, body) => call(cdp, function(input, name, body){ const i = document.getElementById(input), d = new DataTransfer(); d.items.add(new File([body], name, { type: "application/pdf" })); i.files = d.files; i.dispatchEvent(new Event("change", { bubbles: true })); }, input, name, body);
const until = async (js, ms = 9000) => { for (let t = 0; t < ms; t += 120){ const v = await ev(cdp, js); if (v) return v; await sleep(120); } return null; };
const rows = () => call(cdp, () => [...document.querySelectorAll("#ffDlg .ffrow")].map(b => [b.querySelector("b").textContent, (b.querySelector("small") || {}).textContent || ""]));
const rowTap = words => call(cdp, function(words){ const b = [...document.querySelectorAll("#ffDlg .ffrow")].filter(x => x.querySelector("b").textContent.startsWith(words))[0]; if (!b) return false; b.click(); return true; }, words);
const pages = nb => call(cdp, async function(nb){ const C = MarginCore; return C.sortPages(await C.notesIn(nb)).map(n => n.title); }, nb);
const here = () => ev(cdp, `document.getElementById("body").dataset.noteId`), hereName = () => call(cdp, async () => (await MarginCore.getNote(document.getElementById("body").dataset.noteId)).title);
const press = async id => { await ev(cdp, `(function(){ var b = document.getElementById("${id}"), o = { bubbles: true, pointerId: 7, pointerType: "mouse" }; b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); b.click(); return true; })()`); await sleep(1500); };
try {
  T.head("the paper clip asks which of the two ways:");
  let fx = await fixture(); await open(fx, 1); await give("anyFile", "sample paper.pdf", PDF);
  const up = await until(`!!document.querySelector("#ffDlg[open] .ffrow")`); await until(`document.querySelectorAll("#ffDlg .pdfstrip canvas").length === 4`); let r = await rows(); await snap("ask");
  T.eq("a window comes, with the PDF's pages small", up && await ev(cdp, `document.querySelectorAll("#ffDlg .pdfstrip canvas").length`) === 4, await ev(cdp, `document.querySelector("#ffDlg .ffbody").textContent.slice(0, 200)`));
  T.eq("first: as pages to write on, behind the page he is on", r[0] && r[0][0] === "As pages to write on" && /4 pages, right after S1P2/.test(r[0][1]), r);
  T.eq("second: as an icon on this page", r[1] && r[1][0] === "As an icon on this page", r[1]);

  T.head("as pages:");
  await rowTap("As pages to write on"); await until(`/pages are there/.test(document.getElementById("hint").textContent)`, 25000); await sleep(900); await snap("pages");
  T.eq("they stand right behind it, and the pages after them have moved on", JSON.stringify(await pages(fx.nbId)) === JSON.stringify(["S1P1", "S1P2", "S1P3 sample paper", "S1P4", "S1P5", "S1P6", "S1P7"]), await pages(fx.nbId));
  T.eq("the first of them is open", (await hereName()) === "S1P3 sample paper", await hereName());
  const shape = await call(cdp, async function(nb){ const C = MarginCore, out = []; for (const n of C.sortPages(await C.notesIn(nb)).slice(2, 6)){ const m = /data-img="([^"]+)"/.exec(n.html), a = await C.getAsset(m[1]); out.push({ w: a.w, r: +(a.h / a.w).toFixed(2), t: a.blob.type, kb: Math.round(a.blob.size / 1024), lock: /data-lock="1"/.test(n.html), words: n.words }); } return out; }, fx.nbId);
  T.eq("each has the shape of its own sheet", shape.every((s, i) => Math.abs(s.r - SIZES[i][1] / SIZES[i][0]) < .02), shape.map(s => s.r));
  T.eq("drawn sharp, 2000 points across, and small to keep", shape.every(s => s.w === 2000 && s.t === "image/webp" && s.kb < 200), shape.map(s => [s.w, s.t, s.kb]));
  const seen = await call(cdp, () => { const s = document.querySelector("#body").closest(".sheet").getBoundingClientRect(), i = document.querySelector("#body figure.pdfpage img").getBoundingClientRect(), n = document.querySelector("#nextPeekPage .nextpeek-body figure.pdfpage img"); return { sheet: Math.round(s.width), img: Math.round(i.width), ratio: +(i.height / i.width).toFixed(2), under: n ? +(n.getBoundingClientRect().height / n.getBoundingClientRect().width).toFixed(2) : 0 }; });
  T.eq("on the screen it fills the page from edge to edge, the next one below it", Math.abs(seen.sheet - seen.img) <= 2 && Math.abs(seen.ratio - 842 / 595) < .03 && Math.abs(seen.under - 842 / 595) < .03, seen);
  const found = await call(cdp, async () => (await MarginCore.search("transimpedance")).map(h => [h.note.title, h.snippet]));
  T.eq("the search finds what the PDF says", found.length === 1 && found[0][0] === "S1P4" && /transimpedance/.test(found[0][1]), found);

  T.head("one step for Undo:");
  await press("gUndo"); await sleep(900); T.eq("one Undo takes all four out, the numbers go back, and he is where he was", JSON.stringify(await pages(fx.nbId)) === JSON.stringify(["S1P1", "S1P2", "S1P3"]) && (await here()) === fx.pages[1].id, [await pages(fx.nbId), await hereName()]);
  await press("gRedo"); await sleep(900); T.eq("one Redo brings them back", (await pages(fx.nbId)).length === 7 && (await hereName()) === "S1P3 sample paper", [await pages(fx.nbId), await hereName()]);

  T.head("only some of the pages, and into a notebook of its own:");
  fx = await fixture(); await open(fx, 0); await give("anyFile", "sample.pdf", PDF); await until(`!!document.querySelector("#ffDlg[open] #ffWhich")`);
  await call(cdp, () => { const i = document.getElementById("ffWhich"); i.value = "2-3"; i.dispatchEvent(new Event("input", { bubbles: true })); }); r = await rows(); T.eq("the row says how many", /^2 pages/.test(r[0][1]), r[0]);
  await rowTap("As pages to write on"); await until(`/pages are there/.test(document.getElementById("hint").textContent)`, 25000); await sleep(900);
  const two = await call(cdp, async function(nb){ const C = MarginCore; return C.sortPages(await C.notesIn(nb)).slice(1, 3).map(n => (n.words || "").slice(0, 12)); }, fx.nbId); T.eq("exactly those two", (await pages(fx.nbId)).length === 5 && two[0] === "Second sheet" && two[1] === "A wide third", [await pages(fx.nbId), two]);
  await give("anyFile", "book of its own.pdf", PDF); await until(`!!document.querySelector("#ffDlg[open] #ffWhich")`); await rowTap("As pages in another notebook"); await sleep(200); await rowTap("A new notebook"); await sleep(400); await until(`document.getElementById("notice").hidden && /pages are there/.test(document.getElementById("hint").textContent) && location.hash.indexOf("${fx.nbId}") < 0`, 25000); await sleep(900);
  const nb2 = await ev(cdp, `(location.hash.match(/nb\\/([^/]+)/) || [])[1]`); T.eq("a new notebook begins with the first page of the PDF, no empty page before it", JSON.stringify(await pages(nb2)) === JSON.stringify(["S1P1 book of its own", "S1P2", "S1P3", "S1P4"]), await pages(nb2));
  await press("gUndo"); await sleep(700); T.eq("Undo takes the notebook away again", await call(cdp, async id => !!(await MarginCore.getNotebook(id)).deletedAt, nb2));

  T.head("as an icon:");
  fx = await fixture(); await open(fx, 0); await call(cdp, function(){ const p = document.getElementById("paper"), n = document.getElementById("nextPeekPage").getBoundingClientRect(), v = p.getBoundingClientRect(); p.scrollTop += n.top - v.top - v.height * .3; }); await sleep(900);
  await give("anyFile", "to look at.pdf", PDF); await until(`!!document.querySelector("#ffDlg[open] .ffrow")`); await rowTap("As an icon"); await sleep(1500); await snap("icon");
  const chip = await call(cdp, () => { const c = document.querySelector("#body .filechip"), v = document.getElementById("paper").getBoundingClientRect(); if (!c) return null; const r = c.getBoundingClientRect(); return { page: document.getElementById("body").dataset.noteId, in: r.top > v.top && r.bottom < v.bottom && r.left > v.left && r.right < v.right, text: c.textContent, y: Math.round(r.top) }; });
  T.eq("it stands on the page he is looking at, in sight", chip && chip.in && chip.page === fx.pages[1].id && chip.text === "to look at.pdf", chip);
  const opened = await call(cdp, () => { let u = ""; const was = window.open; window.open = x => { u = x; }; document.querySelector("#body .filechip").click(); window.open = was; return u; }); T.eq("a tap opens the PDF", /^blob:/.test(opened), opened);
  await press("gUndo"); T.eq("Undo takes it off again", await ev(cdp, `document.querySelectorAll("#body .filechip").length`) === 0);
  await give("anyFile", "broken.pdf", "%PDF-1.4 nothing"); await until(`!!document.querySelector("#ffDlg[open] .ffrow")`); r = await rows(); T.eq("one that cannot be read: said, and only the icon is offered", r.length === 1 && r[0][0] === "As an icon on this page" && await ev(cdp, `/(cannot be read|damaged)/.test(document.querySelector("#ffDlg").textContent)`), [r, await ev(cdp, `document.querySelector("#ffDlg .ffbody").textContent`)]); await ev(cdp, `document.getElementById("ffDlg").close(); 1`);

  T.head("pages by hand:");
  fx = await fixture(); await open(fx, 0); await ev(cdp, `document.getElementById("insertPageBtn").click(); 1`); await sleep(1500); T.eq("a page put in between", (await pages(fx.nbId)).length === 4 && (await hereName()) === "S1P2", [await pages(fx.nbId), await hereName()]);
  await press("gUndo"); T.eq("Undo takes it out, the numbers go back", JSON.stringify(await pages(fx.nbId)) === JSON.stringify(["S1P1", "S1P2", "S1P3"]) && (await here()) === fx.pages[0].id, [await pages(fx.nbId), await hereName()]);
  await press("gRedo"); T.eq("Redo puts it back", (await pages(fx.nbId)).length === 4 && (await hereName()) === "S1P2", [await pages(fx.nbId), await hereName()]); await press("gUndo");
  await open(fx, 1); await ev(cdp, `document.getElementById("deleteNoteBtn").click(); 1`); await sleep(1500); T.eq("a page thrown away", (await pages(fx.nbId)).length === 2, await pages(fx.nbId));
  await press("gUndo"); const ink = await call(cdp, async id => { const a = await MarginCore.getPageInk(id); return (a && a.strokes || []).length; }, fx.pages[1].id); T.eq("Undo brings it back with its handwriting, and shows it", (await pages(fx.nbId)).length === 3 && (await here()) === fx.pages[1].id && ink === 1, [await pages(fx.nbId), await hereName(), ink]);
  T.eq("no error was thrown", (await errs()).length === 0, await errs());

  T.head("with room beside it (31 Dec 2026):");
  const before = await call(cdp, async () => (await MarginCore.search("transimpedance")).length);
  fx = await fixture(); await open(fx, 1); await give("anyFile", "sample paper.pdf", PDF); await until(`!!document.querySelector("#ffRoom")`); await ev(cdp, `document.getElementById("ffRoom").click()`); await sleep(200); r = await rows();
  T.eq("the window says what will happen", r[0] && /the PDF on two thirds of the page/.test(r[0][1]), r[0]); await snap("room_ask");
  await rowTap("As pages to write on"); await until(`/pages are there/.test(document.getElementById("hint").textContent)`, 25000); await sleep(900); await snap("room");
  const room = await call(cdp, async function(nb){ const C = MarginCore, out = []; for (const n of C.sortPages(await C.notesIn(nb)).slice(2, 6)){ const m = /data-img="([^"]+)"/.exec(n.html), a = await C.getAsset(m[1]), b = await createImageBitmap(a.blob), cv = document.createElement("canvas"); cv.width = b.width; cv.height = b.height; const g = cv.getContext("2d"); g.drawImage(b, 0, 0); let ink = 0; const d = g.getImageData(Math.round(b.width * .70), 0, Math.floor(b.width * .29), b.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] < 200) ink++; out.push({ r: a.h / a.w, w: a.w, ink, said: +/data-ratio="([^"]+)"/.exec(n.html)[1] }); } return out; }, fx.nbId);
  T.eq("the PDF takes two thirds of the width, the page has the shape for it", room.every((x, i) => Math.abs(x.r - SIZES[i][1] / SIZES[i][0] * .68) < .02 && Math.abs(x.said - x.r) < .01 && Math.abs(x.w - 2000) < 4), room);
  T.eq("and the rest is empty paper", room.every(x => x.ink === 0), room.map(x => x.ink));
{ const now = await call(cdp, async () => (await MarginCore.search("transimpedance")).length); T.eq("the search finds these too", now === before + 1, [before, now]); }
  await press("gUndo"); await sleep(900); T.eq("one Undo takes them out", JSON.stringify(await pages(fx.nbId)) === JSON.stringify(["S1P1", "S1P2", "S1P3"]), await pages(fx.nbId));
} catch (e) { T.eq("the test runs through", false, String(e && e.stack || e).slice(0, 500)); }
const bad = T.done(); await tab.close(); process.exit(bad ? 1 : 0);
