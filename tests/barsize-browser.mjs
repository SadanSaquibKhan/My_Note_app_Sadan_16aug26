/* The open notebooks behind one button, both floating bars pulled to size, one lasso (b234).
   His seventh, eighth and ninth change, 29 Dec 2026: "when I open multiple notebooks, it is very cluttered … because there is very little space",
   "I should be able to change the size of both of these", "a single lasso icon, and when I click it the options".
   Run: node tests/browser-run.mjs barsize */
import { openTab, openNote, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, up = W < 1100, tab = await openTab({ width: W, height: H, dpr: 1, bars: true }), cdp = tab.cdp;
const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
const box = sel => call(cdp, function(sel){ const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height } : null; }, sel);
const tap = async sel => { const b = await box(sel); if (!b) return false; await touch("touchStart", [{ x: b.x, y: b.y, id: 1 }]); await sleep(50); await touch("touchEnd", []); await sleep(450); return true; };
const pull = async (sel, dx, dy) => { const b = await box(sel); await touch("touchStart", [{ x: b.x, y: b.y, id: 1 }]); for (let i = 1; i <= 14; i++){ await touch("touchMove", [{ x: b.x + dx * i / 14, y: b.y + dy * i / 14, id: 1 }]); await sleep(14); } const g = await box(sel); await touch("touchEnd", []); await sleep(500); return { from: b, held: g }; };
const cfgOf = k => call(cdp, async function(k){ const c = await MarginCore.getMeta("cfg", {}); return c[k]; }, k);
/* start again on the same page, with the lists folded away: that is when the favourites bar is up */
const again = async q => { await openNote(cdp, { nbId: q.nb, pages: [{ id: q.p }] }, 0, { immerse: false }); await sleep(600); if (!(await box("#favBar"))) await ev(cdp, `document.getElementById("focusBtn").click()`); await sleep(600); };
const here = () => ev(cdp, `document.getElementById("body").dataset.noteId`);
try {
  const ids = await call(cdp, async function(){ const C = MarginCore, out = []; for (const [n, c] of [["Nb1 gh tab", "slate"], ["Nb2 signals and systems", "green"], ["Notes of the week", "amber"], ["Margin changes", "blue"]]){ const nb = await C.createNotebook(n, c), p = (await C.notesIn(nb.id))[0]; await C.saveNote(p.id, { title: "S1P1", html: "<p>some words</p>" }); out.push({ nb: nb.id, p: p.id, n }); } return out; });
  for (const q of ids){ await ev(cdp, `location.hash = "#/nb/${q.nb}/note/${q.p}"`); await sleep(800); }
  await openNote(cdp, { nbId: ids[1].nb, pages: [{ id: ids[1].p }] }, 0, { immerse: false }); await sleep(700);
  await call(cdp, function(){ if (document.getElementById("chromeTabs").hidden) document.getElementById("jumpTabs").click(); }); await sleep(500);
  T.head("four notebooks are open:");
  const pill = await box("#nbPill"), tabs = await box("#chromeStrip .chrometab");
  if (up){
    T.eq("one button instead of four stumps of names", !!pill && !tabs, [pill, tabs]);
    T.eq("it says which notebook this is, and how many are open", await ev(cdp, `document.getElementById("nbPillName").textContent + "|" + document.getElementById("nbPillN").textContent`) === "Nb2 signals and systems|4");
    const cut = await call(cdp, function(){ return [...document.querySelectorAll(".m5top > *, .m5top .top > *")].filter(e => e.offsetWidth && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.id || e.className); }); T.eq("nothing in the top row is pushed off the screen", !cut.length, cut);
  } else T.eq("held sideways there is room: the tabs stay tabs", !pill && !!tabs, [pill, tabs]);
  const from = up ? "#nbPill" : "#jumpOpen";
  await tap(from); const list = await call(cdp, function(){ const m = document.getElementById("m5Menu"); return m.hidden ? null : [...m.querySelectorAll(".nbrows > div")].map(d => [d.querySelector("b").textContent, d.querySelector("small").textContent, d.classList.contains("on"), Math.round(d.getBoundingClientRect().height)]); });
  T.eq("a tap: all four, each with its last page, this one marked", list && list.length === 4 && list[1][2] && list[1][1] === "You are here" && /S1P1/.test(list[0][1]), list); T.eq("rows a finger can hit", list && list.every(r => r[3] >= 48), list);
  await tap("#m5Menu .nbrows > div:nth-child(3) .nbgo"); await sleep(700); T.eq("a tap on one goes there, and the list is gone", (await here()) === ids[2].p && await ev(cdp, `document.getElementById("m5Menu").hidden`), await here());
  if (up) T.eq("the button follows", await ev(cdp, `document.getElementById("nbPillName").textContent`) === "Notes of the week");
  await tap(from); await tap("#m5Menu .nbrows > div:nth-child(1) .nbout"); const l3 = await call(cdp, function(){ const m = document.getElementById("m5Menu"); return m.hidden ? null : m.querySelectorAll(".nbrows > div").length; }); T.eq("closed with its cross: three are left, and the list stays open", l3 === 3 && (await here()) === ids[2].p, l3);
  T.eq("closing it did not delete it", await call(cdp, async function(id){ return !!(await MarginCore.notesIn(id)).length; }, ids[0].nb));
  await touch("touchStart", [{ x: W * .6, y: H * .8, id: 1 }]); await touch("touchEnd", []); await sleep(400); T.eq("a tap elsewhere closes the list", await ev(cdp, `document.getElementById("m5Menu").hidden`));
  T.head("the round buttons of the shortcuts bar:");
  for (const q of [ids[0], ids[1], ids[2]]){ await ev(cdp, `location.hash = "#/nb/${q.nb}/note/${q.p}"`); await sleep(700); }
  const marks = await call(cdp, function(){ return [0, 1, 2].map(i => document.getElementById("jumpNb" + i)).filter(b => !b.hidden).map(b => [b.textContent, b.title]); });
  T.eq("three that begin with N are told apart", marks.length === 3 && new Set(marks.map(m => m[0])).size === 3 && marks.every(m => m[0].length <= 3), marks);
  T.head("the bars are pulled to size:");
  for (const [bar, grip, key, first] of [["#jumpBar", "#jumpSizeGrip", "jumpSize", "#jumpHome"], ["#favBar", "#favSizeGrip", "favSize", "#favBar [data-fav]"]]){
    if (!(await box(bar))){ T.eq(bar + " is on the screen", false); continue; }
    const b0 = await box(bar), k0 = await box(first), w = await pull(grip, 0, 110), b1 = await box(bar), k1 = await box(first);
    T.eq(`${bar}: pulled down, larger, and its end stays at the finger`, b1.h > b0.h + 60 && k1.w > k0.w + 4 && Math.abs(w.held.y - (w.from.y + 110)) < 30, [b0, b1, w]);
    T.eq(`${bar}: still wholly on the screen`, b1.l >= 0 && b1.t >= 0 && b1.r <= W + .5 && b1.b <= H + .5, b1);
    await pull(grip, 0, -200); const b2 = await box(bar), k2 = await box(first); T.eq(`${bar}: pushed up, smaller, never too small to hit with the pen`, b2.h < b1.h - 100 && k2.w < k1.w && k2.w >= 20, [b2, k2]);
    T.eq(`${bar}: kept in the settings`, Math.abs((await cfgOf(key)) - k2.w) < 1.5, [await cfgOf(key), k2.w]);
    await tap(grip); const b3a = await box(grip); await touch("touchStart", [{ x: b3a.x, y: b3a.y, id: 1 }]); await sleep(40); await touch("touchEnd", []); await sleep(120); const b3b = await box(grip); await touch("touchStart", [{ x: b3b.x, y: b3b.y, id: 1 }]); await sleep(40); await touch("touchEnd", []); await sleep(400);
    T.eq(`${bar}: two taps, the usual size again`, (await cfgOf(key)) === 42, await cfgOf(key));
  }
  T.eq("they do not lie on one another", await call(cdp, function(){ const a = document.getElementById("favBar").getBoundingClientRect(), b = document.getElementById("jumpBar").getBoundingClientRect(); return !a.width || !b.width || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top; }));
  await pull("#favSizeGrip", 0, 90); await sleep(400); await again(ids[2]); const b9 = await box("#favBar [data-fav]"); T.eq("the size is there again after a restart", b9 && Math.abs(b9.w - (await cfgOf("favSize"))) < 1.5 && b9.w > 43, [b9, await cfgOf("favSize")]);
  await call(cdp, function(){ const s = document.getElementById("setFavSize"); s.value = 42; s.dispatchEvent(new Event("input")); }); await sleep(300);
  T.head("one lasso:");
  await call(cdp, async function(){ const c = await MarginCore.getMeta("cfg", {}); c.favTools = ["pen_ink", "eraser", "lasso", "lassobox", "undo"]; await MarginCore.setMeta("cfg", c); }); await again(ids[2]);
  const favs = await call(cdp, function(){ return [...document.querySelectorAll("#favBar [data-fav]")].map(b => b.dataset.fav); }); T.eq("the favourites bar has a single one, also where two had been chosen", favs.filter(k => /^lasso/.test(k)).length === 1 && favs.length === 4, favs);
  const icon = () => call(cdp, function(){ return [document.querySelector('#favBar [data-fav="lasso"]').innerHTML.includes("<rect") ? "square" : "round", getComputedStyle(document.getElementById("tool_lasso")).getPropertyValue("--ico").includes("circle cx='5' cy='16'") ? "round" : "square"]; });
  await tap('#favBar [data-fav="lasso"]'); T.eq("a tap takes it", await ev(cdp, `document.getElementById("tool_lasso").getAttribute("aria-pressed")`) === "true");
  await tap('#favBar [data-fav="lasso"]'); const pop = await call(cdp, function(){ const m = document.getElementById("favPop"); return m.hidden ? null : [...m.querySelectorAll(".m5kinds button")].map(b => [b.textContent, b.getAttribute("aria-pressed")]).concat([[m.querySelector(".m5check").textContent.trim(), m.querySelector(".m5check input").checked]]); });
  T.eq("a second tap: round or square, and whether half inside is enough", pop && pop.length === 3 && pop[0][0] === "Draw round it" && pop[1][0] === "Drag a square" && pop[1][1] === "true", pop); T.eq("both pictures show the square one", (await icon()).join() === "square,square", await icon());
  await tap("#favPop .m5kinds button:nth-child(1)"); T.eq("the round one chosen: kept, and shown on both buttons", await call(cdp, async function(){ return await MarginCore.getMeta("lassoShape", ""); }) === "free" && (await icon()).join() === "round,round", await icon());
  await call(cdp, function(){ document.querySelector("#favPop .m5check input").click(); }); await sleep(300); T.eq("only what is wholly inside: kept", (await cfgOf("lassoContain")) === "full", await cfgOf("lassoContain"));
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
