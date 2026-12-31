/* The band "COVERS ..." belongs to a short note and to no other page (big-01).

   It was marked hidden on every other page, but its own style (display:flex) is stronger than that mark: after he had opened a short note,
   the band stayed on top of the next page he went to, pushed it down, and its chips still acted for the short note.
   Run: node tests/browser-run.mjs big-01 */
import { openTab, openNote, makeFixture, call, ev, sleep, waitFor, kit } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 876, height: 1300 }), cdp = tab.cdp;
/* the reminder about a backup comes by its own clock and is taken off the count */
const look = () => call(cdp, function(){ const b = document.getElementById("coverBand"), r = b.getBoundingClientRect();
  return { shown: getComputedStyle(b).display !== "none", h: Math.round(r.height), words: b.textContent.slice(0, 60), paper: Math.round(document.getElementById("paper").getBoundingClientRect().top - document.getElementById("backupBar").getBoundingClientRect().height) }; });
try {
  const fx = await makeFixture(cdp, { pages: 2, lines: 6 });
  const sum = await call(cdp, async id => (await MarginCore.createSummaryFor(id, null)).id, fx.pages[0].id);
  await openNote(cdp, fx, 1, { immerse: false });
  const before = await look();
  const goTo = async id => { await ev(cdp, `location.hash = ${JSON.stringify("#/nb/" + fx.nbId + "/note/" + id)}`);
    await waitFor(cdp, `document.getElementById("body").dataset.noteId === ${JSON.stringify(id)}`, "page " + id); await sleep(900); };
  await goTo(sum);
  const onShort = await look();
  T.head("on the short note:");
  T.eq("the band says what it covers", onShort.shown && /COVERS/.test(onShort.words), onShort);
  await goTo(fx.pages[1].id);
  const after = await look();
  T.head("then on an ordinary page:");
  T.eq("the band is gone", !after.shown && after.h === 0, after);
  T.eq("and the page stands where it stood before", after.paper === before.paper, { before, after });
} catch (e) { T.eq("the test runs through", false, String(e && e.stack || e).slice(0, 400)); }
await tab.close?.(); T.done();
