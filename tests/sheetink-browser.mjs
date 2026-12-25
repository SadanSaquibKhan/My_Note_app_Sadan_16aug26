/* A working sheet's handwriting is never written out while it is still being read (b211).

   A sheet opens with an empty list of strokes and its real handwriting arrives
   a moment later. A save that happened in that moment — closing the sheet at
   once, turning its page, the sync that runs every 45 seconds — wrote the empty
   list over the real one, and the sheet's handwriting was gone for good.

   Run: node tests/browser-run.mjs sheetink */
import { openTab, makeFixture, openNote, penStroke, line, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: 876, height: 1300, dpr: 1 });
const cdp = tab.cdp;
const click = id => ev(cdp, `document.getElementById(${JSON.stringify(id)}).click()`);
const sheetBox = () => call(cdp, function(){ const r = document.getElementById("pracPaper").getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height, shown: !document.getElementById("pracSheet").hidden }; });
const sheetInk = parent => call(cdp, async function(parent){ const list = await MarginCore.practicesFor(parent); if (!list || !list.length) return null;
  const k = await MarginCore.workInk(list[0].id); return { id: list[0].id, n: (k.strokes || []).length, html: (list[0].html || "").length }; }, parent);
try {
  const fx = await makeFixture(cdp, { pages: 3, lines: 20 });
  const P = fx.pages;
  await openNote(cdp, fx, 1);
  T.head("(setup) a working sheet with three strokes on it:");
  await click("pracBtn"); await sleep(900);
  let b = await sheetBox();
  T.eq("the sheet opened", b.shown && b.h > 100, b);
  for (let k = 0; k < 3; k++){ await penStroke(cdp, line(b.l + 80 + k * 60, b.t + 70, b.l + 120 + k * 60, b.t + 110, 8)); await sleep(120); }
  await sleep(900);
  await click("pracClose"); await sleep(900);
  let s = await sheetInk(P[1].id);
  T.eq("its three strokes are in storage", s && s.n === 3, s);

  T.head("closed again before its handwriting had finished arriving:");
  await call(cdp, function(){ const C = MarginCore; window.__origWorkInk = C.workInk; C.workInk = function(id){ return new Promise(function(r){ setTimeout(r, 900); }).then(function(){ return window.__origWorkInk(id); }); }; });
  await click("pracBtn"); await sleep(300);
  await click("pracClose"); await sleep(1800);
  await call(cdp, function(){ MarginCore.workInk = window.__origWorkInk; });
  s = await sheetInk(P[1].id);
  T.eq("the three strokes are still in storage", s && s.n === 3, s);

  T.head("a save that arrives while the handwriting is still on its way (what the 45-second sync does):");
  await call(cdp, function(){ const C = MarginCore; C.workInk = function(id){ return new Promise(function(r){ setTimeout(r, 1200); }).then(function(){ return window.__origWorkInk(id); }); }; });
  await click("pracBtn"); await sleep(300);
  /* typing in the note forces the same flush the sync makes */
  await ev(cdp, `(function(){ var e = new Event("visibilitychange"); Object.defineProperty(document, "visibilityState", { configurable: true, get: function(){ return "hidden"; } }); document.dispatchEvent(e); delete document.visibilityState; return true; })()`);
  await sleep(1700);
  await call(cdp, function(){ MarginCore.workInk = window.__origWorkInk; });
  s = await sheetInk(P[1].id);
  T.eq("the three strokes are still in storage", s && s.n === 3, s);
  b = await sheetBox();
  T.eq("(setup) the sheet is still open, with its handwriting now arrived", b.shown);

  T.head("and the ordinary way still saves:");
  await penStroke(cdp, line(b.l + 90, b.t + 180, b.l + 150, b.t + 215, 8)); await sleep(900);
  await click("pracClose"); await sleep(900);
  s = await sheetInk(P[1].id);
  T.eq("a fourth stroke drawn on the open sheet is stored with the other three", s && s.n === 4, s);

  T.head("a short note's marker on the page opens the short note (it said \"no longer there\"):");
  await openNote(cdp, fx, 0);
  await click("sumBtn"); await sleep(1500);
  const sheetNow = () => call(cdp, function(){ const sh = document.getElementById("pracSheet"); const m = sh.querySelector(".pracmark"); const h = document.getElementById("hint"), n = document.getElementById("noticeText");
    return { shown: !sh.hidden && !sh.classList.contains("off"), mark: m ? m.textContent : "", said: (h ? h.textContent : "") + " | " + (n ? n.textContent : "") }; });
  let sh = await sheetNow();
  T.eq("(setup) Sum up opened a short note", sh.shown && /SHORT/i.test(sh.mark), sh);
  await click("pracClose"); await sleep(1000);
  const pin = await call(cdp, function(){ const p = document.querySelector("#body span.pracpin"); return p ? { id: p.getAttribute("data-pracid"), text: p.textContent } : null; });
  T.eq("(setup) the page carries the short note's marker", !!(pin && pin.id), pin);
  await call(cdp, function(){ const p = document.querySelector("#body span.pracpin"); p.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerType: "touch", clientX: 5, clientY: 5 })); });
  await sleep(1500);
  sh = await sheetNow();
  T.eq("tapping the marker opens that short note", sh.shown && /SHORT/i.test(sh.mark), sh);
  T.eq("and nothing says it is no longer there", !/no longer there/i.test(sh.said), sh.said);
  await call(cdp, function(){ const p = document.querySelector("#body span.pracpin"); p.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerType: "touch", clientX: 5, clientY: 5 })); });
  await sleep(1000);
  sh = await sheetNow();
  T.eq("tapping it again hides the sheet", !sh.shown, sh);
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
