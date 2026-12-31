/* The list of the app's own faults: what may get in, and that it never makes a fault itself.

   The whole block "faults" is taken out of the page and run against a small pretend browser: errors full of private words are thrown at it in
   every way an error can carry text, and then nothing of them may be found in what is stored. The words here are made up.
   Run: node tests/faults.mjs index.html */
import fs from "fs"; import vm from "node:vm";
const html = fs.readFileSync(process.argv[2] || new URL("../index.html", import.meta.url), "utf8");
const block = (html.match(/<script id="faults">([\s\S]*?)<\/script>/) || [])[1] || "";
let bad = 0; const eq = (l, c, d) => { console.log((c ? "  ok   " : "  FAIL ") + l + (c || d === undefined ? "" : "   <- " + JSON.stringify(d).slice(0, 400))); if (!c) bad++; };
eq("the block is there, and stands before the core and the app", block && html.indexOf('<script id="faults">') < html.indexOf('<script id="core">'));
if (!block){ console.log("1 failed"); process.exit(1); }

/* a browser with just what the block touches. `own` = the app's own code, where the names of functions come from */
function world({ store = new Map(), full = false, dead = false, hash = "#/", open = [], page = "" } = {}){
  const on = {}, said = [], timers = []; let clock = 1.7e12, writes = 0;
  const win = { addEventListener: (k, f) => { on[k] = f; } }, con = { error: (...a) => said.push(a), warn: (...a) => said.push(a), log(){} };
  const localStorage = { getItem: k => { if (dead) throw new Error("no storage"); return store.has(k) ? store.get(k) : null; }, setItem: (k, v) => { if (dead || full) throw Object.assign(new Error("full"), { name: "QuotaExceededError" }); writes++; store.set(k, String(v)); }, removeItem: k => { if (dead) throw new Error("no storage"); store.delete(k); } };
  const box = { window: win, console: con, localStorage, location: { hash }, MarginCore: { BUILD: "v12 \u00b7 2026 \u00b7 b999" }, setTimeout: (f, ms) => { timers.push([f, ms]); return timers.length; }, clearTimeout: i => { if (timers[i - 1]) timers[i - 1] = null; },
    Date: class extends Date { static now(){ return clock; } },
    document: { scripts: [{ textContent: "function openPage(id){} function paintList(){}" }], querySelectorAll: () => open.map(id => ({ id })), getElementById: () => ({ dataset: { sx: page } }) } };
  vm.runInNewContext(block, box, { filename: "faults" });
  return { on, con, said, store, F: win.MarginFaults, box, writes: () => writes, later: ms => { clock += ms; timers.splice(0).forEach(t => t && t[0]()); }, raw: () => store.get("margin-faults") || "" };
}
/* an error as Chrome makes it: the message at the head of the stack, then the calls */
const URLS = "http://127.0.0.1:8770/index.html?boot=17#/nb/nb_1/note/nt_1", err = (name, message, calls = [["openPage", 120, 5]]) => { const e = new Error(message); e.name = name; e.stack = name + ": " + message + "\n" + calls.map(c => "    at " + (c[0] ? c[0] + " (" + (c[3] || URLS) + ":" + c[1] + ":" + c[2] + ")" : (c[3] || URLS) + ":" + c[1] + ":" + c[2])).join("\n"); return e; };

console.log("what is noted of a fault:");
{ const w = world({ hash: "#/nb/nb_77aa/note/nt_88bb/w/pr_99" }), t = err("TypeError", "Cannot read properties of null (reading 'style')", [["paintList", 34283, 12], ["", 900, 7], ["openPage", 1, 1]]);
  w.on.error({ error: t, message: "x" }); const f = w.F.list()[0];
  eq("kind, sentence, place, part of the app, build, time, how often", f && f.k === "TypeError" && f.m === "Cannot read properties of null" && f.p === "paintList index.html:34283:12 < index.html:900:7" && f.w === "a page with its working sheet" && f.b === "b999" && f.t === 1.7e12 && f.n === 1, f);
  w.on.unhandledrejection({ reason: err("QuotaExceededError", "x") }); w.con.error("the shelf", err("RangeError", "Invalid array length")); w.con.warn("copy", err("Error", "abc"));
  eq("a promise that failed is noted, and what the app wrote to the console by itself", w.F.list().map(f => f.h).join() === ",promise,told,told", w.F.list().map(f => f.h));
  eq("the console still gets it as before", w.said.length === 2 && w.said[0][0] === "the shelf" && w.said[0][1].name === "RangeError");
  w.con.warn("only words, no error"); w.con.error("Grandma"); eq("words without an error are nobody's fault", w.F.list().length === 4); }
{ const w = world(), e = err("TypeError", "x is not a function"); w.con.error("told", e); w.on.unhandledrejection({ reason: e }); eq("told first and thrown on afterwards is one fault", w.F.list().length === 1); }
{ const w = world(); w.con.error("a file", Object.assign(new Error("The transaction was aborted"), { name: "AbortError", stack: "AbortError: The transaction was aborted" }));
  const f = w.F.list()[0]; eq("an error without a place of its own still has its sentence", f.k === "AbortError" && f.m === "The transaction was aborted", f); }
{ const w = world(); w.on.error({ error: null, message: "Uncaught x is not defined", filename: URLS, lineno: 77, colno: 3 }); w.on.error({ error: "thrown words", filename: URLS, lineno: 78, colno: 4 }); w.on.error({ message: "Script error.", filename: "https://example.org/other.js", lineno: 1, colno: 1 });
  eq("a fault without an error object has the place the browser names, if it is in the app's files", w.F.list().map(f => f.p).join() === "index.html:77:3,index.html:78:4,", w.F.list().map(f => f.p)); }
{ const at = (hash, open, page) => { const w = world({ hash, open, page }); w.on.error({ error: err("Error", "") }); return w.F.list()[0].w; };
  eq("the part of the app in words", at("#/") === "Home" && at("") === "Home" && at("#/nb/x") === "a notebook" && at("#/nb/x/note/y") === "a page" && at("#/trash") === "recently deleted" && at("#/constructor") === "Home"
    && at("#/nb/x/note/y", ["setDlg"], "fingers") === "a page, Settings (fingers)" && at("#/", ["setDlg", "rpDlg"], "front") === "Home, Settings, Report a problem" && at("#/", ["Grandma"]) === "Home, a window", at("#/nb/x/note/y", ["setDlg"], "fingers")); }

console.log("never a word of a note:");
const SECRET = ["Grandma", "Zuckerkrankheit", "quarrel", "sweetheart", "margin-key-9f8e7d", "nb_4f3c2b1a", "example.org", "holiday.pdf", "4711", "\u0928\u092e\u0938\u094d\u0924\u0947", "openMyHeart"];
const S = SECRET, texts = [
  `The page "${S[0]} and ${S[1]}" is gone`, `Page ${S[0]} ${S[1]} not found`, `Failed to fetch https://${S[6]}/api?key=${S[4]}`, `Unexpected token '${S[2]}', "${S[0]} ha"... is not valid JSON`, `KaTeX parse error: Expected 'EOF', got '${S[2]}' at position 7: ${S[3]}`,
  `${S[7]} is not a function`, `No note ${S[5]}`, `Grandma's ${S[1]} can't \u201c${S[3]}`, S[9], `${S[8]}`, `Failed to execute 'open' on '${S[6]}': ${S[0]}`, `${S[0]}\n    at ${S[10]} (${URLS}:${S[8]}:1)\n    at ${S[0]}`, `at ${S[10]} (${URLS}:1:1)`, `${S[0]}\r\n\tat async ${S[2]} (http://${S[6]}/${S[7]}:1:2)`, `Cannot read properties of undefined (reading '${S[0]}')`, "", " ", S[0].repeat(4000)];
let all = "", n = 0; const kinds = ["Error", "TypeError", "ParseError", S[0], S[0] + "Error", "NotFoundError " + S[1]];
const throwAll = w => { for (const m of texts) for (const k of kinds) {
  const calls = [["Object." + S[0], 5, 5], [S[10], 6, 6], ["Array.<anonymous>", 7, 7], ["openPage", 8, 8, `http://${S[6]}/${S[7]}`], [S[0], 9, 9, `https://${S[6]}/${S[4]}/index.html?k=${S[4]}#/${S[5]}`]], e = err(k, m, calls);
  const late = err("Error", m, calls); late.message = "changed afterwards"; const odd = err("Error", m, calls); odd.message = { text: m }; const none = err("Error", m, calls); none.message = "";
  for (const x of [e, late, odd, none, m, { name: k, message: m }, { name: { toString: () => S[0] }, message: m, stack: m }, [m], { reason: m }, null, undefined, 4711]) {
    w.on.error({ error: x, message: m, filename: `https://${S[6]}/${S[7]}`, lineno: 1, colno: 2 }); w.on.error({ message: m, filename: `blob:https://${S[6]}/${S[5]}`, lineno: 3, colno: 4 }); w.on.unhandledrejection({ reason: x }); w.con.error(m, x); w.con.warn(m, x); n += 5; w.F.list().forEach(() => {}); all += w.raw(); }
} };
const w1 = world({ hash: `#/nb/${S[5]}/note/${S[0]}/w/${S[2]}`, open: [S[0], "setDlg"], page: S[0] }); throwAll(w1);
const w2 = world({ hash: `#/${S[0]}/${S[5]}`, open: ["setDlg"], page: S[2] + S[1] }); throwAll(w2);
const found = S.filter(s => all.toLowerCase().includes(s.toLowerCase()) && s !== "4711").concat(/[:"]4711\b/.test(all) ? ["4711"] : []);
eq(n + " errors full of private words, and not one of them in what is stored", all.length > 1000 && found.length === 0, found);
/* stronger: whatever is stored is one of the sentences of the block, or a kind from its list, or a place in the app's files */
const says = vm.runInNewContext("(" + block.match(/var FAULT_SAYS = (\[[\s\S]*?\]);/)[1] + ")"), names = block.match(/var FAULT_KINDS = \(([\s\S]*?)\)\.split/)[1];
const list = w1.F.list().concat(w2.F.list()), strange = list.filter(f => !(f.m === "" || f.m.split(" \u2026 ").every(m => says.includes(m))) || !(f.k === "Something else" || new RegExp("\\b" + f.k + "\\b").test(names)) || !/^((openPage |paintList )?(index\.html|sync-client\.js):\d+:\d+( < |$)){0,2}$/.test(f.p) || Object.keys(f).sort().join() !== "a,b,h,k,m,n,p,t,w");
eq("everything stored is a sentence, a kind or a place that the app itself knows", list.length > 5 && strange.length === 0, strange[0]);
eq("a sentence the app does not know leaves no trace of itself", w1.F.list().some(f => f.m === ""));

console.log("small, and never a fault of its own:");
{ const w = world(); for (let i = 0; i < 80; i++) w.on.error({ error: err("Error", "x", [["openPage", 100 + i, 1]]) }); const l = w.F.list();
  eq("at most 50, the oldest go", l.length === 50 && /:130:1$/.test(l[0].p) && /:179:1$/.test(l[49].p), [l.length, l[0].p]);
  w.on.error({ error: err("Error", "x", [["openPage", 140, 1]]) }); w.later(2000); const m = w.F.list(); eq("one that comes back counts as new, and is counted", m.length === 50 && /:140:1$/.test(m[49].p) && m[49].n === 2, m[49]); }
{ const w = world(); for (let i = 0; i < 5000; i++) w.on.error({ error: err("TypeError", "x is not defined") }); const at = w.writes(); w.later(2000); const l = w.F.list();
  eq("the same fault 5,000 times: one line, counted; storage is written twice, not 5,000 times", l.length === 1 && l[0].n === 5000 && at === 1 && w.writes() === 2, [l.length, l[0] && l[0].n, at, w.writes()]); }
{ const store = new Map(), a = world({ store }), b = world({ store }); a.on.error({ error: err("Error", "x") }); b.on.error({ error: err("Error", "x") }); b.on.error({ error: err("TypeError", "x") }); a.later(3000); b.later(3000);
  eq("two windows of the app write into one list", a.F.list().map(f => f.k + f.n).join() === "Error2,TypeError1", a.F.list()); a.F.clear(); eq("emptied is empty, for both", a.F.list().length === 0 && b.F.list().length === 0); a.on.error({ error: err("Error", "x") }); eq("and it goes on noting", a.F.list().length === 1); }
{ let threw = null; const nasty = { get name(){ throw 1; }, get message(){ throw new Error("again"); }, get stack(){ throw 2; } }, loop = new Error("x"); Object.defineProperty(loop, "stack", { get(){ console.error; w.on.error({ error: new Error("inside") }); return "Error: x"; } });
  let w; const go = o => { w = world(o); try { for (const x of [nasty, loop, Object.create(null), Symbol("Grandma"), () => 1, new Proxy({}, { get(){ throw 3; } })]) { w.on.error({ error: x }); w.on.unhandledrejection({ reason: x }); w.con.error("x", x); } w.on.error({}); w.on.error({ error: err("Error", "after") }); w.later(9999); w.F.list(); w.F.clear(); } catch (e) { threw = e; } };
  go({}); eq("an error that throws when it is looked at does no harm", threw === null, String(threw)); w.on.error({ error: err("Error", "x") }); eq("and the next one is noted", w.F.list().length === 1);
  go({ full: true }); eq("storage is full: nothing is thrown", threw === null, String(threw)); go({ dead: true }); eq("no storage at all: nothing is thrown", threw === null, String(threw));
  for (const junk of ["{", "null", "7", "\"x\"", "[null,3,{\"n\":\"many\"}]"]) { w = world({ store: new Map([["margin-faults", junk]]) }); try { w.on.error({ error: err("Error", "x") }); } catch (e) { threw = e; } if (!w.F.list().some(f => f && f.k === "Error")) threw = junk; }
  eq("rubbish under its key is passed over", threw === null, String(threw)); }

console.log("beside the notes, not in them:");
eq("its key stands in that block alone: no backup and no copying knows it", html.split("margin-faults").length === 2 && !fs.readFileSync(new URL("../sync-client.js", import.meta.url), "utf8").includes("margin-faults"));
eq("the block opens no database and asks no server", !/indexedDB|fetch\(|XMLHttp|sendBeacon|C\.setMeta/.test(block));
console.log(bad ? bad + " failed" : "all as it should be"); process.exitCode = bad ? 1 : 0;
