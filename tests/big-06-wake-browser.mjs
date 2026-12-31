/* The screen stays awake as long as a recording runs, whatever is changed in Settings meanwhile (big reading 06, finding 1).
   Unticking "keep the screen awake", Undo and Reset in Settings let go of the lock the recording holds: the tablet went dark in the lecture.
   Run: node tests/all.mjs big-06-wake */
import { openTab, makeFixture, openNote, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 876, height: 1300, dpr: 1 }), cdp = tab.cdp;
/* a screen lock that can be counted; headless Chrome has none of its own to give */
await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__awake = 0; Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: async () => { window.__awake++; let on = true; const l = new EventTarget();
  l.release = async () => { if (on){ on = false; window.__awake--; l.dispatchEvent(new Event("release")); } }; return l; } } }); window.confirm = () => true;` });
const click = id => ev(cdp, `document.getElementById(${JSON.stringify(id)}).click()`), awake = () => ev(cdp, `window.__awake`);
const tick = (id, v) => call(cdp, function(id, v){ const e = document.getElementById(id); e.checked = v; e.dispatchEvent(new Event("change", { bubbles: true })); }, id, v);
try {
  const fx = await makeFixture(cdp, { pages: 1, lines: 4 });
  await openNote(cdp, fx, 0, { immerse: false });
  T.head("without a recording, as before:");
  T.eq("the screen may sleep", await awake() === 0, await awake());
  await click("setBtn"); await sleep(400); await tick("setWake", true); await sleep(300); T.eq("ticked: it stays awake", await awake() === 1, await awake());
  await tick("setWake", false); await sleep(300); T.eq("unticked: it may sleep", await awake() === 0, await awake()); await click("setClose"); await sleep(300);
  T.head("while a recording runs:");
  await click("recBtn"); await sleep(1800); T.eq("(setup) the recording holds the screen awake", await awake() === 1, await awake());
  await click("setBtn"); await sleep(400);
  await tick("setWake", true); await sleep(200); await tick("setWake", false); await sleep(300); T.eq("unticking the box leaves it awake", await awake() === 1, await awake());
  await tick("setHints", false); await sleep(100); await click("setUndo"); await sleep(400); T.eq("so does Undo in Settings", await awake() === 1, await awake());
  await click("setReset"); await sleep(400); T.eq("so does Reset all", await awake() === 1, await awake());
  await click("setClose"); await sleep(300); await click("recBtn"); await sleep(1800); T.eq("the recording over, the screen may sleep", await awake() === 0, await awake());
} catch (e) { T.eq("the test runs through", false, String(e && e.stack || e).slice(0, 400)); }
const bad = T.done(); await tab.close(); process.exit(bad ? 1 : 0);
