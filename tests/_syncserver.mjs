/* Runs the real sync-server/worker.js on this machine, for tests.
   D1 is faked on node:sqlite, R2 on a Map. No packages. */
import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";

let loadSeq = 0;
async function loadWorker(workerPath) {
  const stamp = "?v=" + Date.now() + "-" + (++loadSeq);
  try {
    return await import(pathToFileURL(workerPath).href + stamp);
  } catch (e) {
    if (!(e instanceof SyntaxError)) throw e;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "worker-"));
    const copy = path.join(dir, "worker.mjs");
    fs.copyFileSync(workerPath, copy);
    try { return await import(pathToFileURL(copy).href + stamp); }
    finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
}

/* ---- D1 ---- */
/* how many lists (indexes) of a table a write touches besides the row itself: Cloudflare counts each of them as a written row too */
const INDEXES = { records: 2, tray: 1, asks: 1, files: 1, info: 1 };
const MAX_PARAMS = 100, MAX_VALUE = 2_000_000, MAX_SQL = 100_000;

function fakeD1(db, stats) {
  const totalChanges = () => db.prepare("SELECT total_changes() AS n").get().n;
  const weight = () => db.prepare("PRAGMA page_count").get().page_count * db.prepare("PRAGMA page_size").get().page_size;      // what the whole database weighs; stats.sizeAs pretends
  const wrap = (e) => String(e.message).startsWith("D1_") ? e : new Error("D1_ERROR: " + e.message, { cause: e });
  const outValue = (v) => v instanceof Uint8Array ? Array.from(v) : v;   // D1 gives blobs back as arrays

  function bindValue(v) {
    if (v === null || typeof v === "number" || typeof v === "string") return v;
    if (v instanceof ArrayBuffer) return new Uint8Array(v.slice(0));
    if (ArrayBuffer.isView(v)) return new Uint8Array(v.buffer, v.byteOffset, v.byteLength).slice();
    throw new Error(`D1_TYPE_ERROR: Type '${typeof v}' not supported for value '${String(v)}'`);
  }
  function check(sql, args) {
    if (Buffer.byteLength(sql) > MAX_SQL) throw new Error("D1_ERROR: statement too long: SQLITE_TOOBIG");
    if (args.length > MAX_PARAMS) throw new Error("D1_ERROR: too many SQL variables");
    for (const a of args) {
      const n = typeof a === "string" ? Buffer.byteLength(a) : a instanceof Uint8Array ? a.byteLength : 0;
      if (n > MAX_VALUE) throw new Error("D1_ERROR: string or blob too big: SQLITE_TOOBIG");
    }
  }
  function execute(sql, args, asArrays = false) {
    try {
      check(sql, args);
      if (stats.noWrites && /^\s*(INSERT|UPDATE|DELETE|REPLACE)/i.test(sql)) throw new Error("D1_ERROR: " + stats.noWrites);      // the free writing of the day is used up
      const t = performance.now();
      const st = db.prepare(sql);
      const columns = st.columns().map((c) => c.name);
      const before = totalChanges();
      let rows = [], lastId = 0;
      if (columns.length) {
        if (asArrays) st.setReturnArrays(true);
        rows = st.all(...args).map((r) => asArrays ? r.map(outValue)
          : Object.fromEntries(Object.entries(r).map(([k, v]) => [k, outValue(v)])));
        lastId = db.prepare("SELECT last_insert_rowid() AS n").get().n;
      } else {
        lastId = Number(st.run(...args).lastInsertRowid);
      }
      const changes = totalChanges() - before;
      // rows_read / rows_written are approximations: real D1 also counts scans and index writes
      stats.rowsRead += rows.length;
      stats.rowsWritten += changes;
      if (changes > 0) { const m = /^\s*(?:INSERT INTO|UPDATE|DELETE FROM)\s+(\w+)/i.exec(sql); if (m) stats.billed += changes * (1 + (INDEXES[m[1]] || 0)); }
      return { columns, results: rows, success: true,
        meta: { changes, last_row_id: lastId, rows_read: rows.length, rows_written: changes, duration: performance.now() - t, size_after: stats.sizeAs || weight() } };
    } catch (e) { throw wrap(e); }
  }
  const shape = ({ results, success, meta }) => ({ results, success, meta });

  function statement(sql, args) {
    return {
      _run: () => shape(execute(sql, args)),
      bind: (...a) => statement(sql, a.map(bindValue)),
      async all() { return shape(execute(sql, args)); },
      async run() { return shape(execute(sql, args)); },
      async first(col) {
        const row = execute(sql, args).results[0];
        if (row === undefined) return null;
        if (col === undefined) return row;
        if (!(col in row)) throw new Error("D1_ERROR: column not found: " + col);
        return row[col];
      },
      async raw(opts) {
        const r = execute(sql, args, true);
        return opts && opts.columnNames ? [r.columns, ...r.results] : r.results;
      },
    };
  }
  return {
    prepare: (sql) => statement(String(sql), []),
    async batch(stmts) {
      db.exec("BEGIN");
      const read = stats.rowsRead, written = stats.rowsWritten, billed = stats.billed;
      try {
        const out = stmts.map((s) => s._run());
        db.exec("COMMIT");
        return out;
      } catch (e) {
        db.exec("ROLLBACK");
        stats.rowsRead = read; stats.rowsWritten = written; stats.billed = billed;
        throw e;
      }
    },
    async exec(sql) {
      const t = performance.now();
      try { check(sql, []); db.exec(sql); } catch (e) { throw wrap(e); }
      return { count: sql.split(";").filter((s) => s.trim()).length, duration: performance.now() - t };
    },
  };
}

/* ---- R2 ---- */
const hash = (alg, bytes) => crypto.createHash(alg).update(bytes).digest();
const toAB = (buf) => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

function fakeR2(map) {
  async function bytesOf(v) {
    if (v === null || v === undefined) return Buffer.alloc(0);
    if (typeof v === "string") return Buffer.from(v);
    if (v instanceof ArrayBuffer) return Buffer.from(new Uint8Array(v.slice(0)));
    if (ArrayBuffer.isView(v)) return Buffer.from(new Uint8Array(v.buffer, v.byteOffset, v.byteLength).slice());
    return Buffer.from(await new Response(v).arrayBuffer());   // ReadableStream, Blob
  }
  function object(key, e, include = ["httpMetadata", "customMetadata"]) {
    const sums = { md5: toAB(e.md5) };
    if (e.sha256) sums.sha256 = toAB(e.sha256);
    const httpMetadata = include.includes("httpMetadata") ? { ...e.httpMetadata } : {};
    return {
      key, size: e.bytes.length, etag: e.md5.toString("hex"), httpEtag: `"${e.md5.toString("hex")}"`,
      uploaded: new Date(e.uploaded), httpMetadata,
      customMetadata: include.includes("customMetadata") ? { ...e.customMetadata } : {},
      checksums: sums,
      writeHttpMetadata(headers) {
        const names = { contentType: "content-type", contentLanguage: "content-language",
          contentDisposition: "content-disposition", contentEncoding: "content-encoding",
          cacheControl: "cache-control", cacheExpiry: "expires" };
        for (const [k, v] of Object.entries(httpMetadata))
          if (names[k]) headers.set(names[k], v instanceof Date ? v.toUTCString() : v);
      },
    };
  }
  return {
    async head(key) { const e = map.get(key); return e ? object(key, e) : null; },
    async get(key, opts) {
      const e = map.get(key);
      if (!e) return null;
      let offset = 0, length = e.bytes.length;
      const r = opts && opts.range;
      if (r) {
        if (r.suffix !== undefined) { length = Math.min(r.suffix, length); offset = e.bytes.length - length; }
        else {
          offset = r.offset || 0;
          if (offset > e.bytes.length) throw new Error("get: The requested range is not satisfiable (10039)");
          length = Math.min(r.length ?? Infinity, e.bytes.length - offset);
        }
      }
      const part = Buffer.from(e.bytes.subarray(offset, offset + length));
      const body = new Blob([part]).stream();
      return Object.assign(object(key, e), {
        body, range: { offset, length },
        get bodyUsed() { return body.locked; },
        async arrayBuffer() { return toAB(Buffer.from(part)); },
        async text() { return part.toString(); },
        async json() { return JSON.parse(part.toString()); },
        async blob() { return new Blob([part]); },
      });
    },
    async put(key, value, opts = {}) {
      if (Buffer.byteLength(key) > 1024) throw new Error("put: object name too long (10020)");
      const bytes = await bytesOf(value);
      const sha = hash("sha256", bytes);
      if (opts.sha256 !== undefined) {
        const want = typeof opts.sha256 === "string" ? opts.sha256.toLowerCase() : (await bytesOf(opts.sha256)).toString("hex");
        if (want !== sha.toString("hex")) throw new Error("put: The SHA-256 checksum you specified did not match what we received. (10037)");
      }
      const e = { bytes, md5: hash("md5", bytes), sha256: opts.sha256 !== undefined ? sha : null,
        uploaded: Date.now(), httpMetadata: { ...(opts.httpMetadata || {}) }, customMetadata: { ...(opts.customMetadata || {}) } };
      map.set(key, e);
      return object(key, e);
    },
    async delete(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      if (list.length > 1000) throw new Error("delete: too many keys (10021)");
      for (const k of list) map.delete(k);
    },
    async list({ prefix = "", cursor, limit = 1000, include = [] } = {}) {
      const after = cursor ? Buffer.from(cursor, "base64url").toString() : null;
      const cmp = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b));
      const keys = [...map.keys()].filter((k) => k.startsWith(prefix) && (after === null || cmp(k, after) > 0)).sort(cmp);
      const page = keys.slice(0, Math.min(limit, 1000));
      const truncated = keys.length > page.length;
      const out = { objects: page.map((k) => object(k, map.get(k), include)), truncated, delimitedPrefixes: [] };
      if (truncated) out.cursor = Buffer.from(page[page.length - 1]).toString("base64url");
      return out;
    },
  };
}

/* ---- a Durable Object with its own SQLite: what the class Shelf uses of it ---- */
function fakeShelves(Shelf, env, files) {
  const all = new Map();                                        // room -> { db, object }
  const open = (room) => {
    if (all.has(room)) return all.get(room);
    const db = new DatabaseSync(files ? files + "-" + crypto.createHash("sha1").update(room).digest("hex").slice(0, 12) : ":memory:");
    const me = { db, sizeAs: 0, visits: 0, written: 0 };
    const sql = {
      get databaseSize() { return me.sizeAs || (db.prepare("PRAGMA page_count").get().page_count - db.prepare("PRAGMA freelist_count").get().freelist_count) * db.prepare("PRAGMA page_size").get().page_size; },
      exec(q, ...args) {
        if (Buffer.byteLength(q) > MAX_SQL) throw new Error("statement too long: SQLITE_TOOBIG");
        if (args.length > MAX_PARAMS) throw new Error("too many SQL variables");
        for (const a of args) {
          if (!(a === null || ["string", "number"].includes(typeof a) || a instanceof ArrayBuffer)) throw new TypeError("a shelf cannot store a " + typeof a);
          if (typeof a === "string" && Buffer.byteLength(a) > MAX_VALUE) throw new Error("string or blob too big: SQLITE_TOOBIG");
        }
        if (/^\s*(BEGIN|COMMIT|ROLLBACK|SAVEPOINT|ATTACH)/i.test(q)) throw new Error("not authorized: SQLITE_AUTH");      // the real engine refuses these too
        const before = db.prepare("SELECT total_changes() AS n").get().n;
        let rows = [];
        if (!args.length && /;\s*\S/.test(q) && !/^\s*CREATE TRIGGER/i.test(q)) db.exec(q);
        else { const st = db.prepare(q); if (st.columns().length) rows = st.all(...args).map((r) => ({ ...r })); else st.run(...args); }
        const written = db.prepare("SELECT total_changes() AS n").get().n - before;
        me.written += written;
        return { toArray: () => rows, rowsRead: rows.length, rowsWritten: written };
      },
    };
    const storage = { sql, transactionSync(fn) { db.exec("BEGIN"); try { const r = fn(); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; } },
      alarm: null, async setAlarm(t) { this.alarm = +t; }, async getAlarm() { return this.alarm; }, async deleteAlarm() { this.alarm = null; },
      async deleteAll() { for (const t of db.prepare("SELECT name, type FROM sqlite_master WHERE type IN ('trigger','table') AND name NOT LIKE 'sqlite%' ORDER BY type DESC").all()) db.exec("DROP " + t.type + " " + t.name); } };
    me.storage = storage; me.object = new Shelf({ storage, id: { name: room } }, env);
    all.set(room, me);
    return me;
  };
  return { all, open, namespace: { idFromName: (name) => ({ name: String(name) }), get: (id) => ({ async fetch(a, b) { const s = open(id.name); s.visits++; return s.object.fetch(a instanceof Request && !b ? a : new Request(a, b)); } }) } };
}

/* ---- the server ---- */
export async function startSyncServer({ workerPath, schemaPath, port = 0, key = "test-key", r2 = false, dbFile = ":memory:", shelf = true } = {}) {
  const program = await loadWorker(path.resolve(workerPath)), worker = program.default;
  const db = new DatabaseSync(dbFile);
  db.exec(fs.readFileSync(schemaPath || path.join(path.dirname(path.resolve(workerPath)), "schema.sql"), "utf8"));

  const stats = {
    reset() {
      Object.assign(this, { requests: 0, preflights: 0, byPath: {}, bytesIn: 0, bytesOut: 0, rowsRead: 0, rowsWritten: 0, billed: 0, log: [] });
    },
  };
  stats.reset();

  /* spent: the free requests of the day are used up, and Cloudflare answers itself, the "may I?" too: a page with the number 1027, not from our program and so without the
     lines that let another page read it. spent = "seen": the same with them. noWrites: only the free writing of the database is used up, in the database's own words */
  const faults = { offline: false, delayMs: 0, failNext: 0, dropResponseNext: 0, only: null, spent: false };
  Object.defineProperty(faults, "noWrites", { enumerable: true, get: () => stats.noWrites, set: (v) => { stats.noWrites = v === true ? "Your account has exceeded D1's free tier daily row write limit. Upgrade to a paid plan or wait until tomorrow (midnight UTC) to continue." : v; } });
  let cutAt = null, pushes = 0;
  // setting cutAfterPushes (to anything) starts the count of successful pushes again
  Object.defineProperty(faults, "cutAfterPushes", { enumerable: true, get: () => cutAt, set: (v) => { cutAt = v; pushes = 0; } });

  const files = r2 ? new Map() : null;
  const env = { SYNC_KEY: key, DB: fakeD1(db, stats) };
  if (r2) env.FILES = fakeR2(files);
  /* members, each with a closed place (`shelf: false`: a server where that is not set up) */
  const shelves = shelf && program.Shelf ? fakeShelves(program.Shelf, env, dbFile === ":memory:" ? "" : dbFile) : null;
  if (shelves) env.SHELF = shelves.namespace;

  const server = http.createServer(async (req, res) => {
    // no connection reuse: a browser silently re-sends on a reused socket that dies, which would hide a fault
    res.shouldKeepAlive = false;
    const entry = { t: Date.now(), method: req.method, path: req.url, status: 0, inBytes: 0, outBytes: 0 };
    const preflight = req.method === "OPTIONS";
    const drop = () => req.socket.destroy();
    try {
      const url = new URL(req.url, "http://" + (req.headers.host || "127.0.0.1"));
      if (preflight) stats.preflights++;
      else {
        stats.requests++;
        const k = req.method + " " + url.pathname;
        stats.byPath[k] = (stats.byPath[k] || 0) + 1;
        stats.log.push(entry);
      }
      const faulty = () => !faults.only || (faults.only.lastIndex = 0, faults.only.test(url.pathname));
      const cut = () => cutAt !== null && pushes >= cutAt;
      if (faults.offline && faulty()) return drop();

      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = Buffer.concat(chunks);
      entry.inBytes = body.length;
      if (req.method === "POST" && url.pathname === "/changes") entry.path += "?" + body;         // the same words as a GET has in its address
      if (!preflight) stats.bytesIn += body.length;

      const send = (status, headers, out) => {
        entry.status = status;
        entry.outBytes = out.length;
        if (!preflight) stats.bytesOut += out.length;
        res.writeHead(status, headers);
        res.end(out);
      };

      if (faults.spent) return send(429, { "content-type": "text/html; charset=UTF-8", ...(faults.spent === "seen" ? { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, x-margin-key" } : {}) },
        Buffer.from("<!DOCTYPE html><html><head><title>This website has been temporarily rate limited</title></head><body><h1>Error 1027</h1><p>This website has been temporarily rate limited</p></body></html>"));
      if (!preflight && faulty()) {
        if (faults.delayMs > 0) await new Promise((r) => setTimeout(r, faults.delayMs));
        if (faults.offline || cut()) return drop();
        if (faults.failNext > 0) {
          faults.failNext--;
          return send(500, { "content-type": "application/json", "access-control-allow-origin": "*" }, Buffer.from('{"error":"injected fault"}'));
        }
      }
      // decided before the worker runs, so it is this request that loses its reply
      let lose = false;
      if (!preflight && faulty() && faults.dropResponseNext > 0) { faults.dropResponseNext--; lose = true; }

      const headers = new Headers();
      for (let i = 0; i < req.rawHeaders.length; i += 2)
        if (!req.rawHeaders[i].startsWith(":")) headers.append(req.rawHeaders[i], req.rawHeaders[i + 1]);
      const init = { method: req.method, headers };
      if (req.method !== "GET" && req.method !== "HEAD") init.body = body;

      const waits = [];
      const ctx = { waitUntil: (p) => waits.push(Promise.resolve(p).catch((e) => console.error("waitUntil:", e))), passThroughOnException() {} };
      const response = await worker.fetch(new Request(url, init), env, ctx);
      const out = Buffer.from(await response.arrayBuffer());
      await Promise.all(waits);
      if (req.method === "POST" && url.pathname === "/push" && response.ok) pushes++;
      if (lose) return drop();

      const h = {};
      for (const [k, v] of response.headers) h[k] = v;
      const cookies = response.headers.getSetCookie();
      if (cookies.length) h["set-cookie"] = cookies;
      if (req.method !== "HEAD" && response.status !== 204 && response.status !== 304) h["content-length"] = out.length;
      send(response.status, h, out);
    } catch (e) {
      console.error("sync test server:", e);
      if (res.headersSent) return drop();
      entry.status = 500;
      res.writeHead(500, { "access-control-allow-origin": "*" });
      res.end(String((e && e.message) || e));
    }
  });

  await new Promise((ok, no) => { server.once("error", no); server.listen(port, "127.0.0.1", ok); });
  const actual = server.address().port;
  let closed = false;
  return {
    url: "http://127.0.0.1:" + actual, port: actual, env, db, files, stats, faults,
    shelves: shelves ? shelves.all : new Map(), shelf: (room) => shelves.open(room).db,
    async close() {
      if (closed) return;
      closed = true;
      await new Promise((r) => { server.close(r); server.closeAllConnections(); });
      db.close();
      if (shelves) for (const s of shelves.all.values()) s.db.close();
    },
  };
}
