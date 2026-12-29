/* Undo to the very beginning, Redo to the very end (b236; the hunt for faults in Undo that was left over from MG-06).
   A hand does things at random on one page: writes, rubs out whole strokes and parts, tidies a shape by resting, catches with the lasso and
   drags, deletes, copies and pastes, gives another look, types, makes words bold, drags a picture. After each thing the state of the page is
   written down. Then Undo is pressed until it is grey: the page has to be what it was at the start, and on the way every state it passes has
   to be one that was there before. Then Redo until it is grey: what it was at the end.
   Run: node tests/browser-run.mjs undoall      SEED=1,2,3 STEPS=16 SAY=1 */
import { openTab, openNote, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, SEEDS = (process.env.SEED || "1,2,3").split(",").map(Number), STEPS = +(process.env.STEPS || 12), SAY = !!process.env.SAY;
const tab = await openTab({ width: W, height: H, dpr: 1 }), cdp = tab.cdp;
await call(cdp, function(){ window.__errs = []; addEventListener("error", e => __errs.push(String(e.message))); });
const mouse = (type, x, y, o = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !o.buttons ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1, ...o });
const pen = async (pts, rest = 0) => { await mouse("mouseMoved", pts[0][0], pts[0][1], { pointerType: "pen" }); await mouse("mousePressed", pts[0][0], pts[0][1], { pointerType: "pen", buttons: 1, force: .5 }); for (const p of pts.slice(1)){ await mouse("mouseMoved", p[0], p[1], { pointerType: "pen", buttons: 1, force: .5 }); await sleep(7); } if (rest) await sleep(rest); const e = pts[pts.length - 1]; await mouse("mouseReleased", e[0], e[1], { pointerType: "pen" }); await sleep(260); };
const line = (x0, y0, x1, y1, n = 14) => Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]);
const tool = async t => { if (await ev(cdp, `document.getElementById("tool_${t}").getAttribute("aria-pressed")`) !== "true") await ev(cdp, `document.getElementById("tool_${t}").click()`); await sleep(120); };
/* the page as it stands: strokes by what is seen of them (ids may change), words, pictures and their places */
const state = () => call(cdp, function(){
  const st = MarginDiag.strokesFull().map(s => [s.tool, s.nib || "", s.dash || "", s.see || "", s.colour, Math.round(s.width * 100), s.pts.map(v => Math.round(v * 10)).join(" ")].join("|")).sort();
  const b = document.getElementById("body").cloneNode(true); b.querySelectorAll(".addrow, .pracpin, .sumspot").forEach(e => e.remove()); b.querySelectorAll("figure").forEach(f => { f.innerHTML = ""; f.removeAttribute("class"); }); b.normalize();
  /* the same look written in another order is the same */
  b.querySelectorAll("*").forEach(e => { if (e.tagName === "FIGURE" && e.style.display === "block") e.style.removeProperty("display");            /* what a figure is anyway */
    const st = [...e.style].map(k => k + ":" + e.style.getPropertyValue(k)).sort().join(";"), at = [...e.attributes].filter(a => !/^(data-lasso-uid|style|contenteditable|spellcheck|data-lm|draggable|tabindex|class)$/.test(a.name)).map(a => [a.name, a.value]).sort((p, q) => p[0] < q[0] ? -1 : 1); [...e.attributes].forEach(a => e.removeAttribute(a.name)); at.forEach(a => e.setAttribute(a[0], a[1])); if (st) e.setAttribute("data-look", st); });
  return { ink: st, words: b.innerHTML.replace(/\u200b|&nbsp;/g, " ").replace(/<br>/g, "").replace(/\s+/g, " ") }; });
const same = (a, b) => a.ink.join("\n") === b.ink.join("\n") && a.words === b.words;
const differ = (a, b) => ({ less: a.ink.filter(x => !b.ink.includes(x)).map(x => x.slice(0, 70)).slice(0, 3), more: b.ink.filter(x => !a.ink.includes(x)).map(x => x.slice(0, 70)).slice(0, 3), n: [a.ink.length, b.ink.length], words: a.words === b.words ? "same" : [a.words.slice(-260), b.words.slice(-260)] });
const can = k => ev(cdp, `!document.getElementById("${k}").disabled`), press = async k => { const b = await call(cdp, function(k){ const r = document.getElementById(k).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, k); await mouse("mousePressed", b[0], b[1], { buttons: 1 }); await sleep(30); await mouse("mouseReleased", b[0], b[1]); await sleep(150); };
const fixture = seed => call(cdp, async function(seed){
  const C = MarginCore, nb = await C.createNotebook("__undo " + seed + " " + Date.now(), "slate"), n = (await C.notesIn(nb.id))[0], c = document.createElement("canvas"); c.width = 200; c.height = 120; const g = c.getContext("2d"); g.fillStyle = "#cfe3ff"; g.fillRect(0, 0, 200, 120);
  const a = await C.createImage(n.id, await new Promise(r => c.toBlob(r, "image/png")), 200, 120);
  await C.saveNote(n.id, { title: "S1P1", html: "<p>first words here</p><p>second line of words</p><p>third</p>" + (a ? `<figure class="imgblock" data-img="${a.id}" data-pct="30" style="width:30%"></figure>` : "") + "<p>after it</p>" });
  const k = await C.getPageInk(n.id, { create: true }), st = []; for (let i = 0; i < 6; i++){ const s = C.newStroke("pen", "ink", 3), p = []; for (let j = 0; j < 20; j++) p.push(140 + j * 12, 420 + i * 60 + Math.sin(j) * 8, .5); s.pts = p; st.push(s); } await C.saveAsset(k.id, { strokes: st }); return { nbId: nb.id, pages: [{ id: n.id, n: 1 }], pic: !!a }; }, seed);
try {
  for (const seed of SEEDS){
    let a = seed * 7919; const r = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }, X = () => W * (.2 + r() * .5), Y = () => H * (.36 + r() * .42);
    const fx = await fixture(seed); await openNote(cdp, fx, 0, { immerse: false }); await sleep(400); await ev(cdp, `document.getElementById("focusBtn").click(); 1`); await sleep(500);
    const S = [await state()], did = [];
    for (let i = 0; i < STEPS; i++){
      const k = r(); let what = "";
      if (k < .28){ what = "write"; await tool("pen"); const x = X(), y = Y(); await pen(Array.from({ length: 16 }, (_, j) => [x + j * 6, y + Math.sin(j * .9) * 9])); }
      else if (k < .36){ what = "write and rest: a shape"; await tool("pen"); const x = X(), y = Y(), q = 60 + r() * 60; await pen([...line(x, y, x + q, y + 3, 10), ...line(x + q, y, x + q - 2, y + q, 10), ...line(x + q, y + q, x, y + q, 10), ...line(x, y + q, x + 1, y + 2, 10)], 900); }
      else if (k < .46){ what = "rub out strokes"; await tool("eraser"); await call(cdp, function(){ const s = document.getElementById("eraseMode"); s.value = "all"; s.dispatchEvent(new Event("change")); }); const x = X(); await pen(line(x, H * .4, x + 40, H * .4 + 120)); }
      else if (k < .56){ what = "rub out a part"; await tool("eraser"); await call(cdp, function(){ const s = document.getElementById("eraseMode"); s.value = "area"; s.dispatchEvent(new Event("change")); }); const x = X(); await pen(line(x, H * .4, x + 20, H * .4 + 200)); }
      else if (k < .84){
        await tool("lasso"); await sleep(420); const x = W * .12, y = Y() - 60; await pen(line(x, y, W * .8, y + 90 + r() * 120)); await sleep(350);
        const bar = await call(cdp, function(){ const b = document.getElementById("lassoBar"); return !b.hidden && b.offsetWidth > 0; }), j = r();
        if (!bar) what = "lasso, nothing in it";
        else if (j < .3){ what = "lasso and drag"; const c = await call(cdp, function(){ const b = MarginDiag.lasso && MarginDiag.lasso(); return b; }); if (c) await pen(line(c[0], c[1], c[0] + 30 + r() * 60, c[1] + 20 + r() * 50)); }
        else if (j < .5){ what = "lasso and delete"; await ev(cdp, `window.confirm = () => true; document.getElementById("lassoDelete").click()`); await sleep(300); }
        else if (j < .7){ what = "lasso, copy, paste"; await ev(cdp, `document.getElementById("lassoCopy").click()`); await sleep(200); await ev(cdp, `document.getElementById("lassoPaste").click()`); await sleep(400); }
        else { what = "lasso, another look"; await ev(cdp, `document.getElementById("lassoStyle").click()`); await sleep(250); await ev(cdp, `(() => { const b = document.querySelectorAll("#lassoPens .m5fav"); if (b.length) b[Math.floor(${r()} * b.length)].click(); })()`); await sleep(250); }
        await tool("pen"); await sleep(150);
      }
      else { what = "type"; const n = Math.floor(r() * 3), w = ["alpha ", "beta ", "gamma "][Math.floor(r() * 3)], bold = r() < .3; await sleep(1750);                 /* a pen near the glass keeps the keyboard away */
        await call(cdp, function(n){ const kb = [...document.querySelectorAll("#inkTools button")].find(b => b.getAttribute("data-i") === "keyboard"); if (kb && !document.body.classList.contains("m5type")) kb.click(); const p = document.querySelectorAll("#body p")[n], s = getSelection(), g = document.createRange(); document.getElementById("body").focus(); g.selectNodeContents(p); g.collapse(false); s.removeAllRanges(); s.addRange(g); }, n); await sleep(150);
        if (bold){ what = "make words bold"; await call(cdp, function(n){ const p = document.querySelectorAll("#body p")[n], s = getSelection(), g = document.createRange(); g.selectNodeContents(p); s.removeAllRanges(); s.addRange(g); }, n); await sleep(80); await call(cdp, function(){ const b = document.getElementById("fmtBold"); b.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })); b.click(); }); }
        else await cdp.send("Input.insertText", { text: w }); await sleep(900); await ev(cdp, `(() => { const b = [...document.querySelectorAll("#m5Tools button")].find(b => b.offsetWidth && b.getAttribute("data-i") === "pen"); if (b && document.body.classList.contains("m5type")) b.click(); })()`); await tool("pen"); await sleep(200); }
      await sleep(200); const s = await state(); if (!same(s, S[S.length - 1])){ S.push(s); did.push(what); } else did.push("(" + what + ": nothing)"); if (SAY) console.log("     ", seed, i, did[did.length - 1], s.ink.length);
    }
    const end = S[S.length - 1]; let n = 0, strange = null; while (await can("gUndo") && n < 200){ await press("gUndo"); n++; const s = await state(); if (!strange && !S.some(x => same(x, s))){ const near = S.map(x => [x, x.ink.filter(q => !s.ink.includes(q)).length + s.ink.filter(q => !x.ink.includes(q)).length + (x.words === s.words ? 0 : 1)]).sort((p, q) => p[1] - q[1])[0]; strange = { after: n, near: differ(near[0], s) }; } }
    const first = await state(); T.eq(`seed ${seed}: ${S.length - 1} changes, Undo ${n} times: the page is what it was at the start`, same(first, S[0]), { did, differ: differ(S[0], first) });
    /* typed words may be undone in larger or smaller pieces than they were typed here, and a tidied shape gives the drawing back first: one stroke may differ */
    T.eq(`seed ${seed}: on the way back nothing was there that had never been there`, !strange || (strange.near.less.length <= 1 && strange.near.more.length <= 1 && Math.abs(strange.near.n[0] - strange.near.n[1]) <= 1), { did, strange });
    let m = 0; while (await can("gRedo") && m < 200){ await press("gRedo"); m++; } const again = await state(); T.eq(`seed ${seed}: Redo ${m} times: the page is what it was at the end`, same(again, end), { did, differ: differ(end, again) });
  }
  /* typed at the top, written far below: Undo stays with the writing (b244; before, it ran to the place of the text cursor) */
  { const fx = await fixture(9); await openNote(cdp, fx, 0, { immerse: false }); await sleep(500); await ev(cdp, `document.getElementById("focusBtn").click(); 1`); await sleep(500); for (let i = 0; i < 6; i++){ await ev(cdp, `document.getElementById("zoomIn").click()`); await sleep(180); } await sleep(1750);
    await call(cdp, function(){ document.getElementById("paper").scrollTop = 0; const kb = [...document.querySelectorAll("#inkTools button")].find(b => b.getAttribute("data-i") === "keyboard"); if (kb && !document.body.classList.contains("m5type")) kb.click(); const p = document.querySelector("#body p"), s = getSelection(), g = document.createRange(); document.getElementById("body").focus({ preventScroll: true }); g.selectNodeContents(p); g.collapse(false); s.removeAllRanges(); s.addRange(g); });
    await cdp.send("Input.insertText", { text: " typed" }); await sleep(900); await ev(cdp, `(() => { const b = [...document.querySelectorAll("#m5Tools button")].find(b => b.offsetWidth && b.getAttribute("data-i") === "pen"); if (b && document.body.classList.contains("m5type")) b.click(); })()`); await tool("pen"); await sleep(300);
    const at = () => call(cdp, function(){ const p = document.getElementById("paper"); return [Math.round(p.scrollTop), document.querySelector("#body p").getBoundingClientRect().bottom < p.getBoundingClientRect().top, getSelection().rangeCount]; });
    await call(cdp, function(){ const p = document.getElementById("paper"), b = document.getElementById("body").getBoundingClientRect(), r = p.getBoundingClientRect(); p.scrollTop += b.top - r.top + Math.min(b.height - r.height, 900); }); await sleep(700); const n0 = (await state()).ink.length;
    await pen(line(W * .3, H * .5, W * .6, H * .5 + 20)); await sleep(900); const was = await at(), n1 = (await state()).ink.length; await press("gUndo"); await sleep(1100); const now = await at(), n2 = (await state()).ink.length;
    T.eq("typed above, written below: Undo takes the stroke and the page stays where it is", n1 === n0 + 1 && n2 === n0 && was[1] && Math.abs(now[0] - was[0]) < 3, { was, now, n: [n0, n1, n2] });
    await call(cdp, function(){ document.getElementById("paper").scrollTop -= 700; }); await sleep(500); await press("gRedo"); await sleep(1300); const back = await call(cdp, function(){ const s = MarginDiag.strokesFull().slice(-1)[0], z = MarginDiag.zoom().z, b = document.getElementById("body").getBoundingClientRect(), p = document.getElementById("paper").getBoundingClientRect(), y = b.top + s.pts[1] * z; return [Math.round(y), Math.round(p.top), Math.round(p.bottom)]; });
    T.eq("and Redo, from elsewhere on the page, brings the place into sight", (await state()).ink.length === n0 + 1 && back[0] > back[1] + 20 && back[0] < back[2] - 20, back); }
  /* written at the foot of the page above, at the upper edge of the screen, while the next page fills all the rest (b244) */
  { const fx = await call(cdp, async function(){ const C = MarginCore, nb = await C.createNotebook("__join " + Date.now(), "slate"), sec = (await C.sectionsIn(nb.id))[0], a = (await C.notesIn(nb.id))[0]; await C.saveNote(a.id, { title: "S1P1", html: "<p>one</p>" }); const b = await C.createNote(nb.id, "S1P2", sec.id); await C.saveNote(b.id, { html: "<p>two</p>" }); return { nbId: nb.id, pages: [{ id: a.id, n: 1 }, { id: b.id, n: 2 }] }; });
    await openNote(cdp, fx, 1, { immerse: false }); await sleep(500); await ev(cdp, `document.getElementById("focusBtn").click(); 1`); await sleep(600); for (let i = 0; i < 12 && await ev(cdp, `MarginDiag.zoom().z`) > 1.15; i++){ await ev(cdp, `document.getElementById("zoomOut").click()`); await sleep(200); } await tool("pen");
    const geo = () => call(cdp, function(){ const p = document.getElementById("paper").getBoundingClientRect(), b = document.getElementById("body").getBoundingClientRect(); return { hand: document.getElementById("body").dataset.noteId, top: Math.round(p.top), bot: Math.round(p.bottom), sheet: Math.round(b.top), l: b.left, w: b.width }; });
    let g = await geo(); await call(cdp, function(d){ document.getElementById("paper").scrollTop += d; }, g.sheet - (g.top + 74)); await sleep(900); g = await geo(); const y = g.top + 34;
    await pen(line(g.l + g.w * .12, y, g.l + g.w * .3, y + 4));      /* (counted from the page: on a wide screen it stands in the middle) */
     await sleep(1100); const w = await geo(), n1 = (await state()).ink.length; await press("gUndo"); await sleep(1500); const u = await geo(), n2 = (await state()).ink.length, at = u.sheet + (y - w.sheet);
    T.eq("written at the foot of the page above: Undo brings the place to the middle, and that page stays in hand", g.hand === fx.pages[1].id && w.hand === fx.pages[0].id && n1 === 1 && n2 === 0 && u.hand === w.hand && at > u.top + (u.bot - u.top) * .3 && at < u.top + (u.bot - u.top) * .7, { ids: fx.pages.map(p => p.id.slice(-4)), g, before: w, after: u, at, y, n: [n1, n2] }); }
  const errs = await ev(cdp, `(window.__errs || []).slice(0, 3)`); T.eq("no error on the way", !errs || !errs.length, errs);
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
