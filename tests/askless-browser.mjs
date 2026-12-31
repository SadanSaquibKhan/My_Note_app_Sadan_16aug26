/* A device that is alone asks the server less often (B3), in a real browser: what only a browser can show.

   How often it asks when the laptop has not been there for a while; that a line written with the pen goes out once, and still two seconds after the
   last stroke; that the laptop, when it is opened, asks at once and the tablet notices within half a minute; that the browser does not ask "may I?"
   before every question; and what he reads when the free amount of the day is used up at the server. What a whole day costs is counted in
   askless.mjs. MARGIN_SYNCSRV=<folder> tries another server.
   Run: node tests/browser-run.mjs askless */
import { fileURLToPath } from "node:url";
import { sleep, kit, line } from "./_browser.mjs";
import { openDevice } from "./_twodev.mjs";
import { startSyncServer } from "./_syncserver.mjs";

const T = kit(), srv = await startSyncServer({ workerPath: process.env.MARGIN_SYNCSRV ? process.env.MARGIN_SYNCSRV + "/worker.js" : fileURLToPath(new URL("../sync-server/worker.js", import.meta.url)) });
const until = async (f, ms, step = 100) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return Date.now() - t; await sleep(step); } return -1; };
let A, B;
try {
  A = await openDevice("tablet"); B = await openDevice("laptop"); await A.syncOn(srv.url); await B.syncOn(srv.url);
  const me = await A.ev("MarginCore.deviceId()"), him = await B.ev("MarginCore.deviceId()");
  const asked = (id, from) => srv.stats.log.filter(e => e.t >= from && /^\/changes/.test(e.path) && e.path.includes("device=" + encodeURIComponent(id))), sent = from => srv.stats.log.filter(e => e.t >= from && e.method === "POST" && /^\/rows/.test(e.path)).length;
  const word = d => d.ev(`document.getElementById("syncWord").textContent`), long = d => d.ev(`document.getElementById("syncChip").title`), waits = d => d.ev(`/waiting/.test(document.getElementById("syncChip").title)`);
  const P = await A.call(async function(){ const C = MarginCore, nb = await C.createNotebook("Alone", "blue"), n = (await C.notesIn(nb.id))[0]; await C.saveNote(n.id, { html: "<p>first line</p>" }); return { nb: nb.id, n: n.id }; });
  for (const d of [A, B]) await d.cdp.send("Network.setCacheDisabled", { cacheDisabled: false });          /* as at home: "may I?" is remembered in the same store */
  await A.sync(); await B.sync(); await B.sync(); await A.sync(); let t0 = Date.now(); await sleep(13000);
  T.head("both are there:"); T.eq("each asks every few seconds, as it always did", asked(me, t0).length >= 2 && asked(him, t0).length >= 2, [asked(me, t0).length, asked(him, t0).length]);

  T.head("the laptop is shut, and that was a quarter of an hour ago:");
  await B.cdp.send("Page.navigate", { url: "about:blank" }); await sleep(600); srv.db.prepare("UPDATE visits SET at = at - 900000 WHERE device = ?").run(him);
  await A.reload(); await A.open(P.nb, P.n); await A.approach(); await until(() => asked(me, Date.now() - 1500).length > 0, 12000); await sleep(1500);
  t0 = Date.now(); srv.stats.preflights = 0; await sleep(20000); T.eq("in twenty seconds the tablet asks once at most (it was five times)", asked(me, t0).length <= 1, asked(me, t0).length);
  const box = await A.call(function(){ var b = document.getElementById("paper").getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height }; }); let k = 0;
  const stroke = async () => { const x = box.l + 90 + (k % 12) * 40, y = box.t + box.h * .4 + Math.floor(k / 12) * 40; k++; await A.pen(line(x, y, x + 24, y + 14, 12)); };
  t0 = Date.now(); for (let i = 0; i < 6; i++) { await stroke(); await sleep(850); } const end = Date.now(); const took = await until(async () => sent(t0) > 0 && !(await waits(A)), 9000);
  T.eq("six strokes, one after the other, go out once and not six times", sent(t0) === 1 || sent(t0) === 2, sent(t0));
  T.eq("within a few seconds after the last one everything is on the server", took >= 0 && Date.now() - end < 7000 && (await A.ink(P.n)).n === 6, [took, Date.now() - end]);
  t0 = Date.now(); let first = 0; while (Date.now() - t0 < 25000) { await stroke(); await sleep(800); if (!first && sent(t0)) first = Date.now() - t0; }
  T.eq("he writes on without a pause: after twenty seconds at the latest it goes out all the same", first > 0 && first < 24000, first);
  await until(async () => !(await waits(A)), 9000);

  T.head("the laptop is opened again:");
  t0 = Date.now(); await B.boot(); const his = await until(() => asked(him, t0).length > 0, 15000), t1 = Date.now(); T.eq("it asks as soon as it is open", his >= 0 && his < 9000, his);
  T.eq("and has everything that was written meanwhile", await until(async () => { const i = await B.ink(P.n); return i && i.n === k; }, 15000) >= 0, [await B.ink(P.n).then(i => i && i.n), k]);
  const near = await until(() => { const l = asked(me, t1); return l.length > 1 && l[l.length - 1].t - l[l.length - 2].t < 6000; }, 45000); T.eq("within half a minute the tablet has noticed, and asks every few seconds again", near >= 0 && near < 37000, near);
  const may = srv.stats.preflights, all = srv.stats.log.filter(e => e.t >= t0 - 45000).length; T.eq("the browser asks \"may I?\" now and then, not before every request", may > 0 && may < all / 2, [may, all]);

  T.head("the free amount of the day is used up at the server (Cloudflare's own page, which the app may not read):");
  await A.sync(); await B.sync(); await A.sync(); srv.faults.spent = true; t0 = Date.now(); const n0 = srv.stats.requests + srv.stats.preflights;
  while (Date.now() - t0 < 30000) { await stroke(); await sleep(1300); }
  const cost = srv.stats.requests + srv.stats.preflights - n0; T.eq("thirty seconds of writing: the tablet does not hammer at the door", cost > 0 && cost <= 12, cost); await sleep(2500);
  T.eq("it says that copying is paused, and how much is waiting; not that something is broken", /^copying is paused · 1 change waiting$/.test(await word(A)) && (await A.chip()).state !== "err" && (await A.chip()).text === "Sync", [await word(A), await A.chip()]);
  T.eq("a tap on the sign says why, until when, and that nothing is lost", /free in a day is used up; then it goes on by itself at .*\d\d.*1 change waiting on this device; it goes out then\. You can go on working: everything is safe here/.test(await long(A)), await long(A));
  await A.flush(); T.eq("what he writes meanwhile is stored on the tablet", (await A.ink(P.n)).n === k, [(await A.ink(P.n)).n, k]);
  srv.faults.spent = "seen"; await A.sync({ quiet: true }); await sleep(2500); T.eq("where the page can be read, it is sure of it", /^paused until .*\d\d.* · 1 change waiting$/.test(await word(A)) && /^What the server does for free in a day is used up\. It goes on by itself at/.test(await long(A)), [await word(A), await long(A)]);
  srv.faults.spent = false; srv.faults.noWrites = true; await A.sync({ quiet: true }); await sleep(2500); T.eq("the same when only the writing of the database is used up; and no page is called unsendable", /^paused until /.test(await word(A)) && !/cannot be sent/.test(await long(A)), await long(A));
  srv.faults.noWrites = false; await A.ev(`window.dispatchEvent(new Event("online"))`); const back = await until(async () => !(await waits(A)) && /all saved|sent/.test(await word(A)), 12000);
  T.eq("it is over: everything goes out by itself", back >= 0, [back, await word(A)]); await B.sync(); await sleep(300); T.eq("and the laptop has it all", (await B.ink(P.n)).n === k, [(await B.ink(P.n)).n, k]);
  T.eq("no error in either app", !A.errors.length && !B.errors.length, A.errors.concat(B.errors));
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e)); }
finally { try { await A.close(); await B.close(); } catch {} await srv.close(); T.done(); process.exit(process.exitCode || 0); }
