/* time spent by the app itself: scrolling a full page, a pen move, a lift, one very long scribble */
import { rig, sleep } from "./rig.mjs";
const root = process.argv[2], tag = process.argv[3], heavy = Number(process.argv[4] || 1500); const R = await rig(root, { w: 779, h: 1244, dpr: 2.25 }); const { ev, call } = R.kit;
const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)], p95 = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length * .95)];
try { const cdp = await R.tab();
  const fx = await call(cdp, async function(heavy){ const C = MarginCore; const nb = await C.createNotebook("__perf", "slate"); const n = (await C.notesIn(nb.id))[0]; const a = await C.getPageInk(n.id, { create: true }); const strokes = [];
    for (let k = 0; k < heavy; k++){ const s = C.newStroke("pen", "ink", 2.2); const x0 = 40 + (k % 50) * 14, y0 = 60 + Math.floor(k / 50) * 28; for (let i = 0; i < 16; i++) s.pts.push(Math.round((x0 + i * .8 + Math.sin(i + k) * 4) * 100) / 100, Math.round((y0 + Math.cos(i * .9 + k) * 7) * 100) / 100, Math.round((.3 + .2 * Math.sin(i)) * 100) / 100); strokes.push(s); }
    await C.saveAsset(a.id, { strokes }); return { nb: nb.id, n: n.id }; }, heavy);
  await R.open(cdp, fx.nb, fx.n, { immerse: true, settle: 1500 });
  const scroll = await call(cdp, async function(){ const p = document.getElementById("paper"), raf = window.requestAnimationFrame.bind(window), T = []; let sum = 0; window.requestAnimationFrame = f => raf(t => { const a = performance.now(); f(t); sum += performance.now() - a; });
    const frame = () => new Promise(r => raf(() => setTimeout(r, 0))); for (let i = 0; i < 60; i++){ sum = 0; p.scrollTop += (i % 30 < 15 ? 9 : -9); await frame(); await frame(); T.push(sum); } window.requestAnimationFrame = raf; return T.slice(5); });
  const long = await call(cdp, async function(){ const sc = document.getElementById("paper"), r = sc.getBoundingClientRect(); const E = (t, x, y, b) => new PointerEvent(t, { pointerId: 7, pointerType: "pen", isPrimary: true, bubbles: true, cancelable: true, buttons: b, button: t === "pointermove" ? -1 : 0, pressure: b ? .3 + .1 * Math.sin(x) : 0, clientX: x, clientY: y });
    const at = i => [r.left + 60 + (i % 600 < 300 ? i % 300 : 300 - i % 300) * 1.7 + Math.sin(i / 5) * 5, r.top + 80 + Math.floor(i / 300) * 12 + Math.cos(i / 4) * 6]; const frame = () => new Promise(q => requestAnimationFrame(q));
    let [x, y] = at(0); sc.dispatchEvent(E("pointerover", x, y, 0)); await new Promise(q => setTimeout(q, 600)); document.elementFromPoint(x, y).dispatchEvent(E("pointerdown", x, y, 1)); const T = [];
    for (let i = 1; i < 4000; i++){ [x, y] = at(i); const a = performance.now(); sc.dispatchEvent(E("pointermove", x, y, 1)); T.push(performance.now() - a); if (i % 6 === 0) await frame(); }
    const a = performance.now(); sc.dispatchEvent(E("pointerup", x, y, 0)); return { T, up: performance.now() - a }; });
  console.log(`${tag}  ${heavy} strokes on the page | a frame of scrolling: ${med(scroll).toFixed(2)} ms (95%: ${p95(scroll).toFixed(2)}) | one scribble of 4000 points, ms a move: first 500 ${med(long.T.slice(0, 500)).toFixed(2)}, last 500 ${med(long.T.slice(-500)).toFixed(2)}, worst ${Math.max(...long.T).toFixed(1)}, lift ${long.up.toFixed(1)}`);
} finally { await R.stop(); }
