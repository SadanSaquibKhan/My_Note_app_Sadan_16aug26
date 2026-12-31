/* A very large library (point 13 of the night plan, B2 in NEXT.md; his P130, asked twice): 30 notebooks, 3,000 pages with
   handwriting, 600 pictures, 60 recordings. Whatever he does every day must not take longer in it than in a small one, and
   above all must not read the whole library: a tablet that takes 3,000 pages of strokes into memory for one page turn
   stutters today and is thrown out by Android tomorrow.

   Counted, not only timed: how many records each action reads out of storage. A count is the same on every machine.
   Run: node tests/browser-run.mjs large      LARGE_NB=30 LARGE_PAGES=100 for the size, LARGE_ONLY=big without the small one */
import { openTab, openNote, penStroke, line, touchDrag, call, ev, waitFor, sleep, kit, APP } from "./_browser.mjs";
const T = kit();
const NB = Number(process.env.LARGE_NB || 30), PER = Number(process.env.LARGE_PAGES || 100), PICS = Math.round(NB * PER / 5), RECS = NB * 2;

/* every read of the database is counted, by store, with the length of the handwriting that came along */
const COUNT = `(() => { const WHO = ${process.env.LARGE_WHO ? 1 : 0};
  const io = window.__io = { n: {}, calls: {}, ink: 0, big: [], who: {}, reset(){ this.who = {}; this.n = {}; this.calls = {}; this.ink = 0; this.big = []; } };
  const see = (store, list, who) => { io.calls[store] = (io.calls[store] || 0) + 1; io.n[store] = (io.n[store] || 0) + list.length;
    for (const r of list) if (r && r.strokes) io.ink += r.strokes.length;
    if (list.length > ${NB * PER / 2}) io.big.push(store + ":" + list.length + " " + who); };
  const at = () => (new Error().stack || "").split("\\n").slice(3, 9).map(l => (/at (?:async )?([\\w.$<>]+) /.exec(l) || [])[1] || "?").filter(x => !/^(wrap|getAll|open|new|Promise|byIndex)/.test(x)).slice(0, 4).join(" < ");
  for (const [P, name] of [[IDBObjectStore, s => s.name], [IDBIndex, s => s.objectStore.name]]) {
    const all = P.prototype.getAll, one = P.prototype.get;
    P.prototype.getAll = function(){ const q = all.apply(this, arguments), n = name(this), w = at(); q.addEventListener("success", () => see(n, q.result || [], w)); return q; };
    P.prototype.get = function(){ const q = one.apply(this, arguments), n = name(this); q.addEventListener("success", () => see(n, q.result ? [q.result] : [], "")); return q; };
  }
  /* LARGE_WHO=1: which of the app's own questions were asked, to find out who reads */
  if (WHO) addEventListener("DOMContentLoaded", () => { const C = MarginCore; for (const k of Object.keys(C)) if (typeof C[k] === "function" && !/^(live|esc|newId|plainText|display|sort|is|page|ordinary|notesBy|drawer|getMeta|setMeta|deviceId|newStroke|close|rel|stamp|word|preview|numberOf|default|open)/.test(k)) { const f = C[k]; C[k] = function(){ io.who[k] = (io.who[k] || 0) + 1; return f.apply(C, arguments); }; } });
  const go = IDBCursor.prototype.continue; IDBCursor.prototype.continue = function(){ const s = this.source, n = (s.objectStore || s).name + "*"; io.n[n] = (io.n[n] || 0) + 1; return go.apply(this, arguments); };
})();`;

async function library(cdp, { notebooks, per, first, pics, recs }){
  return await call(cdp, async function(notebooks, per, first, pics, recs){
    const C = MarginCore, book0 = await C.createNotebook("Template", "slate"), n0 = (await C.notesIn(book0.id))[0], ink0 = await C.getPageInk(n0.id, { create: true });
    const db = await new Promise((res, rej) => { const r = indexedDB.open("margin"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const cv = document.createElement("canvas"); cv.width = 1000; cv.height = 700; const g = cv.getContext("2d");
    for (let i = 0; i < 400; i++){ g.fillStyle = "hsl(" + (i * 37 % 360) + " 60% 60%)"; g.fillRect(Math.random() * 1000, Math.random() * 700, 60, 40); }
    const pic = await new Promise(r => cv.toBlob(r, "image/jpeg", .85)), sound = new Blob([new Uint8Array(300000)], { type: "audio/webm" });
    const out = { books: [] }; let np = 0, nr = 0;
    for (let b = 0; b < notebooks; b++){
      const nb = await C.createNotebook("Subject " + (b + 1), ["slate", "teal", "blue", "amber"][b % 4]), sec = (await C.sectionsIn(nb.id))[0], own = (await C.notesIn(nb.id))[0], n = b ? per : first, ids = [own.id];
      for (let from = 1; from < n; from += 50) await new Promise((res, rej) => {
        const tx = db.transaction(["notes", "assets"], "readwrite"), ns = tx.objectStore("notes"), as = tx.objectStore("assets");
        for (let p = from; p < Math.min(n, from + 50); p++){
          const id = "nt_big_" + b + "_" + p, t = Date.now() - 1e6 * (n - p); ids.push(id);
          let html = ""; for (let L = 1; L <= 12; L++) html += "<p>Subject " + (b + 1) + " page " + (p + 1) + " line " + L + ": the current through the resistor falls with the voltage</p>";
          ns.put(Object.assign({}, n0, { id, notebookId: nb.id, sectionId: sec.id, title: "S1P" + (p + 1), html, order: (p + 1) * 1000, createdAt: t, lastEdited: t }));
          const ss = []; for (let k = 0; k < 120; k++){ const s = C.newStroke("pen", "ink", 2), x0 = 60 + (k % 12) * 55, y0 = 420 + Math.floor(k / 12) * 60, a = []; for (let i = 0; i < 24; i++) a.push(Math.round((x0 + i * 2 + Math.sin(i + k) * 6) * 10) / 10, Math.round((y0 + Math.cos(i * .7 + k) * 10) * 10) / 10, .6); s.pts = a; ss.push(s); }
          as.put(Object.assign({}, ink0, { id: "ink_big_" + b + "_" + p, noteId: id, strokes: ss, createdAt: t, lastEdited: t }));
          if (np < pics && p % 5 === 0){ np++; as.put({ id: "img_big_" + b + "_" + p, noteId: id, kind: "image", name: "picture.jpg", blob: pic, x: 100, y: 1100, w: 300, h: 210, bytes: pic.size, createdAt: t, lastEdited: t, deletedAt: null }); }
          if (nr < recs && p % 40 === 1){ nr++; as.put({ id: "aud_big_" + b + "_" + p, noteId: id, kind: "audio", name: "Recording", blob: sound, seconds: 60, pages: [], createdAt: t, lastEdited: t, deletedAt: null }); }
        }
        tx.oncomplete = res; tx.onerror = tx.onabort = () => rej(tx.error);
      });
      out.books.push({ id: nb.id, name: nb.name, ids });
    }
    db.close(); return out;
  }, notebooks, per, first, pics, recs);
}

const io = cdp => ev(cdp, `(() => { const i = window.__io; return { n: i.n, ink: i.ink, big: i.big, calls: i.calls, who: i.who }; })()`), zero = cdp => ev(cdp, `(window.__io.reset(), true)`);
const loud = (...a) => { if (process.env.LARGE_LOUD) console.log(...a); };
const quiet = async cdp => { let was = "", same = 0; for (let i = 0; i < 40 && same < 5; i++){ const v = JSON.stringify((await io(cdp)).calls); if (v === was) same++; else { was = v; same = 0; } await sleep(150); } };
const heap = async cdp => { await cdp.send("HeapProfiler.enable"); await cdp.send("HeapProfiler.collectGarbage"); return Math.round((await cdp.send("Runtime.getHeapUsage")).usedSize / 1e5) / 10; };

/* the same day in both: each action once warm-up, then measured */
async function day(name, cdp, lib){
  const R = {}, big = lib.books[0], mid = lib.books[Math.min(1, lib.books.length - 1)], note = i => ({ nbId: big.id, pages: big.ids.map(id => ({ id })) });
  const act = async (what, go, done) => { await quiet(cdp); await zero(cdp); const t = Date.now(); await go(); if (done) await waitFor(cdp, done, what, 60000); const ms = Date.now() - t; await quiet(cdp); const v = await io(cdp); R[what] = { ms, ...v }; if (process.env.LARGE_LOUD) console.log(what, ms); };
  const at = id => `document.getElementById("body") && document.getElementById("body").dataset.noteId === ${JSON.stringify(id)}`;
  const nav = async hash => { await cdp.send("Page.navigate", { url: APP + "?t=" + Date.now() + hash }); await waitFor(cdp, `typeof MarginCore === "object" && !!window.__io`, "the app", 60000); };
  { const t = Date.now(); loud("nav"); await nav(`#/nb/${big.id}/note/${big.ids[5]}`); loud("app there"); await waitFor(cdp, at(big.ids[5]), "first page", 60000); const ms = Date.now() - t; await quiet(cdp); R["start to the first page"] = { ms, ...(await io(cdp)) }; }
  { const t = Date.now(); await nav("#/"); await waitFor(cdp, `document.querySelectorAll("#homeBoard .homecard").length > 1`, "home", 60000); const ms = Date.now() - t; await quiet(cdp); R["start to Home"] = { ms, ...(await io(cdp)) }; }
  await act("open the large notebook", () => ev(cdp, `(location.hash = "#/nb/${big.id}/note/${big.ids[8]}", true)`), at(big.ids[8]));
  await ev(cdp, `document.getElementById("immerseBtn").click()`); await sleep(600);
  /* pages one after the other with the finger, as he reads */
  await act("read on over three pages", async () => { const from = await ev(cdp, `document.getElementById("body").dataset.noteId`); let k = big.ids.indexOf(from);
    for (let i = 0; i < 40 && big.ids.indexOf(await ev(cdp, `document.getElementById("body").dataset.noteId`)) < k + 3; i++){ await touchDrag(cdp, { x: 430, y0: 1050, y1: 300, steps: 14 }); await sleep(250); } });
  R["read on over three pages"].at = big.ids.indexOf(await ev(cdp, `document.getElementById("body").dataset.noteId`));
  await act("one stroke, until it is stored", async () => { const n = await ev(cdp, `document.getElementById("body").dataset.noteId`); const was = await call(cdp, async id => ((await MarginCore.getPageInk(id)) || { strokes: [] }).strokes.length, n);
    await penStroke(cdp, line(200, 600, 420, 640, 12)); for (let i = 0; i < 100; i++){ const now = await call(cdp, async id => ((await MarginCore.getPageInk(id)) || { strokes: [] }).strokes.length, n); if (now > was) break; await sleep(100); } });
  await act("a word, until it is stored", async () => { const n = await ev(cdp, `document.getElementById("body").dataset.noteId`);
    await call(cdp, function(){ const b = document.getElementById("body"), p = b.querySelector("p"); b.setAttribute("contenteditable", "true"); b.focus(); const r = document.createRange(); r.selectNodeContents(p); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
    await cdp.send("Input.insertText", { text: " zebra" }); for (let i = 0; i < 100; i++){ if (await call(cdp, async id => /zebra/.test((await MarginCore.getNote(id)).html), n)) break; await sleep(100); } });
  await act("open another notebook", () => ev(cdp, `(location.hash = "#/nb/${mid.id}/note/${mid.ids[3]}", true)`), at(mid.ids[3]));
  await act("go Home", () => ev(cdp, `(location.hash = "#/", true)`), `document.body.dataset.view === "home"`);
  await act("search a word", () => call(cdp, async function(){ window.__hits = (await MarginCore.search("zebra", {})).length; }), `window.__hits === 1`);
  R["ten minutes later"] = { heap: await heap(cdp) };
  return R;
}
const show = (name, R) => { console.log("\n" + name); for (const [k, v] of Object.entries(R)) console.log("  " + k.padEnd(34) + (v.heap ? v.heap + " MB of memory" : String(v.ms).padStart(6) + " ms   " + Object.entries(v.n).map(([s, n]) => s + " " + n).join(", ") + "   strokes " + v.ink + (v.who && Object.keys(v.who).length ? "\n        " + Object.entries(v.who).map(([k, n]) => k + (n > 1 ? " x" + n : "")).join(", ") : "") + (v.big.length ? "\n" + [...new Set(v.big)].map(b => "        whole store: " + b).join("\n") : ""))); };

const runs = {};
for (const [name, size] of [["small", { notebooks: 3, per: 12, first: 20, pics: 6, recs: 2 }], ["large", { notebooks: NB, per: PER, first: PER * 4, pics: PICS, recs: RECS }]]){
  if (process.env.LARGE_ONLY && process.env.LARGE_ONLY !== name && !(process.env.LARGE_ONLY === "big" && name === "large")) continue;
  const tab = await openTab({ width: 876, height: 1300, dpr: 1 }), cdp = tab.cdp;
  try {
    await call(cdp, async function(){ MarginCore.close && MarginCore.close(); await new Promise(r => { const q = indexedDB.deleteDatabase("margin"); q.onsuccess = q.onerror = q.onblocked = r; }); }).catch(() => {});
    await cdp.send("Page.navigate", { url: APP + "?boot=" + Date.now() }); await waitFor(cdp, `typeof MarginCore === "object"`, "boot"); await sleep(800);
    const t = Date.now(), lib = await library(cdp, size); console.log(name + " library made in " + Math.round((Date.now() - t) / 1000) + " s, " + lib.books.reduce((a, b) => a + b.ids.length, 0) + " pages");
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: COUNT });
    runs[name] = await day(name, cdp, lib); show(name, runs[name]);
  } finally { await tab.close(); }
}
const big = runs.large;
if (big) {
  T.head("in the large library:");
  const whole = k => big[k].big.filter(b => /^notes/.test(b)).length, days = Object.keys(big).filter(k => big[k].n);
  for (const k of days.filter(k => /^start/.test(k))) T.eq(k + ": all pages are read once at the most", whole(k) <= 1, big[k].big);
  const again = days.filter(k => !/^start/.test(k) && (whole(k) || big[k].big.length)); T.eq("nothing he does after that reads the whole library again", !again.length, again.map(k => k + ": " + big[k].big.join(", ")));
  const walk = days.filter(k => (big[k].n["assets*"] || 0) > 50); T.eq("the handwriting and the pictures of the library are walked through for nothing", !walk.length, walk.map(k => k + " " + big[k].n["assets*"]));
  T.eq("a word and a stroke touch the handwriting of a page or two, not of the notebook", big["a word, until it is stored"].ink < 2000 && big["one stroke, until it is stored"].ink < 2500, [big["a word, until it is stored"].ink, big["one stroke, until it is stored"].ink]);
  T.eq("(the finger turned three pages)", big["read on over three pages"].at >= 10, big["read on over three pages"].at);
}
T.done();
