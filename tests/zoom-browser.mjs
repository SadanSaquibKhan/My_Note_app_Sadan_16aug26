/* Zoom, in a real browser (b209).

   What was wrong, each measured on the previous build before anything was
   changed, and each a check below:

   - Zooming in made the paper NARROWER instead of nearer. The sheet was
     "794 units or the screen, whichever is less" in its own zoomed units, so
     past the point where it filled the screen it shrank: 635 units at 125%,
     397 at 200%. The typing re-wrapped; the handwriting, stored in page
     units, did not; and there was no sideways scroll to reach what fell off.
   - "100%" stopped meaning the page across the screen as soon as the writing
     area changed (lists folding, the tablet turning), and the remembered zoom
     of a page shrank a little every time it was reopened.
   - A pinch stepped in 5% jumps, each one a full layout, anchored to the top of
     the screen rather than the fingers — which carried joins across the middle
     of the screen and turned pages mid-pinch.

   Run: node tests/browser-run.mjs zoom */
import { openTab, makeFixture, openNote, paperBox, liveInfo, touchDrag, pinch, penStroke, line, wheel, startRecorder, stopRecorder, analyse, call, ev, sleep, waitFor, kit, forgetPlace } from "./_browser.mjs";
const T = kit();
const W0 = Number(process.env.MARGIN_W || 1000), H0 = Number(process.env.MARGIN_H || 900), DPR = Number(process.env.MARGIN_DPR || 1);
const tab = await openTab({ width: W0, height: H0, dpr: DPR });
const cdp = tab.cdp;
/* So this suite can also be pointed at a build from before b209, to see what
   it was like: such a build does not say where its ink origin is or what its
   zoom ratio is, so the answers it would have given are worked out here. A
   build that does say replaces this object with its own as it starts. */
await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.MarginDiag = {
  inkInset: function(){ var p = document.getElementById("paper"); return Math.max(0, (p.clientWidth - Math.min(794, p.clientWidth)) / 2); },
  zoom: function(){ var p = document.getElementById("paper"); var z = parseFloat(p.style.getPropertyValue("--z")) || 1, fit = p.clientWidth / 794; return { z: z, fit: fit, ratio: z / fit }; } };` });
/* a clearly wider and a clearly narrower writing area than the one the suite starts in */
/* where page x = 0 sits in the starting window: the margin an unzoomed sheet would have there (none, on a screen narrower than the page) */
const INSET0 = Math.max(0, (W0 - 794) / 2);
const WIDE = W0 + 300, NARROW = Math.max(700, W0 - 180), MID = W0 + 100;
const size = (w, h) => cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: DPR, mobile: false, screenWidth: w, screenHeight: h });
const geo = () => call(cdp, function(){
  const p = document.getElementById("paper"), sh = p.querySelector(".sheet"), b = document.getElementById("body");
  const pr = p.getBoundingClientRect(), sr = sh.getBoundingClientRect();
  const z = parseFloat(p.style.getPropertyValue("--z")) || 1;
  const long = b.querySelector('[data-lm="long"]'), first = b.querySelector("p");
  const lr = long ? long.getBoundingClientRect() : null, fr = first.getBoundingClientRect();
  const D = window.MarginDiag ? window.MarginDiag.zoom() : {};
  return { z, W: p.clientWidth, sheetUnits: sr.width / z, sheetPx: sr.width, sheetLeft: sr.left - pr.left, sl: p.scrollLeft, st: p.scrollTop,
           sw: p.scrollWidth, longH: lr ? lr.height / z : 0, textLeft: (fr.left - sr.left) / z, label: document.getElementById("zoomLabel").textContent,
           ratio: D.ratio, fit: D.fit, pageH: sr.height / z };
});
const press = async (id, n = 1) => { for (let i = 0; i < n; i++){ await ev(cdp, `document.getElementById(${JSON.stringify(id)}).click()`); await sleep(120); } };
const to100 = async () => { await press("zoomLabel"); await sleep(150); };
/* where one typed line is on screen, and where the ink layer has the page */
const lineAt = k => call(cdp, function(k){ const el = document.querySelector('#body [data-lm="' + k + '"]'); const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, h: r.height }; }, k);
const inkOffNow = () => call(cdp, function(){
  const p = document.getElementById("paper"), sr = p.querySelector(".sheet").getBoundingClientRect(), cv = document.getElementById("inkLayer"), cr = cv.getBoundingClientRect();
  const z = parseFloat(p.style.getPropertyValue("--z")) || 1, tf = window.__tf.inkLayer, dpr = window.devicePixelRatio || 1, inset = window.MarginDiag.inkInset();
  return tf ? [Math.round((cr.left + tf.e / dpr - (sr.left - inset * z)) * 10) / 10, Math.round((tf.a / dpr - z) * 1000) / 1000] : null; });
const near = (a, b, tol) => Math.abs(a - b) <= tol;

try {
  const fx = await makeFixture(cdp, { pages: 4, lines: 30 });
  const P = fx.pages;
  /* a paragraph long enough to show a re-wrap, on page 2 */
  await call(cdp, async function(id){ const C = MarginCore; const n = await C.getNote(id);
    const words = Array.from({ length: 150 }, (_, i) => "word" + i).join(" ");
    await C.saveNote(id, { html: n.html.replace("</p>", "</p><p data-lm=\"long\">" + words + "</p>") }); }, P[1].id);
  await openNote(cdp, fx, 1);
  await to100();

  T.head("100% is the page across the writing area:");
  let g = await geo();
  T.eq("the sheet reaches from one side of the writing area to the other", near(g.sheetPx, g.W, 1.5), g);
  T.eq("and the button says so", g.label === "100%", g.label);
  const base = g;

  T.head("the page is the same page at every zoom:");
  const seen = [];
  await press("zoomOut", 2);                         /* 50% */
  for (let i = 0; i < 6; i++){ seen.push(await geo()); await press("zoomIn"); }
  seen.push(await geo());
  T.eq("(setup) the ladder was climbed from 50% to 300%", seen[0].label === "50%" && seen[seen.length - 1].label === "300%", seen.map(s => s.label));
  T.eq("794 units wide at every step — it never gets narrower as it gets nearer", seen.every(s => near(s.sheetUnits, 794, 0.6)), seen.map(s => Math.round(s.sheetUnits)));
  T.eq("a long paragraph takes the same number of lines at every step", seen.every(s => near(s.longH, base.longH, 0.6)), seen.map(s => Math.round(s.longH)));
  T.eq("the typing starts the same distance in from the paper's edge", seen.every(s => near(s.textLeft, base.textLeft, 0.3)), seen.map(s => Math.round(s.textLeft * 10) / 10));
  T.eq("and the page is the same length", seen.every(s => near(s.pageH, base.pageH, 2.5)), seen.map(s => Math.round(s.pageH)));
  T.eq("past 100% the page is wider than the screen and can be scrolled sideways", seen.filter(s => s.ratio > 1.01).every(s => s.sw > s.W + 20), seen.map(s => [s.label, s.sw - s.W]));
  T.eq("at 100% and below there is nothing to scroll sideways", seen.filter(s => s.ratio <= 1.001).every(s => s.sw <= s.W + 1), seen.map(s => [s.label, s.sw - s.W]));

  T.head("the handwriting stays on the words through all of it:");
  const offs = [];
  await to100(); await press("zoomOut", 2);
  for (let i = 0; i < 7; i++){ offs.push(await inkOffNow()); await press("zoomIn"); }
  T.eq("the ink layer has the page exactly where the page is, at every step", offs.every(o => o && Math.abs(o[0]) <= 1 && Math.abs(o[1]) <= 0.003), offs);
  /* a stroke drawn zoomed in, on a known line, must still be on that line zoomed out */
  await to100(); await press("zoomIn", 3);            /* 200% */
  await call(cdp, function(){ const p = document.getElementById("paper"); p.scrollLeft = 60;
    const el = document.querySelector('#body [data-lm="2-6"]').getBoundingClientRect(), pr = p.getBoundingClientRect(); p.scrollTop += el.top - (pr.top + pr.height * 0.4); });
  await sleep(300);
  const L = await lineAt("2-6");
  const before = await call(cdp, async function(id){ const a = await MarginCore.getPageInk(id); return (a.strokes || []).length; }, P[1].id);
  await penStroke(cdp, line(L.x + 40, L.y + L.h / 2, L.x + 240, L.y + L.h / 2, 12));
  await sleep(1600);
  const st = await call(cdp, async function(id){ const a = await MarginCore.getPageInk(id); const s = a.strokes[a.strokes.length - 1]; return { n: a.strokes.length, x0: s.pts[0], y0: s.pts[1] }; }, P[1].id);
  T.eq("(setup) a stroke was drawn at 200%, scrolled sideways", st.n === before + 1, [before, st.n, L, await liveInfo(cdp), await paperBox(cdp)]);
  const where = async () => call(cdp, function(x0, y0){
    const p = document.getElementById("paper"), sr = p.querySelector(".sheet").getBoundingClientRect(), z = parseFloat(p.style.getPropertyValue("--z")) || 1;
    const el = document.querySelector('#body [data-lm="2-6"]').getBoundingClientRect(), inset = window.MarginDiag.inkInset();
    /* where the stroke's first point is drawn, against where the line it was drawn on is */
    return { dx: (sr.left + (x0 - inset) * z) - (el.left + 40 * z / 2 * 0), sx: sr.left + (x0 - inset) * z, sy: sr.top + y0 * z, ex: el.left, ey: el.top + el.height / 2, z };
  }, st.x0, st.y0);
  const w200 = await where();
  await to100(); const w100 = await where();
  await press("zoomOut", 2); const w50 = await where();
  const rel = w => [(w.sx - w.ex) / w.z, (w.sy - w.ey) / w.z];
  T.eq("it starts where the nib came down: 40px into that line, on its middle", near(rel(w200)[0] * w200.z, 40, 2.5) && near(rel(w200)[1] * w200.z, 0, 2.5), [rel(w200), w200.z]);
  T.eq("and is the same distance into the same line at 100%", near(rel(w100)[0], rel(w200)[0], 1) && near(rel(w100)[1], rel(w200)[1], 1), [rel(w200), rel(w100)]);
  T.eq("and at 50%", near(rel(w50)[0], rel(w200)[0], 1) && near(rel(w50)[1], rel(w200)[1], 1), [rel(w200), rel(w50)]);

  T.head("the buttons zoom about the middle of what you can see:");
  await to100(); await press("zoomIn", 2);            /* 150% */
  await call(cdp, function(){ const p = document.getElementById("paper"); p.scrollLeft = 180; }); await sleep(150);
  const mid = () => call(cdp, function(){ const p = document.getElementById("paper"), pr = p.getBoundingClientRect(), sr = p.querySelector(".sheet").getBoundingClientRect(), z = parseFloat(p.style.getPropertyValue("--z")) || 1;
    return [(pr.left + pr.width / 2 - sr.left) / z, (pr.top + pr.height / 2 - sr.top) / z]; });
  const m150 = await mid(); await press("zoomIn"); const m200 = await mid(); await press("zoomIn"); const m300 = await mid(); await press("zoomOut", 2); const m150b = await mid();
  T.eq("the point of the page in the middle of the screen is the same point after + and + again (within 2 units)",
       [m200, m300].every(m => near(m[0], m150[0], 2) && near(m[1], m150[1], 2)), [m150, m200, m300]);
  T.eq("and after coming back down", near(m150b[0], m150[0], 2) && near(m150b[1], m150[1], 2), [m150, m150b]);

  T.head("the zoom you chose survives the writing area changing:");
  await to100();
  await size(WIDE, H0); await sleep(450);
  g = await geo();
  T.eq("a wider window: still 100%, still across the screen", g.label === "100%" && near(g.sheetPx, g.W, 1.5), g);
  await size(NARROW, H0); await sleep(450);
  g = await geo();
  T.eq("a narrower one: the same", g.label === "100%" && near(g.sheetPx, g.W, 1.5), g);
  T.eq("and the ink moved with the page", (o => o && Math.abs(o[0]) <= 1 && Math.abs(o[1]) <= 0.003)(await inkOffNow()), await inkOffNow());
  await press("zoomIn", 2);                           /* 150% */
  await size(MID, H0); await sleep(450);
  g = await geo();
  T.eq("150% stays 150% when the window changes", g.label === "150%" && near(g.ratio, 1.5, 0.003), [g.label, g.ratio]);
  await size(W0, H0); await sleep(450);

  T.head("a page comes back at the zoom it was left at — every time:");
  await press("zoomOut", 3);                          /* 75% */
  const r0 = (await geo()).ratio;
  const ratios = [r0];
  for (let k = 0; k < 4; k++){
    /* opened with the lists showing, then folded away: the fit is different at
       the two moments, which is what used to wear the number down */
    await openNote(cdp, fx, 2, { immerse: false, settle: 500 });
    await openNote(cdp, fx, 1, { immerse: false, settle: 500 });
    await ev(cdp, `document.getElementById("immerseBtn").click()`); await sleep(400);
    ratios.push((await geo()).ratio);
    await call(cdp, function(){ const p = document.getElementById("paper"); p.scrollTop += 40; }); await sleep(900);
  }
  T.eq("(setup) it was left at 75%", near(r0, 0.75, 0.003), r0);
  T.eq("and is 75% after four reopenings, not a little less each time", ratios.every(r => near(r, 0.75, 0.004)), ratios);

  T.head("a pinch follows the fingers:");
  await openNote(cdp, fx, 1);
  await to100(); await press("zoomIn", 2);            /* 150%: room to scroll both ways */
  await call(cdp, function(){ const p = document.getElementById("paper"); const b = document.getElementById("body").getBoundingClientRect(); p.scrollTop += (b.top - p.getBoundingClientRect().top) + 700; p.scrollLeft = (p.scrollWidth - p.clientWidth) / 2; });
  await sleep(500);
  const pb = await paperBox(cdp);
  const cx = Math.round(pb.l + pb.w * 0.42), cy = Math.round(pb.t + pb.h * 0.5);
  const turns0 = (await liveInfo(cdp)).diag;
  /* For every frame: one line of typing near the fingers, against where a pure
     scaling about the fingers would put it. The scale is taken from the distance
     between two lines, so it is the scale actually on screen — through the
     picture while the fingers are down, and of the real layout once it is laid
     out again. A jump between the two shows up here as an error in one frame. */
  const follow = async (d0, d1, name) => {
    await startRecorder(cdp, fx, { probes: false, every: 1 });
    await pinch(cdp, { cx, cy, d0, d1, steps: 45, stepMs: 16 });
    await sleep(500);
    const rec = await stopRecorder(cdp);
    const F = rec.frames.filter(f => Object.keys(f.lm).length >= 2);
    const keys = Object.keys(F[0].lm).filter(k => F.every(f => f.lm[k] && f.lm[k].length === 1 && f.lm[k][0][2] === "L"));
    keys.sort((a, b) => Math.abs(F[0].lm[a][0][0] - cy) - Math.abs(F[0].lm[b][0][0] - cy));
    const A = keys[0], B = keys[keys.length - 1];
    const a0 = F[0].lm[A][0], b0 = F[0].lm[B][0];
    let wy = 0, wx = 0, maxStep = 0, sPrev = 1, centred = true; const sizes = [];
    F.forEach((f, i) => { const a = f.lm[A][0], b = f.lm[B][0]; const s = (b[0] - a[0]) / (b0[0] - a0[0]); sizes.push(Math.round(s * 1000) / 1000);
      wy = Math.max(wy, Math.abs(a[0] - cy - (a0[0] - cy) * s)); wx = Math.max(wx, Math.abs(a[1] - cx - (a0[1] - cx) * s));
      /* a page narrower than the screen sits in the middle of it */
      if (f.sw2 && f.sw2[0] < pb.w - 2 && Math.abs((f.sw2[1] - pb.l) - (pb.w - f.sw2[0]) / 2) > 2) centred = false;
      maxStep = Math.max(maxStep, Math.abs(s / sPrev - 1)); sPrev = s; });
    const an = analyse(rec);
    return { name, wy: Math.round(wy * 10) / 10, wx: Math.round(wx * 10) / 10, maxStep: Math.round(maxStep * 1000) / 1000, frames: F.length, sEnd: sizes[sizes.length - 1],
             distinct: new Set(sizes).size, turns: an.turns, inkOff: an.inkOff.length, inkWorst: an.inkOff.slice(0, 3), pages: an.pages, centred };
  };
  const inn = await follow(220, 330, "in");
  T.eq("spreading the fingers: the words under them stay under them in every frame, both ways (within 4px)", inn.wy <= 4 && inn.wx <= 4, inn);
  T.eq("the size changes smoothly, not in steps (no frame changes it by more than 6%)", inn.maxStep <= 0.06 && inn.distinct >= 12, inn);
  T.eq("the handwriting is on the page in every frame of it", inn.inkOff === 0, inn.inkWorst);
  T.eq("no page was turned", inn.turns === 0, inn.pages);
  g = await geo();
  T.eq("the page really is bigger afterwards, and the button agrees with the page", g.ratio > 2 && g.label === Math.round(g.ratio * 100) + "%", [g.label, g.ratio]);
  T.eq("and it is still 794 units wide", near(g.sheetUnits, 794, 0.6), g.sheetUnits);
  const out = await follow(330, 215, "out");
  T.eq("closing them: the same on the way back", out.wy <= 4 && out.wx <= 4 && out.maxStep <= 0.06, out);
  T.eq("with the handwriting on the page throughout", out.inkOff === 0, out.inkWorst);
  T.eq("and still no page turned", out.turns === 0, out.pages);
  /* through 100% and out the other side: a page narrower than the screen is
     centred, so only up-and-down can stay under the fingers there */
  await to100(); await sleep(300);
  const small = await follow(300, 205, "below");
  T.eq("pinching below 100%: the line under the fingers keeps its height on the screen (within 4px)", small.wy <= 4, small);
  T.eq("the page stays in the middle of the screen while it is narrower than it", small.centred, small);
  T.eq("smoothly, with the ink on the page, and no page turned", small.maxStep <= 0.06 && small.inkOff === 0 && small.turns === 0, small);
  const back = await follow(200, 300, "back");
  T.eq("and back up through 100% the same way", back.wy <= 4 && back.maxStep <= 0.06 && back.inkOff === 0 && back.turns === 0, back);
  /* let go a whisker from 100% and it is 100% */
  await to100(); await sleep(250);
  await pinch(cdp, { cx, cy, d0: 300, d1: 306, steps: 12, stepMs: 16 }); await sleep(120);
  await pinch(cdp, { cx, cy, d0: 300, d1: 322, steps: 14, stepMs: 16 }); await sleep(450);
  g = await geo();
  T.eq("let go within a whisker of 100%, it settles on 100% exactly", g.label === "100%" && near(g.sheetPx, g.W, 1.5), [g.label, g.sheetPx, g.W]);
  await press("zoomIn", 3); await sleep(200);          /* 200% for what follows */

  T.head("zoomed in, a finger moves the page both ways — but only the way it is going:");
  let b0 = await paperBox(cdp);
  await touchDrag(cdp, { x: cx, y0: cy + 150, y1: cy - 150, x1: cx + 6, steps: 24, hold: 250 });
  await sleep(700);
  let b1 = await paperBox(cdp);
  T.eq("a drag up the page scrolls down", b1.st > b0.st + 100, [b0.st, b1.st]);
  T.eq("and does not wander sideways", Math.abs(b1.sl - b0.sl) <= 1, [b0.sl, b1.sl]);
  await call(cdp, function(){ document.getElementById("paper").scrollLeft = 10; }); await sleep(100);
  b0 = await paperBox(cdp);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: cx + 150, y: cy, id: 1 }] });
  for (let i = 1; i <= 24; i++){ await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: cx + 150 - i * 10, y: cy + (i % 2), id: 1 }] }); await sleep(16); }
  await sleep(250);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await sleep(700);
  b1 = await paperBox(cdp);
  T.eq("a drag across the page scrolls across", b1.sl > b0.sl + 100, [b0.sl, b1.sl]);
  T.eq("and does not wander up or down", Math.abs(b1.st - b0.st) <= 2, [b0.st, b1.st]);
  T.eq("the ink is still on the page after scrolling sideways", (o => o && Math.abs(o[0]) <= 1)(await inkOffNow()), await inkOffNow());

  T.head("Ctrl + wheel (a laptop touchpad's pinch) zooms the page, about the cursor:");
  await to100(); await sleep(200);
  await call(cdp, function(){ const p = document.getElementById("paper"), pr = p.getBoundingClientRect(), el = document.querySelector('#body [data-lm="2-12"]').getBoundingClientRect(); p.scrollTop += el.top - (pr.top + pr.height * 0.45); });
  await sleep(300);
  const k0 = await lineAt("2-12");
  const ratioBefore = (await geo()).ratio;
  await wheel(cdp, { x: Math.round(k0.x + 200), y: Math.round(k0.y + 8), dy: -100, n: 3, gap: 40, ctrl: true });
  await sleep(600);
  const k1 = await lineAt("2-12"); g = await geo();
  T.eq("the page got bigger", g.ratio > ratioBefore * 1.3, [ratioBefore, g.ratio]);
  T.eq("the line under the cursor stayed under it (within 6px)", Math.abs((k1.y + k1.h / 2) - (k0.y + k0.h / 2 )) <= 6 * g.z + 6, [k0, k1]);
  T.eq("the browser's own zoom was left alone", (await ev(cdp, `Math.round(window.devicePixelRatio * 100)`)) === Math.round(DPR * 100));
  T.eq("and nothing turned a page during any of it", (d => d.fullTurns === turns0.fullTurns && d.lightTurns === turns0.lightTurns)((await liveInfo(cdp)).diag), [(await liveInfo(cdp)).diag, turns0]);

  T.head("handwriting can be fixed to the paper (Settings):");
  /* The stroke drawn earlier runs from 40px to 240px into line 6 of page 2, as
     it was at 200% in a 1000-wide window. Is there ink on the layer at the
     middle of that run, measured from where the TYPED line is now? That asks
     the pixels, not the app's own idea of where it put them. */
  await size(W0, H0); await sleep(300);
  /* a library from before b249 is needed here: no number, and its strokes counted from the margin of the window they were drawn in */
  await sleep(1200); await call(cdp, async function(id, by){ const C = MarginCore, k = await C.getPageInk(id); k.strokes.forEach(s => { for (let i = 0; i < s.pts.length; i += 3) s.pts[i] += by; }); await C.saveAsset(k.id, { strokes: k.strokes }); }, fx.pages[1].id, INSET0 - 41);
  await forgetPlace(cdp); await openNote(cdp, fx, 1); await to100();
  const z200 = 2 * (W0 / 794);
  const onLine = async () => { await call(cdp, function(){ const p = document.getElementById("paper"), pr = p.getBoundingClientRect(), el = document.querySelector('#body [data-lm="2-6"]').getBoundingClientRect(); p.scrollLeft = 0; p.scrollTop += el.top - (pr.top + pr.height * 0.4); });
    await sleep(350);
    return call(cdp, function(off){ const p = document.getElementById("paper"), z = parseFloat(p.style.getPropertyValue("--z")) || 1, el = document.querySelector('#body [data-lm="2-6"]').getBoundingClientRect();
      const cv = document.getElementById("inkLayer"), r = cv.getBoundingClientRect(); const x = el.left + off * z, y = el.top + el.height / 2;
      const px = Math.round((x - r.left) * cv.width / r.width), py = Math.round((y - r.top) * cv.height / r.height);
      const d = cv.getContext("2d").getImageData(px - 3, py - 3, 7, 7).data; let hit = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) hit = 1;
      return hit; }, 140 / z200); };
  T.eq("(setup) in the window it was drawn in, the stroke is on its line", (await onLine()) === 1);
  await size(WIDE, H0); await sleep(450);
  T.eq("(the fault) in a wider window the same stroke has slid off that line", (await onLine()) === 0);
  await size(W0, H0); await sleep(450);
  await ev(cdp, `document.getElementById("setInkPin").click()`); await sleep(300);
  T.eq("switched on: nothing moves in the window you are in", (await onLine()) === 1);
  T.eq("it was fixed where the pen last wrote, not wherever the screen happens to be", near(await ev(cdp, `window.MarginDiag.inkInset()`), INSET0, 0.6), await ev(cdp, `window.MarginDiag.inkInset()`));
  await size(WIDE, H0); await sleep(450);
  T.eq("and now the wider window shows it on the same line", (await onLine()) === 1);
  await size(NARROW, H0); await sleep(450);
  T.eq("so does a narrow one", (await onLine()) === 1);
  await press("zoomIn", 2); await sleep(200);
  T.eq("and zoomed in", (await onLine()) === 1);
  await press("zoomOut", 4); await sleep(200);
  T.eq("and zoomed out", (await onLine()) === 1);
  await size(WIDE, H0); await sleep(450); await to100();
  await openNote(cdp, fx, 1); await to100();
  T.eq("it is still fixed after the page is opened again", (await onLine()) === 1);
  T.eq("it is kept as its own record, which Reset all cannot sweep away", (await call(cdp, async function(){ return [await MarginCore.getMeta("inkPin", null), "inkPin" in ((await MarginCore.getMeta("cfg", null)) || {})]; })).join() === [INSET0, false].join(),
       await call(cdp, async function(){ return [await MarginCore.getMeta("inkPin", null), "inkPin" in ((await MarginCore.getMeta("cfg", null)) || {})]; }));
  await ev(cdp, `document.getElementById("inkPinLeft").click()`); await sleep(200);
  T.eq("the nudge moves all of it, 4 units a press", near(await ev(cdp, `window.MarginDiag.inkInset()`), INSET0 + 4, 0.01), await ev(cdp, `window.MarginDiag.inkInset()`));
  await ev(cdp, `document.getElementById("inkPinRight").click()`); await sleep(200);
  await ev(cdp, `document.getElementById("setInkPin").click()`); await sleep(300);
  T.eq("switched off, it follows the writing area again (nothing stored was changed)", (await onLine()) === 0);
  await size(W0, H0); await sleep(450);
  T.eq("and is back on its line in the window it was drawn in", (await onLine()) === 1);

  T.head("the lasso and the typing agree where things are:");
  /* The lasso is drawn in the ink's coordinates; the typed blocks it is tested
     against were measured from the scroller's edge instead. The two are the
     same place only when the ink origin happens to sit at that edge — and with
     the page across a wide screen it sits a couple of hundred units away. So a
     box drawn in the margin beside a paragraph caught the paragraph, and a box
     drawn over the right-hand end of a long one caught nothing at all. */
  await size(WIDE, H0); await sleep(400);
  await openNote(cdp, fx, 1); await to100();
  await call(cdp, function(){ const p = document.getElementById("paper"), pr = p.getBoundingClientRect(), el = document.querySelector('#body [data-lm="long"]').getBoundingClientRect(); p.scrollLeft = 0; p.scrollTop += el.top - (pr.top + pr.height * 0.3); });
  await sleep(350);
  const blk = () => call(cdp, function(){ const el = document.querySelector('#body [data-lm="long"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; });
  /* the lasso draws a box by default: corner to corner */
  const dragBox = (l, t, r, b) => line(l, t, r, b, 14);
  const lassoOn = async () => { if ((await ev(cdp, `document.getElementById("tool_lasso").getAttribute("aria-pressed")`)) !== "true"){ await ev(cdp, `document.getElementById("tool_lasso").click()`); await sleep(150); } };
  const caught = () => call(cdp, function(){ return { bar: !document.getElementById("lassoBar").hidden, n: document.getElementById("lassoCount").textContent }; });
  await lassoOn();
  let bk = await blk();
  /* in the page's own left margin, level with the paragraph, touching nothing */
  await penStroke(cdp, dragBox(bk.l - 44, bk.t + 6, bk.l - 10, bk.b - 6)); await sleep(500);
  let got = await caught();
  T.eq("a box drawn in the margin beside a paragraph does not catch the paragraph", !/block/.test(got.n), got);
  /* put the catch down (the scribbles in the margin were caught, rightly) */
  await ev(cdp, `document.getElementById("lassoDone").click()`); await sleep(1200);
  await lassoOn();
  bk = await blk();
  /* over the right-hand end of it, well inside */
  await penStroke(cdp, dragBox(bk.r - 90, bk.t + 8, bk.r - 12, bk.b - 8)); await sleep(500);
  got = await caught();
  T.eq("a box drawn over the right-hand end of a long paragraph does catch it", got.bar && /1 block/.test(got.n), got);
  await ev(cdp, `document.getElementById("lassoDelete").click()`); await sleep(500);
  T.eq("and deleting takes that paragraph and leaves the lines either side", !(await ev(cdp, `!!document.querySelector('#body [data-lm="long"]')`)) && (await ev(cdp, `!!document.querySelector('#body [data-lm="2-1"]') && !!document.querySelector('#body [data-lm="2-2"]')`)));
  await ev(cdp, `document.getElementById("tool_pen").click()`); await sleep(150);
} catch (e) { console.log("SUITE ERROR " + (e && e.stack || e)); process.exitCode = 1; }
finally { T.done(); await tab.close(); }
