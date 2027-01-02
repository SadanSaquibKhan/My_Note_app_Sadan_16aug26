/* A page that is opened is the page you are on (b210).

   Opening a page — from the list, a link, a cold start — has to read two things
   from storage before it can put the page where it opens: the page's own zoom
   and the place you left it. In between, the scroller was still wherever the
   last page had left it (at a cold start: 0, the very top of the band above).
   When the page's own zoom differed from the one in use, applying it moved the
   scroll, the scroll found "the page above fills the screen", and the app
   turned to it: you opened page 6 and were on page 5.

   Run: node tests/browser-run.mjs openpage */
import { openTab, makeFixture, openNote, liveInfo, call, ev, sleep, waitFor, APP, kit } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: 876, height: 1300, dpr: 1 });
const cdp = tab.cdp;
const press = async (id, n = 1) => { for (let i = 0; i < n; i++){ await ev(cdp, `document.getElementById(${JSON.stringify(id)}).click()`); await sleep(160); } };
const where = () => call(cdp, function(){ const p = document.getElementById("paper"), b = document.getElementById("body"); if (!p || !b || !b.closest(".sheet")) return null;
  const pr = p.getBoundingClientRect(), sr = b.closest(".sheet").getBoundingClientRect();
  return { mounted: b.dataset.noteId, top: Math.round(sr.top - pr.top), z: parseFloat(p.style.getPropertyValue("--z")) || 1, light: window.MarginDiag ? window.MarginDiag.lightTurns : -1 }; });
try {
  const fx = await makeFixture(cdp, { pages: 7, lines: 44 });
  const P = fx.pages;
  /* page 6 remembers the page's own size; then another page is left zoomed out,
     which is the zoom in use from then on */
  await openNote(cdp, fx, 5); await press("zoomLabel"); await sleep(400);
  await openNote(cdp, fx, 2); await press("zoomLabel"); await press("zoomOut", 1); await sleep(500);
  const z3 = (await where()).z;

  T.head("a cold start on a page whose own zoom is not the one in use:");
  await cdp.send("Page.navigate", { url: `${APP}?t=${Date.now()}#/nb/${fx.nbId}/note/${P[5].id}` });
  await waitFor(cdp, `typeof MarginCore === "object" && document.getElementById("body") && document.getElementById("body").dataset.noteId === ${JSON.stringify(P[5].id)}`, "page 6 open");
  const seen = [];
  for (let k = 0; k < 24; k++){ const w = await where(); if (w) seen.push(w); await sleep(50); }
  let last = seen[seen.length - 1];
  T.eq("(setup) page 6 came back at its own zoom, not the one in use", Math.abs(last.z - z3) > 0.05, [z3, last.z]);
  T.eq("the page that was opened is the page you are on", seen.every(w => w.mounted === P[5].id), seen.map(w => P.map(p => p.id).indexOf(w.mounted) + 1).join(""));
  T.eq("no page turn was made on the way", last.light === 0, last.light);
  T.eq("and it is at its own top (within 4px)", Math.abs(last.top) <= 4, last.top);
  /* Its head is on screen from the first frame it is seen in. On a narrow
     (upright) screen the page's own zoom is applied a moment after it appears,
     and for a frame or two the head can sit some tens of pixels off before it
     settles exactly; before b210 that first frame showed the page ABOVE
     (measured: 1,099px off). */
  T.eq("from the first frame it is seen in, its own head is on screen (within 100px while it settles)", seen.length > 0 && Math.abs(seen[0].top) <= 100, seen.slice(0, 4).map(w => w.top));

  T.head("the same, opened from inside the app:");
  await openNote(cdp, fx, 2); await sleep(300);
  await call(cdp, function(){ const p = document.getElementById("paper"); p.scrollTop = 40; });      /* near the head of page 3: inside the band above, for a taller page */
  await sleep(500);
  const l0 = (await where()).light;
  await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${P[5].id}"`);
  const seen2 = [];
  for (let k = 0; k < 24; k++){ await sleep(50); const w = await where(); if (w && w.mounted) seen2.push(w); }
  last = seen2[seen2.length - 1];
  T.eq("the page that was opened is the page you are on", last.mounted === P[5].id && seen2.filter(w => w.mounted !== P[2].id).every(w => w.mounted === P[5].id), seen2.map(w => P.map(p => p.id).indexOf(w.mounted) + 1).join(""));
  T.eq("no page turn was made on the way", last.light === l0, [l0, last.light]);
  T.eq("and it is at its own top (within 4px)", Math.abs(last.top) <= 4, last.top);

  T.head("and scrolling turns pages again as soon as it has been put in place:");
  await sleep(300);
  const before = (await where()).light;
  await call(cdp, function(){ const p = document.getElementById("paper"), n = document.getElementById("nextPeekPage"); const pr = p.getBoundingClientRect(), nr = n.getBoundingClientRect(); p.scrollTop += (nr.top - pr.top) - pr.height * 0.2; });
  await sleep(500);
  const aft = await where();
  T.eq("scrolled into page 7: page 7 is the page in hand", aft.mounted === P[6].id && aft.light === before + 1, [P.map(p => p.id).indexOf(aft.mounted) + 1, before, aft.light]);

  T.head("left with the foot of the page above still in sight (b264; 18-2):");
  const H = await ev(cdp, `document.getElementById("paper").clientHeight`), name = id => P.map(p => p.id).indexOf(id) + 1, light = async () => (await where()).light;
  for (const part of [.12, .3, .39]){
    await openNote(cdp, fx, 3); await sleep(500); const w0 = await where(); await call(cdp, function(d){ document.getElementById("paper").scrollTop += d; }, w0.top - Math.round(H * part)); await sleep(900); const put = await where();
    await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${P[6].id}"`); await sleep(1100); const n0 = await light(); await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${P[3].id}"`); await sleep(1300); const back = await where();
    T.eq("its head " + Math.round(part * 100) + " % down the screen: it comes back exactly so, and no other page is turned to", back.mounted === P[3].id && back.light === n0 && Math.abs(back.top - Math.min(put.top / put.z * back.z, H * .42)) <= 4 && put.top > H * (part - .02), [name(back.mounted), put, back, n0]);
  }
  { const put = await where(); await cdp.send("Page.navigate", { url: `${APP}?t=${Date.now()}#/nb/${fx.nbId}/note/${P[3].id}` }); await waitFor(cdp, `typeof MarginCore === "object" && document.getElementById("body") && document.getElementById("body").dataset.noteId === ${JSON.stringify(P[3].id)}`, "page 4 open"); await sleep(1600); const back = await where(); T.eq("the app started again: the same", back.mounted === P[3].id && back.light === 0 && Math.abs(back.top / back.z - put.top / put.z) <= 4, [name(back.mounted), put, back]); }
  await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${P[6].id}"`); await sleep(900); await ev(cdp, `MarginCore.setMeta("nplace:${P[3].id}", { top: -2600, left: 0, zoom: 1, at: Date.now() }).then(() => 1)`); await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${P[3].id}"`); await sleep(1400);
  { const back = await where(); T.eq("a place kept on a much larger screen does not land on the page above", back.mounted === P[3].id && back.top <= H * .45, [name(back.mounted), back.top, H]); }
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
