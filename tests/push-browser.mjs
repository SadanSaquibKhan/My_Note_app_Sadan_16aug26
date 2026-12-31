/* A push of the finger carries the page on, as in every other app; and a quick push at the end of the last page makes a new one (b250, his change 25).

   "When I'm trying to scroll using my hand, then scrolling speed should be increased ... there should be some momentum inertia." Up to b249 a push of 3 points a millisecond ran 270 points further, one of 8 ran
   600. Android's own rule gives 1,300 and 7,200. "I am at the last page, I drag it, and a new page adds. But if I'm trying to do it fast, then new page does not add."
   Run: node tests/browser-run.mjs push */
import { openTab, makeFixture, openNote, call, ev, sleep, kit, startRecorder, stopRecorder, penStroke, line } from "./_browser.mjs";
const T = kit(); delete process.env.MARGIN_W; delete process.env.MARGIN_H;
const tab = await openTab({ width: 876, height: 1255, dpr: 1, android: true, red: false }), cdp = tab.cdp, X = 420;
const at = () => call(cdp, function(){ const p = document.getElementById("paper"), r = p.getBoundingClientRect(), mid = r.top + r.height / 2; let best = null; p.querySelectorAll("[data-lm]").forEach(e => { const b = e.getBoundingClientRect(); if (!b.height) return; const d = Math.abs(b.top - mid); if (!best || d < best.d) best = { d, k: e.getAttribute("data-lm"), top: b.top }; }); const q = best.k.split("-").map(Number); return { pg: q[0], ln: q[1], off: best.top - mid }; });
const touch = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y == null ? [] : [{ x: X, y, id: 1 }] });
/* v points a millisecond, over `dist`; rest: the finger lies still that long before it leaves */
const push = async (v, { dist = 260, from = 900, rest = 0 } = {}) => { const dt = 8, n = Math.max(4, Math.round(dist / Math.abs(v * dt))); let y = from; await touch("touchStart", y); const t0 = performance.now(); let last = null;
  /* not waited for: the browser answers a move only with its next picture, and the finger would be half as quick as it says. speed: what it really was, over its last 60 ms */
  const way = [[t0, y]]; for (let i = 1; i <= n; i++){ y = from - v * dt * i; for (const until = t0 + i * dt; performance.now() < until;) await new Promise(r => setImmediate(r)); way.push([performance.now(), y]); last = touch("touchMove", y); }
  if (rest) await sleep(rest); const end = touch("touchEnd"), a = way.find(w => way[way.length - 1][0] - w[0] <= 60), b = way[way.length - 1]; push.speed = Math.abs(b[1] - a[1]) / Math.max(1, b[0] - a[0]); await last; await end; return from - y; };
try {
  const fx = await makeFixture(cdp, { pages: 16, lines: 40 }); await openNote(cdp, fx, 2);
  const G = await call(cdp, function(){ const a = document.querySelector('#body [data-lm="3-1"]').getBoundingClientRect(), b = document.querySelector('#body [data-lm="3-11"]').getBoundingClientRect(), s = document.getElementById("body").closest(".sheet").getBoundingClientRect(), n = document.getElementById("nextPeekPage").getBoundingClientRect(); return { LH: (b.top - a.top) / 10, H: n.top - s.top }; });
  const abs = p => (p.pg - 1) * G.H + p.ln * G.LH - p.off, still = async () => { let last = null, n = 0; const t0 = Date.now(); while (Date.now() - t0 < 9000 && n < 5){ await sleep(60); const q = abs(await at()); n = last != null && Math.abs(q - last) < 0.6 ? n + 1 : 0; last = q; } return last; };
  const run = async (v, o) => { await openNote(cdp, fx, 2); await sleep(900); const a = abs(await at()), by = await push(v, o), t0 = Date.now(), end = await still(); return { on: Math.round(end - a - by), ms: Date.now() - t0 - 300, v: Math.round(push.speed * 100) / 100 }; };

  T.head("one push, and how far the page runs on when the finger has left:");
  const want = v => 194.3 * Math.pow(v, 1.7364);
  for (const v of [1, 2, 3, 5]) { const r = await run(v); T.eq(r.v + " points a millisecond: " + r.on + " points in " + r.ms + " ms (Android: " + Math.round(want(r.v)) + ")", r.on > want(r.v) * .7 && r.on < want(r.v) * 1.3, r); }
  { const r = await run(8); T.eq("the quickest push flies over whole pages: " + r.on + " points", r.on > 3500, r); }
  { const r = await run(-3, { from: 400 }); T.eq("and back the same way: " + r.on, r.on < -700, r); }
  { const r = await run(2, { rest: 180 }); T.eq("a finger that came to rest throws nothing", Math.abs(r.on) < 30, r); }

  T.head("over the turn of the pages nothing jumps and nothing is empty:");
  await openNote(cdp, fx, 2); await sleep(900); await startRecorder(cdp, fx, { every: 6 }); await push(5); await still(); const rec = await stopRecorder(cdp);
  let back = 0, empty = 0, off = 0, before = null; for (const f of rec.frames){ const keys = Object.keys(f.lm); if (!keys.length) empty++; if (before) for (const k of keys) if (before.lm[k] && before.lm[k].length === 1 && f.lm[k].length === 1 && f.lm[k][0][0] - before.lm[k][0][0] > 6) { back++; break; } if (f.inkOff && Math.abs(f.inkOff[1]) > 1.5) off++; before = f; }
  T.eq("the page never goes back on its way", back === 0, back); T.eq("words are on the screen in every frame", empty === 0, [empty, rec.frames.length]); T.eq("the handwriting stays with its words", off === 0, off);

  T.head("three quick pushes add up; a finger laid on the page stops it:");
  await openNote(cdp, fx, 1); await sleep(400); { const a = abs(await at()); let by = 0; for (let k = 0; k < 3; k++){ by += await push(3); await sleep(110); } const all = await still() - a - by, one = want(3); T.eq("further than three pushes for themselves: " + Math.round(all), all > one * 1.5, [Math.round(all), Math.round(one)]); }
  await openNote(cdp, fx, 1); await sleep(400); await push(5); await sleep(120); await touch("touchStart", 700); await sleep(80); const s0 = abs(await at()); await sleep(250); const s1 = abs(await at()); await touch("touchEnd"); T.eq("it stands under the finger", Math.abs(s1 - s0) < 2, [s0, s1]);
  await call(cdp, function(){ const s = document.getElementById("setGlide"); s.value = 0; s.dispatchEvent(new Event("input", { bubbles: true })); return true; }); await sleep(900); { const r = await run(3); T.eq("Settings: 0 and it stops with the finger", Math.abs(r.on) < 12, r); }
  await call(cdp, function(){ const s = document.getElementById("setGlide"); s.value = 200; s.dispatchEvent(new Event("input", { bubbles: true })); return true; }); await sleep(900); { const r = await run(2); T.eq("Settings: 200%, about twice as far: " + r.on, r.on > want(2) * 1.2, r); }
  await call(cdp, function(){ const s = document.getElementById("setGlide"); s.value = 100; s.dispatchEvent(new Event("input", { bubbles: true })); return true; }); await sleep(900);

  T.head("the end of the last page:");
  const few = await makeFixture(cdp, { pages: 2, lines: 6 }), count = () => call(cdp, async nb => (await MarginCore.notesIn(nb)).length, few.nbId), foot = async () => { await openNote(cdp, few, 1); await ev(cdp, `(function(){ var p = document.getElementById("paper"); p.scrollTop = p.scrollHeight; })()`); await sleep(700); };
  await foot(); let n = await count(); await push(3, { dist: 130 }); await sleep(1100); T.eq("one quick push up from there: a new page", (await count()) === n + 1, [n, await count()]);
  await ev(cdp, `(function(){ var b = document.getElementById("gUndo"), o = { bubbles: true, pointerId: 7, pointerType: "mouse" }; b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); b.click(); })()`); await sleep(900); T.eq("one Undo, and it is gone", (await count()) === n, [n, await count()]);
  await foot(); await push(.5, { dist: 150 }); await sleep(1100); T.eq("a slow pull: a new page, as before", (await count()) === n + 1, [n, await count()]); n = await count();
  { const l = await call(cdp, async nb => (await MarginCore.notesIn(nb)).map(x => x.id), few.nbId); few.pages.push({ id: l[l.length - 1], n: 3, barY: 0 }); }
  await openNote(cdp, few, 2); await sleep(500); await push(6, { dist: 300 }); await sleep(200); await push(6, { dist: 300 }); await sleep(2500); T.eq("a throw that only arrives at the end makes none", (await count()) === n, [n, await count()]);
  await openNote(cdp, few, 2); await ev(cdp, `(function(){ var p = document.getElementById("paper"); p.scrollTop = p.scrollHeight; })()`); await sleep(700); await push(.6, { dist: 40 }); await sleep(900); T.eq("a small slip of the finger makes none", (await count()) === n, [n, await count()]);
  await penStroke(cdp, line(300, 600, 420, 620, 12)); await touch("touchStart", 1100); for (let i = 1; i <= 8; i++){ await touch("touchMove", 1100 - i * 9); await sleep(8); } await touch("touchEnd"); await sleep(900); T.eq("nor does the hand that slides while he writes", (await count()) === n, [n, await count()]);

  T.head("the page made small:");
  for (let k = 0; k < 6; k++){ await ev(cdp, `document.getElementById("zoomOut").click()`); await sleep(90); } await ev(cdp, `(function(){ var p = document.getElementById("paper"); p.scrollTop = p.scrollHeight; })()`); await sleep(700);
  const room = await call(cdp, function(){ const p = document.getElementById("paper"), e = document.getElementById("pageEnd").getBoundingClientRect(); return { ratio: MarginDiag.zoom().ratio, under: Math.round(p.getBoundingClientRect().bottom - e.bottom) }; });
  T.eq("no empty grey field under the last page (" + Math.round(room.ratio * 100) + "%)", room.ratio < .9 && room.under < 190 && room.under > -30, room);
  { const two = (type, l) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: l }); await openNote(cdp, few, 2); await sleep(500); await two("touchStart", [{ x: 238, y: 600, id: 1 }]); await two("touchStart", [{ x: 238, y: 600, id: 1 }, { x: 638, y: 600, id: 2 }]); const grey = [];
    for (let i = 1; i <= 20; i++){ const d = 200 - i * 5; await two("touchMove", [{ x: 438 - d, y: 600, id: 1 }, { x: 438 + d, y: 600, id: 2 }]); await sleep(16); if (i === 10) grey.push(...await call(cdp, function(){ const c = s => getComputedStyle(document.querySelector(s)).backgroundColor; return [c("#paper"), c(".pagewrap")]; })); }
    await two("touchEnd", []); await sleep(800); T.eq("while two fingers make it small there is one grey around it, not two", grey[0] === grey[1], grey);
    for (let k = 0; k < 2; k++){ await ev(cdp, `(function(){ var p = document.getElementById("paper"); p.scrollTop = p.scrollHeight; })()`); await sleep(600); } const r2 = await call(cdp, function(){ const p = document.getElementById("paper"), e = document.getElementById("pageEnd").getBoundingClientRect(); return { ratio: MarginDiag.zoom().ratio, under: Math.round(p.getBoundingClientRect().bottom - e.bottom) }; }); T.eq("made small with two fingers: no grey field either", r2.ratio < .9 && r2.under < 190 && r2.under > -30, r2); } await push(2, { dist: 130 }); await sleep(1200); T.eq("and a quick push brings the new page here too", (await count()) === n + 1, [n, await count()]);
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 700)); }
finally { await tab.close(); T.done(); process.exit(process.exitCode || 0); }
