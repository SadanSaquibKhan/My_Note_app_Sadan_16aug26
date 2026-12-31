/* The update itself, on storage the live build has filled (MG-04).

   Two devices run the live build, with sync, and have pages, handwriting and a
   cropped picture; both have changes that were not sent yet, some on the same page.
   Then the new build arrives under the same address, as it does on the tablet. After
   that: back to the live build ("roll back"), used there, and forward again.
   Nothing may be lost at any step, and neither build may be stopped by what the
   other one stored.
   Needs a folder with the older build:
     MARGIN_OLDDIR=<folder with index.html, sync-client.js> node tests/browser-run.mjs update
     MARGIN_SYNCSRV=<folder> for another server
   31 Dec 2026: from b246 to b247, back to b246, used there, and forward again: nothing lost. */
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { startSyncServer } from "./_syncserver.mjs"; import { openDevice } from "./_twodev.mjs"; import { kit, sleep } from "./_browser.mjs";
const T = kit(), here = path.dirname(fileURLToPath(import.meta.url)), NEW = path.join(here, ".."), OLD = process.env.MARGIN_OLDDIR;
if (!OLD) { console.log("  (skipped: MARGIN_OLDDIR is not set)"); T.done(); process.exit(0); }
let root = OLD; const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png" };
const app = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/^\/$/, "/index.html")); if (!f.startsWith(root) || /sw\.js$/.test(f) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream", "cache-control": "no-store" }); fs.createReadStream(f).pipe(r); });
await new Promise(r => app.listen(0, "127.0.0.1", r)); const url = "http://127.0.0.1:" + app.address().port + "/index.html";
const srvDir = process.env.MARGIN_SYNCSRV || path.join(here, "../sync-server"), srv = await startSyncServer({ workerPath: path.join(srvDir, "worker.js"), schemaPath: path.join(srvDir, "schema.sql") });
let A, B; const settle = async (n = 3) => { for (let i = 0; i < n; i++) { await A.sync({ quiet: true }); await B.sync({ quiet: true }); } await sleep(300); };
const add = (d, id, w) => d.call(async function (id, w) { const C = MarginCore, n = await C.getNote(id); await C.saveNote(id, { html: (n.html || "") + "<p>" + w + "</p>" }); }, id, w);
const ink = (d, id, tags) => d.addStrokes(id, tags);
const where = (d, w) => d.find(w);                          /* every record that holds these words */
const onPage = async (d, id, w) => { const n = await d.note(id); return !!n && !n.deletedAt && n.html.includes(w); };
const all = async (d, list) => { const miss = []; for (const [id, w] of list) if (!(await onPage(d, id, w)) && !(await where(d, w)).some(k => /^assets\/ver_/.test(k))) miss.push(w); return miss; };
const tags = (d, id) => d.call(async function (id) { const a = await MarginCore.getPageInk(id); return (a ? a.strokes : []).map(s => s.tag).filter(Boolean).sort().join(); }, id);
const pic = (d, id) => d.call(async function (id) { const a = await MarginCore.getAsset(id); return a && a.blob ? [a.w, a.blob.size, a.orig ? a.orig.size : 0].join() : null; }, id);
const number = dir => (/BUILD\s*=\s*"[^"]*\b(b\d+)"/.exec(fs.readFileSync(path.join(dir, "index.html"), "utf8")) || [])[1], WAS = number(OLD);      /* by the number of the build: since b225 both have the new sync */
const build = d => d.ev(`MarginCore.BUILD.indexOf(${JSON.stringify(WAS)}) >= 0 ? "old" : "new"`);
try {
  A = await openDevice("tablet", { url }); B = await openDevice("laptop", { url }); await A.syncOn(srv.url); await B.syncOn(srv.url);
  T.head("on the live build, with sync:");
  const S = await A.call(async function () { const C = MarginCore, nb = await C.createNotebook("Physics", "blue"), ids = []; const s = await C.createSection(nb.id, "Waves"); for (let i = 0; i < 12; i++) { const n = await C.createNote(nb.id, "S1P" + (i + 1), s.id); await C.saveNote(n.id, { html: "<p>page " + (i + 1) + " as it was first</p>" }); ids.push(n.id); }
    const cv = document.createElement("canvas"); cv.width = 300; cv.height = 200; const g = cv.getContext("2d"); for (let i = 0; i < 300; i++) { g.fillStyle = "hsl(" + i * 7 + ",80%,50%)"; g.fillRect((i * 37) % 300, (i * 53) % 200, 20, 20); } const full = await new Promise(r => cv.toBlob(r, "image/jpeg", .9)); cv.width = 120; g.fillRect(0, 0, 120, 200); const cut = await new Promise(r => cv.toBlob(r, "image/jpeg", .9));
    const p = await C.createImage(ids[2], full, 300, 200); await C.saveAsset(p.id, { orig: full, blob: cut, w: 120, h: 200 }); const n = await C.getNote(ids[2]); await C.saveNote(ids[2], { html: n.html + '<figure class="imgblock" contenteditable="false" data-img="' + p.id + '" data-pct="50"></figure>' });
    const c = await C.getMeta("cfg", {}); await C.setMeta("cfg", Object.assign({}, c, { backupGap: 5 })); return { nb: nb.id, ids, pic: p.id }; });
  await ink(A, S.ids[0], ["ink1", "ink2"]); await settle(2); const words = [];
  const put = async (d, i, w) => { words.push([S.ids[i], w]); await add(d, S.ids[i], w); };
  await put(A, 1, "TABLETSENT"); await put(B, 3, "LAPTOPSENT"); await settle(2);
  T.eq("both devices are on the live build and have the same", await build(A) === "old" && await build(B) === "old" && !(await all(A, words)).length && !(await all(B, words)).length, [await all(A, words), await all(B, words)]);
  await A.offline(true); await B.offline(true);
  await put(A, 5, "TABLETUNSENT"); await put(B, 6, "LAPTOPUNSENT"); await put(A, 7, "BOTHTAB"); await sleep(20); await put(B, 7, "BOTHLAP"); await ink(A, S.ids[8], ["ink3"]); await ink(B, S.ids[0], ["ink4"]);
  await A.call(async function (id) { await MarginCore.deleteNote(id); }, S.ids[11]);

  T.head("the new build arrives:"); root = NEW; await A.offline(false); await B.offline(false); await A.reload(); await B.reload(); await settle(4);
  T.eq("both are on the new build", await build(A) === "new" && await build(B) === "new");
  for (const [d, n] of [[A, "tablet"], [B, "laptop"]]) {
    T.eq(n + ": every word, sent and unsent, is on its page or kept beside it", !(await all(d, words)).length, await all(d, words));
    T.eq(n + ": all handwriting", await tags(d, S.ids[0]) === "ink1,ink2,ink4" && await tags(d, S.ids[8]) === "ink3", [await tags(d, S.ids[0]), await tags(d, S.ids[8])]);
    T.eq(n + ": the picture, cropped, and its whole original", await pic(d, S.pic) === await pic(A, S.pic) && !/,0$/.test(await pic(d, S.pic)), await pic(d, S.pic));
    T.eq(n + ": the page put in the trash is in the trash", !!(await d.note(S.ids[11])).deletedAt);
    T.eq(n + ": a safety copy was made before the first round", await d.call(function () { return new Promise(r => { const q = indexedDB.open("margin-safety", 1); q.onupgradeneeded = () => {}; q.onsuccess = () => { const db = q.result; if (!db.objectStoreNames.contains("copies")) return r(0); const g = db.transaction(["copies"]).objectStore("copies").getAll(); g.onsuccess = () => r(g.result.length); }; }); }) >= 1);
  }
  T.eq("not everything was sent again: the first round moved " + srv.stats.log.filter(e => e.method === "POST").length + " bundles in all", srv.stats.log.filter(e => e.method === "POST").length < 60);
  await put(A, 9, "NEWTAB"); await put(B, 9, "NEWLAP"); await ink(B, S.ids[8], ["ink5"]); await settle(3);
  T.eq("used on the new build: both changes to one page are on it, on both", await onPage(A, S.ids[9], "NEWTAB") && await onPage(A, S.ids[9], "NEWLAP") && await onPage(B, S.ids[9], "NEWTAB") && await onPage(B, S.ids[9], "NEWLAP"));

  T.head("back to the live build:"); root = OLD; await A.reload(); await B.reload(); await settle(3);
  T.eq("both open and sync on the live build", await build(A) === "old" && await build(B) === "old" && (await A.chip()).state === "ok" && (await B.chip()).state === "ok", [await A.chip(), await B.chip()]);
  T.eq("nothing is missing", !(await all(A, words)).length && !(await all(B, words)).length, [await all(A, words), await all(B, words)]);
  await put(A, 4, "BACKTAB"); await put(B, 10, "BACKLAP"); await ink(A, S.ids[0], ["ink6"]); await settle(3);
  T.eq("and it goes on working there", await onPage(B, S.ids[4], "BACKTAB") && await onPage(A, S.ids[10], "BACKLAP") && /ink6/.test(await tags(B, S.ids[0])), await tags(B, S.ids[0]));
  await A.offline(true); await put(A, 5, "BACKUNSENT");

  T.head("forward again:"); root = NEW; await A.offline(false); await A.reload(); await B.reload(); await settle(4);
  for (const [d, n] of [[A, "tablet"], [B, "laptop"]]) { T.eq(n + ": everything from all three stretches", !(await all(d, words)).length, await all(d, words)); T.eq(n + ": all handwriting too", await tags(d, S.ids[0]) === "ink1,ink2,ink4,ink6" && await tags(d, S.ids[8]) === "ink3,ink5", [await tags(d, S.ids[0]), await tags(d, S.ids[8])]); }
  T.eq("no errors in either window", !(A.errors.length + B.errors.length), A.errors.concat(B.errors).slice(0, 3));
} catch (e) { T.eq("the suite ran to its end", false, e.stack || String(e)); }
finally { try { if (A) await A.close(); if (B) await B.close(); } catch {} app.close(); await srv.close(); T.done(); process.exit(process.exitCode || 0); }
