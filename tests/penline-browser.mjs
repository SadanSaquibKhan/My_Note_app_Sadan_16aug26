/* What the pen writes is what is shown, what is shown is what is kept (MG-02).

   "My handwriting looks the way I wrote it: no over-smoothing, no distortion, no
   lag." Each check below was first seen to fail on b210: the ink layer was one
   screen pixel off its own picture (at the tablet's 2.25), the line was thinned by
   more than a screen pixel after the lift, the page crept under the nib near the
   foot of the screen, a hand lifting off the glass ended the pen's stroke, and a
   save could land in the middle of a word.
   Run: node tests/browser-run.mjs penline */
import { openTab, makeFixture, openNote, call, ev, sleep, kit } from "./_browser.mjs";
import { write as byHand } from "./_penhand.mjs";
const T = kit();
const tab = await openTab({ width: 876, height: 1300, dpr: 1 });
const cdp = tab.cdp;
const pen = (type, x, y, force = .5) => cdp.send("Input.dispatchMouseEvent", { type, x, y, pointerType: "pen", force: type === "mouseReleased" ? 0 : force,
  button: type === "mouseMoved" && !force ? "none" : "left", buttons: type === "mouseReleased" || !force ? 0 : 1, clickCount: 1 });
const hover = (x, y) => cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, pointerType: "pen" });
const origin = () => call(cdp, function(){ const p = document.getElementById("paper"), z = parseFloat(p.style.getPropertyValue("--z")) || 1, r = p.querySelector(".sheet").getBoundingClientRect(), pr = p.getBoundingClientRect();
  return { x: r.left - window.MarginDiag.inkInset() * z, y: r.top, z, top: pr.top, bottom: pr.bottom, left: pr.left, right: pr.right }; });
const approach = async () => { const o = await origin(); await hover(o.x + 300 * o.z, o.top + 90); await sleep(120); await hover(o.x + 303 * o.z, o.top + 92); await sleep(700); };
const inkOf = id => call(cdp, async function(id){ const a = await MarginCore.getPageInk(id); return (a && a.strokes) || []; }, id);
/* what is painted on the page's layer and on the layer of the stroke in hand */
const snap = key => call(cdp, function(key){ const m = new Map();
  ["inkLayer", "noteLive"].forEach(id => { const c = document.getElementById(id); if (!c) return; const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    for (let i = 3, p = 0; i < d.length; i += 4, p++) if (d[i]) m.set(p, Math.max(m.get(p) || 0, d[i])); });
  (window.__shot = window.__shot || {})[key] = m; return m.size; }, key);
/* how much of the ink differs between two of them, as a share of the ink in what is new since a third */
const differ = (a, b, base) => call(cdp, function(a, b, base){ const A = __shot[a], B = __shot[b], Z = __shot[base]; let ink = 0, d = 0;
  new Set([...A.keys(), ...B.keys()]).forEach(p => { const z = Z.get(p) || 0, x = A.get(p) || 0, y = B.get(p) || 0; ink += Math.max(0, y - z); d += Math.abs(x - y); });
  return d / Math.max(1, ink); }, a, b, base);

/* small joined letters, 13 units tall, with the pace and the tremble of a hand */
const word = (x, y, text = "hand") => byHand(text, { x, y, xh: 13, hz: 200, seed: 3, wobble: .02, joined: true })[0].map(q => [q.x, q.y]);
const seg = (q, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; let t = l ? ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy); };
const curve = p => { const n = p.length / 3, o = [[p[0], p[1]]], g = .1; for (let i = 0; i < n - 1; i++){ const at = k => [p[k * 3], p[k * 3 + 1]], A = at(Math.max(0, i - 1)), B = at(i), D = at(i + 1), E = at(Math.min(n - 1, i + 2));
  for (let k = 1; k <= 8; k++){ const t = k / 8, m = 1 - t; o.push([0, 1].map(c => m * m * m * B[c] + 3 * m * m * t * (B[c] + (D[c] - A[c]) * g) + 3 * m * t * t * (D[c] - (E[c] - B[c]) * g) + t * t * t * D[c])); } } return o; };
const spread = (a, b) => { const d = []; for (const [P, Q] of [[a, b], [b, a]]) for (const q of P){ let m = 1e9; for (let j = 1; j < Q.length; j++) m = Math.min(m, seg(q, Q[j - 1], Q[j])); d.push(m); }
  d.sort((x, y) => x - y); return { mean: +(d.reduce((x, y) => x + y, 0) / d.length).toFixed(3), worst: +d[Math.floor(d.length * .95)].toFixed(3) }; };
const write = async (pts, { ms = 5, force = .5, at = null, lift = true } = {}) => { const o = await origin(), S = pts.map(([x, y]) => [o.x + x * o.z, o.y + y * o.z]);
  await hover(S[0][0], S[0][1]); await pen("mousePressed", S[0][0], S[0][1], force);
  /* a pen does not wait for an answer to each point: on a busy computer it stood still for so long that the app took it, rightly, for a resting nib (the eraser) */
  const on = []; for (let i = 1; i < S.length; i++){ on.push(pen("mouseMoved", S[i][0], S[i][1], force)); await sleep(ms); if (at) { await Promise.all(on); await at(i, S); } } await Promise.all(on);
  if (lift) await pen("mouseReleased", S[S.length - 1][0], S[S.length - 1][1]); return S; };

try {
  const fx = await makeFixture(cdp, { pages: 3, lines: 44 }), P = fx.pages.map(p => p.id);
  await openNote(cdp, fx, 0); await approach();

  T.head("one dot of ink, one dot of screen:");
  const lay = await call(cdp, function(){ const c = document.getElementById("inkLayer"), r = c.getBoundingClientRect(), d = devicePixelRatio, w = v => Math.abs(v - Math.round(v));
    return { dots: [c.width, c.height], covers: [r.width * d, r.height * d], off: [w(r.left * d), w(r.top * d)] }; });
  T.eq("the layer has exactly the pixels it covers", Math.abs(lay.dots[0] - lay.covers[0]) < .05 && Math.abs(lay.dots[1] - lay.covers[1]) < .05, lay);
  T.eq("and starts on a whole one", lay.off[0] < .05 && lay.off[1] < .05, lay.off);

  T.head("small letters:");
  const was = await inkOf(P[0]);
  await snap("base");
  const W = word(200, 128);
  await write(W, { lift: false }); await sleep(120); await snap("down");
  const o1 = await origin(), e1 = W[W.length - 1]; await pen("mouseReleased", o1.x + e1[0] * o1.z, o1.y + e1[1] * o1.z); await sleep(60); await snap("up");
  const changed = await differ("down", "up", "base");
  /* a fifth of its edge pixels a shade lighter or darker is a line moved by a tenth of a pixel; b210: 0.6 */
  T.eq("the line does not visibly change when the pen lifts", changed < .2, +changed.toFixed(3));
  await sleep(1100);
  const now = await inkOf(P[0]), s = now[now.length - 1], off = spread(W, curve(s.pts));
  T.eq("what is kept follows the pen: half a hair at worst", now.length === was.length + 1 && off.worst < .12, { off, points: s.pts.length / 3, sent: W.length });
  T.eq("everything that was on the page is exactly as it was", JSON.stringify(now.slice(0, was.length)) === JSON.stringify(was),
    { was: was.length, now: now.length, gone: was.filter(x => !now.some(y => y.id === x.id)).length, moved: was.findIndex((x, i) => !now[i] || now[i].id !== x.id), changed: was.filter(x => now.some(y => y.id === x.id && JSON.stringify(y) !== JSON.stringify(x))).slice(0, 2).map(x => [x, now.find(y => y.id === x.id)]) });

  T.head("the app stands still for a second, just as a word begins:");
  { const old = await inkOf(P[0]), at = await origin(), x = at.x + 210 * at.z, y = at.y + 190 * at.z; await hover(x, y); await sleep(120); await pen("mousePressed", x, y);
    const busy = ev(cdp, `(function(){ const t = performance.now(); while (performance.now() - t < 1000); return 1; })()`), on = []; for (let i = 1; i < 60; i++){ on.push(pen("mouseMoved", x + i * 3, y + (i % 8) * 2)); await sleep(8); }
    await busy; await Promise.all(on); await pen("mouseReleased", x + 180, y); await sleep(1300); const then = await inkOf(P[0]);
    T.eq("it is written, and does not become the eraser", then.length === old.length + 1 && old.every(o => then.some(q => q.id === o.id)), [old.length, then.length]); }

  T.head("a dot:");
  await snap("base"); const o2 = await origin(), dx = o2.x + 330 * o2.z, dy = o2.y + 128 * o2.z;
  await hover(dx, dy); await pen("mousePressed", dx, dy, .08); await sleep(30); await pen("mouseReleased", dx, dy); await sleep(80); await snap("dot");
  const dot = await call(cdp, function(z){ let a = 0; const Z = __shot.base; __shot.dot.forEach((v, p) => { a += Math.max(0, v - (Z.get(p) || 0)); }); return a / 255 / devicePixelRatio / devicePixelRatio / z / z; }, o2.z);
  T.eq("the lightest tap leaves a dot you can see", dot > 1, { area: +dot.toFixed(2) });
  await sleep(1100);

  T.head("a hand that lifts off the glass:");
  const n0 = (await inkOf(P[0])).length, L = Array.from({ length: 70 }, (_, i) => [180 + i * 4, 128 + Math.sin(i / 6) * 8]);
  const o3 = await origin(), palm = { x: o3.x + 560 * o3.z, y: o3.top + (o3.bottom - o3.top) * .7, id: 5 };
  await write(L, { at: async i => { if (i === 12) await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [palm] }); if (i === 34) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); } });
  await sleep(1200);
  const after = await inkOf(P[0]), h = after[after.length - 1], end = h.pts[h.pts.length - 3];
  T.eq("does not end what the pen is writing", after.length === n0 + 1 && Math.abs(end - L[L.length - 1][0]) < 2, { strokes: after.length - n0, reached: Math.round(end), of: L[L.length - 1][0] });

  T.head("saving:");
  await call(cdp, function(){ const C = MarginCore; window.__saves = [];      /* handwriting is kept with saveInk since the sync that joins (b225), with saveAsset before */
    ["saveAsset", "saveInk"].forEach(function(k){ const f = C[k]; if (f) C[k] = function(id, what){ if (what && what.strokes) __saves.push(performance.now()); return f.apply(C, arguments); }; }); });
  await write(word(200, 158)); await sleep(250);
  const t0 = await ev(cdp, "performance.now()");
  await write(Array.from({ length: 140 }, (_, i) => [180 + i * 2.4, 184 + Math.sin(i / 5) * 6]), { ms: 9 });
  const t1 = await ev(cdp, "performance.now()"); await sleep(1300);
  const saves = await ev(cdp, "window.__saves");
  T.eq("never lands in the middle of a stroke", saves.length > 0 && !saves.some(t => t > t0 && t < t1), { stroke: Math.round(t1 - t0), saves: saves.map(t => Math.round(t - t0)) });

  T.head("near the foot of the screen:");
  await openNote(cdp, fx, 1); await approach();
  const o4 = await origin(), foot = (o4.bottom - 40 - o4.y) / o4.z, st0 = await ev(cdp, `document.getElementById("paper").scrollTop`); let moved = 0;
  await write(Array.from({ length: 110 }, (_, i) => [180 + i * 3, foot + Math.sin(i / 5) * 6]), { ms: 9, at: async i => { if (i % 10 === 0) moved = Math.max(moved, Math.abs(await ev(cdp, `document.getElementById("paper").scrollTop`) - st0)); } });
  T.eq("the paper stays still under the nib", moved < 1, moved);
  await sleep(2600);
  T.eq("and makes room once you pause", await ev(cdp, `document.getElementById("paper").scrollTop`) > st0 + 20, [st0, await ev(cdp, `document.getElementById("paper").scrollTop`)]);

  T.head("the next page's writing, zoomed out and in:");
  for (const b of ["zoomOut", "zoomIn"]){
    await ev(cdp, `document.getElementById(${JSON.stringify(b)}).click(); document.getElementById(${JSON.stringify(b)}).click()`); await sleep(900);
    const c = await call(cdp, function(){ const c = document.getElementById("nextPeekInk"), r = c.getBoundingClientRect(), d = devicePixelRatio; return { dots: c.width, covers: r.width * d, most: c.width * c.height, z: document.getElementById("zoomLabel").textContent }; });
    T.eq("as sharp as this page's, at " + c.z, Math.abs(c.dots - c.covers) < 1.01 || c.most > 11.5e6, c);
  }

  T.head("the pens:");
  const on = () => call(cdp, function(){ const b = document.querySelector('#inkTools [id^="tool_"][aria-pressed="true"]'), c = document.querySelector('#inkColours [aria-pressed="true"]'), w = document.querySelector('#inkWidths [aria-pressed="true"]');
    return [b && b.id.slice(5), c && c.dataset.colour, w && Number(w.dataset.w)]; });
  const press = async sel => { await ev(cdp, `document.querySelector(${JSON.stringify(sel)}).click()`); await sleep(60); };
  const widths = await ev(cdp, "MarginCore.INK_WIDTHS");
  await press("#tool_pencil"); await press('#inkColours [data-colour="blue"]'); await press(`#inkWidths [data-w="${widths[1]}"]`);
  await press("#tool_eraser"); await press('#inkColours [data-colour="red"]');
  T.eq("a colour picked while erasing goes to the pencil you had, thickness and all", JSON.stringify(await on()) === JSON.stringify(["pencil", "red", widths[1]]), await on());
  await press("#tool_marker"); await press(`#inkWidths [data-w="${widths[5]}"]`);
  await press("#tool_pencil");
  T.eq("the pencil is as it was left", JSON.stringify(await on()) === JSON.stringify(["pencil", "red", widths[1]]), await on());
  await sleep(200); await openNote(cdp, fx, 1);
  T.eq("also after the app is opened again", JSON.stringify(await on()) === JSON.stringify(["pencil", "red", widths[1]]), await on());
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
await tab.close();
T.done();
process.exit(process.exitCode || 0);
