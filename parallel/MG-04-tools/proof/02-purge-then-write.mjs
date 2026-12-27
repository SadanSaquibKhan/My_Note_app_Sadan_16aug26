/* Deleted and emptied from the trash on the tablet before the deletion was sent; the laptop goes on with the page. */
import { server, makeDevice, strokes, draw, type, ink, settle, NEW, OLD } from "./_kit.mjs";
for (const [nm, w] of [["new server", NEW], ["old server", OLD]]) {
  const srv = await server(w), T = await makeDevice("tablet", srv), L = await makeDevice("laptop", srv);
  const nb = await L.C.createNotebook("Physics", "slate"), p = await L.C.createNote(nb.id, "S1P1", null);
  await draw(L, p.id, strokes("lecture", 200)); await type(L, p.id, "<p>one</p>"); await settle([L, T], 2);
  T.offline = true; await T.C.deleteNote(p.id); await T.C.emptyTrash(); T.offline = false; await settle([T, L], 2);
  console.log(`${nm}: after delete + empty trash on the tablet: laptop still has it alive: ${!(await L.C.getNote(p.id)).deletedAt}; tablet waiting: ${T.E.state.waiting}`);
  await type(L, p.id, "<p>one two</p>"); await settle([L, T], 2);
  console.log(`   laptop types a word -> page is back on the tablet: ${!!(await T.C.getNote(p.id))}, strokes on tablet: ${(await ink(T, p.id)).length}, on laptop: ${(await ink(L, p.id)).length}`);
  await draw(T, p.id, strokes("new", 1)); await settle([T, L], 3);
  console.log(`   tablet draws ONE stroke -> strokes on tablet: ${(await ink(T, p.id)).length}, on laptop: ${(await ink(L, p.id)).length}   (were 200)`);
  T.E.close(); L.E.close(); await srv.close();
}
