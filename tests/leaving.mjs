/* "Delete my account" for somebody who was invited (night of 30 Dec 2026, point 7). It only marks; thirty days later the shelf empties itself;
   nobody else's things are touched, and nothing on his devices. Released with b252, after the owner's yes of 31 Dec 2026. Run: node tests/leaving.mjs */
import path from "node:path"; import { fileURLToPath } from "node:url"; import { startSyncServer } from "./_syncserver.mjs"; import { makeDevice } from "./syncsim.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."); let ok = 0, bad = 0;
const eq = (l, c, d) => { if (c) { ok++; console.log("  ok   " + l); } else { bad++; console.log("  FAIL " + l + (d === undefined ? "" : "   <- " + JSON.stringify(d).slice(0, 400))); } };
const srv = await startSyncServer({ workerPath: path.join(root, "sync-server/worker.js"), schemaPath: path.join(root, "sync-server/schema.sql") });
const ask = async (key, p, body, h = {}) => { const r = await fetch(srv.url + p, { method: body ? "POST" : "GET", headers: { "x-margin-key": key, ...h }, body: body && JSON.stringify(body) }), t = await r.text(); let j; try { j = JSON.parse(t); } catch (e) { j = t; } return { s: r.status, j }; };
/* the table as the server of b247 made it, without the column for this */
const old = () => srv.db.exec("ALTER TABLE people DROP COLUMN gone"), has = () => srv.db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('people') WHERE name = 'gone'").get().n === 1;
const A = (await ask("test-key", "/people", { name: "Asha" })).j; old();
{ const l = await ask("test-key", "/people"); eq("the list of a server from before: the column is added, and nobody is missing", l.s === 200 && l.j.people.length === 1 && l.j.people[0].gone === 0 && has(), l); }
old(); { const h = await ask(A.key, "/hello"); eq("somebody invited before comes in as always", h.s === 200 && h.j.name === "Asha" && has(), h); }
const B = (await ask("test-key", "/people", { name: "Bela" })).j, D = [await makeDevice("o", srv), await makeDevice("a", srv, { key: A.key }), await makeDevice("b", srv, { key: B.key })];
for (const d of D) { const nb = await d.C.createNotebook("of " + d.name, "slate"); await d.C.createNote(nb.id, "S1P1", null); await d.sync({ hand: 1 }); await d.sync({ hand: 1 }); }
const room = n => srv.db.prepare("SELECT room FROM people WHERE n = ?").get(n).room, box = n => srv.shelves.get(room(n)), many = n => { try { return srv.shelf(room(n)).prepare("SELECT COUNT(*) AS n FROM records").get().n; } catch (e) { return -1; } }, real = Date.now;
const had = many(A.n), others = () => [many(B.n), srv.db.prepare("SELECT COUNT(*) AS n FROM records").get().n].join(), before = others();
eq("a member may ask how it stands; the owner has no such thing, a stranger neither", (await ask(A.key, "/account")).j.gone === 0 && (await ask("test-key", "/account")).s === 404 && (await ask("no", "/account")).s === 401);
eq("a request without a clear word changes nothing", (await ask(A.key, "/account", { leave: "yes" })).s === 400 && (await ask(A.key, "/account", {})).s === 400 && (await ask(A.key, "/account")).j.gone === 0);
let r = await ask(A.key, "/account", { leave: true }); eq("leaving: marked, with the day on which it is final", r.s === 200 && r.j.until - r.j.gone === 30 * 864e5 && Math.abs(r.j.gone - Date.now()) < 5000, r);
eq("not one row is gone, and the shelf knows the day too", many(A.n) === had && box(A.n).storage.alarm === r.j.until);
eq("nothing is copied any more, in no direction", (await ask(A.key, "/hello")).s === 410 && (await ask(A.key, "/changes?after=0&device=x")).s === 410 && (await ask(A.key, "/push", { records: [{ store: "notes", id: "z", updated_at: 1, body: "{}" }] })).s === 410 && many(A.n) === had);
await D[1].sync({ hand: 1 }).catch(() => {}); let there = 0; await D[1].C.eachRecord("notes", () => { there++; }); eq("the notes on the device stay, and the app hears why", there >= 1 && /deleted/.test(D[1].E.state.err), [there, D[1].E.state.err]);
eq("the owner sees it in his list", (await ask("test-key", "/people")).j.people[0].gone > 0);
const first = r.j.until; await new Promise(z => setTimeout(z, 5)); r = await ask(A.key, "/account", { leave: true }); eq("asked twice: the day stays the same", r.j.until === first);
r = await ask(A.key, "/account", { leave: false }); eq("changed his mind: everything is there again", r.j.gone === 0 && (await ask(A.key, "/hello")).s === 200 && many(A.n) === had && box(A.n).storage.alarm === null);
await box(A.n).object.alarm(); eq("an alarm left over from before empties nothing", many(A.n) === had);
await ask(A.key, "/account", { leave: true }); await box(A.n).object.alarm(); eq("an alarm that comes too early neither, and it is set again", many(A.n) === had && box(A.n).storage.alarm > Date.now() + 29 * 864e5);
await ask(A.key, "/hello", null, { "x-margin-empty": "1" }); await ask(B.key, "/hello", null, { "x-margin-empty": "1" }); await box(B.n).object.alarm(); eq("nobody can order it from outside with a header", many(B.n) > 0 && box(B.n).storage.alarm === null && many(A.n) === had);
Date.now = () => real() + 31 * 864e5; await box(A.n).object.alarm(); eq("after thirty days the shelf is empty", many(A.n) <= 0, many(A.n));
eq("then there is no way back, and it says so", (await ask(A.key, "/account", { leave: false })).s === 410); Date.now = real;
eq("nobody else has lost anything", others() === before, [others(), before]);
/* the name too (b255) */
{ const row = () => JSON.stringify(srv.db.prepare("SELECT * FROM people").all()), rooms = Object.keys(srv.shelves || {}).length; await ask("test-key", "/people"); eq("as long as he can change his mind, the owner's table keeps the name", row().includes("Asha"));
  const was = Date.now; Date.now = () => real() + 31 * 864e5 + 60000; const l = (await ask("test-key", "/people")).j.people; eq("afterwards the owner's table has forgotten the name; the others stand there as before", !row().includes("Asha") && l.length === 1 && l[0].name === "Bela", [l, row()]);
  eq("his number is open to nobody: no new link can be made for it", (await ask("test-key", "/people/" + A.n, { newkey: true })).s === 404 && (await ask(A.key, "/hello")).s === 401); Date.now = was;
  eq("and nobody else has lost anything", many(B.n) > 0 && (await ask(B.key, "/hello")).s === 200 && others() === before); }
for (const d of D) { d.E.close(); d.C.close(); } await srv.close(); console.log("\n" + ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
