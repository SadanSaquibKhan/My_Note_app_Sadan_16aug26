/* Margin sync — a small Cloudflare Worker over one D1 database (the notes) and,
   if it is connected, one R2 bucket (sound, pictures and files).

   Every request needs the header  x-margin-key: <your secret>.

   What builds up to b210 use, unchanged:
     POST /push  { records: [ {store,id,updated_at,deleted,device,body}, ... ] }
        -> upserts each, the newer updated_at winning. Returns { ok, now, count }.
     GET  /pull?since=<ms>[&device=<id>]
        -> { now, records:[...] } changed since <since>, without the caller's own.

   Version 2 (MG-04):
     GET  /hello                 { v:2, words, files, used, limit, now }
     GET  /changes?after=&device= everything written after that number, in order.
                                 The server numbers every write itself, so nothing
                                 is missed because a clock was wrong.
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

   Nothing here ever deletes a note, a row or a file. Only the pieces on the tray
   are taken away, when they have arrived where they were asked for.
   The table looks after itself: the first request after an update adds the one
   column and the small tables that version 2 needs.
   Deploy: see README.md. */

const CORS = {
  "Access-Control-Allow-Origin": "*",            // tighten to your Pages origin later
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

/* ---- the table, brought up to date once per start of the Worker ---- */
let ready = null;
function prepare(env) {
  if (!ready) ready = upgrade(env.DB).catch((e) => { ready = null; throw e; });
  return ready;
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

/* ---- the door: may this one come in? ---- */
export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });

    // one shared secret proves the device is yours (kept as a Worker secret)
    if (req.headers.get("x-margin-key") !== env.SYNC_KEY)
      return json({ error: "unauthorized" }, 401);

    return answer(req, env);
  },
};

/* ---- behind the door: every answer, over the table it is given (env.DB) ----
   It asks nobody who they are, so only the door may call it. (Its lines keep the
   place they had inside `fetch`, so that changes made elsewhere still merge.) */
async function answer(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;
    const now = Date.now();
    const arg = (k) => Number(url.searchParams.get(k) || 0) || 0;

    try {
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
        if (batch.length) await env.DB.batch(batch);
        return json({ ok: true, now, count: batch.length });
      }

      if (path === "/") return json({ ok: true, service: "margin-sync", now });

      /* ---------------- version 2 ---------------- */
      await prepare(env);

      if (path === "/hello") {
        const u = await env.DB.prepare("SELECT v FROM info WHERE k = 'used'").all();
        return json({ ok: true, v: 2, now, words: !!env.AI, files: !!env.FILES, tray: true, used: (u.results && u.results[0] && u.results[0].v) || 0, limit: room(env), size: (u.meta && u.meta.size_after) || 0 });
      }

      if (path === "/changes" && req.method === "GET") {
        const after = arg("after"), device = url.searchParams.get("device") || "";
        // first only the sizes, so that an answer never grows beyond what the Worker can carry
        // and, in the same breath, the tray: does another device ask for a recording just now, and does something lie there for this one?
        const [{ results: list }, { results: wish }] = await env.DB.batch([
          env.DB.prepare("SELECT seq, device, LENGTH(body) AS n FROM records WHERE seq > ? ORDER BY seq ASC LIMIT 500").bind(after),
          env.DB.prepare("SELECT (SELECT COUNT(*) FROM asks WHERE device <> ? AND giver = '' AND at > ?) AS k, EXISTS (SELECT 1 FROM tray WHERE h IN (SELECT h FROM asks WHERE device = ?)) AS here").bind(device, now - 660000, device),
        ]);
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
        return framed({ now, next, more: full || (list || []).length === 500, asks: (wish && wish[0] && wish[0].k) || 0, here: (wish && wish[0] && wish[0].here) || 0 }, rows || []);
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
      return json({ error: String((e && e.message) || e) }, 500);
    }
}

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
  try {
    const r = await env.AI.run(EARS, ask);
    return json({ text: String((r && r.text) || "").trim() });
  } catch (e) {
    const m = String((e && e.message) || e);
    if (/neurons|daily free|free allocation/i.test(m)) return json({ error: "the free amount for today is used up", until: Math.floor(Date.now() / 864e5 + 1) * 864e5 }, 429);
    return json({ error: m }, 503);
  }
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
  const DB = env.DB, most = (Number(env.TRAY_MB) || 100) * MB, soon = Math.floor(most * 0.75);
  const rows = async (q) => (await q.all()).results || [], sizeOf = (r) => Number(r && r.meta && r.meta.size_after) || 0, name = (h) => /^[0-9a-f]{64}$/.test(h);
  if (!rest) {
    if (req.method !== "POST") return json({ error: "not found" }, 404);
    const in_ = await req.json(), me = String(in_.device || "").slice(0, 80), want = new Map(), list = (l, n) => (Array.isArray(l) ? l : []).slice(0, n);
    if (!me) return json({ error: "which device?" }, 400);
    for (const w of list(in_.want, 8)) if (w && name(w.h) && Number(w.n) > 0 && spans(w.need).size) want.set(w.h, { n: Number(w.n), need: spanned(spans(w.need)) });
    const no = new Set(list(in_.no, 40)), old = (a) => a.at < now - (a.giver ? 4 : 14) * DAY, ALL = "SELECT h,device,n,need,at,giver FROM asks";
    let asks = await rows(DB.prepare(ALL));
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
