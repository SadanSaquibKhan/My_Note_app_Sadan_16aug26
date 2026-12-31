/* Only reading: Undo asks too (big reading, 10-4).
   "Nothing on the page can be written, moved or rubbed out by accident", but a tap of two fingers (b239), Ctrl+Z and the Undo button
   still took his last writing away while he only read.
   Fails on b246. Runs like every browser suite: --port, MARGIN_CDP. */
import { openTab, makeFixture, openNote, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, tab = await openTab({ width: W, height: H, dpr: 1, bars: true }), cdp = tab.cdp;
const pen = (type, x, y, o = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, pointerType: "pen", button: "none", buttons: 0, ...o }), P = { button: "left", buttons: 1, force: .5, clickCount: 1 };
const tap = async (x, y) => { await pen("mouseMoved", x, y); await pen("mousePressed", x, y, P); await sleep(45); await pen("mouseReleased", x, y, { ...P, buttons: 0 }); };
const stroke = async (x, y, w = 160) => { await pen("mouseMoved", x, y); await pen("mousePressed", x, y, P); for (let i = 1; i <= 14; i++){ await pen("mouseMoved", x + w * i / 14, y + (i % 4) * 3, { button: "left", buttons: 1, force: .5 }); await sleep(12); } await pen("mouseReleased", x + w, y, { ...P, buttons: 0 }); await sleep(200); };
const count = id => call(cdp, async id => { let calm = 0; for (let i = 0; i < 80 && calm < 5; i++){ await new Promise(r => setTimeout(r, 150)); calm = i > 4 && document.body.dataset.save !== "dirty" ? calm + 1 : 0; } const a = await MarginCore.getPageInk(id); return ((a && a.strokes) || []).length; }, id);
const bare = ids => call(cdp, async ids => { for (const i of ids){ const k = await MarginCore.getPageInk(i, { create: true }); await MarginCore.saveAsset(k.id, { strokes: [] }); } }, ids);
try {
  const fx = await makeFixture(cdp, { pages: 3, lines: 6 }), id = fx.pages[1].id, X = Math.round(W * .5), Y = Math.round(H * .6); await bare(fx.pages.map(p => p.id)); await openNote(cdp, fx, 1); await sleep(600);
  const fingers = async () => { await sleep(1900); const p = [{ x: X - 60, y: Y, id: 1 }, { x: X + 60, y: Y + 10, id: 2 }]; await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: p }); await sleep(60); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(500); };
  const read = words => call(cdp, w => { [...document.querySelectorAll(".m5top .m5btn")].find(b => b.title === "More").click(); const b = [...document.querySelectorAll("#m5Menu .m5item")].find(x => x.textContent === w); if (b) b.click(); return !!b; }, words);
  const key = (k, shift) => call(cdp, (k, s) => { document.dispatchEvent(new KeyboardEvent("keydown", { key: k, ctrlKey: true, shiftKey: !!s, bubbles: true, cancelable: true })); }, k, shift);
  const button = () => ev(cdp, `(b => { for (const t of ["pointerdown", "pointerup"]) b.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 7, pointerType: "mouse", button: 0 })); return 1; })(document.getElementById("gUndo"))`);
  await ev(cdp, `document.querySelectorAll("#favBar [data-pen]")[1].click()`); await sleep(120); for (let i = 0; i < 4; i++) await stroke(X - 200, Y - 200 + i * 60);
  let n = await count(id); T.eq("(setup) four lines on the page", n === 4, n);
  await fingers(); n = await count(id); T.eq("(setup) while one can write, two fingers undo", n === 3, n);
  T.eq("(setup) only reading", await read("Only read")); await sleep(300);
  await fingers(); n = await count(id); T.eq("two fingers on the page take nothing away", n === 3, n);
  await key("z"); n = await count(id); T.eq("Ctrl+Z neither", n === 3, n);
  await button(); n = await count(id); T.eq("nor the Undo button", n === 3, n);
  await key("z", true); n = await count(id); T.eq("and Redo puts nothing on the page", n === 3, n);
  T.eq("(setup) writing again", await read("Write again")); await sleep(300);
  await key("z"); n = await count(id); T.eq("then Undo works as before", n === 2, n);
  await key("z", true); n = await count(id); T.eq("and Redo too", n === 3, n);
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e)); }
finally { await tab.close(); }
T.done();
