/* The S Pen's side button erases for as long as it is held (b211).

   "I press the button, I can erase something, and then I release the button,
   then the eraser is disabled." Samsung Notes does that; Margin counted
   presses. On the tablet the first the page hears of the button is the nib
   landing under another name (pointerType "eraser"), so each new hold-and-rub
   was counted as one more press, and every second one wrote with the pen
   instead of erasing.

   Two kinds of pen are acted out: the tablet's (the pointer is renamed while
   the button is down, nothing is said while hovering) and Windows' (a bit in
   `buttons`, also while hovering).
   Run: node tests/browser-run.mjs penhold */
import { openTab, makeFixture, openNote, penStroke, line, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: 876, height: 1300, dpr: 1 });
const cdp = tab.cdp;
const tool = () => ev(cdp, `(function(){ var b = document.getElementById("tool_eraser"); var on = ["pen","pencil","marker","eraser","lasso"].filter(function(t){ var e = document.getElementById("tool_" + t); return e && e.getAttribute("aria-pressed") === "true"; }); return on[0] || "?"; })()`);
const ids = () => call(cdp, function(){ return window.MarginDiag.ink().ids; });
/* one event of a renamed pen, exactly as the tablet sends it */
const fire = (type, pt, x, y, o = {}) => call(cdp, function(type, pt, x, y, o){
  const t = document.elementFromPoint(x, y) || document.getElementById("paper");
  const contact = o.contact !== false && type !== "pointerup" && !(o.hover);
  t.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: o.id || (pt === "eraser" ? 71 : 70), pointerType: pt, isPrimary: true,
    clientX: x, clientY: y, button: type === "pointermove" ? -1 : (o.button == null ? 0 : o.button), buttons: o.buttons != null ? o.buttons : (contact ? 1 : 0), pressure: contact ? 0.4 : 0 }));
  return true; }, type, pt, x, y, o);
const rub = async (pt, x0, x1, y, { lift = pt, switchAt = null, switchTo = null } = {}) => {
  await fire("pointerdown", pt, x0, y);
  const n = 14; let cur = pt;
  for (let k = 1; k <= n; k++){ if (switchAt === k) cur = switchTo; await fire("pointermove", cur, x0 + (x1 - x0) * k / n, y + (k % 2)); await sleep(9); }
  await fire("pointerup", switchTo || lift, x1, y);
};
const hover = async (pt, x, y, n = 3) => { for (let k = 0; k < n; k++){ await fire("pointermove", pt, x + k, y, { hover: true }); await sleep(12); } };
try {
  const fx = await makeFixture(cdp, { pages: 3, lines: 6 });
  await openNote(cdp, fx, 1);
  const look = () => call(cdp, function(){ const r = document.getElementById("body").closest(".sheet").getBoundingClientRect(), p = document.getElementById("paper").getBoundingClientRect(); return { l: Math.max(0, r.left), t: p.top, h: innerHeight }; });
  let box = await look();
  /* hover first: the lists fold and the pen's tools come out when a pen is seen */
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: box.l + 160, y: Math.min(620, box.h - 120), pointerType: "pen" }); await sleep(900);
  if (box.h < 1200) box = await look();      /* ten rows have to fit a screen lying on its side as well */
  const X = box.l + 160, Y0 = box.h < 1200 ? box.t + 44 : 620, STEP = Math.min(60, (box.h - 40 - Y0) / 9), Y = i => Math.round(Y0 + i * STEP);
  const word = async i => { const b = await ids(); await penStroke(cdp, line(X, Y(i), X + 90, Y(i) + 2, 10), { stepMs: 6 }); await sleep(90); const a = await ids(); return a.find(k => b.indexOf(k) < 0); };
  const has = async id => (await ids()).indexOf(id) >= 0;
  const across = async (i, o) => rub("eraser", X + 45, X + 47, Y(i) - 12, o).then(() => 0);
  const rubOut = async (i, o = {}) => { /* down just above the line, across it */
    await fire("pointerdown", "eraser", X + 40, Y(i) - 16);
    for (let k = 1; k <= 10; k++){ await fire("pointermove", "eraser", X + 40 + k, Y(i) - 16 + k * 3.4); await sleep(8); }
    if (o.keepDown) return;
    await fire("pointerup", "eraser", X + 50, Y(i) + 18); };

  T.head("the tablet's pen: held, the pointer is renamed; hovering, nothing is said:");
  const nBase = (await ids()).length;
  const w = []; for (let i = 0; i < 6; i++) w.push(await word(i));
  T.eq("(setup) six words are on the page", w.every(Boolean) && (await ids()).length === nBase + 6, [w.length, nBase, (await ids()).length]);
  await rubOut(0); await sleep(60);
  T.eq("hold the button and rub: the word goes", !(await has(w[0])));
  await sleep(400);
  await rubOut(1); await sleep(60);
  T.eq("still holding, rub again: the next word goes too", !(await has(w[1])), await tool());
  await sleep(700);
  await hover("pen", X, Y(4)); await sleep(150);
  T.eq("let go of the button (the pen has its own name again): the pen is back", (await tool()) === "pen", await tool());
  const n0 = (await ids()).length;
  const w6 = await word(6);
  T.eq("and it writes", !!w6 && (await ids()).length === n0 + 1);
  await sleep(700);
  await rubOut(2); await sleep(60);
  T.eq("hold it again later: it erases again (every second hold used to write)", !(await has(w[2])), await tool());
  await sleep(700);
  /* let go in the air, with no word from the pen, then write at once */
  const n1 = (await ids()).length;
  const w7 = await word(7);
  T.eq("let go unseen, then touch: the pen writes on that very touch", !!w7 && (await ids()).length === n1 + 1, await tool());
  await sleep(700);

  T.head("a touch keeps what it began as:");
  const b2 = await ids();
  await fire("pointerdown", "eraser", X + 40, Y(3) - 16);
  for (let k = 1; k <= 5; k++){ await fire("pointermove", "eraser", X + 40 + k, Y(3) - 16 + k * 2); await sleep(8); }
  for (let k = 6; k <= 24; k++){ await fire("pointermove", "pen", X + 40 + k * 3, Y(3) - 16 + k * 2); await sleep(8); }   /* the button is let go half-way through the rub */
  await fire("pointerup", "pen", X + 110, Y(3) + 32); await sleep(120);
  const a2 = await ids();
  T.eq("the button let go half-way: that rub still erases, and draws nothing", !(await has(w[3])) && a2.every(k => b2.indexOf(k) >= 0), [a2.length, b2.length, a2.filter(k => b2.indexOf(k) < 0).length]);
  await hover("pen", X, Y(4)); await sleep(150);
  T.eq("then the pen is back", (await tool()) === "pen", await tool());
  await sleep(600);
  const b4 = await ids();
  await fire("pointerdown", "pen", X + 200, Y(4));
  for (let k = 1; k <= 8; k++){ await fire("pointermove", "pen", X + 200 + k * 6, Y(4) + (k % 2)); await sleep(8); }
  for (let k = 9; k <= 16; k++){ await fire("pointermove", "eraser", X + 200 + k * 6, Y(4) + (k % 2)); await sleep(8); }   /* a finger brushes the button in the middle of a word */
  await fire("pointerup", "eraser", X + 300, Y(4)); await sleep(120);
  const a4 = await ids(), fresh = a4.filter(k => b4.indexOf(k) < 0);
  T.eq("the button brushed in the middle of a word: the word is whole and nothing is rubbed out", fresh.length === 1 && b4.every(k => a4.indexOf(k) >= 0), [fresh.length, a4.length, b4.length]);
  await hover("pen", X, Y(5)); await sleep(700);
  const b5 = await ids();
  await fire("pointerdown", "pen", X + 45, Y(4) - 2); await sleep(30);
  await fire("pointermove", "pen", X + 45.5, Y(4) - 2); await sleep(120);
  for (let k = 1; k <= 8; k++){ await fire("pointermove", "eraser", X + 45, Y(4) - 2 + k); await sleep(8); }
  await fire("pointerup", "eraser", X + 45, Y(4) + 6); await sleep(120);
  /* how many strokes lie under the nib depends on the screen's size; that the word went and that nothing NEW is there does not */
  const a5 = await ids();
  T.eq("the nib resting, then the button: it erases, and leaves no dot behind", !(await has(w[4])) && a5.every(k => b5.indexOf(k) >= 0), [a5.length, b5.length, a5.filter(k => b5.indexOf(k) < 0).length]);
  await hover("pen", X, Y(5)); await sleep(700);

  T.head("what comes back is what was there:");
  await ev(cdp, `document.getElementById("tool_marker").click()`); await sleep(120);
  await rubOut(5); await sleep(60);
  T.eq("(setup) the word went", !(await has(w[5])));
  await hover("pen", X, Y(5)); await sleep(150);
  T.eq("the marker was in hand: the marker comes back", (await tool()) === "marker", await tool());
  await ev(cdp, `document.getElementById("tool_eraser").click()`); await sleep(700);
  await rubOut(5); await hover("pen", X, Y(5)); await sleep(150);
  T.eq("an eraser picked from the bar is still there after the button is let go", (await tool()) === "eraser", await tool());
  await ev(cdp, `document.getElementById("tool_pen").click()`); await sleep(700);

  T.head("Windows' pen: a bit in buttons, also while hovering:");
  const cd = (type, x, y, o) => cdp.send("Input.dispatchMouseEvent", Object.assign({ type, x, y, pointerType: "pen" }, o));
  const w8 = await word(8);
  await sleep(700);
  for (let k = 0; k < 4; k++){ await cd("mouseMoved", X + 40 + k, Y(8) - 30, { buttons: 2 }); await sleep(20); }
  await sleep(60);
  T.eq("button down in the air: the eraser is on before the nib lands", (await tool()) === "eraser", await tool());
  await cd("mousePressed", X + 45, Y(8) - 16, { button: "right", buttons: 2, force: 0.4, clickCount: 1 });
  for (let k = 1; k <= 10; k++){ await cd("mouseMoved", X + 45, Y(8) - 16 + k * 3, { button: "right", buttons: 2, force: 0.4 }); await sleep(8); }
  await cd("mouseReleased", X + 45, Y(8) + 14, { button: "right", buttons: 0 });
  await sleep(60);
  T.eq("and it rubs out", !(await has(w8)));
  for (let k = 0; k < 4; k++){ await cd("mouseMoved", X + 60 + k, Y(8) - 30, { buttons: 0 }); await sleep(25); }
  await sleep(120);
  T.eq("let go in the air: the pen is back at once", (await tool()) === "pen", await tool());
  await cd("mouseMoved", X + 60, Y(8) - 32, { buttons: 2 }); await cd("mouseMoved", X + 61, Y(8) - 32, { buttons: 0 }); await sleep(150);
  T.eq("one odd sample in the air is not a press", (await tool()) === "pen", await tool());

  T.head("the other way is still there for anyone who wants it:");
  const okSel = await call(cdp, function(){ const s = document.getElementById("setPenBtnMode"); if (!s) return false; s.value = "toggle"; s.dispatchEvent(new Event("change", { bubbles: true })); return true; });
  T.eq("(setup) press on, press off chosen in Settings", okSel);
  await sleep(700);
  const w9 = await word(9); await sleep(700);
  await rubOut(9); await hover("pen", X, Y(9)); await sleep(150);
  T.eq("one press: on, and it stays on after letting go", !(await has(w9)) && (await tool()) === "eraser", await tool());
  await sleep(700);
  await rubOut(9); await hover("pen", X, Y(9)); await sleep(150);
  T.eq("the next press: the pen again", (await tool()) === "pen", await tool());
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
