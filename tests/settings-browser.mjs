/* Settings (b215): a short first page, every row opens its own page.

   Measured on b214 upright (779 x 1244): one list, 8,440 px long with everything open (eight screens), 170 controls,
   1,593 words; opened from the top bar the line at its foot said "No changes yet" whatever you changed, and
   Undo stayed grey. The user: "proper organization of those settings", "a count like 3 settings changed + undo".

   Everything is asked of the screen and of what is stored, with real taps.
   Run: node tests/browser-run.mjs settings */
import { openTab, makeFixture, openNote, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const SIZES = process.env.MARGIN_W ? [[+process.env.MARGIN_W, +process.env.MARGIN_H]] : [[779, 1244], [1244, 779]];
const mouse = (cdp, type, x, y, o = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !o.buttons ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1, ...o });
/* the middle of something that can be seen; brought into view first, as a hand would scroll to it */
const at = (cdp, css) => call(cdp, function(css){ const all = [...document.querySelectorAll(css)]; const e = all.find(e => e.getBoundingClientRect().width > 0); if (!e) return null;
  const box = e.closest(".sxview, .sxfront, .dlg-body"); let r = e.getBoundingClientRect(); if (box){ const b = box.getBoundingClientRect(); if (r.top < b.top || r.bottom > b.bottom){ e.scrollIntoView({ block: "center" }); r = e.getBoundingClientRect(); } }
  return [r.left + r.width / 2, r.top + r.height / 2]; }, css);
const tap = async (cdp, css) => { const p = await at(cdp, css); if (!p) return false; await mouse(cdp, "mouseMoved", p[0], p[1]); await mouse(cdp, "mousePressed", p[0], p[1], { buttons: 1 }); await sleep(20); await mouse(cdp, "mouseReleased", p[0], p[1]); await sleep(260); return true; };
const key = async (cdp, k, code) => { await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: k, code: k, windowsVirtualKeyCode: code }); await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code: k, windowsVirtualKeyCode: code }); await sleep(260); };
const cfg = cdp => call(cdp, async function(){ await new Promise(r => setTimeout(r, 60)); return MarginCore.getMeta("cfg", null); });
const state = cdp => call(cdp, function(){ const d = document.getElementById("setDlg"), f = document.querySelector(".sxfront"), v = document.querySelector(".sxview"), foot = document.querySelector(".sxfoot");
  return { open: d.open, page: d.dataset.sx || null, title: (document.querySelector(".sxtitle") || {}).textContent, front: !!f && f.offsetWidth > 0, back: !!document.querySelector(".sxback") && document.querySelector(".sxback").offsetWidth > 0,
    frontH: f ? [f.scrollHeight, f.clientHeight] : null, rows: f ? [...f.querySelectorAll("[data-go]")].filter(e => e.offsetWidth).length : 0, count: document.getElementById("setCount").textContent, undo: !document.getElementById("setUndo").disabled,
    foot: !!foot && foot.offsetHeight > 0, focus: document.activeElement && document.activeElement.id, dark: document.body.classList.contains("dark") }; });
const row = k => `.sxfront [data-go="${k}"]`;

try {
  for (const [w, h] of SIZES){
    const tab = await openTab({ width: w, height: h, dpr: 1 }), cdp = tab.cdp, wide = w >= 900, name = wide ? "sideways" : "upright";
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__errs = []; window.addEventListener("error", e => __errs.push(String(e.message))); window.addEventListener("unhandledrejection", e => __errs.push(String(e.reason))); window.confirm = () => true;` });
    const fx = await makeFixture(cdp, { pages: 3, lines: 8 }); await openNote(cdp, fx, 1, { immerse: false }); await sleep(500);
    await call(cdp, function(){ window.confirm = () => true; window.alert = () => {}; const s = document.createElement("style"); s.textContent = ".notice{display:none !important}"; document.head.appendChild(s); });
    const html0 = await call(cdp, async function(id){ return (await MarginCore.getNote(id)).html; }, fx.pages[1].id);

    T.head(`${name}, the first page:`);
    await ev(cdp, `document.getElementById("setBtn").click()`); await sleep(400);
    let s = await state(cdp);
    T.eq("Settings opens on a page of rows", s.open && s.front, s);
    T.eq("ten to twelve rows, no more", s.rows >= 10 && s.rows <= 12, s.rows);
    if (!wide) T.eq("all of them on one screen, nothing to scroll", s.frontH && s.frontH[0] <= s.frontH[1] + 1, s.frontH);
    T.eq("no keyboard comes up: the word field is not in hand", s.focus !== "sxFind", s.focus);
    T.eq("every row says how it stands", await call(cdp, function(){ const n = [...document.querySelectorAll(".sxfront .sxnow")]; return n.length >= 10 && n.every(e => e.textContent.trim().length > 3 && !/undefined|NaN|null/.test(e.textContent)); }));

    T.head("every control of the old list has its place:");
    const lost = await call(cdp, async function(){
      const ids = ["setCollapseWrite","setLockList","setLockSec","setLockRail","setCollapseType","setShapeMode","setHover","setAutoScroll","setTapGrow","setInkPin","setPinch","setPageFlow","setHints","setKeepFoot","setWake","setRecKbps","setTapType","setDblType","setSpell","setSymbols","setMarkdown","setSmart","setLeft","setLassoContain",
        "setEvenWidth","setPressure","setEraser","setCut","setHoldErase","setHoldEraseMs","setSpringErase","setPenTwice","setPenBtnErase","setPenBtnMode","setPenAway","setInput","pressBtn","setSmooth","setCurve","setStabilise","setPenAhead","setGlide","setZoomMin","setZoomMax","setJumpBar","setFavBar","setPenHelp","setFavSize","favPick",
        "setDocBar","setFmtBar","setInkBar","setTagRow","btnHideList","setTheme","setUIScale","screenBtn","setTemplate","setJoinGap","setFontSize","setLineHeight","setBackupGap","syncUrl","syncKey","syncSave","syncNow","syncStat","setHold","setSimple","setAll","simpleBarPick","setReset","exportBtn","exportNbBtn","exportFullBtn","importBtn","importMode","dataStat","storeStat"];
      return ids.filter(id => !document.querySelector(".sxpage #" + id));
    });
    T.eq("77 of 77 are on a page", lost.length === 0, lost);
    const pages = await ev(cdp, `[...document.querySelectorAll(".sxpage")].map(p => p.dataset.page)`);
    const small = await call(cdp, async function(pages){
      const bad = [], wait = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const p of pages){ const pg = document.querySelector('.sxpage[data-page="' + p + '"]'), was = [pg.hidden, pg.parentNode.hidden]; pg.hidden = false; pg.parentNode.hidden = false; pg.querySelectorAll("details").forEach(d => d.open = true); await wait();
        pg.querySelectorAll("input:not([type=range]):not([hidden]), button, input[type=range]").forEach(e => { if (e.closest("[hidden]") || e.closest(".sxput")) return; const r = (e.closest("label") || e).getBoundingClientRect(); if (r.width < 39.5 || r.height < 39.5) bad.push(p + ": " + (e.id || e.textContent || e.className) + " " + Math.round(r.width) + "x" + Math.round(r.height)); });
        const wd = pg.parentNode; if (wd.scrollWidth > wd.clientWidth + 1) bad.push(p + " is wider than the screen");
        pg.hidden = was[0]; pg.parentNode.hidden = was[1]; }
      return bad;
    }, pages);
    T.eq("everything on them is big enough for a finger, nothing runs off the side", small.length === 0, small.slice(0, 6));

    T.head("a tap opens a row's page, the arrow leads back:");
    await tap(cdp, row("fingers")); s = await state(cdp);
    T.eq("Fingers and scrolling is open", s.page === "fingers", s);
    T.eq(wide ? "the rows stay beside it" : "the first page made room, the arrow is there", wide ? s.front : (!s.front && s.back), s);
    let c0 = await cfg(cdp);
    await tap(cdp, `label.sxrow:has(#setPageFlow)`); let c = await cfg(cdp);
    T.eq("a tap anywhere on a switch's row turns it", (c.pageFlow !== false) !== ((c0 || {}).pageFlow !== false), [c0 && c0.pageFlow, c.pageFlow]);
    s = await state(cdp);
    T.eq("the foot says: 1 setting changed", s.foot && s.count === "1 setting changed" && s.undo, [s.foot, s.count, s.undo]);
    /* a hand that scrolls must not turn a switch */
    const p = await at(cdp, "label.sxrow:has(#setDblType)");
    await mouse(cdp, "mouseMoved", p[0], p[1]); await mouse(cdp, "mousePressed", p[0], p[1], { buttons: 1 }); for (let i = 1; i <= 6; i++) await mouse(cdp, "mouseMoved", p[0], p[1] + i * 3, { buttons: 1 }); await mouse(cdp, "mouseReleased", p[0], p[1] + 18); await sleep(200);
    T.eq("a drag that starts on a row turns nothing", (await cfg(cdp)).dblType !== false);
    await tap(cdp, `button[aria-label="More: How far the page runs on after a push"]`); c = await cfg(cdp);
    T.eq("plus moves a slider by one step, and it is kept", c.scrollRun === 110 && (await ev(cdp, `document.getElementById("glideOut").textContent`)) === "110%", c.glideSpeed);
    s = await state(cdp); T.eq("the foot says: 2 settings changed", s.count === "2 settings changed", s.count);
    await tap(cdp, "#setUndo"); c = await cfg(cdp); s = await state(cdp);
    T.eq("Undo puts both back and the foot goes", c.pageFlow !== false && (c.scrollRun == null || c.scrollRun === 100) && !s.foot, [c.pageFlow, c.glideSpeed, s.foot]);
    T.eq("and the switch shows it", await ev(cdp, `document.getElementById("setPageFlow").checked && document.getElementById("setGlide").value === "100"`));
    if (!wide){ await tap(cdp, ".sxback"); s = await state(cdp); T.eq("the arrow leads to the first page", s.front && s.page === "front", s.page); }

    T.head("choices are shown, not described:");
    await tap(cdp, row("look")); await tap(cdp, `.sxpics button:has([data-p="dark"])`); s = await state(cdp); c = await cfg(cdp);
    T.eq("a tap on the dark picture and it is dark", s.dark && c.theme === "dark", [s.dark, c.theme]);
    await tap(cdp, "#setUndo"); await sleep(200); s = await state(cdp);
    T.eq("Undo makes it light again at once", !s.dark, s.dark);
    if (!wide) await tap(cdp, ".sxback");
    await tap(cdp, row("pages")); await tap(cdp, `.sxpics button:has([data-p="grid"])`); c = await cfg(cdp);
    T.eq("the grid picture puts grid paper under the page", c.template === "grid" && await ev(cdp, `document.getElementById("paper").classList.contains("tpl-grid")`), c.template);
    T.eq("the row on the first page says so", /Grid/.test(await ev(cdp, `document.querySelector('${row("pages")} .sxnow').textContent`)));
    if (!wide) await tap(cdp, ".sxback");
    await tap(cdp, row("writing")); await tap(cdp, `.sxpage[data-page="writing"] .sxseg button:nth-child(3):not(:disabled)`); c = await cfg(cdp);
    T.eq("pressing harder: a lot", c.pressure === "firm", c.pressure);
    await tap(cdp, "label.sxrow:has(#setEvenWidth)"); T.eq("always the same thickness: the choice above it is grey", (await cfg(cdp)).pressure === "off" && await ev(cdp, `[...document.getElementById("setPressure").parentNode.querySelectorAll("button")].every(b => b.disabled)`));
    await tap(cdp, "label.sxrow:has(#setEvenWidth)"); T.eq("switched off again: as it was", (await cfg(cdp)).pressure === "firm");

    T.head("a page inside a page:");
    await call(cdp, function(){ [...document.querySelectorAll('.sxpage[data-page="writing"] button.sxrow')].find(b => /^Side lists/.test(b.textContent)).scrollIntoView({ block: "center" }); });
    const lp = await call(cdp, function(){ const r = [...document.querySelectorAll('.sxpage[data-page="writing"] button.sxrow')].find(b => /^Side lists/.test(b.textContent)).getBoundingClientRect(); return [r.left + 60, r.top + r.height / 2]; });
    await mouse(cdp, "mousePressed", lp[0], lp[1], { buttons: 1 }); await mouse(cdp, "mouseReleased", lp[0], lp[1]); await sleep(260); s = await state(cdp);
    T.eq("Side lists opens, with an arrow", s.page === "lists" && s.back && s.title === "Side lists", s);
    await key(cdp, "Escape", 27); s = await state(cdp);
    T.eq("Escape goes one step back, not out", s.open && s.page === "writing", s.page);

    T.head("find a setting by a word:");
    if (!wide) await tap(cdp, ".sxback");
    await tap(cdp, "#sxFind"); await cdp.send("Input.insertText", { text: "zoom" }); await sleep(200);
    const hits = await ev(cdp, `[...document.querySelectorAll(".sxhits .sxrow")].map(b => b.textContent)`);
    T.eq("\u201czoom\u201d finds pinching, smallest and largest", hits.some(t => /^Pinch/.test(t)) && hits.some(t => /^Smallest/.test(t)) && hits.some(t => /^Largest/.test(t)), hits);
    await key(cdp, "Enter", 13); s = await state(cdp); T.eq("Enter in the field does nothing by accident", s.open);
    await tap(cdp, ".sxhits .sxrow"); s = await state(cdp);
    T.eq("a tap on what was found opens its page, with the row in sight", s.page === "fingers" && await call(cdp, function(){ const e = document.querySelector(".sxflash"); if (!e) return false; const r = e.getBoundingClientRect(), v = document.querySelector(".sxview").getBoundingClientRect(); return r.top >= v.top - 1 && r.bottom <= v.bottom + 1; }), s.page);
    await key(cdp, "Escape", 27); await key(cdp, "Escape", 27); if ((await state(cdp)).open) await key(cdp, "Escape", 27); s = await state(cdp);
    T.eq("Escape from the first page closes Settings", !s.open);

    T.head("the other ways in:");
    await ev(cdp, `document.getElementById("dataBtn").click()`); await sleep(500); s = await state(cdp);
    T.eq("Backup and data opens its page", s.open && s.page === "sync", s.page);
    T.eq("it says when a file was last saved, and how much room is used", /No backup|Last/.test(await ev(cdp, `document.getElementById("dataStat").textContent`)) && /MB used/.test(await ev(cdp, `document.getElementById("storeStat").textContent`)));
    await call(cdp, function(){ window.__dl = []; const c = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function(){ if (this.download){ window.__dl.push(this.download); return; } return c.call(this); }; });
    await tap(cdp, "#exportBtn"); await sleep(900);
    T.eq("Save notes saves a file", /^margin-notes_.*\.json$/.test((await ev(cdp, `window.__dl`))[0] || ""), await ev(cdp, `window.__dl`));
    T.eq("and says so in the same place", /just now/.test(await ev(cdp, `document.getElementById("dataStat").textContent`)) && await call(cdp, function(){ const e = document.getElementById("dataStat"); return e.offsetHeight > 0; }));
    if (!wide) await tap(cdp, ".sxback");
    T.eq("the first page says so too", /file saved just now/.test(await ev(cdp, `document.querySelector('${row("sync")} .sxnow').textContent`)), await ev(cdp, `document.querySelector('${row("sync")} .sxnow').textContent`));
    await ev(cdp, `document.getElementById("setClose").click()`); await sleep(200);
    await ev(cdp, `document.getElementById("syncChip").click()`); await sleep(500); s = await state(cdp);
    T.eq("Sync, while it is off, opens the password's page with the field in hand", s.page === "syncpw" && s.focus === "syncKey", [s.page, s.focus]);
    await tap(cdp, ".sxback"); s = await state(cdp); T.eq("its arrow leads to Sync and backup", s.page === "sync", s.page);
    await ev(cdp, `document.getElementById("setClose").click()`); await sleep(200);
    await ev(cdp, `document.getElementById("favEdit").click()`); await sleep(400); s = await state(cdp);
    T.eq("the favourites bar's own button shows its tools beside the bar, Settings stay closed (b235)", !s.open && await ev(cdp, `document.querySelectorAll("#m5Menu .favtile").length > 10`), s.open);
    await ev(cdp, `document.getElementById("setBtn").click()`); await sleep(400); await tap(cdp, row("bars")); await call(cdp, function(){ [...document.querySelectorAll('.sxpage[data-page="bars"] button.sxrow')].find(b => /^Tools on the favourites bar/.test(b.textContent)).click(); }); await sleep(300); s = await state(cdp);
    T.eq("and they have their page in Settings as well", s.page === "favtools" && await ev(cdp, `document.querySelectorAll("#favPick .favtile").length > 10`), s.page);
    const favs = (await cfg(cdp)).favTools.length;
    await call(cdp, function(){ [...document.querySelectorAll("#favPick .favtile")].find(l => /^(Bookmark|Star this page|New page)/.test((l.textContent || "").trim()) && l.getAttribute("aria-pressed") !== "true").click(); }); await sleep(150);
    T.eq("a tap puts a tool on it", (await cfg(cdp)).favTools.length === favs + 1);

    T.head("everything back, and back again:");
    await call(cdp, function(){ [...document.querySelectorAll(".sxback")][0].click(); [...document.querySelectorAll('.sxpage[data-page="bars"] button.sxrow')].find(b => /^Which buttons/.test(b.textContent)).click(); }); await sleep(250);
    await call(cdp, function(){ document.querySelector("#btnHideList input").click(); }); await sleep(120);
    const before = await cfg(cdp);
    await call(cdp, function(){ document.getElementById("setReset").click(); }); await sleep(250); const reset = await cfg(cdp);
    T.eq("Reset puts paper, pressure and tools back", reset.template === "lined" && reset.pressure === "normal" && Object.keys(reset.hideBtns || {}).length === 0, [reset.template, reset.pressure, reset.hideBtns]);
    /* the reset used to hand over the defaults themselves, so the next tick changed the defaults */
    await call(cdp, function(){ document.querySelector("#btnHideList input").click(); }); await sleep(100);
    await call(cdp, function(){ document.getElementById("setReset").click(); }); await sleep(250); const again = await cfg(cdp);
    T.eq("the same button brings all of it back", again.template === before.template && again.pressure === before.pressure && JSON.stringify(again.favTools) === JSON.stringify(before.favTools) && JSON.stringify(again.hideBtns) === JSON.stringify(before.hideBtns), [again.template, again.pressure, again.hideBtns]);
    await call(cdp, function(){ document.getElementById("setReset").click(); }); await sleep(250);
    T.eq("a second reset is as clean as the first", Object.keys((await cfg(cdp)).hideBtns || {}).length === 0, (await cfg(cdp)).hideBtns);
    await ev(cdp, `document.getElementById("setClose").click()`); await sleep(200);
    T.eq("no note was touched", html0 === await call(cdp, async function(id){ return (await MarginCore.getNote(id)).html; }, fx.pages[1].id));
    const errs = await ev(cdp, `window.__errs || []`); T.eq("no error on the way", errs.length === 0, errs);
    await tab.close();
  }
} catch (e){ T.eq("the run got to its end", false, String(e && e.stack || e).slice(0, 700)); }
T.done("settings");
