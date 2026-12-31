/* Bad moments, acted out (MG-04): a day in aeroplane mode on both devices, the app
   closed in the middle of a sync, a clock that is hours wrong, a full disk, an update
   that arrives while the other device is still on the old build — and an ordinary
   evening: how long until a word typed on one is on the other, with nobody pressing
   anything, and how often the server is asked when nobody does anything.
   Run: node tests/browser-run.mjs badmoments      BAD_ONLY=day,closed,... for some
   MARGIN_SYNCSRV=<folder> another server     MARGIN_OLDAPP=<url> also an old build */
import { fileURLToPath } from "node:url";
import { startSyncServer } from "./_syncserver.mjs"; import { openDevice, dumpAll } from "./_twodev.mjs"; import { kit, sleep, line } from "./_browser.mjs";
const T = kit(), only = (process.env.BAD_ONLY || "").split(",").filter(Boolean), want = k => !only.length || only.includes(k);
const srv = await startSyncServer({ workerPath: process.env.MARGIN_SYNCSRV ? process.env.MARGIN_SYNCSRV + "/worker.js" : fileURLToPath(new URL("../sync-server/worker.js", import.meta.url)) });
let A, B; const both = [];
const until = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await sleep(100); } };
const settle = async (n = 3) => { for (let i = 0; i < n; i++) { await A.sync({ quiet: true }); await B.sync({ quiet: true }); } await sleep(250); };
const book = async (title, lines = 20) => { const r = await A.call(async function (title, lines) { const C = MarginCore, nb = await C.createNotebook(title, "blue"), n = (await C.notesIn(nb.id))[0]; let h = ""; for (let i = 1; i <= lines; i++) h += "<p>line " + i + " the quick brown fox</p>"; await C.saveNote(n.id, { html: h }); return { nb: nb.id, n: n.id }; }, title, lines); await settle(1); await A.open(r.nb, r.n); await B.open(r.nb, r.n); return r; };
const has = async (d, id, w) => { const n = await d.note(id); return !!n && !n.deletedAt && n.html.replace(/&nbsp;/g, " ").includes(w); };
const sees = async (d, w) => (await d.bodyText()).replace(/\u00a0/g, " ").includes(w);
const word = d => d.ev(`document.getElementById("syncWord") ? document.getElementById("syncWord").textContent : "(this build has no words)"`);
/* everything on both devices, compared: same records, same contents */
const differ = () => Promise.all([A, B].map(d => d.call(async function () { const S = SyncCore, C = MarginCore, out = {}; for (const s of C.SYNC_STORES || []) await new Promise(async res => { const db = await C.open(); const q = db.transaction([s]).objectStore(s).getAll(); q.onsuccess = () => { q.result.forEach(r => { out[s + "/" + r.id] = S.print ? S.print(s, r) : JSON.stringify([r.html, r.title, (r.strokes || []).map(x => x.id), !!r.deletedAt]); }); res(); }; }); return out; }))).then(([a, b]) => [...new Set(Object.keys(a).concat(Object.keys(b)))].filter(k => a[k] !== b[k]));

try {
  A = await openDevice("tablet", { skew: 0 }); B = await openDevice("laptop", { width: 1200, height: 900 });
  await A.syncOn(srv.url); await B.syncOn(srv.url); await settle(1);

  if (want("quick")) {
    T.head("an ordinary evening: both open, nobody presses Sync:");
    const p = await book("Evening"); const t = [];
    for (let i = 0; i < 3; i++) { await A.caret("line " + (3 + i) + " the quick brown fox"); await A.type(" word" + i + "x", 5); const t0 = Date.now(); const ok = await until(() => sees(B, "word" + i + "x"), 20000); t.push(ok ? (Date.now() - t0) / 1000 : 99); await sleep(700); }
    T.eq("a word typed on the tablet is on the laptop's screen within seconds (" + t.map(x => x.toFixed(1)).join(", ") + " s)", Math.max(...t) < 8, t);
    T.eq("both say so in plain words", await until(async () => /saved on both/.test(await word(A)) && /saved on both/.test(await word(B)), 30000), [await word(A), await word(B)]);      // "I have everything" is told at most every twenty seconds (B3)
    await A.offline(true); await A.ev(`window.dispatchEvent(new Event("offline"))`);
    await A.caret("line 9 the quick brown fox"); await A.type(" offlineword", 5); await sleep(3600);
    T.eq("cut off, the tablet says how many changes are waiting", /1 change waiting/.test(await word(A)), await word(A));
    await A.offline(false); await A.ev(`window.dispatchEvent(new Event("online"))`);
    T.eq("back on the net it goes by itself", await until(() => sees(B, "offlineword"), 25000));
    srv.stats.reset(); await sleep(20000); const n = srv.stats.requests, r = srv.stats.rowsRead, w = srv.stats.rowsWritten;
    T.eq("left alone for 20 s, the two ask " + n + " times, read " + r + " rows, write " + w + ": about " + Math.round(n * 180 * 10) + " questions in a day of ten hours", n <= 14 && w <= 2, { n, r, w });
  }

  if (want("day")) {
    T.head("a day in aeroplane mode on both, both used, the app closed and opened in between:");
    const p = await book("Flight"); await A.offline(true); await B.offline(true);
    await A.caret("line 4 the quick brown fox"); await A.type(" MORNINGTAB", 5); await A.approach(); const g = await A.call(function () { const r = document.getElementById("paper").getBoundingClientRect(); return { x: r.left + 200, y: r.top + 300 }; }); await A.pen(line(g.x, g.y, g.x + 160, g.y + 20, 10)); await sleep(1500);
    await B.caret("line 16 the quick brown fox"); await B.type(" MORNINGLAP", 5); await sleep(900);
    const made = async (d, t) => d.call(async function (nb, t) { const C = MarginCore; const n = await C.createNote(nb, t, null); await C.saveNote(n.id, { html: "<p>written in the air: " + t + "</p>" }); return n.id; }, p.nb, t);
    const n1 = await made(A, "FromTablet"), n2 = await made(B, "FromLaptop");
    for (const d of [A, B]) { await d.setSkew(20 * 3600e3); await d.reload(); await sleep(400); }
    await A.open(p.nb, p.n); await B.open(p.nb, p.n);
    await A.caret("line 4 the"); await A.type(" EVENINGTAB", 5); await sleep(900); await B.caret("line 18 the"); await B.type(" EVENINGLAP", 5); await sleep(900);
    await A.offline(false); await B.offline(false); await settle(3);
    for (const [d, n] of [[A, "tablet"], [B, "laptop"]]) { T.eq(n + ": everything both wrote that day is on the page", (await Promise.all(["MORNINGTAB", "MORNINGLAP", "EVENINGTAB", "EVENINGLAP"].map(w => has(d, p.n, w)))).every(Boolean)); T.eq(n + ": the pages made in the air are there, and what the pen drew", await has(d, n1, "FromTablet") && await has(d, n2, "FromLaptop") && ((await d.ink(p.n)) || {}).n === 1, await d.ink(p.n)); }
    const df = await differ(); T.eq("the two devices hold exactly the same", !df.length, df.slice(0, 5));
    for (const d of [A, B]) { await d.setSkew(0); await d.reload(); }
  }

  if (want("closed")) {
    T.head("the app is closed in the middle of a sync:");
    const p = await book("Closed", 12);
    await A.call(async function (nb) { const C = MarginCore; for (let i = 0; i < 90; i++) { const n = await C.createNote(nb, "Bulk " + i, null); await C.saveNote(n.id, { html: "<p>bulk page " + i + "</p>" }); } }, p.nb);
    srv.faults.delayMs = 250; const was = srv.stats.requests; await A.ev(`document.getElementById("syncChip").click()`);
    await until(() => srv.stats.log.slice(was).filter(e => e.method === "POST" && e.status === 200).length >= 1, 8000); await A.kill(); srv.faults.delayMs = 0; const had = srv.db.prepare("SELECT COUNT(*) AS n FROM records WHERE body LIKE '%bulk page%'").get().n;
    await A.boot(); await settle(2);
    const n = await B.call(async function (nb) { return (await MarginCore.notesIn(nb)).filter(n => /^Bulk/.test(n.title)).length; }, p.nb);
    T.eq("closed when " + had + " of 90 pages had gone; opened again: all 90 on the laptop, each once", n === 90, n);
    /* and on the receiving side */
    await A.call(async function (nb) { const C = MarginCore; for (const n of (await C.notesIn(nb)).filter(n => /^Bulk/.test(n.title))) await C.saveNote(n.id, { html: n.html + "<p>second round</p>" }); }, p.nb); await A.sync();
    srv.faults.delayMs = 120; await B.ev(`document.getElementById("syncChip").click()`); await sleep(420); await B.kill(); srv.faults.delayMs = 0; await B.boot(); await settle(2);
    const m = await B.call(async function (nb) { return (await MarginCore.notesIn(nb)).filter(n => /^Bulk/.test(n.title) && n.html.split("second round").length === 2).length; }, p.nb);
    T.eq("closed while receiving; opened again: all 90 changes are there, each once", m === 90, m);
  }

  if (want("clock")) {
    T.head("the laptop's clock is two days ahead, then the tablet changes the same page later:");
    const p = await book("Clock"); await B.setSkew(48 * 3600e3); await B.reload(); await B.open(p.nb, p.n);
    await B.caret("line 5 the quick brown fox"); await B.type(" FROMFUTURE", 5); await sleep(900); await settle(1);
    await A.caret("line 5 the"); await A.type(" LATERBUTEARLIER", 5); await sleep(900); await settle(2);
    for (const [d, n] of [[A, "tablet"], [B, "laptop"]]) T.eq(n + " has both changes", await has(d, p.n, "FROMFUTURE") && await has(d, p.n, "LATERBUTEARLIER"));
    await A.call(async function (id) { const C = MarginCore, n = await C.getNote(id); await C.saveNote(id, { html: n.html.replace(/<p>line 7 [^<]*<\/p>/, "") }); }, p.n); await settle(2);
    T.eq("a line the tablet takes out stays out, whatever the clocks say", !(await has(A, p.n, "line 7 ")) && !(await has(B, p.n, "line 7 ")));
    await B.setSkew(-5 * 3600e3); await B.reload(); await B.open(p.nb, p.n); await B.caret("line 9 the quick brown fox"); await B.type(" FROMPAST", 5); await sleep(900); await settle(2);
    T.eq("and with a clock five hours behind", await has(A, p.n, "FROMPAST") && await has(A, p.n, "FROMFUTURE")); await B.setSkew(0); await B.reload();
  }

  if (want("full")) {
    T.head("the tablet's storage is full, every write to the notes is refused:");
    const p = await book("Full");
    /* the way a full disk really looks to the app: the write seems to go, then the
       browser takes the whole step back */
    await A.ev(`(function(){ const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function(){ const r = put.apply(this, arguments), t = this.transaction; if (window.__full && t.db.name === "margin") Promise.resolve().then(() => { try { t.abort(); } catch (e) {} }); return r; }; window.__full = true; })()`);
    const msg = () => A.ev(`document.getElementById("notice").hidden ? "" : document.getElementById("noticeText").textContent`);
    await B.caret("line 3 the quick brown fox"); await B.type(" WHILEFULL", 5); await sleep(900); await B.sync();
    await A.caret("line 8 the quick brown fox"); await A.type(" TYPEDWHENFULL", 5); await sleep(1600);
    T.eq("what was typed is still on the screen", await sees(A, "TYPEDWHENFULL"));
    T.eq("the app does not claim that it is saved, and says why", await A.ev(`document.body.dataset.save`) !== "saved" && /storage of this device is full/.test(await msg()), [await A.ev(`document.body.dataset.save`), await msg()]);
    await A.addStrokes(p.n, ["never"]).catch(() => {}); await A.approach(); const g = await A.call(function () { const r = document.getElementById("paper").getBoundingClientRect(); return { x: r.left + 200, y: r.top + 420 }; });
    await A.pen(line(g.x, g.y, g.x + 160, g.y + 20, 10)); await sleep(1500);
    await A.sync({ quiet: true });
    await A.ev(`window.__full = false`); await sleep(7500);
    T.eq("with room again it is saved by itself, without another key", await has(A, p.n, "TYPEDWHENFULL"));
    await settle(2);
    T.eq("it is on the laptop, and the laptop's words, refused before, are on the tablet", await has(B, p.n, "TYPEDWHENFULL") && await has(A, p.n, "WHILEFULL"), [await has(B, p.n, "TYPEDWHENFULL"), await has(A, p.n, "WHILEFULL")]);
    T.eq("so is the stroke drawn while nothing could be written", ((await A.ink(p.n)) || {}).n === 1 && ((await B.ink(p.n)) || {}).n === 1, [await A.ink(p.n), await B.ink(p.n)]);
  }

  if (want("pics")) {
    T.head("the same picture cropped on both while apart, on a server without a file store:");
    const p = await book("Crops", 3);
    const id = await A.call(async function (n) { const C = MarginCore, cv = document.createElement("canvas"); cv.width = 260; cv.height = 180; const g = cv.getContext("2d"); for (let i = 0; i < 300; i++) { g.fillStyle = "hsl(" + i * 11 + ",80%,50%)"; g.fillRect((i * 37) % 260, (i * 53) % 180, 18, 18); } const a = await C.createImage(n, await new Promise(r => cv.toBlob(r, "image/jpeg", .9)), 260, 180); const x = await C.getNote(n); await C.saveNote(n, { html: x.html + '<figure class="imgblock" contenteditable="false" data-img="' + a.id + '" data-pct="50"></figure>' }); return a.id; }, p.n); await settle(2);
    const print = d => d.call(async function (id) { const a = await MarginCore.getAsset(id); if (!a || !a.blob) return null; const h = async b => b ? b.size + ":" + Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await b.arrayBuffer()))).slice(0, 6).join() : "-"; return [a.w, await h(a.blob), await h(a.orig)].join("|"); }, id);
    T.eq("the picture itself had arrived", (await print(B)) && (await print(A)) === (await print(B)), [await print(A), await print(B)]);
    await A.offline(true); await B.offline(true);
    const crop = (d, c, w) => d.call(async function (id, c, w) { const a = await MarginCore.getAsset(id), cv = document.createElement("canvas"); cv.width = w; cv.height = 70; const g = cv.getContext("2d"); g.fillStyle = c; g.fillRect(0, 0, w, 70); const b = await new Promise(r => cv.toBlob(r, "image/jpeg", .9)); await MarginCore.saveAsset(id, { orig: a.orig || a.blob, blob: b, w, h: 70 }); }, id, c, w);
    await crop(A, "red", 90); await sleep(40); await crop(B, "blue", 110); await A.offline(false); await B.offline(false); await settle(4);
    const a = await print(A), b = await print(B); T.eq("both show the same crop, and both can still undo it", a === b && /^110\|/.test(a) && !/\|-$/.test(a), [a, b]);
  }

  if (want("two")) {
    T.head("two windows of the app on the laptop, the same page open in both:");
    const p = await book("Windows"); const w2 = await B.openWindow(), first = B.cdp;
    B.cdp = w2.cdp; await B.boot("#/nb/" + p.nb + "/note/" + p.n); await sleep(900);
    await B.caret("line 6 the quick brown fox"); await B.type(" SECONDWINDOW", 5); await sleep(1600); B.cdp = first; await sleep(700);
    T.eq("typed in one, it is in the other", await until(() => sees(B, "SECONDWINDOW"), 8000));
    await B.caret("line 12 the quick brown fox"); await B.type(" FIRSTWINDOW", 5); await sleep(1200); await settle(2);
    T.eq("typing in the other afterwards keeps both, here and on the tablet", (await Promise.all([A, B].flatMap(d => ["SECONDWINDOW", "FIRSTWINDOW"].map(w => has(d, p.n, w))))).every(Boolean));
    await fetch((process.env.MARGIN_CDP || "http://127.0.0.1:9222") + "/json/close/" + w2.id).catch(() => {}); B.tabs = B.tabs.filter(w => w.id !== w2.id);
  }

  if (process.env.MARGIN_OLDAPP && want("old")) {
    T.head("the tablet still runs the old build, the laptop has the new one:");
    const p = await book("Mixed"); await A.close(); A = await openDevice("tablet (old build)", { url: process.env.MARGIN_OLDAPP }); await A.syncOn(srv.url); await settle(2);
    await A.open(p.nb, p.n); await A.caret("line 5 the quick brown fox"); await A.type(" OLDBUILD", 5); await sleep(1200); await A.sync(); await B.sync(); await sleep(600);
    T.eq("what the old build writes arrives on the new one", await has(B, p.n, "OLDBUILD") && await until(() => sees(B, "OLDBUILD"), 6000));
    await B.caret("line 15 the quick brown fox"); await B.type(" NEWBUILD", 5); await sleep(1200); await B.sync(); await A.sync(); await sleep(600);
    T.eq("and the other way round", await has(A, p.n, "NEWBUILD") && await has(A, p.n, "OLDBUILD"));
    await A.close(); A = await openDevice("tablet"); await A.syncOn(srv.url); await settle(2); await A.open(p.nb, p.n);
    T.eq("the tablet updated: everything is there", await has(A, p.n, "NEWBUILD") && await has(A, p.n, "OLDBUILD"));
  }
  const errs = A.errors.concat(B.errors).filter(e => !/did not accept the write|did not take the change/.test(e));      /* those are the full disk above, refused on purpose */
  T.eq("no errors in either window", !errs.length, errs.slice(0, 3));
} catch (e) { T.eq("the suite ran to its end", false, e.stack || String(e)); }
finally { try { if (A) await A.close(); if (B) await B.close(); } catch {} await srv.close(); T.done(); process.exit(process.exitCode || 0); }
