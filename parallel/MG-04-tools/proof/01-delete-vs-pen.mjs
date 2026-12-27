/* A page deleted on the laptop, written on BY HAND on the tablet meanwhile. */
import { server, makeDevice, strokes, draw, type, ink, settle, NEW, OLD } from "./_kit.mjs";
for (const [nm, w] of [["new server", NEW], ["old server", OLD]]) for (const how of ["page", "notebook"]) for (const wr of ["pen", "typing"]) {
  const srv = await server(w), T = await makeDevice("tablet", srv), L = await makeDevice("laptop", srv);
  const nb = await T.C.createNotebook("Physics", "slate"), p = await T.C.createNote(nb.id, "S1P1", null);
  await draw(T, p.id, strokes("old", 3)); await settle([T, L], 2);
  T.offline = true;
  if (wr === "pen") await draw(T, p.id, strokes("lecture", 50)); else await type(T, p.id, "<p>lecture</p>");
  if (how === "page") await L.C.deleteNote(p.id); else await L.C.deleteNotebook(nb.id);
  await L.sync(); T.offline = false; await settle([T, L]);
  const t = await T.C.getNote(p.id), l = await L.C.getNote(p.id);
  console.log(`${nm}, ${how} deleted on laptop, ${wr} on tablet: tablet=${t.deletedAt ? "IN THE TRASH" : "alive"} laptop=${l.deletedAt ? "IN THE TRASH" : "alive"} strokes kept in record: ${(await ink(T, p.id)).length}`);
  T.E.close(); L.E.close(); await srv.close();
}
