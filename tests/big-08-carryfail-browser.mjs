/* Handwriting that goes over to the page it lies on, while storage refuses that page (30 Dec 2026, the big reading, 08-4).

   carryInk saves the new page first and then takes the stroke off the old one. b246 took it off the old page also when the new one had been refused
   (a full device): in storage it was on neither, and closing the app then was the end of it.   Run: node tests/all.mjs browser big-08-carryfail */
import { openTab, openNote, call, ev, sleep, penStroke, line, kit } from "./_browser.mjs";
const T = kit(), LOW = 1300, tab = await openTab({ width: 876, height: 1300, dpr: 1 }), cdp = tab.cdp;
const fixture = (n, over) => call(cdp, async function(n, over, low){
  const C = MarginCore; await C.setMeta("inkPin", 41);          /* fixed to the paper, as the tablet does it by itself: 41 is what it is anyway when held upright */
  const nb = await C.createNotebook("__cross " + Date.now(), "slate"), sec = (await C.sectionsIn(nb.id))[0], made = [], first = (await C.notesIn(nb.id))[0];
  for (let i = 0; i < n; i++){ const p = i ? await C.createNote(nb.id, "S1P" + (i + 1), sec.id) : first; await C.saveNote(p.id, { title: "S1P" + (i + 1), sectionId: sec.id, html: "" }); const k = await C.getPageInk(p.id, { create: true }), st = [];
    const mk = (x, y, len) => { const s = C.newStroke("pen", "ink", 3), q = []; for (let t = 0; t <= len; t += 6) q.push(x + t, y + 6 * Math.sin(t / 9), .6); s.pts = q; st.push(s); return s.id; };
    const ids = [mk(120, 300, 90), mk(120, low, 90)]; if (over && i === 0) ids.push(mk(420, 1524 + 160, 110)); await C.saveAsset(k.id, { strokes: st }); made.push({ id: p.id, n: i + 1, ids }); }
  return { nbId: nb.id, pages: made }; }, n, over, LOW);
const hide = () => call(cdp, function(){ if (document.getElementById("__only")) return; const s = document.createElement("style"); s.id = "__only"; s.textContent = ".favbar,.favdot,.jumpbar,.jumpdot,.navchip,.dockrail,.edgestack,.edgetab,.scrolldot,.zoompop,.endkit,.barrail,#hint,#penTip,.immerseout,.hovernib{visibility:hidden !important}"; document.head.appendChild(s); });
const stored = id => call(cdp, async function(id){ const a = await MarginCore.getPageInk(id), g = (a && a.removed) || {}, b = (a && a.restored) || {}; return ((a && a.strokes) || []).filter(s => g[s.id] == null || b[s.id] >= g[s.id]).map(s => { const y = s.pts.filter((_, i) => i % 3 === 1), x = s.pts.filter((_, i) => i % 3 === 0); return { id: s.id, y0: Math.round(Math.min(...y)), y1: Math.round(Math.max(...y)), x0: Math.round(Math.min(...x)), x1: Math.round(Math.max(...x)) }; }); }, id);
const geo = () => call(cdp, function(){ const $ = i => document.getElementById(i), p = $("paper"), s = p.querySelector(".sheet").getBoundingClientRect(), z = parseFloat(p.style.getPropertyValue("--z")) || 1, f = (w, q, c) => { const e = $(w); if (!e || e.hidden || e.classList.contains("thin") || !$(q).offsetParent) return null; const r = $(q).getBoundingClientRect(); return { id: $(c).getAttribute("data-for"), top: r.top, bottom: r.bottom, left: r.left }; }; return { hand: $("body").dataset.noteId, top: s.top, bottom: s.bottom, left: s.left, right: s.right, z, x0: s.left - MarginDiag.inkInset() * z, up: f("prevPeek", "prevPeekPage", "prevPeekInk"), down: $("pageEnd").hidden ? null : f("nextPeek", "nextPeekPage", "nextPeekInk"), strokes: MarginDiag.strokes().length, caught: $("lassoBar").hidden ? 0 : 1 }; });
const scrollBy = async d => { for (let left = Math.abs(d); left > 0; left -= 150){ await call(cdp, function(s){ document.getElementById("paper").scrollTop += s; }, Math.sign(d) * Math.min(150, left)); await sleep(30); } await sleep(350); };
const tool = async id => { await ev(cdp, `document.getElementById("${id}").click()`); await sleep(120); };
const loop = async (x0, y0, x1, y1) => (await ev(cdp, `/Box/.test(document.getElementById("lassoShapeBtn").textContent)`)) ? line(x0, y0, x1, y1, 16) : [...line(x0, y0, x1, y0, 8), ...line(x1, y0, x1, y1, 6), ...line(x1, y1, x0, y1, 8), ...line(x0, y1, x0, y0 + 2, 6)];
const refuse = id => call(cdp, function(id){
  if (!window.__put){ window.__put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function(v){ if (window.__no && v && v.strokes && v.noteId === window.__no){ window.__refused = (window.__refused || 0) + 1; throw new DOMException("The storage is full", "QuotaExceededError"); } return window.__put.apply(this, arguments); }; }
  window.__no = id; return window.__refused || 0; }, id);
try {
  const fx = await fixture(3, true), over = fx.pages[0].ids[2], [A, B] = [fx.pages[0].id, fx.pages[1].id];
  await openNote(cdp, fx, 1); await hide(); await sleep(600); await scrollBy(-200); const g = await geo(), x = g.x0 + 470 * g.z, y = g.up ? g.up.top + 1690 * g.z : -1;
  await refuse(B); await tool("tool_lasso"); await penStroke(cdp, await loop(x - 90, y - 50, x + 100, y + 50), { stepMs: 5 }); await sleep(500);
  T.eq("(setup) caught, on the page it lies on", (await geo()).caught === 1); await sleep(3000);
  let a = await stored(A), b = await stored(B);
  T.eq("(setup) that page could not be saved", await refuse(B) > 0 && b.length === 2, [await refuse(B), b]);
  T.eq("so the old page still has it in storage", a.some(s => s.id === over), a);
  await refuse(null); await sleep(13000); a = await stored(A); b = await stored(B);
  T.eq("storage takes it again: it is on the new page, and only there", b.length === 3 && a.length === 2 && !a.some(s => s.id === over), [a, b]);
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
