/* Tape that hides what it lies on until it is tapped, and a pointer that writes nothing (b236).
   Both stand in the "Customise toolbar" of Samsung Notes that he sent with his eleventh change, 29 Dec 2026 ("leave no stone unturned").
   Run: node tests/browser-run.mjs tape */
import { openTab, openNote, makeFixture, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, tab = await openTab({ width: W, height: H, dpr: 1, bars: true }), cdp = tab.cdp;
const mouse = (type, x, y, o = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !o.buttons ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1, ...o });
const touch = async (x, y) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }); await sleep(50); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(420); };
const mid = css => call(cdp, function(css){ const e = [...document.querySelectorAll(css)].find(e => e.getBoundingClientRect().width); if (!e) return null; if (e.closest(".favbar, .favpop")) e.scrollIntoView({ block: "nearest" }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, css);
const tap = async (css, wait = 280) => { const p = await mid(css); if (!p) return false; await mouse("mousePressed", p.x, p.y, { buttons: 1 }); await sleep(30); await mouse("mouseReleased", p.x, p.y); await sleep(wait); return true; };
const pen = async (x0, y0, x1, y1, n = 18, look) => { await mouse("mouseMoved", x0, y0, { pointerType: "pen" }); await mouse("mousePressed", x0, y0, { pointerType: "pen", buttons: 1, force: .5 }); for (let i = 1; i <= n; i++){ await mouse("mouseMoved", x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, { pointerType: "pen", buttons: 1, force: .5 }); await sleep(9); } const g = look ? await look() : null; await mouse("mouseReleased", x1, y1, { pointerType: "pen" }); await sleep(320); return g; };
const words = () => call(cdp, function(){ return [...document.querySelectorAll("#body p")].map(p => { const r = document.createRange(); r.selectNodeContents(p); const b = r.getBoundingClientRect(); return { l: b.left, r: b.right, y: b.top + b.height / 2, h: b.height }; }); });
/* how strongly the ink layer covers this place of the screen, 0 to 255 */
const cover = (x, y) => call(cdp, function(x, y){ const c = document.getElementById("inkLayer"), r = c.getBoundingClientRect(), k = c.width / r.width; let m = 0; const d = c.getContext("2d").getImageData(Math.round((x - r.left) * k) - 6, Math.round((y - r.top) * k), 13, 1).data; for (let i = 3; i < d.length; i += 4) m = Math.max(m, d[i]); return m; }, x, y);
const kept = id => call(cdp, async function(id){ await new Promise(r => setTimeout(r, 900)); return (await MarginCore.getPageInk(id)).strokes.map(s => ({ tool: s.tool, nib: s.nib || "", pts: s.pts.length / 3, w: s.width, id: s.id })); }, id);
const away = async () => { await call(cdp, function(){ document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); }); await sleep(200); };
const page = async (fx, i) => { await openNote(cdp, fx, i, { immerse: false }); await sleep(500); await ev(cdp, `!document.body.classList.contains("panelsoff") && document.getElementById("focusBtn").click()`); await sleep(600); };
try {
  const fx = await makeFixture(cdp, { pages: 3, lines: 5 }), id = fx.pages[0].id; await call(cdp, async function(ids){ for (const id of ids){ const a = await MarginCore.getPageInk(id, { create: true }); await MarginCore.saveAsset(a.id, { strokes: [] }); } const c = await MarginCore.getMeta("cfg", {}) || {}; c.favTools = ["tape", "laser", "eraser", "undo"]; await MarginCore.setMeta("cfg", c); }, fx.pages.map(p => p.id));
  await page(fx, 0); const w = await words(), X = q => q.l + 150;
  T.head("tape:");
  await tap('#favBar [data-fav="tape"]'); T.eq("a button of the bar takes it up", await ev(cdp, `document.querySelector('#favBar [data-fav="tape"]').getAttribute("aria-pressed")`) === "true");
  await pen(w[0].l + 90, w[0].y + 4, w[0].l + 210, w[0].y - 3); await pen(w[1].l + 90, w[1].y + 4, w[1].l + 210, w[1].y - 3); let k = await kept(id);
  T.eq("a line over words is a straight strip as tall as they are", k.length === 2 && k.every(s => s.nib === "tape" && s.tool === "marker" && s.pts === 2 && s.w * 4 > 12 && s.w * 4 < 30), k);
  T.eq("what is under it cannot be read", (await cover(X(w[0]), w[0].y)) > 250, await cover(X(w[0]), w[0].y));
  await touch(X(w[0]), w[0].y); const c1 = await cover(X(w[0]), w[0].y), c2 = await cover(X(w[1]), w[1].y); T.eq("a finger's tap lifts it, and only that one", c1 < 70 && c2 > 250, [c1, c2]);
  T.eq("no keyboard and no cursor from that tap", await ev(cdp, `!(document.activeElement && document.activeElement.isContentEditable)`)); await sleep(500);
  await touch(X(w[0]), w[0].y); T.eq("another tap puts it back", (await cover(X(w[0]), w[0].y)) > 250);
  await mouse("mouseMoved", X(w[1]), w[1].y, { pointerType: "pen" }); await mouse("mousePressed", X(w[1]), w[1].y, { pointerType: "pen", buttons: 1, force: .4 }); await sleep(60); await mouse("mouseReleased", X(w[1]), w[1].y, { pointerType: "pen" }); await sleep(400); k = await kept(id);
  T.eq("the pen's tap does the same, and leaves no dot", (await cover(X(w[1]), w[1].y)) < 70 && k.length === 2, [await cover(X(w[1]), w[1].y), k.length]);
  await touch(w[3].l + 200, w[3].y + 40); await touch(w[2].l + 60, w[2].y); T.eq("a tap beside it moves none", (await cover(X(w[0]), w[0].y)) > 250);
  await tap('#favBar [data-fav="tape"]'); await call(cdp, function(){ [...document.querySelectorAll("#favPop .m5item")].find(b => /Lift every/.test(b.textContent)).click(); }); await sleep(300); const all = [await cover(X(w[0]), w[0].y), await cover(X(w[1]), w[1].y)]; T.eq("all of them lifted at once", all.every(v => v < 70), all);
  await page(fx, 1); await page(fx, 0); T.eq("the page opened again: every strip lies where it was put", (await cover(X(w[0]), w[0].y)) > 250 && (await cover(X(w[1]), w[1].y)) > 250);
  T.head("the eraser can take only tape:");
  await tap("#tool_marker"); await tap("#tool_pen"); await pen(w[0].l + 100, w[0].y + 26, w[0].l + 240, w[0].y + 26); await tap("#tool_marker"); await pen(w[2].l + 90, w[2].y, w[2].l + 240, w[2].y); k = await kept(id); T.eq("(setup) tape, a line, a highlight; the highlighter button gives a highlighter", k.map(s => s.tool + s.nib).sort().join() === "marker,markertape,markertape,pen", k);
  await tap("#tool_eraser"); await tap("#tool_eraser"); await call(cdp, function(){ [...document.querySelectorAll("#favPop .m5seg button")].find(b => b.textContent === "Tape").click(); }); await sleep(200); await away(); await pen(X(w[0]), w[0].y - 14, X(w[0]), w[2].y + 20, 40); k = await kept(id);
  T.eq("rubbed across everything: only the tape is gone", k.map(s => s.tool + s.nib).sort().join() === "marker,pen", k);
  await tap("#gUndo", 500); k = await kept(id); T.eq("Undo brings the strips back", k.length === 4, k); await tap("#tool_eraser"); if (!(await mid("#favPop .m5seg"))) await tap("#tool_eraser"); await call(cdp, function(){ [...document.querySelectorAll("#favPop .m5seg button")].find(b => b.textContent === "Everything").click(); }); await away();
  T.head("the pointer:");
  const red = () => call(cdp, function(){ const c = document.querySelector(".lasercv"); if (!c) return 0; const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 90 && d[i] > 200 && d[i + 1] < 120) n++; return n; });
  const n0 = (await kept(id)).length; await tap('#favBar [data-fav="laser"]'); const seen = await pen(W * .3, H * .6, W * .6, H * .66, 24, red); T.eq("a red trail follows the pen", seen > 40, seen); await sleep(1500); T.eq("a second later it is gone", (await red()) === 0, await red()); T.eq("and nothing was written", (await kept(id)).length === n0);
  await tap('#favBar [data-fav="laser"]'); await pen(W * .3, H * .7, W * .6, H * .7); T.eq("a second tap on it: the pen writes again", (await kept(id)).length === n0 + 1);
  await tap('#favBar [data-fav="laser"]'); await tap("#tool_pen"); await pen(W * .3, H * .74, W * .6, H * .74); k = await kept(id); T.eq("so does taking a pen", k.length === n0 + 2 && k[k.length - 1].tool === "pen", k.length);
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
