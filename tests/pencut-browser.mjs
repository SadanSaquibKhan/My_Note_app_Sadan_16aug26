/* The area eraser cuts a stroke instead of lifting all of it.
   Run: node tests/browser-run.mjs pencut */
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
const mode = async v => { await ev(cdp, `(function(){ var s = document.getElementById("eraseMode"); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event("change", { bubbles: true })); })()`); await sleep(200); };
const ring = () => call(cdp, function(){ const n = document.getElementById("hoverNib"), c = getComputedStyle(n), r = n.getBoundingClientRect();
  return { shown: c.display !== "none" && c.visibility !== "hidden" && Number(c.opacity) > 0, w: r.width, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; });
const at = (r, p) => r.shown && Math.abs(r.cx - p[0]) < 4 && Math.abs(r.cy - p[1]) < 4;

try {
  const fx = await makeFixture(cdp, { pages: 3, lines: 44 });
  const P = fx.pages[1].id;
  await openNote(cdp, fx, 0, { immerse: false });
  await seed(P, [ { colour: "blue", width: 4, x0: 120, x1: 600, y: 300 },
                  { colour: "ink", width: 2, x0: 120, x1: 600, y: 200 },
                  { colour: "ink", width: 2, x0: 120, x1: 600, y: 420 } ]);
  await openNote(cdp, fx, 1, { immerse: false }); await approach();
  const before = (await inkOf(P, 300)).strokes;
  const old = before[0];
  await click("tool_eraser"); await mode("area");

  T.head("a rub across the middle of one long stroke:");
  const top = await scr(350, 260), mid = await scr(350, 300), low = await scr(350, 340);
  await hover(top[0], top[1]); await sleep(250);
  const r0 = await ring();
  T.eq("the ring shows where the pen hovers", at(r0, top), r0);
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: top[0], y: top[1], button: "left", buttons: 1, clickCount: 1, pointerType: "pen", force: .6 });
  let r1 = null;
  for (let i = 1; i <= 24; i++){
    const y = top[1] + (low[1] - top[1]) * i / 24;
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: top[0], y, button: "left", buttons: 1, pointerType: "pen", force: .6 });
    await sleep(12);
    if (i === 12){ await sleep(120); r1 = await ring(); }
  }
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: low[0], y: low[1], button: "left", buttons: 0, clickCount: 1, pointerType: "pen" });
  T.eq("the ring shows while it is rubbing", at(r1, mid), r1);
  const cut = await inkOf(P);
  const pieces = cut.strokes.filter(s => !ids(before).includes(s.id)).sort((a, b) => a.pts[0] - b.pts[0]);
  const xs = s => s.pts.filter((_, i) => i % 3 === 0), ys = s => s.pts.filter((_, i) => i % 3 === 1);
  T.eq("the stroke became two pieces with new ids", pieces.length === 2 && !ids(cut.strokes).includes(old.id), cut.strokes.map(s => [s.id, s.pts[0]]));
  T.eq("the old id is in `removed`", cut.removed.includes(old.id), cut.removed);
  T.eq("the pieces keep colour, width, tool and t", pieces.length === 2 && pieces.every(s => s.colour === old.colour && s.width === old.width && s.tool === old.tool && s.t === old.t), pieces.map(s => [s.colour, s.width, s.tool, s.t]));
  T.eq("the pieces lie on the old line", pieces.length === 2 && pieces.every(s => ys(s).every(y => Math.abs(y - 300) < .6) && Math.min(...xs(s)) >= 119.4 && Math.max(...xs(s)) <= 600.6), pieces.map(ys));
  T.eq("the outer ends are still the old ends", pieces.length === 2 && Math.abs(Math.min(...xs(pieces[0])) - 120) < .6 && Math.abs(Math.max(...xs(pieces[1])) - 600) < .6);
  if (pieces.length === 2){
    const o = await origin(), gap = (Math.min(...xs(pieces[1])) - Math.max(...xs(pieces[0]))) * o.z;
    T.eq("the gap is about as wide as the ring", Math.abs(gap - r0.w) <= Math.max(10, old.width * o.z + 6), { gap, ring: r0.w });
  }
  T.eq("the neighbouring strokes are untouched", before.slice(1).every(b => cut.strokes.some(s => same(s, b))));

  T.head("undo and redo:");
  await click("gUndo");
  const undone = (await inkOf(P)).strokes;
  T.eq("one Undo restores exactly the old list (ids, order, points)", same(undone, before), { was: ids(before), now: ids(undone) });
  await click("gRedo");
  const redone = (await inkOf(P)).strokes;
  T.eq("Redo cuts again", same(redone, cut.strokes), { was: ids(cut.strokes), now: ids(redone) });

  T.head("after a reload:");
  await openNote(cdp, fx, 1, { immerse: false }); await approach();
  const again = (await inkOf(P, 300)).strokes;
  T.eq("the cut is still there", same(again, cut.strokes), ids(again));

  T.head("rubbing along a whole stroke:");
  await click("tool_eraser"); await mode("area");
  await drag(90, 200, 630, 200);
  const along = await inkOf(P);
  T.eq("nothing is left on that line", !along.strokes.some(s => Math.abs(s.pts[1] - 200) < 3), along.strokes.map(s => [s.pts[0], s.pts[1]]));
  T.eq("and nothing else went", along.strokes.length === again.length - 1, along.strokes.length);

  T.head("mode \"all\" still lifts the whole stroke:");
  await mode("all");
  await drag(350, 390, 350, 450);
  const all = await inkOf(P);
  T.eq("the line at y=420 is gone, with no pieces", !all.strokes.some(s => Math.abs(s.pts[1] - 420) < 3) && all.strokes.length === along.strokes.length - 1, all.strokes.map(s => [s.pts[0], s.pts[1]]));
  T.eq("no broken stroke was ever stored", broken.length === 0, broken);
} catch (e) { T.eq("the suite ran to the end", false, e.stack || String(e)); }
await tab.close();
T.done();
