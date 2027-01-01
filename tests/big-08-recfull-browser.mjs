/* The device is full while a recording runs (30 Dec 2026, the big reading, 08-1).

   The pieces of the recording can no longer be written, and at Stop the whole of it cannot either. b246 let the sound go there, under a notice that
   said "Its pieces are kept". Looked at here: it stays in hand, the app does not reload over it, and once there is room it is saved, whole and once.
   Run: node tests/all.mjs browser big-08-recfull */
import { openTab, makeFixture, openNote, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 876, height: 1300, dpr: 1 }), cdp = tab.cdp;
const click = id => ev(cdp, `document.getElementById(${JSON.stringify(id)}).click()`);
const recs = id => call(cdp, async function(id){ return (await MarginCore.audioFor(id)).filter(a => !a.deletedAt).map(a => ({ dur: a.dur, size: a.blob ? a.blob.size : 0 })); }, id);
const pieces = () => call(cdp, async function(){ const S = MarginRec.store, ss = await S.sessions(); let n = 0; for (const s of ss) n += (await S.parts(s.sid)).length; return n; });
const notice = () => ev(cdp, `document.getElementById("notice").hidden ? "" : document.getElementById("noticeText").textContent`);
/* a full disk: whatever has sound in it is refused, as the browser does it (a stroke would still go in) */
const full = on => call(cdp, function(on){
  if (!window.__put){ window.__put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function(v){ if (window.__full && v && v.blob instanceof Blob) throw new DOMException("The storage is full", "QuotaExceededError"); return window.__put.apply(this, arguments); }; }
  window.__full = on; return on; }, on);
try {
  const fx = await makeFixture(cdp, { pages: 2, lines: 10 }), P = fx.pages[0].id;
  await openNote(cdp, fx, 0);
  await click("recBtn"); await sleep(5500);
  T.eq("(setup) the first piece is on the disk", await pieces() === 1, await pieces());
  await full(true); await sleep(5000);
  T.eq("full: he is told not to close Nibleaf", /no room to keep this recording safe/.test(await notice()) && /Do not close Nibleaf/.test(await notice()), await notice());
  await click("recBtn"); await sleep(2500);
  T.eq("(setup) Stop could not save it", (await recs(P)).length === 0);
  const said = await notice();
  T.eq("the notice tells the truth: only as long as Nibleaf stays open", /not saved yet/.test(said) && /Do not close Nibleaf/.test(said) && !/pieces are kept/.test(said), said);
  await sleep(7000); T.eq("still full: still nothing saved", (await recs(P)).length === 0);
  T.eq("the app does not reload itself over it, untouched for 20 s", await ev(cdp, "MarginReloadSafe()") === false);
  T.eq("closing Nibleaf asks first", await ev(cdp, `(function(){ const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; })()`));
  await full(false); await sleep(8000);
  const r = await recs(P);
  T.eq("there is room again: it is saved, whole", r.length === 1 && r[0].dur > 9 && r[0].size > 20000, r);
  T.eq("the pieces are cleared away, and instead of the warning it says that it is saved now", await pieces() === 0 && /is saved on its page now/.test(await notice()) && !/not saved|close Nibleaf/.test(await notice()), [await pieces(), await notice()]);
  await sleep(7000); T.eq("and only once", (await recs(P)).length === 1);
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
