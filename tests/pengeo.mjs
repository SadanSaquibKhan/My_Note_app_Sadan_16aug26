/* The pen's geometry (MG-02): the block between "MG-02 pen geometry: begin" and
   "end" in index.html, run on its own, on handwriting and drawings made up by
   _penhand.mjs and _penshapes.mjs. No browser needed.

   The bugs this was written against: a stroke was thinned to within 0.6 of a page
   unit after it was written (more than a screen pixel on the tablet) and drawn in
   pieces, each of one thickness; the area eraser took whole strokes; no star was
   known, and a square that was not upright was missed more often than not.
   Run: node tests/pengeo.mjs index.html */
import { readFileSync } from "node:fs";
import { write, truth, WORDS } from "./_penhand.mjs";
import { shape, SHAPES, CURVES, NEGATIVES } from "./_penshapes.mjs";
const html = readFileSync(process.argv[2] || new URL("../index.html", import.meta.url), "utf8");
let pass = 0, fail = 0;
const eq = (name, ok, got) => { if (ok) pass++; else fail++; console.log((ok ? "  ok   " : "  FAIL ") + name + (ok || got === undefined ? "" : "   <- " + JSON.stringify(got))); };
const a = html.indexOf("/* MG-02 pen geometry: begin */"), b = html.indexOf("/* MG-02 pen geometry: end */");
if (a < 0 || b < a){ console.log("  FAIL the pen geometry block is in the file"); process.exit(1); }
const Pen = new Function(html.slice(a, b) + "\nreturn Pen;")();
const cut = name => { const m = html.match(new RegExp("\\n  function " + name + "\\([\\s\\S]*?\\n  \\}")); return m[0]; };
const simplify = new Function(cut("distToSeg") + cut("simplify") + "\nreturn simplify;")();

const seg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let t = l ? ((x - ax) * dx + (y - ay) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - ax - t * dx, y - ay - t * dy); };
const flat = s => { const p = []; s.forEach(q => p.push(q.x, q.y, q.p)); return p; };
/* the curve the app draws through stored points */
const curve = (p, g = .1, k = 8) => { const n = p.length / 3, o = [[p[0], p[1]]]; for (let i = 0; i < n - 1; i++){ const at = j => [p[j * 3], p[j * 3 + 1]], A = at(Math.max(0, i - 1)), B = at(i), D = at(i + 1), E = at(Math.min(n - 1, i + 2));
  for (let h = 1; h <= k; h++){ const t = h / k, m = 1 - t; o.push([0, 1].map(c => m * m * m * B[c] + 3 * m * m * t * (B[c] + (D[c] - A[c]) * g) + 3 * m * t * t * (D[c] - (E[c] - B[c]) * g) + t * t * t * D[c])); } } return o; };
const near = (q, C) => { let m = 1e9; if (C.length === 1) return Math.hypot(q[0] - C[0][0], q[1] - C[0][1]); for (let j = 1; j < C.length; j++) m = Math.min(m, seg(q[0], q[1], C[j - 1][0], C[j - 1][1], C[j][0], C[j][1])); return m; };

console.log("the line that is kept follows the pen:");
{
  const d = [], d2 = []; let pts = 0, strokes = 0;
  for (const [text, seed] of [["aegoskz", 1], ["mwtrnfx", 2], ["0123456789", 3], ["VIRkSN=2", 4]]){
    const o = { x: 40, y: 90, xh: 13, hz: 240, seed, wobble: .03 }, W = write(text, o), T = truth(text, o);
    W.forEach((s, i) => { if (s.length < 6) return; const p = flat(s), t = T[i].map(q => [q[0] ?? q.x, q[1] ?? q.y]);
      const k = simplify(Pen.settle(p, 1.8, 2.5), .116, .04), C = curve(k); strokes++; pts += k.length / 3;
      for (let j = 0; j < t.length; j += 3) d.push(near(t[j], C)); for (let j = 0; j < C.length; j += 3) d2.push(near(C[j], t)); });
  }
  const all = d.concat(d2).sort((x, y) => x - y), mean = all.reduce((x, y) => x + y, 0) / all.length, worst = all[Math.floor(all.length * .95)];
  eq("small letters: within a tenth of a unit, 95 times in 100", worst < .1 && mean < .04, { mean: +mean.toFixed(3), worst: +worst.toFixed(3) });
  eq("at a price of some twenty points a stroke", pts / strokes < 26, pts / strokes);
  const one = [10, 10, .3], two = [10, 10, .3, 12, 11, .4], z = [0, 0, .5, 0, 0, .5, 0, 0, .5];
  eq("one point, two points and a repeated point come through whole", [one, two, z].every(p => { const q = Pen.settle(p, 1.8, 2.5); return q.length === p.length && q.every(Number.isFinite); }));
  const w = flat(write("m", { x: 20, y: 60, xh: 30, seed: 2 })[0]), q = Pen.settle(w, 1.8, 2.5);
  eq("the ends stay where the pen touched and left", q[0] === w[0] && q[1] === w[1] && q[q.length - 3] === w[w.length - 3] && q[q.length - 2] === w[w.length - 2]);
}

console.log("\none outline a stroke, with nothing missing and nothing added:");
{
  const wind = (P, x, y) => { let w = 0; for (let i = 0, n = P.length; i < n; i += 2){ const x1 = P[i], y1 = P[i + 1], x2 = P[(i + 2) % n], y2 = P[(i + 3) % n]; if (y1 <= y){ if (y2 > y && (x2 - x1) * (y - y1) - (x - x1) * (y2 - y1) > 0) w++; } else if (y2 <= y && (x2 - x1) * (y - y1) - (x - x1) * (y2 - y1) < 0) w--; } return w; };
  const depth = (m, x, y) => { let best = 1e9; for (let i = 0; i < m.x.length; i++){ const j = Math.min(i + 1, m.x.length - 1); for (let k = 0; k <= 8; k++){ const t = k / 8; best = Math.min(best, Math.hypot(x - m.x[i] - (m.x[j] - m.x[i]) * t, y - m.y[i] - (m.y[j] - m.y[i]) * t) - m.h[i] - (m.h[j] - m.h[i]) * t); } } return best; };
  let seed = 5; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const cases = []; for (const w of [.6, 2.5, 6]) for (const xh of [8, 16]) write("aegskzmw82oB", { x: 20, y: 60, xh, seed: xh }).forEach(s => { const p = []; s.forEach((q, i) => { if (i % 3 === 0 || i === s.length - 1) p.push(q.x, q.y, .5); }); cases.push([p, w]); });
  cases.push([[10, 10, .5, 60, 10, .5, 10, 10.01, .5], 6], [[10, 10, .5, 10, 10, .9, 40, 10, .2, 40, 10, .2, 40, 40, .9], 5], [[10, 10, .5], 4], [[10, 10, .5, 10, 10, .5], 4]);
  let hole = 0, spill = 0, bad = 0, n = 0;
  for (const [p, w] of cases){ const m = Pen.middle(p, v => Math.max(.2, w * (.3 + .9 * v) / 2), .1, .03), P = Pen.outline(m, .03); if (!P.every(Number.isFinite)) bad++;
    for (let k = 0; k < 160; k++){ const i = Math.floor(rnd() * m.x.length), t = rnd() * 6.283, r = m.h[i] * rnd() * 1.6, x = m.x[i] + Math.cos(t) * r, y = m.y[i] + Math.sin(t) * r, d = depth(m, x, y), inside = wind(P, x, y) !== 0; n++; if (d < -.1 && !inside) hole++; if (d > .1 && inside) spill++; } }
  eq("no gap in a loop, a hairpin or a repeated point", hole === 0, { hole, of: n });
  eq("no ink where the nib was not", spill === 0, { spill, of: n });
  eq("always real numbers", bad === 0, bad);
}

console.log("\nthe eraser that takes part of a stroke:");
{
  let s = 3; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  let inside = 0, lost = 0, moved = 0, bad = 0, hits = 0, n = 0;
  for (let round = 0; round < 14; round++) for (const st of write("aegkomz8w", { x: 30, y: 60, xh: 14 + round % 3 * 8, seed: round, joined: round % 2 === 0 })){
    const p = []; st.forEach((q, i) => { if (i % 6 === 0 || i === st.length - 1) p.push(+q.x.toFixed(2), +q.y.toFixed(2), +q.p.toFixed(2)); });
    const C = curve(p, .1, 10), at = C[Math.floor(rnd() * C.length)], ax = at[0] + rnd() * 6 - 3, ay = at[1] + rnd() * 6 - 3, bx = ax + rnd() * 16 - 8, by = ay + rnd() * 16 - 8, r = 2 + rnd() * 9, was = p.join();
    const out = Pen.cut(p, ax, ay, bx, by, r, .1); n++; if (p.join() !== was) bad++;
    if (!out){ if (C.some(q => seg(q[0], q[1], ax, ay, bx, by) < r - .1)) bad++; continue; }
    hits++; const left = out.map(o => curve(o, .1, 10)); if (out.some(o => !o.every(Number.isFinite) || !o.length || o.length % 3)) bad++;
    left.forEach(L => L.forEach(q => { if (seg(q[0], q[1], ax, ay, bx, by) < r - .12) inside++; if (near(q, C) > .12) moved++; }));
    C.forEach(q => { if (seg(q[0], q[1], ax, ay, bx, by) > r + 1.2 && !left.some(L => near(q, L) < .2)) lost++; });
  }
  eq("nothing is left under the ring", inside === 0, { inside, hits });
  eq("nothing outside it is lost", lost === 0, lost);
  eq("and what is left has not moved", moved === 0, moved);
  eq("the stroke itself is never altered, and every piece is whole", bad === 0, { bad, of: n });
}

console.log("\nshapes, drawn roughly and at any angle:");
{
  const want = { star_pentagram: "star", star_outline: "star" }, N = 60;
  for (const k of SHAPES){ let ok = 0; for (let i = 0; i < N; i++){ const asp = { rect: 1.35 + (i % 5) * .35, ellipse: 1.35 + (i % 5) * .3, rhombus: 1.2 + (i % 4) * .3 }[k];
      const r = Pen.tidy(shape(k, { cx: 300, cy: 300, size: 45 + (i * 37) % 340, seed: i * 13 + 5, aspect: asp, tilt: i % 3 ? (i * 29) % 360 : 0, sloppy: [.1, .35, .6, .85][i % 4] }).pts, .5); if (r && r.kind === (want[k] || k)) ok++; }
    eq(k.replace("_", ", ") + ": at least " + (k === "rhombus" ? 75 : 92) + " in 100", ok / N >= (k === "rhombus" ? .75 : .92), ok / N); }
  /* how much the direction trembles back and forth, in degrees per 100 units of way */
  const shake = f => { let a = 0, w = 0; for (let k = 6; k < f.length; k += 3){ const x1 = f[k-3] - f[k-6], y1 = f[k-2] - f[k-5], x2 = f[k] - f[k-3], y2 = f[k+1] - f[k-2]; a += Math.abs(Math.atan2(x1 * y2 - y1 * x2, x1 * x2 + y1 * y2)); w += Math.hypot(x2, y2); } return a * 5730 / w; };
  for (const k of CURVES){ let ok = 0, was = 0, is = 0; for (let i = 0; i < N; i++){ const s = shape(k, { cx: 300, cy: 300, size: 70 + (i * 37) % 300, seed: i * 17 + 3, tilt: i % 3 ? (i * 29) % 360 : 0, sloppy: [.15, .35, .55, .75][i % 4] }), r = Pen.tidy(s.pts, .5);
      if (r && r.kind === "curve"){ ok++; was += shake(s.pts); is += shake(r.pts); } }
    eq(k.replace(/_/g, " ") + ": one clean curve, at least " + (k === "long_wavy_line" ? 60 : 92) + " in 100, with a fifth of the tremble at most", ok / N >= (k === "long_wavy_line" ? .6 : .92) && is < was * .2, { made: ok / N, tremble: [Math.round(was / ok), Math.round(is / ok)] }); }
  let kept = 0, all = 0; for (const k of NEGATIVES) for (let i = 0; i < 20; i++){ all++; if (!Pen.tidy(shape(k, { cx: 300, cy: 300, size: 45 + (i * 37) % 340, seed: i * 17 + 3, sloppy: [.1, .35, .6, .85][i % 4] }).pts, .5)) kept++; }
  eq("what is not a shape is left alone, 9 times in 10 even when the nib rests", kept / all > .9, kept / all);
  /* the app asks only about strokes of 42 pixels and more on the glass (TIDY_LEAST) */
  let words = 0, changed = 0; for (const w of WORDS) for (const seed of [1, 2]) write(w, { x: 100, y: 200, xh: 16, seed, joined: true }).forEach(s => { const X = s.map(q => q.x), Y = s.map(q => q.y);
    if (Math.max(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)) < 42) return; words++; if (Pen.tidy(flat(s), .5)) changed++; });
  eq("joined words never", words > 40 && changed === 0, { changed, words });
  const c = Pen.tidy(shape("circle", { cx: 300, cy: 300, size: 200, seed: 4, sloppy: .4 }).pts, .4);
  eq("a shape is drawn with one press, in points that keep their corners in any build", c && c.pts.length % 3 === 0 && c.pts.every((v, i) => Number.isFinite(v) && (i % 3 !== 2 || v === .4)));
}
console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
