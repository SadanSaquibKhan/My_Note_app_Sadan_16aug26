/* Playback follows the handwriting, and a word can be asked for its sound (b226).

   Until b226 only typed lines were followed. Handwriting: the page turned (with a full rebuild and an entry
   in the Back list per page), but it never scrolled to the word; a page passed on the way was shown too; and
   writing could be asked for its sound only while something was already playing.

   Black box: it drives what a hand can reach, so it runs on older builds too and gives their numbers.
   Run: node tests/browser-run.mjs recfollow */
import { openTab, openNote, call, ev, sleep, waitFor, touchDrag, penStroke, line, kit } from "./_browser.mjs";
import { makeLecture, writingAt, WORDS, LINES } from "./_lecture.mjs";
const T = kit();
const tab = await openTab({ width: 876, height: 1300, dpr: 1 }), cdp = tab.cdp;

async function tools(){ await call(cdp, function(WORDS, LINES){
  if (window.__R) return;
  const R = window.__R = { plays: 0, aud: null, W: WORDS.concat(LINES) };
  const p0 = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function(){ R.plays++; R.aud = this; return p0.apply(this, arguments); };
  R.now = t => { let f = null; for (const w of R.W) if (w.t <= t && (!f || w.t >= f.t)) f = w; return f; };
  /* where a word is on the screen: read from the last picture of the handwriting layer, not from the app's sums */
  R.box = w => {
    if (w.i != null){ const el = document.querySelector(`#body [data-line="${w.i}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, lit: el.classList.contains("lit") }; }
    const cv = document.getElementById("inkLayer"), c = cv.getBoundingClientRect(), f = window.__tf.inkLayer, d = window.devicePixelRatio || 1; if (!f) return null;
    const X = x => c.left + (f.e + x * f.a) / d, Y = y => c.top + (f.f + y * f.d) / d; return { l: X(w.x), t: Y(w.y), r: X(w.x + 90), b: Y(w.y + 30) }; };
  R.page = () => R.ids.indexOf(document.getElementById("body").dataset.noteId) + 1;
  R.see = w => {
    const p = document.getElementById("paper").getBoundingClientRect(), side = b => w.i != null || (b.l > p.left - 2 && b.r < p.right + 2), b = R.box(w), on = R.page() === w.page; if (!b) return { on, ok: false };
    const top = Math.max(p.top, 0), h = Math.min(p.bottom, innerHeight) - top, a = (b.t - top) / h, z = (b.b - top) / h, e = document.elementFromPoint((b.l + b.r) / 2, (b.t + b.b) / 2);
    const free = !!(e && (e.closest("#paper") || e.id === "inkLayer" || e.classList.contains("inklayer")));
    return { on, from: Math.round(a * 100), to: Math.round(z * 100), free, lit: b.lit, side: side(b), ok: on && a > 0.06 && z < 0.94 && free && side(b) }; };
  /* how strongly a word is painted: the darkest dot on its line */
  R.alpha = w => { const cv = document.getElementById("inkLayer"), c = cv.getBoundingClientRect(), b = R.box(w), kx = cv.width / c.width, ky = cv.height / c.height;
    const x = Math.round((b.l - c.left) * kx), y = Math.round((b.t - c.top) * ky), W = Math.max(1, Math.round((b.r - b.l) * kx)), H = Math.max(1, Math.round((b.b - b.t) * ky));
    if (y < 0 || y + H > cv.height || x < 0) return null; const d = cv.getContext("2d").getImageData(x, y, W, H).data; let m = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > m) m = d[i]; return m; };
}, WORDS, LINES); }
const seek = t => call(cdp, function(t){ const p = document.getElementById("playPos"); p.value = t; p.dispatchEvent(new Event("input", { bubbles: true })); p.dispatchEvent(new Event("change", { bubbles: true })); return Number(p.value); }, t);
const pause = () => call(cdp, function(){ if (window.__R.aud && !window.__R.aud.paused) document.getElementById("playPause").click(); return window.__R.aud ? window.__R.aud.paused : null; });
const resume = () => call(cdp, function(){ if (window.__R.aud && window.__R.aud.paused) document.getElementById("playPause").click(); return true; });
async function start(fx){ await call(cdp, async function(id){ const r = window.MarginRec; if (r && typeof r.play === "function"){ await r.play(id, 0); return; } document.querySelector("#audioList button").click(); }, fx.audio); await waitFor(cdp, `!!(window.__R.aud && window.__R.aud.readyState > 0)`, "sound loaded"); }
async function open(fx, i){ await openNote(cdp, fx, i, { immerse: false, settle: 1100 }); await tools(); await ev(cdp, `window.__R.ids = ${JSON.stringify(fx.pages.map(p => p.id))}; true`);
  /* held upright a page nearly fits: there it is looked at one and a half times as large, as one writes */
  if (await ev(cdp, `document.getElementById("paper").getBoundingClientRect().left > 100`)) { await ev(cdp, `document.querySelector(".m5side") && document.querySelector(".m5side").click()`); await sleep(500); }     /* the lists folded away, as while writing */
  if (await ev(cdp, `innerHeight > innerWidth`)) for (let k = 0; k < 12 && await ev(cdp, `window.MarginDiag.zoom().ratio < 1.45`); k++){ await ev(cdp, `document.getElementById("zoomIn").click()`); await sleep(120); }
  await sleep(300); }
/* on its side the screen shows less than half a page: a word below its foot is brought into sight first */
const into = w => call(cdp, function(w){ const p = document.getElementById("paper"), r = p.getBoundingClientRect(), b = window.__R.box(w); if (b && (b.t < r.top + 20 || b.b > r.bottom - 60)) p.scrollTop += b.t - (r.top + r.height * .4); return new Promise(f => setTimeout(f, 350)); }, w);
const tap = async (x, y, ms = 60) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }); await sleep(ms); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };

try {
  const fx = await makeLecture(cdp);
  await open(fx, 0);

  T.head("the slider goes to the word that was being written (18 moments):");
  await start(fx); await sleep(300); await pause();
  let right = 0, seen = 0, still = 0; const bad = [];
  for (const t of [1, 31, 66, 71, 101, 136, 141, 171, 206, 211, 241, 276, 283, 287, 291, 297, 327, 363]){
    await seek(t); await sleep(1100); const w = writingAt(t), a = await call(cdp, w => window.__R.see(w), w); await sleep(900); const b = await call(cdp, w => window.__R.see(w), w);
    if (a.on) right++; if (a.ok) seen++; if (b.ok) still++; if (!b.ok) bad.push([t, w.page, b]);
  }
  T.eq("the right page: " + right + " of 18", right === 18);
  T.eq("the word itself is on the screen: " + seen + " of 18", seen === 18, bad.slice(0, 4));
  T.eq("and stays there: " + still + " of 18", still === 18);
  T.eq("the typed line of that moment is the one lit", await (async () => { await seek(327); await sleep(900); return call(cdp, function(){ const l = [...document.querySelectorAll("#body .lit")]; return l.length === 1 && l[0].dataset.line === "5"; }); })());

  T.head("it plays by itself, at double speed from second 30 to 82, over the turn to page 2:");
  await seek(30); await sleep(1200);
  const hist0 = await ev(cdp, `history.length`);
  await call(cdp, function(){ const R = window.__R, P = document.getElementById("paper"); R.f = []; R.go = true; R.aud.playbackRate = 2;
    (function tick(){ if (!R.go) return; const t = R.aud.currentTime, w = R.now(t), s = w ? R.see(w) : null; R.f.push([performance.now(), t, R.page(), w ? w.page : 0, s && s.ok ? 1 : 0, P.scrollTop, w ? t - w.t : 9]); requestAnimationFrame(tick); })(); });
  await resume(); await sleep(26000);
  const f = await call(cdp, function(){ const R = window.__R; R.go = false; return R.f; });
  /* the first 0.8 s of a word belong to the move that brings it in */
  const cnt = f.filter(x => x[6] > 1.6), on = cnt.filter(x => x[4]).length; let moves = 0, last = -1e9, jump = 0, turns = 0;
  for (let i = 1; i < f.length; i++){ if (f[i][2] !== f[i - 1][2]){ turns++; last = f[i][0]; continue; } const d = Math.abs(f[i][5] - f[i - 1][5]); if (d > 0.5){ if (f[i][0] - last > 200) moves++; last = f[i][0]; if (f[i][0] - f[i - 1][0] < 40) jump = Math.max(jump, d); } }
  const share = Math.round(on / Math.max(1, cnt.length) * 100);
  console.log("       " + JSON.stringify({ frames: f.length, share, moves, turns, largestStep: Math.round(jump) }));
  T.eq("the word being written is on the screen, share of the time: " + share + " %", share >= 97);
  T.eq("one turn, no page shown that was only passed", turns === 1, turns);
  T.eq("calm: " + moves + " movements for 11 words", moves <= 6, moves);
  T.eq("and none of them a jump (largest step in one picture " + Math.round(jump) + ")", jump < 130, jump);
  await pause();
  const hist1 = await ev(cdp, `history.length`);
  T.eq("the Back gesture does not have to walk back through the lecture", hist1 === hist0, hist1 - hist0);

  T.head("pages that were only passed on the way:");
  await seek(278); await sleep(1200);
  await call(cdp, function(){ const R = window.__R; R.p = []; R.go = true; R.aud.playbackRate = 2; (function tick(){ if (!R.go) return; const g = R.page(); if (R.p[R.p.length - 1] !== g) R.p.push(g); requestAnimationFrame(tick); })(); });
  await resume(); await sleep(11500); await pause();
  const passed = await call(cdp, function(){ window.__R.go = false; return window.__R.p; });
  T.eq("from page 4 straight back to 2, then straight to 5", JSON.stringify(passed) === "[4,2,5]", passed);

  T.head("your hand comes first:");
  await seek(100); await sleep(1300); await call(cdp, function(){ window.__R.aud.playbackRate = 1; }); await resume(); await sleep(400);
  const box = await call(cdp, function(){ const r = document.getElementById("paper").getBoundingClientRect(); return { x: r.left + r.width * .3, y: r.top + r.height * .3, h: r.height }; });
  await touchDrag(cdp, { x: box.x, y0: box.y, y1: box.y + 420, steps: 30, stepMs: 16, hold: 120 });
  await sleep(350); const at0 = await call(cdp, function(){ return [document.getElementById("paper").scrollTop, window.__R.page(), window.__R.aud.currentTime]; });
  let moved = 0; for (let i = 0; i < 17; i++){ await sleep(300); const s = await call(cdp, function(){ return [document.getElementById("paper").scrollTop, window.__R.page()]; }); if (s[1] !== at0[1] || Math.abs(s[0] - at0[0]) > 3) moved++; }
  T.eq("scrolled away while it plays: the page is left alone for 5 seconds", moved === 0, { moved, at0 });
  let back = false; for (let i = 0; i < 20 && !back; i++){ await sleep(300); back = await call(cdp, function(){ const R = window.__R, w = R.now(R.aud.currentTime); return R.see(w).ok; }); }
  T.eq("and after that it follows again", back);

  T.head("what comes later is faint, also while the page moves:");
  await pause(); await seek(42); await sleep(1300);
  const W1 = WORDS.filter(w => w.page === 1), past = W1[7], future = W1[10], old = { page: 1, x: 90, y: 60 };
  const fade = async () => call(cdp, (a, b) => [window.__R.alpha(a), window.__R.alpha(b)], past, future);
  let fa = await fade(); T.eq("a word already written is full, a later one faint", fa[0] > 200 && fa[1] != null && fa[1] < 110, fa);
  await call(cdp, function(w){ const R = window.__R; R.a = []; R.go = true; (function tick(){ if (!R.go) return; const m = R.alpha(w); if (m != null) R.a.push(m); requestAnimationFrame(tick); })(); }, future);
  await touchDrag(cdp, { x: box.x, y0: box.y + 300, y1: box.y + 220, steps: 25, stepMs: 16, hold: 100 }); await sleep(700);
  const strong = await call(cdp, function(){ window.__R.go = false; return [window.__R.a.filter(a => a > 150).length, window.__R.a.length]; });
  T.eq("and stays faint while the page is moved (" + strong[0] + " of " + strong[1] + " pictures at full strength)", strong[1] > 15 && strong[0] === 0, strong);
  await call(cdp, function(){ const p = document.getElementById("paper"); p.scrollTop -= 5000; }); await seek(1.5); await sleep(1500);
  const oa = await call(cdp, w => window.__R.alpha(w), old); T.eq("writing from before the recording is not faded", oa > 200, oa);
  const mk = await call(cdp, function(){ return [window.__R.alpha({ page: 1, x: 330, y: 60 }), window.__R.alpha({ page: 1, x: 560, y: 60 })]; });
  T.eq("marker and pencil written later are faint too", mk[0] != null && mk[0] < 45 && mk[1] < 60, mk);
  await call(cdp, function(){ document.getElementById("audioStop").click(); }); await sleep(500);
  const all = []; for (const w of [W1[1], W1[3]]){ await into(w); all.push(await call(cdp, w => window.__R.alpha(w), w)); } T.eq("stopped: everything is full again", all[0] > 200 && all[1] > 200, all);

  T.head("tap a word to hear it, with nothing playing:");
  await open(fx, 0);
  const w0 = W1[3]; await into(w0); let b0 = await call(cdp, w => window.__R.box(w), w0);
  await tap((b0.l + b0.r) / 2, (b0.t + b0.b) / 2); await sleep(500);
  let st = await call(cdp, function(){ const h = document.getElementById("hearHere"), r = h && !h.hidden ? h.getBoundingClientRect() : null; return { plays: window.__R.plays, at: r ? [r.left, r.top, r.width, r.height] : null, text: h ? h.innerText.trim() : "" }; });
  T.eq("a tap starts no sound by itself", st.plays === 0, st);
  const near = st.at && Math.abs(st.at[1] + st.at[3] / 2 - (b0.t + b0.b) / 2) < 110 && st.at[0] >= 0;
  T.eq("a small button stands beside the word", !!near && st.at[3] >= 34 && st.at[3] < 60, st);
  if (near){ await tap(st.at[0] + st.at[2] / 2, st.at[1] + st.at[3] / 2); await sleep(700); }
  let pl = await call(cdp, function(){ return { plays: window.__R.plays, t: window.__R.aud ? window.__R.aud.currentTime : null }; });
  T.eq("which starts the sound a little before that word", pl.plays >= 1 && pl.t > w0.t - 4 && pl.t < w0.t + 1.5, pl);
  await call(cdp, function(){ if (window.__R.aud) document.getElementById("audioStop").click(); }); await open(fx, 0); await into(w0); b0 = await call(cdp, w => window.__R.box(w), w0);
  await tap((b0.l + b0.r) / 2 + 200, (b0.t + b0.b) / 2 + 48); await sleep(400);
  T.eq("empty paper offers nothing", await call(cdp, function(){ const h = document.getElementById("hearHere"); return !h || h.hidden; }));
  await call(cdp, function(){ document.getElementById("paper").scrollTop = 0; }); await sleep(400);
  await tap((await call(cdp, w => window.__R.box(w), old)).l + 45, (await call(cdp, w => window.__R.box(w), old)).t + 15); await sleep(400);
  T.eq("a word from before the recording offers nothing", await call(cdp, function(){ const h = document.getElementById("hearHere"); return !h || h.hidden; }));
  await into(w0); b0 = await call(cdp, w => window.__R.box(w), w0);
  await touchDrag(cdp, { x: (b0.l + b0.r) / 2, y0: (b0.t + b0.b) / 2, y1: (b0.t + b0.b) / 2 - 120, steps: 12, stepMs: 16 }); await sleep(900);
  T.eq("scrolling with the finger on a word offers nothing", await call(cdp, function(){ const h = document.getElementById("hearHere"); return !h || h.hidden; }));
  await open(fx, 4);
  const lb = await call(cdp, w => window.__R.box(w), LINES[3]); await tap(lb.l + 60, (lb.t + lb.b) / 2); await sleep(500);
  st = await call(cdp, function(){ const h = document.getElementById("hearHere"), r = h && !h.hidden ? h.getBoundingClientRect() : null; return { plays: window.__R.plays, at: r ? [r.left, r.top, r.width, r.height] : null }; });
  T.eq("a typed line offers its sound too", !!st.at && st.plays === 0, st);
  if (st.at){ await tap(st.at[0] + st.at[2] / 2, st.at[1] + st.at[3] / 2); await sleep(700); }
  pl = await call(cdp, function(){ return { plays: window.__R.plays, t: window.__R.aud ? window.__R.aud.currentTime : null }; });
  T.eq("and plays from there", pl.plays >= 1 && pl.t > LINES[3].t - 4 && pl.t < LINES[3].t + 1.5, pl);

  T.head("nothing that was written is changed by listening:");
  const after = await call(cdp, async function(ids){ const o = []; for (const id of ids){ const a = await MarginCore.getPageInk(id); o.push(a ? a.strokes.length : 0); } return o; }, fx.pages.map(p => p.id));
  T.eq("all strokes are there", JSON.stringify(after) === JSON.stringify([14 * 3 + 5, 17 * 3, 42, 42, 0]), after);
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e)); }
await tab.close();
T.done();
