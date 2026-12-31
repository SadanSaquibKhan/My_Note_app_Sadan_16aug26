/* Things of every kind at random over several pages, everything back, everything forward (the big reading, helper 16).
   undoall-browser.mjs does it on one page; here also: a picture put in and moved, tape, a new page, a page thrown away, another page opened, a visit to a short note.
   After each thing the whole notebook as it is STORED is written down. Undo until it is grey: as at the start. Redo until it is grey: as at the end.
   Run: node tests/browser-run.mjs big-16-everything      SEED=1,2 STEPS=25 SAY=1 */
import { openTab, openNote, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, SEEDS = (process.env.SEED || "1,2").split(",").map(Number), STEPS = +(process.env.STEPS || 25), SAY = !!process.env.SAY;
const tab = await openTab({ width: W, height: H, dpr: 1, bars: true }), cdp = tab.cdp;
const mouse = (type, x, y, o = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !o.buttons ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1, ...o });
const pen = async pts => { await mouse("mouseMoved", pts[0][0], pts[0][1], { pointerType: "pen" }); await mouse("mousePressed", pts[0][0], pts[0][1], { pointerType: "pen", buttons: 1, force: .5 }); for (const p of pts.slice(1)){ await mouse("mouseMoved", p[0], p[1], { pointerType: "pen", buttons: 1, force: .5 }); await sleep(6); } const e = pts[pts.length - 1]; await mouse("mouseReleased", e[0], e[1], { pointerType: "pen" }); await sleep(260); };
const line = (x0, y0, x1, y1, n = 12) => Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]);
const click = async (id, ms = 200) => { await ev(cdp, `document.getElementById("${id}").click()`); await sleep(ms); };
const tool = async t => { if (await ev(cdp, `document.getElementById("tool_${t}").getAttribute("aria-pressed")`) !== "true") await click("tool_" + t, 120); };
const press = id => ev(cdp, `(function(){ var b = document.getElementById("${id}"), o = { bubbles: true, pointerId: 7, pointerType: "mouse" }; b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); b.click(); return true; })()`);
const can = k => ev(cdp, `!document.getElementById("${k}").disabled`), here = () => ev(cdp, `document.getElementById("body").dataset.noteId || ""`);
const calm = async () => { let was = "", n = 0; for (let i = 0; i < 120 && n < 4; i++){ const k = await call(cdp, function(){ const c = document.body.classList, p = document.getElementById("paper"); return [location.hash, document.getElementById("body").dataset.noteId, Math.round(p.scrollTop), c.contains("swapping"), MarginDiag.ink().loading].join(); }); n = k === was && !/true/.test(k) ? n + 1 : 0; was = k; await sleep(50); } };
/* the notebook as it is stored */
const state = async nb => { await call(cdp, async function(){ window.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true })); document.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true })); }); await sleep(350);
  return call(cdp, async function(nb){
  const C = MarginCore, out = {}, ord = {};
  const clean = html => { const b = document.createElement("div"); b.innerHTML = html || ""; b.querySelectorAll(".addrow, .pracpin, .sumspot").forEach(e => e.remove()); b.normalize();
    b.querySelectorAll("*").forEach(e => { const st = [...e.style].map(k => k + ":" + e.style.getPropertyValue(k)).sort().join(";"), at = [...e.attributes].filter(a => !/^(data-lasso-uid|style|contenteditable|spellcheck|draggable|tabindex|class)$/.test(a.name)).map(a => [a.name, a.value]).sort((p, q) => p[0] < q[0] ? -1 : 1); [...e.attributes].forEach(a => e.removeAttribute(a.name)); at.forEach(a => e.setAttribute(a[0], a[1])); if (st) e.setAttribute("data-look", st); });
    return b.innerHTML.replace(/\u200b|\u00a0|&nbsp;/g, " ").replace(/<br>/g, "").replace(/\s+/g, " ").replace(/(<(p|div)>\s*<\/\2>\s*)+$/, "").replace(/ (<\/p>)/g, "$1"); };
  for (const n of await C.notesIn(nb)){ if (n.deletedAt) continue; const a = await C.getPageInk(n.id), gone = (a && a.removed) || {}, back = (a && a.restored) || {};
    const st = ((a && a.strokes) || []).filter(s => gone[s.id] == null || back[s.id] >= gone[s.id]).map(s => [s.tool, s.nib || "", s.dash || "", s.colour, Math.round(s.width * 100), s.pts.map(v => Math.round(v * 10)).join(" ")].join("|")); ord[n.id] = st.join("\n"); out[n.id] = { title: n.title, ink: st.slice().sort(), words: clean(n.html) }; }
  return { pages: out, ord }; }, nb); };
const key = s => JSON.stringify(Object.keys(s.pages).sort().map(k => [k, s.pages[k]]));
const differ = (a, b) => { const o = {}; for (const k of new Set([...Object.keys(a.pages), ...Object.keys(b.pages)])){ const p = a.pages[k], q = b.pages[k]; if (!p || !q){ o[k.slice(-4)] = p ? "page is missing" : "page too many"; continue; } if (JSON.stringify(p) === JSON.stringify(q)) continue; const less = p.ink.filter(x => !q.ink.includes(x)), more = q.ink.filter(x => !p.ink.includes(x)); o[k.slice(-4)] = { ink: [p.ink.length, q.ink.length], less: less.map(x => x.slice(0, 50)).slice(0, 2), more: more.map(x => x.slice(0, 50)).slice(0, 2), title: p.title === q.title ? undefined : [p.title, q.title], words: p.words === q.words ? undefined : [p.words.slice(0, 420), q.words.slice(0, 420)] }; } return o; };
const fixture = seed => call(cdp, async function(seed){
  const C = MarginCore, c0 = await C.getMeta("cfg", {}) || {}; c0.favTools = ["tape", "pen", "eraser", "undo"]; await C.setMeta("cfg", c0);
  const nb = await C.createNotebook("__everything " + seed + " " + Date.now(), "slate"), sec = (await C.sectionsIn(nb.id))[0], out = [];
  for (let k = 0; k < 3; k++){ const n = k ? await C.createNote(nb.id, "S1P" + (k + 1), sec.id) : (await C.notesIn(nb.id))[0]; await C.saveNote(n.id, { title: "S1P" + (k + 1), sectionId: sec.id, html: `<p>first words on ${k + 1}</p><p>second line of words</p><p>third</p>` });
    const a = await C.getPageInk(n.id, { create: true }), st = []; for (let i = 0; i < 5; i++){ const s = C.newStroke("pen", "ink", 3), p = []; for (let j = 0; j < 20; j++) p.push(140 + j * 12, 420 + i * 60 + Math.sin(j) * 8, .5); s.pts = p; st.push(s); } await C.saveAsset(a.id, { strokes: st }); out.push({ id: n.id, n: k + 1 }); }
  await C.createSummaryFor(out[0].id, null); return { nbId: nb.id, pages: out }; }, seed);
const typed = async (n, text, r, host = "body") => { await sleep(host === "body" ? 1750 : 300);
  if (host === "body") await call(cdp, function(){ const kb = [...document.querySelectorAll("#inkTools button")].find(b => b.getAttribute("data-i") === "keyboard"); if (kb && !document.body.classList.contains("m5type")) kb.click(); });
  const ok = await call(cdp, function(n, host){ const h = document.getElementById(host), l = h.querySelectorAll("p"), p = l[Math.min(n, l.length - 1)]; if (!p) return false; h.focus({ preventScroll: true }); const s = getSelection(), g = document.createRange(); g.selectNodeContents(p); g.collapse(false); s.removeAllRanges(); s.addRange(g); return true; }, n, host); await sleep(100);
  if (ok) await cdp.send("Input.insertText", { text }); await sleep(750);
  if (host === "body"){ await ev(cdp, `(() => { const b = [...document.querySelectorAll("#m5Tools button")].find(b => b.offsetWidth && b.getAttribute("data-i") === "pen"); if (b && document.body.classList.contains("m5type")) b.click(); })()`); await tool("pen"); } await sleep(150); };
try {
  for (const seed of SEEDS){
    let a = seed * 7919 + 13; const r = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }, X = () => W * (.2 + r() * .45), Y = () => H * (.34 + r() * .4);
    const fx = await fixture(seed); await openNote(cdp, fx, 0, { immerse: false }); await sleep(400);
    await call(cdp, function(){ window.__errs = []; addEventListener("error", e => __errs.push(String(e.message))); addEventListener("unhandledrejection", e => __errs.push("promise: " + String(e.reason && e.reason.stack || e.reason).slice(0, 300))); window.confirm = () => true; const s = document.createElement("style"); s.textContent = ".favbar,.favdot,.jumpbar,.jumpdot,.dockrail,.edgestack,.edgetab,.toast,.hint,#hint,#notice{visibility:hidden !important}"; document.head.appendChild(s); });
    await ev(cdp, `document.body.dataset.focus !== "1" && document.getElementById("focusBtn").click(); 1`); await sleep(500);
    const go = async id => { await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${id}"; 1`); for (let i = 0; i < 80 && await here() !== id; i++) await sleep(40); await calm(); };
    const S = [await state(fx.nbId)], did = [];
    for (let i = 0; i < STEPS; i++){
      const k = r(); let what = "", pages = Object.keys(S[S.length - 1].pages); await calm();
      if (k < .24){ what = "write"; await tool("pen"); const x = X(), y = Y(); await pen(Array.from({ length: 14 }, (_, j) => [x + j * 6, y + Math.sin(j * .9) * 9])); }
      else if (k < .30){ what = "tape"; await ev(cdp, `document.querySelector('#favBar [data-fav="tape"]').click()`); await sleep(200); const x = X(), y = Y(); await pen(line(x, y, x + 120, y + 2)); await click("tool_marker", 80); await click("tool_pen", 80); }
      else if (k < .38){ what = "rub out strokes"; await tool("eraser"); await call(cdp, function(){ const s = document.getElementById("eraseMode"); s.value = "all"; s.dispatchEvent(new Event("change")); }); const x = X(), y = Y(); await pen(line(x, y, x + 40, y + 90)); await tool("pen"); }
      else if (k < .45){ what = "rub out a part"; await tool("eraser"); await call(cdp, function(){ const s = document.getElementById("eraseMode"); s.value = "area"; s.dispatchEvent(new Event("change")); }); const x = X(), y = Y(); await pen(line(x, y, x + 20, y + 160)); await tool("pen"); }
      else if (k < .60){ await tool("lasso"); await sleep(420); const top = r() < .35, x = W * .1, y = top ? H * .1 : Y() - 60; await pen(line(x, y, W * .85, y + 90 + r() * 160)); await sleep(350); const c = await call(cdp, function(){ return document.getElementById("lassoBar").hidden ? null : MarginDiag.lasso(); }), j = r();
        if (!c) what = "lasso, nothing in it"; else if (j < .6){ what = "lasso and drag"; await pen(line(c[0], c[1], c[0] + 20 + r() * 50, c[1] + 20 + r() * 70)); } else if (j < .8){ what = "lasso and delete"; await click("lassoDelete", 300); } else { what = "lasso, copy, paste"; await click("lassoCopy"); await click("lassoPaste", 500); }
        await ev(cdp, `document.getElementById("lassoBar").hidden || document.getElementById("lassoDone").click()`); await tool("pen"); await sleep(120); }
      else if (k < .74){ what = "type"; await typed(Math.floor(r() * 3), ["alpha ", "beta ", "gamma "][Math.floor(r() * 3)], r); }
      else if (k < .80){ what = "a picture"; await call(cdp, async function(hue){ const c = document.createElement("canvas"); c.width = 200; c.height = 120; const g = c.getContext("2d"); g.fillStyle = `hsl(${hue} 70% 70%)`; g.fillRect(0, 0, 200, 120); const f = new File([await new Promise(r => c.toBlob(r, "image/png"))], "p.png", { type: "image/png" }), d = new DataTransfer(); d.items.add(f); const i = document.getElementById("imgFile"); i.addEventListener("click", e => e.preventDefault(), { once: true }); i.click(); i.files = d.files; i.dispatchEvent(new Event("change", { bubbles: true })); }, Math.round(r() * 360)); await sleep(1300); await ev(cdp, `document.getElementById("imgBar").hidden || document.getElementById("imgDone").click()`); await sleep(150); await tool("pen"); }
      else if (k < .86){ what = "a new page"; await click("insertPageBtn", 1100); }
      else if (k < .90 && pages.length > 2){ what = "this page thrown away"; await click("deleteNoteBtn", 900); const l = Object.keys((await state(fx.nbId)).pages); await go(l[Math.floor(r() * l.length)]); }
      else if (k < .96){ what = "(another page)"; await go(pages[Math.floor(r() * pages.length)]); }
      else { what = "(the short note)"; await click("sumBtn", 1300); if (await ev(cdp, `MarginDiag.sheet().open && !!MarginDiag.sheet().page`)){ await typed(0, "note ", r, "pracText"); if (!await ev(cdp, `document.getElementById("pracText").querySelector("p")`)) await sleep(10); } await click("sumBtn", 700); if (await ev(cdp, `MarginDiag.sheet().open`)) await ev(cdp, `document.getElementById("sumBtn").click()`); await sleep(400); }
      await calm(); const s = await state(fx.nbId); if (key(s) !== key(S[S.length - 1])){ S.push(s); did.push(what + "@" + (await here()).slice(-4)); } else did.push("(" + what + ": nothing)"); if (SAY) console.log("     ", seed, i, did[did.length - 1]);
    }
    const end = S[S.length - 1], known = new Map(S.map((s, i) => [key(s), i])), walk = async (b, name) => { let n = 0; const odd = []; while (await can(b) && n < STEPS * 3){ const p = await here(); await press(b); n++; await sleep(300); await calm(); if (await here() !== p){ await sleep(700); await calm(); } const s = await state(fx.nbId); if (!known.has(key(s))){ let best = null; S.forEach((x, i) => { const d = JSON.stringify(differ(x, s)); if (!best || d.length < best[1].length) best = [i, d]; }); odd.push(name + " " + n + ", nearest to " + best[0] + " (" + did.filter(d => !/^\(.*nothing\)$/.test(d))[best[0] - 1] + "): " + best[1].slice(0, 700)); } } return { n, odd }; };
    const u = await walk("gUndo", "Undo"), first = await state(fx.nbId);
    T.eq(`seed ${seed}: ${S.length - 1} changes, Undo ${u.n} times: the notebook is what it was at the start`, key(first) === key(S[0]), { did, differ: differ(S[0], first) });
    const ord = (x, y) => Object.keys(x.ord).filter(k => y.ord[k] != null && x.ord[k] !== y.ord[k]).map(k => k.slice(-4)); T.eq(`seed ${seed}: and its strokes lie in the same order`, key(first) !== key(S[0]) || !ord(S[0], first).length, ord(S[0], first));
    const m = await walk("gRedo", "Redo"), again = await state(fx.nbId);
    T.eq(`seed ${seed}: Redo ${m.n} times: the notebook is what it was at the end`, key(again) === key(end), { did, differ: differ(end, again) });
    if (u.odd.length || m.odd.length){ console.log(`   seed ${seed}: states on the way that had not been there before: ${u.odd.length} back, ${m.odd.length} forward`); for (const o of u.odd.slice(0, SAY ? 9 : 3).concat(m.odd.slice(0, SAY ? 9 : 2))) console.log("      " + o); }
    const errs = await ev(cdp, `(window.__errs || []).slice(0, 3)`); T.eq(`seed ${seed}: no error on the way`, !errs || !errs.length, errs);
  }
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
