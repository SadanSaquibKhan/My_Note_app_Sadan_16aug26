/* One step back (the big reading, helper 16): what one Undo takes, one Redo brings, and nothing else goes with it.
     A  words typed a moment ago are in the step, not lost with it
     B  something moved with the lasso stays where it was put when the word typed after it is taken back
     C  typed words deleted with the lasso on a short note are a step
     D  a page that was left before its handwriting had arrived keeps its own steps, and gets none of another page's
     E  one rub over several strokes: they come back in the order in which they lay
   Run: node tests/browser-run.mjs big-16      ONLY=A,B for some of them
   C and E are found and not repaired here (C belongs to helper 06): they run only when asked for, ONLY=C,E */
import { openTab, openNote, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, ONLY = (process.env.ONLY || "A,B,D").split(",");
const tab = await openTab({ width: W, height: H, dpr: 1 }), cdp = tab.cdp;
const mouse = (type, x, y, o = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !o.buttons ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1, ...o });
const pen = async pts => { await mouse("mouseMoved", pts[0][0], pts[0][1], { pointerType: "pen" }); await mouse("mousePressed", pts[0][0], pts[0][1], { pointerType: "pen", buttons: 1, force: .5 }); for (const p of pts.slice(1)){ await mouse("mouseMoved", p[0], p[1], { pointerType: "pen", buttons: 1, force: .5 }); await sleep(7); } const e = pts[pts.length - 1]; await mouse("mouseReleased", e[0], e[1], { pointerType: "pen" }); await sleep(260); };
const line = (x0, y0, x1, y1, n = 14) => Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]);
const tool = async t => { if (await ev(cdp, `document.getElementById("tool_${t}").getAttribute("aria-pressed")`) !== "true") await ev(cdp, `document.getElementById("tool_${t}").click()`); await sleep(120); };
const undo = async (k = "gUndo", ms = 250) => { await ev(cdp, `(function(){ var b = document.getElementById("${k}"), o = { bubbles: true, pointerId: 7, pointerType: "mouse" }; b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); b.click(); })()`); await sleep(ms); }, redo = ms => undo("gRedo", ms);
const words = (host = "body") => call(cdp, function(host){ return [...document.querySelectorAll("#" + host + " > p, #" + host + " > div")].map(p => p.textContent.replace(/[\u200b\u00a0]/g, " ").trim()).filter(Boolean).join(" | "); }, host);
const ink = () => ev(cdp, `MarginDiag.strokesFull().length`);
const typing = async on => { await sleep(on ? 1750 : 0); await call(cdp, function(on){ const kb = [...document.querySelectorAll(on ? "#inkTools button" : "#m5Tools button")].find(b => b.getAttribute("data-i") === (on ? "keyboard" : "pen") && (on || b.offsetWidth)); if (kb && document.body.classList.contains("m5type") !== on) kb.click(); }, on); await sleep(120); };
const caret = (n, host = "body") => call(cdp, function(n, host){ const h = document.getElementById(host), p = h.querySelectorAll("p")[n], s = getSelection(), g = document.createRange(); h.focus({ preventScroll: true }); g.selectNodeContents(p); g.collapse(false); s.removeAllRanges(); s.addRange(g); }, n, host);
const put = text => cdp.send("Input.insertText", { text });
const book = (pages, strokes) => call(cdp, async function(pages, strokes){
  const C = MarginCore, nb = await C.createNotebook("__one step " + Date.now(), "slate"), sec = (await C.sectionsIn(nb.id))[0], out = [];
  for (let i = 0; i < pages.length; i++){ const n = i ? await C.createNote(nb.id, "S1P" + (i + 1), sec.id) : (await C.notesIn(nb.id))[0]; await C.saveNote(n.id, { title: "S1P" + (i + 1), sectionId: sec.id, html: pages[i] });
    const k = await C.getPageInk(n.id, { create: true }), st = []; for (let j = 0; j < strokes; j++){ const s = C.newStroke("pen", "ink", 3), p = []; for (let q = 0; q < 20; q++) p.push(160 + q * 12, 420 + 300 * (i % 2) + j * 40, .5); s.pts = p; st.push(s); } await C.saveAsset(k.id, { strokes: st }); out.push({ id: n.id, n: i + 1 }); }
  return { nbId: nb.id, pages: out }; }, pages, strokes);
const open = async (fx, i) => { await openNote(cdp, fx, i, { immerse: false }); await call(cdp, function(){ window.__errs = []; addEventListener("error", e => __errs.push(String(e.message))); window.confirm = () => true; }); await ev(cdp, `document.body.dataset.focus !== "1" && document.getElementById("focusBtn").click(); 1`); await sleep(500); };
const P = "<p>first words here</p><p>second line of words</p><p>third</p>";
try {
  if (ONLY.includes("A")){ T.head("A. Undo at once after typing");
    let fx = await book([P], 2); await open(fx, 0); await typing(true); await caret(2);
    await put(" one"); await sleep(900); await put(" two"); await sleep(60); await undo(); const u = await words(); await sleep(900); await redo(); await sleep(300); const r = await words();
    if (!/two/.test(r)) await redo(); const r2 = await words();
    T.eq("Undo takes the last word, not the one before it as well", /third one$/.test(u), u); T.eq("Redo brings it again: nothing that was typed is lost", /third one two$/.test(r2), r2);
    fx = await book([P], 2); await open(fx, 0); await tool("pen"); await pen(line(200, 800, 420, 830)); const n0 = await ink(); await typing(true); await caret(2); await put(" word"); await sleep(60); await undo(); await sleep(900); const n1 = await ink(), w1 = await words();
    T.eq("a stroke, then a word, and Undo at once: the word goes, the stroke stays", n0 === 3 && n1 === 3 && /third$/.test(w1), [n0, n1, w1]);
    for (let i = 0; i < 3; i++) await redo(); T.eq("and all of it can be brought again", await ink() === 3 && /third word$/.test(await words()), [await ink(), await words()]); }

  if (ONLY.includes("B")){ T.head("B. words moved with the lasso, then a word typed");
    const fx = await book(["<p>first words here</p><p>second line of words</p><p>&nbsp;</p><p>&nbsp;</p><p>last</p>"], 0); await open(fx, 0);
    const at = () => call(cdp, function(){ const p = [...document.querySelectorAll("#body p")].find(p => /first/.test(p.textContent)), r = document.createRange(); r.selectNodeContents(p); const b = r.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; });
    const a = await at(); await tool("lasso"); await sleep(420); await pen(line(a[0] - 12, a[1] - 6, a[2] + 14, a[3] + 3)); await sleep(400);
    const c = await call(cdp, function(){ return MarginDiag.lasso(); }); if (c) await pen(line(c[0], c[1], c[0] + 60, c[1] + 330)); await sleep(300); await ev(cdp, `document.getElementById("lassoDone").click()`); const b = await at();
    T.eq("(it was moved)", b[1] > a[1] + 200, [a, b]); await tool("pen"); await typing(true); await caret(4); await put(" typed"); await sleep(900); await undo(); await sleep(300); const u = await at(), wu = await words();
    T.eq("Undo takes the word that was typed", /last$/.test(wu), wu); T.eq("and what had been moved stays where it was put", Math.abs(u[1] - b[1]) < 4 && Math.abs(u[0] - b[0]) < 4, { moved: b, now: u });
    await undo(); await sleep(300); const v = await at(); T.eq("the second Undo moves it back", Math.abs(v[1] - a[1]) < 4, { first: a, now: v });
    await redo(); await sleep(300); const x = await at(); T.eq("Redo moves it there again", Math.abs(x[1] - b[1]) < 4, { moved: b, now: x });
    await redo(); await sleep(300); const y = await at(); T.eq("and the word comes with the next", Math.abs(y[1] - b[1]) < 4 && /last typed$/.test(await words()), [y, await words()]); 
    T.eq("and there is no more of it", await ev(cdp, `document.getElementById("gRedo").disabled`)); }

  if (ONLY.includes("C")){ T.head("C. typed words deleted with the lasso on a short note");
    const fx = await book([P], 0); await call(cdp, async function(id){ const C = MarginCore, s = await C.createSummaryFor(id, null); await C.saveNote(s.id, { html: "<p>note one</p><p>note two</p><p>note three</p>" }); }, fx.pages[0].id); await open(fx, 0);
    await ev(cdp, `document.getElementById("sumBtn").click()`); await sleep(1500); const w0 = await words("pracText"); await tool("lasso"); await sleep(420);
    const r = await call(cdp, function(){ const p = document.querySelectorAll("#pracText p")[1], g = document.createRange(); g.selectNodeContents(p); const b = g.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; });
    await pen(line(r[0] - 10, r[1] - 3, r[2] + 12, r[3] + 2)); await sleep(400); await ev(cdp, `document.getElementById("lassoDelete").click()`); await sleep(500); const w1 = await words("pracText"); const d = await call(cdp, function(){ return MarginDiag.sheet(); });
    T.eq("(the words are gone from the short note)", /two/.test(w0) && !/two/.test(w1), [w0, w1]); await undo(); await sleep(400); T.eq("Undo brings them back", await words("pracText") === w0, [await words("pracText"), d]);
    await redo(); await sleep(400); T.eq("Redo takes them again", await words("pracText") === w1, await words("pracText")); }

  if (ONLY.includes("D")){ T.head("D. through a page whose handwriting is slow to come");
    const fx = await book([P, "<p>page two</p>", "<p>page three</p>", "<p>page four</p>", "<p>page five</p>", "<p>page six</p>"], 3); await open(fx, 0); await tool("eraser"); await call(cdp, function(){ const s = document.getElementById("eraseMode"); s.value = "all"; s.dispatchEvent(new Event("change")); });
    const n0 = await ink(), y = await call(cdp, function(){ const s = MarginDiag.strokesFull()[0], z = MarginDiag.zoom().z, b = document.getElementById("body").getBoundingClientRect(); return [b.left + b.width / 2 - 60, b.top + s.pts[1] * z, z]; }); await pen(line(y[0], y[1] - 10, y[0] + 6, y[1] + 90 * y[2])); const n1 = await ink(); await tool("pen"); await sleep(900);
    /* storage as slow as on a full tablet: every reading of handwriting takes a second */
    await call(cdp, function(){ const g = IDBObjectStore.prototype.get, x = IDBIndex.prototype.getAll, slow = f => function(){ const q = f.apply(this, arguments); if (!window.__slow || (this.name !== "assets" && !(this.objectStore && this.objectStore.name === "assets"))) return q;
      const w = { result: undefined, error: null }; let ok = null; Object.defineProperty(q, "onsuccess", { set(fn){ ok = fn; }, get(){ return ok; } }); q.addEventListener("success", e => { setTimeout(() => { if (ok) ok.call(q, e); }, 1000); }); return q; }; IDBObjectStore.prototype.get = slow(g); IDBIndex.prototype.getAll = slow(x); window.__slow = false; });
    const hash = async (i, ms) => { await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${fx.pages[i].id}"; 1`); await sleep(ms); }, here = () => ev(cdp, `document.getElementById("body").dataset.noteId`);
    await ev(cdp, `window.__slow = true`); await hash(4, 0); let on = false; for (let k = 0; k < 60 && !on; k++){ await sleep(20); on = await here() === fx.pages[4].id; } const cold = await ev(cdp, `MarginDiag.ink().loading`); await hash(2, 0); for (let k = 0; k < 200 && await here() !== fx.pages[2].id; k++) await sleep(20); await ev(cdp, `window.__slow = false`); await sleep(2500);
    T.eq("(page 5 was on the screen without its handwriting)", on && cold, [on, cold]);
    const all = () => call(cdp, async function(ids){ const o = []; for (const id of ids){ const a = await MarginCore.getPageInk(id), gone = a.removed || {}, back = a.restored || {}; o.push((a.strokes || []).filter(s => gone[s.id] == null || back[s.id] >= gone[s.id]).length); } return o; }, fx.pages.map(p => p.id));
    const s0 = await all(); for (let k = 0; k < 4; k++){ await undo("gUndo", 1700); } await sleep(1200); const s1 = await all();
    T.eq("Undo gives page 1 its strokes back, and no other page gets any", n1 < n0 && s0[0] === n1 && s1.join() === "3,3,3,3,3,3", { n0, n1, s0, s1 }); }

  if (ONLY.includes("E")){ T.head("E. the order in which the strokes lie");
    const fx = await book([P], 6); await open(fx, 0); const ids = () => call(cdp, function(){ return MarginDiag.strokesFull().map(s => s.id); }), a = await ids(); await tool("eraser"); await call(cdp, function(){ const s = document.getElementById("eraseMode"); s.value = "all"; s.dispatchEvent(new Event("change")); });
    const y = await call(cdp, function(){ const S = MarginDiag.strokesFull(), z = MarginDiag.zoom().z, b = document.getElementById("body").getBoundingClientRect(); return { x: b.left + b.width / 2 - 60, a: b.top + S[1].pts[1] * z, b: b.top + S[4].pts[1] * z }; });
    await pen(line(y.x, y.a - 5, y.x + 8, y.b + 5, 24)); const n = (await ids()).length; await undo(); await sleep(300); const b = await ids();
    T.eq("rubbed out in one go and taken back: each lies where it lay, above and below the same ones", n < 5 && b.join() === a.join(), { rubbed: a.length - n, was: a.map((_, i) => i + 1), now: b.map(i => a.indexOf(i) + 1) }); }
  const errs = await ev(cdp, `(window.__errs || []).slice(0, 3)`); T.eq("no error on the way", !errs || !errs.length, errs);
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
