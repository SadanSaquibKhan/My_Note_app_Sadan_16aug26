/* Hold the pen still at the end of a shape and it is tidied.

   One stroke, pen kept down and still for about half a second: the drawn line
   becomes a clean shape while the pen is STILL down; moving then resizes it;
   lifting ends it. Undo gives the drawn stroke back, a second Undo removes it.
   Without the hold nothing is changed, small writing is never changed, and a
   hold at the START of a touch is still the eraser.
   Run: node tests/browser-run.mjs pentidy */
import { openTab, makeFixture, openNote, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: 876, height: 1300, dpr: 1 });
const cdp = tab.cdp;
const HOLD = 800, SAVE = 1300;

/* ---- point lists, in page units from the sheet's top left corner ---- */
const wob = (i, a) => [Math.sin(i * 1.7) * a, Math.cos(i * 2.3) * a];
function path(corners, { step = 9, a = 3 } = {}){
  const out = [corners[0].slice()]; let n = 0;
  for (let c = 1; c < corners.length; c++){
    const [x0, y0] = corners[c - 1], [x1, y1] = corners[c];
    const k = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let i = 1; i <= k; i++){
      const w = wob(++n, i === k ? 0 : a);
      out.push([x0 + (x1 - x0) * i / k + w[0], y0 + (y1 - y0) * i / k + w[1]]);
    }
  }
  return out;
}
const oval = (cx, cy, rx, ry, { n = 64, a = 2.5 } = {}) => Array.from({ length: n + 1 }, (_, i) => {
  const t = -Math.PI / 2 + 2 * Math.PI * i / n, w = wob(i, a);
  return [cx + rx * Math.cos(t) + w[0], cy + ry * Math.sin(t) + w[1]]; });
const poly = (cx, cy, list, how) => path(list.concat([list[0]]).map(([x, y]) => [cx + x, cy + y]), how);
const turned = (r, deg) => [0, 1, 2, 3].map(i => { const t = (deg + 45 + 90 * i) * Math.PI / 180; return [r * Math.cos(t), r * Math.sin(t)]; });
const CX = 330, CY = 330;
const starPts = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 46 : 120, t = -Math.PI / 2 + i * Math.PI / 5; return [r * Math.cos(t), r * Math.sin(t)]; });
const KINDS = [
  ["line",     ["line"],            path([[180, 300], [470, 372]])],
  ["circle",   ["circle"],          oval(CX, CY, 105, 105)],
  /* "when I make a curve and then hold there for some time the pen, then it also auto improves" (27 Dec 2026) */
  ["an S-shaped curve", ["curve"],  Array.from({ length: 70 }, (_, i) => { const t = i / 69, w = wob(i, 2.5); return [170 + 320 * t + w[0], 330 + 95 * Math.sin(t * Math.PI * 2) + w[1]]; })],
  ["a bow",    ["curve"],           Array.from({ length: 50 }, (_, i) => { const a = Math.PI * (1.12 + .76 * i / 49), w = wob(i, 2.5); return [330 + 160 * Math.cos(a) + w[0], 420 + 160 * Math.sin(a) + w[1]]; })],
  ["ellipse",  ["ellipse"],         oval(CX, CY, 150, 75)],
  ["square",   ["square"],          poly(CX, CY, [[-95, -95], [95, -95], [95, 95], [-95, 95]])],
  ["square turned 30 degrees", ["square"], poly(CX, CY, turned(130, 30))],
  ["rectangle", ["rect"],           poly(CX, CY, [[-140, -70], [140, -70], [140, 70], [-140, 70]])],
  ["triangle", ["triangle"],        poly(CX, CY, [[0, -110], [125, 100], [-125, 100]])],
  ["star",     ["star"],            poly(CX, CY, starPts)],
  ["arrow",    ["arrow"],           path([[180, 330], [460, 330], [405, 292], [460, 330], [405, 368]])]
];

/* ---- page units to the screen, and the pen ---- */
const sheetBox = () => call(cdp, function(){
  const p = document.getElementById("paper"), z = parseFloat(p.style.getPropertyValue("--z")) || 1;
  const r = document.getElementById("body").closest(".sheet").getBoundingClientRect();
  return { l: r.left, t: r.top, z }; });
const toScreen = async pts => { const s = await sheetBox(); return pts.map(([x, y]) => [s.l + x * s.z, s.t + y * s.z]); };
const approach = async () => { const pr = await call(cdp, function(){ const r = document.getElementById("paper").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: pr.x, y: pr.y, pointerType: "pen" }); await sleep(120);
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: pr.x + 3, y: pr.y + 2, pointerType: "pen" }); await sleep(600); };
const hover = ([x, y]) => cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, pointerType: "pen" });
const down = async ([x, y]) => { await hover([x, y]);
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1, pointerType: "pen", force: 0.6 }); };
const move = async (pts, stepMs = 6) => { for (const [x, y] of pts){
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "left", buttons: 1, pointerType: "pen", force: 0.6 }); await sleep(stepMs); } };
const up = ([x, y]) => cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", buttons: 0, clickCount: 1, pointerType: "pen" });
const stroke = async (pts, hold = 0) => { await down(pts[0]); await move(pts.slice(1)); if (hold) await sleep(hold); await up(pts[pts.length - 1]); };

/* ---- what is painted, and what is stored ---- */
const snap = () => call(cdp, function(){
  /* the stroke being written has a layer of its own, above the page's ink */
  const all = new Set();
  ["inkLayer", "noteLive"].forEach(id => { const c = document.getElementById(id); if (!c) return;
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    for (let i = 3, p = 0; i < d.length; i += 4, p++) if (d[i] > 100) all.add(p); });
  const on = Array.from(all);
  window.__prev = window.__now || []; window.__now = on;
  const was = new Set(window.__prev), is = new Set(on);
  let changed = 0; for (const p of on) if (!was.has(p)) changed++; for (const p of window.__prev) if (!is.has(p)) changed++;
  return { inked: on.length, changed }; });
const inkOf = id => call(cdp, async function(id){ const a = await MarginCore.getPageInk(id);
  return ((a && a.strokes) || []).map(s => {
    const xs = s.pts.filter((_, i) => i % 3 === 0), ys = s.pts.filter((_, i) => i % 3 === 1);
    return { id: s.id, shaped: s.shaped || null, pts: s.pts.map(v => Math.round(v * 10) / 10).join(","),
      w: Math.max.apply(null, xs) - Math.min.apply(null, xs), h: Math.max.apply(null, ys) - Math.min.apply(null, ys) }; }); }, id);
/* Undo acts on the press and Redo on the click: a real tap is both */
const tapBtn = id => ev(cdp, `(() => { const b = document.getElementById(${JSON.stringify(id)}), o = { bubbles: true, cancelable: true, pointerId: 7, pointerType: "mouse", button: 0 };
  b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); b.click(); return true; })()`);
const press = async id => { await tapBtn(id); await sleep(SAVE); };
const erasing = () => ev(cdp, `document.body.classList.contains("erasing")`);

/* every case gets a blank page, so only its own ink is on the canvas */
let fx;
const blank = async (idx, keep = []) => {
  await call(cdp, async function(id, keep){ const a = await MarginCore.getPageInk(id, { create: true });
    const strokes = keep.map(pts => { const s = MarginCore.newStroke("pen", "ink", 3); s.pts = pts; return s; });
    await MarginCore.saveAsset(a.id, { strokes, erasures: [] }); }, fx.pages[idx].id, keep);
  await openNote(cdp, fx, idx);
  await approach();
  return fx.pages[idx].id;
};

try {
  fx = await makeFixture(cdp, { pages: 4, lines: 44 });

  if (!process.env.SMALL) for (const [name, want, shape] of KINDS){          /* SMALL=1: only what is small, two minutes instead of ten */
    T.head(name + ", held at the end:");
    const id = await blank(0);
    const pts = await toScreen(shape), end = pts[pts.length - 1];
    await down(pts[0]); await move(pts.slice(1));
    await sleep(60); const drawn = await snap();
    await sleep(HOLD); const held = await snap();
    T.eq("the line changes on the screen while the pen is still down", drawn.inked > 50 && held.changed > drawn.inked * 0.15, [drawn.inked, held.inked, held.changed]);
    await up(end); await sleep(SAVE);
    const s = await inkOf(id);
    T.eq("one stroke is stored, shaped " + want.join("/"), s.length === 1 && want.includes(s[0].shaped), s.map(x => x.shaped));
    await press("gUndo"); const u1 = await inkOf(id);
    T.eq("one Undo gives the drawn stroke back", u1.length === 1 && !u1[0].shaped && s[0] && u1[0].pts !== s[0].pts, u1.map(x => x.shaped));
    await press("gUndo"); const u2 = await inkOf(id);
    T.eq("a second Undo removes it", u2.length === 0, u2.length);
    await press("gRedo"); await press("gRedo"); const r = await inkOf(id);
    T.eq("Redo twice brings the shape back", r.length === 1 && s[0] && r[0].shaped === s[0].shaped && r[0].pts === s[0].pts, r.map(x => x.shaped));

    T.head(name + ", not held:");
    const id2 = await blank(0);
    await stroke(await toScreen(shape)); await sleep(SAVE);
    const n = await inkOf(id2);
    T.eq("stays as drawn", n.length === 1 && !n[0].shaped, n.map(x => x.shaped));
  }

  T.head("hold, then drag outward:");
  if (!process.env.SMALL) for (const [name, shape, from, to] of [
      ["circle", oval(CX, CY, 90, 90), [CX, CY - 90], [CX, CY - 170]],
      ["line", path([[180, 300], [380, 300]]), [380, 300], [520, 300]]]){
    const id = await blank(1);
    await stroke(await toScreen(shape), HOLD); await sleep(SAVE);
    const a = (await inkOf(id))[0];
    await blank(1);
    const pts = await toScreen(shape), pull = await toScreen(path([from, to], { a: 0 }));
    await down(pts[0]); await move(pts.slice(1)); await sleep(HOLD);
    await snap(); await move(pull, 12); await sleep(80); const moved = await snap();
    T.eq(name + ": resizes on screen with the pen still down", moved.changed > 50, moved);
    await up(pull[pull.length - 1]); await sleep(SAVE);
    const b = await inkOf(id);
    T.eq(name + ": stored bigger, still a " + name, a && b.length === 1 && b[0].shaped === name && Math.max(b[0].w, b[0].h) > Math.max(a.w, a.h) * 1.25, [a && [a.w, a.h], b.map(x => [x.shaped, x.w, x.h])]);
  }

  /* "small circles and small straight lines are not auto corrected, large ones are" (his second change, 28 Dec 2026): his own
     drawings were circles of about 17 x 23, 20 x 30 and 27 x 43 units and lines of 19, 28 and 45 */
  T.head("small shapes of every kind, held at the end:");
  const tiny = [["circle 17 x 23", ["circle", "ellipse"], oval(300, 300, 8.5, 11.5, { n: 24, a: 0.6 })], ["circle 20 x 30", ["circle", "ellipse"], oval(300, 300, 10, 15, { n: 26, a: 0.7 })],
    ["circle 27 x 43", ["circle", "ellipse"], oval(300, 300, 13.5, 21.5, { n: 30, a: 0.9 })], ["round circle of 22", ["circle"], oval(300, 300, 11, 11, { n: 24, a: 0.5 })],
    /* "small small triangles, rectangles, square etc. … also auto corrected, not just the bigger triangles" (his fifth change, 29 Dec 2026) */
    ["triangle of 20", ["triangle"], poly(300, 300, [[0, -10], [11, 9], [-11, 9]], { step: 2.4, a: 0.5 })], ["triangle of 34", ["triangle"], poly(300, 300, [[-3, -17], [17, 16], [-17, 15]], { step: 3, a: 0.7 })],
    ["square of 20", ["square"], poly(300, 300, [[-10, -10], [10, -10], [10, 10], [-10, 10]], { step: 2.4, a: 0.5 })], ["square of 34", ["square"], poly(300, 300, [[-17, -17], [17, -17], [17, 17], [-17, 17]], { step: 3, a: 0.7 })],
    ["rectangle of 36 x 18", ["rect"], poly(300, 300, [[-18, -9], [18, -9], [18, 9], [-18, 9]], { step: 2.6, a: 0.5 })], ["rhombus of 34", ["rhombus", "square"], poly(300, 300, [[0, -17], [12, 0], [0, 17], [-12, 0]], { step: 2.6, a: 0.4 })],
    ["star of 32", ["star"], poly(300, 300, starPts.map(q => [q[0] * .135, q[1] * .135]), { step: 1.8, a: 0.25 })],
    ["line of 19", ["line"], path([[290, 300], [309, 301]], { step: 3, a: 0.5 })], ["line of 28, leaning", ["line"], path([[290, 310], [310, 290]], { step: 3, a: 0.6 })], ["line of 45", ["line"], path([[280, 300], [325, 303]], { step: 4, a: 0.8 })]];
  for (const [name, want, shape] of tiny){
    const id = await blank(2), pts = await toScreen(shape);
    await stroke(pts, 1000); await sleep(SAVE);
    const s = await inkOf(id);
    T.eq(name + " comes clean", s.length === 1 && want.includes(s[0].shaped), s.map(x => [x.shaped, Math.round(x.w), Math.round(x.h)]));
    const w0 = Math.max(...shape.map(p => p[0])) - Math.min(...shape.map(p => p[0])), h0 = Math.max(...shape.map(p => p[1])) - Math.min(...shape.map(p => p[1]));
    T.eq("  at the size he drew it", s.length === 1 && Math.abs(s[0].w - w0) < 4 && Math.abs(s[0].h - h0) < 4, [s.map(x => [x.w, x.h]), w0, h0]);
  }

  T.head("small writing with a pause at the end stays as drawn:");
  const small = (h) => ({
    o: oval(300, 300, h * 0.4, h / 2, { n: 20, a: 0.4 }),
    O: oval(300, 300, h * 0.55, h / 2, { n: 24, a: 0.4 }),
    "0": oval(300, 300, h * 0.33, h / 2, { n: 20, a: 0.4 }),
    l: path([[300, 300 - h / 2], [301, 300 + h / 2]], { step: 3, a: 0.4 }),
    "1": path([[296, 300 - h / 3], [302, 300 - h / 2], [302, 300 + h / 2]], { step: 3, a: 0.4 }),
    "-": path([[292, 300], [292 + h, 300]], { step: 3, a: 0.4 }),
    "=": path([[292, 296], [292 + h, 296]], { step: 3, a: 0.4 }),
    D: path([[292, 300 - h / 2], [292, 300 + h / 2], [292 + h * 0.5, 300 + h * 0.3], [292 + h * 0.6, 300], [292 + h * 0.5, 300 - h * 0.3], [292, 300 - h / 2]], { step: 3, a: 0.4 })
  });
  const PAUSE = 560;                                   /* a pause for thought; holding on purpose is longer, above */
  for (const h of [14, 28]) for (const [ch, shape] of Object.entries(small(h))){
    const id = await blank(2);
    await stroke(await toScreen(shape), PAUSE); await sleep(SAVE);
    const s = await inkOf(id);
    T.eq(`${ch}, ${h} units tall`, s.length === 1 && !s[0].shaped, s.map(x => x.shaped));
  }

  T.head("a letter that is neither a line nor an o stays itself, however long he rests:");
  const more = { ...small(22), v: path([[290, 290], [300, 311], [310, 290]], { step: 3, a: .4 }), "7": path([[290, 290], [308, 290], [297, 312]], { step: 3, a: .4 }), L: path([[292, 288], [292, 310], [306, 310]], { step: 3, a: .4 }), "4": path([[302, 288], [290, 304], [312, 304]], { step: 3, a: .4 }), z: path([[292, 292], [306, 292], [292, 308], [306, 308]], { step: 2.5, a: .4 }) };
  for (const ch of ["1", "D", "v", "7", "L", "4", "z"]){ const id = await blank(2); await stroke(await toScreen(more[ch]), 1300); await sleep(SAVE); const s = await inkOf(id);
    T.eq(ch, s.length === 1 && !s[0].shaped, s.map(x => x.shaped)); }

  T.head("a line of 30 letter-like strokes, each with a pause:");
  const id3 = await blank(2);
  const forms = Object.values(small(20));
  for (let i = 0; i < 30; i++){
    const shape = forms[i % forms.length].map(([x, y]) => [x - 210 + i * 18, y]);
    await stroke(await toScreen(shape), 600); await sleep(40);
  }
  await sleep(SAVE);
  const many = await inkOf(id3);
  T.eq("all 30 are stored, none reshaped", many.length === 30 && many.every(s => !s.shaped), [many.length, many.filter(s => s.shaped).map(s => s.shaped)]);

  T.head("holding still at the START of a touch is still the eraser:");
  const id4 = await blank(3, [[150, 600, .6, 300, 600, .6, 450, 600, .6]]);
  const before = await inkOf(id4);
  const [at] = await toScreen([[300, 300]]);
  await down(at); await sleep(800);
  T.eq("the eraser turns on", await erasing());
  await up(at); await sleep(SAVE);
  const after = await inkOf(id4);
  T.eq("and nothing else is removed or added", after.length === 1 && before.length === 1 && after[0].pts === before[0].pts, [before.length, after.length]);

  T.head("two holds in one stroke:");
  const id5 = await blank(1);
  const c = await toScreen(oval(CX, CY, 90, 90)), out = await toScreen(path([[CX, CY - 90], [CX, CY - 160]], { a: 0 }));
  await down(c[0]); await move(c.slice(1)); await sleep(HOLD);
  await move(out, 12); await sleep(HOLD);
  await up(out[out.length - 1]); await sleep(SAVE);
  const two = await inkOf(id5);
  T.eq("still one stroke, a circle", two.length === 1 && two[0].shaped === "circle", two.map(x => x.shaped));
  await press("gUndo"); const t1 = await inkOf(id5);
  await press("gUndo"); const t2 = await inkOf(id5);
  T.eq("one Undo to the drawn stroke, a second to nothing", t1.length === 1 && !t1[0].shaped && t2.length === 0, [t1.map(x => x.shaped), t2.length]);
} catch (e) {
  T.eq("the suite ran to the end", false, String(e && e.stack || e));
}
await tab.close();
T.done();
process.exit(process.exitCode || 0);
