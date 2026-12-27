/* Old server: rows carry the time at which they were packed, not the time at which they arrive. */
import { server, makeDevice, strokes, draw, ink, settle, OLD } from "./_kit.mjs";
let off = 0; const rn = Date.now; Date.now = () => rn() + off; const real = globalThis.fetch; let slow = null;
globalThis.fetch = async (u, o) => { if (slow && o && o.method === "POST" && u.endsWith("/push") && o.body.includes('"notes"')) { const h = slow; slow = null; await h(); } return real(u, o); };
for (const minutes of [1, 3]) for (const open of [true, false]) {
  const srv = await server(OLD), T = await makeDevice("tablet", srv), L = await makeDevice("laptop", srv);
  const nb = await T.C.createNotebook("Physics", "slate"), p = await T.C.createNote(nb.id, "S1P1", null); await settle([T, L], 2);
  await draw(T, p.id, strokes("tab", 40)); await T.C.saveNote(p.id, { html: "<p>typed</p>" });
  slow = async () => { for (let s = 0; s < minutes * 60; s += 20) { off += 20000; await L.sync(); } };          /* the upload takes this long; the laptop looks every so often */
  await T.sync({ hand: 1 }); for (let i = 0; i < (open ? 7 * 60 : 3); i += 1) { off += 60000; if (i % 10 === 0 || i < 5) await L.sync(); }
  const a = (await L.C.getNote(p.id)).html; L.E.close(); L.C.close(); await L.start(); await L.sync();
  console.log(`old server, upload took ${minutes} min, laptop ${open ? "left open for 7 hours" : "restarted soon after"}: laptop has the page's words: ${!!a}; after restarting the app: ${!!(await L.C.getNote(p.id)).html}; tablet waiting: ${T.E.state.waiting}`);
  T.E.close(); L.E.close(); await srv.close();
}
