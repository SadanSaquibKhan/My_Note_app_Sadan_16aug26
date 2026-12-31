/* Several people on one server, each device with the app's real storage and the real engine (accounts, 4c):
   two devices of the owner, two of one member, one of another. What one person writes is on all of his devices and on nobody else's;
   a device keeps to the place it once copied with, whatever password is typed; and the number that lets a device of the owner in
   while somebody at the same address is guessing. Run: node tests/whose.mjs */
import path from "node:path"; import fs from "node:fs"; import { fileURLToPath } from "node:url";
import { startSyncServer } from "./_syncserver.mjs"; import { makeDevice, copyOf } from "./syncsim.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let ok = 0, bad = 0; const eq = (l, c, d) => { if (c) { ok++; console.log("  ok   " + l); } else { bad++; console.log("  FAIL " + l + (d === undefined ? "" : "   <- " + JSON.stringify(d).slice(0, 400))); } };
const srv = await startSyncServer({ workerPath: path.join(root, "sync-server/worker.js"), schemaPath: path.join(root, "sync-server/schema.sql") });
const own = (p, body) => fetch(srv.url + p, { method: body ? "POST" : "GET", headers: { "x-margin-key": "test-key" }, body: body && JSON.stringify(body) }).then(r => r.json());
const A = await own("/people", { name: "Asha" }), B = await own("/people", { name: "Bela" });
const O1 = await makeDevice("tablet", srv), O2 = await makeDevice("laptop", srv), A1 = await makeDevice("a-tablet", srv, { key: A.key }), A2 = await makeDevice("a-phone", srv, { key: A.key }), B1 = await makeDevice("b-tablet", srv, { key: B.key }), all = [O1, O2, A1, A2, B1];
const settle = async (D, n = 3) => { for (let i = 0; i < n; i++) for (const d of D) await d.sync({ hand: 1 }); };
const strokes = (tag, n) => Array.from({ length: n }, (_, i) => ({ id: tag + i, t: Date.now() + i, tool: "pen", colour: "ink", width: 2, pts: [1, 2, 3, 4, 5, 6] }));
const make = async (d, who) => { const nb = await d.C.createNotebook(who + "'s notebook", "slate"), p = await d.C.createNote(nb.id, "S1P1", null); await d.C.saveNote(p.id, { html: "<p>secret of " + who + "</p>" }, { html: p.html, title: p.title, pinned: p.pinned });
  await d.C.saveInk(p.id, { strokes: strokes(who, 5), removed: {}, restored: {} }, {}); await d.C.bumpNote(p.id); return p; };
const says = async d => JSON.stringify(await d.all()).match(/secret of \w+|\w+'s notebook/g) || [];
console.log("\nfive devices, three people:");
const po = await make(O1, "Owner"), pa = await make(A1, "Asha"), pb = await make(B1, "Bela"); await settle(all);
const is = {}; for (const d of all) is[d.name] = [...new Set(await says(d))].sort().join(", ");
eq("the owner's notes are on both of his devices, and only his", /Owner/.test(is.tablet) && is.tablet === is.laptop && !/Asha|Bela/.test(is.tablet), is);
eq("the member's on both of hers, and only hers", /Asha/.test(is["a-tablet"]) && is["a-tablet"] === is["a-phone"] && !/Owner|Bela/.test(is["a-tablet"]), is);
eq("the other member's on hers alone", /Bela/.test(is["b-tablet"]) && !/Owner|Asha/.test(is["b-tablet"]), is);
eq("handwriting came along", (await A2.C.getPageInk(pa.id)).strokes.length === 5 && (await O2.C.getPageInk(po.id)).strokes.length === 5);
const inside = d => JSON.stringify(d.prepare("SELECT body FROM records").all()), room = n => srv.db.prepare("SELECT room FROM people WHERE n = ?").get(n).room;
eq("and so they lie on the server: three places, nothing in the wrong one", /secret of Owner/.test(inside(srv.db)) && !/Asha|Bela/.test(inside(srv.db)) && /Asha/.test(inside(srv.shelf(room(A.n)))) && !/Owner|Bela/.test(inside(srv.shelf(room(A.n)))) && /Bela/.test(inside(srv.shelf(room(B.n)))) && !/Owner|Asha/.test(inside(srv.shelf(room(B.n)))));
eq("each app knows whose it is", O1.E.state.owner === true && O1.E.state.people === true && A2.E.state.owner === false && A2.E.state.name === "Asha", [O1.E.state.owner, A2.E.state.name]);

console.log("\nthe wrong password on a device that has notes:");
const count = () => [srv.db, srv.shelf(room(A.n)), srv.shelf(room(B.n))].map(d => d.prepare("SELECT COUNT(*) || '/' || COALESCE(MAX(seq),0) AS n FROM records").get().n).join(" ");
for (const [d, key, what] of [[O2, A.key, "the owner's laptop, with the member's key"], [A2, "test-key", "the member's phone, with the owner's password"], [B1, A.key, "one member's tablet, with the other's key"]]) {
  const right = d.key, was = is[d.name], n = count(); d.key = key; await d.E.start(); let e = null; try { await d.sync({ hand: 1 }); } catch (x) { e = x; } const err = (e && e.message) || d.E.state.err;
  eq(what + ": nothing goes out, nothing comes in, and it says why", count() === n && [...new Set(await says(d))].sort().join(", ") === was && /somebody else/.test(err), [n, count(), err]);
  d.key = right; await d.E.start(); await settle([d], 2); eq("  with the right one again it goes on", !d.E.state.err && !d.E.state.waiting, d.E.state.err);
}
/* another server altogether: `forget` is what the app does when another address is typed in Settings */
{ const other = await startSyncServer({ workerPath: path.join(root, "sync-server/worker.js"), schemaPath: path.join(root, "sync-server/schema.sql") }), C = await (await fetch(other.url + "/people", { method: "POST", headers: { "x-margin-key": "test-key" }, body: JSON.stringify({ name: "Chris" }) })).json(), lies = () => [other.db, ...[...other.shelves.values()].map(s => s.db)].map(d => { try { return d.prepare("SELECT COUNT(*) AS n FROM records WHERE store <> 'meta'").get().n; } catch (e) { return 0; } }).reduce((a, b) => a + b, 0);
  const go = async (d, key) => { const was = d.key; d.move(other.url); d.key = key; await d.E.forget(); await d.E.start(); await d.sync({ hand: 1 }).catch(() => {}); const err = d.E.state.err, n = lies(); d.move(srv.url); d.key = was; await d.E.forget(); await d.E.start(); await settle([d], 2); return [err, n, d.E.state.err]; };
  let r = await go(A2, C.key); eq("another address typed on the member's phone, with somebody's key there: nothing goes out", /somebody else/.test(r[0]) && r[1] === 0 && !r[2], r);
  r = await go(A2, "test-key"); eq("nor with the password of that server's owner", /somebody else/.test(r[0]) && r[1] === 0 && !r[2], r);
  r = await go(O2, C.key); eq("nor from the owner's laptop into a member's shelf there", /somebody else/.test(r[0]) && r[1] === 0 && !r[2], r);
  r = await go(O2, "test-key"); eq("but the owner may move to another server of his own", !r[0] && r[1] > 3 && !r[2], r); await other.close(); }
const N = await own("/people/" + A.n, { newkey: true }); let e1 = ""; try { await A1.sync({ hand: 1 }); } catch (e) { e1 = e.message; }
eq("a new link was made: the old key opens nothing", /unauthorized/.test(e1 || A1.E.state.err), [e1, A1.E.state.err]);
await A1.C.saveNote(pa.id, { html: "<p>secret of Asha, written meanwhile</p>" }, { html: "<p>secret of Asha</p>", title: "S1P1" }); A1.key = A2.key = N.key; for (const d of [A1, A2]) await d.E.start(); await settle([A1, A2]);
eq("with the new one the same shelf goes on, and what was written meanwhile arrives", /written meanwhile/.test((await A2.C.getNote(pa.id)).html) && !A1.E.state.err, A1.E.state.err);

console.log("\na member's room is full:");
await own("/people/" + A.n, { mb: 1 }); srv.shelves.get(room(A.n)).sizeAs = 1.05 * 1048576; await new Promise(r => setTimeout(r, 20));
await A1.C.saveNote(pa.id, { html: "<p>only a few words</p>" }, { html: (await A1.C.getNote(pa.id)).html, title: "S1P1" }); const big = await A1.C.createNote((await A1.C.getNote(pa.id)).notebookId, "S1P2", null); await A1.C.saveInk(big.id, { strokes: strokes("long", 900), removed: {}, restored: {} }, {}); await A1.C.bumpNote(big.id);
try { await settle([A1, A2], 2); } catch (e) {}
eq("words still go through; the long page waits, is safe here, and the app says why", /only a few words/.test((await A2.C.getNote(pa.id)).html) && !(await A2.C.getPageInk(big.id)) && (await A1.C.getPageInk(big.id)).strokes.length === 900 && A1.E.state.waiting > 0 && /full/.test(JSON.stringify(A1.E.state.stuck)), [A1.E.state.err, A1.E.state.stuck, A1.E.state.waiting]);
await own("/people/" + A.n, { mb: 300 }); await settle([A1, A2], 3); eq("with more room it goes out by itself", !!(await A2.C.getPageInk(big.id)) && (await A2.C.getPageInk(big.id)).strokes.length === 900 && !A1.E.state.waiting, A1.E.state.stuck);

console.log("\nsomebody in the same house guesses at the password (the app's own way of asking):");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8"), from = html.indexOf("function syncFetch("), code = html.slice(from, html.indexOf("\n  }", from) + 4);
const asked = [], net = (u, o) => { asked.push(u); return fetch(u, { ...o, headers: { ...o.headers, "cf-connecting-ip": "203.0.113.4" } }); };
const app = key => { const sync = { url: srv.url, key, eng: { state: { pass: O1.E.state.pass } } }; return [new Function("sync", "SyncCore", "fetch", code + "; return syncFetch;")(sync, copyOf ? { readAnswer: t => JSON.parse(t) } : null, net), sync]; };
const [ask, me] = app("test-key"), [thief, him] = app("x"); him.eng.state.pass = 0; for (let i = 0; i < 12; i++) { him.key = "guess " + i; await thief("/hello").catch(() => {}); }
let st = 0; him.key = "test-key"; await thief("/hello").catch(e => { st = e.status; }); eq("the guesser has to wait, even with the right one", st === 429, st);
asked.length = 0; const h = await ask("/hello").catch(e => e); eq("the owner's own tablet in the same house goes on: asked once more with its number, and from then on at once", h.owner === true && asked.length === 2 && /pass=\d+/.test(asked[1]) && !!(await ask("/index?after=0")).list && asked.length === 3 && /after=0&pass=/.test(asked[2]), [h.message, asked.length]);
me.eng.state.pass += 1; me.shows = null; st = 0; await ask("/hello").catch(e => { st = e.status; }); eq("a number that is not right helps nobody", st === 429, st);
const known = await fetch(srv.url + "/hello", { headers: { "x-margin-key": N.key, "cf-connecting-ip": "203.0.113.4" } }); eq("a member in the same house is not held up", known.status === 200);
for (const d of all) { d.E.close(); d.C.close(); } await srv.close(); console.log("\n" + ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
