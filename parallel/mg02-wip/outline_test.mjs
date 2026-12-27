/* is the outline exactly the area a round nib covers? checked by winding number at random points */
import fs from "node:fs"; import { write } from "../corpus/letters.mjs";
const src = fs.readFileSync("part_outline.js", "utf8");
const { middle, outline } = new Function(src + "\nreturn { middle, outline };")();
const wind = (P, x, y) => { let w = 0; for (let i = 0, n = P.length; i < n; i += 2){ const x1 = P[i], y1 = P[i+1], x2 = P[(i+2)%n], y2 = P[(i+3)%n]; if (y1 <= y){ if (y2 > y && (x2-x1)*(y-y1)-(x-x1)*(y2-y1) > 0) w++; } else if (y2 <= y && (x2-x1)*(y-y1)-(x-x1)*(y2-y1) < 0) w--; } return w; };
/* signed distance to the swept nib: over every segment, a cone between two circles, sampled finely */
const depth = (m, x, y) => { let best = 1e9; for (let i = 0; i < m.x.length; i++){ const j = Math.min(i+1, m.x.length-1); for (let k = 0; k <= 8; k++){ const t = k/8, cx = m.x[i]+(m.x[j]-m.x[i])*t, cy = m.y[i]+(m.y[j]-m.y[i])*t, h = m.h[i]+(m.h[j]-m.h[i])*t; best = Math.min(best, Math.hypot(x-cx, y-cy)-h); } } return best; };
let seed = 5; const rnd = () => { seed = (seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; };
let deepest = 0, holes = 0, spill = 0, checked = 0, verts = 0, strokes = 0, nan = 0; const bad = [];
const cases = [];
for (const w of [0.6, 1.2, 2.5, 6]) for (const xh of [8, 14, 24]) for (const sd of [1, 2, 3]) write("aegskzmw8&2oB".replace("&", ""), { x: 20, y: 60, xh, seed: sd }).forEach(s => { const p = []; s.forEach((q, i) => { if (i % 3 === 0 || i === s.length - 1) p.push(q.x, q.y, q.p); }); cases.push([p, w]); });
/* awkward ones: hairpins, repeated points, tight loops, one point, two equal points, sudden press */
cases.push([[10,10,.5, 60,10,.5, 10,10.01,.5], 6], [[10,10,.5, 10,10,.9, 40,10,.2, 40,10,.2, 40,40,.9], 5], [[10,10,.5], 4], [[10,10,.5, 10,10,.5], 4]);
{ const p = []; for (let i = 0; i < 80; i++) p.push(50 + Math.cos(i*.4)*1.5 + i*.05, 50 + Math.sin(i*.4)*1.5, .3 + .5*Math.abs(Math.sin(i))); cases.push([p, 8]); }
{ const p = []; for (let i = 0; i < 60; i++) p.push(20 + rnd()*30, 20 + rnd()*30, rnd()); cases.push([p, 3]); }
const t0 = performance.now(); let built = 0;
for (const [p, w] of cases){ const half = v => Math.max(.2, w*(.3 + .9*v)/2); const m = middle(p, half, .1, .03), P = outline(m, .03); built++; verts += P.length/2; strokes++; if (P.some(v => !isFinite(v))) nan++; }
const ms = performance.now() - t0;
for (const [p, w] of cases){ const half = v => Math.max(.2, w*(.3 + .9*v)/2); const m = middle(p, half, .1, .03), P = outline(m, .03);
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; for (let i = 0; i < P.length; i += 2){ x0=Math.min(x0,P[i]); x1=Math.max(x1,P[i]); y0=Math.min(y0,P[i+1]); y1=Math.max(y1,P[i+1]); }
  for (let k = 0; k < 260; k++){ let x, y; if (k % 2){ const i = Math.floor(rnd()*m.x.length), a = rnd()*6.283, r = m.h[i]*rnd()*1.5; x = m.x[i]+Math.cos(a)*r; y = m.y[i]+Math.sin(a)*r; } else { x = x0+(x1-x0)*rnd(); y = y0+(y1-y0)*rnd(); }
    const d = depth(m, x, y), w0 = wind(P, x, y) !== 0; checked++; if (d < -.08 && !w0){ holes++; deepest = Math.min(deepest, d); if (d < -.25 && bad.length < 12) bad.push(["hole", w, d.toFixed(2), p.length/3]); } if (d > .08 && w0){ spill++; if (bad.length < 6) bad.push(["spill", w, d.toFixed(2), p.length/3]); } } }
console.log("strokes", strokes, "points checked", checked, "holes", holes, "spills", spill, "not-a-number", nan, "outline points per stroke", (verts/strokes).toFixed(0), "deepest", deepest.toFixed(2), "ms per stroke", (ms/built).toFixed(3)); console.log(JSON.stringify(bad));
