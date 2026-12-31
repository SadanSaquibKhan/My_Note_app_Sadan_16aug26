/* The faults an independent check found in the merging sync on 27 Dec 2026 (MG-04, F2 to F9), and one the random worlds met on 28 Dec (F10), each as a scene of its own.
   The app's real storage, the real engine, the real server. What the random worlds (syncsim.mjs) meet by luck is met
   here on purpose. Run: node tests/syncfaults.mjs [first position of the power cut, step]    WORKER=<file> for another server */
import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { startSyncServer } from "./_syncserver.mjs"; import { makeDevice, copyOf } from "./syncsim.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), S = createRequire(import.meta.url)("../sync-client.js"), W = process.env.WORKER || path.join(root, "sync-server/worker.js"), old = !!process.env.WORKER;
let pass = 0, fail = 0; const eq = (name, ok, got) => { if (ok) pass++; else fail++; console.log((ok ? "  ok   " : "  FAIL ") + name + (ok || got === undefined ? "" : "   <- " + JSON.stringify(got).slice(0, 400))); };
const server = (o = {}) => startSyncServer({ workerPath: W, schemaPath: path.join(path.dirname(W), "schema.sql"), ...o });
const strokes = (tag, n, pts = 6) => Array.from({ length: n }, (_, i) => ({ id: tag + i, t: Date.now() + i, tool: "pen", colour: "ink", width: 2, pts: Array.from({ length: pts }, (_, j) => (i * 7 + j * 13) % 700) }));
const draw = async (d, id, more, drop = []) => { const a = await d.C.getPageInk(id) || { strokes: [], removed: {}, restored: {} }, known = d.C.inkSigs(a.strokes); await d.C.saveInk(id, { strokes: a.strokes.filter(s => !drop.includes(s.id)).concat(more), removed: { ...a.removed }, restored: { ...a.restored } }, known); await d.C.bumpNote(id); };
const type = async (d, id, html) => { const p = await d.C.getNote(id); await d.C.saveNote(id, { html }, { html: p.html, title: p.title, pinned: p.pinned }); };
const ink = async (d, id) => { const a = await d.C.getPageInk(id); return a ? a.strokes.length : 0; };
const settle = async (D, n = 4) => { for (let i = 0; i < n; i++) for (const d of D) await d.sync({ hand: 1 }); };
const two = async (o = {}) => { const srv = await server(o), T = await makeDevice("tablet", srv, o), L = await makeDevice("laptop", srv, o), nb = await T.C.createNotebook("Physics", "slate"), p = await T.C.createNote(nb.id, "S1P1", null); return { srv, T, L, nb, p, end: async (...m) => { [T, L, ...m].forEach(d => { d.E.close(); d.C.close(); }); await srv.close(); } }; };
const real = globalThis.fetch; let hook = null, dead = null;
globalThis.fetch = async (u, o) => { const r = await real(u, o); if (hook && o && typeof o.body === "string" && /\/(rows|push)$/.test(u) && /~\d+@[^"]+\.1"/.test(o.body)){ const h = hook; hook = null; await h(); } return r; };

console.log("deleted on the laptop, written on by hand on the tablet meanwhile:");
for (const how of ["the page", "its notebook"]) for (const first of ["the deletion", "the handwriting"]) {
  const { T, L, nb, p, end } = await two(); await draw(T, p.id, strokes("old", 3)); await settle([T, L], 2);
  T.offline = true; await draw(T, p.id, strokes("lecture", 50)); if (how === "the page") await L.C.deleteNote(p.id); else await L.C.deleteNotebook(nb.id);
  if (first === "the deletion") await L.sync(); T.offline = false; await settle(first === "the deletion" ? [T, L] : [T, L]);
  const t = await T.C.getNote(p.id), l = await L.C.getNote(p.id), b = await L.C.getSynced("notebooks", nb.id); eq(`${how} deleted, ${first} on the server first: the page stays, with all of it, in a notebook that is there`, !t.deletedAt && !l.deletedAt && !b.deletedAt && await ink(T, p.id) === 53 && await ink(L, p.id) === 53, [t.deletedAt, l.deletedAt, b.deletedAt, await ink(T, p.id), await ink(L, p.id)]); await end();
}
{ const { T, L, p, end } = await two(); await draw(T, p.id, strokes("old", 3)); await settle([T, L], 2); await L.C.deleteNote(p.id); await settle([L, T]); eq("deleted and nothing written: it goes to the trash on both", !!(await T.C.getNote(p.id)).deletedAt && !!(await L.C.getNote(p.id)).deletedAt); await end(); }

/* both began to write by hand on a page while they were apart, so nobody knows of a common beginning (random world 9003, 31 Dec 2026) */
{ const { T, L, p, end } = await two(); await settle([T, L], 2); T.offline = L.offline = true; await draw(T, p.id, strokes("tab", 9)); await new Promise(r => setTimeout(r, 15)); await draw(L, p.id, strokes("lap", 1)); await L.C.deleteNote(p.id); T.offline = false; await T.sync(); L.offline = false; await settle([L, T], 3);
  const t = await T.C.getNote(p.id), l = await L.C.getNote(p.id); eq("deleted by one who had not seen the other's first strokes on it: the page stays, with the strokes of both", !t.deletedAt && !l.deletedAt && await ink(T, p.id) === 10 && await ink(L, p.id) === 10, [t.deletedAt, l.deletedAt, await ink(T, p.id), await ink(L, p.id)]); await end(); }

console.log("erased for good on the tablet before the laptop was told:");
{ const { T, L, p, end } = await two(); await draw(T, p.id, strokes("lecture", 200)); await type(T, p.id, "<p>one</p>"); const im = await T.C.createImage(p.id, new Blob([Uint8Array.from({ length: 70000 }, (_, i) => (i * 3) % 251)], { type: "image/jpeg" }), 400, 300); await settle([T, L], 2);
  T.offline = true; await T.C.deleteNote(p.id); await T.C.emptyTrash(); T.offline = false; await settle([T, L], 2);
  eq("the laptop learns of it: the page goes to its trash", !!(await L.C.getNote(p.id)).deletedAt && !T.E.state.waiting, [await L.C.getNote(p.id), T.E.state.waiting]);
  await L.C.restoreNote(p.id); await type(L, p.id, "<p>one two</p>"); await settle([L, T], 2); const a = await T.C.getAsset(im.id);
  eq("the laptop takes it out again and writes on: it is back on the tablet, with handwriting and picture", !!(await T.C.getNote(p.id)) && await ink(T, p.id) === 200 && !!a && !!a.blob && a.blob.size === 70000, [await ink(T, p.id), a && a.blob && a.blob.size]);
  await draw(T, p.id, strokes("new", 1)); await settle([T, L], 3); eq("one stroke more on the tablet is one stroke more on both", await ink(T, p.id) === 201 && await ink(L, p.id) === 201, [await ink(T, p.id), await ink(L, p.id)]); await end(); }
{ const { T, L, p, end } = await two(); await draw(T, p.id, strokes("lecture", 200)); await settle([T, L], 2); T.offline = true; await T.C.deleteNote(p.id); await T.C.emptyTrash(); await type(L, p.id, "<p>written meanwhile</p>"); await L.sync(); T.offline = false; await settle([T, L]);
  eq("the laptop had written on it meanwhile: it comes back whole", !(await L.C.getNote(p.id)).deletedAt && /meanwhile/.test((await T.C.getNote(p.id)).html) && await ink(T, p.id) === 200, [await ink(T, p.id)]); await end(); }

console.log("a whole notebook erased for good on the tablet, while the laptop writes on one page of it:");
for (const part of [0, 700]) for (const by of ["typing", "pen"]) for (const order of ["laptop first", "both at the same moment", "tablet first"]) {
  const { T, L, nb, p, end } = await two({ part }), q = await T.C.createNote(nb.id, "S1P2", null); await draw(T, p.id, strokes("old", 6)); await type(T, q.id, "<p>nobody writes here</p>"); await settle([T, L], 2);
  await T.C.deleteNotebook(nb.id); await T.C.emptyTrash(); if (by === "pen") await draw(L, p.id, strokes("new", 2)); else await type(L, p.id, "<p>written meanwhile</p>");
  if (order === "laptop first") { await L.sync(); await T.sync(); } else if (order === "tablet first") { await T.sync(); await L.sync(); } else await Promise.all([L.sync(), T.sync()]); await settle([T, L], 5);
  const is = []; for (const d of [T, L]) { const n = await d.C.getNote(p.id), b = await d.C.getSynced("notebooks", nb.id), m = await d.C.getNote(q.id); is.push(!!n && !n.deletedAt && !!b && !b.deletedAt && await ink(d, p.id) === (by === "pen" ? 8 : 6) && (!m || !!m.deletedAt), [!!n && !n.deletedAt, !!b && !b.deletedAt, await ink(d, p.id), !!m && !m.deletedAt]); }
  eq(`${by}, ${order}${part ? ", handwriting in parts" : ""}: that page and its notebook live on both, whole; the other page stays deleted`, is[0] && is[2], [is[1], is[3]]); await end();
}

console.log("a page too long for one row:");
{ const { srv, T, L, p, end } = await two({ part: 9000 }); await draw(T, p.id, strokes("big", 90, 60)); await settle([T, L], 2);
  const parts = () => srv.db.prepare("SELECT id, deleted FROM records WHERE id LIKE 'ink_%~%'").all(); eq("it goes in parts, and arrives", parts().length > 2 && await ink(L, p.id) === 90, [parts().length, await ink(L, p.id)]);
  await draw(T, p.id, strokes("tab", 5, 60)); await draw(L, p.id, strokes("lap", 5, 60)); hook = () => L.sync(); await T.sync(); srv.stats.reset(); await settle([T, L], 5);
  eq("written on both at the same moment, one sending between the parts of the other: everything on both, and they come to rest", await ink(T, p.id) === 100 && await ink(L, p.id) === 100 && !T.E.state.waiting && !L.E.state.waiting && srv.stats.requests < 60, [await ink(T, p.id), await ink(L, p.id), srv.stats.requests]);
  const N = await makeDevice("fresh", srv, { part: 9000 }); await settle([N], 2); eq("a new device gets all of it", await ink(N, p.id) === 100, await ink(N, p.id));
  await draw(T, p.id, strokes("more", 1, 60)); hook = () => { T.offline = true; }; await T.sync({ hand: 1 }); const M = await makeDevice("another", srv, { part: 9000 }); await settle([M], 2);
  eq("the net goes between the parts: what the server had stays readable", await ink(M, p.id) >= 100, await ink(M, p.id)); T.offline = false; await settle([T, L], 3);
  const left = parts().filter(r => !r.deleted).length; eq("parts nobody needs any more are emptied", left < 20 && await ink(L, p.id) === 101, [left, await ink(L, p.id)]); await end(N, M); }

if (!old) { console.log("what an old build took for sent, and the server never got:");
  const { srv, T, L, p, end } = await two(); await draw(T, p.id, strokes("k", 40)); await T.C.setMeta("syncPushSince", Date.now() + 1000); T.E.close(); T.C.close(); await T.start(); await settle([T, L], 3);
  eq("it is sent now", !!(await L.C.getNote(p.id)) && await ink(L, p.id) === 40, [await ink(L, p.id)]); await end();
  const x = await two(); await draw(x.L.C ? x.T : x.T, x.p.id, strokes("a", 3)); await settle([x.T, x.L], 2); await draw(x.T, x.p.id, strokes("b", 60)); await x.T.C.setMeta("syncPushSince", Date.now() + 1000);
  x.T.idb.dbs["margin-sync"] && delete x.T.idb.dbs["margin-sync"]; x.T.E.close(); x.T.C.close(); await x.T.start(); await settle([x.T, x.L], 3);
  eq("strokes the server does not have are not taken away by its older page", await ink(x.T, x.p.id) === 63 && await ink(x.L, x.p.id) === 63, [await ink(x.T, x.p.id), await ink(x.L, x.p.id)]); await x.end(); }

console.log("the app is gone after the n-th thing written, in the middle of a round:");
{ const words = h => (String(h).match(/\b(?:base|tab|lap)\d+\b/g) || []).sort().join(" "), from = Number(process.argv[2]) || 1, step = Number(process.argv[3]) || 3, bad = []; let runs = 0;
  for (let n = from; n < 400; n += step) { const { srv, T, L, nb, p, end } = await two(), q = await T.C.createNote(nb.id, "S1P2", null), x = await T.C.createNote(nb.id, "S1P3", null), c = await T.C.createNote(nb.id, "S1P4", null), mk = k => new Blob([Uint8Array.from({ length: 90000 }, (_, i) => (i * k) % 251)], { type: "image/jpeg" });
    await type(T, p.id, "<p>base1 is here</p><p>base2 too</p>"); await draw(T, p.id, strokes("base", 4)); await draw(T, x.id, strokes("x", 2)); await type(T, c.id, "<p>the value is ten</p>"); const im = await T.C.createImage(p.id, mk(3), 400, 300); await settle([T, L], 2);
    T.offline = true; await type(T, p.id, "<p>base1 is here</p><p>tab1 new</p><p>base2 too</p>"); await draw(T, p.id, strokes("tab", 3), ["base1"]); await type(T, q.id, "<p>tab2</p>"); await type(T, x.id, "<p>tab3</p>"); await type(T, c.id, "<p>the value is tabeleven</p>");
    await type(L, p.id, "<p>base1 is here</p><p>lap1 other</p><p>base2 too lap2</p>"); await draw(L, p.id, strokes("lap", 3), ["base2"]); await type(L, c.id, "<p>the value is laptwelve</p>"); await L.C.saveAsset(im.id, { orig: mk(3), blob: mk(7), w: 200, h: 100 }); await L.C.deleteNote(x.id); await L.sync(); T.offline = false;
    let k = 0, snap = null; const tick = () => { if (++k === n && !snap) { snap = copyOf(T.idb); T.offline = true; } };
    for (const d of Object.values(T.idb.dbs)) { const push = Array.prototype.push; d.line.push = function (t) { const run = t.run.bind(t); if (t.mode === "readwrite") t.run = async () => { const oc = t.oncomplete; Object.defineProperty(t, "oncomplete", { configurable: true, get: () => () => { tick(); if (t._oc) t._oc({ target: t }); }, set: f => { t._oc = f; } }); t._oc = oc; return run(); }; return push.call(this, t); }; }
    await T.sync({ hand: 1 }).catch(() => {}); if (!snap) { await end(); break; }
    const R = await makeDevice("tablet", srv); R.E.close(); R.C.close(); R.idb = snap; await R.start(); await settle([R, L], 4); runs++;
    const why = [], a = await R.all(), b = await L.all(); for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) { const s = key.split("/")[0]; if (S.print(s, a[key]) !== S.print(s, b[key])) why.push("differs: " + key); }
    if (words((await R.C.getNote(p.id)).html) !== "base1 base2 lap1 lap2 tab1") why.push("words"); if (await ink(R, p.id) !== 8) why.push("ink " + await ink(R, p.id)); if (words((await R.C.getNote(q.id)).html) !== "tab2") why.push("page 2");
    const xx = await R.C.getNote(x.id); if (!xx || xx.deletedAt || await ink(R, x.id) !== 2) why.push("the page typed on here and deleted there"); const every = JSON.stringify(a); if (!/tabeleven/.test(every) || !/laptwelve/.test(every)) why.push("a word that lost a clash is nowhere");
    const h = async z => z ? S.hash(Buffer.from(await z.arrayBuffer()).toString("latin1")) : null, ia = await R.C.getAsset(im.id), ib = await L.C.getAsset(im.id); for (const s of ["blob", "orig"]) if (!ia[s] || await h(ia[s]) !== await h(ib[s])) why.push("picture " + s); if (R.E.state.waiting || L.E.state.waiting) why.push("waiting");
    if (why.length) bad.push(n + ": " + why.join("; ")); R.E.close(); await end(); }
  eq(runs + " power cuts, nothing lost, both the same", runs > 10 && !bad.length, bad.slice(0, 5)); }

console.log("a new server address:");
{ const a = await two({ r2: true }), im = await a.T.C.createImage(a.p.id, new Blob([Uint8Array.from({ length: 90000 }, (_, i) => (i * 5) % 251)], { type: "image/jpeg" }), 400, 300); await settle([a.T, a.L], 2);
  const b = await server({ r2: true }); await a.T.E.forget(); a.T.move(b.url); const N = await makeDevice("fresh", b); await settle([a.T, N], 3); const x = await N.C.getAsset(im.id); eq("the pictures go there too", !!x && !!x.blob && x.blob.size === 90000, x && x.blob && x.blob.size); await a.end(N); await b.close(); }
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
