/* The big reading, helper 13: the findings in claude-link/worker.js (parallel/big/13.md), and what was tried and held.
   Everything here is made up and stays on this machine: the Worker runs in Node on a database of its own.
   All of them are repaired: a line that fails is a failure, here and under tests/all.mjs.
   Run: node --no-warnings tests/big-13-link.mjs */
import { fileURLToPath } from "node:url";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Worker } from "node:worker_threads";
import { inflateSync } from "node:zlib";
import { startSyncServer } from "./_syncserver.mjs";
const file = p => fileURLToPath(new URL("../" + p, import.meta.url));
let pass = 0, fail = 0;
const eq = (name, ok, got) => { if (ok) pass++; else fail++; console.log((ok ? "  ok   " : "  FAIL ") + name + (ok || got === undefined ? "" : "   <- " + String(typeof got === "string" ? got : JSON.stringify(got)).slice(0, 260))); };
const find = (no, name, ok, got) => eq(no + " " + name, ok, got);

const dir = mkdtempSync(join(tmpdir(), "big13-")), dbFile = join(dir, "d1.sqlite"), schemaPath = file("sync-server/schema.sql"), KEY = "test-key";
const sync = await startSyncServer({ workerPath: file("sync-server/worker.js"), schemaPath, dbFile });
const link = await startSyncServer({ workerPath: file("claude-link/worker.js"), schemaPath, dbFile });
const REDIR = "https://claude.ai/api/mcp/auth_callback", verifier = "abcDEF0123456789".repeat(4);
const sha64 = async t => Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))).toString("base64url");
const go = (path, o = {}) => fetch(link.url + path, { redirect: "manual", ...o });
const form = async (more = {}) => new URLSearchParams({ response_type: "code", client_id: "c1", redirect_uri: REDIR, code_challenge: await sha64(verifier), code_challenge_method: "S256", state: "x", password: KEY, add: "1", ...more });
const token = o => new Request("https://link.test/token", { method: "POST", body: new URLSearchParams(o) });
const code = new URL((await go("/authorize", { method: "POST", body: await form() })).headers.get("location")).searchParams.get("code");
const papers = await (await go("/token", { method: "POST", body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: REDIR, client_id: "c1", code_verifier: verifier }) })).json();
let n = 0;
const raw = async (body, head = {}) => { const r = await go("/mcp", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + papers.access_token, ...head }, body }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {} return { status: r.status, j, t }; };
const call = async (name, args) => { const r = await raw(JSON.stringify({ jsonrpc: "2.0", id: ++n, method: "tools/call", params: { name, arguments: args } })); return (r.j && r.j.result) || { content: [{ type: "text", text: "!! " + r.t }], isError: true }; };
const said = r => r.content.filter(c => c.type === "text").map(c => c.text).join("\n"), pics = r => r.content.filter(c => c.type === "image");
const now = Date.now(), T = m => now - m * 60000;
const push = async recs => { const r = await fetch(sync.url + "/push", { method: "POST", headers: { "x-margin-key": KEY, "content-type": "application/json" }, body: JSON.stringify({ records: recs.map(([store, id, o, t]) => ({ store, id, updated_at: t || now, deleted: 0, device: "dev_tab", body: { id, createdAt: t || now, lastEdited: t || now, deletedAt: null, editedOn: "dev_tab", ...o } })) }) }); if (!r.ok) throw new Error(await r.text()); };
const live = store => link.db.prepare("SELECT id, body FROM records WHERE store = ? AND deleted = 0").all(store).map(r => JSON.parse(r.body));
/* one letter-like stroke: up and down, so tall as he writes */
const wave = (id, x, y, h = 14) => ({ id, t: 1, tool: "pen", colour: "ink", width: 2.2, pts: Array.from({ length: 24 }, (_, i) => [x + i * 4, y + (i % 2 ? h : 0), .5]).flat() });
/* how many dots of a picture are ink */
const inked = r => pics(r).reduce((a, p) => { const b = Buffer.from(p.data, "base64"); let q = 33, z = []; while (q < b.length){ const len = b.readUInt32BE(q); if (b.toString("latin1", q + 4, q + 8) === "IDAT") z.push(b.subarray(q + 8, q + 8 + len)); q += 12 + len; } let c = 0; for (const v of inflateSync(Buffer.concat(z))) for (let s = 0; s < 8; s += 2) if ((v >> s) & 3) c++; return a + c; }, 0);

await push([
  ["notebooks", "nb_o", { name: "Optics", order: 1 }], ["notebooks", "nb_h", { name: "दान", order: 2 }], ["notebooks", "nb_e", { name: "🎵", order: 3 }],
  ["sections", "sc_1", { notebookId: "nb_o", name: "Sec1", isDefault: true, order: 0 }],
  ["notes", "nt_1", { notebookId: "nb_o", sectionId: "sc_1", title: "S1P1", html: "<p>one</p>" }, T(9)],
  ["notes", "nt_2", { notebookId: "nb_o", sectionId: "sc_1", title: "Loops, part 2", html: "<p>inductance</p>" }, T(8)],
  ["notes", "nt_3", { notebookId: "nb_o", sectionId: "sc_1", title: "Edge", html: "" }, T(7)], ["notes", "nt_4", { notebookId: "nb_o", sectionId: "sc_1", title: "Low", html: "" }, T(7)],
  ["notes", "nt_6", { notebookId: "nb_o", sectionId: "sc_1", title: "High", html: "" }, T(7)], ["assets", "ink_6", { noteId: "nt_6", kind: "page", h: 0, strokes: [wave("a", 60, -8), wave("b", 200, -21.5), wave("c", 340, -16), wave("d", 60, 285)] }, T(7)],
  ["notes", "nt_5", { notebookId: "nb_o", sectionId: "sc_1", title: "Kept", html: "" }, T(6)],
  ["notes", "nt_h", { notebookId: "nb_h", title: "Gift", html: "<p>x</p>" }, T(30)], ["notes", "nt_e", { notebookId: "nb_e", title: "Song", html: "<p>la</p>" }, T(31)],
  ["assets", "ink_3", { noteId: "nt_3", kind: "page", h: 0, strokes: [wave("a", 60, -6), wave("b", 200, -6), wave("c", 340, -6), wave("d", 60, 300)] }, T(7)],
  ["assets", "ink_4", { noteId: "nt_4", kind: "page", h: 0, strokes: [wave("a", 60, 6), wave("b", 200, 6), wave("c", 340, 6), wave("d", 60, 312)] }, T(7)],
  ["assets", "ink_5", { noteId: "nt_5", kind: "page", h: 0, strokes: [wave("a", 60, 100), wave("b", 200, 100)] }, T(6)],
]);

console.log("may it really only read and add? (the database itself is made to refuse everything else)");
{
  for (const w of ["UPDATE OF store, id, updated_at, deleted, device, body", "DELETE"]) link.db.exec(`CREATE TRIGGER big13_${w.slice(0, 3)} BEFORE ${w} ON records BEGIN SELECT RAISE(ABORT, 'big13: a note was touched'); END`);
  let bites = 0; for (const q of ["UPDATE records SET body = '{}' WHERE id = 'nt_1'", "DELETE FROM records WHERE id = 'nt_1'", "REPLACE INTO records (store, id, updated_at, deleted, device, body) VALUES ('notes', 'nt_1', 1, 0, 'x', '{}')"]) try { link.db.exec("PRAGMA recursive_triggers = ON"); link.db.exec(q); } catch (e) { bites += /big13/.test(e.message) ? 1 : 0; } eq("     (the guard bites: a change, a deletion and a replacement are refused)", bites === 3, bites);
  const photo = () => new Map(link.db.prepare("SELECT store, id, updated_at, deleted, device, body FROM records").all().map(r => [r.store + "/" + r.id, JSON.stringify(r)])), was = photo(), nasty = ["'; DELETE FROM records; --", "x') ; UPDATE records SET deleted=1; --", "%", "_", "\u0000", "nt_1", "nt_", "nb_o", "__proto__", "constructor", "a".repeat(100000), "\ud83d", "../", "3-99999999", "last, last", "", null, 7, [], {}, true];
  let odd = [], touched = 0;
  for (const tool of ["list", "read", "add_page", "keep_text", "list_pages", "find", "read_section", "constructor", "__proto__", "toString", 5, null])
    for (const x of nasty){ const r = await call(tool, { notebook: x, pages: x, page: x, to_page: tool === "add_page" && n % 2 ? x : undefined, section: x, find: tool === "list" && n % 2 ? x : undefined, words: x, title: x, content: x === "" ? "" : "text", text: x, from: x, part: x, picture: x }); const t = said(r); if (/big13/.test(t)) touched++; if (/server had a problem/.test(t)) odd.push(tool + " " + String(JSON.stringify(x)).slice(0, 30) + ": " + t.slice(0, 120)); }
  const is = photo(); eq(n + " strange calls: no note changed or gone", touched === 0 && [...was].every(([k, v]) => is.get(k) === v), touched);
  eq("and none of them broke the program", odd.length === 0, odd.slice(0, 3));
  link.db.exec("DROP TRIGGER big13_UPD; DROP TRIGGER big13_DEL");
  for (const s of ["notes", "assets", "imgdata", "sections", "notebooks"]) link.db.prepare("DELETE FROM records WHERE store = ? AND device = 'claude'").run(s);
}

console.log("the door:");
{
  const st = async (h, body = "{}") => (await go("/mcp", { method: "POST", headers: h, body })).status;
  const l = [await st({}), await st({ authorization: "Bearer x" }), await st({ authorization: "Bearer %%%.%%%" }), await st({ authorization: "Bearer " + "a".repeat(9000) + "." + "b".repeat(5) }), await st({ authorization: "Basic " + btoa("x:" + KEY) }), await st({ "x-margin-key": KEY })];
  eq("no key, a broken key, a foreign key, the sync password itself: 401 each time", l.every(x => x === 401), l);
  const w = [await raw("nonsense"), await raw("null"), await raw("[]"), await raw("[1,\"a\",null]"), await raw("7")]; eq("letters that are no question: an answer, no fault", w.every(r => r.status === 400 || r.status === 202), w.map(r => r.status));
}

console.log("findings:");
{
  /* 13-1: in a thread of its own, because it does not come back */
  const src = readFileSync(file("claude-link/worker.js"), "utf8"), a = src.indexOf("var Md = (function(){"), b = src.indexOf("/* MG-07 words: end */"), app = readFileSync(file("index.html"), "utf8"), a2 = app.indexOf("var Md = (function(){"), b2 = app.indexOf("/* MG-07 words: end */");
  const head = "\\documentclass{article}\n" + Array.from({ length: 24 }, (_, i) => `\\usepackage{pack${i}}  % what it is for`).join("\n") + "\n\\title{My report}\n\\begin{document}\nHello.\n\\end{document}";
  const time = (code, words = head, lang = "latex") => new Promise(done => { const w = new Worker(`const { parentPort, workerData } = require("node:worker_threads"); const Md = new Function(workerData.code + ";return Md;")(); parentPort.postMessage(Md.toHtml(workerData.t).slice(0, 5));`, { eval: true, workerData: { code, t: "```" + lang + "\n" + words + "\n```" } }), t = setTimeout(() => { w.terminate(); done("no answer after 4 seconds"); }, 4000); w.on("message", m => { clearTimeout(t); w.terminate(); done(m); }); w.on("error", e => { clearTimeout(t); done(String(e)); }); });
  const later = head.replace("Hello.", "\\begin{tikzpicture}\n\\draw (0,0) -- (1,1);\n\\end{tikzpicture}"), r3 = await time(src.slice(a, b), later), r4 = await time(src.slice(a, b), "<!-- a -->\n".repeat(60) + "words", "svg");
  eq("13-1 the same with a drawing further down, and sixty remarks before something that is no drawing", r3 === "<pre>" && r4 === "<pre>", [r3, r4]);
  const r1 = await time(src.slice(a, b)), r2 = await time(app.slice(a2, b2));
  find("13-1", "a LaTeX file with 24 packages and remarks, as code: the link answers", r1 === "<pre>", r1);
  find("13-1", "the same words in the app (index.html): it goes on", r2 === "<pre>", r2);
}
{
  const lo = await call("read", { pages: "Low", notebook: "Optics" }), hi = await call("read", { pages: "Edge", notebook: "Optics" });
  find("13-2", "three words that reach over the top edge are in the picture, as the same words a little lower are", inked(hi) > inked(lo) * .9, { below: inked(lo), over: inked(hi) });
  const up = await call("read", { pages: "High", notebook: "Optics" }); find("13-2", "and so are those that begin far above it", inked(up) > inked(lo) * .9, { below: inked(lo), far: inked(up) });
}
{
  /* a new copy of the program (Cloudflare starts them all the time) meets a database that fails once */
  const mod = (await import(new URL("../claude-link/worker.js?big13=1", import.meta.url).href).catch(() => null)) || null;
  if (!mod) eq("13-3 the program could be loaded a second time", false);
  else {
    const down = { prepare: () => { const s = { bind: () => s, all: async () => { throw new Error("D1_ERROR: overloaded"); }, run: async () => { throw new Error("D1_ERROR: overloaded"); } }; return s; }, batch: async () => { throw new Error("D1_ERROR: overloaded"); } };
    const quiet = console.error; console.error = () => {};
    const r = await mod.default.fetch(token({ grant_type: "refresh_token", refresh_token: papers.refresh_token }), { SYNC_KEY: KEY, DB: down }), t = await r.text(); console.error = quiet;
    const ok = await mod.default.fetch(token({ grant_type: "refresh_token", refresh_token: papers.refresh_token }), link.env); eq("     (the same pass is good as soon as the database answers)", ok.status === 200, ok.status);
    const mod2 = await import(new URL("../claude-link/worker.js?big13=2", import.meta.url).href); console.error = () => {}; const asked = await mod2.default.fetch(new Request("https://link.test/mcp", { method: "POST", headers: { authorization: "Bearer " + papers.access_token }, body: "{}" }), { SYNC_KEY: KEY, DB: down }); console.error = quiet;
    find("13-3", "nor does a question asked at that moment end in \"sign in first\"", asked.status >= 500, asked.status);
    find("13-3", "a database that stumbles is \"try again\" (5xx), not \"this pass is worthless\"", r.status >= 500, r.status + " " + t);
  }
}
{
  await call("read", { pages: "Kept", notebook: "Optics" });                                 /* Claude looks: two words */
  await push([["assets", "ink_5", { noteId: "nt_5", kind: "page", h: 0, strokes: [wave("a", 60, 100), wave("b", 200, 100), wave("c", 60, 400), wave("d", 200, 400)] }, now - 1000]]);      /* he writes on */
  const k = await call("keep_text", { page: "Kept", notebook: "Optics", text: "two words" }), r = await call("read", { pages: "Kept", notebook: "Optics" });
  find("13-4", "what he wrote between Claude's reading and its keeping is not hidden by the kept words", pics(r).length > 0, said(k) + " / " + said(r));
  find("13-4", "Claude is told so, and nothing is kept", k.isError === true && /Read the page again/.test(said(k)), said(k));
  const k2 = await call("keep_text", { page: "Kept", notebook: "Optics", text: "four words" }), r2 = await call("read", { pages: "Kept", notebook: "Optics" }); eq("13-4 read again, it can be kept", said(k2) === "Kept." && /four words/.test(said(r2)) && pics(r2).length === 0, said(k2) + " / " + said(r2));
}
{
  const r = await call("read", { pages: "Gift", notebook: "दिन" }); find("13-5", "दिन (day) is not taken for the notebook दान (gift)", r.isError === true, said(r));
  const e = await call("list", { notebook: "🎵" }); find("13-5", "a notebook named with a sign only is found by its name", !e.isError, said(e));
  await push([["notebooks", "nb_v", { name: "❤️", order: 4 }], ["notebooks", "nb_w", { name: "✏️", order: 5 }]]); const v = [said(await call("list", { notebook: "❤" })), said(await call("list", { notebook: "✏️" })), said(await call("list", { notebook: "OPTICS!" }))]; find("13-5", "two emoji are two names, and a plain name is found as before", /^❤️: /.test(v[0]) && /^✏️: /.test(v[1]) && /^Optics: /.test(v[2]), v);
  const m = await call("add_page", { notebook: "दिन", make_new: true, title: "Diary", content: "x" }), nb = live("notes").find(x => x.title === "Diary"); find("13-5", "a new notebook दिन is made, the page does not go into दान", !!nb && nb.notebookId !== "nb_h", said(m));
}
{
  const l = said(await call("list", { notebook: "Optics" })); eq("     (the list calls the page \"Loops, part 2\")", /\d Loops, part 2, /.test(l), l);
  const r = await call("read", { pages: "Loops, part 2", notebook: "Optics" }); find("13-6", "a page with a comma in its title, asked for by the name the list gives it, comes once, not twice", !r.isError && said(r).split("inductance").length === 2, said(r));
  const r0 = await call("read", { pages: "Loops, part 2" }); find("13-6", "the same without saying the notebook", !r0.isError && said(r0).split("inductance").length === 2, said(r0));
  const r5 = said(await call("read", { pages: "S1P1, Loops, part 2", notebook: "Optics" })); find("13-6", "in a list of names too it comes once, and the other page as well", r5.split("inductance").length === 2 && /one/.test(r5), r5);
  const r6 = said(await call("read", { pages: "1; 2", notebook: "Optics" })); eq("13-6 numbers with a comma or a semicolon are two pages", (r6.match(/^# /gm) || []).length === 2, r6);
  const w = await call("add_page", { to_page: "Loops, part 2", notebook: "Optics", content: "x" }); find("13-6", "and something can be put at its foot by that name", !w.isError, said(w));
  await push([["notes", "nt_7", { notebookId: "nb_o", sectionId: "sc_1", title: "3", html: "<p>the page he calls 3</p>" }, T(5)]]); const q = await call("read", { pages: "3", notebook: "Optics" }); console.log("     (to know: pages=\"3\" with a page titled \"3\" gives: " + said(q).split("\n")[0] + ")");
}
{
  const long = "Notes on the design of low noise transimpedance amplifiers for photodiodes in the near infrared"; for (const t of ["One", "Two"]) await call("add_page", { notebook: long, make_new: true, title: t, content: t });
  const l = live("notebooks").filter(b => long.startsWith(b.name)); find("13-7", "two pages for one new notebook with a long name: one notebook", l.length === 1, l.length + " notebooks, all called \"" + (l[0] || {}).name + "\"");
  const m = said(await call("add_page", { notebook: "Thesis", section: "Chapter 3", make_new: true, title: "Plan", content: "x" })); find("13-7", "a new notebook with a new section: the section is made, or he is told that it is not", live("sections").some(s => s.name === "Chapter 3") || /Chapter 3/.test(m), m);
  const th = live("notebooks").find(b => b.name === "Thesis"), se = live("sections").filter(s => s.notebookId === th.id).sort((x, y) => x.order - y.order), pl = live("notes").find(x => x.title === "Plan"); eq("13-7 the page lies in it, beside the Sec1 every notebook has", se.length === 2 && se[0].name === "Sec1" && se[0].isDefault === true && se[1].name === "Chapter 3" && se[1].isDefault === false && pl.sectionId === se[1].id, [se, pl && pl.sectionId]);
  await call("add_page", { notebook: "Report", section: "Section 1", make_new: true, title: "Plain", content: "x" }); const re = live("notebooks").find(b => b.name === "Report"); eq("13-7 \"Section 1\" is that Sec1", live("sections").filter(s => s.notebookId === re.id).length === 1);
}
{
  /* a slow database: both requests look before either has written */
  const DB = link.env.DB, slow = { prepare: q => DB.prepare(q), batch: async l => { await new Promise(r => setTimeout(r, 60)); return DB.batch(l); } }, keep = link.env.DB; link.env.DB = slow;
  const two = await Promise.all([1, 2].map(() => call("add_page", { notebook: "Optics", title: "Twice", content: "the same" })));
  await Promise.all([1, 2].map(() => call("add_page", { notebook: "Optics", to_page: "Edge", content: "the same foot" }))); link.env.DB = keep;
  const c = live("notes").filter(x => x.title === "Twice").length; find("13-8", "the same page sent twice at the same moment is there once", c === 1, c + " pages");
  eq("13-8 both are told where it is, as no fault", two.every(r => !r.isError) && two.filter(r => /already there/.test(said(r))).length === 1 && new Set(two.map(r => (/\[(nt_\w+)/.exec(said(r)) || [])[1])).size === 1, two.map(said));
  const ft = live("assets").filter(x => x.kind === "addition" && /the same foot/.test(x.html)).length; find("13-8", "nor twice at the foot of a page", ft === 1, ft);
  link.db.exec("UPDATE claude_info SET v = json_set(v, '$.at', json_extract(v, '$.at') - 900001) WHERE k LIKE 'added:%'"); const third = await call("add_page", { notebook: "Optics", title: "Twice", content: "the same" }); eq("13-8 sent again after a quarter of an hour it is meant", !third.isError && live("notes").filter(x => x.title === "Twice").length === 2, said(third));
}
{
  const DB = link.env.DB, keep = DB, wait = s => ({ bind: (...a) => wait(s.bind(...a)), all: async () => { await new Promise(r => setTimeout(r, 40)); return s.all(); }, run: () => s.run() });      /* an answer takes a moment, as online */
  link.env.DB = { prepare: q => wait(DB.prepare(q)), batch: l => DB.batch(l) };
  const g = await Promise.all(Array.from({ length: 40 }, async (_, i) => go("/authorize", { method: "POST", body: await form({ password: "guess" + i }) }).then(r => r.text()))), tried = g.filter(t => /That is not the password/.test(t)).length; link.env.DB = keep;
  find("13-9", "forty guesses at once: at most ten are looked at (each is counted before it is looked at, in the table tries)", tried <= 10, tried + " were looked at");
}
{
  const adds = async v => { const keep = link.env.ADD; if (v === undefined) delete link.env.ADD; else link.env.ADD = v; const r = await raw(JSON.stringify({ jsonrpc: "2.0", id: ++n, method: "tools/list" })); if (keep === undefined) delete link.env.ADD; else link.env.ADD = keep; return /add_page/.test(r.t); };
  const off = [], is = []; for (const v of ["0", 0, false, "false", "no", "off", " No ", "FALSE"]) off.push(await adds(v)); for (const v of [undefined, "", "1", "yes", "true"]) is.push(await adds(v));
  eq("ADD = 0, false, no, off: adding is off; anything else, or nothing: on", !off.includes(true) && !is.includes(false), [off, is]);
  const page = async k => { const ids = Array.from({ length: k }, (_, i) => "bx" + k + "_" + i); await push([["notes", "nt_b" + k, { notebookId: "nb_o", sectionId: "sc_1", title: "Boxes " + k, html: ids.map(i => `<div class="inkblock" data-ink="${i}"></div>`).join("") }, T(4)], ...ids.map(i => ["assets", i, { noteId: "nt_b" + k, kind: "ink", h: 200, strokes: [wave("a", 60, 40)] }, T(4)])]);
    const all = []; for (let part = 1; part; ){ const t = said(await call("read", { pages: "nt_b" + k, part })); all.push(t); part = +(/part=(\d+)/.exec(t) || [])[1] || 0; } return all.join("\n"); };
  const b12 = await page(12), b15 = await page(15); eq("more than twelve drawings on a page: it says which are not shown, and says nothing where none is missing", /^Not shown: drawings 13 to 15 /m.test(b15) && /^Drawing 12:/m.test(b15) && !/Not shown/.test(b12) && /^Drawing 12:/m.test(b12), [b12.slice(-200), b15.slice(-300)]);
}
await sync.close(); await link.close(); rmSync(dir, { recursive: true, force: true });
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
