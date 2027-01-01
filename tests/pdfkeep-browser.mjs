/* The PDF itself is kept with the pages that were made from it (b254).

   Until b253 a PDF became pictures, 2,000 points across, and its words; the file was thrown away, and with it everything it could still have given: sharp at any size, words that can be
   marked, links, a PDF that goes out as good as it came in. For whoever brings in PDFs that cannot be made good later. Tried here the way he does it, with the window that asks: the file is
   there afterwards, to the last byte, once, however often and in whatever parts it comes in; each page knows which page of it it is and where on the picture it lies; nothing of it is
   seen on the page; Undo, Stop, a full tablet and two files at once.
   What the storage does with it: pdfsource.mjs. Between two devices: pdftwo.mjs.   Run: node tests/browser-run.mjs pdfkeep */
import { openTab, openNote, call, ev, sleep, kit } from "./_browser.mjs";
import { writeFileSync } from "node:fs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, SHOT = process.env.MARGIN_SHOT || process.env.SHOT || "";
const tab = await openTab({ width: W, height: H, dpr: +process.env.MARGIN_DPR || 1, bars: true }), cdp = tab.cdp;
const listen = () => ev(cdp, `window.__errs || (window.__errs = [], addEventListener("error", e => __errs.push(e.message)), addEventListener("unhandledrejection", e => __errs.push("promise: " + (e.reason && e.reason.message || e.reason)))); 1`), errs = () => ev(cdp, `(window.__errs || []).slice(0, 3)`); await listen();
const snap = async n => { if (SHOT) writeFileSync(`${SHOT}/pdfkeep_${n}.png`, Buffer.from((await cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64")); };
/* a real PDF, written by hand: each page has a black frame, 20 points from its edge. more: so many bytes in it that no page shows, as fonts and pictures are */
const makePdf = (sizes, tag, more = 0) => {
  const o = [], add = s => o.push(s), kids = sizes.map((_, i) => `${3 + i * 2} 0 R`).join(" ");
  add("<< /Type /Catalog /Pages 2 0 R >>"); add(`<< /Type /Pages /Kids [${kids}] /Count ${sizes.length} >>`);
  sizes.forEach(([w, h], i) => { const c = `BT /F1 20 Tf 40 ${h - 60} Td (${tag} sheet ${i + 1}) Tj ET 2 w 20 20 ${w - 40} ${h - 40} re S`;
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Contents ${4 + i * 2} 0 R /Resources << /Font << /F1 ${3 + sizes.length * 2} 0 R >> >> >>`); add(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`); });
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"); if (more) add(`<< /Length ${more} >>\nstream\n${"0123456789abcdef".repeat(more / 16)}\nendstream`);
  let s = "%PDF-1.4\n"; const at = []; o.forEach((b, i) => { at.push(s.length); s += `${i + 1} 0 obj\n${b}\nendobj\n`; }); const x = s.length;
  return s + `xref\n0 ${o.length + 1}\n0000000000 65535 f \n` + at.map(n => String(n).padStart(10, "0") + " 00000 n \n").join("") + `trailer << /Size ${o.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
};
const A4 = [595, 842], PDF = makePdf([A4, A4, [842, 595], [420, 595]], "Paper"), OTHER = makePdf([A4, A4], "Other");
const fixture = () => call(cdp, async function(){ const C = MarginCore, nb = await C.createNotebook("__pdfkeep " + Date.now(), "slate"), s1 = (await C.sectionsIn(nb.id))[0], first = (await C.notesIn(nb.id))[0], ids = [first.id];
  for (let k = 2; k <= 3; k++) ids.push((await C.createNote(nb.id, "S1P" + k, s1.id)).id); for (const id of ids) await C.saveNote(id, { title: "S1P" + (ids.indexOf(id) + 1), sectionId: s1.id, html: "<p>Page " + (ids.indexOf(id) + 1) + "</p>" });
  return { nbId: nb.id, pages: ids.map((id, n) => ({ id, n: n + 1 })) }; });
const open = async (fx, k) => { await openNote(cdp, fx, k, { immerse: false }); await listen(); await ev(cdp, `window.confirm = () => true; if (document.body.dataset.focus !== "1") document.getElementById("focusBtn").click(); 1`); await sleep(700); };
const give = files => call(cdp, function(files){ const i = document.getElementById("anyFile"), d = new DataTransfer(); for (const [name, body] of files) d.items.add(new File([body], name, { type: "application/pdf" })); i.files = d.files; i.dispatchEvent(new Event("change", { bubbles: true })); }, files);
const until = async (js, ms = 9000) => { for (let t = 0; t < ms; t += 100){ const v = await ev(cdp, js); if (v) return v; await sleep(100); } return null; };
const rowTap = words => call(cdp, function(words){ const b = [...document.querySelectorAll("#ffDlg .ffrow")].filter(x => x.querySelector("b").textContent.startsWith(words))[0]; if (!b) return false; b.click(); return true; }, words);
const press = async id => { await ev(cdp, `(function(){ var b = document.getElementById("${id}"), o = { bubbles: true, pointerId: 7, pointerType: "mouse" }; b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); b.click(); return true; })()`); await sleep(1400); };
const hint = () => ev(cdp, `document.getElementById("hint").textContent`), quiet = () => ev(cdp, `document.getElementById("hint").textContent = ""; 1`);
/* every file that lies in the storage, whoever may know of it */
const files = () => call(cdp, async () => { const l = []; await MarginCore.eachRecord("assets", a => { if (a.kind === "file") l.push(a); }); const out = []; for (const a of l){ const b = a.blob ? new Uint8Array(await a.blob.arrayBuffer()) : null; let s = ""; if (b && b.length < 40000) for (const c of b) s += String.fromCharCode(c); out.push({ id: a.id, role: a.role || "", n: a.n, name: a.name, mime: a.mime, on: a.noteId, size: b ? b.length : 0, body: s, gone: !!a.deletedAt, at: a.lastEdited }); } return out; });
const wipe = () => call(cdp, async () => { const l = []; await MarginCore.eachRecord("assets", a => { if (a.kind === "file") l.push(a.id); }); const d = await new Promise(r => { const q = indexedDB.open("margin"); q.onsuccess = () => r(q.result); }); await new Promise(r => { const t = d.transaction("assets", "readwrite"); l.forEach(id => t.objectStore("assets").delete(id)); t.oncomplete = r; }); d.close(); return l.length; });
/* the pages of a notebook that came from a PDF, in their order: where each says it comes from, and where its frame really begins and ends across the picture */
const pages = nb => call(cdp, async nb => { const C = MarginCore, out = []; for (const n of C.sortPages(await C.notesIn(nb))){ const m = /class="imgblock pdfpage"[^>]*data-img="([^"]+)"/.exec(n.html || ""); if (!m) continue; const a = await C.getAsset(m[1]), b = await createImageBitmap(a.blob), c = document.createElement("canvas"); c.width = b.width; c.height = 3; const g = c.getContext("2d"); g.drawImage(b, 0, Math.round(b.height / 2), b.width, 3, 0, 0, b.width, 3);
    const d = g.getImageData(0, 1, b.width, 1).data; let x0 = -1, x1 = -1; for (let i = 0; i < b.width; i++) if (d[i * 4] < 110){ if (x0 < 0) x0 = i; x1 = i; } out.push({ id: n.id, title: n.title, src: a.src || null, x0: x0 / b.width, x1: x1 / b.width, plain: !/file_/.test(n.html), words: n.words || "" }); } return out; }, nb);
const bring = async (list, way = "As pages to write on", before) => { await quiet(); await give(list); await until(`!!document.querySelector("#ffDlg[open] .ffrow")`); if (before) await before(); await rowTap(way); const said = await until(`/(page is|pages are) there/.test(document.getElementById("hint").textContent) && document.getElementById("hint").textContent`, 30000); await sleep(700); return said; };
const which = t => call(cdp, t => { const i = document.getElementById("ffWhich"); i.value = t; i.dispatchEvent(new Event("input", { bubbles: true })); }, t);
const menu = async () => { await call(cdp, () => { const m = document.getElementById("m5Menu"); if (m && !m.hidden) return; [...document.querySelectorAll(".m5btn")].filter(b => /^More/.test(b.title || b.getAttribute("aria-label") || "") && b.getBoundingClientRect().width)[0].click(); }); await sleep(350); return call(cdp, () => { const m = document.getElementById("m5Menu"), b = m.querySelector("#srcBtn"); return { open: !m.hidden, line: b ? b.textContent : "", rows: m.querySelectorAll(".m5item").length }; }); };
const shut = () => ev(cdp, `document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); (function(){ var m = document.getElementById("m5Menu"); if (m && !m.hidden) document.querySelector(".m5btn[aria-expanded=true]")?.click(); })(); 1`);
try {
  await wipe();
  T.head("a PDF of four pages comes in as pages:");
  let fx = await fixture(); await open(fx, 1); await bring([["sample paper.pdf", PDF]]); await snap("page"); let f = await files(), p = await pages(fx.nbId);
  T.eq("(setup) four pages are there", p.length === 4, p.map(x => x.title));
  T.eq("the file itself is kept, once, to the last byte", f.length === 1 && f[0].body === PDF && f[0].size === PDF.length, f.map(x => [x.name, x.size, x.body === PDF]));
  T.eq("with its name, its kind and how many pages it has; it hangs on the first of them", f[0] && f[0].name === "sample paper.pdf" && f[0].mime === "application/pdf" && f[0].role === "source" && f[0].n === 4 && f[0].on === p[0].id, f[0] && [f[0].name, f[0].mime, f[0].role, f[0].n]);
  T.eq("each picture says which page of it it is, and nothing about a part", f[0] && JSON.stringify(p.map(x => x.src)) === JSON.stringify([1, 2, 3, 4].map(k => ({ f: f[0].id, p: k }))), p.map(x => x.src));
  T.eq("on the page nothing of it is to be seen or named", p.every(x => x.plain) && await ev(cdp, `!document.querySelector("#body .filechip, #body .missing")`), p.map(x => x.plain));
  T.eq("nothing went wrong unseen", !(await errs()).length, await errs());

  T.head("Undo and Redo:");
  const was = f[0] || {}; await press("gUndo"); let g = await files(); T.eq("Undo takes the pages out; the file waits untouched, or sixty megabytes would be written for each page", (await pages(fx.nbId)).length === 0 && g.length === 1 && g[0].at === was.at && !g[0].gone, [g.length, g[0] && g[0].at - was.at]);
  await press("gRedo"); p = await pages(fx.nbId); T.eq("Redo brings them back, and they know where they came from", p.length === 4 && p[3].src && p[3].src.p === 4 && (await files()).length === 1, p.map(x => x.src));

  T.head("the three dots of such a page:");
  await ev(cdp, `document.querySelector("#body figure.pdfpage") ? 1 : 0`); let m = await menu(); await snap("menu"); T.eq("one line more: the PDF as it came", m.open && m.line === "The PDF as it came", m);
  const seen = await call(cdp, async () => { let u = ""; const was = window.open; window.open = x => { u = x; return null; }; const b = document.getElementById("srcBtn"); if (b) b.click(); for (let i = 0; i < 40 && !u; i++) await new Promise(r => setTimeout(r, 50)); window.open = was; if (!u) return null; const x = await (await fetch(u)).blob(); return { type: x.type, size: x.size }; });
  T.eq("a tap opens it, as it was", seen && seen.type === "application/pdf" && seen.size === PDF.length, seen);
  await shut(); await open(fx, 0); m = await menu(); T.eq("on a page that is no PDF the line is not there", m.open && m.rows > 5 && !m.line, m); await shut();

  T.head("the same file once more, two of its pages, with room beside it:");
  fx = await fixture(); await open(fx, 0); await bring([["sample paper.pdf", PDF]], "As pages to write on", async () => { await which("2-3"); await call(cdp, () => document.getElementById("ffRoom").click()); }); p = await pages(fx.nbId); f = await files();
  T.eq("it is not kept twice", f.length === 1 && f[0].id === was.id, f.map(x => x.id)); T.eq("the pages say: page 2 and page 3 of it", p.length === 2 && p[0].src && p[0].src.p === 2 && p[1].src.p === 3 && p[0].src.f === was.id, p.map(x => x.src));
  const fits = (q, w) => q.src && Math.abs(q.x0 - (q.src.x + q.src.w * 19 / w)) < .004 && Math.abs(q.x1 - (q.src.x + q.src.w * (w - 19) / w)) < .004;      /* the frame is 20 points from the edge of the PDF's page, on both sides */
  T.eq("and where on the picture the PDF's page lies: two thirds, from the left edge", p.every(q => q.src && q.src.x === 0 && Math.abs(q.src.w - .68) < .001) && fits(p[0], 595) && fits(p[1], 842), p.map(x => [x.src, x.x0, x.x1]));
  await call(cdp, () => document.body.classList.add("lefty")); fx = await fixture(); await open(fx, 0); await call(cdp, () => document.body.classList.add("lefty")); await bring([["sample paper.pdf", PDF]], "As pages to write on", async () => { await which("1"); await call(cdp, () => document.getElementById("ffRoom").click()); }); p = await pages(fx.nbId);
  T.eq("for a left hand the room is on the other side, and that is written down too", p[0] && p[0].src && Math.abs(p[0].src.x - .32) < .001 && Math.abs(p[0].src.x + p[0].src.w - 1) < .001 && fits(p[0], 595), p.map(x => [x.src, x.x0, x.x1])); await call(cdp, () => document.body.classList.remove("lefty"));

  T.head("two PDFs at once:");
  await wipe(); fx = await fixture(); await open(fx, 0); await bring([["one.pdf", PDF], ["two.pdf", OTHER]]); p = await pages(fx.nbId); f = await files();
  T.eq("each is kept, on its own first page", p.length === 6 && f.length === 2 && f.every(x => x.on === p[x.name === "one.pdf" ? 0 : 4].id && x.body === (x.name === "one.pdf" ? PDF : OTHER)), f.map(x => [x.name, p.findIndex(q => q.id === x.on)]));
  T.eq("and each page knows its own", p.map(q => q.src && (f.filter(x => x.id === q.src.f)[0] || {}).name + " " + q.src.p).join() === "one.pdf 1,one.pdf 2,one.pdf 3,one.pdf 4,two.pdf 1,two.pdf 2", p.map(q => q.src));

  T.head("a notebook of its own; a file of thirty megabytes:");
  await wipe(); const big = await call(cdp, async function(head, n){ const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = 48 + i % 10; window.__big = new File([head.replace("%%EOF", ""), a, "\n" + head.slice(head.lastIndexOf("trailer"))], "a book.pdf", { type: "application/pdf" }); return __big.size; }, OTHER, 30e6);
  await quiet(); await call(cdp, () => { const i = document.getElementById("anyFile"), d = new DataTransfer(); d.items.add(window.__big); i.files = d.files; i.dispatchEvent(new Event("change", { bubbles: true })); }); await until(`!!document.querySelector("#ffDlg[open] .ffrow")`, 20000); await rowTap("As pages in another notebook"); await sleep(250); await rowTap("A new notebook");
  const t0 = Date.now(); await until(`/pages are there/.test(document.getElementById("hint").textContent)`, 40000); const took = Date.now() - t0; await sleep(700); f = await files(); const nb2 = await ev(cdp, `(location.hash.match(/nb\\/([^/]+)/) || [])[1]`); p = await pages(nb2);
  T.eq("kept whole, on the first page of the new notebook", f.length === 1 && f[0].size === big && p.length === 2 && f[0].on === p[0].id, [f.map(x => x.size), big, p.length]); console.log("       two pages and thirty megabytes: " + took + " ms");
  T.eq("Settings says openly how much room it takes", await (async () => { await ev(cdp, `document.getElementById("setBtn").click(); 1`); await sleep(500); await ev(cdp, `(function(){ var b = [].filter.call(document.querySelectorAll("#setDlg button"), function(b){ return /^Sync and backup/.test(b.textContent); })[0]; if (b) b.click(); return !!b; })()`); await sleep(900); return ev(cdp, `/ (29|30) MB of it is the PDF your pages were made from, kept as it came\\./.test(document.getElementById("storeStat").textContent)`); })(), await ev(cdp, `document.getElementById("storeStat").textContent`)); await snap("settings"); await ev(cdp, `(function(){ var d = document.getElementById("setDlg"); if (d && d.open) d.close(); return 1; })()`); await sleep(400);

  T.head("when it cannot be kept, the pages come in all the same:");
  await wipe(); fx = await fixture(); await open(fx, 0); await call(cdp, () => { window.__est = navigator.storage.estimate; navigator.storage.estimate = async () => ({ quota: 2e9, usage: 1.8e9 }); });
  let said = await bring([["sample paper.pdf", PDF]]); p = await pages(fx.nbId); T.eq("a tablet that is nearly full: his writing needs the room", p.length === 4 && p.every(x => !x.src) && !(await files()).length && /4 pages are there/.test(said || ""), [p.length, said, (await files()).length]); await call(cdp, () => { navigator.storage.estimate = window.__est; });
  fx = await fixture(); await open(fx, 0); await call(cdp, () => { const put = IDBObjectStore.prototype.put; window.__put = put; IDBObjectStore.prototype.put = function(v){ if (v && v.role === "source"){ const t = this.transaction; const r = put.call(this, v); t.abort(); return r; } return put.apply(this, arguments); }; });
  said = await bring([["sample paper.pdf", PDF]]); p = await pages(fx.nbId); T.eq("the browser takes the writing back in the middle: the same, and not a word about it", p.length === 4 && !(await files()).length && /4 pages are there/.test(said || "") && !(await errs()).length, [p.length, said, await errs()]);
  await call(cdp, () => { IDBObjectStore.prototype.put = window.__put; }); m = await menu(); const msg = await call(cdp, async () => { const b = document.getElementById("srcBtn"); if (!b) return "no line"; b.click(); await new Promise(r => setTimeout(r, 500)); return [...document.querySelectorAll("#say, #notice, .say, [role=status], [role=alert]")].map(e => e.textContent).join(" ").slice(0, 300) || document.body.innerText.match(/The PDF itself is not kept[^.]*\./)?.[0] || ""; });
  T.eq("its line in the three dots says so in plain words", /The PDF itself is not kept on this device/.test(msg), msg);

  await quiet(); await call(cdp, () => { window.__most = MarginCore.SOURCE_MOST; MarginCore.SOURCE_MOST = 100; }); await give([["scan.pdf", OTHER]]); await until(`!!document.querySelector("#ffDlg[open] .ffrow")`);
  const warned = await ev(cdp, `[...document.querySelectorAll("#ffDlg .ffwarn")].map(e => e.textContent).join(" ")`); await snap("large"); T.eq("a file too large to be kept: said before, in the window", /larger than \d+ MB\. Its pages come in, but Nibleaf does not keep the file itself/.test(warned), warned); await call(cdp, () => { MarginCore.SOURCE_MOST = window.__most; document.getElementById("ffDlg").close(); }); await sleep(300);

  T.head("stopped in the middle:");
  await wipe(); fx = await fixture(); await open(fx, 0); await quiet(); const LONG = makePdf(Array.from({ length: 40 }, () => A4), "Long"); await give([["long.pdf", LONG]]); await until(`!!document.querySelector("#ffDlg[open] .ffrow")`); await rowTap("As pages to write on"); await until(`/Page [3-9] of 40/.test(document.body.innerText)`, 20000);
  const stop = await call(cdp, () => { const b = [...document.querySelectorAll("button")].filter(b => /^Stop$/.test(b.textContent.trim()) && b.getBoundingClientRect().width)[0]; if (b) b.click(); return !!b; }); await sleep(2500);
  T.eq("nothing is left of it, no page and no file", stop && !(await pages(fx.nbId)).length && !(await files()).length, [stop, (await pages(fx.nbId)).length, (await files()).length]);
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 600)); await snap("fail"); }
const bad = T.done(); await tab.close(); process.exit(bad ? 1 : 0);
