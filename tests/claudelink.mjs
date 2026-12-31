/* Claude reads and adds notes (MG-07): claude-link/worker.js, run on this machine beside
   the sync server, on one database (tests/_syncserver.mjs stands in for Cloudflare's).
   Guards: nobody gets in without the password; nothing of his is ever changed; the
   pages come in the order the app shows them; handwriting, pictures and words arrive.
   Run: node --no-warnings tests/claudelink.mjs */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import { startSyncServer } from "./_syncserver.mjs";
import { write } from "./_penhand.mjs";
const at = p => new URL("../" + p, import.meta.url), src = readFileSync(at("claude-link/worker.js"), "utf8"), app = readFileSync(at("index.html"), "utf8");
let pass = 0, fail = 0;
const eq = (name, ok, got) => { if (ok) pass++; else fail++; console.log((ok ? "  ok   " : "  FAIL ") + name + (ok || got === undefined ? "" : "   <- " + (typeof got === "string" ? got.slice(0, 400) : JSON.stringify(got)))); };

const dir = mkdtempSync(join(tmpdir(), "mg07-")), dbFile = join(dir, "d1.sqlite"), schemaPath = fileURLToPath(at("sync-server/schema.sql"));
const file = p => fileURLToPath(at(p));
const sync = await startSyncServer({ workerPath: file("sync-server/worker.js"), schemaPath, dbFile });
const link = await startSyncServer({ workerPath: file("claude-link/worker.js"), schemaPath, dbFile });
const KEY = "test-key", REDIR = "https://claude.ai/api/mcp/auth_callback";
const sha64 = async t => Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))).toString("base64url");
const verifier = "abcDEF0123456789".repeat(4);
const form = async (more = {}) => new URLSearchParams({ response_type: "code", client_id: "c1", redirect_uri: REDIR, code_challenge: await sha64(verifier), code_challenge_method: "S256", state: "xyz", password: KEY, add: "1", ...more });
const go = (path, o = {}) => fetch(link.url + path, { redirect: "manual", ...o });
const token = (o) => go("/token", { method: "POST", body: new URLSearchParams(o) });
let slip = "", n = 0;
const rpc = async (method, params, head = {}) => { const r = await go("/mcp", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + slip, ...head }, body: JSON.stringify({ jsonrpc: "2.0", id: ++n, method, params }) }); return { status: r.status, h: r.headers, j: r.status === 202 ? null : await r.json() }; };
const call = async (name, args = {}) => { const r = await rpc("tools/call", { name, arguments: args }); return r.j.result || { content: [{ type: "text", text: "!! " + JSON.stringify(r.j) }], isError: true }; };
const said = r => r.content.filter(c => c.type === "text").map(c => c.text).join("\n"), pics = r => r.content.filter(c => c.type === "image");

console.log("the promise in the code:");
{
  const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/CREATE TABLE[^`"]*/g, "");
  eq("no UPDATE, REPLACE or DELETE of the notes' table", !/UPDATE\s+records|REPLACE\s+INTO\s+records|DELETE\s+FROM\s+records|DROP|ALTER|INTO\s+records[\s\S]{0,400}?ON\s+CONFLICT/i.test(code));
  const ins = code.match(/INSERT[^`"]*?INTO\s+(\w+)/gi) || []; eq("what is written goes into its own three tables and the count of wrong tries, or is a new row", ins.every(x => /claude_(info|map|text)$|^INSERT INTO tries$/.test(x) || /^INSERT INTO records$/i.test(x)), ins);
}

/* ---------------- a library ---------------- */
const now = Date.now(), T = m => now - m * 60000;
const push = async recs => { const r = await fetch(sync.url + "/push", { method: "POST", headers: { "x-margin-key": KEY, "content-type": "application/json" }, body: JSON.stringify({ records: recs.map(([store, id, o, t]) => ({ store, id, updated_at: t || now, deleted: o.deletedAt ? 1 : 0, device: "dev_tab", body: { id, createdAt: t || now, lastEdited: t || now, deletedAt: null, editedOn: "dev_tab", ...o } })) }) }); if (!r.ok) throw new Error(await r.text()); };
const hand = (text, y, o = {}) => write(text, { x: 60, y, xh: 12, seed: y, wobble: .04 }).map((s, i) => ({ id: "s" + y + "_" + i, t: T(1), tool: "pen", colour: "ink", width: 2.2, pts: s.filter((q, k) => k % 6 === 0 || k === s.length - 1).flatMap(q => [Math.round(q.x * 100) / 100, Math.round(q.y * 100) / 100, .5]), ...o }));
const PX = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
await push([
  ["notebooks", "nb_o", { name: "Optics & light", order: 2 }], ["notebooks", "nb_c", { name: "Circuits", order: 1, groupId: "gp_1" }], ["notebooks", "nb_x", { name: "Old one", order: 0, deletedAt: now }], ["groups", "gp_1", { name: "PhD" }],
  ["sections", "sc_1", { notebookId: "nb_o", name: "Sec1", isDefault: true, order: 0 }], ["sections", "sc_2", { notebookId: "nb_o", name: "Lasers", order: 9 }], ["sections", "sc_w", { notebookId: "nb_o", name: "Working", kind: "working", order: 9e14 }], ["sections", "sc_s", { notebookId: "nb_o", name: "Summary", kind: "summary", order: 8e14 }],
  ["notes", "nt_1", { notebookId: "nb_o", sectionId: "sc_1", title: "S1P1", tags: ["exam"], html: '<h1>Photodiode</h1><p>Shot noise is <b>random</b> &amp; white.</p><table class="mdt"><tbody><tr><th>a</th><th>b</th></tr><tr><td>1</td><td>2</td></tr></tbody></table><figure class="imgblock" data-img="img_1" data-cap="Setup"></figure><p>see <a class="ilink" data-to="nt:nt_4" href="#/">modes</a></p>' }, T(50)],
  ["notes", "nt_2", { notebookId: "nb_o", sectionId: "sc_1", title: "S1P2", html: "" }, T(5)], ["notes", "nt_10", { notebookId: "nb_o", sectionId: "sc_1", title: "S1P10", html: "<p>ten</p>" }, T(40)], ["notes", "nt_3", { notebookId: "nb_o", sectionId: "sc_1", title: "S1P3", html: "<p><br></p>" }, T(1)],
  ["notes", "nt_4", { notebookId: "nb_o", sectionId: "sc_2", title: "S2P1", html: "<p>Laser modes and noise</p>" }, T(30)], ["notes", "nt_d", { notebookId: "nb_o", sectionId: "sc_1", title: "S1P4", html: "<p>deleted noise</p>", deletedAt: now }, T(2)],
  ["notes", "pr_1", { notebookId: "nb_o", sectionId: "sc_w", worksFor: "nt_2", workOrder: 0, title: "S1P2w1", html: "<p>rough noise</p>" }, T(60)], ["notes", "sm_1", { notebookId: "nb_o", sectionId: "sc_s", covers: [{ noteId: "nt_2" }], title: "Summary", html: "<p>first half</p>" }, T(61)], ["notes", "sm_2", { notebookId: "nb_o", sectionId: "sc_s", covers: [{ noteId: "nt_4" }], title: "Summary", html: "<p>second</p>" }, T(62)],
  ["notes", "nt_c1", { notebookId: "nb_c", sectionId: null, title: "S1P1", html: "<p>R&amp;D of an amplifier, 100% of it</p>" }, T(90)], ["notes", "nt_x", { notebookId: "nb_x", title: "S1P1", html: "<p>noise in a deleted notebook</p>" }, T(3)],
  ["assets", "ink_1", { noteId: "nt_1", kind: "page", h: 0, strokes: hand("noise", 700, { colour: "red" }).concat([{ id: "m", tool: "marker", colour: "amber", width: 6.5, pts: [55, 695, .5, 160, 695, .5] }]) }, T(50)],
  ["assets", "ink_2", { noteId: "nt_2", kind: "page", h: 0, strokes: [].concat(...Array.from({ length: 60 }, (_, i) => hand("gain of the stage " + (i % 10), 100 + i * 40))) }, T(5)],
  ["assets", "img_1", { noteId: "nt_1", kind: "image", w: 1, h: 1, pct: 70 }, T(50)], ["assets", "aud_1", { noteId: "nt_1", kind: "audio", dur: 1900 }, T(50)],
]);
await push([0, 1].map(i => ["imgdata", "img_1:" + i, { ownerId: "img_1", assetId: "img_1", slot: "blob", i, n: 2, present: true, rev: "1@d", data: i ? PX.slice(60) : PX.slice(0, 60) }, T(50)]));
const everything = () => JSON.stringify(sync.db.prepare("SELECT * FROM records ORDER BY store, id").all());
const before = everything();

console.log("the door:");
{
  const a = await go("/mcp", { method: "POST", body: "{}" }), m = /resource_metadata="([^"]+)"/.exec(a.headers.get("www-authenticate") || "");
  eq("without a sign-in: 401, and where to sign in", a.status === 401 && !!m);
  const pr = await (await fetch(m[1])).json(), as = await (await fetch(pr.authorization_servers[0] + "/.well-known/oauth-authorization-server")).json();
  eq("the two papers Claude reads first fit together", pr.resource === link.url + "/mcp" && as.issuer === link.url && as.code_challenge_methods_supported[0] === "S256" && as.client_id_metadata_document_supported === true && as.token_endpoint_auth_methods_supported.includes("none"), as);
  const reg = u => go("/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: "Claude", redirect_uris: [u] }) });
  eq("Claude can register, a stranger's address cannot", (await reg(REDIR)).status === 201 && (await reg("https://evil.example/cb")).status === 400 && (await reg("https://claude.ai.evil.example/api/mcp/auth_callback")).status === 400);
  const page = await (await go("/authorize?" + await form())).text();
  eq("the sign-in page says what is asked for, and never shows the password", /read all your notes/.test(page) && /never change or delete/.test(page) && !page.includes(KEY));
  eq("no sign-in page for a foreign address", (await go("/authorize?" + await form({ redirect_uri: "https://evil.example/cb" }))).status === 400);
  const bad = await go("/authorize", { method: "POST", body: await form({ password: "guess" }) }); eq("a wrong password gives nothing", bad.status === 401 && !bad.headers.get("location"));
  const good = await go("/authorize", { method: "POST", body: await form() }), back = new URL(good.headers.get("location"));
  eq("the right one leads back to Claude, with its own words", good.status === 302 && back.origin + back.pathname === REDIR && back.searchParams.get("state") === "xyz" && back.searchParams.get("iss") === link.url);
  const code = back.searchParams.get("code"), o = { grant_type: "authorization_code", code, redirect_uri: REDIR, client_id: "c1" };
  eq("a code without its other half is worthless", (await token({ ...o, code_verifier: "x".repeat(50) })).status === 400);
  const t = await (await token({ ...o, code_verifier: verifier })).json(); slip = t.access_token; eq("the code is exchanged for a pass", !!slip && !!t.refresh_token && t.token_type === "Bearer", t);
  eq("a code works once", (await token({ ...o, code_verifier: verifier })).status === 400);
  const r2 = await (await token({ grant_type: "refresh_token", refresh_token: t.refresh_token })).json(); eq("the pass is renewed without a password", !!r2.access_token && r2.access_token !== undefined);
  eq("a refresh pass is not a pass", (await go("/mcp", { method: "POST", headers: { authorization: "Bearer " + t.refresh_token }, body: "{}" })).status === 401);
  const x = slip.split("."), forged = Buffer.from(JSON.stringify({ t: "access", e: now + 9e9, m: "ra" })).toString("base64url") + "." + x[1];
  eq("a forged pass is refused", (await go("/mcp", { method: "POST", headers: { authorization: "Bearer " + forged }, body: "{}" })).status === 401);
  const from = ip => ({ "cf-connecting-ip": ip }), guess = async (ip, o) => { const r = await go("/authorize", { method: "POST", headers: from(ip), body: await form(o) }); return [r.status, await r.text()]; };
  for (let i = 0; i < 10; i++) await guess("203.0.113.5", { password: "guess" + i });
  const eleven = await guess("203.0.113.5", { password: "guess11" }), shut = await guess("203.0.113.5"); eq("ten wrong tries are forgiven, after the eleventh even the right one must wait", eleven[0] === 401 && /Wait a minute/.test(eleven[1]) && shut[0] === 401 && /Wait a minute/.test(shut[1]), shut[0]);
  eq("nobody else has to wait for that: the right one from another address goes in", (await guess("203.0.113.77"))[0] === 302);
  link.db.prepare("UPDATE tries SET until = 1").run(); const again = await guess("203.0.113.5", { password: "guess12" }); eq("the next pause is twice as long", /Wait 2 minutes/.test(again[1]), again[1].slice(-300));
  link.db.prepare("UPDATE tries SET until = 1").run(); eq("when it is over, the right one goes in, and all is forgotten", (await guess("203.0.113.5"))[0] === 302 && link.db.prepare("SELECT COUNT(*) AS n FROM tries").get().n === 0);
  const crowd = await Promise.all(Array.from({ length: 60 }, (_, i) => guess("198.51.100.8", { password: "all at once " + i }))); eq("sixty at the same moment: only the first ten or eleven are looked at", crowd.filter(r => /not the password/.test(r[1])).length <= 10 && crowd.every(r => r[0] === 401), crowd.filter(r => /not the password/.test(r[1])).length);
  eq("the sync server knows of it: one count for both doors", (await fetch(sync.url + "/hello", { headers: { "x-margin-key": "wrong too", ...from("198.51.100.8") } })).status === 429 && (await fetch(sync.url + "/hello", { headers: { "x-margin-key": "wrong too", ...from("198.51.100.9") } })).status === 401);
  eq("no address is written down", !JSON.stringify(link.db.prepare("SELECT * FROM tries").all()).includes("198.51"));
  link.db.prepare("DELETE FROM tries").run();
}

console.log("both ways of asking:");
{
  const i = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } }); eq("with a greeting", i.j.result.protocolVersion === "2025-06-18" && /own note app/.test(i.j.result.instructions));
  eq("a version it does not know: it offers its newest of that kind", (await rpc("initialize", { protocolVersion: "2031-01-01" })).j.result.protocolVersion === "2025-11-25");
  const M = { "mcp-protocol-version": "2026-07-28", "mcp-method": "server/discover" }, meta = { "io.modelcontextprotocol/protocolVersion": "2026-07-28" }, d = await rpc("server/discover", { _meta: meta }, M);
  eq("without one", d.j.result.supportedVersions.includes("2026-07-28") && d.j.result.resultType === "complete" && d.j.result.ttlMs > 0, d.j);
  eq("a heading that does not fit the letter is refused", (await rpc("tools/list", { _meta: meta }, M)).status === 400);
  const u = await rpc("tools/list", { _meta: { "io.modelcontextprotocol/protocolVersion": "2030-01-01" } }, { "mcp-protocol-version": "2030-01-01" }); eq("an unknown version is told which ones there are", u.status === 400 && u.j.error.code === -32022 && u.j.error.data.supported.length === 4);
  const note = await go("/mcp", { method: "POST", headers: { authorization: "Bearer " + slip }, body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) }); eq("a message that wants no answer gets none", note.status === 202);
  const l = (await rpc("tools/list", {})).j.result.tools, words = l.reduce((n, t) => n + JSON.stringify([t.name, t.description, t.inputSchema]).length, i.j.result.instructions.length); eq("what Claude reads of it in every chat is short: tools and instructions (5,500 letters in 1.0)", words < 3450, words);
  eq("every tool says that it only reads, or that it destroys nothing", l.length === 4 && l.every(t => t.annotations.destructiveHint === false && typeof t.annotations.readOnlyHint === "boolean" && t.title && t.description.length < 1000), l.map(t => t.name));
}

console.log("what Claude finds:");
{
  const a = said(await call("list")); eq("the notebooks in the app's order, the deleted one not", a.indexOf("Circuits") > 0 && a.indexOf("Circuits") < a.indexOf("Optics & light") && !a.includes("Old one") && /in PhD/.test(a) && /Optics & light: 5, /.test(a) && /Lasers 1\b/.test(a), a);
  const p = said(await call("list", { notebook: "optics" })), order = [...p.matchAll(/^(\d+) (empty|[^\s,]+)/gm)].map(m => m[2]).join(" ");
  eq("the pages in reading order, an empty one only by its number", order === "S1P1 S1P2 empty S1P10 S2P1", p);
  eq("short notes with the pages they stand for, working pages with their page", /sm_1 \(short note for pages 2 to 4\)/.test(p) && /\(short note for page 5\)/.test(p) && /pr_1 \(working page of 2\)/.test(p), p);
  const r = said(await call("list", { recent: 3 })); eq("newest first, an empty page is not \"my last page\"", /^1\. S1P2, Optics & light, /m.test(r) && !/S1P3/.test(r) && !/nt_x|nt_d/.test(r), r);
  const f = said(await call("list", { find: "noise" })); eq("words: found where they are, not in deleted pages", /S1P1, Optics/.test(f) && /S2P1, Optics/.test(f) && /pr_1/.test(f) && !/deleted/.test(f), f);
  eq("signs that mean something to a database or a page are only signs", /S1P1, Circuits/.test(said(await call("list", { find: "R&D 100%" }))) && /^Nothing with/.test(said(await call("list", { find: "%%%_" }))) && /^Nothing with/.test(said(await call("list", { find: "imgblock" }))));
  const pg = await call("read", { pages: "s1p1", notebook: "Optics" }), w = said(pg);
  eq("a page's words, with its table, its link and its picture in place", /# Photodiode/.test(w) && /\*\*random\*\* & white/.test(w) && /\| 1 \| 2 \|/.test(w) && /\[picture 1: Setup\]/.test(w) && /\[\[modes → nt_4\]\]/.test(w) && /tags: exam/.test(w) && /a recording \(32 min\)/.test(w), w);
  eq("its handwriting and its picture as pictures", pics(pg).length === 2 && pics(pg)[1].data === PX.split(",")[1], pics(pg).map(x => x.data.length));
  const png = Buffer.from(pics(pg)[0].data, "base64"), W = png.readUInt32BE(16), H = png.readUInt32BE(20), bits = png[24]; let p0 = 33, pal = null, z = [];
  while (p0 < png.length){ const len = png.readUInt32BE(p0), ty = png.toString("latin1", p0 + 4, p0 + 8), d = png.subarray(p0 + 8, p0 + 8 + len); if (ty === "PLTE") pal = d; if (ty === "IDAT") z.push(d); p0 += 12 + len; }
  const raw = inflateSync(Buffer.concat(z)), row = 1 + Math.ceil(W * bits / 8), cnt = {}; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){ const v = bits === 4 ? (raw[y * row + 1 + (x >> 1)] >> ((1 - (x & 1)) * 4)) & 15 : (raw[y * row + 1 + (x >> 2)] >> ((3 - (x & 3)) * 2)) & 3; const c = pal.subarray(v * 3, v * 3 + 3).toString("hex"); cnt[c] = (cnt[c] || 0) + 1; }
  eq("red ink is red, the highlighter pale yellow, the paper white", bits === 4 && cnt.b32218 > 120 && cnt.ffe9a8 > 1000 && cnt.ffffff > W * H * .7, cnt);
  const last = await call("read", { pages: "last" }); eq("\"my last page\"", /S1P2/.test(said(last)) && pics(last).length >= 1, said(last));
  const parts = [], seen = []; let part = 1; for (let i = 0; i < 9 && part; i++){ const r = await call("read", { pages: "nt_2", part, closer: true }); parts.push(pics(r).length); seen.push(...pics(r).map(x => x.data)); const m = /part=(\d+)/.exec(said(r)); part = m ? +m[1] : 0; eq("  an answer stays under what Claude takes", JSON.stringify(r).length < 150000, JSON.stringify(r).length); }
  eq("a long page comes in several pictures, none twice", seen.length >= 2 && new Set(seen).size === seen.length, parts);
  const one = await call("read", { pages: "S1P1" }); eq("a name that two notebooks have: it asks which", one.isError === true && /Optics/.test(said(one)) && /Circuits/.test(said(one)));
  eq("page 5 of a notebook", /S2P1/.test(said(await call("read", { pages: "5", notebook: "nb_o" }))));
  eq("a page in Recently deleted is not read", (await call("read", { pages: "nt_d" })).isError === true);
  const sec = await call("read", { notebook: "Optics", pages: "section 2" }); eq("a section by its number", /Laser modes/.test(said(sec)) && !/Photodiode/.test(said(sec)), said(sec));
  const run = []; let a2 = { notebook: "nb_o", pages: "1-99", closer: true }; for (let i = 0; i < 12 && a2; i++){ const r = await call("read", a2), t = said(r); run.push(t); const m = /Not finished\. Go on with read (.*)$/m.exec(t); a2 = m ? Object.fromEntries([...m[1].matchAll(/(\w+)=(?:"([^"]*)"|(\S+))/g)].map(q => [q[1], q[2] != null ? q[2] : q[3] === "true" ? true : +q[3]])) : null; }
  const all = run.join("\n"); eq("a run of pages, answer after answer, to its end", run.length > 1 && /# 1 S1P1, /.test(all) && /# 2 S1P2, /.test(all) && /# 4 S1P10, /.test(all) && /# 5 S2P1, /.test(all) && !/# 3 /.test(all) && !a2, run.map(t => t.slice(0, 60)));
  const few = said(await call("read", { notebook: "Optics", pages: "S2P1, S1P10" })); eq("some pages by name, in the order asked for", few.indexOf("Laser modes") > 0 && few.indexOf("Laser modes") < few.indexOf("ten"), few);
  /* what a picture costs: one token for 28 x 28 dots */
  const cost = r => pics(r).filter(x => x.mimeType === "image/png").reduce((a, x) => { const b = Buffer.from(x.data, "base64"); return a + Math.ceil(b.readUInt32BE(16) / 28) * Math.ceil(b.readUInt32BE(20) / 28); }, 0), full = { pages: "nt_2" };
  let cheap = 0, dear = 0; for (let q = 1; q; ){ const r = await call("read", { ...full, part: q }); cheap += cost(r); q = +(/part=(\d+)/.exec(said(r)) || [])[1] || 0; } for (let q = 1; q; ){ const r = await call("read", { ...full, part: q, closer: true }); dear += cost(r); q = +(/part=(\d+)/.exec(said(r)) || [])[1] || 0; }
  eq("sixty lines of handwriting for less than 2,000 tokens; closer when asked", cheap > 300 && cheap < 2000 && dear > cheap * 2, [cheap, dear]);
  eq("the names of version 1.0 still answer", /Optics & light/.test(said(await call("list_notebooks"))) && /S1P10/.test(said(await call("list_pages", { notebook: "optics" }))) && /^1\. S1P2/m.test(said(await call("recent_pages", { count: 2 }))) && /S2P1/.test(said(await call("find", { words: "laser" }))) && /# Photodiode/.test(said(await call("read_page", { page: "S1P1", notebook: "Optics" }))) && /Laser modes/.test(said(await call("read_section", { notebook: "Optics", section: "2" }))));

  console.log("handwriting that lies there packed (b252):");
  { const { packInk } = createRequire(import.meta.url)("../sync-client.js"), row = id => link.db.prepare("SELECT body FROM records WHERE store = 'assets' AND id = ?").get(id).body, put = (id, b) => link.db.prepare("UPDATE records SET body = ? WHERE store = 'assets' AND id = ?").run(b, id);
    const look = async (o) => { const l = []; for (let q = 1; q; ){ const r = await call("read", { pages: "nt_2", part: q, ...o }); l.push(...pics(r).map(x => x.data)); q = +(/part=(\d+)/.exec(said(r)) || [])[1] || 0; } return l; };
    const seq0 = link.db.prepare("SELECT seq FROM records WHERE id = 'ink_2'").get().seq, was = row("ink_2"), a1 = await look({}), a3 = await look({ closer: true }), list0 = said(await call("list", { notebook: "Optics" })), thin = JSON.stringify(packInk(JSON.parse(was))); put("ink_2", thin);
    const b1 = await look({}), b3 = await look({ closer: true }); eq("sixty lines, a third as long on the server: the very same pictures", thin.length < was.length * .4 && a1.length >= 1 && JSON.stringify(a1) === JSON.stringify(b1) && a3.length > 1 && JSON.stringify(a3) === JSON.stringify(b3), [was.length, thin.length, a1.length, b1.length, a3.length, b3.length]);
    eq("the list says of it what it said", said(await call("list", { notebook: "Optics" })) === list0);
    /* the page in two rows, one of them packed (a page too big for one row, half of it from before) */
    const w = JSON.parse(was), half = w.strokes.length >> 1; put("ink_2", JSON.stringify({ ...w, strokes: w.strokes.slice(0, half) })); const other = { ...w, id: "ink_2b", strokes: w.strokes.slice(half) };
    await push([["assets", "ink_2b", packInk(other), T(5) + 1]]); const c1 = await look({}); eq("half of it packed, half not: still the same", JSON.stringify(c1) === JSON.stringify(a1), [c1.length, a1.length]);
    link.db.prepare("DELETE FROM records WHERE id = 'ink_2b'").run(); link.db.prepare("DELETE FROM claude_map WHERE id = 'ink_2b'").run();
    put("ink_2", JSON.stringify({ ...JSON.parse(thin), pk: { ...JSON.parse(thin).pk, v: 2 } })); const no = await call("read", { pages: "nt_2" }); eq("packed in a way of later: it says so", /newer Margin/.test(said(no)), said(no).slice(0, 300)); link.db.prepare("UPDATE records SET body = ?, seq = ? WHERE id = 'ink_2'").run(was, seq0); }

  console.log("handwriting that was read and kept:");
  eq("it is kept", said(await call("keep_text", { page: "S1P1", notebook: "Optics", text: "noise [?]\nshot noise of the diode" })) === "Kept."); const k1 = await call("read", { pages: "S1P1", notebook: "Optics" });
  eq("the next time it comes as words, without the picture", /Handwriting, as read on/.test(said(k1)) && /shot noise of the diode/.test(said(k1)) && pics(k1).length === 1, said(k1)); eq("closer shows the picture", pics(await call("read", { pages: "S1P1", notebook: "Optics", closer: true })).length === 2);
  eq("it can be searched for", /S1P1, Optics & light, [^:]*\(handwriting\): .*the diode/.test(said(await call("list", { find: "the diode" }))), said(await call("list", { find: "the diode" })));
  eq("not for a page without handwriting", (await call("keep_text", { page: "S2P1", notebook: "Optics", text: "x" })).isError === true);
}

console.log("the same order as in the app:");
{
  const cut = name => { const m = app.match(new RegExp("\\n  function " + name + "\\([\\s\\S]*?\\n  \\}")); return m ? m[0] : ""; };
  const App = new Function(["splitSeries", "sortPages", "notesBySection", "isDrawer", "drawerSectionIds", "isDrawerPage", "ordinaryPages", "isSummaryPage", "coverSpans", "sectionNumber", "sectionDisplayName"].map(cut).join("\n").replace("if (!def", "if (!def") + "\nvar DRAWER_KINDS = { working: 1, summary: 1 };\nreturn { sortPages, notesBySection, ordinaryPages, coverSpans, sectionDisplayName, isDrawer };")();
  const own = new Function(src.slice(src.indexOf("function splitSeries"), src.indexOf("/* ==================== small helpers")) + "\nreturn { layOut, sectionName, byOrder };")();
  let seed = 7; const rnd = k => (seed = (seed * 1103515245 + 12345) % 2147483648) % k; let same = 0, spans = 0, names = 0;
  for (let w = 0; w < 200; w++){
    const secs = Array.from({ length: 1 + rnd(4) }, (_, i) => ({ id: "s" + i, name: ["Sec1", "sec0", "sec" + rnd(5), "Lasers", "Sec " + rnd(9)][rnd(5)], order: rnd(5), createdAt: rnd(50), isDefault: i === 0 })).concat([{ id: "sw", kind: "working", name: "Working", order: 9e14 }, { id: "ss", kind: "summary", name: "Summary", order: 8e14 }]);
    const ord = secs.slice().sort((a, b) => a.order - b.order || (a.createdAt || 0) - (b.createdAt || 0));
    const notes = Array.from({ length: 25 }, (_, i) => ({ id: "n" + i, title: ["S1P" + rnd(15), "S2P" + rnd(30), "", "Notes", "p" + rnd(9), "S1P3_topic"][rnd(6)], sectionId: ["s0", "s1", "s9", null][rnd(4)], createdAt: rnd(1000) * 100 + i, conflictOf: rnd(9) ? null : "n" + rnd(25), html: "" }));
    for (let i = 0; i < 4; i++) notes.push({ id: "sm" + i, title: "Summary", covers: [{ noteId: "n" + rnd(25) }].concat(rnd(2) ? [{ noteId: "n" + rnd(25) }] : []), createdAt: rnd(1000), sectionId: "ss" });
    const flat = []; App.notesBySection(App.ordinaryPages(notes, ord).filter(x => !x.covers), ord).forEach(g => { if (!App.isDrawer(g.section)) flat.push(...g.notes); });
    const L = own.layOut(notes.map(x => ({ id: x.id, title: x.title, sec: x.sectionId, made: x.createdAt, twin: x.conflictOf, covers: x.covers || null })), secs.map(s => ({ id: s.id, name: s.name, kind: s.kind, ord: s.order, made: s.createdAt, def: s.isDefault ? 1 : 0 })));
    if (flat.map(x => x.id).join() === L.main.map(x => x.id).join()) same++;
    const run = L.short.map(x => notes.find(y => y.id === x.id)), sp = App.coverSpans(run, flat.map(x => x.id)); if (sp.every((s, i) => s ? L.short[i].from === s.from && L.short[i].to === s.to : L.short[i].from == null)) spans++;
    if (ord.filter(s => !s.kind).every((s, i) => App.sectionDisplayName(s, i) === own.sectionName({ name: s.name, def: s.isDefault }, i))) names++;
  }
  eq("200 made-up notebooks: every page in the same place", same === 200, same); eq("... every short note for the same pages", spans === 200, spans); eq("... every section with the same name", names === 200, names);
}

console.log("after all that:");
eq("not one letter of the notes has changed", everything() === before);

console.log("a new page from Claude:");
{
  const all = () => sync.db.prepare("SELECT * FROM records ORDER BY store, id").all(), was = new Map(all().map(r => [r.store + "/" + r.id, JSON.stringify(r)]));
  const fresh = () => all().filter(r => !was.has(r.store + "/" + r.id)).map(r => ({ ...r, body: JSON.parse(r.body) })), kept = () => { const now = new Map(all().map(r => [r.store + "/" + r.id, JSON.stringify(r)])); return [...was].every(([k, v]) => now.get(k) === v); };
  const settle = () => { for (const r of all()) was.set(r.store + "/" + r.id, JSON.stringify(r)); };
  const tools = async () => (await rpc("tools/list", {})).j.result.tools.map(t => t.name);
  eq("it is offered when the sign-in allowed it", (await tools()).includes("add_page"));
  const SVG = '<svg viewBox="0 0 300 120"><title>Loop &mdash; gain</title><rect x="10" y="10" width="80" height="40" fill="none" stroke="black"/><text x="20" y="35">TIA &amp; R&nbsp;f</text><script>alert(1)</script></svg>';
  const md = "The **noise** is $i_n = \\sqrt{2qI}$, see [the sheet](https://example.com) and [bad](javascript:alert(1)).\n\n| Part | Value |\n|---|---:|\n| R1 | 4.7k |\n\n- [ ] solder\n- [x] measure\n\n```svg The loop\n" + SVG + "\n```\n\n<img src=x onerror=alert(1)>\n\n![A dot](" + PX + ")\n\n```python\nfor i in x:\n    go(i)\n```";
  const t0 = Date.now(), r = await call("add_page", { notebook: "optics", title: "Noise of the first stage", content: md }), w = said(r), f = fresh(), one = k => f.filter(x => x.store === k);
  eq("it says in few words where the page is", !r.isError && /Optics & light › From Claude/.test(w) && /\[nt_/.test(w) && /2 figures/.test(w) && w.length < 200, w);
  eq("a page, a section \"From Claude\" for it, two pictures and their pieces: nothing else", one("notes").length === 1 && one("sections").length === 1 && one("assets").length === 2 && one("imgdata").length === 2 && f.length === 6, f.map(x => x.store + " " + x.id));
  eq("not one letter of what was there has changed", kept());
  const pg = one("notes")[0], h = pg.body.html, sc = one("sections")[0].body;
  eq("the page says that it is from Claude, and the day", /^<p class="fromclaude">From Claude · \d+ [A-Z][a-z]{2} \d{4}<\/p><h1>Noise of the first stage<\/h1>/.test(h) && pg.body.tags.join() === "from-claude", h.slice(0, 120));
  eq("table, formula, ticks and code are the app's own", /<table class="mdt">/.test(h) && /data-tex="i_n = \\sqrt\{2qI\}"/.test(h) && /<li class="todo done">/.test(h) && /<pre>for i in x:\n {4}go\(i\)<\/pre>/.test(h), h);
  eq("nothing in it can run", !/<img|<script|href="javascript|<[^>]+\son[a-z]+=/i.test(h) && /&lt;img src=x/.test(h), h);
  const figs = [...h.matchAll(/data-img="([^"]+)"/g)].map(m => m[1]), bytes = id => one("imgdata").filter(x => x.body.assetId === id).sort((a, b) => a.body.i - b.body.i).map(x => x.body.data).join("");
  const svg = Buffer.from(bytes(figs[0]).split(",")[1], "base64").toString(); eq("each figure is on the page, with its picture; the drawing is whole and has no script", figs.length === 2 && one("assets").every(a => figs.includes(a.id) && a.body.noteId === pg.id && a.body.kind === "image" && a.body.w > 0) && /^<svg/.test(svg) && /Loop &#8212; gain/.test(svg) && !/script/.test(svg) && bytes(figs[1]) === PX, svg.slice(0, 200));
  /* the shape of the app's own records: the same names in them, nothing missing */
  const fields = (fn, extra) => { const m = app.match(new RegExp("function " + fn + "\\([\\s\\S]*?\\n  \\}"))[0].replace(/\/\*[\s\S]*?\*\//g, ""); return [...m.slice(m.indexOf("putOne(")).matchAll(/[\{,]\s*(\w+)\s*:/g)].map(x => x[1]).filter(x => x !== "blob").sort().join(); };
  const got = o => Object.keys(o).sort().join(); eq("a page, a section and a picture look like the app's own records", got(pg.body) === fields("createNote") && got(sc) === fields("createSection") && got(one("assets")[0].body) === fields("createImage"), [got(pg.body), fields("createNote"), got(sc), fields("createSection"), got(one("assets")[0].body), fields("createImage")]);
  const im = new Function("IMG_SLOTS", "IMGDATA_CHUNK", app.match(/function imageChunkId\([\s\S]*?\n  \}/)[0] + app.match(/function imageRevision\([\s\S]*?\n  \}/)[0] + app.match(/function imageSlotChunks\([\s\S]*?\n  \}/)[0] + "\nreturn imageSlotChunks;")({ blob: 1, orig: 1 }, 40000);
  const same = figs.every(id => { const want = im(id, "blob", bytes(id), pg.updated_at, "claude"), have = one("imgdata").filter(x => x.body.assetId === id).sort((a, b) => a.body.i - b.body.i); const flat = o => JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]])); return want.length === have.length && want.every((x, i) => x.id === have[i].id && flat(x.body) === flat(have[i].body)); });
  eq("the pieces of a picture are the ones the app would make", same);
  eq("stamped now, by \"claude\", so that every device fetches it", f.every(x => x.device === "claude" && x.updated_at >= t0 && x.updated_at <= Date.now() && !x.deleted));
  const pulled = (await (await fetch(sync.url + "/pull?device=tab&since=" + (t0 - 1), { headers: { "x-margin-key": KEY } })).json()).records; eq("... and a device that asks for what is new gets all of it", f.every(x => pulled.some(y => y.id === x.id && y.store === x.store)), pulled.map(x => x.id));
  const back = await call("read", { pages: pg.id }); eq("read back: the same words", /\| R1 \| 4\.7k \|/.test(said(back)) && /\$i_n = \\sqrt\{2qI\}\$/.test(said(back)) && /- \[x\] measure/.test(said(back)) && /The loop/.test(said(back)), said(back).slice(0, 700));
  settle();
  const again = await call("add_page", { notebook: "optics", title: "Noise of the first stage", content: md }); eq("sent twice, it is there once", !again.isError && /already there/.test(said(again)) && fresh().length === 0, said(again));
  const two = await call("add_page", { notebook: "nb_o", title: "Second", content: "# Second\n\nwords" }), f2 = fresh(); eq("the next one goes into the same section, and has one heading, not two", !two.isError && f2.length === 1 && f2[0].body.sectionId === sc.id && (f2[0].body.html.match(/<h1>/g) || []).length === 1, f2.map(x => x.body)); settle();
  const lasers = await call("add_page", { notebook: "Optics", section: "2", title: "Into Lasers", content: "x" }); eq("a section by its number", !lasers.isError && fresh()[0].body.sectionId === "sc_2", said(lasers)); settle();
  const no = async (name, args, re) => { const r = await call("add_page", args); eq(name, r.isError === true && re.test(said(r)) && fresh().length === 0, said(r)); };
  await no("a notebook that is not there: it says which there are", { notebook: "Chemistry", title: "t", content: "x" }, /no notebook called "Chemistry"[\s\S]*Circuits/);
  await no("a section that is not there: the same", { notebook: "Optics", section: "Mirrors", title: "t", content: "x" }, /no section called "Mirrors"[\s\S]*Lasers/);
  await no("a drawing with a fault: it says which, and adds nothing", { notebook: "Optics", title: "t", content: "a\n\n```svg Bad\n<svg viewBox=\"0 0 9 9\"><g><rect/></svg>\n```" }, /drawing "Bad"[\s\S]*Nothing was added/);
  await no("a picture that is not one: the same", { notebook: "Optics", title: "t", content: "![Broken](data:image/png;base64,AAAA)" }, /picture "Broken" cannot be read/);
  const pk = await call("add_page", { notebook: "Optics", title: "Packed", content: "![Packed](data:image/svg+xml;base64," + Buffer.from('<svg viewBox="0 0 9 9"><g/><script>x()</script></svg>').toString("base64") + ")" }), pf = fresh(); eq("a drawing packed as data is cleaned like any other", !pk.isError && pf.some(x => x.store === "imgdata" && !Buffer.from(x.body.data.split(",")[1], "base64").toString().includes("script")), said(pk)); settle();
  await no("nothing to add", { notebook: "Optics", title: "t", content: "  " }, /content is empty/); await no("no title", { notebook: "Optics", title: " ", content: "x" }, /needs a title/);
  const nb = await call("add_page", { notebook: "Chemistry", make_new: true, title: "First", content: "x" }), f3 = fresh(); eq("a new notebook, when he asked for one", !nb.isError && f3.map(x => x.store).sort().join() === "notebooks,notes,sections" && f3.find(x => x.store === "sections").body.isDefault === true && /Chemistry/.test(said(await call("list"))), said(nb)); settle();
  const nb1 = await call("add_page", { notebook: "Chemistry", make_new: true, title: "First", content: "x" }); eq("... the same again, because the answer was lost: nothing a second time", !nb1.isError && !fresh().length && /already there/.test(said(nb1)), said(nb1));
  const nb2 = await call("add_page", { notebook: "chemistry", make_new: true, section: "Acids", title: "Next", content: "x" }), f4 = fresh(); eq("asked for again, it is the same one; a new section in it", !nb2.isError && f4.map(x => x.store).sort().join() === "notes,sections" && f4[0].body.notebookId === f3.find(x => x.store === "notebooks").id, said(nb2)); settle();
  /* the notebook in which the app collects what he wants changed (b227): the same names of records as in the app */
  const mc = await call("add_page", { notebook: "Margin changes", section: "Done", make_new: true, title: "Builder chat", content: "https://claude.ai/chat/abc" }), f5 = fresh(), mcs = f5.filter(x => x.store === "sections");
  eq("the notebook \"Margin changes\" gets the names of records the app gives it, with \"Open\" and \"Done\"", !mc.isError && f5.find(x => x.store === "notebooks").id === "nb_marginchanges" && mcs.map(x => x.id).sort().join() === "sc_marginchangesdone,sc_marginchangesopen" && f5.find(x => x.store === "notes").body.sectionId === "sc_marginchangesdone", [said(mc), f5.map(x => x.store + " " + x.id)]);
  eq("... the same as in the app", (() => { const app = readFileSync(new URL("../index.html", import.meta.url), "utf8"); return ["nb_marginchanges", "sc_marginchangesopen", "sc_marginchangesdone"].every(k => app.includes(`"${k}"`)); })()); settle();
  const mp = await call("add_page", { notebook: "Margin changes", section: "Open", title: "Change 1", content: "The bar is too low.\n\n![The screen](" + PX + ")" }); settle(); const mr = said(await call("read", { notebook: "Margin changes", section: "Open" }));
  eq("a whole section is read in one call, the picture of the screen large and not as a preview", !mp.isError && /The bar is too low/.test(mr) && !/preview/.test(mr) && /Picture 1/.test(mr), mr.slice(0, 500));
  /* a device whose clock runs an hour ahead has written last: a page stamped "now" would be missed */
  await push([["notes", "nt_ahead", { notebookId: "nb_o", title: "Ahead", html: "<p>x</p>" }, Date.now() + 3600000]]); settle();
  await call("add_page", { notebook: "Optics", title: "Late", content: "x" }); const late = fresh(); eq("one clock runs ahead: the page is still newer than what that device looks back to", late.length === 1 && late[0].updated_at > Date.now() + 3600000 - 120000, late.map(x => x.updated_at - Date.now())); settle();
  const big = "![Big](data:image/png;base64," + Buffer.concat([Buffer.from(PX.split(",")[1], "base64").subarray(0, 33), Buffer.alloc(900000, 7)]).toString("base64") + ")", bg = await call("add_page", { notebook: "Optics", title: "Big", content: big }), pcs = fresh().filter(x => x.store === "imgdata"); eq("a big picture goes in pieces the server takes", !bg.isError && pcs.length === 31 && pcs.every(x => x.body.data.length <= 40000 && x.body.n === 31), pcs.length + said(bg)); settle();
  eq("a long name can be searched for", !(await call("read", { pages: "a name that is much longer than fifty letters because titles sometimes are" })).content[0].text.includes("LIKE") && /^Nothing with/.test(said(await call("list", { find: "averyveryveryveryveryveryveryveryveryveryveryverylongword" }))));
  /* at the foot of a page he has (1.2) */
  const ft = await call("add_page", { notebook: "Optics", to_page: "S1P1", content: "The way of the light:\n\n```tikz The way\n\\draw[->] (0,0) -- (3,1);\n```" }), ff = fresh(), ad = ff.find(x => x.store === "assets" && x.body.kind === "addition");
  eq("something for the foot of a page he has: a record beside the page, its picture, and nothing else", !ft.isError && !!ad && ad.id.startsWith("add_") && ad.body.noteId === "nt_1" && ff.map(x => x.store).sort().join() === "assets,assets,imgdata" && ff.every(x => x.store !== "assets" || x.body.noteId === "nt_1") && /foot of S1P1, Optics & light/.test(said(ft)), [said(ft), ff.map(x => x.store + " " + x.id)]);
  eq("its markup says from whom, and by which name the app knows it again", ad && ad.body.html.startsWith(`<p class="fromclaude" data-add="${ad.id}">From Claude · `) && /<figure class="imgblock"/.test(ad.body.html) && !/<h1>/.test(ad.body.html), ad && ad.body.html.slice(0, 300)); eq("the page itself is not touched", kept());
  const rd = said(await call("read", { pages: "S1P1", notebook: "Optics" })); eq("asked for the page, Claude sees it there already", /Shot noise/.test(rd) && rd.indexOf("The way of the light") > rd.indexOf("Shot noise") && /drawn from this TikZ/.test(rd), rd.slice(-700));
  const ft2 = await call("add_page", { notebook: "Optics", to_page: "S1P1", content: "The way of the light:\n\n```tikz The way\n\\draw[->] (0,0) -- (3,1);\n```" }); settle(); eq("sent twice, it is there once", /already/.test(said(ft2)) && all().filter(r => JSON.parse(r.body).kind === "addition").length === 1, said(ft2));
  await push([["assets", ad.id, { ...ad.body, done: ad.updated_at + 1, lastEdited: ad.updated_at + 1 }, ad.updated_at + 1]]); settle(); const rd2 = said(await call("read", { pages: "S1P1", notebook: "Optics" })); eq("laid down by the app, it is not read a second time", !/The way of the light/.test(rd2), rd2.slice(-500));
  await no("a short note or a working page gets nothing at its foot", { to_page: "sm_1", content: "x" }, /short note/); await no("a page that is not there neither", { notebook: "Optics", to_page: "S9P9", content: "x" }, /no page called/i); await no("nor does an empty text", { notebook: "Optics", to_page: "S1P1", content: "  " }, /empty/);
  eq("after all this, what was there before is as it was", (() => { const n = new Map(all().map(r => [r.store + "/" + r.id, JSON.stringify(r)])); return [...was].every(([k, v]) => n.get(k) === v) && JSON.parse(before).every(r => n.get(r.store + "/" + r.id) === JSON.stringify(r)); })());
  /* a sign-in without "it may also add new pages" */
  const all2 = slip, f0 = await form(); f0.delete("add"); const lo = new URL((await go("/authorize", { method: "POST", body: f0 })).headers.get("location")); slip = (await (await token({ grant_type: "authorization_code", code: lo.searchParams.get("code"), redirect_uri: REDIR, client_id: "c1", code_verifier: verifier })).json()).access_token;
  eq("signed in for reading only: no such tool, and calling it does nothing", (await tools()).join() === "list,read" && /error/.test(JSON.stringify((await rpc("tools/call", { name: "add_page", arguments: { notebook: "Optics", title: "x", content: "y" } })).j)) && fresh().length === 0); slip = all2;
}

console.log("the PDF that a page was made from (b254):");
{
  await push([["notes", "nt_pdf", { notebookId: "nb_o", sectionId: "sc_1", title: "S1P77", html: "<p>a sheet of a paper</p>" }, T(4)], ["assets", "file_src", { noteId: "nt_pdf", kind: "file", role: "source", name: "whole paper.pdf", mime: "application/pdf", size: 9, n: 12 }, T(4)], ["assets", "file_own", { noteId: "nt_pdf", kind: "file", name: "data sheet.pdf", mime: "application/pdf", size: 9 }, T(4)]]);
  const t = JSON.stringify((await rpc("tools/call", { name: "read", arguments: { notebook: "Optics", pages: "S1P77" } })).j); eq("it is not named as something on the page; a file he attached is", /a sheet of a paper/.test(t) && /the file data sheet\.pdf/.test(t) && !/whole paper/.test(t), t.slice(0, 400));
}

console.log("switching off:");
{
  const w = await go("/", { method: "POST", body: new URLSearchParams({ password: "no" }) }); eq("only with the password", (await rpc("ping", {})).status === 200 && w.status === 200);
  const page = await (await go("/", { method: "POST", body: new URLSearchParams({ password: KEY }) })).text(); eq("then every pass given out before is worthless", /Switched off/.test(page) && (await rpc("ping", {})).status === 401);
}
await sync.close(); await link.close(); rmSync(dir, { recursive: true, force: true });
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
