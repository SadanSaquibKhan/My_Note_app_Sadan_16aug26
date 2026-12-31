/* The step his tablet really takes from one build to the next (31 Dec 2026).

   `update-browser.mjs` leaves the service worker and the browser's own cache out. Here both are in: the old build runs with its worker, has notes and
   copies them; then the new files lie under the same address, sent as GitHub Pages sends them ("keep this for ten minutes"). He opens the app again, twice:
   once within these ten minutes, once long after them. The app lies in a folder of the address, as on GitHub, and is opened by the folder's name alone the
   first time and by "index.html" the second time: what asks for a file outside of its folder gets nothing. At no moment may the new page work with the old sync-client.js, nothing may be lost, and at the end
   the new build opens without the internet too.
     MARGIN_OLDDIR=<a whole older build, with its sw.js> node tests/browser-run.mjs swupdate */
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto"; import { fileURLToPath } from "node:url";
import { startSyncServer } from "./_syncserver.mjs"; import { openDevice } from "./_twodev.mjs"; import { kit, sleep } from "./_browser.mjs";
const T = kit(), here = path.dirname(fileURLToPath(import.meta.url)), NEW = path.join(here, ".."), OLD = process.env.MARGIN_OLDDIR;
if (!OLD || !fs.existsSync(path.join(OLD, "sw.js"))) { console.log("  (skipped: MARGIN_OLDDIR is not a whole older build)"); T.done(); process.exit(0); }
const number = dir => (/BUILD\s*=\s*"[^"]*\b(b\d+)"/.exec(fs.readFileSync(path.join(dir, "index.html"), "utf8")) || [])[1], WAS = number(OLD), IS = number(NEW);
const REV = (/SYNC_REV = (\d+)/.exec(fs.readFileSync(path.join(NEW, "index.html"), "utf8")) || [])[1];
const BASE = "/a-name_of-the_folder/", lost = [];
let root = OLD, down = false, keep = 600; const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png" };
const app = http.createServer((q, r) => {
  if (down) { q.socket.destroy(); return; }
  const asked = decodeURIComponent(new URL(q.url, "http://x").pathname), f = path.join(root, asked.slice(BASE.length - 1).replace(/\/$/, "/index.html"));
  if (!asked.startsWith(BASE) || !f.startsWith(root) || !fs.existsSync(f)) { if (asked !== "/favicon.ico") lost.push(asked); r.writeHead(404); r.end(); return; }
  const b = fs.readFileSync(f), tag = '"' + createHash("sha1").update(b).digest("hex").slice(0, 16) + '"', head = { "cache-control": "max-age=" + keep, etag: tag, "content-type": types[path.extname(f)] || "application/octet-stream" };
  if (q.headers["if-none-match"] === tag) { r.writeHead(304, head); r.end(); return; }
  r.writeHead(200, head); r.end(b);
});
await new Promise(r => app.listen(0, "127.0.0.1", r)); const site = "http://127.0.0.1:" + app.address().port + BASE; let url = site;
const srv = await startSyncServer({ workerPath: path.join(NEW, "sync-server/worker.js"), schemaPath: path.join(NEW, "sync-server/schema.sql") });
let A;
const now = async () => { try { return await A.ev(`(function(){ var c = window.MarginCore, s = window.SyncCore; return { b: c ? (/b\\d+/.exec(c.BUILD) || [""])[0] : "", rev: s ? s.REV : 0, held: !!navigator.serviceWorker.controller }; })()`); } catch (e) { return null; } };
/* closed and opened again; the kit's own `reload` throws the worker away, and here it is the worker that matters */
const open = async () => { await A.cdp.send("Page.navigate", { url: "about:blank" }); await sleep(200); await A.cdp.send("Page.navigate", { url });
  await A.wait(`document.readyState === "complete" && typeof MarginCore === "object" && !!MarginCore.deviceId()`, "open"); };
const watch = async ms => { const seen = []; for (const t = Date.now(); Date.now() - t < ms; await sleep(150)) { const n = await now(); if (n && n.b) { const k = n.b + " with helper " + n.rev + (n.held ? ", worker" : ""); if (seen[seen.length - 1] !== k) seen.push(k); } } return seen; };
try {
for (keep of [600, 0]) {
  root = OLD; down = false; url = keep ? site : site + "index.html";
  A = await openDevice("tablet", { url });
  await A.cdp.send("Network.setBypassServiceWorker", { bypass: false }); await A.cdp.send("Network.setCacheDisabled", { cacheDisabled: false });
  T.head((keep ? "he opens it within the ten minutes" : "he opens it long after the ten minutes") + ". The old build, with its worker:");
  await open(); await A.wait(`navigator.serviceWorker.getRegistration().then(r => !!(r && r.active))`, "the old worker stands", 40000); await open();
  const first = await now(); T.eq("it is " + WAS + " and its worker is in charge", first.b === WAS && first.held, first);
  await A.call(async function (u) { await MarginCore.setMeta("syncUrl", u); await MarginCore.setMeta("syncKey", "test-key"); }, srv.url); await open(); await sleep(1500);
  const id = await A.call(async function () { const C = MarginCore, nb = await C.createNotebook("Physics", "blue"), s = await C.createSection(nb.id, "Waves"), n = await C.createNote(nb.id, "S1P1"); await C.saveNote(n.id, { html: "<p>BEFOREWORD</p>", sectionId: s.id }); return n.id; });
  await A.addStrokes(id, ["ink1", "ink2"]); await A.sync({ quiet: true });

  T.head("the new files lie there, he opens the app again:"); root = NEW;
  const go = open(); const seen = await watch(15000); await go; console.log("     seen: " + seen.join(" -> "));
  if (!keep) T.eq("the new build is there at the first opening", seen.some(s => s.startsWith(IS + " ")), seen);
  T.eq("the new page never had the old helper", !seen.some(s => s.startsWith(IS + " ") && !s.includes("helper " + REV) && !s.includes("helper 0")), seen);
  await open(); await sleep(1500); const second = await now();
  T.eq("at the second opening: new page, new helper, new worker", second.b === IS && String(second.rev) === REV && second.held, second);
  T.eq("only the new worker's box is left", await A.call(async function () { return (await caches.keys()).filter(k => /^margin-20/.test(k)).join(); }) === (/CACHE = "([^"]+)"/.exec(fs.readFileSync(path.join(NEW, "sw.js"), "utf8")) || [])[1]);
  await A.call(async function (id) { const C = MarginCore, n = await C.getNote(id); await C.saveNote(id, { html: n.html + "<p>AFTERWORD</p>" }); }, id); await A.sync({ quiet: true });
  const n = await A.note(id); T.eq("the words of both builds are on the page", /BEFOREWORD/.test(n.html) && /AFTERWORD/.test(n.html), n.html);
  T.eq("and the handwriting", await A.call(async function (id) { return ((await MarginCore.getPageInk(id)) || { strokes: [] }).strokes.length; }, id) === 2);
  T.eq("copying is in order", (await A.chip()).state === "ok", await A.chip());

  T.head("without the internet:"); down = true; await open(); await sleep(1500); const off = await now();
  T.eq("the new build opens from the tablet itself, with its helper", off && off.b === IS && String(off.rev) === REV, off);
  T.eq("no errors", !A.errors.length, A.errors);
  T.eq("every file was asked for inside the app's folder and was there", !lost.length, [...new Set(lost)]);
  await A.close();
}
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 600)); }
app.close(); if (srv.close) srv.close(); T.done(); process.exit(process.exitCode || 0);
