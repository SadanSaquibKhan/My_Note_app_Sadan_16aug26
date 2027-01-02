/* Bad moments: files that come from outside, acted out in a real browser with the real app.

   1 "backup": a backup file that is cut off, changed by one byte, empty, not a backup at all, from a newer Margin, or half nonsense.
   What must hold for all of them: what was in the app before is exactly what is in it afterwards (every record of every store, compared), nothing of a bad
   file comes in by halves, one plain sentence says what is wrong, and the button works again at once.
   Every damaged file is made here, out of a real backup file the app itself has written.

   2 "pdf": a PDF of 500 pages, a locked one, a damaged one, an empty one; as pages, as a notebook, as one attached file. How far it is can be seen, it can be
   stopped, the app can be closed in the middle, the memory does not pile up, and a file that cannot be shown says so in one plain sentence.

   3 "picture": a picture of 40 MB and 12,000 x 9,000 points, a damaged one, half of one, a HEIC, a TIFF, an empty one, an SVG; picked, pasted, dropped on the page and
   opened as a file. It arrives scaled while the app can still be used, or one plain sentence says why not. Never a broken frame, never a black square.

   Run: node tests/browser-run.mjs badfiles      BADFILES=backup,pdf,picture for some      SHOT=<folder> keeps pictures of what he sees */
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { deflateRawSync, deflateSync } from "node:zlib"; import { randomBytes } from "node:crypto";
import { openDevice, dumpAll } from "./_twodev.mjs"; import { kit, sleep, ev, waitFor, APP, CDP } from "./_browser.mjs";
const T = kit(), only = (process.env.BADFILES || "").split(",").filter(Boolean), want = k => !only.length || only.includes(k), SHOT = process.env.SHOT || "";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "margin-badfiles-"));
const until = async (f, ms = 20000) => { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await sleep(80); } };
const said = d => d.ev(`document.getElementById("notice").hidden ? "" : document.getElementById("noticeText").textContent`);
/* can he see the words: not behind a window, not outside the screen */
const inSight = d => d.call(function () { const s = document.getElementById("noticeText").textContent; return !!s && [...document.querySelectorAll(".notice p")].some(p => { const r = p.getBoundingClientRect(); return p.textContent === s && r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === p; }); });
const quiet = d => d.ev(`document.getElementById("notice").hidden = true; document.getElementById("noticeText").textContent = ""; 1`);
const snap = async (d, n) => { if (SHOT) fs.writeFileSync(`${SHOT}/bad_${n}.png`, Buffer.from((await d.cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64")); };
const pick = async (d, sel, files) => { const { root } = await d.cdp.send("DOM.getDocument"), { nodeId } = await d.cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: sel }); await d.cdp.send("DOM.setFileInputFiles", { nodeId, files: [].concat(files) }); };
const file = (name, data) => { const f = path.join(dir, name); fs.writeFileSync(f, data); return f; };
/* words a person can do nothing with */
const JARGON = /JSON|token|undefined|null|NaN|TypeError|Exception|decoded|IDB|ObjectStore|key path|DataError|not a function|property|position \d|column|HTTP|\[object/i;
const plainly = s => !!s && !JARGON.test(s.replace(/\u201c[^\u201d]*\u201d/g, "")) && s.length < 340;          /* the name of his own file may stand in it */
/* where two dumps are not the same; `more`: records may have come, but none that was there may be other than it was */
/* ("revisedAt" is when he last looked at a page: opening it changes that and nothing else) */
const bare = x => x && typeof x === "object" && "revisedAt" in x ? { ...x, revisedAt: 0 } : x;
const differ = (a, b, more) => { const o = []; for (const s of new Set([...Object.keys(a), ...Object.keys(b)])) for (const k of new Set([...Object.keys(a[s] || {}), ...Object.keys(b[s] || {})])) { const x = (a[s] || {})[k], y = (b[s] || {})[k]; if (JSON.stringify(bare(x)) !== JSON.stringify(bare(y)) && !(more && x === undefined)) o.push(s + "/" + k + (x === undefined ? " came" : y === undefined ? " went" : " changed")); } return o; };
/* a .zip, as a zip program writes it */
const CRC = (() => { const t = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }); return b => { let c = ~0; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; }; })();
const zip = files => { const out = [], list = []; let at = 0;
  for (const [name, data] of files) { const raw = Buffer.from(data), z = deflateRawSync(raw), nm = Buffer.from(name), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(CRC(raw), 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(nm.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10); c.writeUInt32LE(CRC(raw), 16); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(at, 42); out.push(h, nm, z); list.push(c, nm); at += 30 + nm.length + z.length; }
  const d = Buffer.concat(list), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16); return Buffer.concat([...out, d, e]); };
let A, B;

/* ================= 1. a broken backup file ================= */
async function backup(){
  A = await openDevice("tablet"); B = await openDevice("laptop");
  /* what is in the app: two pages, handwriting, a picture, a recording */
  const mine = await A.call(async function () { const C = MarginCore, nb = await C.createNotebook("Mine", "blue"), n = (await C.notesIn(nb.id))[0], n2 = await C.createNote(nb.id, "S1P2", null);
    const cv = document.createElement("canvas"); cv.width = 200; cv.height = 100; cv.getContext("2d").fillRect(5, 5, 90, 90); const i = await C.createImage(n.id, await new Promise(r => cv.toBlob(r, "image/png")), 200, 100); await C.createAudio(n.id, new Blob([new Uint8Array(9000)], { type: "audio/webm;codecs=opus" }), Date.now(), 9, []);
    await C.saveNote(n.id, { html: '<p>my first page</p><figure class="imgblock" contenteditable="false" data-img="' + i.id + '" data-pct="50"></figure>' }); await C.saveNote(n2.id, { html: "<p>my second page</p>" }); return { nb: nb.id, n: n.id, n2: n2.id }; });
  await A.addStrokes(mine.n, ["one", "two"]);
  /* the file: another device's notebook of forty pages and 120 pictures */
  const text = await B.call(async function () { const C = MarginCore, nb = await C.createNotebook("Theirs", "green"), sec = (await C.sectionsIn(nb.id))[0], ids = [(await C.notesIn(nb.id))[0].id];
    for (let k = 2; k <= 40; k++) ids.push((await C.createNote(nb.id, "S1P" + k, sec.id)).id);
    for (let k = 0; k < 40; k++) await C.saveNote(ids[k], { html: "<p>their page " + (k + 1) + "</p>" });
    const cv = document.createElement("canvas"); cv.width = 60; cv.height = 40; cv.getContext("2d").fillRect(5, 5, 30, 30); const b = await new Promise(r => cv.toBlob(r, "image/png"));
    for (let k = 0; k < 120; k++) await C.createImage(ids[k % 40], b, 60, 40);
    return await (await C.exportFile({ bytes: "all" })).text(); });
  const good = JSON.parse(text), PNG = Buffer.from(good.assets.find(a => a.data).data.split(",")[1], "base64");
  T.eq("the file to be damaged is a good one: 40 pages, 120 attachments", good.notes.length === 40 && good.assets.filter(a => a.kind === "image").length === 120, [good.notes.length, good.assets.length]);

  const press = async f => { await quiet(A); await A.ev(`document.getElementById("setDlg").open || document.getElementById("dataDlg").open || document.getElementById("dataBtn").click()`); await pick(A, "#importFile", f); return until(() => said(A), 60000); };
  /* mode: how a page that is in both is treated; he can choose any of the four */
  const bad = async (what, name, data, sentence) => { const f = file(name, data), was = await dumpAll(A), s = await press(f); await sleep(300); const now = await dumpAll(A), d = differ(was, now);
    T.eq(what + ": what was in the app is in it, letter for letter, and nothing of the file", !d.length, d.length + " records: " + d.slice(0, 4).join(", "));
    T.eq(what + ": one plain sentence", plainly(s) && sentence.test(s), s);
    T.eq(what + ": he can see it, over the open window", await inSight(A)); return s; };
  const at = (t, i, c) => t.slice(0, i) + c + t.slice(i + 1), assets = text.indexOf('"assets":['), some = text.indexOf('"data":"data:image/png;base64,', assets + Math.round((text.length - assets) * .7));

  const many = JSON.parse(text), again = t => { const o = JSON.parse(JSON.stringify(many)); const r = x => typeof x === "string" ? x.replace(/^(nb|nt|sec|img|ink)_/, "$1_z" + t) : x; o.notebooks.forEach(x => x.id = r(x.id)); o.sections.forEach(x => { x.id = r(x.id); x.notebookId = r(x.notebookId); }); o.notes.forEach(x => { x.id = r(x.id); x.notebookId = r(x.notebookId); x.sectionId = r(x.sectionId); }); o.assets.forEach(x => { x.id = r(x.id); x.noteId = r(x.noteId); }); o.assets.forEach(x => { x.pad = "x".repeat(120000); }); return JSON.stringify(o); };      /* the same file under other names, large enough to be read in several stretches */
  /* since lane A's night: what is whole in a broken file comes in, and it says what is missing. What is here is never touched. */
  const partly = async (what, name, t, data, sentence) => { const f = file(name, data), was = await dumpAll(A), s = await press(f); await sleep(500); const now = await dumpAll(A), d = differ(was, now, true).filter(x => x !== "meta/recent changed"), p = Object.keys(now.notes).filter(k => k.startsWith("nt_z" + t)).length;
    T.eq(what + ": what was in the app is in it, letter for letter", !d.length, d.slice(0, 4)); T.eq(what + ": all forty pages come in", p === 40, p); T.eq(what + ": it says what is missing", plainly(s) && sentence.test(s), s); T.eq(what + ": he can see it, over the open window", await inSight(A)); };
  /* since b265 also among the typed pages (A10): it was refused whole there. Every page that stands whole in the file comes in, word for word, and of the torn one what can be read. */
  const torn = async (what, name, t, x, data, sentence) => { const f = file(name, data), was = await dumpAll(A), s = await press(f); await sleep(500); const now = await dumpAll(A), d = differ(was, now, true).filter(x => x !== "meta/recent changed"), whole = JSON.parse(x).notes.filter(n => data.includes(JSON.stringify(n))), gone = whole.filter(n => !now.notes[n.id] || now.notes[n.id].html !== n.html), p = Object.keys(now.notes).filter(k => k.startsWith("nt_z" + t)).length;
    T.eq(what + ": what was in the app is in it, letter for letter", !d.length, d.slice(0, 4)); T.eq(what + ": every page that is whole in the file comes in, and one torn page at most", whole.length > 1 && whole.length < 40 && !gone.length && p - whole.length <= 1, [whole.length, p, gone.length]); T.eq(what + ": one plain sentence says that something is missing", plainly(s) && sentence.test(s), s); T.eq(what + ": he can see it, over the open window", await inSight(A)); };
  T.head("a file that is cut off:");
  { const x = again("k"); await partly("cut off at 70 %, in the middle of the pictures", "cut70.json", "k", x.slice(0, Math.floor(x.length * .7)), /cut off: all typed pages were in it/); } await snap(A, "backup-cut");
  { const x = again("h"); await torn("cut off after half of the notes", "cuthalf.json", "h", x, x.slice(0, x.indexOf("their page 20")), /cut off/); }
  await partly("only the last letter is missing", "cut1.json", "l", again("l").slice(0, -1), /cut off/);
  await bad("cut off after the first letters", "cut20.json", text.slice(0, 20), /cut off|isn't a Nibleaf backup/);

  T.head("a file with one byte changed:");
  { const x = again("q"), k = x.indexOf('"data":"data:image/png;base64,', Math.round(x.length * .9)); await partly("a quotation mark near the end", "byte1.json", "q", at(x, x.indexOf('"kind"', k), "x"), /damaged/); }
  { const x = again("m"); await partly("a bracket between two pictures", "byte2.json", "m", at(x, x.lastIndexOf("},{") + 2, ";"), /damaged/); }
  { const x = again("n"); await torn("in the notes", "byte3.json", "n", x, at(x, x.indexOf('"title"') + 7, "#"), /damaged/); }
  { /* in the middle of a picture the file can still be read: everything else is worth having, and it says so */
    const f = file("byte4.json", at(text, some + 60, "!")), was = await dumpAll(A), s = await press(f); await sleep(400); const now = await dumpAll(A), d = differ(was, now, true), pics = Object.values(now.assets).filter(a => a.kind === "image" && !was.assets[a.id]), notes = Object.keys(now.notes).length - Object.keys(was.notes).length;
    T.eq("in one of the 120 pictures: what was here is untouched", !d.length, d.slice(0, 4));
    T.eq("in one of the 120 pictures: all the pages and the other 119 come in", notes === 40 && pics.length === 120 && pics.filter(a => /^BLOB/.test(a.blob)).length === 119, [notes, pics.length, pics.filter(a => /^BLOB/.test(a.blob)).length]);
    T.eq("in one of the 120 pictures: the report says that one picture is damaged", plainly(s) && /1 (picture|attachment)/.test(s) && /damaged/.test(s), s); await snap(A, "backup-onepic");
    /* the way on: the good file, opened after it, puts the missing picture back */
    const s2 = await press(file("good.json", text)); await sleep(400); const then = await dumpAll(A); T.eq("the undamaged file, opened after it, fills in that one picture", good.assets.filter(a => a.kind === "image" && /^BLOB/.test((then.assets[a.id] || {}).blob)).length === 120, s2);
  }

  T.head("files that are no backup:");
  await bad("an empty file", "empty.json", "", /empty/);
  for (const [n, d] of [["another program's settings.json", '{"name":"left-pad","version":"1.0.0","notes":["a"],"notebooks":[],"assets":[{"id":"x"}]}'], ["a list.json", "[1,2,3]"], ["only a word.json", "null"], ["words.json", "Dear all, please find attached"], ["half.json", '{"name":'],
    ["a zip.zip", zip([["word/document.xml", "<x/>"], ["a.json", text.slice(0, 900)]])], ["a zip renamed.json", zip([["a.txt", "hello"]])], ["a picture renamed.json", PNG], ["thirty megabytes of nothing.json", Buffer.alloc(30e6, 7)]]) await bad(n, n, d, /isn't a Nibleaf backup/);
  await snap(A, "backup-other");

  T.head("a backup from a newer Nibleaf, with things in it this one does not know:");
  { const id = k => "new_" + k, now = Date.now(), nb = { ...good.notebooks[0], id: id("nb"), name: "Newer", ribbon: "red", groupId: null }, page = { ...good.notes[0], id: id("p"), notebookId: nb.id, sectionId: null, title: "S1P1", html: "<p>from the future</p>", mood: { a: [1, 2] }, lastEdited: now };
    const f = file("newer.json", JSON.stringify({ app: "margin", format: 99, schema: 99, exportedAt: now, shine: true, notebooks: [nb], notes: [page], practices: [], groups: [], sections: [], chunks: [], ribbons: [{ id: "r1" }], meta: { hologram: 1 }, assets: [{ id: id("a"), noteId: page.id, kind: "hologram", data: good.assets.find(a => a.data).data, spin: 3, createdAt: now, lastEdited: now }] }));
    const was = await dumpAll(A), s = await press(f); await sleep(300); const then = await dumpAll(A), d = differ(was, then, true), p = then.notes[page.id];
    T.eq("what was here is untouched, the page is there", !d.length && !!p && p.html === page.html, [d.slice(0, 3), !!p]); T.eq("what this Nibleaf does not know is kept with the page", !!p && p.mood && p.mood.a[1] === 2 && then.notebooks[nb.id].ribbon === "red" && then.assets[id("a")].kind === "hologram" && /^BLOB/.test(then.assets[id("a")].blob), then.assets[id("a")]);
    T.eq("it says to update the app here", plainly(s) && /newer version of the app/.test(s) && /Update the app/.test(s), s); await snap(A, "backup-newer"); }

  T.head("a backup whose records are half nonsense:");
  { const now = Date.now(), n = (id, o) => ({ id, notebookId: "odd_nb", sectionId: null, title: "S1P9", html: "<p>fine</p>", createdAt: now, lastEdited: now, deletedAt: null, ...o }), pts = [100, 200, .6, 160, 205, .6, 220, 200, .6];
    const odd = { app: "margin", format: 9, schema: 6, exportedAt: now, sections: { not: "a list" }, groups: [null, 4, { id: "odd_g", name: ["x"], parentId: 9 }], chunks: "none", practices: [{ id: 3 }, "x"], notebooks: [null, "x", {}, { id: 7, name: "seven" }, { id: "odd_nb", name: 2027, colour: {}, order: "first", createdAt: "yesterday", lastEdited: "never" }],
      notes: [null, 5, "words", [], {}, { title: "no id" }, { id: { a: 1 }, html: "x" }, { id: 12, notebookId: "odd_nb", html: "x" }, n("odd_1", { title: "S1P1" }), n("odd_2", { html: 17, title: { a: 1 }, tags: "x", covers: 5, lastEdited: "later", createdAt: null }), n("odd_3", { html: null, title: "S1P3", notebookId: 99, sectionId: [], chunkId: {} }), n("odd_4", { title: "S1P4", html: '<p>with ink</p><figure class="imgblock" contenteditable="false" data-img="odd_pic" data-pct="50"></figure>' }), n(mine.n, { html: 5, title: null, lastEdited: "x" })],
      assets: [null, 3, {}, { id: 5 }, { id: "odd_ink", noteId: "odd_4", kind: "page", strokes: [null, 7, { id: "s0", tool: "pen", colour: "ink", width: 3 }, { id: "s1", t: now, tool: "pen", colour: "ink", width: 3, pts }, { id: "s2", t: now, tool: "pen", colour: "blue", width: 3, pts: [100, null, .6, "x", 300, .6, 200, 300, null] }], lastEdited: now, createdAt: now }, { id: "odd_pic", noteId: "odd_4", kind: "image", data: 5, w: "wide", h: -4, lastEdited: now }, { id: "odd_pic2", noteId: 8, kind: {}, strokes: "lots" }],
      meta: { presets: 5, cfg: "x", toolMem: [], sort: 4, nbFold: 3, pageExtra: { odd_4: "tall", odd_1: 300 } } };
    const was = await dumpAll(A), s = await press(file("odd.json", JSON.stringify(odd))); await sleep(500); const then = await dumpAll(A), d = differ(was, then, true).filter(x => x !== "meta/pageExtra");
    T.eq("what was here is untouched", !d.length, d.slice(0, 4));
    T.eq("the pages that can be read are there, with their one good and one mended stroke", ["odd_1", "odd_2", "odd_3", "odd_4"].every(k => then.notes[k] && typeof then.notes[k].html === "string" && typeof then.notes[k].title === "string") && then.assets.odd_ink.strokes.length === 2, [Object.keys(then.notes).filter(k => /^odd/.test(k)), (then.assets.odd_ink || {}).strokes]);
    T.eq("no record without a name of its own came in", !Object.values(then).some(st => Object.keys(st).some(k => /^(\d+|\[object.*|undefined|null)$/.test(k))));
    T.eq("the report counts what was left out", plainly(s) && /\d+ entries in it made no sense and were left out/.test(s), s); await snap(A, "backup-odd");
    let shown = true; for (const k of ["odd_4", "odd_2", "odd_3", "odd_1"]) { await A.open(then.notes[k].notebookId, k).catch(() => { shown = false; }); } T.eq("each of them opens", shown);
    await A.open(mine.nb, mine.n); T.eq("and his own page looks as it did", /my first page/.test(await A.bodyText()));
    /* the same file into an empty browser, whose settings all come from the file: it has to start again after it */
    const E = await openDevice("empty"); await E.ev(`document.getElementById("dataBtn").click()`); await pick(E, "#importFile", path.join(dir, "odd.json")); await until(() => said(E)); await sleep(300); let up = true; try { await E.reload(); await until(() => E.ev(`!!document.body.dataset.view`)); await sleep(500); await E.open("odd_nb", "odd_1"); } catch (e) { up = String(e); }
    T.eq("a new device that opened it starts again and shows the page", up === true && /fine/.test(await E.bodyText()) && !E.errors.length, [up, E.errors.slice(0, 2)]); await E.close(); }

  T.head("the way there is interrupted:");
  {
    /* hardly any room left: words and handwriting come, no picture is begun that would take the last of it; the same file goes on later */
    { const little = text.replace(/"(nb|nt|sc|sec|img|ink|aud)_/g, '"$1_room'), f = file("little.json", little), was = await dumpAll(A); await A.ev(`(function(){ window.__est = navigator.storage.estimate; navigator.storage.estimate = () => Promise.resolve({ quota: 1000000000, usage: 985000000 }); return 1; })()`);
      let s = await press(f); await sleep(300); await A.ev(`navigator.storage.estimate = window.__est; 1`); let now = await dumpAll(A), d = differ(was, now, true).filter(x => x !== "meta/recent changed"), n = r => Object.keys(r).filter(k => /_room/.test(k)).length;
      T.eq("fifteen megabytes left: the pages come in, no picture does, and it says so", !d.length && n(now.notes) === 40 && !Object.keys(now.assets).some(k => /^img_room/.test(k)) && plainly(s) && /There was no room for 120 pictures/.test(s), [d.slice(0, 3), n(now.notes), n(now.assets), s]);
      s = await press(f); await sleep(300); now = await dumpAll(A); T.eq("with room again the same file brings the pictures", Object.keys(now.assets).filter(k => /^img_room/.test(k)).length === 120 && n(now.notes) === 40, s); }
    /* the storage gives up in the middle although it had promised room */
    await A.ev(`(function(){ const put = IDBObjectStore.prototype.put; let n = 0; window.__put = put; IDBObjectStore.prototype.put = function(){ const r = put.apply(this, arguments), t = this.transaction; if (t.db.name === "margin" && this.name === "assets" && ++n > 60) Promise.resolve().then(() => { try { t.abort(); } catch (e) {} }); return r; }; return 1; })()`);
    const f = file("full.json", again("f")); let was = await dumpAll(A), s = await press(f); await sleep(300); await A.ev(`IDBObjectStore.prototype.put = window.__put; 1`); let now = await dumpAll(A), d = differ(was, now, true).filter(x => x !== "meta/recent changed");
    T.eq("the storage refuses in the middle: what was here is untouched, and it says that only a part came in", !d.length && plainly(s) && /There was no room for/.test(s) && /open the same file again/.test(s), [d.slice(0, 3), s]);
    s = await press(f); await sleep(300); now = await dumpAll(A); const c = Object.keys(now.assets).filter(k => /^img_zf/.test(k)).length, p = Object.keys(now.notes).filter(k => /^nt_zf/.test(k)).length; T.eq("opened once more it is complete, and nothing is there twice", c === 120 && p === 40, [c, p, s]);
    /* the app is closed in the middle */
    was = await dumpAll(A); await quiet(A); await A.ev(`(function(){ const put = IDBObjectStore.prototype.put, read = Blob.prototype.arrayBuffer; let n = 0; window.__half = false; IDBObjectStore.prototype.put = function(){ if (this.name === "assets") n++; return put.apply(this, arguments); }; Blob.prototype.arrayBuffer = function(){ if (n > 20){ window.__half = true; return new Promise(() => {}); } return read.call(this); }; return 1; })()`);
    const g = file("closed.json", again("c")); await A.ev(`document.getElementById("dataBtn").click()`); await pick(A, "#importFile", g); await until(() => A.ev("window.__half"), 30000);
    const two = await A.openWindow(); await two.cdp.send("Page.navigate", { url: APP + "?two=1" }); await waitFor(two.cdp, `typeof MarginCore === "object" && document.readyState === "complete"`, "the second window"); await sleep(3000); T.eq("a second window, opened meanwhile, does not take it for closed", await ev(two.cdp, `document.getElementById("notice").hidden`), await ev(two.cdp, `document.getElementById("noticeText").textContent`)); await fetch(`${CDP}/json/close/${two.id}`); A.tabs.pop();
    await A.kill(); await A.boot(); await sleep(400); now = await dumpAll(A); d = differ(was, now, true).filter(x => !/^meta/.test(x)); const got = Object.keys(now.assets).filter(k => /^img_zc/.test(k)).length;
    const t = await until(() => said(A), 9000); T.eq("closed in the middle (" + got + " of 120 pictures there, no page yet): opened again, it says so and what to do", !d.length && got > 0 && got < 120 && plainly(t) && /closed before the backup/.test(t) && /once more/.test(t), [d.slice(0, 3), t]); await snap(A, "backup-closed");
    s = await press(g); await sleep(300); now = await dumpAll(A); T.eq("opened once more it is complete", Object.keys(now.assets).filter(k => /^img_zc/.test(k)).length === 120 && Object.keys(now.notes).filter(k => /^nt_zc/.test(k)).length === 40, s);
    await A.reload(); await sleep(2500); T.eq("and the next start says nothing any more", !(await said(A)), await said(A)); }
}

/* ================= 2. PDFs ================= */
/* a real PDF, written by hand; every page with its number, some words and a frame. bad: this one page is not there; the pages hang in three groups, as in real files, so that the others can be found without it */
const makePdf = (n, bad) => { const o = ["<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Kids [${Array.from({ length: n }, (_, i) => `${3 + i * 2} 0 R`).join(" ")}] /Count ${n} >>`];
  for (let i = 0; i < n; i++) { const c = `BT /F1 24 Tf 40 780 Td (Sheet ${i + 1} of the long file) Tj ET 2 w 20 20 555 802 re S`; o.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${4 + i * 2} 0 R /Resources << /Font << /F1 ${3 + n * 2} 0 R >> >> >>`, `<< /Length ${c.length} >>\nstream\n${c}\nendstream`); }
  o.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  if (bad) { const f = o.length, group = (a, b) => `<< /Type /Pages /Parent 2 0 R /Kids [${Array.from({ length: b - a + 1 }, (_, i) => (a + i === bad ? 4 : 3 + (a + i - 1) * 2) + " 0 R").join(" ")}] /Count ${b - a + 1} >>`; o[1] = `<< /Type /Pages /Kids [${f + 1} 0 R ${f + 2} 0 R ${f + 3} 0 R] /Count ${n} >>`; o.push(group(1, bad - 1), group(bad, bad), group(bad + 1, n)); }
  let s = "%PDF-1.4\n"; const at = []; o.forEach((b, i) => { at.push(s.length); s += `${i + 1} 0 obj\n${b}\nendobj\n`; }); const x = s.length;
  return s + `xref\n0 ${o.length + 1}\n0000000000 65535 f \n` + at.map(k => String(k).padStart(10, "0") + " 00000 n \n").join("") + `trailer << /Size ${o.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`; };
/* one page behind the password "open", made with qpdf */
const LOCKED = Buffer.from("JVBERi0xLjQKJb/3ov4KMSAwIG9iago8PCAvUGFnZXMgMiAwIFIgL1R5cGUgL0NhdGFsb2cgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL0NvdW50IDEgL0tpZHMgWyAzIDAgUiBdIC9UeXBlIC9QYWdlcyA+PgplbmRvYmoKMyAwIG9iago8PCAvQ29udGVudHMgNCAwIFIgL01lZGlhQm94IFsgMCAwIDU5NSA4NDIgXSAvUGFyZW50IDIgMCBSIC9SZXNvdXJjZXMgPDwgL0ZvbnQgPDwgL0YxIDUgMCBSID4+ID4+IC9UeXBlIC9QYWdlID4+CmVuZG9iago0IDAgb2JqCjw8IC9MZW5ndGggNTAgL0ZpbHRlciAvRmxhdGVEZWNvZGUgPj4Kc3RyZWFtCv23Zt/M1oembeUCy2PR+h0QsBUhdAio7LXFe3pVjCYKoBQrgA9frIOyJyg38JaNgV2eZW5kc3RyZWFtCmVuZG9iago1IDAgb2JqCjw8IC9CYXNlRm9udCAvSGVsdmV0aWNhIC9TdWJ0eXBlIC9UeXBlMSAvVHlwZSAvRm9udCA+PgplbmRvYmoKNiAwIG9iago8PCAvRmlsdGVyIC9TdGFuZGFyZCAvTGVuZ3RoIDQwIC9PIDxiYmZiYjlhMGQzY2VkOGQ2Nzg1MWE0MWQzMDY1NGJiZjUzZWJjNWQ5NTZkODc3MjFiNmYyYzIyYWU0OGE1YjY0PiAvUCAtNCAvUiAyIC9VIDxhMWJkM2JhMDMyYzdkNDA0NjNiNjk5NzliN2JkMWQ2YzY4NTRjMjhjOTQyNjUzMWNiOGIyMGJlMDA3M2Q1NGQzPiAvViAxID4+CmVuZG9iagp4cmVmCjAgNwowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMTUgMDAwMDAgbiAKMDAwMDAwMDA2NCAwMDAwMCBuIAowMDAwMDAwMTIzIDAwMDAwIG4gCjAwMDAwMDAyNTEgMDAwMDAgbiAKMDAwMDAwMDM3MSAwMDAwMCBuIAowMDAwMDAwNDQxIDAwMDAwIG4gCnRyYWlsZXIgPDwgL1Jvb3QgMSAwIFIgL1NpemUgNyAvSUQgWzwxN2ViZDI4ZTFkMjYzMDI5MjUxYTZlOTliYjgxYjliMD48MTdlYmQyOGUxZDI2MzAyOTI1MWE2ZTk5YmI4MWI5YjA+XSAvRW5jcnlwdCA2IDAgUiA+PgpzdGFydHhyZWYKNjQ3CiUlRU9GCg==", "base64");

async function pdf(){
  const D = A = await openDevice("tablet"), errs = D.errors;
  /* every canvas the app makes: how many points they hold at one time is what a tablet dies of */
  const watch = () => D.ev(`(function(){ if (window.__cv) return 1; window.__cv = []; window.__most = 0; const mk = Document.prototype.createElement; Document.prototype.createElement = function(n){ const e = mk.apply(this, arguments); if (/^canvas$/i.test(n)) __cv.push(e); return e; };
    setInterval(() => { const s = __cv.reduce((a, c) => a + c.width * c.height, 0); if (s > window.__most) window.__most = s; }, 15); return 1; })()`);
  const held = () => D.ev(`__cv.reduce((a, c) => a + c.width * c.height, 0)`), heap = async () => { await D.cdp.send("HeapProfiler.collectGarbage"); return (await D.cdp.send("Runtime.getHeapUsage")).usedSize / 1e6; };
  const fixture = () => D.call(async function () { const C = MarginCore, nb = await C.createNotebook("Lecture " + Date.now(), "slate"), s1 = (await C.sectionsIn(nb.id))[0], first = (await C.notesIn(nb.id))[0], ids = [first.id]; for (let k = 2; k <= 4; k++) ids.push((await C.createNote(nb.id, "S1P" + k, s1.id)).id);
    for (const id of ids) await C.saveNote(id, { title: "S1P" + (ids.indexOf(id) + 1), sectionId: s1.id, html: "<p>my page " + (ids.indexOf(id) + 1) + "</p>" }); return { nb: nb.id, ids }; });
  const give = async f => { await quiet(D); await D.ev(`document.getElementById("hint").textContent = ""; 1`); await pick(D, "#ffFile", f); };
  const rows = () => D.call(() => [...document.querySelectorAll("#ffDlg[open] .ffrow")].map(b => b.querySelector("b").textContent)), warn = () => D.call(() => [...document.querySelectorAll("#ffDlg[open] .ffwarn")].map(b => b.textContent).join(" "));
  const tap = words => D.call(function (w) { const b = [...document.querySelectorAll("#ffDlg[open] .ffrow")].find(x => x.querySelector("b").textContent.startsWith(w)); if (!b) return false; b.click(); return true; }, words);
  const asked = () => until(() => D.ev(`!!document.querySelector("#ffDlg[open] .ffrow, #ffDlg[open] .ffwarn")`), 30000), shut = () => D.ev(`document.querySelectorAll("dialog[open]").forEach(d => d.close()); 1`);
  const titles = nb => D.call(async function (nb) { const C = MarginCore; return C.sortPages(await C.notesIn(nb)).map(n => n.title); }, nb), books = () => D.call(async () => (await MarginCore.allNotebooks()).filter(b => !b.deletedAt).map(b => b.name));
  /* how far it is, read off the screen, and the button beside it */
  const going = () => D.call(function () { const n = [...document.querySelectorAll(".notice")].find(x => x.offsetParent && /Page \d+ of/.test(x.textContent)); if (!n) return null; const m = /Page (\d+) of (\d+)/.exec(n.textContent), b = [...n.querySelectorAll("button")].find(b => /stop/i.test(b.textContent)), r = b && b.getBoundingClientRect(); return { at: +m[1], of: +m[2], stop: !!b && r.width > 0 && r.height >= 30 }; });
  const until500 = k => until(async () => { const g = await going(); return g && g.at >= k ? g : null; }, 90000), stop = () => D.call(function () { const b = [...document.querySelectorAll(".notice button")].find(b => b.offsetParent && /stop/i.test(b.textContent)); if (b) b.click(); return !!b; });
  const which = v => D.call(function (v) { const i = document.getElementById("ffWhich"); if (!i) return false; i.value = v; i.dispatchEvent(new Event("input", { bubbles: true })); return true; }, v);
  const long = file("a long file.pdf", makePdf(500)), fx = await fixture(), was = ["S1P1", "S1P2", "S1P3", "S1P4"];

  T.head("a PDF of 500 pages, as pages, stopped on the way:");
  await D.open(fx.nb, fx.ids[1]); await watch(); let t0 = Date.now(); await give(long); await asked(); const ask = Date.now() - t0;
  T.eq("the window is there quickly (" + (ask / 1000).toFixed(1) + " s) and says that 200 can come in at once", ask < 15000 && /first 200/.test(await warn()), await warn()); await snap(D, "pdf-ask");
  let before = await dumpAll(D); await tap("As pages"); let g = await until500(6); await snap(D, "pdf-going"); T.eq("how far it is can be seen, with a button to stop", !!g && g.of === 200 && g.stop, g);
  T.eq("it can be stopped", await stop()); t0 = Date.now(); let s = await until(async () => { const x = await said(D); return x && !/^Page \d/.test(x) ? x : ""; }, 30000); T.eq("it stops at once, and says in one sentence that nothing was added", plainly(s) && /[Ss]topped/.test(s) && Date.now() - t0 < 8000, [s, Date.now() - t0]); await snap(D, "pdf-stopped");
  T.eq("the notebook is as it was: four pages, the old numbers, the old words", JSON.stringify(await titles(fx.nb)) === JSON.stringify(was) && !differ(before, await dumpAll(D), true).filter(x => /^(notebooks|sections)/.test(x)).length, await titles(fx.nb));
  T.eq("nothing half-made is left alive", await D.call(async function (nb, ids) { const n = await MarginCore.allNotes(); const a = []; await MarginCore.eachRecord("assets", x => { if (!x.deletedAt && x.kind === "image") a.push(x.id); }); return n.filter(x => !x.deletedAt && ids.indexOf(x.id) < 0).length + a.length; }, fx.nb, fx.ids) === 0);
  await sleep(500); T.eq("no drawing surface is held any longer", await held() < 12e6, await held());

  T.head("the same file again, some of its pages, and closed in the middle:");
  await give(long); T.eq("the button works again at once", !!(await asked()) && (await rows())[0] === "As pages to write on", await rows());
  await which("301-330"); await tap("As pages"); await until500(8); await D.kill(); await D.boot(); await sleep(300);
  s = await until(() => said(D), 12000); let now = await titles(fx.nb); await snap(D, "pdf-closed"); const inn = now.length - 4;
  T.eq("opened again it says that Nibleaf was closed, how many pages are there (" + inn + ") and how to get the rest", plainly(s) && /closed/.test(s) && new RegExp("\\b" + inn + " of (its |the )?30").test(s), [s, now.length]);
  T.eq("no empty page is left over, and the pages behind have numbers without a gap", inn >= 5 && inn < 30 && now.every((x, i) => x.startsWith("S1P" + (i + 1))) && await D.call(async nb => (await MarginCore.notesIn(nb)).every(n => /my page|data-pdfpage/.test(n.html)), fx.nb), now);
  T.eq("his own four pages are as they were", await D.call(async function (ids) { for (let i = 0; i < 4; i++) { const n = await MarginCore.getNote(ids[i]); if (n.deletedAt || n.html !== "<p>my page " + (i + 1) + "</p>") return n; } return true; }, fx.ids) === true);
  await D.reload(); await sleep(2500); T.eq("the next start says nothing any more", !(await said(D)), await said(D));

  T.head("50 of its pages to the end, from Home, as a notebook of their own:");
  await D.ev(`location.hash = "#/"`); await sleep(900); await watch(); const h0 = await books(); await give(long); await asked(); await sleep(1200); await D.ev("window.__most = 0; 1"); T.eq("on Home too he can say which pages", await which("401-450")); await tap("A new notebook"); await until500(10); const m0 = await heap();
  /* a second window of Margin, opened meanwhile, must not take the half-finished notebook for one that was left behind by a closed app */
  const two = await D.openWindow(); await two.cdp.send("Page.navigate", { url: APP + "?two=1" }); await waitFor(two.cdp, `typeof MarginCore === "object" && document.readyState === "complete"`, "the second window"); g = await until(async () => { const x = await going(); return x && x.at >= 44 ? x : null; }, 240000); const m1 = await heap();
  T.eq("the memory does not grow with the pages (" + m0.toFixed(0) + " MB at page 10, " + m1.toFixed(0) + " MB at page 44)", !!g && m1 - m0 < 25, [m0, m1]); T.eq("never more than two pages are held as pictures at one time", await D.ev("__most") < 14e6, await D.ev("__most"));
  T.eq("a second window, opened meanwhile, says nothing and touches nothing", await ev(two.cdp, `document.getElementById("notice").hidden`), await ev(two.cdp, `document.getElementById("noticeText").textContent`)); await fetch(`${CDP}/json/close/${two.id}`); D.tabs.pop();
  await until(() => D.ev(`/50 pages are there/.test(document.getElementById("hint").textContent)`), 60000); const nb = await D.ev(`location.hash.split("/")[2]`); now = await titles(nb);
  T.eq("a new notebook with 50 pages, in order", (await books()).length === h0.length + 1 && now.length === 50 && now.every((x, i) => x.startsWith("S1P" + (i + 1))), [now.length, now.slice(0, 3), now.slice(-2)]);
  T.eq("the last of them is sheet 450", await D.call(async function (nb) { const l = MarginCore.sortPages(await MarginCore.notesIn(nb)); return l[49].words; }, nb) === "Sheet 450 of the long file"); await sleep(600); T.eq("and all drawing surfaces are let go", await held() < 14e6, await held());
  await D.ev(`location.hash = "#/"`); await sleep(900); const h1 = await books(); await give(long); await asked(); await tap("A new notebook"); await until500(4); await stop(); await until(async () => { const x = await said(D); return x && !/^Page \d/.test(x) ? x : ""; }, 30000); T.eq("a notebook that was stopped on the way is not left behind, empty", JSON.stringify(await books()) === JSON.stringify(h1), [h1, await books()]);

  T.head("as one attached file:");
  await D.open(fx.nb, fx.ids[2]); await give(long); await asked(); await tap("As an icon"); const chip = await until(() => D.ev(`(document.querySelector("#body .filechip") || {}).textContent`)); T.eq("the 500 pages hang on the page as one icon", /a long file\.pdf/.test(chip || ""), chip); T.eq("whole, letter for letter", await D.call(async () => { const a = await MarginCore.getAsset(document.querySelector("#body .filechip").getAttribute("data-file")); return a.blob.size; }) === fs.statSync(long).size);

  T.head("PDFs that cannot be shown:");
  const whole = Buffer.from(makePdf(12), "latin1"), mess = Buffer.from(whole); for (let i = 40; i < mess.length; i++) mess[i] = (i * 7919) % 251;
  for (const [what, name, data, sentence, icon] of [["locked with a password", "locked.pdf", LOCKED, /password/, true], ["damaged from the first page on", "damaged.pdf", mess, /damaged/, true], ["only its first letters", "short.pdf", "%PDF-1.4\n", /damaged/, true], ["0 bytes", "empty.pdf", "", /empty/, false], ["a text with the name of a PDF", "letter.pdf", "Dear all, please find attached", /not a PDF|damaged/, true]]) {
    await D.open(fx.nb, fx.ids[3]); before = await titles(fx.nb); await give(file(name, data)); await until(async () => (await said(D) && !/^Reading/.test(await said(D))) || (await warn()), 20000); const w = (await warn()) || (await said(D)), r = await rows();
    T.eq(what + ": one plain sentence", plainly(w) && sentence.test(w), w); T.eq(what + (icon ? ": it can still hang on the page as an icon, and no pages are offered" : ": nothing is offered"), icon ? r.length === 1 && /icon/.test(r[0]) : !r.length, r); if (what[0] === "l") await snap(D, "pdf-locked"); await shut(); await sleep(200); T.eq(what + ": the notebook is as it was", JSON.stringify(await titles(fx.nb)) === JSON.stringify(before)); }
  { /* one damaged page among good ones: which one is said, and the others can come in without it */
    const f = file("one bad page.pdf", makePdf(5, 3)), done = async () => (await said(D)) || await D.ev(`/pages? (is|are) there/.test(document.getElementById("hint").textContent)`);
    await D.open(fx.nb, fx.ids[3]); before = await titles(fx.nb); await give(f); await asked(); await tap("As pages"); await until(done, 40000); const x = await said(D);
    T.eq("one page of five is damaged: which one, and how to go on without it", plainly(x) && /^Page 3 of/.test(x) && /Nothing was added/.test(x) && JSON.stringify(await titles(fx.nb)) === JSON.stringify(before), [x, (await titles(fx.nb)).length - before.length]); await snap(D, "pdf-badpage");
    await D.open(fx.nb, fx.ids[3]); await give(f); await asked(); await which("1-2, 4-5"); await tap("As pages"); await until(async () => (await titles(fx.nb)).length === before.length + 4, 40000); await sleep(600); T.eq("without it the other four come in", (await titles(fx.nb)).length === before.length + 4 && !(await said(D)), [await said(D), await titles(fx.nb)]); }
  { /* cut off in the middle: what is still in it can come in, or it says so; no empty pages without a word */
    await D.open(fx.nb, fx.ids[3]); before = await titles(fx.nb); await give(file("half.pdf", whole.subarray(0, Math.floor(whole.length * .5)))); await asked(); const w = await warn(), r = await rows(); if (process.env.TELL) console.log("half:", w, r, await D.ev(`document.querySelector("#ffDlg").textContent.slice(0, 200)`));
    if (r[0] === "As pages to write on") { await tap("As pages"); await until(async () => (await said(D) && !/^Page \d/.test(await said(D))) || await D.ev(`/pages? (is|are) there/.test(document.getElementById("hint").textContent)`), 40000); const x = await said(D), pg = await D.call(async nb => (await MarginCore.notesIn(nb)).filter(n => /data-pdfpage/.test(n.html)).map(n => n.words || ""), fx.nb); if (process.env.TELL) console.log(x, pg); T.eq("half of a PDF: he is told", plainly(x), x); }
    else T.eq("half of a PDF: he is told", plainly(w) && /damaged/.test(w), w); await shut(); }
  T.eq("no errors in the window", !errs.length, errs.slice(0, 3)); await D.close(); A = null;
}

/* ================= 3. pictures ================= */
/* a grey PNG with a band of noise down its middle: noise, because a photograph does not get smaller either */
const png = (w, h, noise) => { const raw = Buffer.alloc((w + 1) * h), r = randomBytes(1 << 20), n = Math.floor(w * noise), ih = Buffer.alloc(13); for (let y = 0; y < h; y++) { const at = y * (w + 1) + 1, o = (y * 7919) % ((1 << 20) - n); raw.fill(230 - Math.floor(y * 120 / h), at, at + w); r.copy(raw, at + ((w - n) >> 1), o, o + n); }
  ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; const part = (name, d) => { const a = Buffer.alloc(8), c = Buffer.alloc(4); a.writeUInt32BE(d.length, 0); a.write(name, 4, "latin1"); c.writeUInt32BE(CRC(Buffer.concat([a.subarray(4), d])), 0); return Buffer.concat([a, d, c]); };
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", ih), part("IDAT", deflateSync(raw, { level: 1 })), part("IEND", Buffer.alloc(0))]); };
async function picture(){
  const D = A = await openDevice("tablet"), errs = D.errors;
  const nb = await D.call(async () => { const C = MarginCore, b = await C.createNotebook("Pictures", "slate"), n = (await C.notesIn(b.id))[0]; await C.saveNote(n.id, { html: "<p>words of mine</p>" }); return { nb: b.id, first: n.id }; }); let k = 1;
  /* a new page for every picture, with a line of words and one of handwriting on it */
  const fresh = async () => { await D.ev(`document.querySelectorAll("dialog[open]").forEach(d => d.close()); 1`); await quiet(D); k++; const id = await D.call(async function (nb, t) { const C = MarginCore, n = await C.createNote(nb, t, (await C.sectionsIn(nb))[0].id); await C.saveNote(n.id, { html: "<p>words of mine</p>" }); return n.id; }, nb.nb, "S1P" + k); await D.addStrokes(id, ["a"]); await D.open(nb.nb, id); return id; };
  /* the ways in. The file itself comes from the disk, through a picker of its own, so that forty megabytes are not carried by hand */
  await D.ev(`(function(){ const i = document.createElement("input"); i.type = "file"; i.id = "bfFile"; i.multiple = true; document.body.appendChild(i); return 1; })()`);
  const ways = { picked: f => D.ev(`document.getElementById("imgBtn") && (HTMLInputElement.prototype.click = function(){ this.dispatchEvent(new MouseEvent("click")); }, document.getElementById("imgFile").click()); 1`).then(() => pick(D, "#imgFile", f)),
    pasted: async f => { await pick(D, "#bfFile", f); await D.call(() => { const dt = new DataTransfer(); [...document.getElementById("bfFile").files].forEach(x => dt.items.add(x)); document.getElementById("body").dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: dt })); }); },
    dropped: async f => { await pick(D, "#bfFile", f); await D.call(() => { const dt = new DataTransfer(); [...document.getElementById("bfFile").files].forEach(x => dt.items.add(x)); document.getElementById("paper").dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt })); }); },
    "opened as a file": f => pick(D, "#ffFile", f) };
  /* how long nothing could be done while it came in */
  await D.ev(`(function(){ let last = performance.now(); window.__gap = 0; setInterval(() => { const n = performance.now(); window.__gap = Math.max(window.__gap, n - last); last = n; }, 25); return 1; })()`);
  const onPage = id => D.call(async function (id) { const C = MarginCore, figs = [...document.querySelectorAll("#body figure.imgblock")], n = await C.getNote(id), all = await C.assetsFor(id), out = { figs: figs.length, broken: 0, words: /words of mine/.test(n.html), ink: ((await C.getPageInk(id)) || { strokes: [] }).strokes.length, pics: [] };
    for (const f of figs) { const im = f.querySelector("img"); if (f.classList.contains("missing") || !im || !(im.complete && im.naturalWidth)) out.broken++; }
    for (const a of all.filter(a => a.kind === "image")) { const im = new Image(), u = URL.createObjectURL(a.blob); const ok = await new Promise(r => { im.onload = () => r(true); im.onerror = () => r(false); im.src = u; }); const c = document.createElement("canvas"); c.width = 40; c.height = 30; const g = c.getContext("2d"); g.fillStyle = "#f0f"; g.fillRect(0, 0, 40, 30); if (ok) g.drawImage(im, 0, 0, 40, 30); let light = 0; try { const d = g.getImageData(0, 0, 40, 30).data; for (let i = 0; i < d.length; i += 4) light += (d[i] + d[i + 1] + d[i + 2]) / 3; } catch (e) { light = -1200; }
      out.pics.push({ w: a.w, h: a.h, kb: Math.round(a.blob.size / 1024), type: a.blob.type, ok, light: Math.round(light / 1200), used: n.html.includes(a.id) }); } return out; }, id);
  const come = async (way, f, ms = 60000) => { const id = await fresh(); await D.ev("window.__gap = 0; 1"); const t = Date.now(); await ways[way](f); await until(async () => (await D.ev(`[...document.querySelectorAll("#body figure.imgblock img")].some(i => i.complete && i.naturalWidth)`)) || (await said(D)) || await D.ev(`!!document.querySelector("#ffDlg[open] .ffbody")`), ms); const took = (Date.now() - t) / 1000, gap = await D.ev("window.__gap"); await sleep(500); return { id, took, gap, s: await said(D), win: await D.ev(`(document.querySelector("#ffDlg[open] .ffbody") || {}).innerText || ""`), p: await onPage(id) }; };

  T.head("40 MB, 12,000 x 9,000 points:");
  const big = file("a scan.png", png(12000, 9000, .37)); T.eq("the file is that large", fs.statSync(big).size > 38e6, fs.statSync(big).size);
  for (const way of ["picked", "pasted", "dropped"]) { const r = await come(way, big); if (way === "picked") await snap(D, "picture-big"); T.eq(way + ": it is on the page, once, scaled (" + r.took.toFixed(1) + " s)", r.p.figs === 1 && !r.p.broken && r.p.pics.length === 1 && r.p.pics[0].w === 2000 && r.p.pics[0].h === 1500 && r.p.pics[0].kb < 3000, [r.p, r.s]);
    T.eq(way + ": the app could be used meanwhile (the longest pause " + Math.round(r.gap) + " ms)", r.gap < 2500, r.gap); T.eq(way + ": words and handwriting are as they were", r.p.words && r.p.ink === 1, r.p); }

  T.head("pictures nobody can show:");
  const small = png(800, 600, .3), mess = Buffer.from(small); for (let i = 60; i < mess.length; i++) mess[i] = (i * 7919) % 251;
  const heic = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypheic"), Buffer.from([0, 0, 0, 0]), Buffer.from("mif1heic"), randomBytes(4000)]), tiff = Buffer.concat([Buffer.from([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0]), randomBytes(4000)]);
  const BAD = [["damaged from its first line on", "photo.png", mess, /damaged/], ["a HEIC of a telephone", "IMG_1.heic", heic, /HEIC/], ["a TIFF of a scanner", "scan.tif", tiff, /TIFF/], ["0 bytes", "nothing.png", "", /empty/], ["a text with the name of a picture", "letter.jpg", "Dear all, please find attached", /not a picture/]];
  for (const [what, name, data, sentence] of BAD) { const f = file(name, data); for (const way of Object.keys(ways).filter(w => /photo|IMG/.test(name) || w === "picked" || /file/.test(w))) { const r = await come(way, f, 15000), w = r.s || r.win.split("\n").find(l => sentence.test(l)) || r.win;
    T.eq(what + ", " + way + ": one plain sentence", plainly(w) && sentence.test(w), w || "(nothing is said)"); T.eq(what + ", " + way + ": no frame and no picture on the page, nothing lost", !r.p.figs && !r.p.pics.length && r.p.words && r.p.ink === 1, r.p); if (name === "IMG_1.heic") await snap(D, "picture-heic-" + way.slice(0, 6)); } }

  T.head("half of a picture, a drawing, a see-through one, a bad one among good ones:");
  { const r = await come("picked", file("half.png", small.subarray(0, Math.floor(small.length / 2)))); await snap(D, "picture-half"); T.eq("half of it was loaded: that half is on the page, on white, and he is told", r.p.figs === 1 && !r.p.broken && r.p.pics[0].light > 150 && plainly(r.s) && /part of/.test(r.s), [r.p.pics, r.s]); }
  const SVG = '<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="100" width="130" height="70" fill="none" stroke="#1f4fbf" stroke-width="4"/><text x="60" y="140" font-size="18">Sensor</text></svg>', bad = '<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg"><rect x="30"';
  for (const way of ["picked", "pasted"]) { const r = await come(way, file("loop.svg", SVG)); await snap(D, "picture-svg"); T.eq("an SVG, " + way + ": it is there, sharp, dark lines on a light ground", r.p.figs === 1 && !r.p.broken && r.p.pics.length === 1 && (/svg/.test(r.p.pics[0].type) || (r.p.pics[0].w >= 1200 && r.p.pics[0].light > 200)), [r.p, r.s]);
    if (way === "picked") { await D.ev(`document.getElementById("imgTurn").click(); 1`); const t = await until(async () => { const x = (await onPage(r.id)).pics[0]; return x.h > x.w ? x : null; }, 9000); await snap(D, "picture-svg-turned"); T.eq("turned, it is still dark lines on a light ground", !!t && t.light > 200, t); } }
  { const r = await come("picked", file("broken.svg", bad)); T.eq("a broken SVG: one plain sentence, no frame", !r.p.figs && plainly(r.s) && /damaged/.test(r.s), [r.p.figs, r.s]); }
  { const clear = Buffer.from(await D.ev(`(async () => { const c = document.createElement("canvas"); c.width = 300; c.height = 200; const g = c.getContext("2d"); g.fillStyle = "#222"; g.fillRect(20, 20, 60, 10); const b = await new Promise(r => c.toBlob(r, "image/png")); return btoa(String.fromCharCode(...new Uint8Array(await b.arrayBuffer()))); })()`), "base64"); const r = await come("picked", file("clear.png", clear)); T.eq("a see-through picture stands on white, not on black", r.p.figs === 1 && r.p.pics[0].light > 200, [r.p.pics, r.s]); }
  { const r = await come("picked", [file("one.png", png(300, 200, .2)), path.join(dir, "IMG_1.heic"), file("two.png", png(200, 300, .2))]); await until(async () => (await D.ev(`document.querySelectorAll("#body figure.imgblock").length`)) >= 2, 9000); await sleep(400); const p = await onPage(r.id), s = await said(D); T.eq("three at once, one of them a HEIC: the two good ones are there, and he is told about the third", p.figs === 2 && !p.broken && /HEIC/.test(s), [p.figs, s]); }
  T.eq("no errors in the window", !errs.length, errs.slice(0, 3)); await D.close(); A = null;
}

try {
  if (want("backup")) { await backup(); T.eq("no errors in the window", !A.errors.length, A.errors.slice(0, 3)); await A.close(); await B.close(); A = B = null; }
  if (want("pdf")) await pdf();
  if (want("picture")) await picture();
} catch (e) { T.eq("the suite ran to its end", false, e.stack || String(e)); }
finally { try { if (A) await A.close(); if (B) await B.close(); } catch {} fs.rmSync(dir, { recursive: true, force: true }); T.done(); process.exit(process.exitCode || 0); }
