/* Margin sync — a small Cloudflare Worker over one D1 database (the notes) and,
   if it is connected, one R2 bucket (sound, pictures and files).

   Every request needs the header  x-margin-key: <your secret>  (or the key of somebody you have invited).

   What builds up to b210 use, unchanged:
     POST /push  { records: [ {store,id,updated_at,deleted,device,body}, ... ] }
        -> upserts each, the newer updated_at winning. Returns { ok, now, count }.
     GET  /pull?since=<ms>[&device=<id>]
        -> { now, records:[...] } changed since <since>, without the caller's own.

   Version 2 (MG-04):
     GET  /hello                 { v:2, words, files, used, limit, now }
     GET  /changes?after=&device= everything written after that number, in order.
                                 The server numbers every write itself, so nothing
                                 is missed because a clock was wrong. Its head says
                                 how long ago another device was in use: `other`.
     GET  /index?after=          the list of what is here, without the contents
     POST /get   { keys }        the contents of those
     POST /rows  { device, rows:[{store,id,was,deleted}] } + the contents
                                 (in the envelope below; so are the answers of
                                 /changes, /get and /rows)
                                 writes a row only if it is still the one the
                                 device last saw (`was`). Otherwise nothing is
                                 written and the row as it is comes back, so two
                                 devices can never write over each other unseen.
                                 (was = -1: a piece of something, always written.)
     /files/<name>               sound, pictures, files: see below.
     /tray                       sound and files without a file store, passed from
                                 one device to the other in small pieces: see below.
     POST /words                 what is said into the app, written down: see below.
     /people                     whom the owner has invited: see "people". Each of them has a key of
                                 his own and a closed place of his own ("a shelf"), where all the
                                 paths above answer him from his own database.

   Nothing here ever deletes a note, a row or a file. Only the pieces on the tray
   are taken away, when they have arrived where they were asked for.
   The table looks after itself: the first request after an update adds the one
   column and the small tables that version 2 needs.
   Deploy: see README.md. */

/* Which web pages may read the answers (the door puts the page's own address into the answer, see `forPage`).
   APP in the dashboard: other addresses of the app, with commas between them. Pages on this same computer are for the tests.
   A program that is no web page (the Claude link, a script) says no address and is not held up here: the key decides. */
const APP = "https://sadansaquibkhan.github.io", HERE = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const mayRead = (env, page) => HERE.test(page) || String(env.APP || APP).split(",").some((a) => a.trim() === page);
const CORS = {
  "Access-Control-Allow-Headers": "content-type, x-margin-key",
  "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
  "Access-Control-Max-Age": "86400",             // the browser asks "may I?" once, not before every request
};
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", ...CORS },
  });

/* The envelope of version 2: the length of a small list, the list, and then the
   contents one after the other, just as they are stored. A page is never unpacked
   here: the free plan gives a request ten milliseconds of thinking time. */
const framed = (obj, rows) => {
  const list = JSON.stringify({ ...obj, rows: rows.map(({ body, ...r }) => ({ ...r, n: body.length })) });
  return new Response(list.length + "\n" + list + rows.map((r) => r.body).join(""), { headers: { "content-type": "text/plain; charset=utf-8", ...CORS } });
};
const unframed = (t) => {
  const i = t.slice(0, 12).indexOf("\n"), n = Number(t.slice(0, i));
  if (i < 1 || !(n >= 2)) throw new Error("this request is not in the version 2 envelope");
  const h = JSON.parse(t.slice(i + 1, i + 1 + n));
  let p = i + 1 + n;
  for (const r of h.rows || []) r.body = t.slice(p, (p += Number(r.n) || 0));
  if (p !== t.length) throw new Error("the request arrived incomplete");
  return h;
};

const PAGE_BYTES = 600000;      // the most one answer carries (always at least one row)
const GB = 1073741824;

/* ---- the table, brought up to date once per start of the Worker ----
   Several databases may stand behind one copy of this program: the owner's, and a shelf
   for each member. So a shelf brings a place of its own to remember this in (`once`). */
const ours = {};
function prepare(env) {
  const once = env.once || ours;
  if (!once.ready) once.ready = upgrade(env.DB).catch((e) => { once.ready = null; throw e; });
  return once.ready;
}
async function upgrade(DB) {
  const cols = (await DB.prepare("PRAGMA table_info(records)").all()).results || [];
  if (!cols.length) throw new Error("the table 'records' is missing: run schema.sql once");
  if (!cols.some((c) => c.name === "seq")) {
    try { await DB.prepare("ALTER TABLE records ADD COLUMN seq INTEGER").run(); }
    catch (e) { if (!/duplicate/i.test(String(e && e.message))) throw e; }   // another copy of the Worker was quicker
  }
  await DB.batch([
    DB.prepare("CREATE INDEX IF NOT EXISTS idx_records_seq ON records (seq)"),
    DB.prepare("CREATE TABLE IF NOT EXISTS files (h TEXT PRIMARY KEY, n INTEGER NOT NULL, t TEXT, pieces INTEGER NOT NULL, at INTEGER NOT NULL)"),
    DB.prepare("CREATE TABLE IF NOT EXISTS info (k TEXT PRIMARY KEY, v INTEGER NOT NULL)"),
    DB.prepare("CREATE TABLE IF NOT EXISTS tray (h TEXT NOT NULL, i INTEGER NOT NULL, n INTEGER NOT NULL, at INTEGER NOT NULL, d TEXT NOT NULL, PRIMARY KEY (h, i))"),
    DB.prepare("CREATE TABLE IF NOT EXISTS asks (h TEXT NOT NULL, device TEXT NOT NULL, n INTEGER NOT NULL, need TEXT NOT NULL, at INTEGER NOT NULL, giver TEXT NOT NULL DEFAULT '', PRIMARY KEY (h, device))"),
    DB.prepare("CREATE TABLE IF NOT EXISTS visits (device TEXT PRIMARY KEY, at INTEGER NOT NULL) WITHOUT ROWID"),      // no second list for its key: a visit is one written row
    DB.prepare("UPDATE records SET seq = (SELECT COALESCE(MAX(seq),0) FROM records) + rowid WHERE seq IS NULL"),
  ]);
  /* If this Worker is ever set back to its old code, that code writes rows without
     a number. These two give them one, so nothing written meanwhile is overlooked
     when version 2 returns. It works without them too, hence the quiet catch. */
  try {
    await DB.prepare("CREATE TRIGGER IF NOT EXISTS records_seq_new AFTER INSERT ON records WHEN NEW.seq IS NULL BEGIN UPDATE records SET seq = (SELECT COALESCE(MAX(seq),0)+1 FROM records) WHERE store = NEW.store AND id = NEW.id; END").run();
    await DB.prepare("CREATE TRIGGER IF NOT EXISTS records_seq_upd AFTER UPDATE OF body, updated_at ON records WHEN NEW.seq IS OLD.seq BEGIN UPDATE records SET seq = (SELECT COALESCE(MAX(seq),0)+1 FROM records) WHERE store = NEW.store AND id = NEW.id; END").run();
  } catch (e) {}
}

const NEXT = "(SELECT COALESCE(MAX(seq),0)+1 FROM records)";
const COLS = "store,id,updated_at,deleted,device,body";
const text = (b) => (typeof b === "string" ? b : JSON.stringify(b || {}));

/* The contents of these rows, as many as fit; the rest are named. */
async function fetchRows(DB, keys) {
  if (!keys.length) return { rows: [], rest: [] };
  const at = (sql) => keys.map(([s, i]) => DB.prepare(sql).bind(s, i));
  const sizes = await DB.batch(at("SELECT LENGTH(body) AS n FROM records WHERE store = ? AND id = ?"));
  const take = [], rest = [];
  let sum = 0;
  keys.forEach((k, i) => {
    const r = sizes[i].results && sizes[i].results[0];
    if (!r) return;
    if (!take.length || (!rest.length && sum + r.n <= PAGE_BYTES)) { take.push(k); sum += r.n; } else rest.push(k[0] + "/" + k[1]);
  });
  if (!take.length) return { rows: [], rest };
  const got = await DB.batch(take.map(([s, i]) => DB.prepare(`SELECT ${COLS} FROM records WHERE store = ? AND id = ?`).bind(s, i)));
  return { rows: got.map((g) => g.results && g.results[0]).filter(Boolean), rest };
}
const cut = (k) => { const i = String(k).indexOf("/"); return [String(k).slice(0, i), String(k).slice(i + 1)]; };

/* ---- the door: may this one come in? ----
   The owner's password (a Worker secret) opens his own database, as ever. The key of somebody
   he has invited opens that person's shelf and nothing else. Everybody else stays outside. */
export default {
  async fetch(req, env, ctx) {
    const page = req.headers.get("origin"), ok = page && mayRead(env, page);
    if (req.method === "OPTIONS") return page && !ok ? new Response(null, { status: 403, headers: { "Vary": "Origin" } })
      : new Response(null, { headers: { ...CORS, "Vary": "Origin", ...(page ? { "Access-Control-Allow-Origin": page } : {}) } });
    let r;
    try { r = await door(req, env, ctx || {}); }
    catch (e) { r = json({ error: told(e) }, 500); }
    r = new Response(r.body, r);                    // an answer that comes from a shelf cannot be written on
    r.headers.delete("Access-Control-Allow-Origin");
    if (ok) r.headers.set("Access-Control-Allow-Origin", page);
    r.headers.set("Vary", "Origin");
    return r;
  },
};
async function door(req, env, ctx) {
  const key = req.headers.get("x-margin-key") || "";
  if (!key) return json({ error: "unauthorized" }, 401);                    // nothing was tried, so nothing is counted
  const k = await sha(key), mine = !!env.SYNC_KEY && equal(k, await sha(env.SYNC_KEY));
  /* While somebody is held up, the owner's password takes the same way as any other word: were it quicker, a stopwatch would find it. */
  if (!mine || held.size) {
    const who = await member(env, k);
    if (who) return visit(req, env, ctx, who);
    const from = await address(req, env), pause = from ? await paused(req, env, from) : 0;
    if (pause) return tooMany(pause);
    /* What looks like a member's key is no guess (nobody guesses 32 random bytes): it is the device of somebody whose key was changed or switched off,
       and it goes on asking. Counted, it would shut out everybody else in that house. */
    if (!mine) { const wait = from && !/^[\w-]{43}$/.test(key) ? await wrong(env, from) : 0; return wait ? tooMany(wait) : json({ error: "unauthorized" }, 401); }
  }
  return /^\/people(\/|$)/.test(new URL(req.url).pathname) ? people(req, env) : answer(req, env);
}
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const sha = async (t) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
/* two names of the same length, compared to the end whatever they are: how long it takes tells nothing */
const equal = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
/* What may be said about a fault. What the engine says about an unreadable question quotes from it, and that could be a line of a note. */
const told = (e) => (e instanceof SyntaxError ? "this request cannot be read" : String((e && e.message) || e).slice(0, 200));

/* ---- people: who has been invited, and which room is whose ----
   One small table in the owner's database, made when he opens the window "People" for the first time.
   Of a key only its SHA-256 is kept (a key is 32 random bytes, so nobody finds it from that);
   the key itself is shown once, in the link he sends. */
const PEOPLE = "CREATE TABLE IF NOT EXISTS people (n INTEGER PRIMARY KEY, name TEXT NOT NULL, k TEXT UNIQUE NOT NULL, room TEXT NOT NULL, at INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0, off INTEGER NOT NULL DEFAULT 0, mb INTEGER NOT NULL DEFAULT 300, size INTEGER NOT NULL DEFAULT 0, gone INTEGER NOT NULL DEFAULT 0)";      // gone: since when somebody wants to be deleted
const FRESH = 60000, SEEN = 600000;                 // how long the door believes what it has looked up; how often it writes down that somebody was here
const met = new Map();                              // hash of a key -> { t, who }, so that not every question asks the table first
async function member(env, k) {
  if (!env.SHELF) return null;
  const m = met.get(k), now = Date.now();
  if (m && now - m.t < FRESH) return m.who;
  let who = null;
  const look = () => env.DB.prepare("SELECT n, name, room, mb, seen, gone FROM people WHERE k = ? AND off = 0").bind(k).first();
  try { who = await look(); }
  catch (e) {
    if (noGone(e)) { await addGone(env.DB); who = await look(); }
    else if (!/no such table/i.test(String(e && e.message))) throw e;                            // nobody has been invited yet
  }
  if (met.size > 500) met.clear();
  met.set(k, { t: now, who });
  return who;
}
/* "Delete my account", asked for by the member himself (the app asks him twice). It only marks: from now on nothing is copied, and for
   thirty days one tap brings everything back. Then the shelf empties itself (its own alarm, see Shelf); the notes on his devices are his and stay.
     GET  /account                      { name, gone, until }
     POST /account { leave: true|false } the same                                        */
const THINK = 30 * 86400000;
/* A table that the server of b247 has made has no column `gone` yet: it gets one the first time it is missed. */
const noGone = (e) => /no such column|has no column/i.test(String(e && e.message));
const addGone = (DB) => DB.prepare("ALTER TABLE people ADD COLUMN gone INTEGER NOT NULL DEFAULT 0").run().catch((e) => { if (!/duplicate column/i.test(String(e && e.message))) throw e; });
/* The thirty days and one more are over: the shelf has emptied itself (it is told once more, should its alarm have been lost), and then the name in the owner's table goes too.
   Only the number stays used, so that nobody else ever gets it. Looked at when the owner opens "People". */
async function forgotten(env, now) {
  const l = (await env.DB.prepare("SELECT n, room, gone FROM people WHERE gone > 0 AND gone <= ? AND room <> ''").bind(now - THINK - 86400000).all()).results || [];
  for (const p of l) {
    try { if (!(await env.SHELF.get(env.SHELF.idFromName(p.room)).fetch(new Request("https://shelf/", { headers: { [EMPTY]: String(p.gone + THINK) } }))).ok) continue; }
    catch (e) { continue; }                                                                       // not now: then the next time
    await env.DB.prepare("UPDATE people SET name = '', k = ?, room = '', off = 1, size = 0 WHERE n = ?").bind("x:" + hex(random(16)), p.n).run();
  }
  if (l.length) met.clear();
}
async function account(req, env, who) {
  if (req.method === "POST") {
    let in_ = null; try { in_ = await req.json(); } catch (e) {}
    if (!in_ || typeof in_.leave !== "boolean") return json({ error: "this request cannot be read" }, 400);
    if (who.gone && who.gone + THINK <= Date.now()) return json({ error: "this account is deleted", gone: who.gone }, 410);
    const gone = in_.leave ? who.gone || Date.now() : 0;
    /* the shelf first: is it not told, nothing is marked, and nothing is emptied while the door says "come in" */
    const r = await env.SHELF.get(env.SHELF.idFromName(who.room)).fetch(new Request("https://shelf/", { headers: { [EMPTY]: String(gone ? gone + THINK : 0) } }));
    if (!r.ok) return json({ error: "that did not work, nothing was changed" }, 503);
    await env.DB.prepare("UPDATE people SET gone = ? WHERE n = ?").bind(gone, who.n).run();
    who.gone = gone; met.clear();
  }
  return json({ name: who.name, gone: who.gone || 0, until: who.gone ? who.gone + THINK : 0 });
}
async function visit(req, env, ctx, who) {
  if (new URL(req.url).pathname === "/account") return account(req, env, who);
  if (who.gone) return json({ error: "this account is deleted", gone: who.gone, until: who.gone + THINK }, 410);
  const h = new Headers(req.headers);
  h.delete("x-margin-key"); h.delete(EMPTY);
  h.set(WHO, encodeURIComponent(JSON.stringify({ n: who.n, name: who.name, mb: who.mb })));      // whatever came under this name from outside is gone
  const r = await env.SHELF.get(env.SHELF.idFromName(who.room)).fetch(new Request(req, { headers: h }));
  const now = Date.now(), size = Number(r.headers.get(WEIGHT)) || 0, out = new Response(r.body, r);
  out.headers.delete(WEIGHT);
  if (now - who.seen > SEEN) {
    who.seen = now;
    const note = env.DB.prepare("UPDATE people SET seen = ?, size = ? WHERE n = ?").bind(now, size, who.n).run().catch(() => {});
    if (ctx.waitUntil) ctx.waitUntil(note); else await note;
  }
  return out;
}
/* Only for the owner. Nothing here takes a shelf away: "off" closes the door, and "on" opens it to the same shelf. */
async function people(req, env) {
  const DB = env.DB, path = new URL(req.url).pathname, now = Date.now();
  if (!env.SHELF) return json({ error: "this server has no room for other people yet" }, 501);
  await DB.prepare(PEOPLE).run();
  if (path === "/people" && req.method === "GET") {
    const list = async () => { await forgotten(env, now); return DB.prepare("SELECT n, name, at, seen, off, mb, size, gone FROM people WHERE room <> '' ORDER BY n").all(); };
    let l; try { l = await list(); } catch (e) { if (!noGone(e)) throw e; await addGone(DB); l = await list(); }
    return json({ now, people: l.results || [] });
  }
  const m = /^\/people(?:\/(\d{1,9}))?$/.exec(path);
  if (!m || req.method !== "POST") return json({ error: "not found" }, 404);
  let in_;
  try { in_ = await req.json(); } catch (e) {}
  if (!in_ || typeof in_ !== "object") return json({ error: "this request cannot be read" }, 400);
  const name = typeof in_.name === "string" ? [...in_.name.replace(/[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim()].slice(0, 60).join("") : "";
  const newKey = async () => { const key = btoa(String.fromCharCode(...random(32))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); return { key, k: await sha(key) }; };
  if (!m[1]) {
    if (!name) return json({ error: "a name is missing" }, 400);
    if ((await DB.prepare("SELECT COUNT(*) AS c FROM people").first("c")) >= MOST) return json({ error: "no more than " + MOST + " people" }, 409);
    const { key, k } = await newKey();
    const r = await DB.prepare("INSERT INTO people (name, k, room, at) VALUES (?,?,?,?) RETURNING n").bind(name, k, "p-" + hex(random(16)), now).first();
    return json({ n: r.n, name, key });
  }
  const n = Number(m[1]), p = await DB.prepare("SELECT n, name, off FROM people WHERE n = ? AND room <> ''").bind(n).first();
  if (!p) return json({ error: "not found" }, 404);
  met.clear();
  const out = { n, name: p.name, off: !!p.off };
  if ("name" in in_) { if (!name) return json({ error: "a name is missing" }, 400); await DB.prepare("UPDATE people SET name = ? WHERE n = ?").bind(name, n).run(); out.name = name; }
  if (typeof in_.off === "boolean") { await DB.prepare("UPDATE people SET off = ? WHERE n = ?").bind(in_.off ? 1 : 0, n).run(); out.off = in_.off; }
  if (Number.isInteger(in_.mb) && in_.mb >= 1 && in_.mb <= 900) { await DB.prepare("UPDATE people SET mb = ? WHERE n = ?").bind(in_.mb, n).run(); out.mb = in_.mb; }
  if (in_.newkey === true) { const { key, k } = await newKey(); await DB.prepare("UPDATE people SET k = ? WHERE n = ?").bind(k, n).run(); out.key = key; }
  met.clear();                                      // here at once; another copy of this program finds out within a minute
  return json(out);
}
const MOST = 100;

/* ---- wrong keys ----
   Ten wrong ones from one address are forgiven. Then a pause of a minute, and with every further
   wrong one twice as long, up to a day; a day without one, and it is forgotten. While the pause lasts
   nothing from that address is looked at, so guessing goes no faster. Two are never held up by somebody
   else's guessing in the same house: a member, whose key is too long to be guessed and is looked up first,
   and a device of the owner that was let in before: it was given a number then (`pass`, in /hello) and shows
   it with its questions. The number opens nothing, it only means that its password is looked at.
   The address itself is written down nowhere, only a number worked out from it and the password. */
const TRIES = "CREATE TABLE IF NOT EXISTS tries (a TEXT PRIMARY KEY, n INTEGER NOT NULL, at INTEGER NOT NULL, until INTEGER NOT NULL DEFAULT 0)";
const FORGIVEN = 10, held = new Map();              // address -> until when; what this copy of the program knows, so that a pause costs the database nothing
async function address(req, env) {
  const a = house(req.headers.get("cf-connecting-ip") || "");
  if (!a) return "";
  return (await sha(String(env.SYNC_KEY) + "|" + a)).slice(0, 24);
}
/* One house has a whole street of the new kind of addresses (2001:db8:0:1:…): its first four numbers count, also where noughts are left out ("::"). */
function house(ip) {
  const old = /\d+\.\d+\.\d+\.\d+$/.exec(ip); if (old || !ip.includes(":")) return old ? old[0] : ip;
  const [a, b] = ip.toLowerCase().split("::"), l = a ? a.split(":") : [], r = b ? b.split(":") : [];
  if (b != null) while (l.length + r.length < 8) l.push("0");
  const g = l.concat(r), x = parseInt(g[6], 16), y = parseInt(g[7], 16);
  if (g[5] === "ffff" && !g.slice(0, 5).some((z) => parseInt(z, 16))) return [x >> 8, x & 255, y >> 8, y & 255].join(".");      // an old address in the clothes of a new one
  return g.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":");
}
async function paused(req, env, from) {
  const until = held.get(from) || 0, now = Date.now();
  if (until <= now) return 0;
  const pass = Number(new URL(req.url).searchParams.get("pass")) || 0;
  if (pass) try { if ((await env.DB.prepare("SELECT v FROM info WHERE k = 'pass'").first("v")) === pass) return 0; } catch (e) {}
  return until - now;
}
async function wrong(env, from) {
  const now = Date.now(), DAY1 = 86400000;
  const add = () => env.DB.prepare("INSERT INTO tries (a,n,at) VALUES (?1,1,?2) ON CONFLICT(a) DO UPDATE SET n = CASE WHEN at < ?2 - 86400000 AND until < ?2 THEN 1 WHEN until > ?2 THEN n ELSE n + 1 END, at = ?2 RETURNING n, until").bind(from, now).first();
  let r;
  try { r = await add(); }
  catch (e) { if (!/no such table/i.test(String(e && e.message))) throw e; await env.DB.prepare(TRIES).run(); r = await add(); }
  let until = r.until;
  if (until <= now) {
    if (r.n <= FORGIVEN) return 0;
    until = now + Math.min(DAY1, 60000 * 2 ** Math.min(20, r.n - FORGIVEN - 1));
    await env.DB.prepare("UPDATE tries SET until = ? WHERE a = ?").bind(until, from).run();
    if (r.n === FORGIVEN + 1 || now % 32 === 0) await env.DB.prepare("DELETE FROM tries WHERE at < ?").bind(now - 7 * DAY1).run();      // old ones, so that the table stays small
  }
  if (held.size > 2000) held.clear();
  held.set(from, until);
  return until - now;
}
const tooMany = (ms) => { const wait = Math.max(1, Math.ceil(ms / 1000)), r = json({ error: "too many wrong tries", wait }, 429); r.headers.set("retry-after", String(wait)); return r; };
/* the number a device of the owner is given when it was let in */
async function passOf(env) {
  const look = () => env.DB.prepare("SELECT v FROM info WHERE k = 'pass'").first("v");
  let v = await look();
  /* written once and never again: a greeting must not fail because the free writing of the day is used up */
  if (!v) try { await env.DB.prepare("INSERT INTO info (k,v) VALUES ('pass',?) ON CONFLICT(k) DO NOTHING").bind(Number(BigInt("0x" + hex(random(6))) + 1n)).run(); v = await look(); } catch (e) {}
  return v || 0;
}

/* ---- behind the door: every answer, over the table it is given (env.DB) ----
   It asks nobody who they are, so only the door may call it. (Its lines keep the
   place they had inside `fetch`, so that changes made elsewhere still merge.) */
async function answer(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;
    const now = Date.now();
    const arg = (k) => Number(url.searchParams.get(k) || 0) || 0;

    try {
      const must = Math.max(oldest(env), path === "/hello" || path === "/pull" || path === "/push" ? await needOf(env) : 0);
      if (must && (path === "/hello" ? arg("app") < must : must > 210 && path === "/pull")) return tooOld(must);
      if (path === "/words" && req.method === "POST") return await words(req, env);       // needs no table

      /* ---------------- builds up to b210 ---------------- */
      if (path === "/pull" && req.method === "GET") {
        const since = arg("since");
        const device = url.searchParams.get("device") || "";
        // rows changed since the cursor; skip the caller's own echoes
        const q = device
          ? env.DB.prepare(
              "SELECT store,id,updated_at,deleted,device,body FROM records WHERE updated_at > ? AND (device IS NULL OR device <> ?) ORDER BY updated_at ASC LIMIT 5000"
            ).bind(since, device)
          : env.DB.prepare(
              "SELECT store,id,updated_at,deleted,device,body FROM records WHERE updated_at > ? ORDER BY updated_at ASC LIMIT 5000"
            ).bind(since);
        const { results } = await q.all();
        return json({ now, records: results || [] });
      }

      if (path === "/push" && req.method === "POST") {
        await prepare(env);
        const in_ = await req.json();
        const recs = Array.isArray(in_ && in_.records) ? in_.records : [];
        /* every build says over this way how far it has come (syncSeen:); notes come over it only from the builds up to b210 */
        if (must > 210 && recs.some((r) => r && !(r.store === "meta" && /^syncSeen:/.test(String(r.id))))) return tooOld(must);
        // last-writer-wins: only overwrite if the incoming row is newer
        const stmt = env.DB.prepare(
          `INSERT INTO records (store,id,updated_at,deleted,device,body,seq)
           VALUES (?,?,?,?,?,?,${NEXT})
           ON CONFLICT(store,id) DO UPDATE SET
             updated_at=excluded.updated_at,
             deleted=excluded.deleted,
             device=excluded.device,
             body=excluded.body,
             seq=excluded.seq
           WHERE excluded.updated_at > records.updated_at`
        );
        const batch = [];
        for (const r of recs) {
          if (!r || !r.store || !r.id) continue;
          batch.push(
            stmt.bind(String(r.store), String(r.id), Number(r.updated_at) || 0, r.deleted ? 1 : 0, r.device || null, text(r.body))
          );
        }
        if (await full(env, recs, "", (r, at) => (Number(r.updated_at) || 0) > at)) return tooFull();
        if (batch.length) await env.DB.batch(batch);
        return json({ ok: true, now, count: batch.length });
      }

      if (path === "/") return json({ ok: true, service: "margin-sync", now });

      /* ---------------- version 2 ---------------- */
      await prepare(env);

      if (path === "/hello") {
        const u = await env.DB.prepare("SELECT v FROM info WHERE k = 'used'").all();
        /* "from now on something lies here that a build before `min` cannot read" (b252): written down for these notes, never lowered. Only a build that can read it may say so. */
        const min = Math.floor(arg("min")); let need = must;
        if (min > need && min < 100000 && arg("app") >= min) { await env.DB.prepare("INSERT INTO info (k,v) VALUES ('oldest',?) ON CONFLICT(k) DO UPDATE SET v = MAX(v, excluded.v)").bind(min).run(); need = min; }
        return json({ ok: true, v: 2, now, ...(need ? { oldest: need } : {}), words: !!env.AI, files: !!env.FILES, tray: true, used: (u.results && u.results[0] && u.results[0].v) || 0, limit: room(env), size: (u.meta && u.meta.size_after) || 0,
          ...(env.member ? { owner: false, ...env.member } : { owner: true, people: !!env.SHELF, pass: await passOf(env) }) });
      }

      /* `other`: how many milliseconds ago another device was in use here (-1: never). With nobody at the other end a device asks less often:
         the free plan gives 100,000 requests a day. A device that is hidden, or lies there untouched, says rest=1 and does not count.
         A visit is written down once a minute at most, because 100,000 written rows a day is all there is too.
         The same words may come as a POST: then the address stays the same, and the browser need not ask "may I?" anew for each number. */
      if (path === "/changes" && (req.method === "GET" || req.method === "POST")) {
        const q = req.method === "POST" ? new URLSearchParams(await req.text()) : url.searchParams;
        const after = Number(q.get("after")) || 0, device = q.get("device") || "", here = device && !q.get("rest");
        // first only the sizes, so that an answer never grows beyond what the Worker can carry
        // and, in the same breath, the tray: does another device ask for a recording just now, and does something lie there for this one?
        const look = [
          env.DB.prepare("SELECT seq, device, LENGTH(body) AS n FROM records WHERE seq > ? ORDER BY seq ASC LIMIT 500").bind(after),
          env.DB.prepare("SELECT (SELECT COUNT(*) FROM asks WHERE device <> ? AND giver = '' AND at > ?) AS k, EXISTS (SELECT 1 FROM tray WHERE h IN (SELECT h FROM asks WHERE device = ?)) AS here, (SELECT MAX(at) FROM visits WHERE device <> ?) AS seen").bind(device, now - 660000, device, device),
        ];
        const visit = env.DB.prepare("INSERT INTO visits (device, at) VALUES (?, ?) ON CONFLICT(device) DO UPDATE SET at = excluded.at WHERE excluded.at >= visits.at + 60000").bind(device, now);
        let got;
        try { got = await env.DB.batch(here ? [...look, visit] : look); }
        catch (e) { if (!here) throw e; got = await env.DB.batch(look); }       // the day's free writing is used up: reading goes on
        const [{ results: list }, { results: [wish] }] = got;
        let next = after, sum = 0, any = false, full = false;
        for (const r of list || []) {
          const own = device && r.device === device;
          if (!own && any && sum + r.n > PAGE_BYTES) { full = true; break; }
          if (!own) { sum += r.n; any = true; }
          next = r.seq;
        }
        const rows = any
          ? (await env.DB.prepare(`SELECT ${COLS} FROM records WHERE seq > ? AND seq <= ? AND (device IS NULL OR device <> ?) ORDER BY seq ASC`).bind(after, next, device).all()).results
          : [];
        const said = framed({ now, next, more: full || (list || []).length === 500, asks: wish.k || 0, here: wish.here || 0, other: wish.seen == null ? -1 : Math.max(0, now - wish.seen) }, rows || []);
        said.headers.set("cache-control", "no-store");
        return said;
      }

      if (path === "/index" && req.method === "GET") {
        const { results } = await env.DB.prepare("SELECT store,id,updated_at,device,seq FROM records WHERE seq > ? ORDER BY seq ASC LIMIT 5000").bind(arg("after")).all();
        const l = results || [];
        return json({ now, list: l.map((r) => [r.store, r.id, r.updated_at, r.device]), next: l.length ? l[l.length - 1].seq : arg("after"), more: l.length === 5000 });
      }

      if (path === "/get" && req.method === "POST") {
        const in_ = await req.json();
        const got = await fetchRows(env.DB, (Array.isArray(in_ && in_.keys) ? in_.keys : []).slice(0, 100).map(cut));
        return framed({ now, rest: got.rest }, got.rows);
      }

      if (path === "/rows" && req.method === "POST") {
        const in_ = unframed(await req.text());
        const rows = (in_.rows || []).filter((r) => r && r.store && r.id && r.body);
        if (await full(env, rows, in_.device, (r, at) => Number(r.was) === -1 || (Number(r.was) || 0) === at)) return tooFull();
        const stmt = env.DB.prepare(
          `INSERT INTO records (store,id,updated_at,deleted,device,body,seq)
           VALUES (?1,?2,?3,?4,?5,?6,${NEXT})
           ON CONFLICT(store,id) DO UPDATE SET
             updated_at=excluded.updated_at, deleted=excluded.deleted,
             device=excluded.device, body=excluded.body, seq=excluded.seq
           WHERE records.updated_at = ?7 OR ?7 = -1
           RETURNING store,id,updated_at`
        );
        const done = rows.length
          ? await env.DB.batch(rows.map((r) => {
              const was = Number(r.was) || 0;
              return stmt.bind(String(r.store), String(r.id), Math.max(now, was + 1), r.deleted ? 1 : 0, in_.device || null, text(r.body), was);
            }))
          : [];
        const took = [], no = [];
        rows.forEach((r, i) => {
          const t = done[i].results && done[i].results[0];
          if (t) took.push([t.store, t.id, t.updated_at]); else no.push([String(r.store), String(r.id)]);
        });
        const back = await fetchRows(env.DB, no);
        return framed({ ok: true, now, took, again: back.rest }, back.rows);       // the rows it would not write over, as they are
      }

      if (path.startsWith("/files/")) return await files(req, env, path.slice(7), url, now);
      if (path === "/tray" || path.startsWith("/tray/")) return await tray(req, env, path.slice(6), now);

      return json({ error: "not found" }, 404);
    } catch (e) {
      return json({ error: told(e) }, 500);
    }
}

/* A member's shelf is full. A row that takes no more room than the one it replaces always goes in, or he could never make room again.
   And his words come first: a little more goes in for a while, up to a tenth above the limit, then only some lines, and in the end the few
   letters by which a page grows when it is put into the trash. Pictures and long pages wait on his device.
   Counted is what will really be written, row by row: nobody gets room for something he only says he gives back. */
const over = (env) => (env.member ? env.DB.size() / (env.member.mb * 1048576) : 0);
const letters = (t) => t.length - (t.match(/[\ud800-\udbff][\udc00-\udfff]/g) || []).length;      // as SQLite counts them: a small picture 😀 is one, not two
async function full(env, rows, device, takes) {
  const o = over(env), l = rows.filter((r) => r && r.store && r.id), seen = new Set();
  if (o <= 1 || !l.length) return false;
  let more = 0;
  for (let i = 0; i < l.length; i += 90) {
    const had = await env.DB.batch(l.slice(i, i + 90).map((r) => env.DB.prepare("SELECT LENGTH(body) + LENGTH(COALESCE(device,'')) AS n, updated_at AS u FROM records WHERE store = ? AND id = ?").bind(String(r.store), String(r.id))));
    had.forEach((g, q) => {
      const r = l[i + q], k = r.store + "/" + r.id, h = g.results[0], n = letters(text(r.body)) + letters(String(device || r.device || ""));
      if (!h || seen.has(k)) more += n + k.length; else if (takes(r, h.u)) more += Math.max(0, n - h.n);
      seen.add(k);
    });
  }
  return more > (o <= 1.1 ? 20000 : o <= 1.25 ? 2000 : o <= 1.5 ? 200 : 0);
}
/* ---- an app that is too old (31 Dec 2026) ----
   One day something will be stored in a way that an older Margin would damage by handing it on. Then OLDEST goes up to the first build that knows it (here, or as the
   variable OLDEST_APP in the dashboard), and every older one is told to update before it copies anything. Nothing is lost by it: such a device keeps its notes and what it
   has not sent yet. A build says its number in /hello since b251; one that says none is older. 0: every build may copy. */
const OLDEST = 0;
const oldest = (env) => Math.max(OLDEST, Number(env.OLDEST_APP) || 0);
/* ... and the same for one person's notes alone, as his own devices have asked for it (/hello?min=) */
const needOf = async (env) => { try { return Number(await env.DB.prepare("SELECT v FROM info WHERE k = 'oldest'").first("v")) || 0; } catch (e) { if (!/no such table/i.test(String(e && e.message))) throw e; return 0; } };
const tooOld = (n) => json({ error: "this Margin is too old for your notes on the server. Close it and open it again: the new one comes by itself. Nothing is lost", needs: n }, 426);
const tooFull = () => json({ error: "the room for your notes on the server is full", full: true }, 507);

/* ---------------- speech, written down (b231) ----------------
     POST /words   {"lang":"en","before":"the words so far","vad":true}   one line
                   <the sound as base64>                                  the rest
        -> { text }
   The speech model is Whisper, on this same Cloudflare account ("Workers AI", the
   binding AI in wrangler.toml). Neither the sound nor the words are kept here.
   The free plan gives 10,000 "neurons" a day, about three and a half hours of
   speaking. When they are used up the answer is 429 and `until` (midnight UTC);
   on the free plan nothing is ever charged.
   The sound comes as base64 already and is handed on as it is: to pack it here
   would take more than the ten milliseconds a free request may think. */
const EARS = "@cf/openai/whisper-large-v3-turbo";
async function words(req, env) {
  if (!env.AI) return json({ error: "this server has no speech model" }, 501);
  const t = await req.text(), i = t.slice(0, 3000).indexOf("\n");
  if (i < 2) return json({ error: "the first line is missing" }, 400);
  let h;
  try { h = JSON.parse(t.slice(0, i)); } catch (e) { return json({ error: "the first line cannot be read" }, 400); }
  const sound = t.slice(i + 1);
  if (!sound) return json({ text: "" });
  if (sound.length > 4000000) return json({ error: "too long for one request" }, 413);
  const ask = { audio: sound, task: "transcribe" };
  if (/^[a-z]{2}$/.test(h.lang || "")) ask.language = h.lang;
  if (h.before) ask.initial_prompt = String(h.before).slice(-400);
  if (h.vad) ask.vad_filter = true;
  const until = Math.floor(Date.now() / 864e5 + 1) * 864e5;
  const long = env.member ? seconds(sound) : 0;
  if (long && !(await share(env, long, until))) return json({ error: "your share of speech for today is used up", until }, 429);
  try {
    const r = await env.AI.run(EARS, ask), real = Math.ceil(Number(r && r.transcription_info && r.transcription_info.duration) || 0);
    if (long && real > long) await env.DB.prepare("UPDATE info SET v = v + ? WHERE k = ?").bind(real - long, "words:" + until).run();
    return json({ text: String((r && r.text) || "").trim() });
  } catch (e) {
    const m = String((e && e.message) || e);
    if (/neurons|daily free|free allocation/i.test(m)) return json({ error: "the free amount for today is used up", until }, 429);
    return json({ error: m }, 503);
  }
}

/* The free amount is one for all, so each member has twenty minutes of it a day. How long a piece of sound is,
   its own head says (WAV, that is what the app sends: so many samples a second, so many bytes each). Another kind can be packed
   very small, so it is taken for the longest it can be; and what the model says afterwards counts if it was longer. */
const SHARE = 1200;
function seconds(b64) {
  const bytes = b64.length * 0.75;
  try {
    const h = atob(b64.slice(0, 48)), at = (i, n) => { let r = 0; while (n--) r = r * 256 + h.charCodeAt(i + n); return r; };
    if (h.slice(0, 4) === "RIFF" && at(20, 2) === 1) { const r = at(24, 4) * at(22, 2) * at(34, 2) / 8; if (r >= 8000 && r <= 200000) return Math.max(1, Math.ceil((bytes - 44) / r)); }
  } catch (e) {}
  return Math.max(1, Math.ceil(bytes / 750));
}
async function share(env, s, until) {
  await prepare(env);
  const r = await env.DB.batch([
    env.DB.prepare("DELETE FROM info WHERE k LIKE 'words:%' AND k <> ?").bind("words:" + until),
    env.DB.prepare("INSERT INTO info (k,v) SELECT ?1, 0 WHERE NOT EXISTS (SELECT 1 FROM info WHERE k = ?1)").bind("words:" + until),
    env.DB.prepare("UPDATE info SET v = v + ?2 WHERE k = ?1 AND v + ?2 <= ?3 RETURNING v").bind("words:" + until, s, SHARE),
  ]);
  return !!(r[2].results && r[2].results[0]);
}

/* ---------------- the tray (b244) ----------------
   For recordings and files when no file store is connected. There is little room
   here (the free plan gives this database 500 MB, and the notes need it), so none
   of them stays: a device says which file it misses and which pieces of it; a
   device that has the file puts some of them down; the first one collects them and
   then asks for fewer; what nobody asks for any more is taken away. The file itself
   stays on the device that made it.
   A new recording is put ready at once, for the devices that will come (`ahead`): he
   records on the tablet, shuts it, and opens the laptop. That is an ask too, only
   that the giver has written it down (`giver`). It lives four days, and may fill
   three quarters of the tray; the other device takes it over, or says no.
     POST /tray  { device, want: [ {h, n, need: "0-4,7"} ],      what this device misses now
                   ahead: [ {h, n, to: [device]} ], no: [h] }
          ->     { here: [[h, i]], ready: [h], asks: [ {h, n, need, has, seen, early} ], room, early }
                 here: pieces that lie ready for it. ready: put ready for it, and it has not
                 asked yet. asks: what the others miss. room, early: how much may be put
                 down for those who ask, and for those who will.
     PUT  /tray/<h>/<i>   one piece of half a megabyte, as base64.
                          507: no room just now. 410: nobody asks for it any more.
     GET  /tray/<h>/<i>   the same text again */
const TRAY_PIECE = 524288, DAY = 86400000, MB = 1048576;
const spans = (t) => {
  const out = new Set();
  for (const m of String(t || "").matchAll(/(\d{1,5})(?:-(\d{1,5}))?/g)) for (let i = +m[1], z = Math.min(m[2] == null ? i : +m[2], i + 20000); i <= z; i++) out.add(i);
  return out;
};
const spanned = (set) => {
  const l = [...set].sort((a, b) => a - b), out = [];
  for (let i = 0; i < l.length; i++) { const a = l[i]; while (l[i + 1] === l[i] + 1) i++; out.push(l[i] > a ? a + "-" + l[i] : String(a)); }
  return out.join(",");
};
/* How many bytes more may lie here. `size` is what the whole database weighs: near the end of the free 500 MB the notes come first,
   and sound goes through in small steps only. */
const trayLeft = (most, used, size) => Math.max(0, Math.min(most - used, Math.max(440 * MB - size, 12 * MB - used)));
async function tray(req, env, rest, now) {
  const DB = env.DB, most = Math.min(Number(env.TRAY_MB) || 100, env.member ? env.member.mb / 3 : Infinity) * MB, soon = Math.floor(most * 0.75);
  const rows = async (q) => (await q.all()).results || [], sizeOf = (r) => Number(r && r.meta && r.meta.size_after) || 0, name = (h) => /^[0-9a-f]{64}$/.test(h);
  if (!rest) {
    if (req.method !== "POST") return json({ error: "not found" }, 404);
    const in_ = await req.json(), me = String(in_.device || "").slice(0, 80), want = new Map(), list = (l, n) => (Array.isArray(l) ? l : []).slice(0, n);
    if (!me) return json({ error: "which device?" }, 400);
    for (const w of list(in_.want, 8)) if (w && name(w.h) && Number(w.n) > 0 && spans(w.need).size) want.set(w.h, { n: Number(w.n), need: spanned(spans(w.need)) });
    const no = new Set(list(in_.no, 40)), old = (a) => a.at < now - (a.giver ? 4 : 14) * DAY, ALL = "SELECT h,device,n,need,at,giver FROM asks";
    let asks = await rows(DB.prepare(ALL));
    /* a member's questions, too, take room: some hundred at once are more than anybody has files on their way */
    if (env.member && want.size + list(in_.ahead, 4).length && (asks.length > 400 || (over(env) > 1 && JSON.stringify([...want.values()]).length > 4000))) return tooFull();
    const todo = [], PUTDOWN = "INSERT INTO asks (h,device,n,need,at,giver) VALUES (?,?,?,?,?,?) ON CONFLICT(h,device) DO ";
    if (asks.some(old)) todo.push(DB.prepare("DELETE FROM asks WHERE at < ? OR (giver <> '' AND at < ?)").bind(now - 14 * DAY, now - 4 * DAY));
    asks = asks.filter((a) => !old(a));
    /* written down only when something is different: a device asks every few seconds while a file is on its way */
    const done = asks.filter((a) => a.device === me && !want.has(a.h) && (!a.giver || no.has(a.h))).map((a) => a.h).slice(0, 80);
    if (done.length) todo.push(DB.prepare("DELETE FROM asks WHERE device = ? AND h IN (" + done.map(() => "?").join(",") + ")").bind(me, ...done));
    for (const [h, w] of want) { const a = asks.find((x) => x.h === h && x.device === me); if (!a || a.giver || a.need !== w.need || a.at < now - 600000) todo.push(DB.prepare(PUTDOWN + "UPDATE SET n=excluded.n, need=excluded.need, at=excluded.at, giver=''").bind(h, me, w.n, w.need, now, "")); }
    for (const f of list(in_.ahead, 4)) if (f && name(f.h) && Number(f.n) > 0) for (const d of list(f.to, 4)) {
      const id = String(d || "").slice(0, 80); if (!id || id === me || asks.some((a) => a.h === f.h && a.device === id)) continue;
      todo.push(DB.prepare(PUTDOWN + "NOTHING").bind(f.h, id, Number(f.n), spanned(spans("0-" + (Math.ceil(Number(f.n) / TRAY_PIECE) - 1))), now, me));
    }
    if (todo.length) { await DB.batch(todo); asks = await rows(DB.prepare(ALL)); }
    const need = new Map(), has = new Map(), gone = new Map(), lie = await DB.prepare("SELECT h,i,n FROM tray").all();
    for (const a of asks) { const s = need.get(a.h) || new Set(); for (const i of spans(a.need)) s.add(i); need.set(a.h, s); }
    let used = 0;
    for (const p of lie.results || []) {
      const keep = need.has(p.h) && need.get(p.h).has(p.i), m = keep ? has : gone;
      if (!m.has(p.h)) m.set(p.h, new Set()); m.get(p.h).add(p.i); if (keep) used += p.n;
    }
    if (gone.size) await DB.batch([...gone].slice(0, 20).map(([h, s]) => DB.prepare("DELETE FROM tray WHERE h = ? AND i IN (" + [...s].map(Number).join(",") + ")").bind(h)));
    const here = [], others = [], ready = [];
    for (const [h, w] of want) for (const i of spans(w.need)) if (has.has(h) && has.get(h).has(i)) here.push([h, i]);
    for (const a of asks) if (a.device !== me) others.push({ h: a.h, n: a.n, need: a.need, has: spanned(has.get(a.h) || new Set()), seen: a.at, early: a.giver ? 1 : 0 }); else if (!want.has(a.h)) ready.push(a.h);
    return json({ now, here, ready, asks: others, room: trayLeft(most, used, sizeOf(lie)), early: trayLeft(soon, used, sizeOf(lie)) });
  }
  const m = /^([0-9a-f]{64})\/(\d{1,5})$/.exec(rest);
  if (!m) return json({ error: "not a piece" }, 400);
  const h = m[1], i = Number(m[2]);
  if (req.method === "GET") {
    const r = (await rows(DB.prepare("SELECT d FROM tray WHERE h = ? AND i = ?").bind(h, i)))[0];
    return r ? new Response(r.d, { headers: { "content-type": "text/plain", "cache-control": "no-store", ...CORS } }) : json({ error: "this piece is not here yet" }, 404);
  }
  if (req.method === "PUT") {
    const d = await req.text();
    if (!d || d.length > TRAY_PIECE * 1.34 + 8) return json({ error: "a piece is at most half a megabyte" }, 413);
    if (over(env) > 1) return tooFull();
    const [a, u] = await DB.batch([DB.prepare("SELECT need, giver FROM asks WHERE h = ?").bind(h), DB.prepare("SELECT COALESCE(SUM(n),0) AS u FROM tray")]);
    const who = (a.results || []).filter((x) => spans(x.need).has(i));
    if (!who.length) return json({ error: "nobody asks for this piece any more" }, 410);
    if (d.length > trayLeft(who.some((x) => !x.giver) ? most : soon, Number(u.results[0].u), sizeOf(u))) return json({ error: "the tray is full just now" }, 507);
    await DB.prepare("INSERT INTO tray (h,i,n,at,d) VALUES (?,?,?,?,?) ON CONFLICT(h,i) DO UPDATE SET n=excluded.n, at=excluded.at, d=excluded.d").bind(h, i, d.length, now, d).run();
    return json({ ok: true, now });
  }
  return json({ error: "not found" }, 404);
}

/* ---------------- the file store ----------------
   A file's name is worked out from its contents, and it lies in the bucket in
   pieces of one megabyte:  f/<name>/0, f/<name>/1, ...
     GET  /files/<name>?n=<bytes>   { done } or { have:[0,1,4] }, so that sending can
                                    go on where it was broken off
     PUT  /files/<name>/<i>         one piece
     POST /files/<name> {n,t,pieces}  all sent: checked, and written in the list
     GET  /files/<name>/<i>         one piece back
   It stops by itself before the free 10 GB are used up (FILES_LIMIT_GB, default 9). */
function room(env) { return Math.round((Number(env.FILES_LIMIT_GB) || 9) * GB); }
async function files(req, env, rest, url, now) {
  if (!env.FILES) return json({ error: "no file store is connected" }, 501);
  const m = /^([0-9a-f]{64})(?:\/(\d{1,5}))?$/.exec(rest);
  if (!m) return json({ error: "not a file name" }, 400);
  const h = m[1], piece = m[2], dir = "f/" + h + "/";

  if (piece != null && req.method === "GET") {
    const o = await env.FILES.get(dir + piece);
    if (!o) return json({ error: "this piece is not here yet" }, 404);
    return new Response(o.body, { headers: { "content-type": "application/octet-stream", "cache-control": "private, max-age=31536000, immutable", ...CORS } });
  }
  if (piece != null && req.method === "PUT") {
    const b = await req.arrayBuffer();
    if (b.byteLength > 1048576) return json({ error: "a piece is at most one megabyte" }, 413);
    await env.FILES.put(dir + piece, b);
    return json({ ok: true, now });
  }
  if (piece != null) return json({ error: "not found" }, 404);

  const known = (await env.DB.prepare("SELECT n FROM files WHERE h = ?").bind(h).all()).results || [];
  if (known.length) return json({ now, done: true });

  const have = {};
  let cursor;
  do {
    const l = await env.FILES.list({ prefix: dir, cursor });
    for (const o of l.objects) have[o.key.slice(dir.length)] = o.size;
    cursor = l.truncated ? l.cursor : undefined;
  } while (cursor);

  if (req.method === "GET") {
    const u = await env.DB.prepare("SELECT v FROM info WHERE k = 'used'").all();
    const used = (u.results && u.results[0] && u.results[0].v) || 0, n = Number(url.searchParams.get("n")) || 0;
    if (used + n > room(env)) return json({ error: "the file store is full", used, limit: room(env) }, 507);
    return json({ now, done: false, have: Object.keys(have).map(Number).sort((a, b) => a - b) });
  }
  if (req.method === "POST") {
    const in_ = await req.json(), pieces = Number(in_.pieces) || 0, n = Number(in_.n) || 0;
    let sum = 0, whole = pieces > 0;
    for (let i = 0; i < pieces; i++) { if (have[i] == null) whole = false; else sum += have[i]; }
    if (!whole || sum !== n) return json({ error: "some pieces are missing", have: Object.keys(have).map(Number) }, 409);
    await env.DB.batch([
      env.DB.prepare("INSERT INTO files (h,n,t,pieces,at) VALUES (?,?,?,?,?) ON CONFLICT(h) DO NOTHING").bind(h, n, String(in_.t || ""), pieces, now),
      env.DB.prepare("INSERT INTO info (k,v) VALUES ('used',?) ON CONFLICT(k) DO UPDATE SET v = v + excluded.v").bind(n),
    ]);
    return json({ now, done: true });
  }
  return json({ error: "not found" }, 404);
}

/* ---------------- a shelf: the closed place of one member ----------------
   A Durable Object with a small database of its own, made by itself at the first visit.
   Only the door reaches it, by the name of the room that stands in the owner's table
   `people`; there is no address for it outside. Behind it runs the very same `answer`,
   over its own database, so there is one program, and a question that comes to one shelf
   cannot name a row of another: it is not in the database that is asked. */
export class Shelf {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = {
      DB: shelfDB(ctx.storage), once: {},
      AI: env.AI,                                   // the speech model is shared, its minutes are counted for each member
      TRAY_MB: env.TRAY_MB,
    };                                              // and nothing else of the owner's: not his database, not his password, not his files
    ctx.storage.sql.exec(SCHEMA);
  }
  /* When the thirty days are over: emptied. The date stands in the shelf itself and is looked at once more, so an alarm left over from
     before, or one that comes too early, empties nothing. */
  async alarm() {
    const at = Number((this.ctx.storage.sql.exec("SELECT v FROM info WHERE k = 'empty'").toArray()[0] || {}).v) || 0;
    if (!at) return;
    if (Date.now() < at) return this.ctx.storage.setAlarm(at);
    await this.ctx.storage.deleteAll();
  }
  async empty(at) {
    this.ctx.storage.sql.exec(SCHEMA); this.env.once = {};          // it may have emptied itself a moment ago and still be awake
    await prepare(this.env);
    if (at) this.ctx.storage.sql.exec("INSERT INTO info (k,v) VALUES ('empty',?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", at); else this.ctx.storage.sql.exec("DELETE FROM info WHERE k = 'empty'");
    if (at) await this.ctx.storage.setAlarm(at); else await this.ctx.storage.deleteAlarm();
    return json({ ok: true });
  }
  async fetch(req) {
    if (req.headers.get(EMPTY) != null) return this.empty(Number(req.headers.get(EMPTY)) || 0);
    const who = JSON.parse(decodeURIComponent(req.headers.get(WHO) || "%7B%7D"));
    const r = await answer(req, { ...this.env, member: { n: Number(who.n) || 0, name: String(who.name || ""), mb: Number(who.mb) || 300 } });
    r.headers.set(WEIGHT, String(this.env.DB.size()));
    return r;
  }
}
/* the door says to the shelf whose it is, and the shelf to the door how much lies there; neither ever comes from outside or goes there */
const WHO = "x-margin-who", WEIGHT = "x-margin-weight", EMPTY = "x-margin-empty";

/* schema.sql, for a shelf that has just been made (tests/server2.mjs checks that the two are the same) */
const SCHEMA = `CREATE TABLE IF NOT EXISTS records (
  store TEXT NOT NULL, id TEXT NOT NULL, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, device TEXT, body TEXT NOT NULL, PRIMARY KEY (store, id));
CREATE INDEX IF NOT EXISTS idx_records_updated ON records (updated_at);`;

/* What `answer` uses of D1, over the database of a shelf. */
function shelfDB(storage) {
  const sql = storage.sql;
  const run = (q, args) => {
    const c = sql.exec(q, ...args), results = c.toArray();
    return { results, success: true, meta: { rows_read: c.rowsRead, rows_written: c.rowsWritten, size_after: sql.databaseSize } };
  };
  const statement = (q, args) => ({
    now: () => run(q, args),
    bind: (...a) => statement(q, a),
    all: async () => run(q, args),
    run: async () => run(q, args),
    first: async (col) => { const r = run(q, args).results[0]; return r === undefined ? null : col === undefined ? r : r[col]; },
  });
  return {
    prepare: (q) => statement(q, []),
    batch: async (list) => storage.transactionSync(() => list.map((s) => s.now())),       // all of it or nothing, as D1 does it
    size: () => sql.databaseSize,
  };
}
