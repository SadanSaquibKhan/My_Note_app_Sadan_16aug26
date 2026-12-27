/* A page of more than 1.5 MB goes in parts: first the tails (always written over what is there), then the head. */
import { server, makeDevice, strokes, draw, ink, settle, NEW, OLD } from "./_kit.mjs";
const real = globalThis.fetch; let hook = null;
globalThis.fetch = async (u, o) => { const r = await real(u, o); if (hook && o && typeof o.body === "string" && /\/(rows|push)$/.test(u) && o.body.includes('~1"') ) { const h = hook; hook = null; await h(); } return r; };
for (const [nm, w] of [["new server", NEW], ["old server", OLD]]) {
  const srv = await server(w), T = await makeDevice("tablet", srv), L = await makeDevice("laptop", srv);
  const nb = await T.C.createNotebook("Physics", "slate"), p = await T.C.createNote(nb.id, "S1P1", null);
  await draw(T, p.id, strokes("big", 900, 600)); await settle([T, L], 2);
  console.log(`${nm}: page on the server: ${srv.db.prepare("SELECT LENGTH(body) n FROM records WHERE id LIKE 'ink_%' ORDER BY id").all().map(r => r.n).join(" + ")} characters; laptop has ${(await ink(L, p.id)).length}`);
  await draw(T, p.id, strokes("tab", 5, 600)); await draw(L, p.id, strokes("lap", 5, 600));
  hook = () => L.sync();                                  /* the laptop's round falls between the tablet's tails and its head */
  await T.sync(); srv.stats.reset(); await settle([T, L], 10);
  console.log(`   after 10 more rounds each: tablet ${(await ink(T, p.id)).length}, laptop ${(await ink(L, p.id)).length} (should be 910 both); waiting: tablet ${T.E.state.waiting}, laptop ${L.E.state.waiting}; sent meanwhile ${(srv.stats.bytesIn / 1e6).toFixed(0)} MB in ${srv.stats.requests} requests; error shown: "${T.E.state.err}${L.E.state.err}"`);
  const N = await makeDevice("fresh", srv); await settle([N], 2); console.log(`   a fresh device gets ${(await ink(N, p.id)).length} strokes of that page (the server had them all)`);
  [T, L, N].forEach(d => d.E.close()); await srv.close();
}
for (const [nm, w] of [["new server", NEW], ["old server", OLD]]) { const srv = await server(w), T = await makeDevice("tablet", srv), nb = await T.C.createNotebook("Physics", "slate"), p = await T.C.createNote(nb.id, "S1P1", null);
  await draw(T, p.id, strokes("big", 900, 600)); await settle([T], 2);
  await draw(T, p.id, strokes("more", 1, 600)); hook = () => { T.offline = true; };      /* the net goes (or the tablet breaks) between the parts */
  await T.sync({ hand: 1 }); const N = await makeDevice("fresh", srv); await settle([N], 2);
  console.log(`${nm}, net lost between the parts: a fresh device gets ${(await ink(N, p.id)).length} of the 900 strokes that were safely on the server before`); T.E.close(); N.E.close(); await srv.close(); }
