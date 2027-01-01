/* The sync server, version 2, on its own (MG-04).
   It meets a table that the present server filled, and has to bring it up to date by
   itself: nobody types SQL. It must go on answering the old builds exactly as before,
   never write over a row the device has not seen, and lose nothing when it is set back
   to its old code for a while (the dashboard's "Rollback") and forward again.
   All of it is done twice (accounts, step 1c): over the owner's table, and over the shelf of
   somebody he has invited, which is another kind of database behind the same program.
   Run: node tests/server2.mjs   (SHELF=1: only over the shelf) */
import path from "node:path"; import fs from "node:fs"; import os from "node:os"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module"; import { spawnSync } from "node:child_process"; import { startSyncServer } from "./_syncserver.mjs";
const here = path.dirname(fileURLToPath(import.meta.url)), dir = path.join(here, "../sync-server"), S = createRequire(import.meta.url)("../sync-client.js");
let ok = 0, bad = 0; const eq = (l, c, d) => { if (c) { ok++; console.log("  ok   " + l); } else { bad++; console.log("  FAIL " + l + (d === undefined ? "" : "   <- " + JSON.stringify(d).slice(0, 300))); } };
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "margin-srv-")), "db.sqlite"), start = o => startSyncServer({ workerPath: path.join(dir, "worker.js"), schemaPath: path.join(dir, "schema.sql"), dbFile: file, r2: true, ...o });
/* over a shelf: the same questions with the key of a member, and a look into his database instead of the owner's */
const SHELF = process.env.SHELF === "1"; let mine = null;
const run = async o => {
  const srv = await start(o); if (!SHELF) return srv;
  const own = (p, body) => fetch(srv.url + p, { method: body ? "POST" : "GET", headers: { "x-margin-key": "test-key" }, body: body && JSON.stringify(body) }).then(r => r.json());
  if (!mine) { mine = await own("/people", { name: "Somebody" }); await own("/people/" + mine.n, { mb: 900 }); }
  const room = srv.db.prepare("SELECT room FROM people").get().room, db = srv.shelf(room), me = srv.shelves.get(room);
  return { url: srv.url, db, env: me.object.env, stats: { set sizeAs(n) { me.sizeAs = n; }, get billed() { return me.written; } }, faults: srv.faults, close: () => srv.close(), owner: srv };
};
const ask = async (srv, p, o = {}) => { const r = await fetch(srv.url + p, { method: o.method || (o.body || o.text || o.raw ? "POST" : "GET"), headers: { "x-margin-key": o.key || KEY() }, body: o.raw || o.text || (o.body ? JSON.stringify(o.body) : undefined) }); const t = await r.text(); let j; try { j = S.readAnswer(t); } catch { j = t; } return { s: r.status, j, h: r.headers }; };
const KEY = () => mine ? mine.key : "test-key";
const rows = (srv, device, list) => ask(srv, "/rows", { text: S.frame({ device }, list.map(r => ({ deleted: 0, was: 0, ...r, body: typeof r.body === "string" ? r.body : JSON.stringify(r.body) }))) });
/* exactly what the present server does on /push */
const oldPush = (srv, r) => srv.db.prepare("INSERT INTO records (store,id,updated_at,deleted,device,body) VALUES (?,?,?,?,?,?) ON CONFLICT(store,id) DO UPDATE SET updated_at=excluded.updated_at, deleted=excluded.deleted, device=excluded.device, body=excluded.body WHERE excluded.updated_at > records.updated_at").run(r.store, r.id, r.updated_at, 0, r.device, JSON.stringify(r.body));

let srv = await run();
console.log(SHELF ? "\n==== over the shelf of a member ====" : "\n==== over the owner's table ====");
console.log("\na table the present server filled:");
for (let i = 0; i < 12; i++) oldPush(srv, { store: "notes", id: "n" + i, updated_at: 1000 - i * 10, device: i % 2 ? "tab" : "lap", body: { id: "n" + i, html: "old " + i } });
eq("without the password nothing is answered", (await ask(srv, "/hello", { key: "wrong" })).s === 401);
const h = await ask(srv, "/hello"); eq("the first question brings the table up to date", h.s === 200 && h.j.v === 2 && h.j.files === !SHELF && srv.db.prepare("SELECT COUNT(*) AS n FROM records WHERE seq IS NULL").get().n === 0, h);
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
let after = c.j.next, n = 0, turns = 0, most = 0; for (;;) { const r = await fetch(srv.url + "/changes?after=" + after + "&device=lap", { headers: { "x-margin-key": KEY() } }), t = await r.text(); most = Math.max(most, t.length); const j = S.readAnswer(t); n += j.rows.length; after = j.next; turns++; if (!j.more) break; }
eq("they come in stretches of at most 700 KB, each once (" + turns + " stretches)", n === 30 && most < 700000 && turns >= 4, [n, most, turns]);
const g = await ask(srv, "/get", { body: { keys: Array.from({ length: 30 }, (_, i) => "assets/big" + i).concat("assets/nothere") } }); eq("asked for by name: what does not fit is named", g.j.rows.length + g.j.rest.length === 30 && g.j.rest.length > 0, [g.j.rows.length, g.j.rest.length]);
const ix = await ask(srv, "/index?after=0"); eq("the list of everything has no contents in it", ix.j.list.length === srv.db.prepare("SELECT COUNT(*) AS n FROM records").get().n && !JSON.stringify(ix.j).includes("xxxx"));

console.log("\nset back to the old code, used, and forward again:");
const top = (await ask(srv, "/changes?after=0&device=zzz")).j; let last = after; void top;
oldPush(srv, { store: "notes", id: "while-old", updated_at: Date.now() + 5, device: "tab", body: { html: "new row by the old code" } }); oldPush(srv, { store: "notes", id: "n9", updated_at: Date.now() + 5, device: "tab", body: { html: "changed by the old code" } });
await srv.close(); srv = await run(); c = await ask(srv, "/changes?after=" + last + "&device=lap");
eq("what the old code wrote meanwhile is not overlooked", c.j.rows.map(r => r.id).sort().join() === "n9,while-old", c.j.rows.map(r => r.id));

console.log("\nthe file store:");
if (SHELF) eq("a member has no file store: it says so, and notes go on", (await ask(srv, "/files/" + "a".repeat(64) + "?n=5")).s === 501);
else {
const bytes = new Uint8Array(2500000).map((_, i) => i * 7), name = "a".repeat(64), piece = i => bytes.slice(i * 1048576, (i + 1) * 1048576);
eq("a new file: nothing here yet", (await ask(srv, `/files/${name}?n=${bytes.length}`)).j.done === false);
await ask(srv, `/files/${name}/0`, { method: "PUT", raw: piece(0) }); await ask(srv, `/files/${name}/2`, { method: "PUT", raw: piece(2) });
eq("after a break it says which pieces it has", JSON.stringify((await ask(srv, `/files/${name}?n=${bytes.length}`)).j.have) === "[0,2]");
eq("it is not called complete while one is missing", (await ask(srv, `/files/${name}`, { body: { n: bytes.length, t: "audio/webm", pieces: 3 } })).s === 409);
await ask(srv, `/files/${name}/1`, { method: "PUT", raw: piece(1) }); eq("with all of them it is", (await ask(srv, `/files/${name}`, { body: { n: bytes.length, t: "audio/webm", pieces: 3 } })).j.done === true && (await ask(srv, `/files/${name}?n=1`)).j.done === true);
const got = new Uint8Array(await (await fetch(srv.url + `/files/${name}/1`, { headers: { "x-margin-key": KEY() } })).arrayBuffer()); eq("a piece comes back as it went", Buffer.compare(Buffer.from(got), Buffer.from(piece(1))) === 0);
eq("a piece that is not there is a plain 404", (await ask(srv, `/files/${"b".repeat(64)}/0`)).s === 404); eq("a strange name is refused", (await ask(srv, "/files/..%2f..%2fx")).s === 400);
eq("the room used is counted", (await ask(srv, "/hello")).j.used === bytes.length); srv.env.FILES_LIMIT_GB = 0.001; eq("before the free part is full it says stop", (await ask(srv, `/files/${"c".repeat(64)}?n=900000`)).s === 507);
delete srv.env.FILES; eq("without a file store it says so, and notes go on", (await ask(srv, "/hello")).j.files === false && (await ask(srv, `/files/${name}/0`)).s === 501);
}

console.log("\nthe tray (b244): recordings passed on in pieces, none of them kept:");
const H = "d".repeat(64), G = "e".repeat(64), tray = (device, want = []) => ask(srv, "/tray", { body: { device, want } }), put = (h, i, t) => ask(srv, `/tray/${h}/${i}`, { method: "PUT", text: t }), lie = () => srv.db.prepare("SELECT h, i FROM tray ORDER BY h, i").all().map(r => r.h[0] + r.i).join(" ");
eq("hello says that there is one", (await ask(srv, "/hello")).j.tray === true);
eq("nobody asks: nothing is taken", (await put(H, 0, "AAAA")).s === 410 && lie() === "");
await tray("lap", [{ h: H, n: 1800000, need: "0-3" }]); let y = await tray("tab"); eq("the other device hears what is missed, and how much room there is", y.j.asks.length === 1 && y.j.asks[0].h === H && y.j.asks[0].need === "0-3" && y.j.asks[0].has === "" && y.j.room === 100 * 1048576 && y.j.early === 75 * 1048576 && y.j.asks[0].early === 0, y.j);
eq("the ordinary question says it too, but not to the one who asks", (await ask(srv, "/changes?after=99999999&device=tab")).j.asks === 1 && (await ask(srv, "/changes?after=99999999&device=lap")).j.asks === 0);
eq("a piece that is asked for is taken, another one is not", (await put(H, 0, "QUFB")).s === 200 && (await put(H, 2, "QkJC")).s === 200 && (await put(H, 9, "QkJC")).s === 410 && lie() === "d0 d2");
y = await tray("lap", [{ h: H, n: 1800000, need: "0-3" }]); eq("the first one is told what lies ready", JSON.stringify(y.j.here) === JSON.stringify([[H, 0], [H, 2]]) && y.j.asks.length === 0, y.j);
const back = await fetch(srv.url + `/tray/${H}/2`, { headers: { "x-margin-key": KEY() } }); eq("a piece comes back as it went", await back.text() === "QkJC");
await tray("third", [{ h: H, n: 1800000, need: "2-3" }]); await tray("lap", [{ h: H, n: 1800000, need: "1,3" }]); eq("what has arrived goes, unless somebody else still needs it", lie() === "d2", lie());
await tray("third", []); eq("and then that goes too", lie() === "", lie());
srv.env.TRAY_MB = 1; await tray("lap", [{ h: G, n: 9e6, need: "0-17" }]); const one = "A".repeat(600000); eq("no more than the tray holds", (await put(G, 0, one)).s === 200 && (await put(G, 1, one)).s === 507 && lie() === "e0"); delete srv.env.TRAY_MB;
eq("a piece larger than half a megabyte is refused, a strange name too", (await put(G, 2, "A".repeat(800000))).s === 413 && (await ask(srv, "/tray/xyz/1")).s === 400);
srv.db.prepare("UPDATE asks SET at = ?").run(Date.now() - 15 * 864e5); await tray("tab"); eq("who has not asked for two weeks is forgotten, and the pieces go", lie() === "" && srv.db.prepare("SELECT COUNT(*) AS n FROM asks").get().n === 0);
/* put ready for a device that has not asked yet */
const F = "f".repeat(64), tr = (device, o) => ask(srv, "/tray", { body: { device, want: [], ...o } }); delete srv.env.TRAY_MB;
y = await tr("tab", { ahead: [{ h: F, n: 1100000, to: ["lap", "tab", ""] }] }); eq("a new recording is announced for the laptop, not for the one who made it", y.j.asks.length === 1 && y.j.asks[0].need === "0-2" && y.j.asks[0].early === 1 && srv.db.prepare("SELECT device FROM asks").all().map(r => r.device).join() === "lap", y.j);
eq("the pieces are taken, though nobody has asked", (await put(F, 0, "QUFB")).s === 200 && (await put(F, 1, "QUFB")).s === 200 && lie() === "f0 f1");
eq("nobody is in a hurry: the ordinary question does not wake the tablet, but it tells the laptop", (await ask(srv, "/changes?after=99999999&device=tab")).j.asks === 0 && (await ask(srv, "/changes?after=99999999&device=lap")).j.here === 1);
await tr("tab", { ahead: [{ h: F, n: 1100000, to: ["lap"] }] }); y = await tr("lap"); eq("the laptop comes: it is told what is ready, and nothing goes while it has not answered", JSON.stringify(y.j.ready) === JSON.stringify([F]) && lie() === "f0 f1", y.j);
y = await tray("lap", [{ h: F, n: 1100000, need: "0-2" }]); eq("it wants it: from now on it is its own question", y.j.here.length === 2 && y.j.ready.length === 0 && srv.db.prepare("SELECT giver FROM asks").get().giver === "", y.j);
await tr("tab", { ahead: [{ h: F, n: 1100000, to: ["lap"] }] }); eq("announced once more: the question stays the laptop's", srv.db.prepare("SELECT giver FROM asks").get().giver === ""); await tr("lap"); eq("all of it has arrived: gone", lie() === "");
await tr("tab", { ahead: [{ h: F, n: 400000, to: ["lap", "old"] }] }); await put(F, 0, "QUFB"); await tr("lap", { no: [F] }); eq("the laptop says no; another device may still want it", lie() === "f0" && srv.db.prepare("SELECT device FROM asks").all().map(r => r.device).join() === "old");
srv.db.prepare("UPDATE asks SET at = ?").run(Date.now() - 5 * 864e5); await tr("tab"); eq("after four days it is not kept ready any longer", lie() === "" && srv.db.prepare("SELECT COUNT(*) AS n FROM asks").get().n === 0);
srv.env.TRAY_MB = 1; await tr("tab", { ahead: [{ h: F, n: 3e6, to: ["lap"] }] }); await tray("third", [{ h: G, n: 9e6, need: "0-17" }]); eq("what is only put ready fills three quarters of the tray, the rest is for those who ask", (await put(F, 0, "A".repeat(500000))).s === 200 && (await put(F, 1, "A".repeat(400000))).s === 507 && (await put(G, 0, "A".repeat(500000))).s === 200, lie());
delete srv.env.TRAY_MB; await tr("lap", { no: [F] }); await tr("third"); const heavy = (await ask(srv, "/hello")).j.size; eq("hello says how much the whole database weighs", heavy > 20000 && heavy < 9e7, heavy);
srv.stats.sizeAs = 470 * 1048576; await tray("third", [{ h: G, n: 9e6, need: "0-17" }]); y = await tr("tab"); eq("nearly full: the notes come first, sound goes through in small steps", y.j.room === 12 * 1048576 && (await put(G, 0, one)).s === 200 && (await tr("tab")).j.room === 12 * 1048576 - one.length, y.j.room); srv.stats.sizeAs = 0; await tr("third"); eq("empty again", lie() === "" && srv.db.prepare("SELECT COUNT(*) AS n FROM asks").get().n === 0, lie());
eq("without the password nobody gets near it", (await ask(srv, "/tray", { body: { device: "x", want: [] }, key: "wrong" })).s === 401);
eq("all this time no note was touched", srv.db.prepare("SELECT COUNT(*) AS n FROM records").get().n > 6);

console.log("\nis there anybody at the other end? (so that a device alone asks less often)");
const there = async (device, more = "", post) => (post ? await ask(srv, "/changes", { text: "after=99999999&device=" + device + more }) : await ask(srv, "/changes?after=99999999&device=" + device + more)).j.other;
const visits = () => srv.db.prepare("SELECT device, at FROM visits ORDER BY device").all(), ago = (d, ms) => srv.db.prepare("UPDATE visits SET at = ? WHERE device = ?").run(Date.now() - ms, d); srv.db.exec("DELETE FROM visits");
eq("a device alone: -1, never", (await there("tab")) === -1 && (await there("tab")) === -1);
let o1 = await there("lap"); eq("another one comes: it hears that the first was just here", o1 >= 0 && o1 < 5000, o1); o1 = await there("tab"); eq("and the first one hears of it with its next question", o1 >= 0 && o1 < 5000, o1);
ago("lap", 1234567); o1 = await there("tab"); eq("how long ago, in milliseconds", o1 >= 1234567 && o1 < 1239000, o1);
eq("one that is hidden or lies there untouched is told too, but does not count as being there", (o1 = await there("lap", "&rest=1")) >= 0 && o1 < 5000 && (await there("tab")) > 1200000 && (await there("third", "&rest=1")) >= 0 && visits().length === 2, visits());
ago("tab", 30000); const at30 = visits()[1].at, bill = srv.stats.billed; await there("tab"); eq("seen half a minute ago: nothing is written, a written row costs too", visits()[1].at === at30 && srv.stats.billed === bill);
ago("tab", 61000); await there("tab"); eq("after a minute it is written down again, one row", visits()[1].at > at30 && srv.stats.billed === bill + 1, srv.stats.billed - bill);
eq("the same question as a POST: the same answer", (o1 = await there("lap", "", true)) >= 0 && o1 < 5000 && (await ask(srv, "/changes", { text: "after=0&device=zzz" })).j.rows.length === (await ask(srv, "/changes?after=0&device=zzz")).j.rows.length);
eq("without a name nobody is written down", (await ask(srv, "/changes?after=99999999")).j.other >= 0 && !visits().some(v => !v.device));
ago("tab", 61000); srv.faults.noWrites = true; const poor = await ask(srv, "/changes?after=0&device=tab"); const hi = await ask(srv, "/hello"), who = SHELF ? null : await ask(srv, "/hello", { key: "somebody's guess" }); srv.faults.noWrites = false; eq("the free writing of the day is used up: the greeting still comes, and a stranger still stays outside", hi.s === 200 && (SHELF || who.s >= 400), [hi.s, who && who.s]); eq("the free writing of the day is used up: what is new can still be read", poor.s === 200 && poor.j.rows.length > 0 && poor.j.other >= 0, poor.s);

console.log("\nspeech, written down (b231):");
const say = (head, sound, o = {}) => ask(srv, "/words", { ...o, text: (typeof head === "string" ? head : JSON.stringify(head)) + "\n" + sound });
eq("without a speech model it says so, and hello says so too", (await say({ lang: "en" }, "AAAA")).s === 501 && (await ask(srv, "/hello")).j.words === false);
let heard = null, gives = async () => ({ text: "  The eraser works. " }); srv.env.AI = { run: async (m, q) => { heard = { m, q }; return gives(); } };
eq("with one, hello says it", (await ask(srv, "/hello")).j.words === true);
eq("without the password nothing is written down", (await say({ lang: "en" }, "AAAA", { key: "wrong" })).s === 401 && heard === null);
let q = await say({ lang: "en", before: "Notes about Nibleaf." }, "UklGRg=="); eq("the sound goes on as it came, the words come back trimmed", q.s === 200 && q.j.text === "The eraser works." && heard.q.audio === "UklGRg==" && /whisper-large-v3-turbo/.test(heard.m), [q, heard]);
eq("with the language and what was said before", heard.q.language === "en" && heard.q.initial_prompt === "Notes about Nibleaf." && heard.q.task === "transcribe" && !("vad_filter" in heard.q));
await say({ lang: "xx-nonsense", vad: true }, "UklGRg=="); eq("a language it does not know is left to the model; the filter for noise only when asked", !("language" in heard.q) && heard.q.vad_filter === true);
eq("no sound: no words, and the model is not asked", (heard = null, (await say({ lang: "en" }, "")).j.text === "") && heard === null);
eq("a request without its first line is refused", (await ask(srv, "/words", { text: "UklGRg==" })).s === 400 && (await say("{broken", "UklGRg==")).s === 400);
eq("too much at once is refused", (await say({ lang: "en" }, "A".repeat(4000001))).s === 413);
gives = async () => { throw new Error("4006: you have used up your daily free allocation of 10,000 neurons, please upgrade to Cloudflare's Workers Paid plan if you would like to continue usage."); };
q = await say({ lang: "en" }, "UklGRg=="); eq("the free amount used up: 429, and until when", q.s === 429 && q.j.until > Date.now() && q.j.until % 864e5 === 0 && q.j.until - Date.now() <= 864e5, q);
gives = async () => { throw new Error("3040: Capacity temporarily exceeded, please try again."); }; eq("busy: 503, try again", (await say({ lang: "en" }, "UklGRg==")).s === 503);
eq("nothing of it is kept", srv.db.prepare("SELECT COUNT(*) AS n FROM records WHERE body LIKE '%UklGR%' OR body LIKE '%eraser works%'").get().n === 0);
console.log("\nan app that is too old:");
{ const env = srv.env, h = async p => { const r = await fetch(srv.url + p, { headers: { "x-margin-key": KEY() } }); return { s: r.status, j: await r.json() }; };
  eq("as long as nothing is asked for, every build may copy", (await h("/hello")).s === 200 && (await h("/hello?app=251")).s === 200 && (await h("/pull?since=0")).s === 200);
  env.OLDEST_APP = "300"; const no = await h("/hello?app=299"), mute = await h("/hello"), was = srv.db.prepare("SELECT COUNT(*) AS n FROM records").get().n;
  eq("build 300 asked for: 299 is turned away, with words that help", no.s === 426 && no.j.needs === 300 && /Close it and open it again/.test(no.j.error), no);
  eq("so is one that does not say its number", mute.s === 426, mute); eq("300 and newer copy on", (await h("/hello?app=300")).s === 200 && (await h("/hello?app=412")).s === 200);
  const op = await fetch(srv.url + "/push", { method: "POST", headers: { "x-margin-key": KEY() }, body: JSON.stringify({ records: [{ store: "notes", id: "tooold", updated_at: 9e12, body: "{}" }] }) });
  eq("the builds up to b210 can neither read nor write", (await h("/pull?since=0")).s === 426 && op.status === 426 && srv.db.prepare("SELECT COUNT(*) AS n FROM records").get().n === was, op.status);
  const own = await fetch(srv.url + "/push", { method: "POST", headers: { "x-margin-key": KEY() }, body: JSON.stringify({ records: [{ store: "meta", id: "syncSeen:x", updated_at: 1, device: "x", body: "{}" }] }) });
  eq("but every build may say how far it has come: the new ones do it over the same way", own.status === 200, own.status);
  delete env.OLDEST_APP; eq("taken back: all as before", (await h("/hello")).s === 200);
  /* b252: a device writes down that from now on something lies in these notes that an older build cannot read */
  const cheat = await h("/hello?app=251&min=252"); eq("a build that could not read it itself cannot ask for it", cheat.s === 200 && !cheat.j.oldest && (await h("/hello?app=251")).s === 200, cheat);
  const up = await h("/hello?app=252&min=252"); eq("252 asks for it: it is written down, and the answer says so", up.s === 200 && up.j.oldest === 252, up);
  eq("251 is turned away from now on, and one without a number", (await h("/hello?app=251")).s === 426 && (await h("/hello")).s === 426); eq("252 and newer go on", (await h("/hello?app=252")).j.oldest === 252 && (await h("/hello?app=300")).s === 200);
  eq("it never goes down again", (await h("/hello?app=300&min=211")).j.oldest === 252 && (await h("/hello?app=251")).s === 426); eq("nonsense changes nothing", (await h("/hello?app=1e9&min=1e9")).j.oldest === 252 && (await h("/hello?app=300&min=-5")).j.oldest === 252);
  eq("the builds up to b210 neither", (await h("/pull?since=0")).s === 426);
  srv.db.prepare("DELETE FROM info WHERE k = 'oldest'").run(); eq("without that line all is as before", (await h("/hello")).s === 200); }
if (SHELF) {
  eq("the owner's own table stayed empty all the time", srv.owner.db.prepare("SELECT COUNT(*) AS n FROM records").get().n === 0);
  const cols = d => ["records", "files", "info", "tray", "asks"].map(t => t + ":" + d.prepare("SELECT group_concat(name || type || pk) AS c FROM pragma_table_info('" + t + "')").get().c).join(" "), idx = d => d.prepare("SELECT group_concat(name) AS c FROM (SELECT name FROM sqlite_master WHERE type IN ('index','trigger') AND tbl_name='records' AND name NOT LIKE 'sqlite%' ORDER BY name)").get().c;
  await fetch(srv.url + "/hello", { headers: { "x-margin-key": "test-key" } });
  eq("a shelf has the very tables the owner's database has", cols(srv.db) === cols(srv.owner.db) && idx(srv.db) === idx(srv.owner.db), [idx(srv.db), idx(srv.owner.db)]);
}
await srv.close(); console.log("\n" + ok + " passed, " + bad + " failed");
if (!SHELF) { const r = spawnSync(process.execPath, ["--no-warnings", fileURLToPath(import.meta.url)], { env: { ...process.env, SHELF: "1" }, encoding: "utf8" }); console.log(r.stdout + r.stderr); if (r.status) bad++; }
process.exitCode = bad ? 1 : 0;
