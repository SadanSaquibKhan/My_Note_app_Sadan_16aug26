/* The big reading, helper 07: a recording that is only paused is not "cut off". With Margin open in a second window, a pause of more than 15 seconds was
   taken for the end: the second window saved the first half, threw the pieces away, and what was spoken after the pause was lost if the first window
   was closed before Stop.   Run: node tests/all.mjs big-07-recpause */
import { openTab, makeFixture, openNote, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit(), A = await openTab({ width: 876, height: 1300, dpr: 1 }); let B = null, open = true;
const click = (cdp, id) => ev(cdp, `document.getElementById(${JSON.stringify(id)}).click()`);
const recs = (cdp, id) => call(cdp, async function(id){ return ((await MarginCore.audioFor(id)) || []).filter(a => !a.deletedAt).map(a => ({ dur: Math.round(a.dur * 10) / 10, size: a.blob ? a.blob.size : 0 })); }, id);
const pieces = cdp => call(cdp, async function(){ const S = window.MarginRec.store, ss = await S.sessions(); let n = 0; for (const s of ss) n += (await S.parts(s.sid)).length; return { sessions: ss.length, parts: n }; });
try {
  const fx = await makeFixture(A.cdp, { pages: 2, lines: 5 }), id = fx.pages[0].id;
  await openNote(A.cdp, fx, 0); await click(A.cdp, "recBtn"); await sleep(6000); await click(A.cdp, "recPause"); await sleep(17000);
  B = await openTab({ width: 876, height: 1300, dpr: 1 }); await openNote(B.cdp, fx, 1); await sleep(5000);
  const r1 = await recs(B.cdp, id), p1 = await pieces(B.cdp);
  T.eq("paused, and a second window opened: that window does not take the recording for finished", r1.length === 0, r1);
  T.eq("and its pieces are still on disk", p1.sessions === 1 && p1.parts >= 1, p1);
  await click(A.cdp, "recPause"); await sleep(10000); await A.close(); open = false;                 /* it went on, and then the first window was gone, without Stop */
  await sleep(42000);
  const r2 = await recs(B.cdp, id), p2 = await pieces(B.cdp);
  T.eq("the first window closed without Stop: one recording, with what was spoken after the pause", r2.length === 1 && r2[0].dur > 11 && r2[0].dur < 19, r2);
  T.eq("and then the pieces are cleared away", p2.sessions === 0 && p2.parts === 0, p2);
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { if (open) await A.close(); if (B) await B.close(); T.done(); }
