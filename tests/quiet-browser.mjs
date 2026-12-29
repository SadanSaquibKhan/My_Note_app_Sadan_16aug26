/* While he writes, nothing big happens behind his back (b240).

   After every pause of 0.7 seconds the page is saved, and then the lists are read again: every notebook, every page's row, the bin. That is a lot of
   work, and it falls exactly where the pen comes down for the next word. So it waits until the hands are off the page. From b226 to b239 it did not:
   a second function had been given the same name (handsBusy) and silently taken the place of the first. The live build read the library 7 times in 13
   seconds of writing.   Run: node tests/browser-run.mjs quiet */
import { openTab, openNote, call, ev, sleep, penStroke, line, kit } from "./_browser.mjs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, tab = await openTab({ width: W, height: H, dpr: +process.env.MARGIN_DPR || 1, bars: true }), cdp = tab.cdp;
try {
  const fx = await call(cdp, async function(){ const C = MarginCore, nb = await C.createNotebook("__quiet " + Date.now(), "slate"), n = (await C.notesIn(nb.id))[0]; await C.saveNote(n.id, { title: "S1P1", html: "<p>a</p>" }); return { nbId: nb.id, pages: [{ id: n.id, n: 1 }] }; });
  await openNote(cdp, fx, 0, { immerse: false }); await sleep(1500); await ev(cdp, `if (document.body.dataset.focus !== "1") document.getElementById("focusBtn").click(); 1`); await sleep(1800);            /* the lists shut, the pen is in hand already */
  await call(cdp, function(){ window.__read = []; const C = MarginCore, was = C.practiceCounts; C.practiceCounts = function(){ window.__read.push(Math.round(performance.now())); return was.apply(C, arguments); }; });
  const t0 = await ev(cdp, "performance.now()"), y0 = Math.round(H * .4);
  for (let i = 0; i < 14; i++){ const x = 200 + (i % 7) * 60, y = y0 + 60 * Math.floor(i / 7); await penStroke(cdp, line(x, y, x + 40, y + 30, 10), { stepMs: 12 }); await sleep(650 + 60 * (i % 5)); }
  const t1 = await ev(cdp, "performance.now()"); await sleep(5000);
  const all = await ev(cdp, "window.__read"), n = await call(cdp, async id => { const a = await MarginCore.getPageInk(id); return (a.strokes || []).length; }, fx.pages[0].id);
  T.head("fourteen words with short pauses between them:");
  T.eq("all of them are on the page and kept", n === 14, n);
  T.eq("the lists are not read again while he writes", all.filter(t => t < t1).length === 0, { times: all.filter(t => t < t1).length, seconds: Math.round((t1 - t0) / 1000) });
  T.eq("but soon afterwards", all.some(t => t >= t1 && t < t1 + 4000), all.map(t => Math.round(t - t1)));
} catch (e) { T.eq("the test runs through", false, String(e && e.stack || e).slice(0, 400)); }
await tab.close?.(); T.done();
