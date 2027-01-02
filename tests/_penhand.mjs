// Realistic pen samples for testing a handwriting app.
// Units in GLYPHS: x-height = 1, baseline y=0, y positive downwards (ascender -2, descender +0.8).
import { pathToFileURL } from 'node:url';

// Compact notation: strokes split by '|', points "x,y" split by spaces; a trailing '!' marks a sharp corner.
const S = {
a: '.75,-.82 .45,-1 .12,-.8 0,-.45 .12,-.08 .42,0 .66,-.2 .76,-.6 .8,-1! .75,-.45 .77,-.08 .92,0',
b: '0,-2 .02,-1 .02,0! .04,-.55 .3,-.95 .62,-.95 .8,-.55 .68,-.12 .38,0 .03,-.15',
c: '.75,-.82 .48,-1 .15,-.82 0,-.45 .15,-.1 .48,0 .78,-.16',
d: '.72,-.75 .42,-1 .1,-.75 0,-.4 .14,-.05 .44,0 .72,-.35 .77,-1 .78,-2! .76,-1 .77,-.08 .9,0',
e: '.04,-.48 .45,-.52 .78,-.62 .68,-.92 .42,-1 .12,-.8 0,-.45 .14,-.08 .48,0 .78,-.18',
f: '.7,-1.85 .5,-2 .3,-1.82 .24,-1.2 .25,0 | 0,-1 .6,-1.02',
g: '.72,-.78 .42,-1 .1,-.78 0,-.45 .14,-.08 .44,-.05 .7,-.4 .76,-1! .76,0 .68,.6 .4,.8 .1,.62',
h: '0,-2 .02,-1 .02,0! .06,-.6 .32,-.96 .6,-.96 .72,-.65 .73,0',
i: '.08,-1 .08,-.5 .1,-.06 .22,0 | .08,-1.45 .11,-1.43',
j: '.4,-1 .42,-.2 .38,.55 .2,.8 -.05,.66 | .4,-1.45 .43,-1.43',
k: '0,-2 .01,-1 .02,0 | .66,-1! .05,-.45! .7,0',
l: '0,-2 .02,-1 .04,-.1 .16,0',
m: '0,-1 .02,0! .05,-.65 .25,-.96 .46,-.9 .54,-.6 .55,0! .58,-.65 .78,-.96 .99,-.9 1.07,-.6 1.08,0',
n: '0,-1 .02,0! .06,-.62 .32,-.96 .6,-.94 .72,-.65 .73,0',
o: '.45,-1 .14,-.84 0,-.48 .13,-.1 .43,0 .72,-.15 .84,-.5 .72,-.88 .45,-1',
p: '0,-1 .02,0 .02,.8! .02,-.6 .3,-.96 .62,-.95 .8,-.55 .68,-.12 .38,0 .04,-.14',
q: '.72,-.78 .42,-1 .1,-.78 0,-.45 .14,-.08 .44,-.05 .72,-.4 .76,-1! .76,0 .77,.8! .98,.55',
r: '0,-1 .02,0! .05,-.6 .28,-.93 .58,-.92',
s: '.66,-.86 .42,-1 .14,-.9 .08,-.7 .24,-.56 .5,-.46 .66,-.3 .6,-.08 .34,0 .02,-.12',
t: '.25,-1.6 .25,-.8 .28,-.15 .42,0 .62,-.1 | 0,-1.05 .6,-1.07',
u: '0,-1 .01,-.4 .12,-.06 .36,0 .62,-.22 .72,-1! .71,-.45 .74,0',
v: '0,-1 .36,0! .74,-1',
w: '0,-1 .27,0! .54,-.75! .81,0! 1.1,-1',
x: '0,-1 .72,0 | .72,-1 0,0',
y: '0,-1 .06,-.4 .26,-.08 .52,-.16 .74,-1! .72,0 .58,.62 .3,.8 .04,.66',
z: '0,-1 .7,-1! 0,0! .74,0',
0: '.45,-1.7 .14,-1.45 0,-.85 .12,-.25 .45,0 .78,-.25 .9,-.85 .76,-1.45 .45,-1.7',
1: '.02,-1.3! .4,-1.7! .4,0',
2: '.05,-1.35 .25,-1.66 .58,-1.68 .78,-1.4 .68,-1.02 .02,0! .84,0',
3: '.06,-1.55 .4,-1.72 .72,-1.52 .66,-1.14 .28,-.9! .68,-.76 .82,-.4 .58,-.04 .04,-.12',
4: '.6,-1.7 0,-.55! .9,-.55 | .65,-1.15 .66,0',
5: '.74,-1.7 .14,-1.7! .08,-.96! .42,-1.1 .74,-.9 .82,-.45 .58,-.05 .04,-.1',
6: '.66,-1.68 .3,-1.35 .06,-.8 .06,-.3 .34,0 .66,-.08 .8,-.45 .62,-.82 .32,-.84 .08,-.55',
7: '0,-1.7 .82,-1.7! .28,0',
8: '.68,-1.5 .42,-1.7 .15,-1.5 .2,-1.15 .45,-.9 .74,-.62 .76,-.22 .45,0 .12,-.2 .14,-.6 .45,-.9 .7,-1.15 .68,-1.5',
9: '.74,-1.4 .5,-1.7 .16,-1.55 .04,-1.15 .22,-.85 .52,-.9 .74,-1.4 .76,-1.65! .72,-.8 .66,0',
A: '0,0 .55,-1.9! 1.1,0 | .24,-.7 .86,-.7',
B: '0,-1.9 0,0 | 0,-1.9! .55,-1.86 .76,-1.52 .55,-1.08 0,-1! .65,-.92 .86,-.5 .62,-.06 0,0',
C: '1.1,-1.6 .75,-1.9 .3,-1.7 0,-1 .2,-.3 .65,0 1.12,-.3',
D: '0,-1.9 .02,0 | 0,-1.9! .6,-1.8 1.02,-1.3 1.05,-.7 .68,-.15 .02,0',
E: '.85,-1.9 0,-1.9! 0,0! .9,0 | 0,-.98 .66,-.98',
F: '.85,-1.9 0,-1.9! 0,0 | 0,-.98 .66,-.98',
G: '1.1,-1.6 .75,-1.9 .3,-1.7 0,-1 .2,-.3 .65,0 1.05,-.25 1.12,-.85! .65,-.86',
H: '0,-1.9 0,0 | .95,-1.9 .95,0 | 0,-.98 .95,-.98',
I: '.3,-1.9 .3,0 | 0,-1.9 .6,-1.9 | 0,0 .6,0',
J: '.75,-1.9 .76,-.6 .6,-.1 .32,0 .04,-.3',
K: '0,-1.9 0,0 | .95,-1.9! .03,-.82! 1,0',
L: '0,-1.9 0,0! .85,0',
M: '0,0 .08,-1.9! .6,-.65! 1.12,-1.9! 1.22,0',
N: '0,0 .02,-1.9! .95,0! .97,-1.9',
O: '.6,-1.9 .18,-1.62 0,-.95 .18,-.25 .6,0 1,-.25 1.18,-.95 1,-1.62 .6,-1.9',
P: '0,-1.9 .02,0 | 0,-1.9! .6,-1.84 .86,-1.42 .62,-1.02 .02,-.94',
Q: '.6,-1.9 .18,-1.62 0,-.95 .18,-.25 .6,0 1,-.25 1.18,-.95 1,-1.62 .6,-1.9 | .72,-.45 1.2,.12',
R: '0,-1.9 .02,0 | 0,-1.9! .6,-1.84 .86,-1.42 .62,-1.02 .02,-.94! .92,0',
S: '.92,-1.65 .6,-1.9 .22,-1.76 .1,-1.4 .34,-1.1 .72,-.9 .94,-.58 .82,-.14 .45,0 .02,-.22',
T: '0,-1.9 1,-1.9 | .5,-1.9 .5,0',
U: '0,-1.9 .02,-.7 .2,-.14 .52,0 .84,-.14 1,-.7 1.02,-1.9',
V: '0,-1.9 .52,0! 1.06,-1.9',
W: '0,-1.9 .34,0! .72,-1.35! 1.1,0! 1.46,-1.9',
X: '0,-1.9 1,0 | 1,-1.9 0,0',
Y: '0,-1.9 .5,-1! 1,-1.9 | .5,-1 .5,0',
Z: '0,-1.9 1,-1.9! 0,0! 1.04,0',
'-': '0,-.55 .6,-.56',
'=': '0,-.75 .7,-.76 | 0,-.35 .7,-.36',
'+': '0,-.6 .76,-.6 | .38,-.98 .38,-.2',
'.': '.05,-.05 .09,-.02',
',': '.14,-.08 .13,.1 0,.3',
'(': '.34,-2 .1,-1.45 0,-.85 .08,-.2 .32,.3',
')': '0,-2 .24,-1.45 .34,-.85 .26,-.2 .02,.3',
'?': '.04,-1.48 .3,-1.84 .66,-1.72 .7,-1.32 .36,-.9 .33,-.45 | .33,-.07 .35,-.02',
'/': '.7,-1.9 0,.15',
':': '.06,-.8 .1,-.77 | .06,-.1 .1,-.07',
};

export const GLYPHS = Object.fromEntries(Object.entries(S).map(([ch, def]) => [ch,
  def.split('|').map(s => s.trim().split(/\s+/).map(tok => {
    const sharp = tok.endsWith('!');
    const [x, y] = tok.replace('!', '').split(',').map(Number);
    return { x, y, sharp };
  }))]));

export const WORDS = [
  'hello', 'the', 'quick', 'brown', 'fox', 'jumps', 'over', 'lazy', 'dog', 'meeting',
  'notes', 'voltage', 'current', 'sensor', 'circuit', 'signal', 'noise', 'filter', 'result', 'paper',
  'minimum', 'letter', 'window', 'school', 'kitchen', 'saturday', 'question', 'answer', 'buzz', 'physics',
  'V = I R', 'f(x) = 2x + 1', 'E = mc2', 'R1 = 4.7 kOhm', 'gain = -10 V/V',
  'SNR: 62.5 dB', 'a+b = (c-d)', '1/(2 pi R C)', 'Fig. 3, page 89', 'DC, AC: 50 Hz',
];

const rng = seed => { let a = seed >>> 0 || 1; return () => {
  a = (a + 0x6D2B79F5) >>> 0; let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// Centripetal Catmull-Rom for one segment, sampled finely. Sharp points break the tangent.
function segment(p0, p1, p2, p3, n, out) {
  const d = (a, b) => Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y)) || 1e-4;
  const t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
  const L = (a, b, ta, tb, t) => ({ x: a.x + (b.x - a.x) * (t - ta) / (tb - ta), y: a.y + (b.y - a.y) * (t - ta) / (tb - ta) });
  for (let i = 1; i <= n; i++) {
    const t = t1 + (t2 - t1) * i / n;
    const A1 = L(p0, p1, 0, t1, t), A2 = L(p1, p2, t1, t2, t), A3 = L(p2, p3, t2, t3, t);
    const B1 = L(A1, A2, 0, t2, t), B2 = L(A2, A3, t1, t3, t);
    out.push(L(B1, B2, t1, t2, t));
  }
}

// Control points (page units) -> dense polyline.
function curve(pts, step) {
  const out = [{ x: pts[0].x, y: pts[0].y }];
  const mirror = (a, b) => ({ x: 2 * a.x - b.x, y: 2 * a.y - b.y });
  const closed = pts.length > 3 && Math.hypot(pts[0].x - pts.at(-1).x, pts[0].y - pts.at(-1).y) < 1e-6;
  for (let i = 0; i + 1 < pts.length; i++) {
    const p1 = pts[i], p2 = pts[i + 1];
    const p0 = p1.sharp ? mirror(p1, p2) : i > 0 ? pts[i - 1] : closed ? pts.at(-2) : mirror(p1, p2);
    const p3 = p2.sharp ? mirror(p2, p1) : i + 2 < pts.length ? pts[i + 2] : closed ? pts[1] : mirror(p2, p1);
    segment(p0, p1, p2, p3, Math.max(2, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) * 1.3 / step)), out);
  }
  return out;
}

// Places letters on the page; returns strokes of control points. Wobble perturbs the control points.
function layout(text, { x = 0, y = 0, xh = 14, seed = 1, wobble = 0.03, joined = false } = {}, noisy) {
  const r = rng(seed), jit = () => noisy ? (r() - 0.5) * 2 * wobble : 0;
  const slant = noisy && wobble ? 0.04 + 0.08 * rng(seed + 7)() : 0;
  const strokes = [];
  let cx = x, word = null, later = [];
  const flush = () => { strokes.push(...later); later = []; word = null; };
  for (const ch of text) {
    if (ch === ' ') { flush(); cx += 0.75 * xh; continue; }
    const g = GLYPHS[ch];
    if (!g) throw new Error(`no glyph for "${ch}"`);
    const all = g.flat(), min = Math.min(...all.map(p => p.x)), max = Math.max(...all.map(p => p.x));
    const scale = 1 + jit(), dy = jit();
    const placed = g.map(s => s.map(p => {
      const gx = (p.x - min) * scale + jit(), gy = p.y * scale + dy + jit();
      return { x: cx + (gx - gy * slant) * xh, y: y + gy * xh, sharp: p.sharp };
    }));
    if (joined && /[a-z]/.test(ch)) {
      // main stroke joins the running word; dots and crossbars are written after it
      if (word) { word.at(-1).sharp = false; word.push(...placed[0]); }
      else { word = placed[0]; strokes.push(word); }
      later.push(...placed.slice(1));
    } else { flush(); strokes.push(...placed); }
    cx += ((max - min) * scale + 0.28) * xh;
  }
  flush();
  return strokes;
}

export function write(text, opts = {}) {
  const { xh = 14, hz = 240, speed = 1, seed = 1 } = opts;
  const r = rng(seed * 31 + 5), dt = 1000 / hz;
  let clock = 0, prevEnd = null;
  return layout(text, opts, true).map(ctrl => {
    const line = curve(ctrl, xh * 0.02);
    const s = [0];
    for (let i = 1; i < line.length; i++) s.push(s[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y));
    const len = s.at(-1);
    let j = 0;
    const at = d => { // point at arc length d (j only used as a search hint)
      while (j > 0 && s[j] > d) j--;
      while (j < s.length - 2 && s[j + 1] < d) j++;
      const f = Math.min(1, Math.max(0, (d - s[j]) / (s[j + 1] - s[j] || 1)));
      return { x: line[j].x + (line[j + 1].x - line[j].x) * f, y: line[j].y + (line[j + 1].y - line[j].y) * f };
    };
    if (prevEnd) clock += (60 + Math.hypot(ctrl[0].x - prevEnd.x, ctrl[0].y - prevEnd.y) * 3 + r() * 60) / speed;
    prevEnd = ctrl.at(-1);

    // letter size scales speed: ~105 u/s at xh=14, within 60-150
    const base = 105 * Math.sqrt(xh / 14) * speed;
    const phase = r() * 6.3, pBase = 0.36 + 0.08 * r(), h = xh * 0.12;
    const out = [];
    let d = 0, t = clock;
    for (;;) {
      const p = at(d), a = at(Math.max(0, d - h)), b = at(Math.min(len, d + h));
      let turn = Math.abs(Math.atan2(b.y - p.y, b.x - p.x) - Math.atan2(p.y - a.y, p.x - a.x));
      if (turn > Math.PI) turn = 2 * Math.PI - turn;
      if (d < h || d > len - h) turn = 0;
      const ends = 0.4 + 0.6 * Math.min(1, Math.min(d, len - d) / (xh * 0.35));
      const down = (b.y - a.y) / (Math.hypot(b.x - a.x, b.y - a.y) || 1);
      const env = Math.min(1, 0.35 + (t - clock) / 40) * Math.min(1, 0.3 + (len - d) / (xh * 0.25));
      const pr = (pBase + 0.08 * Math.max(0, down) + 0.05 * Math.sin(phase + t / 90) + 0.008 * (r() - 0.5)) * env;
      out.push({ x: p.x, y: p.y, p: Math.min(1, Math.max(0.02, pr)), t: +t.toFixed(3) });
      if (d >= len) break;
      const v = base * ends * (1 - 0.6 * Math.min(1, turn / 1.6)) * (1 + 0.12 * Math.sin(phase + t / 130));
      d = Math.min(len, d + v * dt / 1000);
      t += dt;
    }
    clock = t;
    return out;
  });
}

/** Same curves as write() for the same options (wobble and slant included, so distance measures the app, not the hand), sampled every 0.05 units. */
export function truth(text, opts = {}) {
  return layout(text, opts, true).map(ctrl => {
    const line = curve(ctrl, (opts.xh ?? 14) * 0.02);
    const out = [[line[0].x, line[0].y]];
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.05));
      for (let k = 1; k <= n; k++) out.push([a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n]);
    }
    return out;
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let bad = 0;
  const check = (w, o) => {
    const st = write(w, o), pts = st.flat(), tr = truth(w, o).flat();
    let dist = 0, n = 0;
    for (const s of st) for (let i = 1; i < s.length; i++) { dist += Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y); n++; }
    const ys = pts.map(p => p.y);
    if (pts.some(p => ![p.x, p.y, p.p, p.t].every(Number.isFinite)) || tr.some(p => !p.every(Number.isFinite))) bad++;
    console.log(`${JSON.stringify(w)}${o.joined ? ' joined' : ''}: strokes ${st.length}, points ${pts.length}, spacing ${(dist / n).toFixed(3)}, height ${(Math.max(...ys) - Math.min(...ys)).toFixed(1)}, ms ${Math.round(pts.at(-1).t)}`);
  };
  for (const w of ['hello', 'minimum', 'V = I R', 'f(x) = 2x + 1']) check(w, { x: 40, y: 100 });
  check('minimum', { x: 40, y: 100, joined: true });
  for (const w of [...WORDS, Object.keys(GLYPHS).join('')]) {
    const st = write(w, {});
    if (st.flat().some(p => ![p.x, p.y, p.p, p.t].every(Number.isFinite))) bad++;
  }
  console.log(`glyphs ${Object.keys(GLYPHS).length}, words ${WORDS.length}, bad ${bad}`);
  if (bad) process.exit(1);
}
