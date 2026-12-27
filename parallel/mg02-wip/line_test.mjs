/* how far the drawn line is from where the pen went: today's way against the new way */
import fs from "node:fs";
import { write, truth } from "../corpus/letters.mjs";
const html = fs.readFileSync("/home/claude/work/mg02/b210/index.html", "utf8");
const grab = n => { const m = html.match(new RegExp("\\n {2}function " + n + "\\([\\s\\S]*?\\n {2}\\}")); if (!m) throw new Error(n); return m[0]; };
const old = new Function(["distToSeg", "simplify", "smoothPts", "roundPts"].map(grab).join("\n") + "\nreturn {simplify,smoothPts,roundPts};")();
const src = fs.readFileSync("/home/claude/work/mg02/pen/pen.js", "utf8");
const Pen = new Function(src + "\nreturn Pen;")();
let seed = 1; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff - 0.5; };
const gauss = () => (rnd() + rnd() + rnd() + rnd()) * 1.73 / 1.0;
/* the curve as drawn: uniform Catmull-Rom with tension t; or centripetal */
function drawn(p, t, centri){ const n = p.length / 3, out = [[p[0], p[1]]]; const g = t / 6;
  for (let i = 0; i < n - 1; i++){ const i0 = i > 0 ? i - 1 : i, i3 = i + 2 < n ? i + 2 : i + 1;
    const P = k => [p[k*3], p[k*3+1]]; const [x0,y0]=P(i0),[x1,y1]=P(i),[x2,y2]=P(i+1),[x3,y3]=P(i3); let c1x,c1y,c2x,c2y;
    if (centri){ const d1 = Math.hypot(x1-x0,y1-y0), d2 = Math.hypot(x2-x1,y2-y1), d3 = Math.hypot(x3-x2,y3-y2); const a1 = Math.sqrt(d1), a2 = Math.sqrt(d2), a3 = Math.sqrt(d3);
      c1x = x1; c1y = y1; c2x = x2; c2y = y2;
      if (d1 > 1e-6 && d2 > 1e-6){ const m = 3*a1*(a1+a2); c1x = (d1*x2 - d2*x0 + (2*d1 + 3*a1*a2 + d2)*x1)/m; c1y = (d1*y2 - d2*y0 + (2*d1 + 3*a1*a2 + d2)*y1)/m; }
      if (d3 > 1e-6 && d2 > 1e-6){ const m = 3*a3*(a3+a2); c2x = (d3*x1 - d2*x3 + (2*d3 + 3*a3*a2 + d2)*x2)/m; c2y = (d3*y1 - d2*y3 + (2*d3 + 3*a3*a2 + d2)*y2)/m; }
      c1x = x1 + (c1x-x1)*t + 0; c1y = y1 + (c1y-y1)*t; c2x = x2 + (c2x-x2)*t; c2y = y2 + (c2y-y2)*t;
    } else { c1x = x1+(x2-x0)*g; c1y = y1+(y2-y0)*g; c2x = x2-(x3-x1)*g; c2y = y2-(y3-y1)*g; }
    for (let k = 1; k <= 12; k++){ const u = k/12, m = 1-u; out.push([m*m*m*x1+3*m*m*u*c1x+3*m*u*u*c2x+u*u*u*x2, m*m*m*y1+3*m*m*u*c1y+3*m*u*u*c2y+u*u*u*y2]); } }
  return out; }
const segd = (px,py,a,b) => { const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy; let t=l?((px-a[0])*dx+(py-a[1])*dy)/l:0; t=t<0?0:t>1?1:t; return Math.hypot(px-a[0]-t*dx, py-a[1]-t*dy); };
function dist(A, B){ /* both ways, A sampled against polyline B near the same place */
  const d = []; for (const [P, Q] of [[A, B], [B, A]]) for (let i = 0; i < P.length; i += Math.max(1, Math.floor(P.length / 250))){ let best = 1e9; for (let j = 0; j + 1 < Q.length; j++){ const e = segd(P[i][0], P[i][1], Q[j], Q[j+1]); if (e < best) best = e; } d.push(best); }
  return d; }
const ways = {
  "b210 as it is":            p => { const k = 1 - .3*.85; const s = [p[0], p[1], p[2]]; for (let i = 3; i < p.length; i += 3){ const a = s[s.length-3], b = s[s.length-2]; s.push(a + (p[i]-a)*k, b + (p[i+1]-b)*k, p[i+2]); } s.push(p[p.length-3], p[p.length-2], p[p.length-1]); return [old.roundPts(old.simplify(old.smoothPts(s, .2), .6), 1), .6]; },
  "b210, steady + smooth off":p => [old.roundPts(old.simplify(p, .6), 1), .6],
  "raw reports, thinned .12": p => [old.roundPts(old.simplify(p, .12, .04), 2), .6],
  "settled 1.0, thinned .12": p => [old.roundPts(old.simplify(Pen.settle(p, 1.0, 2.5), .12, .04), 2), .6],
  "settled 1.6, thinned .12": p => [old.roundPts(old.simplify(Pen.settle(p, 1.6, 2.5), .12, .04), 2), .6],
  "settled 1.6, thinned .16": p => [old.roundPts(old.simplify(Pen.settle(p, 1.6, 2.5), .16, .04), 2), .6],
  "settled 2.4, thinned .12": p => [old.roundPts(old.simplify(Pen.settle(p, 2.4, 2.5), .12, .04), 2), .6],
};
const text = "aeosgkzmwtrn258";
for (const [name, hz, speed, noise, grid] of [["240 a second, clean", 240, 1, 0, 0], ["240 a second, noisy pen (0.12)", 240, 1, .12, 0], ["120 a second", 120, 1, .05, 0], ["60 a second, whole pixels (second screen)", 60, 1, 0, .45]]){
  console.log("\n" + name + "   mean / 95% / worst distance in units, points per stroke");
  for (const w of Object.keys(ways)){ const all = []; let pts = 0, ns = 0; seed = 7;
    for (const xh of [10, 14, 20]) for (const sd of [1, 2]){ const o = { x: 40, y: 100, xh, hz, speed, seed: sd, wobble: .03 }; const S = write(text, o), T = truth(text, o);
      S.forEach((st, k) => { if (st.length < 4) return; let p = []; st.forEach(q => { let x = q.x + gauss()*noise, y = q.y + gauss()*noise; if (grid){ x = Math.round(x/grid)*grid; y = Math.round(y/grid)*grid; } if (p.length && Math.hypot(x - p[p.length-3], y - p[p.length-2]) < .1) return; p.push(x, y, q.p); });
        if (p.length < 12) return; const [pp, t] = ways[w](p); pts += pp.length/3; ns++; for (const e of dist(drawn(pp, t), T[k])) all.push(e); }); }
    all.sort((a, b) => a - b); const m = all.reduce((a, b) => a + b, 0) / all.length;
    console.log("  " + w.padEnd(28), m.toFixed(3), all[Math.floor(all.length*.95)].toFixed(3), all[all.length-1].toFixed(2), "  ", (pts/ns).toFixed(1)); }
}
/* the old, already stored points: which way of drawing them is nearest to what was written */
console.log("\nhandwriting already stored by b210, drawn three ways:");
for (const [nm, t, c] of [["as now (60%)", .6, false], ["full curve", 1, false], ["full curve, spacing-aware", 1, true], ["60%, spacing-aware", .6, true]]){ const all = [];
  for (const xh of [10, 14, 20]) for (const sd of [1, 2]){ const o = { x: 40, y: 100, xh, hz: 240, speed: 1, seed: sd, wobble: .03 }; const S = write(text, o), T = truth(text, o);
    S.forEach((st, k) => { if (st.length < 4) return; const p = []; st.forEach(q => p.push(q.x, q.y, q.p)); const pp = ways["b210 as it is"](p)[0]; for (const e of dist(drawn(pp, t, c), T[k])) all.push(e); }); }
  all.sort((a, b) => a - b); console.log("  " + nm.padEnd(28), (all.reduce((a, b) => a + b, 0) / all.length).toFixed(3), all[Math.floor(all.length*.95)].toFixed(3), all[all.length-1].toFixed(2)); }
