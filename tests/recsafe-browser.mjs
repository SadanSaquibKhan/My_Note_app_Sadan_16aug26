/* A recording is kept on disk as it goes, and survives the app being cut off (b211).

   Until b211 a recording existed only in memory until Stop was pressed: the
   tablet closing the app, a reload, a new build arriving or a full disk at the
   moment of saving each threw the whole lecture away, and nothing said so.

   Chrome is started with a pretend microphone (see browser-run.mjs), so this
   makes real recordings through the real Record button.
   Run: node tests/browser-run.mjs recsafe */
import { openTab, makeFixture, openNote, call, ev, sleep, waitFor, APP, kit } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: 876, height: 1300, dpr: 1 });
const cdp = tab.cdp;
const click = id => ev(cdp, `document.getElementById(${JSON.stringify(id)}).click()`);
const recs = noteId => call(cdp, async function(noteId){ const l = await MarginCore.audioFor(noteId);
  return (l || []).filter(a => !a.deletedAt).map(a => ({ id: a.id, dur: a.dur, size: a.blob ? a.blob.size : 0, type: a.blob ? a.blob.type : "", startedAt: a.startedAt, pages: (a.pages || []).length })); }, noteId);
const pieces = () => call(cdp, async function(){ const S = window.MarginRec.store; const ss = await S.sessions(); let n = 0; for (const s of ss) n += (await S.parts(s.sid)).length; return { sessions: ss.length, parts: n }; });
/* does the browser's own player know how long it is, and can it move within it? */
const playable = (noteId, idx) => call(cdp, async function(noteId, idx){
  const l = (await MarginCore.audioFor(noteId)).filter(a => !a.deletedAt); const a = l[idx]; if (!a || !a.blob) return { ok: false, why: "no blob" };
  const au = new Audio(); au.preload = "auto"; au.src = URL.createObjectURL(a.blob);
  const meta = await new Promise(res => { au.onloadedmetadata = () => res(true); au.onerror = () => res(false); setTimeout(() => res(false), 5000); });
  if (!meta) return { ok: false, why: "no metadata" };
  const d = au.duration; const want = Math.max(0.5, a.dur / 2);
  const seeked = await new Promise(res => { au.onseeked = () => res(true); setTimeout(() => res(false), 5000); try { au.currentTime = want; } catch (e) { res(false); } });
  return { ok: true, duration: d, finite: isFinite(d), dur: a.dur, seeked, at: au.currentTime, want }; }, noteId, idx);
const setKbps = v => ev(cdp, `(function(){ var s = document.getElementById("setRecKbps"); s.value = ${JSON.stringify(String(v))}; s.dispatchEvent(new Event("change")); return s.value; })()`);
try {
  const fx = await makeFixture(cdp, { pages: 3, lines: 20 });
  const P = fx.pages;
  await openNote(cdp, fx, 0);
  const mic = await call(cdp, async function(){ try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach(t => t.stop()); return true; } catch (e) { return String(e); } });
  T.eq("(setup) this browser has a microphone to record from", mic === true, mic);

  T.head("an ordinary recording, started and stopped:");
  await click("recBtn"); await sleep(9500);
  let pc = await pieces();
  T.eq("while it runs, its pieces are already on disk", pc.sessions === 1 && pc.parts >= 2, pc);
  T.eq("and the app will not reload itself under it", await call(cdp, function(){ return typeof window.MarginReloadSafe === "function" ? window.MarginReloadSafe() : "absent"; }) === false);
  await click("recBtn"); await sleep(1800);
  let r = await recs(P[0].id);
  T.eq("Stop saves it on its page, as before", r.length === 1 && r[0].size > 2000 && r[0].dur > 8 && r[0].dur < 14, r);
  pc = await pieces();
  T.eq("and the pieces are cleared away", pc.sessions === 0 && pc.parts === 0, pc);
  let pl = await playable(P[0].id, 0);
  T.eq("the player is told how long it is (it never was for a recording written in pieces)", pl.ok && pl.finite && Math.abs(pl.duration - pl.dur) < 1.6, pl);
  T.eq("and can jump to the middle of it", pl.ok && pl.seeked && Math.abs(pl.at - pl.want) < 1.2, pl);
  const kbps32 = r[0].size * 8 / r[0].dur / 1000;
  T.eq("at the usual setting it takes about 32 kbit/s (" + kbps32.toFixed(1) + ")", kbps32 > 16 && kbps32 < 52, kbps32);

  T.head("the app is cut off in the middle of a recording (closed, reloaded, updated):");
  await openNote(cdp, fx, 1);
  await click("recBtn"); await sleep(11000);
  await cdp.send("Page.navigate", { url: `${APP}?t=${Date.now()}#/nb/${fx.nbId}/note/${P[1].id}` });      /* no Stop */
  await waitFor(cdp, `typeof MarginCore === "object" && document.getElementById("body") && document.getElementById("body").dataset.noteId === ${JSON.stringify(P[1].id)}`, "page 2 open again");
  r = await recs(P[1].id);
  T.eq("(setup) nothing had been saved for that page", r.length === 0, r);
  await sleep(24000);                       /* the pieces must first be seen to have stopped arriving */
  r = await recs(P[1].id);
  T.eq("the recording is recovered and saved on its page", r.length === 1 && r[0].size > 2000, r);
  T.eq("with all but the last few seconds of it", r.length === 1 && r[0].dur > 6.5 && r[0].dur < 13, r.map(x => x.dur));
  pc = await pieces();
  T.eq("and the pieces are cleared away", pc.sessions === 0 && pc.parts === 0, pc);
  pl = await playable(P[1].id, 0);
  T.eq("it plays: the length is known and the middle can be reached", pl.ok && pl.finite && pl.seeked, pl);
  await cdp.send("Page.navigate", { url: `${APP}?t=${Date.now()}#/nb/${fx.nbId}/note/${P[1].id}` });
  await waitFor(cdp, `typeof MarginCore === "object" && document.getElementById("body") && document.getElementById("body").dataset.noteId === ${JSON.stringify(P[1].id)}`, "page 2 open a third time");
  await sleep(4500);
  r = await recs(P[1].id);
  T.eq("opening the app again does not recover it a second time", r.length === 1, r.length);

  T.head("the recording-size setting:");
  await openNote(cdp, fx, 2);
  await setKbps(0);
  await click("recBtn"); await sleep(8000); await click("recBtn"); await sleep(1800);
  r = await recs(P[2].id);
  const kbpsFree = r.length ? r[0].size * 8 / r[0].dur / 1000 : 0;
  await setKbps(24);
  await click("recBtn"); await sleep(8000); await click("recBtn"); await sleep(1800);
  r = await recs(P[2].id);
  const small = r.slice().sort((a, b) => a.startedAt - b.startedAt)[1];
  const kbps24 = small ? small.size * 8 / small.dur / 1000 : 0;
  T.eq("(info) as the browser chooses: " + kbpsFree.toFixed(1) + " kbit/s; smallest: " + kbps24.toFixed(1) + " kbit/s", true);
  T.eq("the smallest setting is honoured (about 24 kbit/s)", kbps24 > 12 && kbps24 < 40, kbps24);
  await setKbps(32);
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
