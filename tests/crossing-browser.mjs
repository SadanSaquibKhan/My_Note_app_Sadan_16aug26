/* Handwriting that lies on another page than its own (b232).

   His fifth change, 29 Dec 2026: a word under the last lines of a page, there while scrolling and gone when he scrolled on. In storage it belonged
   to the page above, 290 units past its foot: such a stroke was drawn only while its own page was in hand, and could be neither erased nor caught
   where it lay. Looked at here: it is always drawn; the eraser and the lasso take hold of it; what is dragged over the join goes to the page it lies on,
   as one step for Undo; under the last page a new page comes; nothing is written on the desk beside a page.
   b231 fails nearly all of it.   Run: node tests/browser-run.mjs crossing */
import { openTab, openNote, call, ev, sleep, pinch, penStroke, line, kit, touchDrag } from "./_browser.mjs";
import { writeFileSync } from "node:fs";
const T = kit(), OUT = process.env.OUT || "", H = +process.env.MARGIN_H || 1300, side = H <= 1100, LOW = side ? 1440 : 1300, tab = await openTab({ width: 876, height: 1300, dpr: 1 }), cdp = tab.cdp;
/* on its side the tablet shows a third of a page: the line that is carried over stands nearer to the join there (LOW) */
const fixture = (n, over) => call(cdp, async function(n, over, low){
  const C = MarginCore; await C.setMeta("inkPin", 41);          /* fixed to the paper, as the tablet does it by itself: 41 is what it is anyway when held upright */
  const nb = await C.createNotebook("__cross " + Date.now(), "slate"), sec = (await C.sectionsIn(nb.id))[0], made = [], first = (await C.notesIn(nb.id))[0];
  for (let i = 0; i < n; i++){ const p = i ? await C.createNote(nb.id, "S1P" + (i + 1), sec.id) : first; await C.saveNote(p.id, { title: "S1P" + (i + 1), sectionId: sec.id, html: "" }); const k = await C.getPageInk(p.id, { create: true }), st = [];
    const mk = (x, y, len) => { const s = C.newStroke("pen", "ink", 3), q = []; for (let t = 0; t <= len; t += 6) q.push(x + t, y + 6 * Math.sin(t / 9), .6); s.pts = q; st.push(s); return s.id; };
    const ids = [mk(120, 300, 90), mk(120, low, 90)]; if (over && i === 0) ids.push(mk(420, 1524 + 160, 110)); await C.saveAsset(k.id, { strokes: st }); made.push({ id: p.id, n: i + 1, ids }); }
  return { nbId: nb.id, pages: made }; }, n, over, LOW);
const hide = () => call(cdp, function(){ if (document.getElementById("__only")) return; const s = document.createElement("style"); s.id = "__only"; s.textContent = ".favbar,.favdot,.jumpbar,.jumpdot,.navchip,.dockrail,.edgestack,.edgetab,.scrolldot,.zoompop,.endkit,.barrail,#hint,#penTip,.immerseout,.hovernib{visibility:hidden !important}"; document.head.appendChild(s); });
const stored = id => call(cdp, async function(id){ const a = await MarginCore.getPageInk(id), g = (a && a.removed) || {}, b = (a && a.restored) || {}; return ((a && a.strokes) || []).filter(s => g[s.id] == null || b[s.id] >= g[s.id]).map(s => { const y = s.pts.filter((_, i) => i % 3 === 1), x = s.pts.filter((_, i) => i % 3 === 0); return { id: s.id, y0: Math.round(Math.min(...y)), y1: Math.round(Math.max(...y)), x0: Math.round(Math.min(...x)), x1: Math.round(Math.max(...x)) }; }); }, id);
const geo = () => call(cdp, function(){ const $ = i => document.getElementById(i), p = $("paper"), s = p.querySelector(".sheet").getBoundingClientRect(), z = parseFloat(p.style.getPropertyValue("--z")) || 1, f = (w, q, c) => { const e = $(w); if (!e || e.hidden || e.classList.contains("thin") || !$(q).offsetParent) return null; const r = $(q).getBoundingClientRect(); return { id: $(c).getAttribute("data-for"), top: r.top, bottom: r.bottom, left: r.left }; }; return { hand: $("body").dataset.noteId, top: s.top, bottom: s.bottom, left: s.left, right: s.right, z, x0: s.left - MarginDiag.inkInset() * z, up: f("prevPeek", "prevPeekPage", "prevPeekInk"), down: $("pageEnd").hidden ? null : f("nextPeek", "nextPeekPage", "nextPeekInk"), strokes: MarginDiag.strokes().length, caught: $("lassoBar").hidden ? 0 : 1 }; });
/* is there ink on the screen near this place? */
const dark = (x, y, r = 5) => call(cdp, async function(png, x, y, r){ const im = new Image(); im.src = "data:image/png;base64," + png; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0); const d = g.getImageData(x - r, y - r, 2 * r + 1, 2 * r + 1).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11 < 110) n++; return n; }, LAST, Math.round(x), Math.round(y), r);
const DPR = await ev(cdp, "devicePixelRatio"); let LAST = ""; const snap = async name => { const [w, h] = await ev(cdp, "[innerWidth, innerHeight]"); LAST = (await cdp.send("Page.captureScreenshot", { format: "png", ...(DPR === 1 ? {} : { clip: { x: 0, y: 0, width: w, height: h, scale: 1 / DPR } }) })).data; if (OUT) writeFileSync(`${OUT}/cross_${name}.png`, Buffer.from(LAST, "base64")); };
const scrollBy = async d => { for (let left = Math.abs(d); left > 0; left -= 150){ await call(cdp, function(s){ document.getElementById("paper").scrollTop += s; }, Math.sign(d) * Math.min(150, left)); await sleep(30); } await sleep(350); };
const tool = async id => { await ev(cdp, `document.getElementById("${id}").click()`); await sleep(120); };
const press = async id => { await ev(cdp, `(function(){ var b = document.getElementById("${id}"), o = { bubbles: true, pointerId: 7, pointerType: "mouse" }; b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); b.click(); return true; })()`); await sleep(700); };
/* the lasso draws a box from corner to corner, or goes round it: whichever is set */
const loop = async (x0, y0, x1, y1) => (await ev(cdp, `/Box/.test(document.getElementById("lassoShapeBtn").textContent)`)) ? line(x0, y0, x1, y1, 16) : [...line(x0, y0, x1, y0, 8), ...line(x1, y0, x1, y1, 6), ...line(x1, y1, x0, y1, 8), ...line(x0, y1, x0, y0 + 2, 6)];
const open = async (fx, i) => { await openNote(cdp, fx, i); await hide(); await sleep(600); };

try {
  T.head("a stroke that lies on the next page, but belongs to the page above:");
  let fx = await fixture(3, true); await open(fx, 0); const over = fx.pages[0].ids[2];
  let g = await geo(); await scrollBy(g.bottom - (side ? 430 : 700)); g = await geo(); const where = q => ({ x: q.x0 + 470 * q.z, y: q.top + 1690 * q.z });
  await snap("a1"); T.eq("the page above in hand: it is there", g.hand === fx.pages[0].id && await dark(where(g).x, where(g).y, 12) > 3, g);
  let y = where(g).y; const x = where(g).x; await scrollBy(side ? 300 : 500); g = await geo(); y = g.up ? g.up.top + 1690 * g.z : -1;
  await snap("a2"); T.eq("the next page in hand: it is still there", g.hand === fx.pages[1].id && y > 60 && await dark(x, y, 12) > 3, { g, y });
  await tool("tool_eraser"); await penStroke(cdp, line(x - 30, y - 24, x + 30, y + 24, 14)); await sleep(500); g = await geo(); await snap("a3");
  T.eq("the eraser takes it, where it lies", g.hand === fx.pages[1].id && await dark(x, y, 14) === 0, await dark(x, y, 14));
  await sleep(1500); T.eq("and it is gone from the page above in storage", !(await stored(fx.pages[0].id)).some(s => s.id === over) && (await stored(fx.pages[1].id)).length === 2, [await stored(fx.pages[0].id), await stored(fx.pages[1].id)]);
  await press("gUndo"); await snap("a4"); T.eq("Undo brings it back to the same place", await dark(x, y, 12) > 3); await tool("tool_pen"); await sleep(1500);
  let s1 = await stored(fx.pages[1].id); T.eq("as a stroke of the page it lies on", s1.length === 3 && s1.some(s => s.y0 > 60 && s.y1 < 260), s1);

  T.head("the same one, caught with the lasso:");
  fx = await fixture(3, true); await open(fx, 1); await scrollBy(-200); g = await geo(); y = g.up ? g.up.top + 1690 * g.z : -1; const x2 = g.x0 + 470 * g.z;
  await tool("tool_lasso"); await penStroke(cdp, await loop(x2 - 90, y - 50, x2 + 100, y + 50), { stepMs: 5 }); await sleep(500); g = await geo(); T.eq("it can be caught", g.caught === 1 && g.hand === fx.pages[1].id, g);
  await penStroke(cdp, line(x2, y, x2 + 60, y + 120, 14)); await sleep(500); await snap("b1"); T.eq("and dragged", await dark(x2 + 60, y + 120, 14) > 3 && await dark(x2 - 30, y, 8) === 0);
  await sleep(1300); s1 = await stored(fx.pages[1].id); T.eq("stored on the page it lies on", s1.length === 3 && (await stored(fx.pages[0].id)).length === 2, [s1, await stored(fx.pages[0].id)]);
  await tool("lassoDone"); await tool("tool_pen");

  T.head("dragged over the join:");
  fx = await fixture(3, false); await open(fx, 0); g = await geo(); await scrollBy(g.bottom - (side ? 480 : 760)); g = await geo(); let sx = g.x0 + 165 * g.z, sy = g.top + LOW * g.z;
  await tool("tool_lasso"); await penStroke(cdp, await loop(sx - 80, sy - 40, sx + 80, sy + 40), { stepMs: 5 }); await sleep(500); T.eq("(setup) caught on the page above", (await geo()).caught === 1);
  const ty = g.down.top + (side ? 130 : 180); await penStroke(cdp, line(sx, sy, sx + 40, ty, 22)); await sleep(700); g = await geo(); await snap("c1");
  T.eq("the page it was dropped on is in hand, and it is still caught", g.hand === fx.pages[1].id && g.caught === 1, g); T.eq("it is where it was dropped, once", await dark(sx + 40, ty, 16) > 3 && await dark(sx, sy, 16) === 0);
  await sleep(1500); let a = await stored(fx.pages[0].id), b = await stored(fx.pages[1].id); T.eq("stored there, and no longer on the page above", a.length === 1 && b.length === 3 && b.every(s => s.y0 >= 0), [a, b]);
  await penStroke(cdp, line(sx + 40, ty, sx + 90, ty + 70, 14)); await sleep(500); await snap("c2"); T.eq("it can be dragged on", await dark(sx + 90, ty + 70, 16) > 3);
  await press("gUndo"); await snap("c3"); T.eq("Undo: back to where it was dropped", await dark(sx + 40, ty, 16) > 3);
  await press("gUndo"); await sleep(500); await snap("c4"); T.eq("Undo again: back on the page above", await dark(sx, sy, 16) > 3 && await dark(sx + 40, ty, 16) === 0);
  await sleep(1500); a = await stored(fx.pages[0].id); b = await stored(fx.pages[1].id); T.eq("in storage too", a.length === 2 && b.length === 2, [a, b]);
  await press("gRedo"); await sleep(500); await snap("c5"); T.eq("Redo: over the join again", await dark(sx + 40, ty, 16) > 3 && await dark(sx, sy, 16) === 0); await sleep(1500);
  a = await stored(fx.pages[0].id); b = await stored(fx.pages[1].id); T.eq("in storage too", a.length === 1 && b.length === 3, [a, b]); await tool("lassoDone"); await tool("tool_pen");

  if (side) throw "done";                                  /* on its side there is no room to write under the last page, and the paper fills the width */
  /* one page alone, made small: grey under it. (Under a long notebook made small there is hardly any since b250, his change 25: there a pull makes the page.) */
  T.head("writing under the last page:");
  fx = await fixture(1, false); await open(fx, 0); await pinch(cdp, { cx: 438, cy: 600, d0: 380, d1: 200 }); await sleep(800); await scrollBy(3000); g = await geo(); const uy = g.bottom + (side ? 30 : 70);
  T.eq("(setup) there is room under it", uy < (side ? 740 : 1150) && !g.down, [uy, g]);
  await penStroke(cdp, line(330, uy, 520, uy + 20, 14)); await sleep(900); g = await geo(); await snap("d1");
  const pages = await call(cdp, async function(nb){ return (await MarginCore.notesIn(nb)).filter(n => !n.deletedAt).map(n => ({ id: n.id, t: n.title })); }, fx.nbId), fresh = pages.find(p => !fx.pages.some(q => q.id === p.id));
  T.eq("a new page has come there, with its name", pages.length === 2 && fresh && fresh.t === "S1P2", pages); T.eq("the line is where it was written", await dark(425, uy + 10, 10) > 3);
  await penStroke(cdp, line(330, uy + 60, 520, uy + 80, 14)); await sleep(1800); const n3 = await stored(fresh ? fresh.id : ""), n2 = await stored(fx.pages[0].id);
  T.eq("both lines are stored on the new page, near its head", n3.length === 2 && n3.every(s => s.y0 > 0 && s.y1 < 500) && n2.length === 2, [n3, n2]);
  await press("gUndo"); await press("gUndo"); await sleep(1500); T.eq("Undo takes them away one by one", (await stored(fresh ? fresh.id : "")).length === 0 && (await stored(fx.pages[0].id)).length === 2, [await stored(fresh ? fresh.id : ""), await stored(fx.pages[0].id)]);

  T.head("beside a page that is drawn small:");
  const all = async () => { await sleep(1500); let n = 0; for (const p of [...fx.pages.map(p => p.id), fresh.id]) n += (await stored(p)).length; return n; };
  g = await geo(); const n0 = await all(); await penStroke(cdp, line(g.left - 120, H * .37, g.left - 60, H * .37 + 20, 10)); T.eq("the desk takes no ink", await all() === n0, [n0, await all()]);
  g = await geo(); await penStroke(cdp, line(g.left + 8, H * .52, g.left + 90, H * .52 + 10, 10)); T.eq("the paper does, up to its edge", await all() === n0 + 1, await all());
} catch (e){ if (e !== "done") T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
