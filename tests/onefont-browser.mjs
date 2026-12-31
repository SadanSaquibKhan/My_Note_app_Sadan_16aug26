/* Typed lines end at the same word on every device, for ever (b252).
   Measured on 31 Dec 2026: one paragraph took 24 lines in one font and 30 in another, and already the second line began with another word. Every device set typed words in a font of
   its own, and "Size of the words" moved the words of all pages at once. Handwriting stands still, so it stood on other words. Now the letters are inside the file, and a page keeps
   what it was written with (`look`).
   "Another device" is here: the same page with quite another font as the font of the device.
   Run: node tests/browser-run.mjs onefont          (b251 fails the parts "a new page", "Settings" and "written on by hand") */
import { openTab, openNote, call, ev, sleep, kit, waitFor, APP } from "./_browser.mjs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, tab = await openTab({ width: W, height: H, dpr: 1 }), cdp = tab.cdp;
const LONG = "The photoplethysmogram of the forearm carries two signals at once: a slow one, which follows the venous pool, and a fast one, which follows the heart. Between them lies a factor of one hundred, and every front end that wants to see both has to decide where it spends its bits. A servo loop around the light source removes the slow part before it reaches the amplifier, so that the gain of the first stage may be chosen for the fast part alone.";
const HTML = `<h1>The servo loop and what is left of it</h1><p>${LONG}</p><h2>How it was measured, once with the lamp switched off</h2><p>We therefore measure the residue in <b>two ways, once with the lamp switched off and once with a fixed resistor</b> in place of the skin, and <i>subtract the smaller from the larger. Whoever repeats this at home should keep the room dark</i>, let the electronics warm up for ten minutes.</p><ul><li>${LONG.slice(0, 190)}</li><li>Second, and shorter: x \u2264 7 \u2192 y \u2248 4.5 \u03bcV, \u2211 of all, \u2713 done</li></ul><p><code>for (i = 0; i &lt; n; i++) sum += a[i] * w[i];</code> and more words after it so that the line is broken somewhere behind the code, as it is on a real page.</p><h3>A smaller heading</h3><p>${LONG}</p>`;
/* the first word of every line and how far down it stands, in units of the page */
const lines = (sel = "#body") => call(cdp, function(sel){
  const b = document.querySelector(sel); if (!b) return null; const z = parseFloat(document.getElementById("paper").style.getPropertyValue("--z")) || 1, top = b.getBoundingClientRect().top, out = [], w = document.createTreeWalker(b, 4); let n, last = null; const r = document.createRange();
  while ((n = w.nextNode())){ const re = /\S+/g; let m; while ((m = re.exec(n.data))){ r.setStart(n, m.index); r.setEnd(n, m.index + 1); const q = r.getBoundingClientRect(); if (!q.width) continue; const mid = (q.top + q.bottom) / 2; if (last === null || mid > last + 9 * z || mid < last - 9 * z) out.push([m[0], Math.round((mid - top) / z * 2) / 2]); last = mid; } }
  return out; }, sel);
const words = l => (l || []).map(x => x[0]).join(" "), same = (a, b) => words(a) === words(b), high = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(x[1] - b[i][1]) <= 2);
/* this device's own font, for everything that has none of its own */
const device = async font => { await call(cdp, function(font){ let s = document.getElementById("__dev"); if (!s){ s = document.createElement("style"); s.id = "__dev"; document.head.appendChild(s); } s.textContent = font ? `body{font-family:${font}} :root{--display:${font};--mono:${font}}` : ""; }, font); await sleep(350); };
const zoom = async pct => { await call(cdp, function(pct){ const now = () => parseFloat(document.getElementById("zoomLabel").textContent) || 100; for (let i = 0; i < 60 && now() < pct - 4; i++) document.getElementById("zoomIn").click(); for (let i = 0; i < 60 && now() > pct + 4; i++) document.getElementById("zoomOut").click(); }, pct); await sleep(600); };
const setting = async (id, v) => { await call(cdp, function(id, v){ const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); }, id, String(v)); await sleep(500); };
const look = id => call(cdp, async function(id){ return (await MarginCore.getNote(id)).look || null; }, id);
const pen = async (x0, y0, x1, y1) => { const at = (type, x, y, b) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: b ? "left" : "none", buttons: b ? 1 : 0, clickCount: b ? 1 : 0, pointerType: "pen", force: b ? .5 : 0 });
  await at("mouseMoved", x0, y0); await sleep(60); await at("mousePressed", x0, y0, 1); for (let i = 1; i <= 14; i++){ await at("mouseMoved", x0 + (x1 - x0) * i / 14, y0 + (y1 - y0) * i / 14, 1); await sleep(12); } await at("mouseReleased", x1, y1, 1); await sleep(1700); };
const strokes = id => call(cdp, async function(id){ const k = await MarginCore.getPageInk(id); return k ? k.strokes.length : 0; }, id);
const rule = () => call(cdp, function(){ const s = document.querySelector("#paper > .sheet, #paper .sheet"), b = getComputedStyle(s).backgroundSize; return (/([\d.]+)px/.exec(b) || [])[1] || b; });
const press = id => call(cdp, function(id){ const b = document.getElementById(id), e = t => new PointerEvent(t, { bubbles: true, pointerId: 7, pointerType: "mouse", button: 0 }); b.dispatchEvent(e("pointerdown")); b.dispatchEvent(e("pointerup")); }, id);
try {
  const nb = await call(cdp, async function(html){
    const C = MarginCore, nb = await C.createNotebook("__font " + Date.now(), "slate"), sec = (await C.sectionsIn(nb.id))[0], first = (await C.notesIn(nb.id))[0], ids = [];
    for (let i = 0; i < 6; i++){ const n = i ? await C.createNote(nb.id, "S1P" + (i + 1), sec.id) : first; await C.saveNote(n.id, { title: "S1P" + (i + 1), html: html }); ids.push(n.id); }
    /* a page as an older Margin made it: it says nothing about its look */
    for (const i of [3, 4]) await C.modify("notes", ids[i], function(n){ delete n.look; n.lastEdited++; return n; });
    return { nbId: nb.id, pages: ids.map(id => ({ id })) }; }, HTML);
  const P = nb.pages.map(p => p.id);

  T.head("a new page:");
  T.eq("it is born with the number of its letters", JSON.stringify(await look(P[1])) === '{"f":1}', await look(P[1]));
  await openNote(cdp, nb, 1); await sleep(400);
  const a = await lines(); T.eq("it is laid out in several dozen lines", a.length > 18, a.length);
  await device('"DejaVu Serif"'); const b = await lines(); T.eq("a device with quite another font: every line begins with the same word", same(a, b), [words(a).slice(0, 160), words(b).slice(0, 160)]);
  T.eq("and stands at the same height", high(a, b), [a.slice(-2), b.slice(-2)]);
  await device('"DejaVu Sans Mono"'); T.eq("a third one, too", same(a, await lines()) && high(a, await lines())); await device("");
  for (const z of [62, 80, 133, 190]){ await zoom(z); const l = await lines(); T.eq("at " + z + " % the same", same(a, l) && high(a, l), [same(a, l), a.map((x, i) => l[i] ? [x[0], x[1], l[i][1]] : x).filter(x => Math.abs(x[1] - x[2]) > 2)]); } await zoom(100);
  const fam = await call(cdp, function(){ const f = e => getComputedStyle(e).fontFamily.split(",")[0].replace(/"/g, ""); return [f(document.querySelector("#body p")), f(document.querySelector("#body h1")), f(document.querySelector("#body code")), f(document.querySelector("#noteTitle")), getComputedStyle(document.querySelector("#body h1")).fontSize]; });
  T.eq("words and headings in the letters inside the file, code in the typewriter; the buttons keep the font of the device", fam[0] === "Margin Text" && fam[1] === "Margin Text" && fam[2] === "Margin Mono" && !/Margin/.test(fam[3]), fam);
  T.eq("a heading is as large as it was (24)", fam[4] === "24px", fam);

  T.head("it is laid out once, not twice:");
  await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__hs = []; (function f(){ const b = document.getElementById("body"); if (b && b.textContent.length > 500){ const p = b.querySelectorAll("p"); const z = parseFloat(getComputedStyle(b.closest(".sheet")).zoom) || 1; __hs.push(Math.round((p[p.length - 1].getBoundingClientRect().bottom - b.getBoundingClientRect().top) / z)); } requestAnimationFrame(f); })();` });
  await openNote(cdp, nb, 1, { immerse: false }); await sleep(900);
  const hs = await call(cdp, function(){ return [...new Set(__hs)]; }); T.eq("from the first picture on, the foot of the words stands where it stays", Math.max(...hs) - Math.min(...hs) <= 1, hs);

  T.head("above and below, and in a still:");
  await openNote(cdp, nb, 2); await sleep(500);
  { const l = await lines("#prevPeekBody"); T.eq("the page above shows the same lines as in hand", same(a, l) && high(a, l), [same(a, l), a.map((x, i) => l[i] ? [x[0], x[1], l[i][1]] : x).filter(x => Math.abs(x[1] - x[2]) > 2)]); }

  T.head("written on by hand, it keeps its size:");
  await openNote(cdp, nb, 1); await sleep(400); const n0 = await strokes(P[1]);
  await pen(W * .45, 420, W * .7, 440); const k1 = await look(P[1]);
  T.eq("one stroke, and the page has written down its size and its lines", await strokes(P[1]) === n0 + 1 && k1 && k1.f === 1 && k1.s === 16 && k1.l === 28, [n0, await strokes(P[1]), k1]);
  T.eq("nothing moved by it", same(a, await lines()) && high(a, await lines()));
  await setting("setFontSize", 20); await setting("setLineHeight", 34);
  const c = await lines(); T.eq("Size of the words 20, lines 34: this page stays as it is", same(a, c) && high(a, c), [words(a).slice(0, 120), words(c).slice(0, 120)]); T.eq("its ruled lines too", await rule() === "28", await rule());
  await openNote(cdp, nb, 1); T.eq("also when it is opened again", same(a, await lines()) && high(a, await lines()) && await rule() === "28", await rule());
  await openNote(cdp, nb, 2); await sleep(300); const d = await lines();
  T.eq("a page without handwriting takes the new size", !same(a, d) && await rule() === "34", [await rule(), words(d).slice(0, 100)]); T.eq("the page above it does not", same(a, await lines("#prevPeekBody")), words(await lines("#prevPeekBody")).slice(0, 120));
  T.eq("its headings grow with it", await call(cdp, function(){ return getComputedStyle(document.querySelector("#body h1")).fontSize; }) === "30px");

  T.head("he can change it all the same:");
  await openNote(cdp, nb, 1, { immerse: false }); await sleep(400);
  const box = () => call(cdp, function(){ const b = document.getElementById("lookHere"); return { t: b.textContent, b: b.querySelector("button") ? b.querySelector("button").textContent : "" }; });
  await setting("setFontSize", 20); const s1 = await box(); T.eq("Settings says why the page did not change, and offers it", /keeps its size \(16, lines 28\)/.test(s1.t) && s1.b === "Change this page too", s1);
  await call(cdp, function(){ document.querySelector("#lookHere button").click(); }); await sleep(900); const e = await lines(), k2 = await look(P[1]);
  T.eq("one tap: size 20, lines 34", k2.s === 20 && k2.l === 34 && same(d, e), [k2, words(e).slice(0, 100)]); T.eq("and the question is gone", !(await box()).b, await box());
  await press("gUndo"); await sleep(1200); T.eq("Undo: as it was written", JSON.stringify(await look(P[1])) === JSON.stringify(k1) && same(a, await lines()), [await look(P[1]), words(await lines()).slice(0, 100)]);
  await call(cdp, function(){ document.getElementById("gRedo").click(); }); await sleep(1200); T.eq("Redo: 20 and 34 again", (await look(P[1])).s === 20 && same(d, await lines()), await look(P[1]));
  await setting("setFontSize", 16); await setting("setLineHeight", 28);

  T.head("a page from an older Margin:");
  await openNote(cdp, nb, 3); await sleep(400); const o1 = await lines(), of = await call(cdp, function(){ return [getComputedStyle(document.querySelector("#body p")).fontFamily, document.querySelector("#body").closest(".sheet").className]; });
  T.eq("is set in the font of the device, as it always was", /^"Segoe UI"/.test(of[0]) && !/look1/.test(of[1]), of);
  await pen(W * .45, 420, W * .7, 440); const k3 = await look(P[3]);
  T.eq("a stroke on it: it keeps its size, and the font of the device, because the letters inside the file are wider or narrower here", k3 && k3.f === 0 && k3.s === 16 && k3.l === 28, k3); T.eq("nothing moved", same(o1, await lines()) && high(o1, await lines()));
  await openNote(cdp, nb, 3); T.eq("nor when it is opened again", same(o1, await lines()) && high(o1, await lines()));
  /* a tablet whose own font is the one inside the file (most Android tablets) */
  await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `document.addEventListener("DOMContentLoaded", function(){ var s = document.createElement("style"); s.textContent = 'body{font-family:"Margin Text","Margin Signs","Margin Ticks"} :root{--display:"Margin Text";--mono:"Margin Mono"}'; document.head.appendChild(s); });` });
  await openNote(cdp, nb, 4); await sleep(400); const r1 = await lines(); T.eq("on a tablet whose own font is the same one it looks as on a new page", same(a, r1), words(r1).slice(0, 120));
  await pen(W * .45, 420, W * .7, 440); const k4 = await look(P[4]); T.eq("a stroke on it there: it is given the letters inside the file", k4 && k4.f === 1 && k4.s === 16, k4); T.eq("nothing moved", same(r1, await lines()) && high(r1, await lines()));
  await openNote(cdp, nb, 4); T.eq("so from now on every device shows it like that", same(r1, await lines()) && /look1/.test(await call(cdp, function(){ return document.querySelector("#body").closest(".sheet").className; })));

  T.head("copies and new pages:");
  const copy = await call(cdp, async function(id){ const n = await MarginCore.duplicateNote(id); return n.look || (n.note && n.note.look) || null; }, P[1]); T.eq("a copy looks like the page", copy && copy.s === 20 && copy.l === 34, copy);
  const kinds = await call(cdp, async function(id){ const C = MarginCore, s = await C.createSummaryFor(id, null), w = await C.addPracticePage(id); return [s.look, (w.note || w).look]; }, P[2]); T.eq("a short note and a working page are born with it, too", kinds.every(k => k && k.f === 1), kinds);
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e).slice(0, 500)); }
const bad = T.done(); await tab.close(); process.exit(bad ? 1 : 0);
