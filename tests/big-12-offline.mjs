/* The service worker as it runs: sw.js itself, with a network and a cache made up here (the big reading, findings 12-1 to 12-4).
   What he meets: Margin opens although GitHub answers with an error, although the Wi-Fi brings nothing, and without any network;
   an error page is never put over the good copy; the boxes of another web app at the same address are left alone.
   Run: node tests/big-12-offline.mjs [sw.js] */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), code = fs.readFileSync(/sw[^/]*\.js$/.test(process.argv[2] || "") ? process.argv[2] : path.join(root, "sw.js"), "utf8");
let bad = 0; const eq = (l, c, d) => { if (!c) bad++; console.log((c ? "  ok   " : "  FAIL ") + l + (c || d === undefined ? "" : "   <- " + JSON.stringify(d))); };
const BASE = "https://example.test/Nibleaf/", CACHE = /const CACHE = "([^"]+)"/.exec(code)[1], quick = 150;

function world(){
  const boxes = new Map(), on = {}, w = { net: null, asked: 0 };
  const strip = u => u.split(/[?#]/)[0], abs = x => new URL(typeof x === "string" ? x : x.url, BASE).href;
  const box = n => { if (!boxes.has(n)) boxes.set(n, new Map()); const m = boxes.get(n); return {
    async match(q, o = {}){ const u = abs(q); for (const [k, r] of m) if (k === u || (o.ignoreSearch && strip(k) === strip(u))) return r.clone(); },
    async put(q, r){ m.set(abs(q), r); }, async add(q){ const r = await w.fetch(q); if (!r.ok) throw new TypeError("bad"); m.set(abs(q), r); },
    async keys(){ return [...m.keys()].map(url => ({ url })); }, async delete(q){ return m.delete(abs(q)); } }; };
  const caches = { open: async n => box(n), keys: async () => [...boxes.keys()], delete: async n => boxes.delete(n), match: async (q, o) => { for (const n of boxes.keys()){ const r = await box(n).match(q, o); if (r) return r; } } };
  w.fetch = q => { w.asked++; return w.net(abs(q)); };
  class Req { constructor(u, o = {}){ this.url = abs(u); this.method = o.method || "GET"; this.mode = o.mode || "no-cors"; } }
  const self = { addEventListener: (t, f) => { on[t] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} }, location: new URL(BASE + "sw.js") };
  /* its four seconds pass quickly here, in the same proportion */
  const ctx = vm.createContext({ self, caches, fetch: q => w.fetch(q), Request: Req, Response, URL, Date, Promise, Blob, console, encodeURIComponent, setTimeout: (f, ms, ...a) => setTimeout(f, Math.round(ms * quick / 4000), ...a), clearTimeout });
  vm.runInContext(code, ctx);
  w.boxes = boxes; w.box = box;
  w.event = async t => { const l = []; on[t]({ waitUntil: p => l.push(p) }); await Promise.all(l); };
  /* like a browser: waitUntil is refused once everything that kept the event alive is over */
  w.open = async (u, mode = "no-cors", limit = 1500) => { let ans, alive = 0; const track = p => { alive++; const d = () => { setTimeout(() => alive--, 0); }; Promise.resolve(p).then(d, d); };
    on.fetch({ request: new Req(u, { mode }), respondWith: p => { ans = Promise.resolve(p); track(ans); }, waitUntil: p => { if (ans && !alive) throw new Error("InvalidStateError"); track(p); } });
    return Promise.race([ans, new Promise(r => setTimeout(r, limit, "nothing came"))]).then(async r => typeof r === "string" ? r : r && r.type === "error" ? "network error" : r ? r.text() : "nothing").catch(e => "error " + e.message); };
  return w;
}
const good = v => async u => new Response(v + " " + u.slice(BASE.length)), sleep = ms => new Promise(r => setTimeout(r, ms));
const ready = async () => { const w = world(); w.net = good("b1"); await w.event("install"); await w.event("activate"); return w; };

let w = await ready();
w.net = good("b2"); eq("with a network the newest build opens", await w.open("index.html", "navigate") === "b2 index.html");
await sleep(20); w.net = async () => { throw new TypeError("offline"); };
eq("without one the copy on the device opens", await w.open("index.html", "navigate") === "b2 index.html"); eq("also its code", (await w.open("sync-client.js")).endsWith("sync-client.js"));

for (const status of [503, 404]){
  w = await ready(); w.net = async () => new Response("GitHub's error page", { status });
  const now = await w.open("index.html", "navigate"); await sleep(20); w.net = async () => { throw new TypeError("offline"); }; const later = await w.open("index.html", "navigate");
  eq(`GitHub answers ${status}: Nibleaf opens all the same`, now === "b1 index.html", now); eq("and its error page is not put over the good copy", later === "b1 index.html", later);
}
w = await ready(); w.net = async () => new Response("bad minute", { status: 503 }); w.boxes.get(CACHE).delete(BASE + "pdf.min.js"); await w.open("pdf.min.js"); await sleep(20); w.net = good("b1");
{ const t = await w.open("pdf.min.js"); eq("a PDF reader that could not be fetched once is fetched the next time", t === "b1 pdf.min.js", t); }
w.boxes.get(CACHE).delete(BASE + "news.json"); w.net = async () => { throw new TypeError("offline"); };
{ const t = await w.open("news.json"); eq("a file that is not here is not answered with the page itself", t === "network error", t); }

w = await ready(); let answer; w.net = u => new Promise(r => { answer = () => r(new Response("b3 late")); });
{ const t0 = Date.now(), t = await w.open("index.html", "navigate"); eq("Wi-Fi that brings nothing: the copy opens after a few seconds", t === "b1 index.html", t); const t1 = Date.now(), s = await w.open("sync-client.js"); eq("and its code does not wait as long once more", s === "b1 sync-client.js" && Date.now() - t1 < (t1 - t0) * .7, [s, t1 - t0, Date.now() - t1]); }
w = await ready(); w.net = u => new Promise(r => { answer = () => r(new Response("b3 late")); }); await w.open("index.html", "navigate"); answer(); await sleep(30); w.net = async () => { throw new TypeError("offline"); };
{ const t = await w.open("index.html", "navigate"); eq("what came late is kept for the next time", t === "b3 late", t); }

w = world(); w.net = good("b1"); w.box("margin-2026-08-16-v1"); w.box("margin-shared"); w.box("stopwatch-v3"); await w.event("install"); await w.event("activate");
eq("an old build's box is emptied, the shared files' and another app's stay", [...w.boxes.keys()].sort().join() === [CACHE, "margin-shared", "stopwatch-v3"].sort().join(), [...w.boxes.keys()]);
/* the programs of others are taken over from the build before (b260) */
{ const js = t => new Response(t, { headers: { "content-type": "text/javascript" } }), was = BASE + "pdf-lib.min.js"; w = world(); const asked = []; w.net = async u => { asked.push(u.slice(BASE.length)); return js("new " + u.slice(BASE.length)); };
  const old = w.box("margin-2026-08-16-v1"); await old.put(BASE + "pdf.min.js", js("old reader")); await old.put(was, js("old pdf-lib")); await old.put(BASE + "pdf.worker.min.js", new Response("<html>a page that stood in the way</html>", { headers: { "content-type": "text/html" } })); await old.put(BASE + "sync-client.js", js("old sync"));
  await w.event("install"); await w.event("activate"); w.net = async () => { throw new TypeError("offline"); };
  eq("an update does not fetch the PDF reader once more", await w.open("pdf.min.js") === "old reader" && !asked.includes("pdf.min.js"), asked); eq("what was fetched on one occasion is still there without the net", await w.open("pdf-lib.min.js") === "old pdf-lib");
  eq("but the app's own code is always fetched, and a copy that is no program as well", await w.open("sync-client.js") === "new sync-client.js" && await w.open("pdf.worker.min.js") === "new pdf.worker.min.js", asked);
  w = await ready(); w.net = async () => { throw new TypeError("offline"); }; eq("and nobody is made to fetch what he never used", await w.open("pdf-lib.min.js") === "network error"); }
console.log(bad ? "\n" + bad + " failed" : "\nall service-worker checks passed"); process.exit(bad ? 1 : 0);
