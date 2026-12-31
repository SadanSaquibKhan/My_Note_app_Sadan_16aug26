/* How often does the app ask the server on an ordinary day? (B3)

   The free plan at Cloudflare gives 100,000 requests and 100,000 written rows a day, for everybody together. Here is a made-up day of a person with a
   tablet and a laptop: both lie open for ten hours, three of them are writing. The rule by which the app waits is the app's own (its functions are taken
   out of index.html), the engine is the real one, so is the storage and so is the server; only the clock is made up, so ten hours pass in seconds.
   Five people cost five times that: each has a database of his own.
   Counted is what Cloudflare counts: every request, also the browser's "may I?" before a question, and every written row with its indexes. How a browser
   asks "may I?" was measured in Chrome (askless-browser.mjs measures it again): with cache "no-store" before every single request, else once for each
   address, and again after two hours.
   Run: node tests/askless.mjs     DAY=apart|both for another day (see below) */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url"; import { createRequire } from "node:module";
import { FakeIDB, FakeKeyRange, loadCore } from "./_idb.mjs"; import { startSyncServer } from "./_syncserver.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), html = fs.readFileSync(path.join(root, "index.html"), "utf8"), S = createRequire(import.meta.url)("../sync-client.js");
let ok = 0, bad = 0; const eq = (l, c, d) => { if (c) { ok++; console.log("  ok   " + l); } else { bad++; console.log("  FAIL " + l + (d === undefined ? "" : "   <- " + JSON.stringify(d).slice(0, 300))); } };
const grab = n => { const i = html.indexOf("\n  function " + n + "("); if (i < 0) { console.log("  FAIL the app has no " + n); process.exit(1); }
  const l = html.slice(i + 1, html.indexOf("\n", i + 1)); return /\}\s*$/.test(l) ? l : html.slice(i + 1, html.indexOf("\n  }", i) + 4); };
const RULE = ["syncReady", "syncRetryWait", "syncPause", "syncFreeAgain", "syncForgive", "syncFacts", "syncAlone", "syncWaits", "syncResting", "syncNextWait", "scheduleSync", "syncSoon", "syncMost", "syncArm", "syncDue", "syncOnce", "syncTouched"].map(grab).join("\n");
const SEC = 1000, MIN = 60000, HOUR = 3600000;

/* the made-up clock: everything that asks what time it is gets this one, and a timer goes off when its time has come */
const realNow = Date.now, START = Date.UTC(2027, 0, 4, 4, 0); let T = START, line = [], n0 = 0, days = 0;
const at = (t, fn) => { const x = { t, n: ++n0, fn }; line.push(x); return x; };
const clock = { setTimeout: (fn, ms) => at(T + Math.max(0, ms || 0), fn), clearTimeout: x => { if (x) x.off = true; } };
const tick = () => new Promise(setImmediate);
async function run(until, busy) {
  for (;;) {
    let k = -1; for (let i = 0; i < line.length; i++) if (!line[i].off && (k < 0 || line[i].t < line[k].t || (line[i].t === line[k].t && line[i].n < line[k].n))) k = i;
    if (k < 0 || line[k].t > until) break;
    const x = line[k]; line = line.filter(y => y !== x && !y.off); T = Math.max(T, x.t); await x.fn();
    for (let quiet = 0; quiet < 3;) { await tick(); quiet = busy() ? 0 : quiet + 1; }
  }
  T = Math.max(T, until);
}

/* one device: the app's rule, its engine, its storage. `old`: as it was before B3 (a server that does not say `other`, and "may I?" before every request) */
async function device(name, srv, worker, old) {
  const d = { name, open: 0, since: 0, longest: 0, idb: new FakeIDB(), may: {}, asked: { questions: 0, sent: 0, may: 0, tray: 0, other: 0 }, sync: { url: "x", key: "y", timer: null, due: 0, sendAt: 0, owed: 0, forgiven: 0, touched: Date.now(), ready: null }, page: { visibilityState: "visible" }, net: { onLine: true } };
  const get = async (p, q = {}) => {
    d.open++;
    try {
      const m = q.method || "GET", k = m + " " + p, may = old || !(d.may[k] > T - 2 * HOUR), kind = /^\/changes/.test(p) ? "questions" : /^\/(rows|push)/.test(p) ? "sent" : /^\/tray/.test(p) ? "tray" : "other";
      d.asked[kind]++; if (may) { d.asked.may++; d.may[k] = T; } if (d.net.fault) throw d.net.fault();
      const r = await worker.fetch(new Request("http://x" + p, { method: m, headers: { "x-margin-key": "test-key" }, body: m === "GET" ? undefined : q.text != null ? q.text : JSON.stringify(q.body) }), srv.env), t = await r.text(), j = S.readAnswer(t);
      if (!r.ok) throw Object.assign(new Error(j.error), { status: r.status, usedUp: S.usedUp(r.status, t) });
      if (old && kind === "questions") delete j.other;
      return j;
    } finally { d.open--; }
  };
  d.C = loadCore(html, { idb: d.idb, SyncCore: S }); await d.C.open();
  const saved = {}, A = d.app = new Function("sync", "SyncCore", "SYNC_REV", "document", "navigator", "setTimeout", "clearTimeout", "flush", "state", "paintSync", RULE + "\nreturn { scheduleSync, syncSoon, syncTouched, syncOnce, syncResting, syncForgive, syncAlone, syncPause };")(
    d.sync, S, S.REV, d.page, d.net, clock.setTimeout, clock.clearTimeout, () => Promise.resolve(), saved, () => {});
  d.E = d.sync.eng = S.makeEngine({ C: d.C, indexedDB: d.idb, range: (a, b) => FakeKeyRange.bound(a, b), crypto: globalThis.crypto, Blob, fetch: get, locks: null, name, soundFrom: () => 0, state: st => { if (!st.waiting) { if (d.since) d.longest = Math.max(d.longest, T - d.since); d.since = 0; } else if (!d.since) d.since = T; }, wake: () => A.syncSoon(1500), resting: () => A.syncResting() });
  d.C.onWrote(d.E.mark); d.C.onPurge(d.E.bury); d.sync.ready = d.E.start(); await d.sync.ready;
  d.busy = () => d.open > 0 || d.E.state.busy;
  /* a word: stored a moment after the pen has come up, as the app does it (flushWhenUp, writeNote): one record each time. Written as text and short, so that this test is quick; it
     costs the server the same. (A page full of handwriting, over 100 KB, goes out more rarely: a real day costs rather less than this one.) */
  d.word = async (page, n) => { await d.C.saveNote(page, { html: "<p>word " + n + "</p>" }); A.syncSoon(2000); };
  d.sum = () => Object.values(d.asked).reduce((a, b) => a + b, 0);
  return d;
}

/* the day, in minutes from its beginning. In between both lie there and nobody touches them. */
const DAYS = {
  /* he writes on the tablet, the laptop lies open beside it; later he works on the laptop; one lesson with both in use */
  usual: { write: [[30, 75], [150, 195], [300, 345], [480, 525]], laptop: [[0, 30], [120, 150], [240, 270], [480, 540]], tablet: [[75, 90], [195, 210], [570, 585]] },
  /* the laptop is shut while he writes */
  apart: { shut: [[0, 600]], write: [[30, 75], [150, 195], [300, 345], [480, 525]], laptop: [], tablet: [[75, 90], [195, 210], [570, 585]] },
  /* both in use all three hours: nothing is slower than before */
  both: { write: [[30, 75], [150, 195], [300, 345], [480, 525]], laptop: [[30, 75], [150, 195], [300, 345], [480, 525]], tablet: [] }
};
async function day(old, plan, hours = 10) {
  T = START; line = []; let x = 77; const rnd = () => (x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const srv = await startSyncServer({ workerPath: path.join(root, "sync-server/worker.js") }), worker = (await import(pathToFileURL(path.join(root, "sync-server/worker.js")).href + "?day=" + ++days)).default;
  const L = await device("laptop", srv, worker, old), A = await device("tablet", srv, worker, old), busy = () => A.busy() || L.busy();
  const nb = await A.C.createNotebook("Physics", "slate"); await A.E.sync(); await L.E.sync(); await A.E.sync(); await L.E.sync();
  srv.stats.reset(); for (const d of [A, L]) { for (const k in d.asked) d.asked[k] = 0; d.app.syncOnce(); if (d === L && plan.shut) d.page.visibilityState = "hidden"; }
  if (plan.shut) { L.E.stop(); L.sync.key = ""; }
  let words = 0, page = null, onPage = 0;
  const during = (list, t) => list.some(([a, b]) => t >= a * MIN && t < b * MIN);
  /* the hand: words with short gaps, now and then a pause to think, a new page after 230 words */
  for (const [a, b] of plan.write) for (let t = a * MIN + 5 * SEC; t < b * MIN;) {
    const w = ++words; at(START + t, async () => { A.app.syncTouched(); if (!page || ++onPage > 230) { page = (await A.C.createNote(nb.id, "S1P" + w, null)).id; onPage = 0; } await A.word(page, w); });
    const r = rnd(), gap = r < .025 ? 10000 + rnd() * 30000 : r < .15 ? 2500 + rnd() * 3500 : 0, long = 1200 + rnd() * 1800; t += gap + long;
    for (let u = t - long + 300; u < t; u += 500) at(START + u, () => A.app.syncTouched());          // the strokes of the next word
  }
  for (const [d, list] of [[L, plan.laptop], [A, plan.tablet]]) for (const [a, b] of list) for (let t = a * MIN + 2 * SEC; t < b * MIN; t += 8000 + rnd() * 40000) at(START + t, () => { d.app.syncTouched(); });
  await run(START + hours * HOUR, busy); const end = { requests: A.sum() + L.sum(), rows: srv.stats.billed, tablet: { ...A.asked }, laptop: { ...L.asked }, longest: A.longest };
  await A.app.syncOnce(true); if (!plan.shut) await L.app.syncOnce(true); while (busy()) await tick();
  const same = JSON.stringify(await Promise.all([A, L].map(async d => { const l = []; await d.C.eachRecord("notes", r => l.push(r.id + r.html)); return l.sort(); })).then(([a, b]) => [a.join() === b.join(), a.length]));
  const out = { words, ...end, left: A.E.state.waiting, err: A.E.state.err || L.E.state.err, same };
  for (const d of [A, L]) { d.E.close(); d.C.close(); } await srv.close(); return out;
}

/* the server does not answer as it should, for `mins` minutes, while he writes on (a word every two seconds) */
async function trouble(from, mins, fault, end) {
  T = from; line = []; const srv = await startSyncServer({ workerPath: path.join(root, "sync-server/worker.js") }), worker = (await import(pathToFileURL(path.join(root, "sync-server/worker.js")).href + "?day=" + ++days)).default;
  const A = await device("tablet", srv, worker, false), page = (await A.C.createNote((await A.C.createNotebook("Physics", "slate")).id, "S1P1", null)).id; await A.E.sync(); await A.E.sync(); A.app.syncOnce(); await run(from + 1000, A.busy);
  const tries = []; A.net.fault = () => { tries.push((T - from) / 1000); return fault(); };
  for (let t = 5 * SEC, n = 0; t < mins * MIN; t += 2000) { const w = ++n; at(from + t, () => { A.app.syncTouched(); return A.word(page, w); }); }
  await run(from + mins * MIN, A.busy); A.net.fault = null; const waiting = A.E.state.waiting, t1 = T; if (end) end(A);
  let k = 0; while (A.E.state.waiting && ++k < 900) await run(T + SEC, A.busy);
  const out = { tries, waiting, stuck: Object.keys(A.E.state.stuck).length, after: (T - t1) / 1000, there: srv.db.prepare("SELECT body FROM records WHERE id = ?").get(page).body.includes("word " + Math.ceil((mins * 60 - 5) / 2)) };
  A.E.close(); A.C.close(); await srv.close(); return out;
}

const N = n => Math.round(n).toLocaleString("en"), FREE = 100000;
const tell = (what, r) => console.log(`  ${what}: ${N(r.requests)} requests and ${N(r.rows)} written rows for one person, ${N(5 * r.requests)} and ${N(5 * r.rows)} for five   (tablet ${JSON.stringify(r.tablet)}, laptop ${JSON.stringify(r.laptop)})`);

console.log("\nthe rule, by itself:");
const M = MIN, now = 1e12, P = o => S.pace({ now, touched: now, near: 0, hidden: false, passing: false, other: undefined, otherAt: now, ...o });
/* what syncNextWait() said until b246, when nothing was waiting to be sent */
const was = o => { if (o.hidden) return 60000; const q = now - Math.max(o.touched, o.near); return q < 300000 ? 4000 : q < 1800000 ? 15000 : 45000; };
let odd = 0; for (const hidden of [false, true]) for (const t of [0, 1, 4.9, 5, 29, 30, 300]) for (const n of [0, 1, 4.9, 5, 29, 30, 300]) for (const other of [undefined, 0, 5 * M, 9 * M]) { const o = { hidden, touched: now - t * M, near: now - n * M, other }; if (P(o) !== was(o)) odd++; }
eq("an old server, or the other device there within ten minutes: exactly as it was", odd === 0, odd);
eq("alone: every 30 seconds while he works, every 60 when nothing was touched for five minutes", P({ other: -1 }) === 30000 && P({ other: 11 * M }) === 30000 && P({ other: -1, touched: now - 6 * M }) === 60000);
eq("what the server said grows older here too", P({ other: 5 * M, otherAt: now - 4 * M }) === 4000 && P({ other: 5 * M, otherAt: now - 6 * M }) === 30000);
eq("a recording is on its way, or something came in a moment ago: as it was", P({ other: -1, passing: true }) === 4000 && P({ other: -1, near: now - 30000 }) === 4000 && P({ other: -1, near: now - 2 * M }) === 30000);
eq("hidden: once a minute, as it was", P({ other: -1, hidden: true }) === 60000 && P({ other: 0, hidden: true }) === 60000);
eq("the free amount of the day is used up: Cloudflare's page, the database's words, a member's shelf", S.usedUp(429, "<h1>Error 1027</h1>") && S.usedUp(429, "error code: 1027") && S.usedUp(500, '{"error":"D1_ERROR: Your account has exceeded D1\'s free tier daily row write limit. Upgrade to a paid plan"}') && S.usedUp(500, '{"error":"Exceeded allowed rows written in Durable Objects free tier."}'));
eq("and what is something else", !S.usedUp(429, '{"error":"too many wrong tries","wait":60}') && !S.usedUp(500, '{"error":"injected fault"}') && !S.usedUp(507, '{"error":"the tray is full just now"}') && !S.usedUp(401, '{"error":"unauthorized"}') && !S.usedUp(503, "<h1>Service unavailable</h1>"));

const t0 = realNow(), plan = DAYS[process.env.DAY || "usual"]; Date.now = () => T;
console.log("\na day of ten hours, three of them writing:");
/* counted on 31 Dec 2026 with this file: 32,392 requests and 15,046 written rows for one person, 161,960 and 75,230 for five */
if (process.env.BEFORE) tell("before", await day(true, plan));
const is = await day(false, plan); tell("now", is);
eq("five people need less than half of the free 100,000 requests", 5 * is.requests < FREE / 2, 5 * is.requests);
eq("and less than half of the free 100,000 written rows", 5 * is.rows < FREE / 2, 5 * is.rows);
eq("everything has arrived on the laptop, and nothing is left over", is.same === "[true,16]" && is.left === 0 && !is.err, is);
eq("while he writes on and on, nothing waits longer than twenty seconds", is.longest <= 21000 && is.longest > 5000, is.longest);
console.log("\nthe server fails while he writes on:");
const e500 = () => Object.assign(new Error("injected fault"), { status: 500 }), gone = () => new TypeError("Failed to fetch"), d1 = () => Object.assign(new Error("D1's free tier daily row write limit"), { status: 500, usedUp: true });
let f = await trouble(START, 40, e500, A => { A.app.syncForgive(true); A.app.scheduleSync(500); });
eq("forty minutes: the pauses grow to five minutes, and writing does not shorten them", f.tries.length >= 8 && f.tries.length <= 16 && Math.max(...f.tries.slice(1).map((t, i) => t - f.tries[i])) <= 301 && f.tries.at(-1) - f.tries.at(-2) > 290, f.tries);
eq("the internet comes back: it goes out at once, all of it", f.waiting === 1 && f.after <= 2 && f.there, f);
f = await trouble(START, 12, gone); eq("nobody tells it that the server is back: five minutes later at most it has found out", f.after <= 301 && f.there, f);
f = await trouble(Date.UTC(2027, 0, 4, 23, 38), 22, d1); eq("the free amount is used up: every five minutes one try, no page is called unsendable, and right after midnight UTC it goes on", f.tries.length <= 6 && f.stuck === 0 && f.after <= 8 && f.there, f);
Date.now = realNow; console.log("  (" + Math.round((realNow() - t0) / 1000) + " s)");
console.log("\n" + ok + " passed, " + bad + " failed"); process.exitCode = bad ? 1 : 0;
