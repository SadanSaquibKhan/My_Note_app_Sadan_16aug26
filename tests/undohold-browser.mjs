/* One press on Undo is one step, however the bar changes under the finger (b239; his change 13: "I am writing something and it is disappearing").
   The Undo button repeats while it is held. The favourites bar draws itself anew when the app goes to another page, and that is just what Undo
   does when the change to take back stands on another page: the pressed button was gone, never heard that the pen had been lifted, and went on
   undoing every 0.28 seconds, first the whole session, then every new stroke. Also: two fingers that tap undo, a palm does not.
   Run: node tests/browser-run.mjs undohold */
import { openTab, openNote, makeFixture, call, ev, sleep, penStroke, kit } from "./_browser.mjs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351;
const tab = await openTab({ width: W, height: H, dpr: 1, bars: true }), cdp = tab.cdp;
const mouse = (type, x, y, o = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !o.buttons ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1, ...o });
const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
const PEN = { pointerType: "pen" };
const fx = await makeFixture(cdp, { pages: 4, lines: 2 });
await call(cdp, async function(ids){ const C = MarginCore; for (const id of ids){ const a = await C.getPageInk(id, { create: true }); await C.saveAsset(a.id, { strokes: [] }); } }, fx.pages.map(p => p.id));
const stored = i => call(cdp, async function(id){ const a = await MarginCore.getPageInk(id); return a ? (a.strokes || []).length : 0; }, fx.pages[i].id);
const here = () => ev(cdp, `document.getElementById("body").dataset.noteId`), strokes = () => ev(cdp, `MarginDiag.strokesFull().length`);
const page = async i => { await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${fx.pages[i].id}"; 1`); for (let n = 0; n < 60 && await here() !== fx.pages[i].id; n++) await sleep(50); await sleep(700); };
const at = css => call(cdp, function(css){ const e = [...document.querySelectorAll(css)].find(e => e.offsetWidth && getComputedStyle(e).visibility !== "hidden"); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, css);
const write = async k => { await penStroke(cdp, Array.from({ length: 14 }, (_, j) => [W * .35 + j * 9, H * .5 + k * 40 + Math.sin(j) * 8]), { stepMs: 5 }); await sleep(120); };
const FAV = `#favBar [data-fav="undo"]`, TOP = "#gUndo";
/* a press the way a hand makes it: down, a moment, up, wherever the button is by then */
async function press(css, ms, how){ const p = await at(css); if (!p) return false;
  if (how === "finger"){ await touch("touchStart", [{ x: p[0], y: p[1], id: 1 }]); await sleep(ms); await touch("touchEnd", []); }
  else { await mouse("mouseMoved", p[0], p[1], how); await mouse("mousePressed", p[0], p[1], { ...how, buttons: 1 }); await sleep(ms); await mouse("mouseReleased", p[0], p[1], how); }
  return true; }
const all = async () => { const o = []; for (let i = 0; i < 4; i++) o.push(await stored(i)); return o; };
try {
  for (const [who, how] of [["the pen", PEN], ["a finger", "finger"], ["the mouse", {}]]){
    T.head(`Undo in the favourites bar, pressed with ${who}:`);
    await openNote(cdp, fx, 0, { immerse: false }); await call(cdp, async function(ids){ const C = MarginCore; for (const id of ids){ const a = await C.getPageInk(id, { create: true }); await C.saveAsset(a.id, { strokes: [] }); } }, fx.pages.map(p => p.id));
    await openNote(cdp, fx, 0, { immerse: false }); await ev(cdp, `if (document.body.dataset.focus !== "1") document.getElementById("focusBtn").click(); 1`); await sleep(400);
    for (let k = 0; k < 4; k++) await write(k);
    await page(2); for (let k = 0; k < 2; k++) await write(k); await sleep(900);
    T.eq("four strokes on page 1, two on page 3", JSON.stringify(await all()) === "[4,0,2,0]", await all());
    await sleep(1700);                                                             /* the pen has left the glass, as it does when he looks for the button */
    T.eq("the button is there", await press(FAV, 60, how)); await sleep(1500);
    T.eq("a tap takes one stroke back, and only one", await strokes() === 1 && await here() === fx.pages[2].id, [await strokes()]);
    await press(FAV, 60, how); await sleep(1000); T.eq("the second tap the other one", await strokes() === 0, [await strokes()]);
    await press(FAV, 60, how); await sleep(3200);
    const n = await strokes(), w = await here(); await sleep(900);
    T.eq("the third goes to page 1 and takes one stroke back there, and only one", w === fx.pages[0].id && n === 3, { page: fx.pages.findIndex(p => p.id === w) + 1, strokes: n });
    await write(5); await sleep(1600);
    T.eq("a new stroke stays", await strokes() === n + 1 && await strokes() === 4, [n, await strokes()]);
    await sleep(900); T.eq("and it is stored", await stored(0) === 4, await all());
  }
  T.head("held down it goes on, and it stops when it is let go:");
  await openNote(cdp, fx, 1, { immerse: false }); await ev(cdp, `if (document.body.dataset.focus !== "1") document.getElementById("focusBtn").click(); 1`); await sleep(400);
  for (let k = 0; k < 8; k++) await write(k * .6); await sleep(1700); const b = await strokes();
  await press(FAV, 1100, PEN); await sleep(60); const c = await strokes(); await sleep(1300); const d = await strokes();
  T.eq("held for a second it takes several back", b === 8 && c <= 6 && c >= 3, [b, c]); T.eq("let go, it stops", c === d, [c, d]);
  await press(TOP, 1100, {}); const e = await strokes(); await sleep(1200); T.eq("the button at the top does the same", e < d && await strokes() === e, [d, e, await strokes()]);
  T.head("the bar is drawn anew while the button is held:");
  for (let k = 0; k < 8; k++) await write(k * .6); await sleep(1700); const p = await at(FAV); const f = await strokes();
  await mouse("mouseMoved", p[0], p[1], PEN); await mouse("mousePressed", p[0], p[1], { ...PEN, buttons: 1 }); await sleep(100); await ev(cdp, `document.getElementById("focusBtn").click(); document.getElementById("focusBtn").click(); 1`); await sleep(100); await mouse("mouseReleased", p[0], p[1], PEN);
  await sleep(1500); T.eq("one step, and it is over", await strokes() === f - 1, [f, await strokes()]);
  await mouse("mouseMoved", p[0], p[1], PEN); await mouse("mousePressed", p[0], p[1], { ...PEN, buttons: 1 }); await sleep(60); await ev(cdp, `document.getElementById("focusBtn").click(); document.getElementById("focusBtn").click(); 1`); await sleep(60);
  /* the lifting itself gets lost: the next thing the pen says is that it hovers without touching */
  await mouse("mouseMoved", p[0] + 90, p[1] - 60, PEN); await sleep(1500); T.eq("even when the lifting itself is never heard", await strokes() === f - 2, [f, await strokes()]); await mouse("mouseReleased", p[0], p[1], PEN); await sleep(100);
  T.head("Undo and Redo stand together on a bar from before, and stay where he puts them:");
  const bar = () => call(cdp, function(){ return [...document.querySelectorAll("#favBar [data-fav]")].map(b => b.dataset.fav).filter(k => k !== "pens" && k !== "add").join(" "); });
  const keep = (list, pair) => call(cdp, async function(list, pair){ const c = await MarginCore.getMeta("cfg", {}); c.favTools = list; if (!pair) delete c.undoPair; await MarginCore.setMeta("cfg", c); }, list, !!pair);
  const fold = async () => { await openNote(cdp, fx, 0, { immerse: false }); await ev(cdp, `if (document.body.dataset.focus !== "1") document.getElementById("focusBtn").click(); 1`); await sleep(400); };
  await keep(["pens", "eraser", "lasso", "undo", "insert", "addpage", "redo"]); await fold(); T.eq("Redo has come next to Undo", await bar() === "eraser lasso undo redo insert addpage", await bar());
  await keep(["pens", "redo", "eraser", "undo"], true); await fold(); T.eq("moved by him, they stay", await bar() === "redo eraser undo", await bar());
  await keep(["pens", "eraser", "lasso"]); await fold(); T.eq("a bar without either stays without", await bar() === "eraser lasso", await bar());
  await keep(["pens", "eraser", "lasso", "undo"]); await fold(); T.eq("a bar with Undo alone gets Redo beside it", await bar() === "eraser lasso undo redo", await bar());
  T.head("two fingers that tap:");
  for (let k = 0; k < 3; k++) await write(k * .6); await sleep(1900); const g = await strokes(), x = W * .45, y = H * .55;
  await touch("touchStart", [{ x, y, id: 1 }]); await sleep(20); await touch("touchStart", [{ x, y, id: 1 }, { x: x + 120, y: y - 30, id: 2 }]); await sleep(70); await touch("touchEnd", []); await sleep(700);
  T.eq("undo one step, as before", await strokes() === g - 1, [g, await strokes()]);
  await touch("touchStart", [{ x, y, id: 1 }]); await sleep(10); await touch("touchStart", [{ x, y, id: 1 }, { x: x + 60, y: y + 20, id: 2 }]); await sleep(60); await touch("touchCancel", []); await sleep(20); const q = await strokes();
  await write(3); await sleep(900);
  T.eq("a hand that comes down just before the pen, and is told off by it, undoes nothing", await strokes() === q + 1 && q === g - 1, [g, q, await strokes()]);
  await sleep(1900); const h = await strokes(), wide = [{ x, y, id: 1, radiusX: 48, radiusY: 60 }, { x: x + 90, y: y + 30, id: 2, radiusX: 40, radiusY: 52 }];
  await touch("touchStart", [wide[0]]); await sleep(10); await touch("touchStart", wide); await sleep(90); await touch("touchEnd", []); await sleep(700);
  T.eq("the ball of the hand is not two fingers", await strokes() === h, [h, await strokes()]);
} catch (e) { T.eq("the test runs through", false, String(e && e.stack || e).slice(0, 400)); }
const bad = T.done(); await tab.close(); process.exit(bad ? 1 : 0);
