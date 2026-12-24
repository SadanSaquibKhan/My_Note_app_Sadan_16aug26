/* Two fingers, and what happens around a pinch (b209).

   - Two fingers travelling together are a scroll. They never keep exactly the
     same distance apart, and a pinch that ends where it began must leave the
     size exactly where it was — or pages creep a percent at a time.
   - The finger still down after a pinch carries on from where the page IS. Its
     pan had been started before the second finger landed and still held the
     scroll from then, so the first movement afterwards threw the page back.
   - Lifting after a pinch must not throw the page: the speed the first finger
     remembered was from before the pinch.

   Run: node tests/browser-run.mjs scrollfeel */
import { openTab, makeFixture, openNote, paperBox, liveInfo, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: 1000, height: 900, dpr: 1 });
const cdp = tab.cdp;
/* answers for a build from before b209, which does not give them itself */
await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.MarginDiag = {
  zoom: function(){ var p = document.getElementById("paper"); var z = parseFloat(p.style.getPropertyValue("--z")) || 1, fit = p.clientWidth / 794; return { z: z, fit: fit, ratio: z / fit }; } };` });
/* touchStart / touchMove list every finger that is down; touchEnd lists the
   finger(s) LIFTING, and an empty list lifts whatever is left */
const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: p[2] || (i + 1) })) });
const ratio = () => ev(cdp, `window.MarginDiag.zoom().ratio`);
try {
  const fx = await makeFixture(cdp, { pages: 4, lines: 44 });
  await openNote(cdp, fx, 1);
  await ev(cdp, `document.getElementById("zoomLabel").click()`); await sleep(200);
  await ev(cdp, `document.getElementById("zoomIn").click()`); await sleep(300);          /* 125% */
  await call(cdp, function(){ const p = document.getElementById("paper"); const b = document.getElementById("body").getBoundingClientRect(); p.scrollTop += (b.top - p.getBoundingClientRect().top) + 900; });
  await sleep(500);
  const g = await paperBox(cdp);
  const cx = Math.round(g.l + g.w / 2), cy = Math.round(g.t + g.h / 2);
  const r0 = await ratio();
  const d0 = (await liveInfo(cdp)).diag;

  T.head("two fingers travelling together scroll, and leave the size alone:");
  let b0 = await paperBox(cdp);
  await touch("touchStart", [[cx - 100, cy + 150]]); await sleep(12);
  await touch("touchStart", [[cx - 100, cy + 150], [cx + 100, cy + 150]]);
  for (let i = 1; i <= 30; i++){ const w = 100 + Math.round(3 * Math.sin(i / 2));                /* a hand's wobble: ±3px in 200 */
    await touch("touchMove", [[cx - w, cy + 150 - i * 8], [cx + w, cy + 150 - i * 8]]); await sleep(16); }
  await sleep(120);
  await touch("touchEnd", [[cx + 100, cy - 90, 2]]); await sleep(12); await touch("touchEnd", []);
  await sleep(900);
  let b1 = await paperBox(cdp);
  T.eq("the page went with the fingers", b1.st - b0.st > 200, [b0.st, b1.st]);
  T.eq("and the size did not change at all", (await ratio()) === r0, [r0, await ratio()]);

  T.head("a pinch that ends where it began changes nothing:");
  await touch("touchStart", [[cx - 100, cy]]); await sleep(12);
  await touch("touchStart", [[cx - 100, cy], [cx + 100, cy]]);
  for (let i = 1; i <= 12; i++){ await touch("touchMove", [[cx - 100 - i, cy], [cx + 100 + i, cy]]); await sleep(16); }      /* out by 12% */
  for (let i = 11; i >= 1; i--){ await touch("touchMove", [[cx - 100 - i, cy], [cx + 100 + i, cy]]); await sleep(16); }      /* and back to 1% */
  await sleep(100);
  await touch("touchEnd", [[cx + 101, cy, 2]]); await sleep(12); await touch("touchEnd", []);
  await sleep(500);
  T.eq("the size is exactly what it was", (await ratio()) === r0, [r0, await ratio()]);

  T.head("the finger left down after a pinch carries on from where the page is:");
  b0 = await paperBox(cdp);
  await touch("touchStart", [[cx - 100, cy]]); await sleep(12);
  await touch("touchStart", [[cx - 100, cy], [cx + 100, cy]]);
  for (let i = 1; i <= 25; i++){ await touch("touchMove", [[cx - 100 - i * 3, cy], [cx + 100 + i * 3, cy]]); await sleep(16); }  /* a real pinch out */
  await sleep(120);
  /* the SECOND finger lifts; the first — the one whose pan began before the pinch — stays */
  await touch("touchEnd", [[cx + 175, cy, 2]]); await sleep(150);
  const mid = await paperBox(cdp);
  for (let i = 1; i <= 10; i++){ await touch("touchMove", [[cx - 175, cy - i * 6, 1]]); await sleep(16); }
  await sleep(150);
  const moved = await paperBox(cdp);
  await touch("touchEnd", []); await sleep(700);
  b1 = await paperBox(cdp);
  T.eq("(setup) the pinch made the page bigger", (await ratio()) > r0 * 1.3, [r0, await ratio()]);
  T.eq("dragging that finger 60px moves the page 60px — not back to where it was before the pinch", Math.abs((moved.st - mid.st) - 60) <= 4, [mid.st, moved.st]);
  T.eq("and letting go slowly leaves it there", Math.abs(b1.st - moved.st) <= 3, [moved.st, b1.st]);

  T.head("lifting after a pinch does not throw the page:");
  /* a quick flick first, so the first finger has a speed to remember */
  await touch("touchStart", [[cx - 100, cy + 100]]); await sleep(12);
  for (let i = 1; i <= 4; i++){ await touch("touchMove", [[cx - 100, cy + 100 - i * 20]]); await sleep(12); }
  await touch("touchStart", [[cx - 100, cy + 20], [cx + 100, cy + 20]]);
  for (let i = 1; i <= 20; i++){ await touch("touchMove", [[cx - 100 + i * 2, cy + 20], [cx + 100 - i * 2, cy + 20]]); await sleep(16); }  /* pinch in */
  await sleep(200);
  await touch("touchEnd", [[cx + 60, cy + 20, 2]]); await sleep(12); await touch("touchEnd", []);
  await sleep(120);
  const a0 = await paperBox(cdp); await sleep(700); const a1 = await paperBox(cdp);
  T.eq("the page is where the fingers left it, and stays there", Math.abs(a1.st - a0.st) <= 2 && Math.abs(a1.sl - a0.sl) <= 2, [a0.st, a1.st, a0.sl, a1.sl]);
  const d1 = (await liveInfo(cdp)).diag;
  T.eq("and through all of this no page was turned", d1.lightTurns === d0.lightTurns && d1.fullTurns === d0.fullTurns, [d0, d1]);
} catch (e) { console.log("SUITE ERROR " + (e && e.stack || e)); process.exitCode = 1; }
finally { T.done(); await tab.close(); }
