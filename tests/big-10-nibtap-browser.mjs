/* The window at the nib, put away with the eraser in hand (big reading, 10-3).
   A tap beside the window "only puts it away". With the eraser it also took the whole stroke under it, and that stayed gone without a word;
   the two taps that open the window had been put right since b246, the closing one was forgotten.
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
  const up = () => ev(cdp, `!document.getElementById("nibPal").hidden`), taps = async (x, y) => { await tap(x, y); await sleep(90); await tap(x + 1, y); await sleep(260); };
  await ev(cdp, `document.querySelectorAll("#favBar [data-pen]")[1].click()`); await sleep(120); await stroke(X - 200, Y - 260); await sleep(500); await stroke(X - 200, Y - 160);
  T.eq("(setup) two lines stand on the page", await count(id) === 2, await count(id));
  await ev(cdp, `document.querySelector('#favBar [data-fav="eraser"]').click()`); await sleep(150);
  await taps(X, Y); T.eq("(setup) two taps with the eraser: the window is there", await up());
  await tap(X - 120, Y - 254); await sleep(400); T.eq("a tap beside it puts it away", !(await up()));
  let n = await count(id); T.eq("the line that lay under this tap is still there", n === 2, n);
  await taps(X, Y); await tap(X + 200, Y + 230); await sleep(400); n = await count(id); T.eq("a tap on empty paper: the same", !(await up()) && n === 2, n);
  await sleep(700); await tap(X - 120, Y - 254); await sleep(400); n = await count(id); T.eq("the eraser itself still works: one tap, one line less", n === 1, n);
  await ev(cdp, `document.getElementById("gUndo").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 7, pointerType: "mouse", button: 0 })); document.getElementById("gUndo").dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 7, pointerType: "mouse" })); 1`);
  await sleep(400); n = await count(id); T.eq("and Undo brings that one back", n === 2, n);
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e)); }
finally { await tab.close(); }
T.done();
