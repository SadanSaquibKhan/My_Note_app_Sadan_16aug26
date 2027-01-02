/* Handwriting written on the page next door stays on that page (b210).

   Two pages are on screen at once. Whatever the nib lands on — the page in
   hand, or the one showing above or below it — the stroke has to be stored on
   THAT page. When it was not, the word went onto the page you had NOT written
   on, at a height past its own foot: it showed while that page was the one in
   hand, vanished the moment the other page took over, and came back when you
   scrolled back. b208 turned to the page under the nib first, and that worked —
   until anything arrived from another window or device, which emptied what was
   kept in hand, after which the turn was silently refused until the next page
   turn. With sync on, that is most of the time.

   This writes on the neighbouring page in every way a hand does it (first
   line, last line, across the strip between pages, straight after something
   arrived from outside, with no pause at all), then reads storage.
   Run: node tests/browser-run.mjs bandink */
import { openTab, makeFixture, openNote, liveInfo, touchDrag, penStroke, line, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: 876, height: 1300, dpr: 1 });
const cdp = tab.cdp;
const inkOf = id => call(cdp, async function(id){ const a = await MarginCore.getPageInk(id); const ss = (a && a.strokes) || [];
  return ss.map(s => { const ys = s.pts.filter((_, i) => i % 3 === 1); return { id: s.id, x: s.pts[0], y: s.pts[1], yMax: Math.max.apply(null, ys), yMin: Math.min.apply(null, ys) }; }); }, id);
const press = async (id, n = 1) => { for (let i = 0; i < n; i++){ await ev(cdp, `document.getElementById(${JSON.stringify(id)}).click()`); await sleep(160); } };
/* where a page is on screen right now, whichever of the three places it is drawn in */
const whereIs = id => call(cdp, function(id){
  const p = document.getElementById("paper"), z = parseFloat(p.style.getPropertyValue("--z")) || 1, pr = p.getBoundingClientRect();
  const b = document.getElementById("body");
  const box = (el, as) => { const r = el.getBoundingClientRect(); return { as, t: r.top, b: r.bottom, l: r.left, r: r.right, z, units: r.height / z, paperT: pr.top, paperB: pr.bottom }; };
  if (b.dataset.noteId === id) return box(b.closest(".sheet"), "live");
  const n = document.getElementById("nextPeekInk"), pv = document.getElementById("prevPeekInk");
  if (n && n.getAttribute("data-for") === id && !document.getElementById("nextPeek").hidden && !document.getElementById("pageEnd").hidden) return box(document.getElementById("nextPeekPage"), "next");
  if (pv && pv.getAttribute("data-for") === id && !document.getElementById("prevPeek").hidden) return box(document.getElementById("prevPeekPage"), "prev");
  return null; }, id);
/* put the top of the page below at a fraction of the way down the writing area */
const joinAt = frac => call(cdp, function(frac){
  const p = document.getElementById("paper"), n = document.getElementById("nextPeekPage");
  const pr = p.getBoundingClientRect(), nr = n.getBoundingClientRect();
  p.scrollTop += (nr.top - pr.top) - pr.height * frac; return p.scrollTop; }, frac);
/* put the foot of the page above at a fraction of the way down the writing area */
const prevJoinAt = frac => call(cdp, function(frac){
  const p = document.getElementById("paper"), n = document.getElementById("prevPeekPage");
  const pr = p.getBoundingClientRect(), nr = n.getBoundingClientRect();
  p.scrollTop += (nr.bottom - pr.top) - pr.height * frac; return p.scrollTop; }, frac);
/* what a sync pull, or another window of the app, does to this one */
const outsideChange = () => ev(cdp, `(function(){ var c = new BroadcastChannel("margin"); c.postMessage({ t: "changed", from: "another-window" }); setTimeout(function(){ c.close(); }, 50); return true; })()`);
/* a short word on a page: three little strokes side by side, each its own
   pen-down, each aimed afresh (the page may have changed hands in between) */
const wordOn = async (id, { fromTop = null, fromFoot = null, x = 90, gap = 60 }) => {
  const want = [];
  for (let k = 0; k < 3; k++){
    const w = await whereIs(id);
    if (!w){ want.push(null); continue; }
    const px = w.l + (x + k * 34) * w.z, py = fromTop != null ? w.t + fromTop * w.z : w.b - fromFoot * w.z;
    want.push({ y: fromTop != null ? fromTop : w.units - fromFoot, units: w.units });
    await penStroke(cdp, line(px, py, px + 22 * w.z, py + 12 * w.z, 6), { stepMs: 6 });
    await sleep(gap);
  }
  return want;
};
/* The pen is seen before it touches: on the tablet it hovers for a moment, and
   that is when the app folds the lists and brings the pen's tools up. A test
   that stabbed the glass with no approach would be writing on a page that is
   still being laid out under the nib. */
const approach = async () => { const pr = await call(cdp, function(){ const r = document.getElementById("paper").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: pr.x, y: pr.y, pointerType: "pen" }); await sleep(120);
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: pr.x + 3, y: pr.y + 2, pointerType: "pen" }); await sleep(600); };
const newOnes = (now, before) => now.filter(s => !before.some(b => b.id === s.id));
const near = (list, want, tol = 6) => list.length === want.length && list.every(s => want.some(w => w && Math.abs(s.y - w.y) < tol));

try {
  const fx = await makeFixture(cdp, { pages: 7, lines: 44 });
  const P = fx.pages;
  const zooms = [["at the page's own size", async () => { await press("zoomLabel"); }],
                 ["zoomed out as in the report (about 75%)", async () => { await press("zoomLabel"); await press("zoomOut", 1); }]];
  const bars = [["tools hidden", true], ["tools showing", false]];

  const only = process.env.BANDINK_ONLY || "";
  for (const [zName, setZoom] of zooms) for (const [bName, immerse] of bars){
    const tag = zName + ", " + bName;
    if (only && tag.indexOf(only) < 0) continue;

    T.head("the first line of the page below, then the last line of the page above — " + tag + ":");
    await openNote(cdp, fx, 1, { immerse });
    /* Since b264 a page comes back to the line, also with its foot as high as 42 in a hundred of the screen; nearer on top of that the next page takes over, as it should (pageHandover). So: well into the page first, then the size. */
    await joinAt(0.72); await sleep(200);
    await setZoom(); await sleep(250); await approach();
    await joinAt(0.72); await sleep(250);
    let w3 = await whereIs(P[2].id);
    T.eq("(setup) page 2 is in hand and page 3 shows in the bottom of the screen", (await liveInfo(cdp)).mounted === P[1].id && w3 && w3.as === "next" && w3.t > w3.paperT && w3.t < w3.paperB - 60, w3);
    let a2 = await inkOf(P[1].id), a3 = await inkOf(P[2].id);
    let want3 = await wordOn(P[2].id, { fromTop: 12 });
    await sleep(150);
    let want2 = await wordOn(P[1].id, { fromFoot: 40 });
    await sleep(1900);
    let n2 = newOnes(await inkOf(P[1].id), a2), n3 = newOnes(await inkOf(P[2].id), a3);
    T.eq("the word written on the page below is stored on the page below", n3.length === 3, [n2.length, n3.length]);
    T.eq("on its first line, where the nib came down", near(n3, want3), [n3.map(s => Math.round(s.y)), want3]);
    T.eq("the word written on the page above is stored on the page above", n2.length === 3, [n2.length, n3.length]);
    T.eq("on its last line, where the nib came down", near(n2, want2), [n2.map(s => Math.round(s.y)), want2]);
    T.eq("nothing was stored past the foot or above the head of a page", n2.every(s => s.yMax < want2[0].units + 2 && s.yMin > -2) && n3.every(s => s.yMin > -2 && s.yMax < want3[0].units + 2), [n2.map(s => Math.round(s.yMax)), n3.map(s => Math.round(s.yMin))]);

    T.head("the same, after something arrived from another window or device — " + tag + ":");
    await openNote(cdp, fx, 2, { immerse });
    await setZoom(); await sleep(250); await approach();
    await joinAt(0.72); await sleep(250);
    a2 = await inkOf(P[2].id); a3 = await inkOf(P[3].id);
    await outsideChange(); await sleep(450);
    want3 = await wordOn(P[3].id, { fromTop: 12 });
    await sleep(1900);
    n2 = newOnes(await inkOf(P[2].id), a2); n3 = newOnes(await inkOf(P[3].id), a3);
    T.eq("the word is stored on the page it was written on", n3.length === 3 && n2.length === 0 && near(n3, want3), [n2.length, n3.length, n2.map(s => Math.round(s.y)), n3.map(s => Math.round(s.y))]);
    /* and with no pause at all between the arrival and the nib */
    await openNote(cdp, fx, 2, { immerse });
    await setZoom(); await sleep(250); await approach();
    await joinAt(0.72); await sleep(250);
    a2 = await inkOf(P[2].id); a3 = await inkOf(P[3].id);
    const before3 = a3.length;
    await outsideChange(); await sleep(8);
    want3 = await wordOn(P[3].id, { fromTop: 30, x: 300, gap: 15 });
    await sleep(1900);
    n2 = newOnes(await inkOf(P[2].id), a2); n3 = newOnes(await inkOf(P[3].id), a3);
    T.eq("even when the nib comes down the instant it arrives", n3.length === 3 && n2.length === 0 && near(n3, want3), [n2.length, n3.length, n2.map(s => Math.round(s.y)), n3.map(s => Math.round(s.y))]);
    T.eq("and the handwriting that page already had is all still there", (await inkOf(P[3].id)).length === before3 + 3, [before3, (await inkOf(P[3].id)).length]);

    T.head("a stroke that starts on the strip between the pages — " + tag + ":");
    await openNote(cdp, fx, 3, { immerse });
    await setZoom(); await sleep(250); await approach();
    await joinAt(0.72); await sleep(250);
    a2 = await inkOf(P[3].id); a3 = await inkOf(P[4].id);
    let wl = await whereIs(P[3].id), wn = await whereIs(P[4].id);
    const strip = wn.t - wl.b;
    T.eq("(setup) there is a strip between the two pages", strip > 4, strip);
    const gx = wn.l + 200 * wn.z;
    await penStroke(cdp, line(gx, wn.t - Math.min(4, strip * 0.25), gx + 40 * wn.z, wn.t + 26 * wn.z, 10));   /* the top of a tall letter: begins just above the lower page's edge */
    await sleep(1900);
    n2 = newOnes(await inkOf(P[3].id), a2); n3 = newOnes(await inkOf(P[4].id), a3);
    T.eq("near the lower page: it is stored on the lower page", n3.length === 1 && n2.length === 0, [n2.map(s => [Math.round(s.y), Math.round(s.yMax)]), n3.map(s => [Math.round(s.y), Math.round(s.yMax)])]);
    await openNote(cdp, fx, 3, { immerse });
    await setZoom(); await sleep(250); await approach();
    await joinAt(0.72); await sleep(250);
    a2 = await inkOf(P[3].id); a3 = await inkOf(P[4].id);
    wl = await whereIs(P[3].id);
    const ux = wl.l + 320 * wl.z;
    await penStroke(cdp, line(ux, wl.b + Math.min(3, strip * 0.2), ux + 40 * wl.z, wl.b - 30 * wl.z, 10));     /* the tail of a letter on the last line: begins just below the upper page's edge */
    await sleep(1900);
    n2 = newOnes(await inkOf(P[3].id), a2); n3 = newOnes(await inkOf(P[4].id), a3);
    T.eq("near the upper page: it is stored on the upper page", n2.length === 1 && n3.length === 0, [n2.map(s => [Math.round(s.y), Math.round(s.yMax)]), n3.map(s => [Math.round(s.y), Math.round(s.yMax)])]);

    T.head("the last line of the page above, after something arrived from outside — " + tag + ":");
    await openNote(cdp, fx, 5, { immerse });
    await setZoom(); await sleep(250); await approach();
    await prevJoinAt(0.22); await sleep(350);
    let wp = await whereIs(P[4].id);
    T.eq("(setup) page 6 is in hand and the foot of page 5 shows at the top of the screen", (await liveInfo(cdp)).mounted === P[5].id && wp && wp.as === "prev" && wp.b > wp.paperT + 60, [P.map(p => p.id).indexOf((await liveInfo(cdp)).mounted) + 1, wp]);
    a2 = await inkOf(P[4].id); a3 = await inkOf(P[5].id);
    await outsideChange(); await sleep(450);
    want2 = await wordOn(P[4].id, { fromFoot: 40 });
    await sleep(1900);
    n2 = newOnes(await inkOf(P[4].id), a2); n3 = newOnes(await inkOf(P[5].id), a3);
    T.eq("is stored on the page above, on its last line", n2.length === 3 && n3.length === 0 && near(n2, want2), [n2.map(s => Math.round(s.y)), n3.map(s => Math.round(s.y)), want2]);
  }

  T.head("the report itself: write on the page below, scroll until it takes over, scroll back:");
  await openNote(cdp, fx, 0);
  await press("zoomLabel"); await press("zoomOut", 1); await sleep(200); await approach();
  await joinAt(0.72); await sleep(250);
  await outsideChange(); await sleep(300);
  const b1 = await inkOf(P[0].id), b2 = await inkOf(P[1].id);
  const wantW = await wordOn(P[1].id, { fromTop: 12, x: 120 });
  await sleep(200);
  await wordOn(P[0].id, { fromFoot: 40, x: 120 });
  await sleep(400);
  let w = await whereIs(P[0].id) || await whereIs(P[1].id);
  const cx = Math.round((w.l + w.r) / 2);
  const dragTo = async (wantId, dir) => { for (let k = 0; k < 14 && (await liveInfo(cdp)).mounted !== wantId; k++){ const ww = await whereIs(P[0].id) || await whereIs(P[1].id);
    await touchDrag(cdp, { x: cx, y0: dir > 0 ? ww.paperB - 140 : ww.paperT + 140, y1: dir > 0 ? ww.paperB - 440 : ww.paperT + 440, steps: 24, stepMs: 14, hold: 60 }); await sleep(260); } };
  await sleep(700);                                       /* a finger straight after a pen stroke is taken for a palm */
  await dragTo(P[1].id, 1);
  await sleep(500);
  const s2 = newOnes(await inkOf(P[1].id), b2), s1 = newOnes(await inkOf(P[0].id), b1);
  T.eq("(setup) page 2 took over", (await liveInfo(cdp)).mounted === P[1].id);
  T.eq("the word is in page 2's own record", s2.length === 3 && near(s2, wantW), [s1.length, s2.length, s2.map(s => Math.round(s.y))]);
  let d = await call(cdp, function(){ return window.MarginDiag.ink(); });
  T.eq("and is among the strokes drawn for page 2 now that it is the page in hand", d.owner === P[1].id && s2.every(s => d.ids.indexOf(s.id) >= 0), [d.owner === P[1].id, d.ids.length]);
  T.eq("page 1 kept the word written on its last line, and nothing of page 2's", s1.length === 3, s1.map(s => Math.round(s.y)));
  await dragTo(P[0].id, -1);
  await sleep(600);
  T.eq("(setup) scrolled back: page 1 is in hand again", (await liveInfo(cdp)).mounted === P[0].id);
  d = await call(cdp, function(){ return window.MarginDiag.ink(); });
  T.eq("page 2's handwriting is in hand for its band, so the word is still drawn there", d.inHand.indexOf(P[1].id) >= 0, d.inHand.length);
  T.eq("and storage still says the same", newOnes(await inkOf(P[1].id), b2).length === 3 && newOnes(await inkOf(P[0].id), b1).length === 3);
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
