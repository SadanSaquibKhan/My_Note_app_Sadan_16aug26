/* The writing screen (MG-05): almost nothing on it but the page, every tool one tap away.

   Measured on b212 with this same suite, upright (779 x 1244) with the pen near: the page began
   351 px from the top, 86 controls were showing and 80 of them were smaller than 40 px. The bars
   for the pen and for typing were both open, one above the other, and choosing what draws took one
   away and moved the page.

   Everything is asked of the screen or of storage, so the same questions can be put to an older build.
   Run: node tests/browser-run.mjs look */
import { openTab, makeFixture, openNote, penStroke, touchDrag, line, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const SIZES = process.env.MARGIN_W ? [[+process.env.MARGIN_W, +process.env.MARGIN_H]] : [[779, 1244], [1244, 779]];
const mouse = (cdp, type, x, y, o = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !o.buttons ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1, ...o });
/* (messages above the page would be measured as bars) */
const hush = cdp => call(cdp, function(){ if (!document.getElementById("hush")){ const s = document.createElement("style"); s.id = "hush"; s.textContent = ".notice{display:none !important}"; document.head.appendChild(s); } });
const near = async (cdp, w, h) => { await hush(cdp); for (let i = 0; i < 6; i++){ await mouse(cdp, "mouseMoved", w * .85 + i, h * .72 + i, { pointerType: "pen" }); await sleep(30); } await sleep(700); };
const at = (cdp, css) => call(cdp, function(css){ const e = document.querySelector(css); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; }, css);
const tap = async (cdp, css) => { const p = await at(cdp, css); if (!p) return false; await mouse(cdp, "mouseMoved", p[0], p[1]); await mouse(cdp, "mousePressed", p[0], p[1], { buttons: 1 }); await sleep(30); await mouse(cdp, "mouseReleased", p[0], p[1]); await sleep(320); return true; };
const drag = async (cdp, css, x, y) => { const p = await at(cdp, css); if (!p) return false; await mouse(cdp, "mouseMoved", p[0], p[1]); await mouse(cdp, "mousePressed", p[0], p[1], { buttons: 1 });
  for (let i = 1; i <= 12; i++){ await mouse(cdp, "mouseMoved", p[0] + (x - p[0]) * i / 12, p[1] + (y - p[1]) * i / 12, { buttons: 1 }); await sleep(14); } await mouse(cdp, "mouseReleased", x, y); await sleep(350); return true; };
/* what is on the screen: the page's box, and every control you can see and hit */
const look = cdp => call(cdp, function(){
  const p = document.getElementById("paper").getBoundingClientRect(), $ = id => document.getElementById(id);
  const seen = [...document.querySelectorAll("button, select, .navchip")].filter(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    return e.offsetParent !== null && r.width > 1 && r.height > 1 && s.visibility !== "hidden" && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight; });
  const small = seen.filter(e => { const r = e.getBoundingClientRect(); return r.bottom <= p.top + 2 && (r.height < 39.5 || r.width < 39.5); });
  const pop = [...document.querySelectorAll("#favPop, .m5menu")].find(e => !e.hidden && e.offsetWidth);
  const pr = pop && pop.getBoundingClientRect();
  return { page: $("noteTitle").value, top: Math.round(p.top), share: Math.round(100 * p.width * p.height / innerWidth / innerHeight), n: seen.length, small: small.map(e => e.id || e.className).slice(0, 8), nsmall: small.length,
    pop: pop ? { n: pop.querySelectorAll("button").length, inside: pr.left >= 0 && pr.top >= 0 && pr.right <= innerWidth && pr.bottom <= innerHeight, dots: pop.querySelectorAll(".swatchbtn").length, first: (pop.querySelector(".m5pal .m5cols") || pop).querySelectorAll(".swatchbtn").length, nibs: pop.querySelectorAll(".widthbtn").length, slide: pop.querySelectorAll('input[type="range"]').length } : null,
    ids: seen.map(e => e.id).filter(Boolean), tool: (document.querySelector('[id^="tool_"][aria-pressed="true"]') || {}).id, colour: (document.querySelector('#inkColours [aria-pressed="true"]') || { dataset: {} }).dataset.colour };
});
const inkN = (cdp, id) => call(cdp, async function(id){ const a = await MarginCore.getPageInk(id); return a ? (a.strokes || []).length : 0; }, id);
const stamp = (cdp, id) => call(cdp, async function(id){ const n = await MarginCore.getNote(id); return [n.lastEdited, (n.html || "").length].join("/"); }, id);

try {
  for (const [w, h] of SIZES){
    const tab = await openTab({ width: w, height: h, dpr: 1 }), cdp = tab.cdp;
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__errs = []; window.addEventListener("error", e => __errs.push(String(e.message))); window.addEventListener("unhandledrejection", e => __errs.push("promise " + String(e.reason)));` });
    const fx = await makeFixture(cdp, { pages: 4, lines: 12 }), P = fx.pages, name = w > h ? "sideways" : "upright";
    await ev(cdp, `localStorage.removeItem("margin-m5")`);

    T.head(`${name}, the pen near the page:`);
    await openNote(cdp, fx, 1, { immerse: false }); await near(cdp, w, h);
    const was = await stamp(cdp, P[1].id), ink0 = await inkN(cdp, P[1].id);
    let s = await look(cdp);
    T.eq("the page begins within 110 px of the top", s.top <= 110, s.top);
    T.eq("and has more than four fifths of the screen", s.share >= 82, s.share + "%");
    T.eq("fewer than 55 controls are showing", s.n < 55, s.n);
    T.eq("none in the bars above the page is too small for a finger", s.nsmall === 0, s.small);
    const top = s.top;
    T.eq("the notebook you are in is in sight among the tabs", await call(cdp, function(){ const s = document.getElementById("chromeStrip").getBoundingClientRect(), t = document.querySelector('#chromeStrip [aria-current="true"]').getBoundingClientRect(); return t.left >= s.left - 1 && t.left + Math.min(t.width, 60) <= s.right + 1; }));

    T.head("what stands on the bars is a sign, not text (b238):");
    const marked = async (x0, y0, x1, y1, o) => { await ev(cdp, `getSelection().removeAllRanges(); 1`); await mouse(cdp, "mouseMoved", x0, y0, o); await mouse(cdp, "mousePressed", x0, y0, { ...o, buttons: 1 });
      for (let i = 1; i <= 10; i++) await mouse(cdp, "mouseMoved", x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10, { ...o, buttons: 1 });
      const t = await ev(cdp, `getSelection().isCollapsed ? "" : getSelection().toString().replace(/\\s+/g, " ").trim().slice(0, 80)`); await mouse(cdp, "mouseReleased", x1, y1, o); await ev(cdp, `getSelection().removeAllRanges(); 1`); await sleep(60); return t; };
    const row = await call(cdp, function(){ const r = document.getElementById("inkTools").getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; });
    const m1 = await marked(row[2] - 30, row[3] - 3, row[0] + 10, row[3] - 3, { pointerType: "pen" }), m2 = await marked((row[0] + row[2]) / 2, row[3] - 3, w * .3, h * .4, {});
    T.eq("a drag that begins in the row of tools marks nothing blue, neither the signs nor the words of the page", m1 === "" && m2 === "", [m1, m2]);

    T.head("typing and the pen take turns in one row:");
    await call(cdp, function(){ document.getElementById("mode_type").click(); }); await sleep(300); s = await look(cdp);
    T.eq("the typing tools are there", s.ids.includes("fmtBold") && s.ids.includes("fmtUl"), s.ids.length);
    T.eq("the page has not moved", s.top === top, [top, s.top]);
    await sleep(1000); await near(cdp, w, h); await sleep(300); s = await look(cdp);
    T.eq("the pen comes near: its tools are back, by themselves", s.ids.includes("tool_eraser") && !s.ids.includes("fmtBold"));
    T.eq("and the page has not moved", s.top === top, [top, s.top]);

    T.head("a second tap on the tool in hand opens its settings:");
    await tap(cdp, "#tool_pen"); if (!(await look(cdp)).pop) await tap(cdp, "#tool_pen");
    s = await look(cdp);
    T.eq("six colours, seven of one's own on the first page of colours and a thickness slider, all on the screen (b235: more pages to swipe to)", !!s.pop && s.pop.first === 13 && s.pop.slide === 1 && s.pop.inside, s.pop);
    await tap(cdp, "#favPop .swatchbtn:nth-child(3)"); s = await look(cdp);
    T.eq("a colour is taken up at once, and the settings stay open", s.colour === "red" && !!s.pop, [s.colour, !!s.pop]);
    await tap(cdp, "#tool_pen"); s = await look(cdp);
    T.eq("the same tap closes them", !s.pop && s.tool === "tool_pen", s.pop);
    await tap(cdp, "#tool_eraser"); s = await look(cdp);
    T.eq("a first tap on another tool only takes it up", s.tool === "tool_eraser" && !s.pop, [s.tool, s.pop]);
    await tap(cdp, "#tool_eraser"); s = await look(cdp);
    T.eq("the second opens that tool's settings", !!s.pop && s.pop.inside && s.pop.n >= 5, s.pop);

    T.head("the favourite pens:");
    const fav = await call(cdp, function(){ const f = [...document.querySelectorAll(".m5fav")]; return f.map(b => [b.title.split(".")[0], !!b.querySelector("svg")]); });
    T.eq("four, each drawn in its own colour and thickness, each with a name", fav.length === 4 && fav.every(f => f[1] && /, /.test(f[0])), fav);
    await tap(cdp, ".m5fav:nth-child(2)"); s = await look(cdp);
    T.eq("one tap takes one up, from the eraser too", s.tool === "tool_pen" && s.colour === "blue", [s.tool, s.colour]);

    T.head("nothing is lost: each of these is on the screen or one tap behind it:");
    const want = ["starBtn", "markBtn", "pinBtn", "outlineBtn", "findBtn", "replayBtn", "jumpTop", "jumpBottom", "immerseBtn", "fullScrBtn", "themeBtn", "topTabsBtn", "lockBtn", "captureBtn", "switchBtn", "syncChip", "dataBtn", "setBtn", "helpBtn", "navBack", "navFwd",
      "imgBtn", "camBtn", "fileBtn", "pdfPagesBtn", "ffBtn", "tcBtn", "mathBtn", "linkBtn", "calloutBtn", "quoteBtn", "codeBtn", "ruleBtn", "foldBtn", "tagBtn", "gUndo", "gRedo", "recBtn", "pracBtn", "sumBtn",
      "fmtH1", "fmtH2", "fmtH3", "fmtBody", "fmtBold", "fmtItalic", "fmtUnder", "fmtStrike", "fmtSup", "fmtSub", "fmtUl", "fmtOl", "fmtTodo", "fmtClear", "mdBtn", "pngBtn", "printBtn"];
    const got = new Set((await look(cdp)).ids);
    for (const face of ["auto", "type"]){
      await call(cdp, function(m){ document.getElementById("mode_" + m).click(); }, face); await sleep(250);
      (await look(cdp)).ids.forEach(i => got.add(i));
      const n = await call(cdp, function(){ return [...document.querySelectorAll(".m5top .m5btn, #m5Tools .fmtbar .m5btn")].filter(e => e.offsetParent).length; });
      for (let i = 0; i < n; i++){
        const ids = await call(cdp, function(i){ const b = [...document.querySelectorAll(".m5top .m5btn, #m5Tools .fmtbar .m5btn")].filter(e => e.offsetParent)[i], m = document.querySelector(".m5menu"); if (!b || !b.hasAttribute("aria-haspopup")) return [];
          b.click(); const r = [...m.querySelectorAll("[data-for]")].map(e => e.dataset.for); m.hidden || b.click(); return r; }, i);
        ids.forEach(i => got.add(i));
      }
    }
    await call(cdp, function(){ document.getElementById("mode_auto").click(); });
    T.eq("every one of the " + want.length, want.every(i => got.has(i)), want.filter(i => !got.has(i)));

    T.head("the tools can be carried, folded and put back:");
    await near(cdp, w, h);
    await drag(cdp, ".m5grip", w * .5, h * .6); s = await look(cdp);
    const pill = await at(cdp, "#inkTools");
    T.eq("dropped in the middle, they stand there, and the page has their row", pill && Math.abs(pill[1] - h * .6) < 60 && s.top <= 60, [pill, s.top]);
    await drag(cdp, ".m5grip", w - 12, h * .55);
    let box = await call(cdp, function(){ const r = document.getElementById("inkTools").getBoundingClientRect(); return [r.width, r.height, r.right, r.top]; });
    T.eq("at the edge they stand upright, inside the screen", box[1] > box[0] * 3 && box[2] <= w && box[3] >= 0 && box[3] + box[1] <= h, box);
    await openNote(cdp, fx, 1, { immerse: false }); await near(cdp, w, h);
    const again = await call(cdp, function(){ const r = document.getElementById("inkTools").getBoundingClientRect(); return [r.width, r.height, r.right, r.top]; });
    T.eq("after a restart they are where they were left", again.every((v, i) => Math.abs(v - box[i]) < 3), [box, again]);
    await tap(cdp, ".m5grip"); box = await call(cdp, function(){ const r = document.getElementById("inkTools").getBoundingClientRect(); return [r.width, r.height]; });
    T.eq("a tap on the handle folds them to one dot", box[0] < 60 && box[1] < 60, box);
    await tap(cdp, ".m5dot"); T.eq("a tap on the dot opens them", !!(await at(cdp, "#tool_eraser")));
    await drag(cdp, ".m5grip", w * .4, h * .5); await drag(cdp, ".m5grip", w * .4, 30); s = await look(cdp);
    T.eq("dragged to the top they are a row again", s.top === top, [top, s.top]);

    T.head("only the page:");
    await call(cdp, function(){ document.getElementById("immerseBtn").click(); }); await sleep(500); s = await look(cdp);
    T.eq("the page has the whole screen, but for the strip with his tools (b251)", s.share >= 93, s.share + "%");
    T.eq("and the pen's tools are one dot", !!(await at(cdp, ".m5dot")) && !(await at(cdp, "#tool_pen")));
    await tap(cdp, ".m5dot"); T.eq("which opens them", !!(await at(cdp, "#tool_eraser")));
    await call(cdp, function(){ document.getElementById("immerseOut").click(); }); await sleep(400);

    await openNote(cdp, fx, 0, { immerse: false }); await call(cdp, function(){ document.getElementById("immerseBtn").click(); }); await sleep(600);
    const over = css => call(cdp, function(css){ const a = document.querySelector(css).getBoundingClientRect(); return [...document.querySelectorAll(".navchip")].filter(e => { const r = e.getBoundingClientRect(); return !e.hidden && r.width && a.width && r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top; }).length; }, css);
    const o1 = await over("#inkTools"); await call(cdp, function(){ document.getElementById("immerseOut").click(); }); await sleep(600);
    T.eq("on the first page the dot leaves the page chips free, and afterwards they leave the first row free", o1 === 0 && (await over(".topright, .m5top")) === 0, [o1, await over(".topright, .m5top")]);
    await call(cdp, function(){ if (document.querySelector(".m5pen") && document.querySelector(".m5pen").offsetParent) document.querySelector(".m5pen").click(); });

    T.head("none of this has touched a note:");
    T.eq("the page is exactly as it was stored", (await stamp(cdp, P[1].id)) === was && (await inkN(cdp, P[1].id)) === ink0, [was, await stamp(cdp, P[1].id)]);

    T.head("the last page of the notebook, opened with the lists showing:");
    await openNote(cdp, fx, 3, { immerse: false }); s = await look(cdp);
    T.eq("it is the page in hand", s.page === "S1P4", s.page);
    const n3 = await inkN(cdp, P[3].id);
    await near(cdp, w, h); await sleep(400); s = await look(cdp);
    T.eq("the pen comes near, the lists fold: it still is", s.page === "S1P4", s.page);
    await penStroke(cdp, line(w * .4, h * .6, w * .6, h * .62, 12)); await sleep(1800);
    T.eq("and what is written is stored on it", (await inkN(cdp, P[3].id)) === n3 + 1, [n3, await inkN(cdp, P[3].id)]);
    if (await ev(cdp, `document.getElementById("mode_type").getAttribute("aria-pressed")`) !== "true") await call(cdp, function(){ document.getElementById("mode_type").click(); });
    await sleep(500);
    /* the way a hand does it: two clicks on a word, then B */
    const word = await call(cdp, function(){ const p = [...document.querySelectorAll("#body p")].find(e => /quick/.test(e.textContent) && e.getBoundingClientRect().top > 160), n = p.firstChild, k = n.data.indexOf("quick"), r = document.createRange(); r.setStart(n, k); r.setEnd(n, k + 5); const b = r.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    await mouse(cdp, "mouseMoved", word[0], word[1]); for (const c of [1, 2]){ await mouse(cdp, "mousePressed", word[0], word[1], { buttons: 1, clickCount: c }); await sleep(20); await mouse(cdp, "mouseReleased", word[0], word[1], { clickCount: c }); await sleep(40); } await sleep(300);
    const m3 = await ev(cdp, `getSelection().toString().trim()`); await tap(cdp, "#fmtBold"); await sleep(200);
    const m4 = await call(cdp, function(){ const b = [...document.querySelectorAll("#body b, #body strong")].map(e => e.textContent.trim()); return [getSelection().toString().trim(), b.join("|")]; });
    T.eq("a word marked on the page stays marked while B is pressed, and is bold", m3 === "quick" && m4[0] === "quick" && m4[1] === "quick", [m3, m4]);
    T.eq("no error was thrown", (await ev(cdp, `__errs.length`)) === 0, await ev(cdp, `__errs.slice(0,3)`));
    await tab.close();
  }
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 400)); }
T.done();
