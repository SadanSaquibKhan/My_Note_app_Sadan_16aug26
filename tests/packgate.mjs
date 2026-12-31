/* Handwriting goes packed only when every device can read it (b252). An older Margin would take a packed page for an empty one, so: not while one of them was here in the last day;
   and from the first packed page on the server turns the older ones away, before they copy anything. Real app code, real sync, real server program (syncsim.mjs).
   Run: node tests/packgate.mjs */
import path from "node:path"; import { fileURLToPath } from "node:url"; import { makeDevice } from "./syncsim.mjs"; import { startSyncServer } from "./_syncserver.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."); let pass = 0, fail = 0; const eq = (n, ok, got) => { if (ok) { pass++; console.log("  ok   " + n); } else { fail++; console.log("  FAIL " + n + (got === undefined ? "" : "   <- " + JSON.stringify(got).slice(0, 400))); } };
const srv = await startSyncServer({ workerPath: path.join(root, "sync-server/worker.js"), schemaPath: path.join(root, "sync-server/schema.sql") });
const packed = () => srv.db.prepare(`SELECT COUNT(*) AS n FROM records WHERE instr(body, '"pk":{') > 0`).get().n, oldest = () => (srv.db.prepare("SELECT v FROM info WHERE k = 'oldest'").get() || {}).v || 0;
const draw = async (d, id, n, y) => { const a = await d.C.getPageInk(id, { create: true }), l = a.strokes.slice(); for (let i = 0; i < n; i++) { const s = d.C.newStroke("pen", "ink", 2); s.pts = [10 + i, y, .5, 20 + i, y + 3.25, .61, 33.33, y + 9.99, .4]; l.push(s); } await d.C.saveAsset(a.id, { strokes: l }); await d.C.bumpNote(id); };
const ink = async (d, id) => { const a = await d.C.getPageInk(id); return a ? a.strokes.map(s => s.id + ":" + s.pts.join()).sort().join("|") : ""; };
const again = async (d, o) => { d.E.close(); d.C.close(); Object.assign(opts[d.name], o); await d.start(); };
const opts = { a: { app: 251, packs: false }, b: { app: 251, packs: false } };

console.log("one device is still older:");
const A = await makeDevice("a", srv, opts.a), B = await makeDevice("b", srv, opts.b);
const nb = await A.C.createNotebook("Optics", "blue"), p = (await A.C.notesIn(nb.id))[0]; await draw(A, p.id, 12, 100); await A.sync(); await B.sync(); await A.sync();
eq("the older one has everything", await ink(B, p.id) === await ink(A, p.id) && (await ink(B, p.id)).length > 100); await again(A, { app: 252, packs: true }); await draw(A, p.id, 5, 200); await A.sync(); await B.sync();
eq("while it was here in the last day, nothing goes packed", packed() === 0 && oldest() === 0, [packed(), oldest()]); eq("and it goes on getting everything", await ink(B, p.id) === await ink(A, p.id));

console.log("both are new:");
await again(B, { app: 252, packs: true }); await draw(B, p.id, 3, 300); await B.sync(); await A.sync(); await again(A, {}); await draw(A, p.id, 9, 400); await A.sync();
eq("now handwriting goes packed, and the server has written down who may still copy", packed() >= 1 && oldest() === 252, [packed(), oldest()]);
await B.sync(); eq("the other device has it, to the last point", await ink(B, p.id) === await ink(A, p.id)); await draw(B, p.id, 4, 500); await B.sync(); await A.sync(); eq("and back", await ink(B, p.id) === await ink(A, p.id));

console.log("an old one comes back after months:");
opts.c = { app: 251, packs: false }; const C = await makeDevice("c", srv, opts.c); const own = await C.C.createNotebook("Mine", "red"), q = (await C.C.notesIn(own.id))[0]; await draw(C, q.id, 10, 50); let e = null; try { await C.sync(); } catch (x) { e = x; } const say = (e && e.message) || C.E.state.err;
eq("it is told to update, and copies nothing", /too old/.test(say), say); eq("no page came to it, none went from it", !(await C.C.getNote(p.id)) && !srv.db.prepare("SELECT COUNT(*) AS n FROM records WHERE id = ?").get(q.id).n); eq("what it wrote is still there", (await ink(C, q.id)).length > 50);
await again(C, { app: 252, packs: true }); await C.sync(); await A.sync(); eq("updated, everything meets", await ink(C, p.id) === await ink(A, p.id) && await ink(A, q.id) === await ink(C, q.id));

console.log("damaged on its way:");
{ const r = srv.db.prepare(`SELECT id, body FROM records WHERE instr(body, '"pk":{') > 0 AND instr(body, ?) > 0`).get(p.id), b = JSON.parse(r.body), was = await ink(B, p.id); b.pk.s = b.pk.s.slice(0, -9); b.lastEdited += 1; srv.db.prepare("UPDATE records SET body = ?, updated_at = updated_at + 1, device = 'x' WHERE id = ?").run(JSON.stringify(b), r.id);
  const n2 = await A.C.createNote(nb.id, "after", null); await A.sync(); await B.sync(); eq("that row is left out, the page stays as it is here, everything else goes on", await ink(B, p.id) === was && !!(await B.C.getNote(n2.id)));
  await B.sync(); await A.sync(); eq("and the page as it is here takes its place", !JSON.parse(srv.db.prepare("SELECT body FROM records WHERE id = ?").get(r.id).body).pk.s.endsWith(b.pk.s.slice(-9)) && await ink(A, p.id) === was);
  await draw(B, p.id, 2, 700); await B.sync(); await A.sync(); eq("the next stroke goes on from there", (await ink(A, p.id)).split("|").length === was.split("|").length + 2, [(await ink(A, p.id)).split("|").length, was.split("|").length]); }
for (const d of [A, B, C]) { d.E.close(); d.C.close(); } await srv.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
