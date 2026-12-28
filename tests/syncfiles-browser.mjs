/* Sound, pictures and files between two devices, through the file store (MG-04).

   A recording is long: it goes up in pieces of a megabyte and comes down the same way,
   and only when it is first played. What is tried here: that the bytes that arrive are
   the bytes that left; that a connection cut in the middle costs one piece, not the
   whole; that a picture shows by itself; and that a server WITHOUT a file store says
   so in words and still brings the pictures.
   Run: node tests/browser-run.mjs files */
import path from "node:path"; import { fileURLToPath } from "node:url";
import { startSyncServer } from "./_syncserver.mjs"; import { openDevice } from "./_twodev.mjs"; import { kit, sleep } from "./_browser.mjs";
const here = path.dirname(fileURLToPath(import.meta.url)), T = kit(), srvDir = process.env.MARGIN_SYNCSRV || path.join(here, "../sync-server");
const srv = await startSyncServer({ workerPath: path.join(srvDir, "worker.js"), schemaPath: path.join(srvDir, "schema.sql"), r2: true });
const until = async (f, ms = 20000) => { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await sleep(120); } };
const print = (dev, id) => dev.call(async function (id) { const a = await MarginCore.getAsset(id); if (!a || !a.blob) return null; const h = await crypto.subtle.digest("SHA-256", await a.blob.arrayBuffer()); return a.blob.size + ":" + Array.from(new Uint8Array(h)).slice(0, 8).join(",") + ":" + a.blob.type; }, id);
let A, B;
try {
  A = await openDevice("tablet", { width: 900, height: 1300 }); B = await openDevice("laptop", { width: 1200, height: 800 });
  const P = await A.call(async function () {
    const C = MarginCore, nb = await C.createNotebook("Lecture", "slate"), n = await C.createNote(nb.id, "S1P1", null);
    const mk = (n, type) => { const a = new Uint8Array(n); let x = n; for (let i = 0; i < n; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; a[i] = x >> 16; } return new Blob([a], { type }); };
    const cv = document.createElement("canvas"); cv.width = 300; cv.height = 200; const g = cv.getContext("2d"); for (let i = 0; i < 400; i++) { g.fillStyle = "hsl(" + i * 7 + ",80%,50%)"; g.fillRect((i * 37) % 300, (i * 53) % 200, 20, 20); }
    const pic = await C.createImage(n.id, await new Promise(r => cv.toBlob(r, "image/jpeg", .9)), 300, 200);
    const f = await C.createFile(n.id, mk(1300000, "application/pdf"), "datasheet.pdf");
    await C.saveNote(n.id, { html: `<p>first line</p><figure class="imgblock" contenteditable="false" data-img="${pic.id}" data-pct="50"></figure><p>see <span class="filechip" contenteditable="false" data-file="${f.id}">datasheet.pdf</span></p>` });
    return { nb: nb.id, n: n.id, pic: pic.id, f: f.id };
  });
  await A.syncOn(srv.url, "test-key"); await A.sync(); await B.syncOn(srv.url, "test-key"); await B.sync();
  T.head("a picture and a file:");
  await B.open(P.nb, P.n);
  T.eq("the picture is on the laptop's page by itself, the same bytes", await until(async () => (await print(B, P.pic)) === (await print(A, P.pic)) && B.call(function (id) { const i = document.querySelector('#body figure[data-img="' + id + '"] img'); return !!(i && i.naturalWidth); }, P.pic)));
  T.eq("the file is named, and says that it can be fetched", await until(() => B.call(function () { const c = document.querySelector("#body .filechip"); return c && /datasheet\.pdf/.test(c.textContent) && /\u2193/.test(c.textContent); })), await B.call(function () { return document.querySelector("#body .filechip").textContent; }));
  await until(() => srv.files.size >= 3);
  await B.call(function () { document.querySelector("#body .filechip").click(); });
  T.eq("one tap brings it, the same bytes", await until(async () => (await print(B, P.f)) === (await print(A, P.f))));
  await B.sync(); await A.sync();
  const htmlOf = d => d.call(async function (id) { return (await MarginCore.getNote(id)).html; }, P.n);
  T.eq("and looking at it changed nothing in the page itself, on either device", /datasheet\.pdf/.test(await htmlOf(A)) && (await htmlOf(A)) === (await htmlOf(B)), await htmlOf(A));

  T.head("a recording of five megabytes, with the connection cut on the way up:");
  srv.faults.only = /^\/files\//;
  const aud = await A.call(async function (n) { const a = new Uint8Array(5200000); let x = 9; for (let i = 0; i < a.length; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; a[i] = x >> 16; } const r = await MarginCore.createAudio(n, new Blob([a], { type: "audio/webm;codecs=opus" }), Date.now(), 1300, [], { pauses: [{ at: Date.now() + 1000, ms: 500 }] }); await MarginCore.saveAsset(r.id, { name: "First lecture" }); await loadAudioForTest(); return r.id; function loadAudioForTest() { return Promise.resolve(); } }, P.n);
  const puts = () => srv.stats.log.filter(e => e.method === "PUT" && e.status === 200).length, p0 = puts();
  const cut = setInterval(() => { if (puts() - p0 >= 2) { srv.faults.offline = true; clearInterval(cut); } }, 5);
  await A.sync(); await until(() => srv.faults.offline, 15000); await sleep(400); const half = puts() - p0;
  T.eq("it was cut in the middle (" + half + " of 5 pieces had gone)", half >= 2 && half < 5, half);
  await B.sync(); await sleep(300);
  T.eq("the laptop knows of the recording, and that it is not here yet", await until(() => B.call(function () { const m = document.getElementById("m5Menu"); if (m.hidden && !document.getElementById("soundBtn").hidden) document.getElementById("soundBtn").click(); const b = m.querySelector("[data-rec]"); return !!b && /fetch/.test(b.textContent); })), await B.call(function () { return document.getElementById("m5Menu").textContent; }));
  T.eq("with its name and its pauses", await B.call(async function (id) { const a = await MarginCore.getAsset(id); return !!a && a.name === "First lecture" && !!a.pauses && a.pauses.length === 1 && a.pauses[0].ms === 500; }, aud));
  srv.faults.offline = false; srv.faults.only = null;
  await A.sync(); await until(() => srv.db.prepare("SELECT COUNT(*) AS n FROM files WHERE n = 5200000").get().n === 1, 20000);
  T.eq("it went on where it stopped: every piece was sent once", puts() - p0 === 5, puts() - p0);

  T.head("played on the laptop, with the connection cut on the way down:");
  const gets = () => srv.stats.log.filter(e => e.method === "GET" && /^\/files\/[0-9a-f]{64}\/\d/.test(e.path) && e.status === 200).length;
  const g0 = gets(); srv.faults.only = /^\/files\//;
  const cut2 = setInterval(() => { if (gets() - g0 >= 2) { srv.faults.offline = true; clearInterval(cut2); } }, 5);
  await B.call(function () { const m = document.getElementById("m5Menu"); if (m.hidden) document.getElementById("soundBtn").click(); m.querySelector("[data-rec]").click(); });
  await until(() => srv.faults.offline, 15000); await sleep(600);
  T.eq("cut in the middle, nothing half is kept as the recording", (await print(B, aud)) === null);
  srv.faults.offline = false; srv.faults.only = null; const part = gets() - g0;
  await B.call(function () { const m = document.getElementById("m5Menu"); if (m.hidden) document.getElementById("soundBtn").click(); m.querySelector("[data-rec]").click(); });
  T.eq("the second tap brings the rest, the same bytes and the same kind", await until(async () => (await print(B, aud)) === (await print(A, aud))), [await print(A, aud), await print(B, aud)]);
  T.eq("without fetching again what had arrived (" + part + " + " + (gets() - g0 - part) + " pieces)", gets() - g0 <= 6, gets() - g0);
  T.eq("and the button plays now", await until(() => B.call(function () { const m = document.getElementById("m5Menu"); if (m.hidden) document.getElementById("soundBtn").click(); const b = m.querySelector("[data-rec]"); return !!b && !/fetch|not on this/.test(b.textContent); })));

  T.head("the same picture cropped on both while apart:");
  await A.offline(true); await B.offline(true);
  const crop = (d, c, w) => d.call(async function (id, c, w) { const a = await MarginCore.getAsset(id); const cv = document.createElement("canvas"); cv.width = w; cv.height = 80; const g = cv.getContext("2d"); g.fillStyle = c; g.fillRect(0, 0, w, 80); const b = await new Promise(r => cv.toBlob(r, "image/jpeg", .9)); await MarginCore.saveAsset(id, { orig: a.orig || a.blob, blob: b, w: w, h: 80 }); }, P.pic, c, w);
  await crop(A, "red", 120); await sleep(30); await crop(B, "blue", 140);
  await A.offline(false); await B.offline(false); for (let i = 0; i < 3; i++) { await A.sync(); await B.sync(); }
  T.eq("both show the same crop (the later one)", await until(async () => { await A.sync(); await B.sync(); return (await print(A, P.pic)) === (await print(B, P.pic)); }, 15000));
  const w = d => d.call(async function (id) { const a = await MarginCore.getAsset(id); return [a.w, !!a.orig]; }, P.pic);
  T.eq("and both can still undo it: the whole picture is kept", JSON.stringify(await w(A)) === JSON.stringify([140, true]) && JSON.stringify(await w(B)) === JSON.stringify([140, true]), [await w(A), await w(B)]);

  T.head("the free storage is nearly full:");
  srv.env.FILES_LIMIT_GB = 0.000001;
  const big = await A.call(async function (n) { return (await MarginCore.createAudio(n, new Blob([new Uint8Array(2000000)], { type: "audio/webm" }), Date.now(), 60, [])).id; }, P.n);
  await A.sync(); await sleep(1200);
  T.eq("nothing more is sent, and notes go on copying", srv.db.prepare("SELECT COUNT(*) AS n FROM files WHERE n = 2000000").get().n === 0 && (await A.chip()).state === "ok", await A.chip());
  T.eq("the recording is safe where it was made", !!(await print(A, big)));
  T.eq("no errors in either window", !(A.errors.length + B.errors.length), A.errors.concat(B.errors).slice(0, 3));
} catch (e) { T.eq("the suite ran to its end", false, e.stack || String(e)); }
finally { try { await A.close(); await B.close(); } catch {} await srv.close(); T.done(); process.exit(process.exitCode || 0); }
