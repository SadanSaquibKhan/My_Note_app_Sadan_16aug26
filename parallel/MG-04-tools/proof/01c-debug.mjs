import { server, makeDevice, S, strokes, draw, type, ink, settle, NEW, OLD } from "./_kit.mjs";
const st = async (d, id, xs) => { const n = await d.C.getNote(id), l = await d.C.assetsFor(id, { includeDeleted: true }); return `note ${n ? (n.deletedAt ? "BIN" : "alive") : "none"} ink ${l.map(a => a.strokes.length + (a.deletedAt ? "BIN" : "alive"))}`; };
for (const lateDelete of [0, 1]) for (const extra of [0, 1, 2, 3]) {
  let bad = 0, N = 12, last = ""; for (let i = 0; i < N; i++) {
  const srv = await server(NEW), T = await makeDevice("tablet", srv), L = await makeDevice("laptop", srv);
  const nb = await T.C.createNotebook("Physics", "slate"), x = await T.C.createNote(nb.id, "S1P3", null), p = await T.C.createNote(nb.id, "S1P1", null); await draw(T, x.id, strokes("x", 2)); await settle([T, L], 2);
  T.offline = true; await type(T, x.id, "<p>typed</p>"); if (extra & 1) { await type(L, p.id, "<p>l</p>"); await draw(L, p.id, strokes("l", 2)); await type(T, p.id, "<p>t</p>"); await draw(T, p.id, strokes("t", 2)); }
  await L.C.deleteNote(x.id); await L.sync(); T.offline = false;
  if (extra & 2) { const f = T.E.sync({ hand: 1 }); await new Promise(r => setTimeout(r, 2 + i)); T.offline = true; await f; T.offline = false; }     /* the net goes for a moment in the middle of the round */
  const log = []; for (let k = 0; k < 4; k++) { await T.sync({ hand: 1 }); log.push("T:" + await st(T, x.id)); await L.sync({ hand: 1 }); log.push("L:" + await st(L, x.id)); }
  const e = await st(T, x.id); if (!/^note alive ink \d+alive$/.test(e)) { bad++; last = log.join(" | ") + " err=" + T.E.state.err; } T.E.close(); L.E.close(); await srv.close(); }
  console.log(`page1 edited on both: ${extra & 1}, net lost for a moment during the round: ${!!(extra & 2)} -> ${bad} of ${N} wrong  ${last}`); if (lateDelete) break; }
