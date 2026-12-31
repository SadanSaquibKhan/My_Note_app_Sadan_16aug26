/* A small IndexedDB for Node, enough to run the app's own storage code (MarginCore)
   and the sync engine without a browser and without installing anything.
   Each `new FakeIDB()` is one device's storage. Transactions wait for each other the
   way real ones do, commit by themselves, and are rolled back on abort. */
const cmp = (a, b) => { const r = v => Array.isArray(v) ? 3 : typeof v === "string" ? 2 : 1; if (r(a) !== r(b)) return r(a) - r(b);
  if (Array.isArray(a)) { for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = cmp(a[i], b[i]); if (c) return c; } return a.length - b.length; } return a < b ? -1 : a > b ? 1 : 0; };
const valid = k => typeof k === "string" || (typeof k === "number" && !isNaN(k)) || (Array.isArray(k) && k.every(valid));
const at = (v, p) => Array.isArray(p) ? p.map(x => at(v, x)) : p.split(".").reduce((o, k) => o == null ? undefined : o[k], v);
export class FakeKeyRange {
  constructor(lo, hi, lo_, hi_) { this.lower = lo; this.upper = hi; this.lowerOpen = !!lo_; this.upperOpen = !!hi_; }
  has(k) { if (this.lower !== undefined) { const c = cmp(k, this.lower); if (c < 0 || (c === 0 && this.lowerOpen)) return false; } if (this.upper !== undefined) { const c = cmp(k, this.upper); if (c > 0 || (c === 0 && this.upperOpen)) return false; } return true; }
  static only(k) { return new FakeKeyRange(k, k); }
  static bound(a, b, c, d) { return new FakeKeyRange(a, b, c, d); }
  static lowerBound(a, o) { return new FakeKeyRange(a, undefined, o); }
  static upperBound(b, o) { return new FakeKeyRange(undefined, b, false, o); }
}
const inRange = (q, k) => q == null || (q instanceof FakeKeyRange ? q.has(k) : cmp(q, k) === 0);
class Req { constructor(src, tx) { this.source = src; this.transaction = tx; this.result = undefined; this.error = null; this.onsuccess = null; this.onerror = null; } }
class Store {
  constructor(tx, data) { this.tx = tx; this.d = data; this.name = data.name; this.keyPath = data.keyPath; }
  get transaction() { return this.tx; }
  get indexNames() { const n = Object.keys(this.d.ix); n.contains = x => n.includes(x); return n; }
  createIndex(name, keyPath, o = {}) { this.d.ix[name] = { keyPath, multi: !!o.multiEntry }; return new Index(this, name); }
  index(name) { if (!this.d.ix[name]) throw Object.assign(new Error("no index " + name), { name: "NotFoundError" }); return new Index(this, name); }
  _keys() { return this.d.sorted || (this.d.sorted = [...this.d.map.keys()].sort(cmp)); }
  _set(k, v) { const old = this.d.map.get(k); this.tx.undo.push([this.d, k, old]); if (old === undefined) this.d.sorted = null; this.d.map.set(k, v); }
  _del(k) { const old = this.d.map.get(k); if (old === undefined) return; this.tx.undo.push([this.d, k, old]); this.d.map.delete(k); this.d.sorted = null; }
  get(q) { return this.tx.ask(this, () => { const k = q instanceof FakeKeyRange ? this._keys().find(x => q.has(x)) : q; const v = this.d.map.get(k); return v === undefined ? undefined : structuredClone(v); }); }
  getAll(q, n) { return this.tx.ask(this, () => this._keys().filter(k => inRange(q, k)).slice(0, n || Infinity).map(k => structuredClone(this.d.map.get(k)))); }
  getAllKeys(q) { return this.tx.ask(this, () => this._keys().filter(k => inRange(q, k))); }
  count(q) { return this.tx.ask(this, () => this._keys().filter(k => inRange(q, k)).length); }
  put(v) { this.tx.writable(); const c = structuredClone(v), k = at(c, this.keyPath); if (!valid(k)) throw Object.assign(new Error("bad key in " + this.name), { name: "DataError" }); return this.tx.ask(this, () => { if (this.tx.db.f.full) throw Object.assign(new Error("The quota has been exceeded."), { name: "QuotaExceededError" }); this._set(k, c); this.tx.db.f.writes++; return k; }); }
  delete(q) { this.tx.writable(); return this.tx.ask(this, () => { if (q instanceof FakeKeyRange) this._keys().filter(k => q.has(k)).forEach(k => this._del(k)); else this._del(q); }); }
  clear() { this.tx.writable(); return this.tx.ask(this, () => { this._keys().slice().forEach(k => this._del(k)); }); }
  openCursor(q) { return this._cursor(() => this._keys().filter(k => inRange(q, k)).map(k => [k, k])); }
  _cursor(list) { const r = new Req(this, this.tx); let items = null, i = 0; const step = () => { items = items || list(); while (i < items.length && !this.d.map.has(items[i][1])) i++; if (i >= items.length) return null; const [key, pk] = items[i];
      return { key, primaryKey: pk, value: structuredClone(this.d.map.get(pk)), continue: () => { i++; this.tx.push(r, step); }, delete: () => this.delete(pk), update: v => this.put(v) }; }; this.tx.push(r, step); return r; }
}
class Index {
  constructor(store, name) { this.s = store; this.i = store.d.ix[name]; }
  _list(q) { const out = []; for (const pk of this.s._keys()) { const v = at(this.s.d.map.get(pk), this.i.keyPath); const ks = this.i.multi && Array.isArray(v) ? [...new Set(v)] : [v]; for (const k of ks) if (valid(k) && inRange(q, k)) out.push([k, pk]); } return out.sort((x, y) => cmp(x[0], y[0]) || cmp(x[1], y[1])); }
  getAll(q) { return this.s.tx.ask(this, () => this._list(q).map(x => structuredClone(this.s.d.map.get(x[1])))); }
  get(q) { return this.s.tx.ask(this, () => { const x = this._list(q)[0]; return x && structuredClone(this.s.d.map.get(x[1])); }); }
  openCursor(q) { return this.s._cursor(() => this._list(q)); }
  count(q) { return this.s.tx.ask(this, () => this._list(q).length); }
}
class Tx {
  constructor(db, names, mode) { this.db = db; this.names = names; this.mode = mode; this.ops = []; this.undo = []; this.state = "waiting"; this.error = null; this.oncomplete = this.onabort = this.onerror = null; }
  objectStore(n) { if (!this.names.includes(n)) throw Object.assign(new Error("store " + n + " is not in this transaction"), { name: "NotFoundError" }); return new Store(this, this.db.data.stores[n]); }
  writable() { if (this.mode === "readonly") throw Object.assign(new Error("read only"), { name: "ReadOnlyError" }); }
  push(r, f) { if (this.state === "done") throw Object.assign(new Error("The transaction has finished."), { name: "TransactionInactiveError" }); this.ops.push([r, f]); }
  ask(src, f) { const r = new Req(src, this); this.push(r, f); return r; }
  abort() { if (this.state === "done") return; this.killed = true; this.undoAll(); }
  undoAll() { for (const [d, k, old] of this.undo.reverse()) { if (old === undefined) d.map.delete(k); else d.map.set(k, old); d.sorted = null; } this.undo = []; }
  async run() {
    this.state = "running";
    for (;;) {
      if (this.killed) break;
      if (!this.ops.length) { await new Promise(setImmediate); if (!this.ops.length || this.killed) break; }
      const [r, f] = this.ops.shift();
      try { r.result = f(); } catch (e) { r.error = e; this.error = e; if (r.onerror) r.onerror({ target: r, preventDefault() {}, stopPropagation() {} }); this.killed = true; this.undoAll(); break; }
      if (r.onsuccess) r.onsuccess({ target: r });
      await null;
    }
    this.state = "done";
    if (this.killed) { if (this.error && this.onerror) this.onerror({ target: this }); if (this.onabort) this.onabort({ target: this }); } else if (this.oncomplete) this.oncomplete({ target: this });
  }
}
class DB {
  constructor(f, data) { this.f = f; this.data = data; this.name = data.name; this.version = data.version; this.onversionchange = null; }
  get objectStoreNames() { const n = Object.keys(this.data.stores); n.contains = x => n.includes(x); return n; }
  createObjectStore(name, o = {}) { const d = this.data.stores[name] = { name, keyPath: o.keyPath, map: new Map(), ix: {}, sorted: null }; this.up.names.push(name); return new Store(this.up, d); }
  deleteObjectStore(n) { delete this.data.stores[n]; }
  transaction(names, mode = "readonly") { if (this.closed) throw Object.assign(new Error("The database connection is closing."), { name: "InvalidStateError" }); names = Array.isArray(names) ? names : [names]; names.forEach(n => { if (!this.data.stores[n]) throw Object.assign(new Error("no store " + n), { name: "NotFoundError" }); }); const t = new Tx(this, names, mode); this.data.line.push(t); setImmediate(() => pump(this.data)); return t; }
  close() { this.closed = true; }
}
function pump(data) { data.line.forEach((t, i) => { if (t.state !== "waiting") return; const blocked = data.line.slice(0, i).some(e => (e.mode !== "readonly" || t.mode !== "readonly") && e.names.some(n => t.names.includes(n))); if (blocked) return; t.run().then(() => { data.line.splice(data.line.indexOf(t), 1); pump(data); }); }); }
export class FakeIDB {
  constructor() { this.dbs = {}; this.full = false; this.writes = 0; }
  open(name, version) { const r = new Req(this, null); setImmediate(async () => { let d = this.dbs[name]; const old = d ? d.version : 0; if (!d) d = this.dbs[name] = { name, version: 0, stores: {}, line: [] }; const v = version || old || 1; const db = new DB(this, d); r.result = db;
      if (v > old) { d.version = db.version = v; const t = new Tx(db, Object.keys(d.stores), "versionchange"); db.up = t; r.transaction = t; if (r.onupgradeneeded) r.onupgradeneeded({ target: r, oldVersion: old, newVersion: v }); await t.run(); r.transaction = null; }
      if (r.onsuccess) r.onsuccess({ target: r }); }); return r; }
  deleteDatabase(name) { const r = new Req(this, null); setImmediate(() => { delete this.dbs[name]; if (r.onsuccess) r.onsuccess({ target: r }); }); return r; }
}
/* the app's storage code, one copy per device, with its own storage and its own clock */
export function loadCore(html, { idb, SyncCore, skew = () => 0, Channel = undefined /* between windows of one device; Node has one of its own, which would join two made-up devices */ }) {
  const code = /<script id="core">([\s\S]*?)<\/script>/.exec(html)[1], m = { exports: {} };
  class D extends Date { constructor(...a) { if (a.length) super(...a); else super(Date.now() + skew()); } static now() { return Date.now() + skew(); } }
  new Function("indexedDB", "IDBKeyRange", "SyncCore", "module", "Date", "FileReader", "BroadcastChannel", code)(idb, FakeKeyRange, SyncCore, m, D, undefined, Channel);
  return m.exports;
}
