/* Two taps of the pen: a window at the nib (b246).

   His change 21, 29 Dec 2026: "When I double tap the screen with my pen nib, then I should get a pop-up near the pen nib ... go back to the last tool ...
   I don't want to move my pen to the edge of the screen to select a different pen."
   Run: node tests/browser-run.mjs nibpal */
import { openTab, makeFixture, openNote, touchDrag, call, ev, sleep, kit } from "./_browser.mjs";
import { writeFileSync } from "node:fs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, tab = await openTab({ width: W, height: H, dpr: 1, bars: true }), cdp = tab.cdp, SHOT = process.env.MARGIN_SHOT;
const snap = async n => { if (SHOT) writeFileSync(`${SHOT}/nib_${n}.png`, Buffer.from((await cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64")); };
await ev(cdp, `window.__errs = []; addEventListener("error", e => __errs.push(e.message)); addEventListener("unhandledrejection", e => __errs.push("promise: " + (e.reason && e.reason.message || e.reason))); 1`);
const pen = (type, x, y, o = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, pointerType: "pen", button: "none", buttons: 0, ...o }), P = { button: "left", buttons: 1, force: .5, clickCount: 1 };
const tap = async (x, y) => { await pen("mouseMoved", x, y); await pen("mousePressed", x, y, P); await sleep(45); await pen("mouseReleased", x, y, { ...P, buttons: 0 }); };
const taps = async (x, y, n = 2, off = 1) => { for (let i = 0; i < n; i++){ await tap(x + (i % 2) * off, y); await sleep(90); } await sleep(160); };
const stroke = async (x, y, w = 120) => { await pen("mouseMoved", x, y); await pen("mousePressed", x, y, P); for (let i = 1; i <= 14; i++){ await pen("mouseMoved", x + w * i / 14, y + (i % 4) * 3, { button: "left", buttons: 1, force: .5 }); await sleep(9); } await pen("mouseReleased", x + w, y, { ...P, buttons: 0 }); await sleep(200); };
const pal = () => call(cdp, () => { const e = document.getElementById("nibPal"); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(), l = e.querySelector(".nklast").getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, cx: l.left + l.width / 2, cy: l.top + l.height / 2, last: e.querySelector(".nklast").title, items: [...e.querySelectorAll(".nkb")].map(b => b.title), on: [...e.querySelectorAll('.nkb[aria-pressed="true"]')].map(b => b.title) }; });
const pick = words => call(cdp, w => { const b = [...document.querySelectorAll("#nibPal .nkb")].filter(x => x.title.indexOf(w) === 0)[0]; if (!b) return false; b.click(); return true; }, words);
const tool = () => call(cdp, () => (document.querySelector('[id^="tool_"][aria-pressed="true"]') || {}).id || "");
const mine = () => call(cdp, () => { const b = document.querySelector('#favBar [data-pen][aria-pressed="true"]') || document.querySelector('.m5fav[data-pen][aria-pressed="true"]'); return b ? Number(b.dataset.pen) : -1; });
const strokes = id => call(cdp, async id => { await new Promise(r => setTimeout(r, 900)); const a = await MarginCore.getPageInk(id); return ((a && a.strokes) || []).map(s => s.pts.length / 3); }, id);
const clean = async () => { await ev(cdp, `document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))`); await sleep(120); };
try {
  const fx = await makeFixture(cdp, { pages: 3, lines: 6 }), id = fx.pages[1].id;
  await call(cdp, async ids => { for (const i of ids){ const k = await MarginCore.getPageInk(i, { create: true }); await MarginCore.saveAsset(k.id, { strokes: [] }); } }, fx.pages.map(p => p.id));
  await openNote(cdp, fx, 1); await sleep(600); const X = Math.round(W * .5), Y = Math.round(H * .6);
  const pens = await ev(cdp, `document.querySelectorAll("#favBar [data-pen]").length`); await ev(cdp, `document.querySelectorAll("#favBar [data-pen]")[1].click()`); await sleep(120);

  T.head("two taps with a pen:");
  await taps(X, Y); let p = await pal(); T.eq("a window comes, with the last tool right under the nib", p && Math.abs(p.cx - X) < 4 && Math.abs(p.cy - Y) < 4, [p, X, Y]);
  T.eq("it is whole on the screen; it has all his pens, Undo, Redo, eraser, lasso, type here", p && p.l >= 0 && p.t >= 0 && p.r <= W && p.b <= H && p.items.length >= pens + 7 && ["Undo", "Redo", "Eraser", "Lasso", "Type here"].every(w => p.items.some(i => i.indexOf(w) === 0)), p); await snap("1");
  T.eq("the pen in hand is marked", p && p.on.length === 1, p && p.on);
  await tap(X, Y); await sleep(300); T.eq("a third tap at the same place: the pen he had before is back, and the window is gone", (await mine()) === 0 && !(await pal()), [await mine(), await pal()]);
  T.eq("the taps left nothing on the page", (await strokes(id)).length === 0, await strokes(id));
  await taps(X, Y, 3); T.eq("three taps once more: the other pen again", (await mine()) === 1, await mine());

  T.head("from the lasso back to the pen (his example):");
  await ev(cdp, `document.querySelector('#favBar [data-fav="lasso"]').click()`); await sleep(150); await taps(X, Y); p = await pal(); T.eq("with the lasso it comes too, and names the pen", p && /^Back to: /.test(p.last) && !/Lasso|Eraser/.test(p.last), p); await snap("2");
  await tap(X, Y); await sleep(300); T.eq("the third tap: the pen", (await mine()) === 1 && (await tool()) !== "tool_lasso", [await mine(), await tool()]);
  await taps(X, Y); await pick("Back to"); await sleep(200); T.eq("and the lasso is what one goes back to from there", (await tool()) === "tool_lasso", await tool()); await taps(X, Y, 3); await sleep(150);

  T.head("dots that were meant:");
  await tap(X - 160, Y - 200); await sleep(110); await tap(X - 160, Y - 188); await sleep(300); T.eq("a colon (two dots, 12 points apart) opens nothing", !(await pal())); let n = await strokes(id); T.eq("and stands on the page", n.length === 2, n);
  await tap(X - 100, Y - 200); await sleep(100); await tap(X - 100, Y - 195); await sleep(200); T.eq("(setup) two dots very close open it", !!(await pal())); await stroke(X - 60, Y - 200, 90); n = await strokes(id);
  T.eq("he writes on: it is gone, the dots stay, the line is whole", !(await pal()) && n.length === 5 && Math.max(...n) > 5, n);
  await taps(X, Y); await tap(X - 200, Y + 210); await sleep(300); n = await strokes(id); T.eq("a tap beside it puts it away, and no dot is left", !(await pal()) && n.length === 5, n);
  const was = await mine(); for (let i = 0; i < 3; i++){ await tap(X + 120 + i * 6, Y - 260); await sleep(60); } await sleep(400); n = await strokes(id); T.eq("three dots set quickly, 6 points apart, are three dots; the pen stays the same", !(await pal()) && n.length === 8 && (await mine()) === was, [n, await mine(), was]);
  for (let i = 0; i < 3; i++){ await call(cdp, () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true }))); await sleep(160); } n = await strokes(id); T.eq("(setup) and Undo takes them one by one", n.length === 5, n);
  await taps(X, Y); await clean(); T.eq("Escape too", !(await pal()) && (await strokes(id)).length === 5);

  T.head("Undo from there:");
  await taps(X, Y); await pick("Undo"); await sleep(500); T.eq("one Undo takes the line, not the taps; the window stays for more", !!(await pal()) && (await strokes(id)).length === 4, await strokes(id)); await pick("Redo"); await sleep(400); T.eq("Redo brings it again", (await strokes(id)).length === 5); await clean();

  T.head("the eraser:");
  T.eq("(setup) the favourites bar has its eraser", await ev(cdp, `!!document.querySelector('#favBar [data-fav="eraser"]')`), await ev(cdp, `[document.getElementById("favBar").hidden, location.hash, [...document.querySelectorAll("#favBar button")].map(b => b.dataset.fav || b.id).join()]`));
  await ev(cdp, `document.querySelector('#favBar [data-fav="eraser"]').click()`); await sleep(150); await taps(X - 15, Y - 197); T.eq("two taps with the eraser on a line do not take it away", !!(await pal()) && (await strokes(id)).length === 5, await strokes(id)); await tap(X - 15, Y - 197); await sleep(250); T.eq("the third tap: the pen again", (await mine()) === 1, await mine());

  T.head("at the edges, and other hands:");
  let bad = []; for (const [x, y] of (W > H ? [[W * .3, H * .72], [W * .7, H * .25], [X, H - 40], [X, 80]] : [[90, H * .72], [W - 90, H * .2], [X, H - 40], [X, 60]])){ await taps(Math.round(x), Math.round(y)); p = await pal(); if (!p || p.l < 0 || p.t < 0 || p.r > W || p.b > H) bad.push([x, y, p]); await clean(); await sleep(480); } T.eq("near every edge it is whole on the screen", bad.length === 0, bad);
  await taps(X, Y); await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: X + 180, y: Y + 200, radiusX: 40, radiusY: 40 }] }); await sleep(150); T.eq("the ball of the hand on the glass does not close it", !!(await pal())); await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] }); await sleep(500);
  await touchDrag(cdp, { x: X + 200, y0: Y + 150, y1: Y - 150, steps: 14 }); await sleep(400); T.eq("a finger that scrolls does", !(await pal())); await touchDrag(cdp, { x: X + 200, y0: Y - 150, y1: Y + 150, steps: 14 }); await sleep(900);

  T.head("type here, a picture of the choice, and the setting:");
  await openNote(cdp, fx, 2); await sleep(600); await taps(X, Y); await pick("Type here"); await sleep(500); await cdp.send("Input.insertText", { text: "typed here" }); await sleep(300);
  const w = await call(cdp, () => { const r = document.createRange(), t = document.createTreeWalker(document.getElementById("body"), NodeFilter.SHOW_TEXT); let k, e = null; while ((k = t.nextNode())) if (/typed here/.test(k.nodeValue)) e = k; if (!e) return null; r.selectNodeContents(e); const b = r.getBoundingClientRect(); return { t: b.top, b: b.bottom, l: b.left }; });
  T.eq("the words stand where the nib was", w && w.t < Y + 40 && w.b > Y - 40 && (W > H || Math.abs(w.l - X) < 40),      /* (on a wide screen a typed line stands there already, and the words go into it) */
    [w, X, Y]); await ev(cdp, `document.querySelector("#favBar [data-pen]").click()`); await sleep(200);
  await taps(X, Y + 90); await pick("Choose what"); await sleep(250); T.eq("the dots open the choice of what is in there", await ev(cdp, `!document.getElementById("m5Menu").hidden && document.querySelectorAll("#m5Menu .favtile").length > 5`)); await ev(cdp, `document.body.click()`); await clean();
  await ev(cdp, `(function(){ const s = document.getElementById("setPenTwice"); s.value = "eraser"; s.dispatchEvent(new Event("change")); })()`); await taps(X, Y + 160); T.eq("set to the eraser: two taps turn it on, as they could before", !(await pal()) && (await tool()) === "tool_eraser", await tool()); await taps(X, Y + 160);
  await ev(cdp, `(function(){ const s = document.getElementById("setPenTwice"); s.value = "none"; s.dispatchEvent(new Event("change")); })()`); await ev(cdp, `document.querySelector("#favBar [data-pen]").click()`); await taps(X, Y + 160); T.eq("set to nothing: two dots", !(await pal())); await ev(cdp, `(function(){ const s = document.getElementById("setPenTwice"); s.value = "window"; s.dispatchEvent(new Event("change")); })()`);

  T.head("on a short note:");
  await sleep(500);      /* the choice "window" has to reach the storage before the page is loaded anew: without this wait "nothing" was still set now and then, and the two taps rightly opened nothing (10-7) */
  await openNote(cdp, fx, 0, { immerse: false }); await sleep(500); await ev(cdp, `document.getElementById("sumBtn").click()`); await sleep(1400); const sh = await call(cdp, () => { const r = document.getElementById("pracPaper").getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), w: r.width }; });
  await ev(cdp, `(document.querySelectorAll("#favBar [data-pen]")[1] || document.querySelector('.m5fav[data-pen="1"]')).click()`); await sleep(150); await taps(sh.x, sh.y); p = await pal(); T.eq("it comes there too", !!p && p.l >= 0 && p.r <= W, p); await tap(sh.x, sh.y); await sleep(300); T.eq("and the third tap works", (await mine()) !== 1 && !(await pal()), await mine()); await snap("3");
  T.head("the app is busy while he taps (10-7):");
  { await openNote(cdp, fx, 2); await sleep(1500);
    await ev(cdp, `window.__slow = 1; window.addEventListener("pointerdown", function(){ if (window.__slow-- > 0){ const t = performance.now(); while (performance.now() - t < 600); } }); 0`);
    /* the pen does not wait for the app: all four are sent without looking at the answers */
    T.eq("(setup) the nib is over the page", await ev(cdp, `!!document.elementFromPoint(${X}, ${Y + 40}).closest("#paper")`), await ev(cdp, `(e => e.id || e.className)(document.elementFromPoint(${X}, ${Y + 40}))`));
    const t0 = Date.now() / 1000, at = (type, t, more) => cdp.send("Input.dispatchMouseEvent", { type, x: X, y: Y + 40, pointerType: "pen", timestamp: t0 + t, ...more });
    await pen("mouseMoved", X, Y + 40); await Promise.all([at("mousePressed", 0, P), at("mouseReleased", .05, { ...P, buttons: 0 }), at("mousePressed", .2, P), at("mouseReleased", .25, { ...P, buttons: 0 })]); await sleep(900);
    T.eq("two quick taps open the window all the same", !!(await pal())); await clean(); }
  const errs = await ev(cdp, "(window.__errs || []).slice(0, 3)"); T.eq("no error on the way", errs.length === 0, errs);
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e)); }
finally { await tab.close(); }
T.done();
