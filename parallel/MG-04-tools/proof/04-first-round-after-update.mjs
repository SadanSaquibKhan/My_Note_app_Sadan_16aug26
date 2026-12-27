/* What the first round of the new build does with a library that b210 left behind. */
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { server, makeDevice, strokes, draw, ink, settle, NEW, OLD } from "./_kit.mjs"; import { oldDevice } from "./_old.mjs";
const update = async (o, srv) => { const d = await makeDevice(o.name, srv, { skew: o.skew }); d.E.close(); d.C.close(); o.C.close(); d.idb = o.idb; await d.start(); return d; };   /* the same storage, the new build */
const pen = async (d, id, more) => { const a = await d.C.getPageInk(id, { create: true }); await d.C.saveAsset(a.id, { strokes: a.strokes.concat(more), removed: a.removed || {}, restored: a.restored || {} }); await d.C.bumpNote(id); };   /* b210's own way of saving the pen */
/* a) a backup file opened under b210: its pages keep their old dates, so b210 never sent them */
{ const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "d1-")), "db"), srv = await server(OLD, { dbFile: file });
  let T = await oldDevice("tablet", srv), L = await oldDevice("laptop", srv); const nb = await T.C.createNotebook("Physics", "slate"); await T.sync(); await L.sync(); await T.sync();
  const old = Date.now() - 30 * 86400000; await T.C.importBundle({ app: "margin", format: 2, notebooks: [{ id: "nb_old", name: "From the backup", lastEdited: old, createdAt: old }], notes: [{ id: "nt_old", notebookId: "nb_old", title: "S1P1", html: "<p>two years of work</p>", lastEdited: old, createdAt: old }], assets: [{ id: "ink_old", noteId: "nt_old", kind: "page", strokes: strokes("k", 40), lastEdited: old, createdAt: old }] });
  await new Promise(r => setTimeout(r, 5)); await T.sync(); await L.sync();
  T = await update(T, srv); L = await update(L, srv); await settle([T, L], 3);
  console.log(`a) old server: page from the backup on tablet: ${!!(await T.C.getNote("nt_old"))}, on laptop: ${!!(await L.C.getNote("nt_old"))}; tablet waiting: ${T.E.state.waiting}, error: "${T.E.state.err}"`);
  await srv.close(); const s2 = await server(NEW, { dbFile: file }).catch(async () => { const f = fs.readFileSync(path.join(path.dirname(NEW), "schema.sql"), "utf8").replace(/CREATE TABLE (?!IF)/g, "CREATE TABLE IF NOT EXISTS ").replace(/CREATE INDEX (?!IF)/g, "CREATE INDEX IF NOT EXISTS "); const p = path.join(path.dirname(file), "s.sql"); fs.writeFileSync(p, f); return server(NEW, { dbFile: file, schemaPath: p }); });
  const again = async o => { o.E.close(); o.C.close(); const d = await makeDevice(o.name, s2); d.E.close(); d.C.close(); d.idb = o.idb; await d.start(); return d; };
  T = await again(T); L = await again(L); await settle([T, L], 3);
  console.log(`   new server on the same table: on laptop: ${!!(await L.C.getNote("nt_old"))}, strokes there: ${(await ink(L, "nt_old")).length}; on the server: ${s2.db.prepare("SELECT COUNT(*) n FROM records WHERE id IN ('nt_old','nb_old','ink_old')").get().n} of 3 rows; tablet waiting: ${T.E.state.waiting}`);
  T.E.close(); L.E.close(); await s2.close(); }
/* b) the laptop's clock was ten minutes fast in the b210 days: the server turned down b210's push of the tablet's strokes without a word, and b210 took it for sent */
let off = 0; const rn = Date.now; Date.now = () => rn() + off;
for (const [nm, w] of [["old server", OLD], ["new server", NEW]]) { const srv = await server(w); let T = await oldDevice("tablet", srv), L = await oldDevice("laptop", srv, { skew: 600000 });
  const nb = await L.C.createNotebook("Physics", "slate"), p = await L.C.createNote(nb.id, "S1P1", null), q = await L.C.createNote(nb.id, "S1P2", null); await pen(L, p.id, strokes("lap", 3)); await L.sync();
  off += 180000; await pen(L, q.id, strokes("q", 3)); await L.sync(); await T.sync(); off += 5000;
  await pen(T, p.id, strokes("tab", 60)); off += 5000; await T.sync(); off += 86400000; await pen(L, q.id, strokes("r", 1)); await L.sync(); for (let i = 0; i < 3; i++) { off += 45000; await T.sync(); await L.sync(); }
  const before = (await T.C.getPageInk(p.id)).strokes.length, lap = (await L.C.getPageInk(p.id)).strokes.length;
  T = await update(T, srv); L = await update(L, srv); await settle([T, L], 3); const v = []; await T.C.eachRecord("assets", a => { if (a.kind === "version") v.push(a.id); });
  console.log(`b) ${nm}: a day later under b210 the tablet still had ${before} strokes, the laptop ${lap}. After the first round of the new build: tablet ${(await ink(T, p.id)).length}, laptop ${(await ink(L, p.id)).length}, versions kept ${v.length}`);
  T.E.close(); L.E.close(); await srv.close(); }
