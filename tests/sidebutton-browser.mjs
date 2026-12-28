/* The S Pen's side button in Chrome on the tablet: hold it and rub, let it go and write (b230).

   "In Samsung, if we press this side button, eraser turns on, then when we release it, eraser turns off. That is not working …
   sometimes I'm pressing the button and touching the screen, and there is some text on that page, and that text gets selected.
   Although I'm doing it away from that text." (28 Dec 2026)

   What Chrome does there is acted out by _chromepen.mjs: in the air the button shows as the tip's bit; a touch with the button
   down never reaches the page, it becomes a text selection; the lift is a contextmenu. On b229 the same acts switched the
   eraser on after the lift, rubbed nothing out, and marked his words.
   Run: node tests/browser-run.mjs sidebutton */
import { openTab, makeFixture, openNote, penStroke, touchDrag, line, call, ev, sleep, kit, waitFor } from "./_browser.mjs";
import { chromePen } from "./_chromepen.mjs";
const T = kit();
const tab = await openTab({ width: 876, height: 1300, dpr: 1, android: true });
const cdp = tab.cdp, pen = chromePen(cdp);
const tool = () => ev(cdp, `(function(){ var on = ["pen","pencil","marker","eraser","lasso"].filter(function(t){ var e = document.getElementById("tool_" + t); return e && e.getAttribute("aria-pressed") === "true"; }); return on[0] || "?"; })()`);
const ids = () => call(cdp, function(){ return window.MarginDiag.ink().ids; });
const side = () => call(cdp, function(){ return window.MarginDiag.side ? window.MarginDiag.side() : null; });
const undo = () => ev(cdp, `(function(){ var b = document.getElementById("gUndo"), o = { bubbles: true, pointerId: 7, pointerType: "mouse" }; b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); b.click(); return true; })()`);
const click = id => ev(cdp, `(function(){ document.getElementById(${JSON.stringify(id)}).click(); return true; })()`);
/* a page of the fixture's notebook with a few typed lines and nothing written on it */
const blank = (fx, lines) => call(cdp, async function(nbId, lines){ const C = MarginCore, s1 = (await C.sectionsIn(nbId))[0]; const n = await C.createNote(nbId, "S1P9", s1.id); let html = ""; for (let k = 1; k <= lines; k++) html += `<p data-lm="9-${k}">His own words, line ${k}, which nobody asked to have marked</p>`; await C.saveNote(n.id, { title: "S1P9", sectionId: s1.id, html }); return n.id; }, fx.nbId, lines);
const see = async (p, m) => T.eq(p, m.marked === "" && m.menus === 0, m);
try {
  const fx = await makeFixture(cdp, { pages: 2, lines: 6 });
  const low = (await ev(cdp, "innerHeight")) < 1000;            /* lying on its side: less room, fewer typed lines */
  const id = await blank(fx, low ? 2 : 5); fx.pages.push({ id, n: 9, barY: 0 });
  await openNote(cdp, fx, 2);
  const look = () => call(cdp, function(){ const r = document.getElementById("body").closest(".sheet").getBoundingClientRect(), p = document.getElementById("paper").getBoundingClientRect(); return { l: Math.max(0, r.left), r: Math.min(innerWidth, r.right), t: p.top, b: Math.min(innerHeight, p.bottom) }; });
  let box = await look();
  await pen.air(box.l + 200, box.t + 300, false, 2); await sleep(900); box = await look();
  /* clear of the foot of the screen, where the page creeps up after a word */
  const X = Math.round(box.l + 90), Y0 = Math.round(box.t + (low ? 185 : 420)), STEP = Math.min(62, Math.floor((box.b - 175 - Y0) / 6));
  const Y = i => Y0 + (i % 7) * STEP, XC = i => X + Math.floor(i / 7) * 190;
  const word = async i => { const b = await ids(); await penStroke(cdp, line(XC(i), Y(i), XC(i) + 100, Y(i) + 2, 10), { stepMs: 6 }); await sleep(80); const a = await ids(); return a.find(k => b.indexOf(k) < 0); };
  const has = async k => (await ids()).indexOf(k) >= 0;
  const down = (i, n = 14) => line(XC(i) + 50, Y(i) - 20, XC(i) + 54, Y(i) + 20, n);        /* across word i, from above */
  const W = []; for (let i = 0; i < 14; i++) W.push(await word(i));
  T.eq("(setup) fourteen words on the page", W.every(Boolean) && new Set(W).size === 14, W.length);
  await sleep(700); await pen.seen();

  T.head("the button, seen in the air (buttons 1, pressure 0):");
  await pen.air(XC(0) + 50, Y(0) - 26, true, 4); await sleep(70);
  T.eq("the eraser is in hand before the nib lands", (await tool()) === "eraser", await tool());
  T.eq("and its ring stands under the pen", await ev(cdp, `(function(){ var n = document.getElementById("hoverNib"), r = n.getBoundingClientRect(); return document.body.classList.contains("erasing") && getComputedStyle(n).display !== "none" && r.width > 20 && Math.abs(r.left + r.width / 2 - ${XC(0) + 50}) < 6; })()`));
  let r = await pen.rub(down(0)); await sleep(60);
  T.eq("hold and rub: the word goes", !(await has(W[0])));
  T.eq("Chrome's own menu stays away as the nib lifts, and nothing is left marked", !r.shown && r.left === "" && await ev(cdp, "getSelection().rangeCount === 0"), r);
  await pen.air(XC(1) + 50, Y(1) - 26, true, 3); await pen.rub(down(1)); await sleep(60);
  T.eq("still holding: the next word goes too", !(await has(W[1])), await tool());
  await see("not one of his words was marked on the way", await pen.seen());
  await pen.air(XC(1) + 60, Y(1) + 26, false, 4); await sleep(90);
  T.eq("let go: the pen is back at once", (await tool()) === "pen", await tool());
  const n0 = (await ids()).length, w0 = await word(0);
  T.eq("and it writes, from the first touch", !!w0 && (await ids()).length === n0 + 1);
  await sleep(500);
  await pen.air(XC(2) + 50, Y(2) - 26, true, 3); await pen.rub(down(2)); await pen.air(XC(2) + 50, Y(2) + 26, false, 3); await sleep(120);
  T.eq("(setup) a third word is gone", !(await has(W[2])));
  await undo(); await sleep(150);
  T.eq("one Undo brings back what that one rub took", await has(W[2]));

  T.head("a tap with the button:");
  await pen.air(XC(3) + 50, Y(3) + 4, true, 3); r = await pen.tap(XC(3) + 50, Y(3) + 3); await sleep(80);
  T.eq("on a word: the word goes", !(await has(W[3])));
  T.eq("no menu, nothing marked", !r.shown && r.left === "", r);
  const n1 = (await ids()).length;
  await pen.air(X + 250 < box.r ? XC(3) + 150 : X, Y(3) + 30, true, 3); await pen.tap(XC(3) + 145, Y(3) + 31); await sleep(80);
  T.eq("on an empty place: nothing goes", (await ids()).length === n1);
  await pen.air(XC(3) + 145, Y(3) + 30, false, 3); await sleep(120);
  T.eq("and the eraser does not stay behind", (await tool()) === "pen", await tool());

  await pen.air(XC(4) + 50, Y(4) + 2, true, 1); await pen.airMenu(XC(4) + 50, Y(4) + 2); await pen.air(XC(4) + 50, Y(4) + 2, true, 3); await sleep(80);
  T.eq("a contextmenu for the bare press in the air is not a tap: the word under the hovering pen stays", await has(W[4]) && (await tool()) === "eraser", await tool());
  await pen.air(XC(4) + 50, Y(4) + 2, false, 3); await sleep(120);

  T.head("quick, slow, and resting:");
  /* five words in one sweep of seven steps, about 45 px each */
  await pen.air(XC(7) + 50, Y(7) - 26, true, 3); await pen.rub(line(XC(7) + 50, Y(7) - 24, XC(7) + 50, Y(11) + 24, 7), { stepMs: 16 }); await sleep(80);
  const left5 = []; for (let i = 7; i <= 11; i++) if (await has(W[i])) left5.push(i);
  T.eq("five words in one quick sweep: all five go", left5.length === 0, left5);
  await pen.air(XC(12) + 50, Y(12) - 26, true, 3);
  await pen.land(XC(12) + 50, Y(12) - 24); for (const [x, y] of line(XC(12) + 50, Y(12) - 24, XC(12) + 50, Y(12) + 14, 8).slice(1)){ await pen.drag(x, y); await sleep(16); }
  await sleep(1900);
  T.eq("(setup) the nib rested nearly two seconds half-way", !(await has(W[12])) && await has(W[13]));
  for (const [x, y] of line(XC(12) + 50, Y(12) + 14, XC(13) + 50, Y(13) + 14, 8).slice(1)){ await pen.drag(x, y); await sleep(16); }
  r = await pen.lift(); await sleep(80);
  T.eq("it goes on from where it rested", !(await has(W[13])));
  T.eq("and ends quietly", !r.shown && await ev(cdp, "getSelection().rangeCount === 0"), r);
  await pen.air(XC(13) + 50, Y(13) + 26, false, 3); await sleep(300);

  T.head("exactly where the pen is (part of a stroke):");
  const mode = v => call(cdp, function(v){ const s = document.getElementById("eraseMode"); s.value = v; s.dispatchEvent(new Event("change", { bubbles: true })); return s.value; }, v);
  await mode("area"); await sleep(80);
  const bL = await ids(); const yL = Y(0) + STEP / 2 + STEP; await penStroke(cdp, line(X, yL, X + 300, yL, 30), { stepMs: 5 }); await sleep(100);
  const long = (await ids()).find(k => bL.indexOf(k) < 0);
  await pen.air(X + 150, yL - 26, true, 3); await pen.rub(line(X + 150, yL - 22, X + 150, yL + 22, 14)); await sleep(100);
  const cut = await call(cdp, function(before, y){ const p = document.getElementById("paper"), sh = document.getElementById("body").closest(".sheet").getBoundingClientRect(), z = window.MarginDiag.zoom().z, inset = window.MarginDiag.inkInset();
    return window.MarginDiag.strokes().filter(s => before.indexOf(s.id) < 0).map(s => { const xs = s.pts.filter((_, i) => i % 3 === 0).map(v => sh.left + (v - inset) * z); return [Math.round(Math.min(...xs)), Math.round(Math.max(...xs))]; }).sort((a, b) => a[0] - b[0]); }, bL, yL);
  const partly = !(await has(long)) && cut.length === 2;
  T.eq("the stroke is cut in two, not taken whole", partly, cut);
  const mid = partly ? (cut[0][1] + cut[1][0]) / 2 : 0, gap = partly ? cut[1][0] - cut[0][1] : 0;
  T.eq("and the gap is where the pen went, within four pixels, as wide as the ring", partly && Math.abs(mid - (X + 150)) <= 4 && gap >= 14 && gap <= 34, { mid, want: X + 150, gap });
  await mode("all"); await pen.air(X + 150, yL + 26, false, 3); await sleep(150);
  await undo(); await sleep(120); await undo(); await sleep(200);          /* the cut, and the long stroke itself */
  T.eq("(setup) two Undos: the page is as before", (await ids()).length === bL.length, [(await ids()).length, bL.length]);

  T.head("a tablet that says nothing in the air (Tab S10 Ultra): only the selection tells:");
  for (let i = 0; i < 14; i++) if (!W[i] || !(await has(W[i]))) W[i] = await word(i);
  await sleep(700); await pen.seen(); await sleep(2200);        /* long enough for the page to think of typing again */
  T.eq("(setup) the pen is forgotten: his words can be marked again", await ev(cdp, `!document.body.classList.contains("penning") && getComputedStyle(document.querySelector("#body p")).userSelect === "text"`));
  r = await pen.rub(down(4)); await sleep(80);
  T.eq("the first rub already takes the word", !(await has(W[4])));
  await see("without marking a word of his, and without a menu", await pen.seen());
  await pen.rub(down(5)); await sleep(80);
  T.eq("the next one as well", !(await has(W[5])));
  const n5 = (await ids()).length, wNow = await word(4);
  T.eq("the button let go unseen, then the pen lands: it writes on that very touch", !!wNow && (await ids()).length === n5 + 1, await tool());
  await sleep(1300); await pen.rub(down(5)); await sleep(1200);
  T.eq("nothing said for a second: the pen is shown in hand again", (await tool()) === "pen", await tool());
  const n6 = (await ids()).length; r = await pen.tap(XC(6) + 50, Y(6) + 3); await sleep(80);
  T.eq("a tap with the button on a word: the word goes, and the eraser does not stay", !(await has(W[6])) && !r.shown && (await ids()).length < n6, [r, n6, (await ids()).length]);
  await sleep(1100); T.eq("(the pen is back)", (await tool()) === "pen", await tool());

  T.head("a caret left in his typed words:");
  await call(cdp, function(){ const b = document.getElementById("body"), t = b.querySelector("p").firstChild; b.setAttribute("contenteditable", "true"); document.body.classList.remove("penning"); b.focus(); getSelection().collapse(t, 5); });
  await sleep(100); await pen.seen();
  await pen.rub(down(7, 20)); await sleep(80);
  T.eq("the rub still rubs out", !(await has(W[7])));
  const mk = await pen.seen(); T.eq("no menu, and at the end nothing is marked", mk.menus === 0 && await ev(cdp, "getSelection().rangeCount === 0 || getSelection().isCollapsed"), mk);
  await sleep(1200);

  T.head("a finger's own selection is left alone:");
  await call(cdp, function(){ document.body.classList.remove("penning"); const b = document.getElementById("body"), o = { bubbles: true, pointerId: 31, pointerType: "touch", clientX: 200, clientY: 120, buttons: 1, pressure: 0.5 }; b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointercancel", Object.assign({}, o, { buttons: 0 })));
    const t = b.querySelectorAll("p")[1].firstChild; getSelection().setBaseAndExtent(t, 4, t, 8); });
  await sleep(120);
  T.eq("his marked word stays marked, and the sheet of letters steps aside for the handles", await ev(cdp, "String(getSelection())") === "own " && (await side()).off, [await ev(cdp, "String(getSelection())"), (await side()).off]);
  await call(cdp, function(){ getSelection().removeAllRanges(); }); await sleep(800); await pen.air(X + 200, Y(6) + 30, false, 3); await sleep(80);
  T.eq("and comes back with the pen", (await side()).off === false);

  T.head("across a bar that lies over the page:");
  await call(cdp, function(x, y){ const d = document.createElement("div"); d.id = "tbar"; d.textContent = "BAR"; d.style.cssText = "position:fixed;z-index:76;width:90px;height:26px;background:#eee;left:" + (x - 45) + "px;top:" + (y - 13) + "px"; document.body.appendChild(d); }, XC(8) + 50, Y(8) + STEP / 2);
  const nb = await ids(); await pen.air(XC(8) + 50, Y(8) - 26, true, 3); await pen.rub(line(XC(8) + 50, Y(8) - 24, XC(9) + 50, Y(9) + 20, 24)); await sleep(80);
  const nb2 = await ids(), gone = nb.filter(k => nb2.indexOf(k) < 0);
  T.eq("both words go, and nothing anywhere else", gone.length === 2 && gone.indexOf(W[8]) >= 0 && gone.indexOf(W[9]) >= 0, gone.map(k => W.indexOf(k)));
  /* landing on the bar itself: nothing to rub there, and nothing may go wrong elsewhere */
  await pen.air(XC(8) + 50, Y(8) + STEP / 2, true, 3); const nb3 = await ids(); await pen.rub(line(XC(8) + 40, Y(8) + STEP / 2, XC(8) + 62, Y(8) + STEP / 2 + 4, 10)); await sleep(80);
  T.eq("a rub on the bar itself takes nothing", (await ids()).length === nb3.length, [nb3.length, (await ids()).length]);
  await ev(cdp, `document.getElementById("tbar").remove()`); await pen.air(XC(9) + 50, Y(9) + 30, false, 3); await sleep(200);

  T.head("resting the nib, without the button:");
  const fire = (type, x, y, p) => call(cdp, function(type, x, y, p){ const t = document.elementFromPoint(x, y); t.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 70, pointerType: "pen", isPrimary: true, clientX: x, clientY: y, button: type === "pointermove" ? -1 : 0, buttons: type === "pointerup" ? 0 : 1, pressure: p })); return true; }, type, x, y, p == null ? 0.4 : p);
  /* a hand held as still as a hand can: a few tenths of a pixel, all the time */
  const rest = async (x, y, ms) => { await fire("pointerdown", x, y); const t0 = Date.now(); let k = 0; while (Date.now() - t0 < ms){ k++; await fire("pointermove", x + 0.45 * Math.sin(k * 1.9), y + 0.45 * Math.cos(k * 2.7)); await sleep(9); } };
  for (const i of [10, 11, 12]) if (!(await has(W[i]))) W[i] = await word(i);
  await sleep(700);
  await rest(XC(10) + 50, Y(10) + 1, 900);
  T.eq("held still by a real, trembling hand: it becomes the eraser", (await tool()) === "eraser", await tool());
  T.eq("the word under it is still there", await has(W[10]));
  const nr = (await ids()).length; await fire("pointerup", XC(10) + 50, Y(10) + 1, 0); await sleep(120);
  T.eq("lifted without moving: the pen is back, nothing is rubbed out, no dot is left", (await tool()) === "pen" && await has(W[10]) && (await ids()).length === nr, await tool());
  await sleep(500);
  await rest(XC(10) + 50, Y(10) + 1, 900); for (let k = 1; k <= 10; k++){ await fire("pointermove", XC(10) + 50 + k * 2, Y(10) + 1 + (k % 2)); await sleep(9); }
  T.eq("and as soon as it moves, the word goes", !(await has(W[10])));
  await fire("pointerup", XC(10) + 72, Y(10) + 1, 0); await sleep(500);
  const ns = await ids(); await fire("pointerdown", X + 330 < box.r ? XC(12) - 40 : X, Y(12) + 26); const cx = XC(12) - 40, cy = Y(12) + 26;
  for (let k = 1; k <= 90; k++){ const a = k / 90 * 2 * Math.PI; await fire("pointermove", cx + 5.5 * (1 - Math.cos(a)), cy + 5.5 * Math.sin(a)); await sleep(9); }
  T.eq("a small letter written slowly is not a rest", (await tool()) === "pen", await tool());
  await fire("pointerup", cx, cy, 0); await sleep(100);
  T.eq("and it stands on the page", (await ids()).length === ns.length + 1);

  T.head("press on, press off (Settings):");
  await call(cdp, function(){ const s = document.getElementById("setPenBtnMode"); s.value = "toggle"; s.dispatchEvent(new Event("change", { bubbles: true })); });
  await sleep(700); if (!(await has(W[11]))) W[11] = await word(11); if (!(await has(W[12]))) W[12] = await word(12); await sleep(700);
  await pen.air(XC(11) + 50, Y(11) - 26, true, 6); await sleep(80); await pen.air(XC(11) + 50, Y(11) - 26, false, 3); await sleep(60);
  T.eq("one press in the air: the eraser, and it stays after letting go", (await tool()) === "eraser", await tool());
  await penStroke(cdp, down(11), { stepMs: 8 }); await sleep(80);
  T.eq("it rubs out without the button", !(await has(W[11])));
  await sleep(700); await pen.air(XC(12) + 50, Y(12) - 26, true, 6); await sleep(80); await pen.air(XC(12) + 50, Y(12) - 26, false, 3); await sleep(60);
  T.eq("the next press: the pen", (await tool()) === "pen", await tool());
  await sleep(700); await pen.air(XC(12) + 50, Y(12) - 26, true, 6); await sleep(80); await pen.rub(down(12)); await pen.air(XC(12) + 50, Y(12) + 26, false, 3); await sleep(80);
  T.eq("pressed, and rubbed without letting go: it rubs out, and stays the eraser", !(await has(W[12])) && (await tool()) === "eraser", await tool());
  await sleep(700); await call(cdp, function(){ const s = document.getElementById("setPenBtnMode"); s.value = "hold"; s.dispatchEvent(new Event("change", { bubbles: true })); });
  if ((await tool()) !== "pen"){ await click("tool_pen"); await sleep(200); }        /* a tap on the pen already in hand opens its panel */

  T.head("on a short note or working sheet:");
  await click("pracBtn"); await sleep(1200);
  const sb = await call(cdp, function(){ const r = document.getElementById("pracPaper").getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height, shown: !document.getElementById("pracSheet").hidden }; });
  await pen.air(sb.l + 120, sb.t + 60, false, 3); await sleep(900);
  await penStroke(cdp, line(sb.l + 110, sb.t + 90, sb.l + 220, sb.t + 92, 10), { stepMs: 6 }); await sleep(150);
  const k1 = await call(cdp, function(){ return window.MarginDiag.sheet().strokes; });
  await sleep(600); await pen.air(sb.l + 160, sb.t + 60, true, 3); await pen.rub(line(sb.l + 160, sb.t + 66, sb.l + 162, sb.t + 116, 14)); await sleep(100);
  const k2 = await call(cdp, function(){ return window.MarginDiag.sheet().strokes; });
  T.eq("the stroke on the sheet goes", sb.shown && k1 === 1 && k2 === 0, [sb.shown, k1, k2]);
  await pen.air(sb.l + 160, sb.t + 130, false, 3); await sleep(200); await click("pracClose"); await sleep(700);

  T.head("nobody else ever meets the sheet of letters:");
  const met = await call(cdp, function(){ const p = document.getElementById("paper").getBoundingClientRect(); let n = 0, all = 0; for (let y = p.top + 5; y < p.bottom; y += 41) for (let x = p.left + 5; x < p.right; x += 37){ all++; const e = document.elementFromPoint(x, y); if (e && e.closest("[data-pengrid]")) n++; } return [n, all]; });
  T.eq("an ordinary look at the page finds it nowhere", met[0] === 0 && met[1] > 300, met);
  /* the one public look that ignores clips, as Chrome's selection does: is a thing under the sheet seen as covered? */
  const seen = await call(cdp, async function(){ const wrap = document.getElementById("paper").parentNode, box = wrap.querySelector("[data-pengrid]"); const t = document.createElement("div"); t.style.cssText = "position:absolute;left:300px;top:300px;width:60px;height:40px;z-index:6;background:#fff"; wrap.appendChild(t);
    const look = () => new Promise(r => { const io = new IntersectionObserver(es => { io.disconnect(); r(es[es.length - 1].isVisible); }, { trackVisibility: true, delay: 100 }); setTimeout(() => io.observe(t), 150); });
    box.style.opacity = "1"; const withIt = await look(); box.style.display = "none"; const without = await look(); box.style.display = ""; box.style.opacity = ""; t.remove(); return { withIt, without }; });
  T.eq("a look that ignores clips finds it right there", seen.withIt === false && seen.without === true, seen);
  const w1 = await side(); T.eq("it covers the whole page area, and its letters are measured", w1 && w1.sheets.note.cols * w1.sheets.note.cw >= w1.sheets.note.W && w1.sheets.note.rows * w1.sheets.note.lh >= w1.sheets.note.H && Math.abs(w1.sheets.note.cw - 6) < 0.4, w1 && w1.sheets.note);
  T.eq("and it never had to be opened", w1 && !w1.open && !w1.up, w1);

  T.head("a Chrome that minds the clip after all: the sheet is laid open while the button is down:");
  await sleep(1200); await openNote(cdp, fx, 2); await pen.minds(true);          /* the app opened anew: what it has learnt about this Chrome is forgotten, what it has kept is not */
  await pen.air(X + 300, Y(3), false, 2); await sleep(900);
  for (const i of [0, 1, 2, 3]) if (!(await has(W[i]))) W[i] = await word(i);
  await sleep(700); await pen.seen();
  await pen.air(XC(0) + 50, Y(0) - 26, true, 3); await pen.rub(down(0, 24)); await pen.air(XC(0) + 50, Y(0) + 26, false, 3); await sleep(500);
  const w2 = await side(); T.eq("it finds that out on the first rub", w2 && w2.open, w2 && w2.count);
  await pen.air(XC(1) + 50, Y(1) - 26, true, 3); await pen.rub(down(1)); await sleep(80);
  T.eq("from then on: hold and rub, the word goes", !(await has(W[1])));
  T.eq("with the ring under the pen in the air", await (async () => { await pen.air(XC(2) + 50, Y(2) - 26, true, 3); return ev(cdp, `(function(){ var r = document.getElementById("hoverNib").getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - ${XC(2) + 50}) < 6 && Math.abs(r.top + r.height / 2 - ${Y(2) - 26}) < 6; })()`); })());
  const nPass = (await ids()).length, wave = line(XC(2) + 50, Y(2) + 28, XC(2) + 140, Y(2) + 28, 18).map(([x, y], k) => [x, y + 7 * Math.sin(k)]);
  await penStroke(cdp, wave, { stepMs: 8 }); await sleep(120);
  const last = await call(cdp, function(){ const s = window.MarginDiag.strokes().pop(), sh = document.getElementById("body").closest(".sheet").getBoundingClientRect(), z = window.MarginDiag.zoom().z, inset = window.MarginDiag.inkInset(); if (!s) return null; const xs = s.pts.filter((_, i) => i % 3 === 0).map(v => sh.left + (v - inset) * z); return [Math.round(xs[0]), Math.round(xs[xs.length - 1]), xs.length]; });
  T.eq("let go unseen, and the pen lands on the open sheet: the page gets that touch whole", (await ids()).length === nPass + 1 && last && Math.abs(last[0] - wave[0][0]) <= 2 && Math.abs(last[1] - wave[18][0]) <= 2 && last[2] >= 8, [nPass, (await ids()).length, last, wave[0], wave[18]]);
  const w3 = await side(); T.eq("and the sheet is gone from the way", w3 && !w3.up);
  await sleep(1200); await openNote(cdp, fx, 2); await pen.minds(false); await pen.air(X + 300, Y(3), false, 2); await sleep(900);
  T.eq("(setup) opened anew, it still lies open: that was kept", (await side()).open);
  for (const i of [1, 3]) if (!(await has(W[i]))) W[i] = await word(i); await sleep(700);
  await pen.air(XC(1) + 50, Y(1) - 26, true, 3); await pen.rub(down(1, 20)); await pen.air(XC(1) + 50, Y(1) + 26, false, 3); await sleep(80);
  T.eq("Chrome changes its mind: the app notices during one rub, and that rub works", !(await has(W[1])) && !(await side()).open, await side());
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); }
/* anywhere else there is no such Chrome, and no such sheet */
const pc = await openTab({ width: 876, height: 1300, dpr: 1 });
try {
  T.head("who had the makeshift gets the real thing, once:");
  const mode = () => call(pc.cdp, async () => { const c = await MarginCore.getMeta("cfg", {}); return [c.penBtnMode, c.penButtonErase, c.cfgRev >= 4]; }), again = async () => { await pc.cdp.send("Page.reload"); await sleep(2500); };
  await call(pc.cdp, async () => { const c = await MarginCore.getMeta("cfg", {}) || {}; c.penBtnMode = "toggle"; c.penButtonErase = false; c.cfgRev = 3; await MarginCore.setMeta("cfg", c); }); await again(); const m1 = await mode();
  T.eq("\u201cpress on, press off\u201d and \u201coff\u201d become \u201cwhile it is held\u201d", m1.join() === "hold,true,true", m1);
  await call(pc.cdp, () => { const e = document.getElementById("setPenBtnMode"); e.value = "toggle"; e.dispatchEvent(new Event("change", { bubbles: true })); }); await sleep(500); await again(); const m2 = await mode();
  T.eq("chosen again after that, it stays chosen", m2.join() === "toggle,true,true", m2);
  await call(pc.cdp, () => { const e = document.getElementById("setPenBtnMode"); e.value = "hold"; e.dispatchEvent(new Event("change", { bubbles: true })); }); await sleep(400);

  T.head("on the laptop:");
  const fx = await makeFixture(pc.cdp, { pages: 2, lines: 6 }); await openNote(pc.cdp, fx, 1);
  for (let k = 0; k < 4; k++){ await pc.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 400 + k, y: 700, pointerType: "pen", buttons: 0 }); await sleep(20); }
  await penStroke(pc.cdp, line(300, 700, 400, 702, 8)); await sleep(900);
  T.eq("no sheet of letters is made", await ev(pc.cdp, `document.querySelectorAll("[data-pengrid]").length === 0`));
} catch (e) { T.eq("the laptop part ran to the end", false, String(e && e.stack || e)); }
finally { await pc.close(); T.done(); }
