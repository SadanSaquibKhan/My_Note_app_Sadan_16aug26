/* Margin service worker.
   NETWORK-FIRST for the shell (the page + its code): a new build reaches the
   tablet as soon as it is online, and the cache is the offline fallback. It was
   cache-first before, which pinned an installed PWA to whatever build it first
   cached — the build number never moved on the tablet even though sync worked.
   Static assets (icons, the on-demand PDF reader) stay cache-first below.
   bump.py bumps CACHE to match index.html's BUILD on every build. */
const CACHE = "margin-2026-08-16-v265";
const SHELL = ["./", "./index.html", "./manifest.webmanifest",
               "./icon-leaf-192.png", "./icon-leaf-512.png", "./icon-leaf-maskable-512.png"];
/* The PDF reader is 1.4MB and only matters the first time you import a PDF,
   so it is fetched on demand rather than held up as part of the shell — but
   it IS cached once fetched, so importing works with no network afterwards.
   Kept out of SHELL deliberately: a failed fetch of these would otherwise
   fail addAll() and leave the whole app uninstalled. */
const EXTRA = ["./pdf.min.js", "./pdf.worker.min.js", "./sync-client.js", "./news.json", "./privacy.html", "./licences.html"];
/* Programs of others, and they never change under the same name: a newer one of them gets a new file name (tests/same.mjs knows their fingerprints). What the build before has laid by is
   taken over from it. So an update does not fetch 1.4 MB of the PDF reader once more, and pdf-lib, which is only fetched the first time a PDF is saved, is still there after an update
   when there is no internet. */
const SAME = ["./pdf.min.js", "./pdf.worker.min.js", "./pdf-lib.min.js"];
const had = (c, u) => caches.match(new URL(u, self.location).href).then(hit => hit && hit.ok && /javascript/.test(hit.headers.get("content-type") || "") ? c.put(new URL(u, self.location).href, hit).then(() => true) : false).catch(() => false);

/* What another app shares with Margin (a file from Claude, a picture, a text) comes in as a form.
   It is laid into a box of its own, on this device only, and the app is opened: it takes the box
   empty (ffShared in index.html). GitHub cannot take a form, so without this nothing could be
   shared with an app that is only a web page. */
const BOX = "margin-shared";
async function takeShared(req){
  try {
    const f = await req.formData(), box = await caches.open(BOX), files = f.getAll("files").filter(x => x && typeof x === "object" && x.size);
    for (const k of await box.keys()) await box.delete(k);
    let i = 0;
    const put = (blob, name, type) => box.put(new Request("./shared/" + String(100 + i++)),
      new Response(blob, { headers: { "content-type": type || "application/octet-stream", "x-name": encodeURIComponent(name || "") } }));
    for (const x of files) await put(x, x.name, x.type);
    const words = [f.get("text"), f.get("url")].filter(x => typeof x === "string" && x.trim()).join("\n\n");
    if (words && !files.length) await put(new Blob([words]), (String(f.get("title") || "").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 80) || "Shared text") + ".txt", "text/plain");
  } catch (err) {}
  return Response.redirect("./index.html?shared=1", 303);
}

self.addEventListener("install", e => {
  /* Fetch the shell BYPASSING the browser HTTP cache. cache.addAll()/add() obey
     the HTTP cache, and GitHub Pages holds HTML for ~10 min, so a worker that
     installs soon after a deploy could otherwise bake the OLD index.html into the
     NEW cache — the cache name would bump but the bytes would be stale (which is
     part of why the tablet got stuck). { cache: "reload" } forces the network. */
  const fresh = u => new Request(u, { cache: "reload" });
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(SHELL.map(u => c.add(fresh(u)))).then(() => {
        /* best effort, never fatal */
        return Promise.all(EXTRA.filter(u => !SAME.includes(u)).map(u => c.add(fresh(u)).catch(() => {}))
          .concat(SAME.map(u => had(c, u).then(there => there || !EXTRA.includes(u) ? null : c.add(fresh(u)).catch(() => {})))));
      }))
      .then(() => self.skipWaiting())
  );
});
/* Only Margin's own old boxes: another web app at the same address keeps its own. */
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== BOX && k.startsWith("margin-")).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
const PATIENCE = 4000;       // how long the network may take before the copy on the device opens
let slowTill = 0;            // it has just been slow: the next parts of the same page do not wait as long again
/* Kept without what stands behind the "#": an invitation (#join=…) is the key to somebody's notes, and a cache keeps the whole address. */
function keep(e, res){
  if (res.ok){
    const copy = res.clone();
    e.waitUntil(caches.open(CACHE).then(c => c.put(e.request.url.split("#")[0], copy)).catch(() => {}));
  }
  return res;
}
self.addEventListener("fetch", e => {
  if (e.request.method === "POST" && /\/share$/.test(new URL(e.request.url).pathname) && new URL(e.request.url).origin === self.location.origin){
    e.respondWith(takeShared(e.request)); return;
  }
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  /* Sync talks to another host. Caching those replies (or falling back to
     index.html when they fail) would poison a pull with the app's own HTML. */
  if (url.origin !== self.location.origin) return;
  if (/\/pictures\//.test(url.pathname)) return;      // what the browser shows when it asks about installing: never needed without the internet, and not worth a place in the store
  /* The app SHELL — the page itself and its code — is NETWORK-FIRST, so a new
     build reaches the tablet the moment it is online, then falls back to the
     cache offline. It used to be cache-first for everything, which pinned an
     installed PWA to whatever build it first cached: the service worker kept
     serving the old index.html forever, so the build number never moved on the
     tablet even though sync (a different host) worked fine. GitHub Pages answers
     an unchanged file with a tiny 304, so this stays cheap. Big rarely-changing
     assets (icons, the on-demand 1.4MB PDF reader) stay cache-first below so
     they are never re-downloaded. */
  const p = url.pathname;
  const shell = e.request.mode === "navigate" ||
                p === "/" || p.endsWith("/") ||
                p.endsWith("/index.html") ||
                p.endsWith("/sync-client.js") ||
                p.endsWith("/manifest.webmanifest");
  /* An answer that is an error (GitHub has a bad minute) is never kept, and never shown while a good copy
     lies here. And a network that is there but brings nothing is waited for a few seconds only: everything
     Margin needs is on the device. The answer that comes later is kept for the next time. */
  const here = () => caches.match(e.request, { ignoreSearch: true });
  const page = e.request.mode === "navigate" || p.endsWith("/") || p.endsWith("/index.html");
  if (shell){
    const net = fetch(e.request).then(res => keep(e, res));
    const last = () => here().then(hit => hit || (page ? caches.match("./index.html") : null)).then(hit => hit || Response.error());
    e.waitUntil(net.catch(() => {}));                 // an answer that comes late is still kept
    const late = new Promise(go => setTimeout(go, Date.now() < slowTill ? 700 : PATIENCE, null));
    e.respondWith(Promise.race([net, late]).then(res => {
      if (res && (res.ok || res.type === "opaqueredirect")){ slowTill = 0; return res; }
      if (!res) slowTill = Date.now() + 20000;
      return here().then(hit => hit || res || net);
    }).catch(last));
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => keep(e, res)))
      .catch(() => Response.error())
  );
});
