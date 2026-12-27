/* A page typed on here and deleted there stays: does its handwriting stay with it? (No power cut.) */
import { server, makeDevice, strokes, draw, type, ink, settle, NEW, OLD } from "./_kit.mjs";
const tomb = async (d, id) => { const l = await d.C.assetsFor(id, { includeDeleted: true }); return l.filter(a => a.kind === "page").map(a => a.strokes.length + (a.deletedAt ? " strokes, in the bin" : " strokes, alive")).join(); };
for (const [nm, w] of [["new server", NEW], ["old server", OLD]]) for (const gap of [0, 6000]) for (const restart of [false, true]) for (const who of ["tablet first", "laptop first"]) {
  const srv = await server(w), T = await makeDevice("tablet", srv), L = await makeDevice("laptop", srv);
  const nb = await T.C.createNotebook("Physics", "slate"), x = await T.C.createNote(nb.id, "S1P3", null); await draw(T, x.id, strokes("x", 20)); await settle([T, L], 2);
  T.offline = true; await type(T, x.id, "<p>typed</p>"); await L.C.deleteNote(x.id); if (who === "laptop first") { await L.sync(); T.offline = false; if (restart) { T.E.close(); T.C.close(); await T.start(); } await settle([T, L]); }
  else { L.offline = true; T.offline = false; await T.sync(); L.offline = false; if (restart) { L.E.close(); L.C.close(); await L.start(); } await settle([L, T]); }
  const n = await T.C.getNote(x.id); console.log(`${nm}, ${who}${restart ? ", app restarted before the round" : ""}: page ${n.deletedAt ? "in trash" : "alive"}; tablet: ${await tomb(T, x.id)}; laptop: ${await tomb(L, x.id)}`);
  T.E.close(); L.E.close(); await srv.close(); if (gap) break;
}
