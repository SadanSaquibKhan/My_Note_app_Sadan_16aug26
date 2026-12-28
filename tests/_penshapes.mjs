// Generator of hand-drawn single-stroke shapes for testing a recogniser.
// shape(kind,{cx,cy,size,seed,aspect,tilt,sloppy}) -> {kind, pts:[x,y,p,...], truth:[[x,y],...]}
// all(n,seed) -> n samples of every kind. tilt is in degrees. sloppy 0..1.
import { pathToFileURL } from 'node:url';
export const SHAPES = ['line','arrow','circle','ellipse','square','rect','rhombus','triangle','star_pentagram','star_outline'];
/* open and bending softly: made into one clean curve (27 Dec 2026, "when I make a curve and then hold ... it also auto improves") */
export const CURVES = ['C','U','S','hook','spiral','long_wavy_line'];
export const NEGATIVES = ['word','three','eight','m','w','ampersand','cloud','zigzag','check','heart'];
export const KINDS = [...SHAPES, ...CURVES, ...NEGATIVES];
const TAU = Math.PI * 2;

function rng(seed) {
  let a = (seed >>> 0) || 1;
  const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.u = (lo, hi) => lo + (hi - lo) * r();
  r.pm = m => (r() * 2 - 1) * m;
  r.int = (lo, hi) => Math.floor(r.u(lo, hi + 1));
  return r;
}
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const plen = P => P.reduce((s, p, i) => i ? s + dist(P[i - 1], p) : 0, 0);
function ell(cx, cy, rx, ry, a0, a1, n = 60) {
  return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
}
function bez(p0, p1, p2, p3, n = 24) {
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t;
    return [0, 1].map(k => u*u*u*p0[k] + 3*u*u*t*p1[k] + 3*u*t*t*p2[k] + t*t*t*p3[k]); });
}
// Catmull-Rom through control points, for letter-like shapes
function spline(C, n = 14) {
  const out = [];
  for (let i = 0; i < C.length - 1; i++) {
    const a = C[i - 1] || C[i], b = C[i], c = C[i + 1], d = C[i + 2] || c;
    out.push(...bez(b, [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6],
      [c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6], c, n).slice(i ? 1 : 0));
  }
  return out;
}
// bowed sides and rounded corners for a polygonal path; returns {path, corners}
function bendPoly(V, closed, r, s) {
  const n = V.length, m = closed ? n : n - 1, path = [], corners = [];
  const round = V.map((_, i) => (!closed && (i === 0 || i === n - 1)) ? 0 : s * r.u(0, 0.18));
  for (let i = 0; i < m; i++) {
    const a = V[i], b = V[(i + 1) % n], L = dist(a, b) || 1;
    const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    const bow = r.pm(0.01 + 0.055 * s) * L;
    const t0 = round[i] / 2, t1 = 1 - round[(i + 1) % n] / 2, k = 24;
    const side = t => { const p = lerp(a, b, t), h = bow * Math.sin(Math.PI * t); return [p[0] + nx * h, p[1] + ny * h]; };
    const seg = Array.from({ length: k + 1 }, (_, j) => side(t0 + (t1 - t0) * j / k));
    if (path.length) { // corner between previous side and this one
      const p = path[path.length - 1], q = seg[0];
      if (round[i] > 0.005) { const c = [a[0] + r.pm(0.02 * s * L), a[1] + r.pm(0.02 * s * L)];
        path.push(...bez(p, lerp(p, c, 0.7), lerp(q, c, 0.7), q, 10).slice(1)); }
      corners.push(path.length - 1);
    }
    path.push(...seg);
  }
  if (closed && round[0] > 0.005) { const p = path[path.length - 1], q = path[0];
    path.push(...bez(p, lerp(p, V[0], 0.7), lerp(q, V[0], 0.7), q, 10).slice(1)); }
  return { path, corners };
}
// walk a closed loop from a random start, missing or overrunning the start
function loop(path, r, s) {
  if (r() < 0.5) path = path.slice().reverse();
  const P = plen([...path, path[0]]), start = r() * P;
  const extra = r() < 0.5 ? -r.u(0, 0.15) * s * P : r.u(0, 0.10) * s * P;
  const at = d => { d = ((d % P) + P) % P;
    for (let i = 0; i < path.length; i++) { const a = path[i], b = path[(i + 1) % path.length], l = dist(a, b);
      if (d <= l) return lerp(a, b, l ? d / l : 0); d -= l; }
    return path[0]; };
  const L = P + extra, n = Math.max(80, Math.ceil(L / 2)), drift = r.pm(0.04 * s) * P / TAU;
  return Array.from({ length: n + 1 }, (_, i) => { const f = i / n, p = at(start + L * f);
    // overshoot/return drifts off the first pass instead of retracing it exactly
    return [p[0] + drift * (f - 0.5), p[1] + drift * (f - 0.5) * 0.7]; });
}

function geometry(kind, W, H, r, s) {
  const j = () => 1 + r.pm(0.12 * s);
  const hw = W / 2, hh = H / 2, size = Math.max(W, H);
  const jit = V => V.map(([x, y]) => [x * j(), y * j()]);
  const poly = (V, truth = V) => { const rev = r() < 0.5; return { path: loop(bendPoly(V, true, r, s).path, r, s), truth }; };
  const open = (V, truth = V) => { if (r() < 0.5) V = V.slice().reverse(); return { path: bendPoly(V, false, r, s).path, truth }; };
  const free = C => { const P = spline(C.map(([x, y]) => [x * W + r.pm(0.04 * s * size), y * H + r.pm(0.04 * s * size)]));
    return { path: r() < 0.25 ? P.reverse() : P, truth: C.map(([x, y]) => [x * W, y * H]) }; };
  switch (kind) {
    case 'line': return open([[-hw, 0], [hw, 0]]);
    case 'arrow': {
      const t = [-hw, 0], tip = [hw, 0], hl = size * r.u(0.14, 0.3);
      const barb = sg => { const a = r.u(0.4, 0.75) * j(); return [hw - hl * j() * Math.cos(a), sg * hl * Math.sin(a)]; };
      const sg = r() < 0.5 ? 1 : -1, b1 = barb(sg), b2 = barb(-sg), v = r.int(0, 2);
      const V = v === 0 ? [t, tip, b1, tip, b2] : v === 1 ? [t, tip, b1, b2, tip] : [b1, tip, b2, tip, t];
      // variant 1 closes a triangle-like head; variant 2 draws head first, then shaft
      return { path: bendPoly(V, false, r, s * 0.6).path, truth: [t, tip, b1, b2], variant: ['barbs','triangle_head','head_first'][v] };
    }
    case 'circle': case 'ellipse': {
      const ax = hw, ay = kind === 'circle' ? hw : hh, a2 = r.pm(0.06 * s), a3 = r.pm(0.035 * s), f2 = r() * TAU, f3 = r() * TAU;
      const P = Array.from({ length: 160 }, (_, i) => { const a = TAU * i / 160, k = 1 + a2 * Math.cos(2 * a + f2) + a3 * Math.cos(3 * a + f3);
        return [ax * k * Math.cos(a), ay * k * Math.sin(a)]; });
      return { path: loop(P, r, s), truth: ell(0, 0, ax, ay, 0, TAU, 32).slice(0, -1) };
    }
    case 'square': return poly(jit([[-hw, -hw], [hw, -hw], [hw, hw], [-hw, hw]]));
    case 'rect': return poly(jit([[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]));
    case 'rhombus': return poly(jit([[0, -hh], [hw, 0], [0, hh], [-hw, 0]]));
    case 'triangle': return poly(jit([[r.pm(0.6) * hw, -hh], [hw, hh], [-hw, hh]]));
    case 'star_pentagram': { const V = jit([0, 2, 4, 1, 3].map(k => [hw * Math.cos(-Math.PI / 2 + TAU * k / 5), hh * Math.sin(-Math.PI / 2 + TAU * k / 5)]));
      return poly(V); }
    case 'star_outline': { const inner = r.u(0.38, 0.52);
      return poly(jit(Array.from({ length: 10 }, (_, i) => { const q = i % 2 ? inner : 1, a = -Math.PI / 2 + TAU * i / 10;
        return [q * hw * Math.cos(a), q * hh * Math.sin(a)]; }))); }
    case 'word': {
      const n = r.int(3, 8), C = [[-0.5, 0.05]], step = 1 / n;
      for (let i = 0; i < n; i++) { const x = -0.5 + i * step, t = r.int(0, 3);
        const g = t === 0 ? [[.45,-.12],[.7,-.02],[.55,.12],[.3,.04],[.6,-.1],[.75,.1]]      // a/o
          : t === 1 ? [[.55,-.45],[.45,-.5],[.35,-.2],[.4,.12],[.75,.05]]                    // l/e
          : t === 2 ? [[.25,-.12],[.4,.1],[.6,-.12],[.75,.1]]                                // n/u
          : [[.35,-.1],[.3,.4],[.18,.45],[.4,.15],[.8,.02]];                                 // g/y
        C.push(...g.map(([a, b]) => [x + a * step, b * r.u(0.7, 1.2)])); }
      const P = spline(C.map(([x, y]) => [x * size + r.pm(s * size * 0.008), y * size * 0.45 + r.pm(s * size * 0.012)]), 8);
      return { path: P, truth: [[-hw, -size * .2], [hw, size * .2]] };
    }
    case 'spiral': { const turns = r.u(2, 4), d = r() < 0.5 ? 1 : -1, a0 = r() * TAU, inward = r() < 0.5;
      let P = Array.from({ length: 300 }, (_, i) => { const f = i / 299, a = a0 + d * TAU * turns * f, q = 0.1 + 0.9 * f;
        return [hw * q * Math.cos(a), hh * q * Math.sin(a)]; });
      return { path: inward ? P.reverse() : P, truth: [[0, 0]] }; }
    case 'S': return free([[.4,-.35],[.1,-.5],[-.35,-.36],[-.25,-.1],[.2,.08],[.4,.3],[.1,.5],[-.4,.38]]);
    case 'three': return free([[-.35,-.38],[.05,-.5],[.38,-.3],[.1,-.05],[-.1,0],[.2,.05],[.42,.27],[.1,.5],[-.38,.38]]);
    case 'eight': { const P = Array.from({ length: 200 }, (_, i) => { const a = TAU * i / 200;
        return [hw * Math.sin(2 * a) * 0.6 * (1 + s * 0.15 * Math.sin(a)), -hh * Math.cos(a)]; });
      return { path: loop(P, r, s), truth: [[0, -hh], [0, 0], [0, hh]] }; }
    case 'm': return free([[-.5,.45],[-.45,-.25],[-.42,.05],[-.25,-.45],[-.05,-.2],[-.05,.4],[0,0],[.2,-.45],[.42,-.2],[.42,.35],[.5,.45]]);
    case 'w': return open(jit([[-hw,-hh],[-hw/2,hh],[0,-hh*r.u(0,.6)],[hw/2,hh],[hw,-hh]]));
    case 'ampersand': return free([[.45,.48],[.15,.18],[-.15,-.15],[-.2,-.38],[0,-.5],[.18,-.36],[.05,-.14],[-.28,.08],[-.38,.3],[-.15,.5],[.12,.4],[.35,.05]]);
    case 'cloud': { const k = r.int(5, 9), P = [];
      const base = Array.from({ length: k }, (_, i) => { const a = TAU * (i + r.pm(.2)) / k; return [hw * .8 * Math.cos(a), hh * .75 * Math.sin(a)]; });
      base.forEach((a, i) => { const b = base[(i + 1) % k], out = p => [p[0] * r.u(1.3, 1.55), p[1] * r.u(1.3, 1.55)];
        P.push(...bez(a, out(a), out(b), b, 24).slice(1)); });
      return { path: loop(P, r, s), truth: base }; }
    case 'zigzag': { const n = r.int(5, 10);
      return open(Array.from({ length: n }, (_, i) => [-hw + W * i / (n - 1) + r.pm(.02 * W * s), (i % 2 ? 1 : -1) * Math.min(hh, W / n * r.u(.7, 1.6)) * j()])); }
    case 'check': { const V = jit([[-hw, 0], [-hw * r.u(.3, .55), hh * .6], [hw, -hh * r.u(.7, 1)]]);
      return { path: bendPoly(V, false, r, s).path, truth: V }; }
    case 'heart': { const b = [0, hh], t = [0, -hh * .45];
      const P = [...bez(t, [hw * .25, -hh * 1.25], [hw * 1.45, -hh * .55], b, 50),
        ...bez(b, [-hw * 1.45, -hh * .55], [-hw * .25, -hh * 1.25], t, 50).slice(1)];
      return { path: loop(P, r, s), truth: [t, [hw, -hh * .4], b, [-hw, -hh * .4]] }; }
    case 'C': { const g = r.u(.6, 1.1), P = ell(0, 0, hw * j(), hh * j(), -g, -TAU + g * j(), 90);
      return { path: r() < 0.2 ? P.reverse() : P, truth: ell(0, 0, hw, hh, -g, -TAU + g, 12) }; }
    case 'U': return free([[-.45,-.5],[-.43,-.1],[-.35,.3],[0,.5],[.35,.3],[.43,-.1],[.45,-.5]]);
    case 'hook': return free([[.1,-.5],[.14,-.15],[.15,.2],[.05,.45],[-.18,.48],[-.3,.3],[-.27,.15]]);
    case 'long_wavy_line': { const waves = r.u(2, 7), amp = Math.min(hh, W * r.u(.025, .09)), ph = r() * TAU;
      const P = Array.from({ length: 240 }, (_, i) => { const f = i / 239;
        return [-hw + W * f, amp * (1 + r.pm(.02)) * Math.sin(ph + TAU * waves * f)]; });
      return { path: P, truth: [[-hw, 0], [hw, 0]] }; }
    default: throw new Error('unknown kind ' + kind);
  }
}

// resample like a pen at 240 Hz: slow at corners and ends, 1-6 units apart, then a still cluster
function sample(path, r, s, size) {
  const d = [0]; for (let i = 1; i < path.length; i++) d.push(d[i - 1] + dist(path[i - 1], path[i]));
  const L = d[d.length - 1];
  const at = x => { let lo = 0, hi = d.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; d[m] <= x ? lo = m : hi = m; }
    return lerp(path[lo], path[hi], d[hi] > d[lo] ? Math.min(1, (x - d[lo]) / (d[hi] - d[lo])) : 0); };
  // slow drift: a few long waves along the stroke, plus very slight tremor
  const wave = () => { const a = r.pm(1) * s * size * 0.018 + r.pm(size * 0.003), f = r.u(0.5, 3), ph = r() * TAU;
    return x => a * Math.sin(ph + TAU * f * x / (L || 1)); };
  const wx = [wave(), wave()], wy = [wave(), wave()];
  const speed = r.u(2.6, 5), out = [];
  let x = 0;
  while (true) {
    const p = at(x);
    out.push([p[0] + wx[0](x) + wx[1](x) + r.pm(0.15), p[1] + wy[0](x) + wy[1](x) + r.pm(0.15)]);
    if (x >= L) break;
    const w = Math.max(3, Math.min(14, L * 0.04));
    const a = at(Math.max(0, x - w)), m = p, b = at(Math.min(L, x + w));
    let turn = Math.abs(Math.atan2(b[1] - m[1], b[0] - m[0]) - Math.atan2(m[1] - a[1], m[0] - a[0]));
    if (turn > Math.PI) turn = TAU - turn;
    const ends = Math.min(1, 0.35 + Math.min(x, L - x) / Math.max(6, size * 0.08));
    const step = Math.max(1.05, Math.min(5.7, speed * ends * (1 - 0.75 * Math.min(1, turn / 1.4)) * r.u(0.9, 1.1)));
    x = Math.min(L, x + step);
  }
  return out;
}
// small flick at an end
function hook(P, r, s, size) {
  if (r() > 0.25 + 0.6 * s || P.length < 4) return [];
  const a = P[0], b = P[Math.min(3, P.length - 1)], len = Math.min(14, size * r.u(0.015, 0.05)) * (0.3 + s);
  const ang = Math.atan2(a[1] - b[1], a[0] - b[0]) + (r() < 0.5 ? 1 : -1) * r.u(0.8, 2.3);
  const n = Math.max(1, Math.ceil(len / 1.8));
  return Array.from({ length: n }, (_, i) => [a[0] + Math.cos(ang) * len * (i + 1) / n, a[1] + Math.sin(ang) * len * (i + 1) / n]).reverse();
}

export function shape(kind, { cx = 400, cy = 400, size = 200, seed = 1, aspect, tilt = 0, sloppy = 0.4 } = {}) {
  const r = rng(Math.imul((seed | 0) + 1, 2654435761) ^ (KINDS.indexOf(kind) * 7919));
  const s = Math.max(0, Math.min(1, sloppy));
  let asp = aspect ?? (['rect','ellipse','rhombus'].includes(kind) ? r.u(1.4, 2.5) : 1);
  if (['square','circle'].includes(kind)) asp = 1;
  const g = geometry(kind, size, size / asp, r, s);
  let P = sample(g.path, r, s, size);
  const head = hook(P, r, s, size), tail = hook(P.slice().reverse(), r, s, size).reverse();
  P = [...head, ...P, ...tail];
  const c = Math.cos(tilt * Math.PI / 180), n = Math.sin(tilt * Math.PI / 180);
  const T = ([x, y]) => [cx + x * c - y * n, cy + x * n + y * c];
  P = P.map(T);
  const end = P[P.length - 1], hold = r.int(20, 80), pts = [];
  const base = r.u(0.4, 0.7);
  P.forEach((p, i) => { const ramp = Math.min(1, 0.4 + i / 15);
    pts.push(+p[0].toFixed(2), +p[1].toFixed(2), +Math.max(0.05, Math.min(1, base * ramp + r.pm(0.04))).toFixed(3)); });
  let ox = 0, oy = 0; // pen held still: slow creep inside 1.5 units
  for (let i = 0; i < hold; i++) {
    ox = Math.max(-0.9, Math.min(0.9, ox + r.pm(0.2))); oy = Math.max(-0.9, Math.min(0.9, oy + r.pm(0.2)));
    pts.push(+(end[0] + ox).toFixed(2), +(end[1] + oy).toFixed(2), +Math.min(1, base + r.pm(0.03)).toFixed(3));
  }
  const out = { kind, pts, truth: g.truth.map(T) };
  if (g.variant) out.variant = g.variant;
  return out;
}

export function all(n = 10, seed = 1) {
  const r = rng(seed), out = [];
  for (const kind of KINDS) for (let i = 0; i < n; i++) {
    const o = { cx: r.u(250, 800), cy: r.u(250, 1200), size: r.u(40, 400), aspect: r.u(1, 3),
      tilt: r.u(0, 360), sloppy: r(), seed: r.int(0, 1e9) };
    out.push({ ...shape(kind, o), opts: o });
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const S = all(200, 7), count = {}; let bad = 0, gaps = 0, steps = 0, max = 0;
  for (const x of S) {
    count[x.kind] = (count[x.kind] || 0) + 1;
    if (!x.pts.every(Number.isFinite) || !x.truth.flat().every(Number.isFinite) || x.pts.length % 3) bad++;
    for (let i = 3; i < x.pts.length - 240; i += 3) { const d = Math.hypot(x.pts[i] - x.pts[i-3], x.pts[i+1] - x.pts[i-2]); steps++; if (d > 6) gaps++; max = Math.max(max, d); }
  }
  console.log(count, 'bad:', bad, 'steps>6:', (100 * gaps / steps).toFixed(3) + '%', 'max step', max.toFixed(1));
}
