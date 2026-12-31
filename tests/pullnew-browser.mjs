/* The end of the last page, and the names of the buttons (b233).
   His sixth and eighth change, 29 Dec 2026: the page chips lay on "+ page"; pulled on past the end, a new page should come; and with the pen over an icon its
   name should appear, "very concisely" (on the laptop it did, under the S Pen it did not).
   Run: node tests/browser-run.mjs pullnew */
import { openTab, openNote, makeFixture, call, ev, sleep, touchDrag, kit } from "./_browser.mjs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, tab = await openTab({ width: W, height: H, dpr: 1, bars: true }), cdp = tab.cdp;
const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
const geo = () => call(cdp, function(){ const $ = i => document.getElementById(i), R = e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, p = $("paper"); return { hand: $("body").dataset.noteId, st: p.scrollTop, max: p.scrollHeight - p.clientHeight, sheet: R(p.querySelector(".sheet")), next: $("nextPeek").hidden ? null : R($("nextPeekPage")), pull: $("pullNew") && !$("pullNew").hidden ? { ...R($("pullNew")), say: $("pullSay").textContent } : null, paper: R(p) }; });
const pages = nb => call(cdp, async function(nb){ return (await MarginCore.notesIn(nb)).filter(n => !n.deletedAt).map(n => n.title); }, nb);
const toEnd = async () => { for (let i = 0; i < 30; i++){ await call(cdp, function(){ const p = document.getElementById("paper"); p.scrollTop += 400; }); await sleep(35); } await sleep(700); };
const drag = async (y0, y1, hold, look) => { await touch("touchStart", [{ x: W * .45, y: y0, id: 1 }]); const n = 22; for (let i = 1; i <= n; i++){ await touch("touchMove", [{ x: W * .45, y: Math.round(y0 + (y1 - y0) * i / n), id: 1 }]); await sleep(12); } await sleep(hold); const g = look ? await geo() : null; await touch("touchEnd", []); return g; };
const pen = (type, x, y, more = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, pointerType: "pen", ...more });
const tip = () => call(cdp, function(){ const t = document.getElementById("penTip"); if (t.hidden) return null; const r = t.getBoundingClientRect(); return { say: t.textContent, l: r.left, t: r.top, r: r.right, b: r.bottom }; });
const mid = sel => call(cdp, function(sel){ const e = document.querySelector(sel); if (!e || !e.offsetParent && getComputedStyle(e).position !== "fixed") return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, t: r.top, r: r.right, b: r.bottom }; }, sel);
try {
  const fx = await makeFixture(cdp, { pages: 3, lines: 4 });
  T.head("the last page pulled up past its end:");
  await openNote(cdp, fx, 2); await sleep(500); await toEnd(); let a = await geo(); T.eq("(setup) at the end of the last page", a.hand === fx.pages[2].id && a.st >= a.max - 2, a);
  let g = await drag(H * .7, H * .7 - 60, 120, true); T.eq("a little: the next sheet looks in and says how it goes on", g.pull && g.pull.h > 15 && /Pull up/.test(g.pull.say), g.pull); await sleep(700);
  T.eq("let go: it slides back, and there is no new page", (await pages(fx.nbId)).length === 3 && !(await geo()).pull, await pages(fx.nbId));
  g = await drag(H * .7, H * .7 - 230, 260, true); T.eq("farther: it says that letting go is enough", g.pull && /Let go/.test(g.pull.say), g.pull); await sleep(1500);
  const p4 = await pages(fx.nbId); g = await geo(); T.eq("let go: one new page, with the next name", p4.length === 4 && p4.includes("S1P4"), p4); T.eq("it is in hand, its head in the upper half, the last lines above it still in sight", g.hand !== fx.pages[2].id && g.sheet.t > g.paper.t + 60 && g.sheet.t < g.paper.t + g.paper.h * .5, g.sheet);
  /* (up to b249 one that began at the foot brought none either; since b250 that is how a page is made quickly: push-browser) */
  await toEnd(); await ev(cdp, `document.getElementById("paper").scrollTop -= 620`); await sleep(500); await touchDrag(cdp, { x: W * .45, y0: H * .8, y1: H * .25, steps: 7, stepMs: 8 }); await sleep(150); await touchDrag(cdp, { x: W * .45, y0: H * .8, y1: H * .25, steps: 7, stepMs: 8 }); await sleep(1300);
  T.eq("a throw that ends at the foot brings none", (await pages(fx.nbId)).length === 4, await pages(fx.nbId));
  await openNote(cdp, fx, 0); await sleep(500); await toEnd(); await openNote(cdp, fx, 0); await sleep(500); await drag(H * .8, H * .2, 250, false); await sleep(900); T.eq("nor does pulling a page that has one after it", (await pages(fx.nbId)).length === 4, await pages(fx.nbId));
  T.head("pulled, let go, and at once the pen under the page (b244):");
  { const f2 = await makeFixture(cdp, { pages: 2, lines: 4 }); await openNote(cdp, f2, 1); await sleep(500); for (let i = 0; i < 5; i++){ await ev(cdp, `document.getElementById("zoomOut").click()`); await sleep(250); } await toEnd(); await sleep(400);      /* made small, so that there is desk under the page */
    await call(cdp, function(){ window.__y = []; window.__on = true; (function f(){ if (!window.__on) return; if (document.body.classList.contains("drawing")) window.__y.push(Math.round(document.querySelector("#paper .sheet").getBoundingClientRect().top * 10) / 10); requestAnimationFrame(f); })(); });
    await drag(H * .7, H * .7 - 90, 40, false); const q = await geo(), x = Math.round(W * .4), y = Math.round(Math.min(q.paper.b - 50, q.sheet.b - 40)), P = { button: "left", buttons: 1, force: .6 };
    await pen("mouseMoved", x, y); await pen("mousePressed", x, y, { ...P, clickCount: 1 }); for (let i = 1; i <= 16; i++){ await pen("mouseMoved", x + i * 6, y + (i % 5) * 3, P); await sleep(12); } await pen("mouseReleased", x + 96, y + 3, { ...P, buttons: 0, clickCount: 1 });
    const ys = await ev(cdp, "window.__on = false, window.__y"), slip = Math.max(...ys) - Math.min(...ys); T.eq("the page stands still under the nib while the new page comes (" + slip.toFixed(1) + " points)", ys.length > 5 && slip < 2, ys); await sleep(1500);
    const got = await call(cdp, async function(nb){ const l = (await MarginCore.notesIn(nb)).filter(n => !n.deletedAt), out = []; for (const n of l){ const a = await MarginCore.getPageInk(n.id); out.push([n.title, ((a && a.strokes) || []).length]); } return out; }, f2.nbId); const desk = q.paper.b - q.sheet.b > 160;      /* no desk under the page (a low screen; since b250 any page made small): the pen writes on the page itself, and the stroke has to be kept there */
    T.eq(desk ? "the stroke is on the new page" : "the stroke is kept, on the page itself", desk ? got.length === 3 && got.some(g => g[1] === 1) : got.some(g => g[1] === 63), [got, q, y]);      /* (the pages of the fixture have 62 strokes) */ }
  T.head("the corner at the end of the last page:");
  await openNote(cdp, fx, 2, { immerse: false }); await sleep(500); await toEnd(); await sleep(500);
  const over = (a, b) => a && b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b, c1 = await mid("#secChip"), c2 = await mid("#bookChip"), e = await mid("#endInsert");
  T.eq("\u201c+ page\u201d is there and neither chip lies on it", !!e && !over(c1, e) && !over(c2, e), [c1, c2, e]);
  await ev(cdp, `document.getElementById("immerseBtn").click()`); await sleep(600); const o = await mid("#immerseOut"), d1 = await mid("#secChip"), d2 = await mid("#bookChip"); T.eq("nor on the button that brings the bars back", !!o && !over(d1, o) && !over(d2, o), [d1, d2, o]);
  await ev(cdp, `document.getElementById("immerseOut").click()`); await sleep(600);
  T.head("the names of the buttons, under the pen:");
  for (const [sel, name] of [["#sumBtn", "Short notes"], ["#gUndo", "Undo"], ["#jumpHome", "Home"], ["#jumpFull", "Full screen"]]){
    const b = await mid(sel); if (!b){ T.eq(name + " is on the screen", false); continue; } await pen("mouseMoved", W * .4, H * .6); await sleep(500); await pen("mouseMoved", b.x - 4, b.y); await sleep(60); await pen("mouseMoved", b.x, b.y + 1); await sleep(520); const t = await tip();
    T.eq(`${name}: nothing but the name, within half a second, not on the button itself`, t && t.say === name && !over(t, b), [t, b]); }
  let b = await mid("#switchBtn"); await pen("mouseMoved", W * .4, H * .6); await sleep(400); await pen("mouseMoved", b.x, b.y); await sleep(120); await call(cdp, function(){ document.dispatchEvent(new PointerEvent("pointerout", { pointerType: "pen", bubbles: true, relatedTarget: null })); }); await sleep(120); await pen("mouseMoved", b.x + 2, b.y); await sleep(420);
  T.eq("a pen that is reported gone for a moment does not stop it", (await tip() || {}).say === "Go to any page", await tip());
  await pen("mouseMoved", W * .4, H * .6); await sleep(400); T.eq("away from it: the name goes", await tip() === null, await tip());
  const all = await call(cdp, function(){ return [...document.querySelectorAll(".m5top button, .m5tools button, .jumpbar button, .favbar button")].filter(e => e.offsetParent || getComputedStyle(e).position === "fixed").map(e => [e.id || e.className, e.getAttribute("title") || e.getAttribute("data-help") || e.getAttribute("aria-label") || ""]); });
  let long = []; for (const [id] of all.slice(0, 40)){ if (!id || /\s/.test(id) || !/^[a-zA-Z_]\w*$/.test(id)) continue; const q = await mid("#" + id); if (!q || q.t < 0 || q.b > H) continue; await pen("mouseMoved", W * .4, H * .6); await sleep(60); await pen("mouseMoved", q.x, q.y); await sleep(430); const t = await tip(); if (t && t.say.length > 30) long.push([id, t.say]); }
  T.eq("no name is longer than thirty letters", !long.length, long);
  T.head("a button held down says its name and is not pressed:");
  b = await mid("#jumpPage"); const was = await ev(cdp, `document.body.dataset.immerse || ""`); await touch("touchStart", [{ x: b.x, y: b.y, id: 1 }]); await sleep(800); const t = await tip(); await touch("touchEnd", []); await sleep(500);
  T.eq("held with a finger", t && t.say === "Only the page" && (await ev(cdp, `document.body.dataset.immerse || ""`)) === was, [t, was, await ev(cdp, `document.body.dataset.immerse || ""`)]); await sleep(1000);
  await touch("touchStart", [{ x: b.x, y: b.y, id: 1 }]); await sleep(60); await touch("touchEnd", []); await sleep(500); T.eq("and a tap still presses it", (await ev(cdp, `document.body.dataset.immerse || ""`)) !== was);
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
