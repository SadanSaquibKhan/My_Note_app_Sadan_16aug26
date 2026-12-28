/* A page turn made by scrolling is not a page load (b208).

   Before: every join re-read the library and remounted the page. Measured in a
   500-page library, the screen sat mid-swap for 190-400ms at every join, the
   handwriting was drawn up to 2,800px from its page for several frames, and
   was missing altogether for twenty. After: the turn finishes inside the frame
   that started it, whatever the size of the library.

   This drives the real app with a finger, a pen and a chip, and checks what
   was actually on screen in every frame, and what actually reached storage.
   Run: node tests/browser-run.mjs lightturn */
import { openTab, makeFixture, makeBallast, openNote, paperBox, liveInfo, touchDrag, penStroke, line, startRecorder, stopRecorder, analyse, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const big = process.argv.includes("--big");
const tab = await openTab({ width: 876, height: 1300, dpr: 1 });
const cdp = tab.cdp;
const inkOf = (id, known) => call(cdp, async function(id, known){ const a = await MarginCore.getPageInk(id); const ss = (a && a.strokes) || [];
  return { n: ss.length, ids: ss.map(s => s.id), fresh: known ? ss.filter(s => known.indexOf(s.id) < 0).map(s => s.pts.slice(0, 3).concat(s.pts.slice(-3))) : [] }; }, id, known || null);
const noteOf = id => call(cdp, async function(id){ const n = await MarginCore.getNote(id); return { html: n.html || "", title: n.title }; }, id);
try {
  const fx = await makeFixture(cdp, { pages: 6, lines: 44 });
  if (big) await makeBallast(cdp, { notebooks: 25, pagesPer: 20 });
  const P = fx.pages;
  await openNote(cdp, fx, 0);
  let g = await paperBox(cdp);
  const cx = Math.round(g.l + g.w / 2), top = g.t + 100, bot = g.t + g.h - 100;
  const drags = async (dir, n, steps = 60) => { for (let k = 0; k < n; k++){ await touchDrag(cdp, { x: cx, y0: dir > 0 ? bot : top, y1: dir > 0 ? top : bot, steps, stepMs: 16, hold: 50 }); await sleep(180); } };
  /* put the join between the live page and the next at a fraction of the screen */
  const joinAt = frac => call(cdp, function(frac){
    const p = document.getElementById("paper"), n = document.getElementById("nextPeekPage");
    const pr = p.getBoundingClientRect(), nr = n.getBoundingClientRect();
    p.scrollTop += (nr.top - pr.top) - pr.height * frac;
    return p.scrollTop; }, frac);

  T.head("a slow drag across the joins and back:");
  const d0 = (await liveInfo(cdp)).diag;
  await startRecorder(cdp, fx);
  /* however tall a page is on this screen (the same page is a few screens long
     upright and many on its side), drag until three joins have gone by, then
     back over two of them */
  const liveN = async () => P.map(p => p.id).indexOf((await liveInfo(cdp)).mounted);
  for (let k = 0; k < 60 && (await liveN()) < 3; k++) await drags(1, 1);
  for (let k = 0; k < 60 && (await liveN()) > 1; k++) await drags(-1, 1);
  await sleep(700);
  let a = analyse(await stopRecorder(cdp));
  const d1 = (await liveInfo(cdp)).diag;
  T.eq("it really crossed joins, both ways", a.turns >= 4, a.pages);
  T.eq("no frame was ever painted with a page turn still in the air", a.mid === 0, a.mid);
  T.eq("no line of either page moved against the rest at a join", a.rigid.length === 0, a.rigid.slice(0, 3));
  T.eq("no page was drawn twice", a.twice.length === 0, a.twice.slice(0, 2));
  T.eq("the handwriting was never drawn away from its page", a.inkOff.length === 0, a.inkOff.slice(0, 3));
  T.eq("no page's handwriting blinked out", a.inkGone.length === 0, a.inkGone.slice(0, 4));
  T.eq("the page stayed under the finger across every join (within 2px)", a.held <= 2, a.held);
  T.eq("every one of those turns was the light kind", d1.lightTurns - d0.lightTurns === a.turns, [d0, d1, a.turns]);
  T.eq("and none of them re-read the library", d1.fullTurns === d0.fullTurns, [d0.fullTurns, d1.fullTurns]);
  T.eq("a turn costs a few milliseconds of work, not a page load", d1.maxTurnMs < 60, d1.maxTurnMs);
  if (big) T.eq("...and still does with five hundred other pages in the library", d1.lastTurnMs < 40, d1.lastTurnMs);

  T.head("a throw across several pages:");
  await openNote(cdp, fx, 0);
  await startRecorder(cdp, fx);
  for (let k = 0; k < 14 && (k < 4 || (await liveN()) < 1); k++){ await touchDrag(cdp, { x: cx, y0: bot, y1: Math.min(bot - 120, top + 150), steps: 8, stepMs: 12 }); await sleep(1300); }
  await sleep(900);
  a = analyse(await stopRecorder(cdp));
  T.eq("the throw carried on across a join", a.turns >= 1, a.pages);
  T.eq("with no frame mid-turn", a.mid === 0, a.mid);
  T.eq("and the handwriting on its page in every frame of the coast", a.inkOff.length === 0, a.inkOff.slice(0, 3));
  T.eq("nothing moved against anything else", a.rigid.length === 0, a.rigid.slice(0, 3));
  let li = await liveInfo(cdp);
  T.eq("where it came to rest, the address bar and the page agree", li.hash.endsWith(li.mounted), li);

  T.head("words typed just before turning the page:");
  await openNote(cdp, fx, 0);
  await call(cdp, function(){ const b = document.getElementById("body"); b.focus(); const r = document.createRange(); r.selectNodeContents(b.lastElementChild); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
  await cdp.send("Input.insertText", { text: " ZZTYPED" });
  await joinAt(0.45);                       /* the next page is about to cross the line */
  await touchDrag(cdp, { x: cx, y0: g.t + 600, y1: g.t + 420, steps: 10, stepMs: 12 });
  await sleep(250);
  li = await liveInfo(cdp);
  T.eq("the page turned", li.mounted === P[1].id, li);
  T.eq("the band above shows the words as they were typed", (await ev(cdp, `document.getElementById("prevPeekBody").textContent`)).includes("ZZTYPED"));
  await sleep(1600);
  T.eq("they reached storage, on the page they were typed on", (await noteOf(P[0].id)).html.includes("ZZTYPED"));
  T.eq("and not on the page turned to", !(await noteOf(P[1].id)).html.includes("ZZTYPED"));

  T.head("a stroke drawn just before turning the page:");
  const before2 = await inkOf(P[1].id), before3 = await inkOf(P[2].id);
  /* on the page in hand, not on the one above, which on a tall screen still reaches down to there */
  const own = await ev(cdp, `Math.round(document.getElementById("body").getBoundingClientRect().top)`), y0 = Math.max(g.t + 300, own + 60);
  await penStroke(cdp, line(cx - 150, y0, cx + 150, y0 + 30, 14));
  /* The page is moved by the scroll itself, straight away: a finger that
     arrives beside a pen which has only just lifted is a resting palm, and is
     rightly ignored — and the point here is a turn that happens BEFORE the
     stroke's own save has gone out, 600ms after the nib lifts. */
  await joinAt(0.30);
  await sleep(250);
  li = await liveInfo(cdp);
  T.eq("the page turned", li.mounted === P[2].id, li);
  await sleep(1700);
  const after2 = await inkOf(P[1].id), after3 = await inkOf(P[2].id);
  T.eq("the stroke is on the page it was drawn on", after2.n === before2.n + 1, [before2.n, after2.n]);
  T.eq("and the page turned to was not touched", after3.n === before3.n && after3.ids.join() === before3.ids.join(), [before3.n, after3.n]);

  T.head("the pen writes on the page it lands on:");
  await openNote(cdp, fx, 3);
  /* at the page's own size, so one page each side fills the screen (zoomed far
     out is a separate matter with its own suite: zoom-browser.mjs) */
  await ev(cdp, `document.getElementById("zoomLabel").click()`); await sleep(250);
  const p4 = await inkOf(P[3].id), p5 = await inkOf(P[4].id);
  await joinAt(0.70);                       /* the next page shows in the bottom of the screen; this page is still the live one */
  await sleep(200);
  li = await liveInfo(cdp);
  T.eq("(setup) the page above is still the one being written on", li.mounted === P[3].id, li);
  const band = await call(cdp, function(){ const p = document.getElementById("paper"), r = document.getElementById("nextPeekPage").getBoundingClientRect();
    const z = parseFloat(p.style.getPropertyValue("--z")) || 1, D = window.MarginDiag;
    /* how far left of the paper the app's ink origin sits, in page units */
    const inset = (D && typeof D.inkInset === "function") ? D.inkInset() : Math.max(0, (p.clientWidth - Math.min(794, p.clientWidth)) / 2);
    return { t: r.top, l: r.left, z: z, inset: inset }; });
  /* where that nib position is ON THE PAGE, whatever zoom the page opened at */
  const wantX = (cx - 100 - band.l) / band.z + band.inset, wantY = 120 / band.z;
  await startRecorder(cdp, fx, { probes: false });
  await penStroke(cdp, line(cx - 100, band.t + 120, cx + 100, band.t + 140, 12));
  await sleep(300);
  a = analyse(await stopRecorder(cdp));
  li = await liveInfo(cdp);
  T.eq("the page under the nib became the page being written on", li.mounted === P[4].id, li);
  T.eq("without anything on screen moving", a.rigid.length === 0 && a.twice.length === 0, [a.rigid.slice(0, 2), a.twice.slice(0, 1)]);
  await sleep(1700);
  const p4b = await inkOf(P[3].id, p4.ids), p5b = await inkOf(P[4].id, p5.ids);
  T.eq("the stroke was stored on the page it was drawn on", p5b.n === p5.n + 1 && p5b.fresh.length === 1, [p5.n, p5b.n, p5b.fresh]);
  T.eq("at the very spot on that page where the nib came down (within 4 page units)",
       p5b.fresh[0] && Math.abs(p5b.fresh[0][0] - wantX) < 4 && Math.abs(p5b.fresh[0][1] - wantY) < 4, [p5b.fresh, wantX, wantY]);
  T.eq("and not past the foot of the page above", p4b.n === p4.n, [p4.n, p4b.n]);

  T.head("undo still belongs to its page:");
  await openNote(cdp, fx, 0);
  const u0 = await inkOf(P[0].id);
  await penStroke(cdp, line(cx - 120, g.t + 350, cx + 120, g.t + 380, 12));
  await sleep(900);
  T.eq("(setup) the stroke was saved", (await inkOf(P[0].id)).n === u0.n + 1);
  await joinAt(0.30); await touchDrag(cdp, { x: cx, y0: g.t + 600, y1: g.t + 560, steps: 6, stepMs: 12 }); await sleep(300);
  T.eq("(setup) turned to page 2", (await liveInfo(cdp)).mounted === P[1].id);
  /* back: bring the foot of page 1 well down the screen */
  await call(cdp, function(){ const p = document.getElementById("paper"); p.scrollTop = Math.max(0, document.getElementById("prevPeek").getBoundingClientRect().height - p.clientHeight * 0.8); });
  await touchDrag(cdp, { x: cx, y0: g.t + 500, y1: g.t + 540, steps: 6, stepMs: 12 }); await sleep(350);
  T.eq("(setup) and back to page 1", (await liveInfo(cdp)).mounted === P[0].id, await liveInfo(cdp));
  await ev(cdp, `document.getElementById("gUndo").dispatchEvent(new PointerEvent("pointerdown", {bubbles:true, pointerId:7, pointerType:"mouse"})); document.getElementById("gUndo").dispatchEvent(new PointerEvent("pointerup", {bubbles:true, pointerId:7, pointerType:"mouse"})); document.getElementById("gUndo").click();`);
  await sleep(1500);
  const u2 = await inkOf(P[0].id);
  T.eq("undo on page 1 took back the stroke drawn on page 1", u2.n === u0.n, [u0.n, u2.n]);

  T.head("a chip flung to the far end:");
  await openNote(cdp, fx, 0);
  const dA = (await liveInfo(cdp)).diag;
  const chip = await call(cdp, function(){ const r = document.getElementById("bookChip").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await touchDrag(cdp, { x: chip.x, y0: chip.y, y1: g.t + g.h - 40, steps: 14, stepMs: 14, hold: 250 });
  await sleep(1200);
  li = await liveInfo(cdp);
  T.eq("it landed on the last page", li.mounted === P[5].id, li);
  T.eq("the address bar agrees", li.hash.endsWith(P[5].id), li.hash);
  T.eq("without one full re-read of the library on the way", li.diag.fullTurns === dA.fullTurns, [dA, li.diag]);
  T.eq("nothing was left mid-turn", !li.swapping);

  T.head("the lists catch up once the scrolling stops:");
  await sleep(1500);
  const row = await call(cdp, function(){ const on = document.querySelector("#noteList .on, #noteList [aria-current='true'], .noterow.on, .pagerow.on"); return on ? on.textContent.slice(0, 40) : null; });
  T.eq("the page list marks the page you stopped on", !row || /S1P6/.test(row), row);
  const errs = await ev(cdp, `(window.__errs || []).join(" | ")`);
  T.eq("no errors were thrown", !errs, errs);
} catch (e) { console.log("SUITE ERROR " + (e && e.stack || e)); process.exitCode = 1; }
finally { T.done(); await tab.close(); }
