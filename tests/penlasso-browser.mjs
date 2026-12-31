/* The lasso: copy, paste, move, resize, recolour, delete, each with undo.
   Run: node tests/browser-run.mjs penlasso */
import { openTab, makeFixture, openNote, penStroke, line, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: 876, height: 1300, dpr: 1 });
const cdp = tab.cdp;
/* Undo acts on the press and Redo on the click: a real tap is both */
const click = async id => { await ev(cdp, `(() => { const b = document.getElementById(${JSON.stringify(id)}), o = { bubbles: true, cancelable: true, pointerId: 7, pointerType: "mouse", button: 0 };
  if (b.id === "gUndo"){ b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); } b.click(); return true; })()`); await sleep(250); };
/* every read also looks for a broken record: a hole in the list, or a point that is not a number */
let broken = [];
const read = id => call(cdp, async function(id){ const a = await MarginCore.getPageInk(id);
  const ss = Array.from((a && a.strokes) || []); const bad = [];
  ss.forEach((s, i) => { if (!s || !s.id || !Array.isArray(s.pts) || !s.pts.length || s.pts.length % 3 || !s.pts.every(Number.isFinite) || !Number.isFinite(s.width)) bad.push(i); });
  return { bad, removed: Object.keys((a && a.removed) || {}), strokes: ss.filter(Boolean).map(s => ({ id: s.id, t: s.t, tool: s.tool, colour: s.colour, width: s.width, pts: s.pts })) }; }, id);
const inkOf = async (id, wait = 1000) => { await sleep(wait); const r = await read(id); if (r.bad.length) broken.push({ id, bad: r.bad }); return r; };
/* the pages get only the strokes this suite knows about */
const seed = (pageId, defs) => call(cdp, async function(pageId, defs){ const C = MarginCore; const a = await C.getPageInk(pageId, { create: true });
  const ss = defs.map(d => { const s = C.newStroke("pen", d.colour, d.width); const n = 40; const pts = [];
    for (let i = 0; i <= n; i++) pts.push(d.x0 + (d.x1 - d.x0) * i / n, d.y, .6); s.pts = pts; return s; });
  await C.saveAsset(a.id, { strokes: ss }); return ss.map(s => s.id); }, pageId, defs);
/* page units to screen: page x=0 is the ink's origin, not the edge of the paper */
const origin = () => call(cdp, function(){ const p = document.getElementById("paper"), z = parseFloat(p.style.getPropertyValue("--z")) || 1;
  const r = document.getElementById("body").closest(".sheet").getBoundingClientRect();
  return { x: r.left - window.MarginDiag.inkInset() * z, y: r.top, z }; });
const scr = async (x, y) => { const o = await origin(); return [o.x + x * o.z, o.y + y * o.z]; };
const drag = async (x0, y0, x1, y1) => { const a = await scr(x0, y0), b = await scr(x1, y1); await penStroke(cdp, line(a[0], a[1], b[0], b[1], 30), { stepMs: 10 }); await sleep(350); };
const hover = async (x, y) => { await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, pointerType: "pen" }); };
const approach = async () => { const [x, y] = await scr(300, 120); await hover(x, y); await sleep(120); await hover(x + 3, y + 2); await sleep(600); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ids = l => l.map(s => s.id);
/* two strokes to catch (x 150..300, y 200..260) and one well outside */
const DEFS = [ { colour: "ink", width: 3, x0: 150, x1: 300, y: 200 }, { colour: "ink", width: 3, x0: 150, x1: 300, y: 260 },
               { colour: "ink", width: 3, x0: 150, x1: 300, y: 450 } ];
let fx;
const open = async n => { await openNote(cdp, fx, n, { immerse: false }); await approach(); await click("tool_lasso"); };
const away = async () => { await call(cdp, function(){ document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); }); await sleep(180); };      /* a second tap on the lasso opens its window: it may lie over the place */
const box = async () => { await click("lassoDone"); await click("tool_lasso"); await away(); await drag(120, 170, 340, 300); await sleep(400);
  T.eq("(setup) the box caught something", await ev(cdp, `!document.getElementById("lassoBar").hidden`)); };
/* do one thing, then undo it and redo it, reading storage each time */
const round = async (name, id, act, good) => {
  const before = (await inkOf(id, 300)).strokes;
  await call(cdp, async function(id){ (window.__was = window.__was || {})[id] = await MarginCore.getPageInk(id); }, id);
  await act();
  const after = (await inkOf(id)).strokes;
  T.eq(name + " did what it says", good(before, after), { before: before.map(s => [s.pts[0], s.pts[1], s.colour]), after: after.map(s => [s.pts[0], s.pts[1], s.colour]) });
  await click("gUndo");
  const u = (await inkOf(id)).strokes;
  T.eq(name + ": Undo gives back exactly the old list", same(u, before), { was: ids(before), now: ids(u), pts: u.map(s => [s.pts[0], s.pts[1]]) });
  await click("gRedo");
  const r = (await inkOf(id)).strokes;
  T.eq(name + ": Redo gives back exactly the result", same(r, after), { was: ids(after), now: ids(r), pts: r.map(s => [s.pts[0], s.pts[1]]) });
};
const byId = (l, id) => l.find(s => s.id === id);
/* The other device still has the page as it was before. The sync joins the two
   copies stroke by stroke, by id, and keeps either copy of a stroke that both
   have: a word moved here used to stay where it was there. So what changed has
   to be a new stroke, and the old one marked as erased. Joined both ways round,
   with the app's own code. */
const travels = async (what, id) => {
  const r = await call(cdp, async function(id){
    const a = await MarginCore.getPageInk(id), old = window.__was[id];
    const strip = l => l.map(s => s.id + ":" + s.colour + ":" + s.width + ":" + s.pts.join(",")).sort().join("|");
    const there = SyncCore.mergeInk(JSON.parse(JSON.stringify(old)), JSON.parse(JSON.stringify(a)));
    const here = SyncCore.mergeInk(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(old)));
    return { there: strip(there.strokes) === strip(a.strokes), here: strip(here.strokes) === strip(a.strokes), n: [a.strokes.length, there.strokes.length, here.strokes.length] }; }, id);
  T.eq(what + " arrives on the other device as it is here", r.there && r.here, r); };
const close = (a, b, tol = 6) => Math.abs(a - b) < tol;
const outsideSame = (b, a) => same(byId(a, b[2].id), b[2]);
const pasted = (b, a) => a.length === b.length + 2 && b.every(s => same(byId(a, s.id), s));

try {
  fx = await makeFixture(cdp, { pages: 8, lines: 44 });
  await openNote(cdp, fx, 0, { immerse: false });
  await ev(cdp, `MarginCore.setMeta("lassoShape", "rect")`);
  for (let n = 1; n <= 7; n++) await seed(fx.pages[n].id, DEFS);
  const P = fx.pages.map(p => p.id);

  T.head("copy and paste on the same page:");
  await open(1); await box();
  await round("paste", P[1], async () => { await click("lassoCopy"); await click("lassoPaste"); }, pasted);

  T.head("copy, turn the page, paste there:");
  await open(1); await box(); await click("lassoCopy");
  const src = (await inkOf(P[1], 300)).strokes;
  await open(2); await box();
  await round("paste on another page", P[2], async () => { await click("lassoPaste"); }, pasted);
  T.eq("the page it was copied from did not change", same((await inkOf(P[1], 100)).strokes, src));

  /* On the tablet that is a finger held on the page, with the pen chosen and no box
     in sight. b210: the word was "still selected", but the pen wrote over it. */
  T.head("copy, turn the page, hold a finger there and paste, with the pen in hand:");
  await open(1); await box(); await click("lassoCopy"); await click("lassoDone");
  await openNote(cdp, fx, 7, { immerse: false }); await approach();
  /* only if it is not in hand yet: a second tap opens the pen's own window, and since b216 that is
     big enough to lie over the spot the finger is going to be held on */
  if (!await ev(cdp, `document.getElementById("tool_pen").getAttribute("aria-pressed") === "true"`)) await click("tool_pen");
  await sleep(2200);                                    /* the pen has gone away */
  const [hx, hy] = await scr(160, 520);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: hx, y: hy, id: 1 }] }); await sleep(1100);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(200);
  /* desktop Chrome turns the lift itself into a click on the item under the finger; then it is done already */
  const said = await call(cdp, function(){ const m = document.getElementById("holdMenu"), b = Array.from(m.querySelectorAll("button")).find(b => b.textContent.trim() === "Paste"); if (b && !m.hidden) b.click(); return !!b; });
  T.eq("a held finger offers Paste", said);
  const put = (await inkOf(P[7])).strokes;
  T.eq("the two strokes are where the finger was", put.length === 5 && close(put[3].pts[0], 160 + 15, 20) && close(put[3].pts[1], 520 + 15, 20), put.map(s => [s.pts[0], s.pts[1]]));
  await approach();
  if (put.length === 5){ const [a0, a1] = put[3].pts; await drag(a0 + 60, a1 + 20, a0 + 120, a1 + 70); }
  const moved = (await inkOf(P[7])).strokes;
  T.eq("the pen moves them, it does not write over them", moved.length === 5 && put.length === 5 && close(moved[3].pts[0], put[3].pts[0] + 60) && close(moved[3].pts[1], put[3].pts[1] + 50), moved.map(s => [s.pts[0], s.pts[1]]));
  await drag(520, 330, 700, 340);
  const wrote = (await inkOf(P[7])).strokes;
  T.eq("and beside them it writes again, from the first stroke", wrote.length === 6 && close(wrote[5].pts[0], 520) && close(wrote[5].pts[1], 330), wrote.map(s => [s.pts[0], s.pts[1]]));

  T.head("move:");
  await open(3); await box();
  await round("move", P[3], async () => { await drag(225, 230, 325, 310); },
    (b, a) => a.length === 3 && [0, 1].every(i => close(a[i].pts[0], b[i].pts[0] + 100) && close(a[i].pts[1], b[i].pts[1] + 80)) && outsideSame(b, a));
  await travels("a moved word", P[3]);

  T.head("resize by the south-east corner:");
  await open(4); await box();
  /* The catch may hold typed words too, so where its corner is has to be read off
     the screen: nothing else there has the blue of its handles. */
  const corner = await call(cdp, function(){ const c = document.getElementById("inkLayer"), r = c.getBoundingClientRect(), D = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let mx = -1, my = -1;
    for (let i = 0, p = 0; i < D.length; i += 4, p++) if (D[i + 3] > 200 && Math.abs(D[i] - 59) < 14 && Math.abs(D[i + 1] - 130) < 14 && Math.abs(D[i + 2] - 246) < 12){ const x = p % c.width, y = (p - x) / c.width; if (x > mx) mx = x; if (y > my) my = y; }
    return [r.left + mx / devicePixelRatio, r.top + my / devicePixelRatio]; });
  await round("resize", P[4], async () => { const z = (await origin()).z, x = corner[0] - 7.5 * z, y = corner[1] - 7.5 * z; await penStroke(cdp, line(x, y, x + 80 * z, y + 45 * z, 30), { stepMs: 10 }); await sleep(350); },
    (b, a) => { const len = s => s.pts[s.pts.length - 3] - s.pts[0], wide = len(a[1]) / len(b[1]), high = (a[1].pts[1] - a[0].pts[1]) / (b[1].pts[1] - b[0].pts[1]);
      return a.length === 3 && wide > 1.12 && Math.abs(wide - high) < .03 && a[1].width > b[1].width && outsideSame(b, a); });
  await travels("a resized word", P[4]);

  T.head("recolour:");
  await open(5); await box();
  await round("recolour", P[5], async () => { await click("lassoStyle");
      await ev(cdp, `document.querySelector('#lassoSwatches button[title="blue"]').click()`); await sleep(250); },
    (b, a) => a.length === 3 && [0, 1].every(i => a[i].colour === "blue" && same(a[i].pts, b[i].pts)) && outsideSame(b, a));
  await travels("a recoloured word", P[5]);

  T.head("delete:");
  await open(6); await box();
  const whole = (await inkOf(P[6], 300)).strokes;
  await click("lassoDelete");
  const left = (await inkOf(P[6])).strokes;
  T.eq("delete takes the two caught strokes and no other", left.length === 1 && same(left[0], whole[2]), ids(left));
  await click("gUndo");
  const back = (await inkOf(P[6])).strokes;
  T.eq("Undo brings back exactly the old list", same(back, whole), { was: ids(whole), now: ids(back) });

  T.head("storage:");
  T.eq("no stroke was ever stored undefined or with a point that is not a number", broken.length === 0, broken);
} catch (e) { T.eq("the suite ran to the end", false, e.stack || String(e)); }
await tab.close();
T.done();
