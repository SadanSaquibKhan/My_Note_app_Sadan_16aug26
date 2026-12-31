/* What the two servers let out besides their answers (night of 30 Dec 2026, point 9): no line of a note, no password, no address
   in a log at Cloudflare or in the text of an error. Every broken question carries a secret word; then everything that was said is read.
   And point 4: only the app's own page may read the answers of the sync server. Run: node tests/quietservers.mjs */
import path from "node:path"; import fs from "node:fs"; import os from "node:os"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module"; import { startSyncServer } from "./_syncserver.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), S = createRequire(import.meta.url)("../sync-client.js"), at = p => path.join(root, p);
let ok = 0, bad = 0; const out = console.log, eq = (l, c, d) => { if (c) { ok++; out("  ok   " + l); } else { bad++; out("  FAIL " + l + (d === undefined ? "" : "   <- " + JSON.stringify(d).slice(0, 500))); } };
const logs = []; for (const k of ["log", "error", "warn", "info", "debug"]) console[k] = (...a) => logs.push(a.map(x => (x && x.stack) || String(x)).join(" "));
const KEY = "the-long-password-77", WORD = "Zahnarzttermin", IP = "203.0.113.42", dbFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "margin-quiet-")), "db.sqlite"), schemaPath = at("sync-server/schema.sql");
const sync = await startSyncServer({ workerPath: at("sync-server/worker.js"), schemaPath, dbFile, key: KEY }), link = await startSyncServer({ workerPath: at("claude-link/worker.js"), schemaPath, dbFile, key: KEY });
const wrongs = []; const ask = async (srv, p, o = {}) => { const r = await fetch(srv.url + p, { redirect: "manual", ...o, headers: { "x-margin-key": KEY, "cf-connecting-ip": IP, ...o.headers } }), t = await r.text(); if (r.status >= 400) wrongs.push([/^\/\w*/.exec(p)[0].slice(0, 7), r.status, t]); return { s: r.status, t, h: r.headers }; };
const post = (srv, p, body, headers) => ask(srv, p, { method: "POST", body, headers });
const me = JSON.parse((await post(sync, "/people", JSON.stringify({ name: "Member" }))).t), his = { "x-margin-key": me.key };
const row = b => S.frame({ device: "d" }, [{ store: "notes", id: "n1", was: 0, deleted: 0, body: b }]);
out("\nbroken questions, each with a word out of a note in it:");
for (const h of [{}, his]) {
  await post(sync, "/rows", row(JSON.stringify({ id: "n1", html: WORD })), h);
  for (const p of ["/push", "/get", "/tray", "/rows", "/words", "/people", "/people/1", "/files/" + "a".repeat(64)]) for (const b of [`{"x": ${WORD}`, WORD, `<p>${WORD}</p>`, `9\n{"rows"${WORD}`, `{"records":[{"store":"notes","id":"x","body":{"html":"${WORD}"}},]}`, row(WORD).slice(0, -3), ""]) await post(sync, p, b, h);
  await post(sync, "/push", JSON.stringify({ records: [{ store: "notes", id: { a: WORD }, updated_at: WORD, body: WORD }, { store: "notes", id: "big", updated_at: 1, body: WORD.repeat(160000) }] }), h);
  await ask(sync, "/" + WORD, { headers: h }); await ask(sync, "/tray/" + WORD, { headers: h });
}
for (let i = 0; i < 12; i++) await ask(sync, "/hello", { headers: { "x-margin-key": KEY.slice(0, 15) + i } });
out("\nthe Claude link, with a page in the database that cannot be read:");
sync.db.prepare("UPDATE records SET body = ? WHERE id = 'n1'").run(`{"id":"n1","html": ${WORD} broken`);
sync.db.prepare("INSERT INTO records (store,id,updated_at,deleted,device,body,seq) VALUES ('notebooks','nb',1,0,'d',?,99)").run(`{"id":"nb","name": ${WORD}`);
const v = "v".repeat(50), u64 = b => Buffer.from(b).toString("base64url"), chal = u64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v))), back = "https://claude.ai/api/mcp/auth_callback";
const fresh = { "cf-connecting-ip": "203.0.113.43", "content-type": "application/x-www-form-urlencoded" }, form = pw => new URLSearchParams({ response_type: "code", client_id: "c", redirect_uri: back, code_challenge: chal, code_challenge_method: "S256", password: pw, add: "1" }).toString();
for (let i = 0; i < 12; i++) await post(link, "/authorize", form(KEY.slice(0, 15) + i), { "content-type": fresh["content-type"] });
const code = new URL((await post(link, "/authorize", form(KEY), fresh)).h.get("location")).searchParams.get("code"), tok = JSON.parse((await post(link, "/token", new URLSearchParams({ grant_type: "authorization_code", code, code_verifier: v, redirect_uri: back }).toString(), fresh)).t).access_token;
const rpc = (name, args) => post(link, "/mcp", JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }), { authorization: "Bearer " + tok, "content-type": "application/json" });
for (const [n, a] of [["list", {}], ["list", { find: "x" }], ["read", { pages: "last" }], ["read", { pages: "S1P1" }], ["add_page", { title: "t", content: "c", notebook: "nb" }], ["add_page", { to_page: "n1", content: "c" }]]) { const r = await rpc(n, a); if (/isError/.test(r.t)) wrongs.push([n, 200, r.t]); }
await post(link, "/mcp", `{"x": ${WORD}`, { authorization: "Bearer " + tok });
await new Promise(r => setTimeout(r, 200));
const said = JSON.stringify(wrongs), log = logs.join("\n"), kinds = new Set(wrongs.map(w => w[1]));
eq("there were enough errors to look at", wrongs.length > 60 && kinds.size >= 5, [wrongs.length, [...kinds]]);
for (const [what, t] of [["no answer with an error", said], ["no line of the log", log]]) for (const [w, x] of [["a word out of a note", WORD], ["the password", KEY], ["the start of the password that was typed", KEY.slice(0, 15)], ["a member's key", me.key], ["an address", IP]]) eq(what + " has " + w + " in it", !t.includes(x), (t.match(new RegExp(".{0,120}" + x + ".{0,40}")) || [])[0]);
eq("nor a room or the hash of a key", !/\bp-[0-9a-f]{32}\b/.test(said + log) && !(said + log).includes(sync.db.prepare("SELECT k FROM people").get().k));
eq("in the database no address stands as it is", !JSON.stringify(sync.db.prepare("SELECT * FROM tries").all()).includes("203.0"));

out("\nwho may read the answers:");
const from = (origin, o = {}) => ask(sync, "/hello", { ...o, headers: { origin, "cf-connecting-ip": "203.0.113.99", ...o.headers } }), allow = r => r.h.get("access-control-allow-origin");
const APP = "https://sadansaquibkhan.github.io", pre = o => ({ method: "OPTIONS", headers: { "access-control-request-method": "PUT", "access-control-request-headers": "x-margin-key", ...o } });
eq("the app's own page", allow(await from(APP)) === APP && (await from(APP, pre())).s === 200 && allow(await from(APP, pre())) === APP && /PUT/.test((await from(APP, pre())).h.get("access-control-allow-methods")));
eq("also when the answer is no, so that the app can say why", allow(await from(APP, { headers: { "x-margin-key": "nonsense" } })) === APP);
eq("a page on this same computer, for the tests", allow(await from("http://127.0.0.1:8123")) === "http://127.0.0.1:8123" && allow(await from("http://localhost:4173")) === "http://localhost:4173");
const others = []; for (const o of ["https://example.com", "https://sadansaquibkhan.github.io.example.com", "http://sadansaquibkhan.github.io", "https://x.sadansaquibkhan.github.io", "null", "http://localhost.example.com", "http://127.0.0.1.example.com:80", APP + ":444"]) { const a = await from(o), b = await from(o, pre()); if (allow(a) || allow(b) || b.s < 400) others.push(o); }
eq("no other page, however alike its name", !others.length, others);
eq("a program that is no web page is asked for the key only", (await ask(sync, "/hello", { headers: { "cf-connecting-ip": "203.0.113.99" } })).s === 200);
sync.env.APP = "https://margin.example, " + APP; eq("another address of the app can be added in the dashboard", allow(await from("https://margin.example")) === "https://margin.example" && allow(await from(APP)) === APP);
await sync.close(); await link.close(); out("\n" + ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
