/* The way back after a disaster, where the real browser is needed (the rest is in disaster.mjs): a new tablet and the
   settings, a backup file that is only half there, a full storage, a clock a year wrong.
   Run: node tests/browser-run.mjs disaster */
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { openDevice } from "./_twodev.mjs"; import { startSyncServer } from "./_syncserver.mjs"; import { kit, sleep, APP } from "./_browser.mjs";
const T = kit(), only = (process.env.ONLY || "").split(",").filter(Boolean), want = k => !only.length || only.includes(k), YEAR = 365 * 86400000;
const srv = await startSyncServer({ workerPath: fileURLToPath(new URL("../sync-server/worker.js", import.meta.url)) }), open = [];
const device = async (name, o) => { const d = await openDevice(name, o); open.push(d); return d; };
const until = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await sleep(120); } };
const said = d => d.ev(`document.getElementById("notice").hidden ? "" : document.getElementById("noticeText").textContent`);
try {
  if (want("settings")) {
    T.head("the tablet is lost, a new one takes its place: the settings he has made in months stay as they are");
    const A = await device("laptop"); const his = { theme: "dark", lineHeight: 41, joinGap: 23, stabilise: 12 };
    await A.call(async function (his) { const c = await MarginCore.getMeta("cfg", null) || {}; Object.assign(c, his); await MarginCore.setMeta("cfg", c); return true; }, his); await A.reload(); await A.syncOn(srv.url); await A.sync();
    const B = await device("new tablet"); await sleep(1500);
    T.eq("(the new one has made itself a full set of its own at its first start)", await B.ev(`MarginCore.getMeta("cfg", null).then(c => !!c && c.theme !== "dark" && Object.keys(c).length > 40)`));
    await B.call(async function () { const c = await MarginCore.getMeta("cfg", null); c.fontSize = 21; await MarginCore.setMeta("cfg", c); return true; });       /* he has changed one thing already */
    await B.syncOn(srv.url); for (let i = 0; i < 2; i++) { await B.sync(); await A.sync(); } await sleep(500);
    const some = d => d.call(async function (ks) { const c = await MarginCore.getMeta("cfg", null), o = {}; ks.forEach(k => { o[k] = c[k]; }); return o; }, Object.keys(his).concat("fontSize")), a = await some(A), b = await some(B), right = JSON.stringify({ ...his, fontSize: 21 });
    T.eq("the laptop still has its settings", JSON.stringify(a) === right, a); T.eq("the new tablet has them too, and the one he had made there", JSON.stringify(b) === right, b);
  }
  const pick = async (d, f) => { await d.ev(`document.getElementById("notice").hidden = true; document.getElementById("dataBtn").click()`); const { root } = await d.cdp.send("DOM.getDocument"), { nodeId } = await d.cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#importFile" }); await d.cdp.send("DOM.setFileInputFiles", { nodeId, files: [f] }); return until(() => said(d), 60000); };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "margin-disaster-")), file = (n, t) => { const f = path.join(dir, n); fs.writeFileSync(f, t); return f; };
  const count = d => d.call(async function () { const o = { pages: (await MarginCore.allNotes()).length, strokes: 0, pictures: 0, bytes: 0 }; await MarginCore.eachRecord("assets", a => { if (a.kind === "page") o.strokes += a.strokes.length; if (a.kind === "image" && a.blob) { o.pictures++; o.bytes += a.blob.size; } }); return o; });
  /* a library with a dozen pictures of a megabyte, made of noise so that nothing can press them smaller */
  let text = "", ids = null;
  if (want("half") || want("full")) {
    const A = await device("old tablet"); ids = await A.call(async function () { const C = MarginCore, nb = await C.createNotebook("Optics", "blue"), l = []; for (let i = 0; i < 12; i++) { const n = await C.createNote(nb.id, "S1P" + (i + 2), null), b = new Uint8Array(1e6); for (let k = 0; k < b.length; k += 65536) crypto.getRandomValues(b.subarray(k, k + 65536)); const p = await C.createImage(n.id, new Blob([b], { type: "image/jpeg" }), 300, 200); await C.saveNote(n.id, { html: "<p>the words of page " + i + "</p>" }); l.push({ n: n.id, p: p.id }); } return { nb: nb.id, l }; });
    for (const x of ids.l) await A.addStrokes(x.n, ["a", "b"]);
    text = await A.ev(`MarginCore.exportFile({ bytes: "all" }).then(b => b.text())`); T.eq("(a backup of sixteen megabytes)", text.length > 15e6, text.length);
  }
  if (want("half")) {
    T.head("the backup is needed, and only half of the file is there:");
    const B = await device("new tablet with half a file"); await B.call(async function () { const C = MarginCore, nb = await C.createNotebook("Mine", "teal"), n = (await C.notesIn(nb.id))[0]; await C.saveNote(n.id, { html: "<p>was here before</p>" }); return true; });
    const words = await pick(B, file("half.json", text.slice(0, Math.floor(text.length / 2)))), c = await count(B); T.eq("it says so in plain words", /cut off/.test(words) && !/JSON/.test(words), words);
    T.eq("every page and all handwriting is here, and the pictures that were whole", c.pages === 14 && c.strokes === 24 && c.pictures >= 4 && c.pictures < 8, c); T.eq("what was here before is as it was", (await B.find("was here before")).length === 1);
    await B.open(ids.nb, ids.l[3].n); T.eq("such a page opens", /the words of page 3/.test(await B.bodyText()));
    await B.ev(`location.hash = "#/"`); const all = await pick(B, file("whole.json", text)), c2 = await count(B); T.eq("the whole file afterwards fills in the rest", c2.pictures === 12 && c2.pages === 14 && c2.strokes === 24, [all, c2]);
    await B.ev(`document.getElementById("notice").hidden = true; document.getElementById("dataBtn").click()`); const seen = await until(() => B.call(function () { const on = i => { const e = document.getElementById(i); return !!e && e.getClientRects().length > 0; }, b = document.querySelector("#safeList button"); return on("safeList") && on("verList") && on("folderBtn") && on("folderStat") && !!b && b.getClientRects().length > 0 && document.getElementById("safeList").innerText; }), 6000);
    T.eq("the safety copies can be found in Settings, with a button to save each as a file, and so can the daily backup and the kept versions", /before opening half\.json/.test(seen || ""), seen);
    await B.ev(`document.getElementById("setDlg").open && document.getElementById("setDlg").close()`); const bad = await pick(B, file("empty.json", "")); T.eq("an empty file is refused in plain words", /empty/.test(bad) && !/JSON|undefined/.test(bad) && (await count(B)).pages === 14, bad);
  }
  if (want("full")) {
    T.head("the backup is needed, and the new tablet has too little room:");
    /* A step that is too big is taken back whole, as Chrome does it (its own limit can be made small from outside, but it goes by what it remembered of the room before). */
    const B = await device("small tablet"); await B.ev(`(function(){ var was = IDBObjectStore.prototype.put, used = 0; window.__room = 65e5; IDBObjectStore.prototype.put = function(v){ var n = v && v.blob instanceof Blob ? v.blob.size : 0, t = this.transaction, r = was.apply(this, arguments);
      if (n){ if (!t.__n){ t.__n = 0; t.addEventListener("complete", function(){ used += t.__n; }); } t.__n += n; if (used + t.__n > window.__room && !t.__no){ t.__no = 1; Promise.resolve().then(function(){ t.abort(); }); } } return r; }; })()`);
    const words = await pick(B, file("whole.json", text)), c = await count(B); T.eq("it says what had no room, and what to do", /no room/i.test(words) && /same file again/.test(words), words); T.eq("all pages and all handwriting are in, and some of the pictures", c.pages === 13 && c.strokes === 24 && c.pictures === 6, c);
    await B.ev(`window.__room = 1e12; document.getElementById("notice").hidden = true`); await pick(B, file("whole.json", text)); const c2 = await count(B); T.eq("with room again the same file goes on where it stopped", c2.pictures === 12 && c2.bytes === 12e6, c2);
  }
  if (want("clock")) {
    T.head("one start with the clock a year ahead:");
    const D = await device("tablet with a wrong clock"), id = await D.call(async function () { const C = MarginCore, nb = await C.createNotebook("Bin", "teal"), n = await C.createNote(nb.id, "S1P2", null); await C.saveNote(n.id, { html: "<p>thrown away yesterday</p>" }); await C.deleteNote(n.id); return n.id; });
    await D.reload(); await D.setSkew(YEAR); await D.reload(); await sleep(800); await D.setSkew(0); await D.reload(); const n = await D.note(id); T.eq("what lies in the trash is still there", !!n && !!n.deletedAt && /thrown away yesterday/.test(n.html), n);
  }
  fs.rmSync(dir, { recursive: true, force: true });
  for (const d of open) T.eq("no errors on the " + d.name, !d.errors.length, d.errors.slice(0, 3));
} catch (e) { T.eq("the suite ran to its end", false, e.stack || String(e)); }
finally { for (const d of open) try { await d.close(); } catch {} await srv.close(); T.done(); process.exit(process.exitCode || 0); }
