import { startSyncServer } from "./_syncserver.mjs"; import { openDevice } from "./_twodev.mjs"; import { sleep } from "./_browser.mjs";
const srv = await startSyncServer({ workerPath: new URL("../sync-server/worker.js", import.meta.url).pathname }); let A, B;
const N = Number(process.env.PAGES || 600), K = Number(process.env.STROKES || 350);
try {
  A = await openDevice("tablet");
  let t = Date.now();
  const p = await A.call(async function (N, K) { const C = MarginCore, db = await C.open(), nb = await C.createNotebook("Big", "slate"); let first = null;
    for (let b = 0; b < N; b += 50) { const t = db.transaction(["notes", "assets"], "readwrite"); for (let i = b; i < Math.min(N, b + 50); i++) { const id = "nt_big" + i, now = Date.now(); first = first || id; let h = ""; for (let l = 0; l < 25; l++) h += "<p>line " + l + " of page " + i + " the quick brown fox jumps over</p>"; t.objectStore("notes").put({ id, notebookId: nb.id, sectionId: null, chunkId: null, navOrder: i, title: "S1P" + (i + 1), html: h, tags: [], pinned: false, starred: false, createdAt: now, lastEdited: now, deletedAt: null, deletedVia: null, editedOn: "x" });
        const ss = []; for (let s = 0; s < K; s++) { const pts = []; for (let q = 0; q < 24; q++) pts.push(Math.round((100 + (s % 20) * 30 + q) * 10) / 10, Math.round((100 + Math.floor(s / 20) * 40 + (q % 7)) * 10) / 10, .5); ss.push({ id: "s" + i + "_" + s, t: now + s, tool: "pen", colour: "ink", width: 2, pts }); }
        t.objectStore("assets").put({ id: "ink_" + id, noteId: id, kind: "page", strokes: ss, h: 0, removed: {}, restored: {}, createdAt: now, lastEdited: now, deletedAt: null, editedOn: "x" }); } await new Promise(r => t.oncomplete = r); }
    return { nb: nb.id, n: first }; }, N, K);
  console.log("library of", N, "pages,", K, "strokes each, made in", ((Date.now() - t) / 1000).toFixed(1), "s");
  await A.open(p.nb, p.n);
  const watch = d => d.ev(`window.__long = []; new PerformanceObserver(l => l.getEntries().forEach(e => window.__long.push(Math.round(e.duration)))).observe({ entryTypes: ["longtask"] }); 1`);
  const long = async (d, what) => { const l = await d.ev("var l = window.__long; window.__long = []; l"); console.log("   ", what, "- tasks over 50 ms:", l.length, "longest", Math.max(0, ...l), "ms, together", l.reduce((a, b) => a + b, 0), "ms"); };
  const mem = async d => Math.round((await d.ev("performance.memory.usedJSHeapSize")) / 1048576);
  await A.syncOn(srv.url); await watch(A); t = Date.now(); await A.sync({ timeout: 280000 }); console.log("first round, everything sent:", ((Date.now() - t) / 1000).toFixed(1), "s,", srv.stats.requests, "requests,", Math.round(srv.stats.bytesIn / 1e6), "MB, heap", await mem(A), "MB"); await long(A, "first round");
  t = Date.now(); await A.sync(); console.log("a round with nothing to do:", Date.now() - t, "ms"); await long(A, "empty round");
  await A.reload(); await watch(A); await A.open(p.nb, p.n); await sleep(1000); await long(A, "opening"); t = Date.now(); await A.sync({ timeout: 100000 }); console.log("first round after opening again (looks through everything once):", ((Date.now() - t) / 1000).toFixed(1), "s, heap", await mem(A), "MB"); await long(A, "that round");
  B = await openDevice("laptop"); await B.syncOn(srv.url); await watch(B); t = Date.now(); await B.sync({ timeout: 280000 }); console.log("a new device fetches it all:", ((Date.now() - t) / 1000).toFixed(1), "s, heap", await mem(B), "MB"); await long(B, "fetching all");
  await B.open(p.nb, p.n); await sleep(500); await B.ev("window.__long = []");
  for (let i = 0; i < 4; i++) { await A.addStrokes(p.n, ["x" + i]); await sleep(300); await A.sync(); await B.sync(); await sleep(300); } await long(A, "sending one page of handwriting 4 times"); await long(B, "taking it in 4 times");
  const b0 = srv.stats.bytesIn; await A.addStrokes(p.n, ["y"]); await sleep(200); await A.sync(); console.log("one stroke more on a page of", K, "strokes sends", Math.round((srv.stats.bytesIn - b0) / 1000), "KB");
} catch (e) { console.log(e.stack); } finally { if (A) await A.close(); if (B) await B.close(); await srv.close(); process.exit(0); }
