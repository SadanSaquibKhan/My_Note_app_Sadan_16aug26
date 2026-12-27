/* The sync server, version 2, on its own (MG-04).
   It meets a table that the present server filled, and has to bring it up to date by
   itself: nobody types SQL. It must go on answering the old builds exactly as before,
   never write over a row the device has not seen, and lose nothing when it is set back
   to its old code for a while (the dashboard's "Rollback") and forward again.
   Run: node tests/server2.mjs */
import path from "node:path"; import fs from "node:fs"; import os from "node:os"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module"; import { startSyncServer } from "./_syncserver.mjs";
const here = path.dirname(fileURLToPath(import.meta.url)), dir = path.join(here, "../sync-server"), S = createRequire(import.meta.url)("../sync-client.js");
let ok = 0, bad = 0; const eq = (l, c, d) => { if (c) { ok++; console.log("  ok   " + l); } else { bad++; console.log("  FAIL " + l + (d === undefined ? "" : "   <- " + JSON.stringify(d).slice(0, 300))); } };
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "margin-srv-")), "db.sqlite"), run = o => startSyncServer({ workerPath: path.join(dir, "worker.js"), schemaPath: path.join(dir, "schema.sql"), dbFile: file, r2: true, ...o });
const ask = async (srv, p, o = {}) => { const r = await fetch(srv.url + p, { method: o.method || (o.body || o.text || o.raw ? "POST" : "GET"), headers: { "x-margin-key": o.key || "test-key" }, body: o.raw || o.text || (o.body ? JSON.stringify(o.body) : undefined) }); const t = await r.text(); let j; try { j = S.readAnswer(t); } catch { j = t; } return { s: r.status, j, h: r.headers }; };
const rows = (srv, device, list) => ask(srv, "/rows", { text: S.frame({ device }, list.map(r => ({ deleted: 0, was: 0, ...r, body: typeof r.body === "string" ? r.body : JSON.stringify(r.body) }))) });
/* exactly what the present server does on /push */
const oldPush = (srv, r) => srv.db.prepare("INSERT INTO records (store,id,updated_at,deleted,device,body) VALUES (?,?,?,?,?,?) ON CONFLICT(store,id) DO UPDATE SET updated_at=excluded.updated_at, deleted=excluded.deleted, device=excluded.device, body=excluded.body WHERE excluded.updated_at > records.updated_at").run(r.store, r.id, r.updated_at, 0, r.device, JSON.stringify(r.body));

let srv = await run();
console.log("\na table the present server filled:");
for (let i = 0; i < 12; i++) oldPush(srv, { store: "notes", id: "n" + i, updated_at: 1000 - i * 10, device: i % 2 ? "tab" : "lap", body: { id: "n" + i, html: "old " + i } });
eq("without the password nothing is answered", (await ask(srv, "/hello", { key: "wrong" })).s === 401);
const h = await ask(srv, "/hello"); eq("the first question brings the table up to date", h.s === 200 && h.j.v === 2 && h.j.files === true && srv.db.prepare("SELECT COUNT(*) AS n FROM records WHERE seq IS NULL").get().n === 0, h);
eq("the browser is told to ask \"may I?\" only once a day", h.h.get("access-control-max-age") === "86400");
let c = await ask(srv, "/changes?after=0&device=lap"); eq("a device gets everything that is not its own, whatever the clocks said", c.j.rows.length === 6 && c.j.rows.every(r => r.device === "tab" && JSON.parse(r.body).html), c.j.rows.length);
eq("and nothing the second time", (await ask(srv, "/changes?after=" + c.j.next + "&device=lap")).j.rows.length === 0);
const pull = await ask(srv, "/pull?since=0&device=lap"); eq("an old build gets what it always got", pull.j.records.length === 6 && typeof pull.j.records[0].body === "string" && pull.j.now > 0);

console.log("\nwriting:");
let w = await rows(srv, "lap", [{ store: "notes", id: "new", body: { html: "हिन्दी 😀 \"q\"\n" } }, { store: "notes", id: "n1", was: 990, body: { html: "seen, then changed" } }, { store: "notes", id: "n3", was: 5, body: { html: "from a stale copy" } }]);
eq("a new row and a row the device had seen are written", w.j.took.length === 2, w.j.took);
eq("a row it had not seen is not written over; it comes back as it is", w.j.rows.length === 1 && w.j.rows[0].id === "n3" && JSON.parse(w.j.rows[0].body).html === "old 3", w.j.rows);
eq("letters of every kind arrive whole", JSON.parse(srv.db.prepare("SELECT body FROM records WHERE id='new'").get().body).html === "हिन्दी 😀 \"q\"\n");
eq("the stamp is the server's own clock, not the device's", Math.abs(w.j.took[0][2] - Date.now()) < 5000);
const race = await Promise.all(["lap", "tab"].map(d => rows(srv, d, [{ store: "notes", id: "n5", was: 950, body: { html: d } }]))); eq("two devices at the same moment: one is taken, the other is told", race.filter(r => r.j.took.length === 1).length === 1 && race.filter(r => r.j.rows.length === 1).length === 1);
eq("a request cut short is refused whole", (await ask(srv, "/rows", { text: S.frame({ device: "lap" }, [{ store: "notes", id: "cut", was: 0, body: "{\"html\":\"abcdef\"}" }]).slice(0, -4) })).s === 500 && !srv.db.prepare("SELECT 1 FROM records WHERE id='cut'").get());
const old = await ask(srv, "/push", { body: { records: [{ store: "notes", id: "n7", updated_at: 5, device: "tab", body: { html: "older" } }, { store: "notes", id: "n7", updated_at: Date.now(), device: "tab", body: { html: "newer" } }] } });
eq("an old build's sending works as before: the newer stamp wins", old.j.ok && JSON.parse(srv.db.prepare("SELECT body FROM records WHERE id='n7'").get().body).html === "newer");
const seen = c.j.next; c = await ask(srv, "/changes?after=" + seen + "&device=lap"); eq("and a new build hears of it", c.j.rows.some(r => r.id === "n7"));

console.log("\nmany and large rows:");
await rows(srv, "tab", Array.from({ length: 30 }, (_, i) => ({ store: "assets", id: "big" + i, body: JSON.stringify({ id: "big" + i, pad: "x".repeat(90000) }) })));
let after = c.j.next, n = 0, turns = 0, most = 0; for (;;) { const r = await fetch(srv.url + "/changes?after=" + after + "&device=lap", { headers: { "x-margin-key": "test-key" } }), t = await r.text(); most = Math.max(most, t.length); const j = S.readAnswer(t); n += j.rows.length; after = j.next; turns++; if (!j.more) break; }
eq("they come in stretches of at most 700 KB, each once (" + turns + " stretches)", n === 30 && most < 700000 && turns >= 4, [n, most, turns]);
const g = await ask(srv, "/get", { body: { keys: Array.from({ length: 30 }, (_, i) => "assets/big" + i).concat("assets/nothere") } }); eq("asked for by name: what does not fit is named", g.j.rows.length + g.j.rest.length === 30 && g.j.rest.length > 0, [g.j.rows.length, g.j.rest.length]);
const ix = await ask(srv, "/index?after=0"); eq("the list of everything has no contents in it", ix.j.list.length === srv.db.prepare("SELECT COUNT(*) AS n FROM records").get().n && !JSON.stringify(ix.j).includes("xxxx"));

console.log("\nset back to the old code, used, and forward again:");
const top = (await ask(srv, "/changes?after=0&device=zzz")).j; let last = after; void top;
oldPush(srv, { store: "notes", id: "while-old", updated_at: Date.now() + 5, device: "tab", body: { html: "new row by the old code" } }); oldPush(srv, { store: "notes", id: "n9", updated_at: Date.now() + 5, device: "tab", body: { html: "changed by the old code" } });
await srv.close(); srv = await run(); c = await ask(srv, "/changes?after=" + last + "&device=lap");
eq("what the old code wrote meanwhile is not overlooked", c.j.rows.map(r => r.id).sort().join() === "n9,while-old", c.j.rows.map(r => r.id));

console.log("\nthe file store:");
const bytes = new Uint8Array(2500000).map((_, i) => i * 7), name = "a".repeat(64), piece = i => bytes.slice(i * 1048576, (i + 1) * 1048576);
eq("a new file: nothing here yet", (await ask(srv, `/files/${name}?n=${bytes.length}`)).j.done === false);
await ask(srv, `/files/${name}/0`, { method: "PUT", raw: piece(0) }); await ask(srv, `/files/${name}/2`, { method: "PUT", raw: piece(2) });
eq("after a break it says which pieces it has", JSON.stringify((await ask(srv, `/files/${name}?n=${bytes.length}`)).j.have) === "[0,2]");
eq("it is not called complete while one is missing", (await ask(srv, `/files/${name}`, { body: { n: bytes.length, t: "audio/webm", pieces: 3 } })).s === 409);
await ask(srv, `/files/${name}/1`, { method: "PUT", raw: piece(1) }); eq("with all of them it is", (await ask(srv, `/files/${name}`, { body: { n: bytes.length, t: "audio/webm", pieces: 3 } })).j.done === true && (await ask(srv, `/files/${name}?n=1`)).j.done === true);
const got = new Uint8Array(await (await fetch(srv.url + `/files/${name}/1`, { headers: { "x-margin-key": "test-key" } })).arrayBuffer()); eq("a piece comes back as it went", Buffer.compare(Buffer.from(got), Buffer.from(piece(1))) === 0);
eq("a piece that is not there is a plain 404", (await ask(srv, `/files/${"b".repeat(64)}/0`)).s === 404); eq("a strange name is refused", (await ask(srv, "/files/..%2f..%2fx")).s === 400);
eq("the room used is counted", (await ask(srv, "/hello")).j.used === bytes.length); srv.env.FILES_LIMIT_GB = 0.001; eq("before the free part is full it says stop", (await ask(srv, `/files/${"c".repeat(64)}?n=900000`)).s === 507);
delete srv.env.FILES; eq("without a file store it says so, and notes go on", (await ask(srv, "/hello")).j.files === false && (await ask(srv, `/files/${name}/0`)).s === 501);
await srv.close(); console.log("\n" + ok + " passed, " + bad + " failed"); process.exitCode = bad ? 1 : 0;
