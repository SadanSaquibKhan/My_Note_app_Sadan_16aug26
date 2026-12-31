/* A recording passes from the tablet to the laptop in small pieces, and the server keeps none of it (b244).

   His change 19, 29 Dec 2026: "one audio file goes in parts … the server comes to know: this part is in the tab, but not in the laptop … it syncs … and then it
   deletes it from the server to save space … but those things should be remembered which take less space: at this time this was spoken, at this position of the
   page … those connections should always be there on the server." What is tried here: that the bytes that arrive are the bytes that left; that never more than a
   tray full lies on the server, and nothing at the end; that a cut connection costs one piece; that everything small is there at once; that a laptop that is shut
   for hours, or for ever, does no harm; and what older recordings do. b243 leaves every recording on the device that made it.
   The case of every day: he records on the tablet, shuts it, and opens the laptop an hour later. The two are never open together, and the sound is there.
   Run: node tests/browser-run.mjs tray */
import path from "node:path"; import { fileURLToPath } from "node:url";
import { startSyncServer } from "./_syncserver.mjs"; import { openDevice } from "./_twodev.mjs"; import { kit, sleep } from "./_browser.mjs";
const here = path.dirname(fileURLToPath(import.meta.url)), T = kit(), srvDir = process.env.MARGIN_SYNCSRV || path.join(here, "../sync-server");
const srv = await startSyncServer({ workerPath: path.join(srvDir, "worker.js"), schemaPath: path.join(srvDir, "schema.sql") });
const until = async (f, ms = 20000) => { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await sleep(120); } };
const print = (dev, id) => dev.call(async function (id) { const a = await MarginCore.getAsset(id); if (!a || !a.blob) return null; const h = await crypto.subtle.digest("SHA-256", await a.blob.arrayBuffer()); return a.blob.size + ":" + Array.from(new Uint8Array(h)).slice(0, 8).join(",") + ":" + a.blob.type; }, id);
const tray = () => srv.db.prepare("SELECT COUNT(*) AS k, COALESCE(SUM(LENGTH(d)),0) AS n FROM tray").get(), asks = () => srv.db.prepare("SELECT COUNT(*) AS k FROM asks").get().k;
const rec = (dev, note, n, seed, more) => dev.call(async function (note, n, seed, more) { const a = new Uint8Array(n); let x = seed; for (let i = 0; i < n; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; a[i] = x >> 16; } const t = Date.now(), r = await MarginCore.createAudio(note, new Blob([a], { type: "audio/webm;codecs=opus" }), t, 1300, [{ noteId: note, at: 0 }], Object.assign({ pauses: [{ at: t + 5000, ms: 500 }] }, more || {})); await MarginCore.saveAsset(r.id, { name: "Lecture " + seed }); return r.id; }, note, n, seed, more || null);
const say = async d => (await d.call(() => document.getElementById("soundStat").textContent)).replace(/^.*the same way\./, "").trim();
const pump = async (A, B, done, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { await A.sync(); await B.sync(); if (await done()) return true; await sleep(250); } return false; };
let A, B;
try {
  A = await openDevice("tablet", { width: 900, height: 1300 }); B = await openDevice("laptop", { width: 1200, height: 800 });
  const P = await A.call(async function () { const C = MarginCore, nb = await C.createNotebook("Lecture", "slate"), n = await C.createNote(nb.id, "S1P1", null); const f = await C.createFile(n.id, new Blob([new Uint8Array(700000).map((_, i) => i * 7)], { type: "application/pdf" }), "datasheet.pdf"); await C.saveNote(n.id, { html: `<p>first line</p><p>see <span class="filechip" contenteditable="false" data-file="${f.id}">datasheet.pdf</span></p>` }); return { nb: nb.id, n: n.id, f: f.id }; });
  await A.syncOn(srv.url, "test-key"); await A.sync(); await B.syncOn(srv.url, "test-key"); await B.sync();

  T.head("a recording of 7 MB, made on the tablet:");
  srv.env.TRAY_MB = 3; const r1 = await rec(A, P.n, 7000000, 9); let top = 0, topK = 0; const watch = setInterval(() => { try { const t = tray(); top = Math.max(top, t.n); topK = Math.max(topK, t.k); } catch {} }, 15);
  await A.sync(); await B.sync(); const know = await until(() => B.call(async function (id) { const a = await MarginCore.getAsset(id); return a ? { name: a.name, pauses: (a.pauses || []).length, pages: (a.pages || []).length, sound: !!a.blob } : null; }, r1));
  T.eq("what is small is on the laptop at once: its name, its pauses, which page was open", know && know.name === "Lecture 9" && know.pauses === 1 && know.pages === 1, know);
  const t1 = Date.now(), all = await pump(A, B, async () => (await print(B, r1)) !== null, 60000); console.log("       it took " + ((Date.now() - t1) / 1000).toFixed(1) + " s through a tray of 3 MB");
  T.eq("the sound follows by itself, the same bytes and the same kind", all && (await print(B, r1)) === (await print(A, r1)), [await print(A, r1), await print(B, r1), await say(A), await say(B), tray(), srv.db.prepare("SELECT substr(h,1,6) AS h, device, n, need FROM asks").all()]);
  await B.sync(); await A.sync(); await sleep(400); clearInterval(watch);
  T.eq("never more than the tray holds lay on the server (3 MB here), in " + Math.ceil(7000000 / 524288) + " pieces", top > 500000 && top <= 3 * 1048576 && topK < 6, [top, topK]);
  T.eq("and now nothing of it", await until(async () => { await B.sync(); return tray().k === 0 && asks() === 0; }, 8000), [tray(), asks()]);
  T.eq("the tablet still has its own", (await print(A, r1)) !== null);
  T.eq("the attached file came too", await until(async () => (await print(B, P.f)) !== null && (await print(B, P.f)) === (await print(A, P.f)), 15000), [await print(A, P.f), await print(B, P.f)]);

  T.head("the connection is cut in the middle:");
  srv.env.TRAY_MB = 40; const puts = () => srv.stats.log.filter(e => e.method === "PUT" && /^\/tray\//.test(e.path) && e.status === 200).length, gets = () => srv.stats.log.filter(e => e.method === "GET" && /^\/tray\/[0-9a-f]{64}\/\d/.test(e.path) && e.status === 200).length, p0 = puts(), g0 = gets();
  srv.faults.only = /^\/tray\//; const cut = setInterval(() => { if (gets() - g0 >= 3) { srv.faults.offline = true; clearInterval(cut); } }, 5);
  const r2 = await rec(A, P.n, 5200000, 11); await pump(A, B, async () => srv.faults.offline, 20000); await sleep(500); T.eq("nothing half is kept as the recording", (await print(B, r2)) === null && srv.faults.offline, gets() - g0);
  srv.faults.offline = false; srv.faults.only = null; const two = await pump(A, B, async () => (await print(B, r2)) !== null, 90000);
  T.eq("it goes on where it stopped: the same bytes, no piece sent twice, one fetched again at most", two && (await print(B, r2)) === (await print(A, r2)) && puts() - p0 <= 11 && gets() - g0 <= 12, [puts() - p0, gets() - g0]);

  T.head("the laptop is shut, the tablet goes on:");
  const looks = () => srv.stats.log.filter(e => e.method === "POST" && e.path === "/tray").length;
  await B.offline(true); const r3 = await rec(A, P.n, 1500000, 13); T.eq("what was just recorded is put ready for it at once", await until(async () => { await A.sync(); return tray().k === 3; }, 20000), [tray(), srv.db.prepare("SELECT device, need, giver FROM asks").all()]);
  await sleep(600); const l0 = looks(); for (let i = 0; i < 14; i++) { await A.sync(); await sleep(150); } T.eq("then the tablet is quiet: it does not ask again and again whether somebody has come", looks() - l0 <= 1 && tray().k === 3, looks() - l0);
  const mine = await print(A, r3); await A.offline(true); await B.offline(false); const alone = await until(async () => { await B.sync(); return (await print(B, r3)) !== null; }, 30000);
  T.eq("the tablet is shut, the laptop is opened: the sound is there, though the two were never open together", alone && (await print(B, r3)) === mine, [await print(B, r3), await say(B)]);
  T.eq("and the server has let go of it", await until(async () => { await B.sync(); return tray().k === 0 && asks() === 0; }, 9000), [tray(), asks()]); await A.offline(false); await A.sync();
  T.eq("what came from the tablet is not sent back to it", (await until(async () => { await B.sync(); await A.sync(); return tray().k > 0 || asks() > 0; }, 2500)) === false, [tray(), asks()]);

  T.head("only when he taps it:");
  await B.call(function () { const s = document.getElementById("setSoundSync"); s.value = "off"; s.dispatchEvent(new Event("change", { bubbles: true })); }); await B.offline(true); const r6 = await rec(A, P.n, 1100000, 23);
  await until(async () => { await A.sync(); return tray().k === 3; }, 20000); const lay = tray().k; await B.offline(false); T.eq("the laptop does not want it by itself: it says so, and the pieces go", lay === 3 && await until(async () => { await B.sync(); return tray().k === 0; }, 15000) && (await print(B, r6)) === null, [lay, tray(), srv.db.prepare("SELECT device, need, giver FROM asks").all()]);
  await sleep(300); const l1 = looks(); for (let i = 0; i < 10; i++) { await B.sync(); await A.sync(); await sleep(120); } T.eq("and both are quiet", looks() - l1 <= 2 && tray().k === 0, looks() - l1);
  await B.call(function () { const s = document.getElementById("setSoundSync"); s.value = "new"; s.dispatchEvent(new Event("change", { bubbles: true })); }); T.eq("set back, it comes after all", await pump(A, B, async () => (await print(B, r6)) !== null, 60000) && (await print(B, r6)) === (await print(A, r6)));

  T.head("a device that never comes back:");
  srv.db.prepare("INSERT INTO asks (h,device,n,need,at) VALUES (?,?,?,?,?)").run("ab".repeat(32), "gone-laptop", 9e6, "0-17", Date.now() - 15 * 864e5); srv.db.prepare("INSERT INTO tray (h,i,n,at,d) VALUES (?,?,?,?,?)").run("ab".repeat(32), 3, 10, Date.now() - 15 * 864e5, "AAAAAAAAAA");
  await A.call(function () { document.getElementById("setSoundSync").dispatchEvent(new Event("change", { bubbles: true })); }); await until(async () => { await A.sync(); return tray().k === 0; }, 20000); T.eq("a device that has not come back for two weeks is forgotten, and its pieces go", tray().k === 0 && !srv.db.prepare("SELECT 1 FROM asks WHERE device = 'gone-laptop'").all().length, [tray(), asks()]);

  T.head("the other way round, and an old one:");
  const r4 = await rec(B, P.n, 900000, 17); T.eq("made on the laptop, it comes to the tablet", await pump(B, A, async () => (await print(A, r4)) !== null, 60000) && (await print(A, r4)) === (await print(B, r4)));
  const r5 = await rec(A, P.n, 800000, 19); await A.call(async function (id) { await MarginCore.modify("assets", id, a => { a.createdAt = Date.now() - 90 * 864e5; a.startedAt = a.createdAt; return a; }); const a = await MarginCore.getAsset(id); await MarginCore.saveAsset(id, { name: "Old lecture" }); return a.createdAt; }, r5);
  for (let i = 0; i < 4; i++) { await A.sync(); await B.sync(); await sleep(250); } T.eq("three months old: it waits for a tap", (await print(B, r5)) === null && await B.call(async id => !!(await MarginCore.getAsset(id)), r5));
  await B.open(P.nb, P.n); await sleep(500); const words = await until(() => B.call(function (id) { const m = document.getElementById("m5Menu"); if (m.hidden && !document.getElementById("soundBtn").hidden) document.getElementById("soundBtn").click(); const b = m.querySelector('[data-rec="' + id + '"]'); return b ? b.textContent : ""; }, r5)); T.eq("the list says where it is", /on the other device, tap to fetch/.test(words || ""), words);
  await B.call(function (id) { document.getElementById("m5Menu").querySelector('[data-rec="' + id + '"]').click(); }, r5); T.eq("a tap brings it", await pump(A, B, async () => (await print(B, r5)) !== null, 60000) && (await print(B, r5)) === (await print(A, r5)));

  T.head("a PDF that came in as pages on the tablet, looked at on the laptop (b254):");
  const D = await A.call(async function (nb) { const C = MarginCore, a = new Uint8Array(2200000).map((_, i) => i * 13 % 251), f = new File([a], "paper of today.pdf", { type: "application/pdf" }), s = await C.sourceFor(f), c = document.createElement("canvas"); c.width = 400; c.height = 560; c.getContext("2d").fillRect(20, 20, 300, 9);
    const b = await new Promise(r => c.toBlob(r, "image/webp")), n = await C.createNote(nb, "S1P9", null), im = await C.createImage(n.id, b, 400, 560, { f: s.id, p: 1 }); await C.saveNote(n.id, { html: '<figure class="imgblock pdfpage" contenteditable="false" data-img="' + im.id + '" data-pct="100" data-lock="1" data-pdfpage="1" data-ratio="1.4"></figure><p><br></p>' }); await C.keepSource(s.id, n.id, f, f.name, f.type, 1); return { note: n.id, file: s.id, pic: im.id }; }, P.nb);
  await A.sync(); await A.offline(true); await until(async () => { await B.sync(); return B.call(async id => { const a = await MarginCore.getAsset(id); return !!(a && a.blob); }, D.pic); }, 20000); await B.open(P.nb, D.note); await sleep(900);
  const dots = () => B.call(async function () { const m = document.getElementById("m5Menu"); if (m.hidden) [...document.querySelectorAll(".m5btn")].filter(b => /^More/.test(b.title) && b.getBoundingClientRect().width)[0].click(); await new Promise(r => setTimeout(r, 300)); const b = m.querySelector("#srcBtn"); if (!b) return "no line"; window.__opened = 0; window.open = () => { window.__opened++; return null; }; b.click(); await new Promise(r => setTimeout(r, 700)); return document.getElementById("hint").textContent; });
  const w1 = await dots(); T.eq("the page is there, the file not yet: the tap in the three dots fetches it, and says so", /Fetching paper of today\.pdf/.test(w1) && (await B.call(() => window.__opened)) === 0 && (await print(B, D.file)) === null, w1);
  await A.offline(false); T.eq("it comes, the same bytes", await pump(A, B, async () => (await print(B, D.file)) !== null, 60000) && (await print(B, D.file)) === (await print(A, D.file)), [await print(A, D.file), await print(B, D.file)]);
  T.eq("and now the line opens it", (await dots()) !== "no line" && (await B.call(() => window.__opened)) === 1, await B.call(() => window.__opened));
  T.eq("all is quiet at the end: nothing on the tray, nobody asks", await until(async () => { await A.sync(); await B.sync(); return tray().k === 0 && asks() === 0; }, 10000), [tray(), asks()]);
  T.eq("no errors in either window", !(A.errors.length + B.errors.length), A.errors.concat(B.errors).slice(0, 3));
} catch (e) { T.eq("the suite ran to its end", false, e.stack || String(e)); }
finally { try { await A.close(); await B.close(); } catch {} await srv.close(); T.done(); process.exit(process.exitCode || 0); }
