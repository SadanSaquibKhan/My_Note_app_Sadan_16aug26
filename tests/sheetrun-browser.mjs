/* A sheet is one long run of pages, and the main notes follow it (b212).

   "short note 1 covers main pages 3, 4 and 5, short note 2 covers 6, 7 and 8 ...
   I should be able to scroll from short notes pages, one page to another one,
   and when I scroll, then automatically the main notes should also jump to page
   number 6." And: "scroll from one working page to another working page, just
   like a normal notebook"; "everything that is working in normal notes should
   also work in short notes and in working notes".

   Everything is asked of the screen (which words are in the sheet, which page
   the main notes show, what is in storage), not of the new code's own names, so
   the same questions can be put to an older build.
   Run: node tests/browser-run.mjs sheetrun */
import { openTab, makeFixture, openNote, penStroke, touchDrag, pinch, line, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: 779, height: 1244, dpr: 1 });
const cdp = tab.cdp;
const click = id => call(cdp, function(id){ const e = document.getElementById(id); if (!e) return false; e.click(); return true; }, id);

/* words "N1-3" = short note 1, line 3; "W2-1" = working page 2, line 1 */
const fill = (fx, sums, works, lines = 14) => call(cdp, async function(fx, sums, works, lines){
  const C = MarginCore, out = { sums: [], works: [] };
  async function put(rec, tag, y){
    let html = ""; for (let L = 1; L <= lines; L++) html += `<p data-lm="${tag}-${L}">${tag} line ${L} of this sheet page</p>`;
    const s = C.newStroke("pen", "blue", 6); s.pts = [120, y, .7, 250, y, .7, 380, y, .7, 520, y, .7];
    await C.savePractice(rec.id, { html, strokes: [s] });
    return { id: rec.id, tag, y };
  }
  let k = 0;
  for (const p of sums){ const r = await C.createSummaryFor(fx.pages[p - 1].id, null); k++; out.sums.push(await put(r, "N" + k, 700 + 40 * k)); await new Promise(r => setTimeout(r, 4)); }
  k = 0;
  for (const p of works){ const r = await C.addPracticePage(fx.pages[p - 1].id); k++; out.works.push(await put(r, "W" + k, 700 + 40 * k)); await new Promise(r => setTimeout(r, 4)); }
  return out;
}, fx, sums, works, lines);

/* what the sheet shows: every line of sheet words in view, top of the sheet = 0 */
const look = () => call(cdp, function(){
  const $ = id => document.getElementById(id), sh = $("pracSheet"), p = $("pracPaper"), pr = p.getBoundingClientRect();
  const seen = [...p.querySelectorAll("[data-lm]")].map(e => { const r = e.getBoundingClientRect(); return { k: e.getAttribute("data-lm"), y: r.top - pr.top, x: r.left, h: r.height, op: parseFloat(getComputedStyle(e).opacity) }; }).filter(o => o.y > -8 && o.y < pr.height - 8);
  const tags = {}; seen.forEach(o => { tags[o.k.split("-")[0]] = 1; });
  return { open: !sh.hidden && !sh.classList.contains("off"), kind: sh.getAttribute("data-kind"), l: pr.left, t: pr.top, w: pr.width, h: pr.height, st: p.scrollTop, sh: p.scrollHeight,
    seen, tags: Object.keys(tags).join(" "), main: $("noteTitle").value, live: ($("pracText").textContent || "").slice(0, 2), where: ($("pracWhere") || {}).textContent || "", count: ($("pracPage") || {}).textContent || "", errs: (window.__errs || []).length }; });
/* one finger, a slow drag that ends still, so nothing coasts on */
const drag = async (dy, { settle = 520 } = {}) => { const s = await look(); const x = s.l + s.w * 0.45; const a = dy < 0 ? s.t + s.h - 30 : s.t + 30;
  await touchDrag(cdp, { x, y0: a, y1: a + dy, steps: 22, stepMs: 10, hold: 130 }); await sleep(settle); return look(); };
/* scroll the sheet until the first line of this page is near its top */
const bring = async (tag, dir, max = 14) => { let s = await look(); for (let k = 0; k < max; k++){ const hit = s.seen.find(o => o.k === tag + "-1"); if (hit && hit.y < s.h * 0.42) return s;
  s = await drag(hit ? -(hit.y - s.h * 0.12) : -dir * Math.min(s.h - 70, 430)); } return s; };
const stored = id => call(cdp, async function(id){ const n = await MarginCore.getNote(id), k = await MarginCore.workInk(id); return { html: n.html, edited: n.lastEdited, covers: (n.covers || []).length, strokes: k.strokes.map(s => ({ id: s.id, x: s.pts[0], y: s.pts[1], n: s.pts.length / 3 })) }; }, id);
const stamps = ids => call(cdp, async function(ids){ const out = {}; for (const id of ids){ const n = await MarginCore.getNote(id), a = await MarginCore.getPageInk(id); out[id] = [n.lastEdited, a ? a.lastEdited : 0]; } return JSON.stringify(out); }, ids);

try {
  await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__errs = []; window.addEventListener("error", e => __errs.push(String(e.message))); window.addEventListener("unhandledrejection", e => __errs.push(String(e.reason)));` });
  const fx = await makeFixture(cdp, { pages: 9, lines: 12 });
  const P = fx.pages;
  const S = await fill(fx, [3, 6, 6, 9], [2, 2, 5]);
  const all = S.sums.concat(S.works).map(r => r.id);

  T.head("short notes: 1 is about pages 3 to 5, 2 and 3 about 6 to 8, 4 about 9:");
  await openNote(cdp, fx, 3);                               /* the main notes at S1P4: inside short note 1 */
  const before = await stamps(all);
  await click("sumBtn"); await sleep(1300);
  let s = await look();
  T.eq("the sheet comes up over page 4, at the short note that page belongs to", s.open && s.kind === "summary" && /N1/.test(s.tags) && s.main === "S1P4", [s.kind, s.tags, s.main]);
  T.eq("it comes from the bottom and leaves the bars above it alone", s.t > 300 && Math.round(s.t + s.h) >= 1240 * 0.98 || s.t > 200, [Math.round(s.t), Math.round(s.h)]);
  T.eq("its page is as wide as the sheet", Math.abs(((s.seen[0] || {}).h || 0) - 27) < 3 && s.w > 700, [(s.seen[0] || {}).h, s.w]);
  s = await drag(-300);
  T.eq("scrolling inside short note 1 leaves the main notes where they are", s.main === "S1P4" && /N1/.test(s.tags + s.live), [s.main, s.tags]);
  s = await bring("N2", 1); await sleep(500); s = await look();
  T.eq("scroll on: short note 2 comes up", /N2/.test(s.tags), s.tags);
  T.eq("and the main notes have turned to page 6 by themselves", s.main === "S1P6", s.main);
  T.eq("the sheet is still open", s.open);
  s = await bring("N4", 1); await sleep(500); s = await look();
  T.eq("scroll on to short note 4: the main notes are at page 9", /N4/.test(s.tags) && s.main === "S1P9", [s.tags, s.main]);
  s = await bring("N1", -1, 22); await sleep(500); s = await look();
  T.eq("scroll BACK to short note 1", /N1/.test(s.tags), s.tags);
  T.eq("and the main notes are back at page 3", s.main === "S1P3", s.main);

  T.head("it is one long page: nothing jumps while it is scrolled:");
  /* every frame: how far each line of words has moved against how far the sheet has scrolled */
  await call(cdp, function(){ const R = window.__r = { on: true, worst: 0, gone: 0, n: 0, last: null };
    const p = document.getElementById("pracPaper"); const ch = new MessageChannel();
    ch.port1.onmessage = () => { if (!R.on) return; const pr = p.getBoundingClientRect(); const m = {};
      p.querySelectorAll("[data-lm]").forEach(e => { const r = e.getBoundingClientRect(); if (r.bottom > pr.top && r.top < pr.bottom) m[e.getAttribute("data-lm")] = r.top - pr.top + p.scrollTop; });
      if (R.last) for (const k in m) if (R.last.m[k] != null){ const d = Math.abs(m[k] - R.last.m[k]); if (d > R.worst) R.worst = d; }
      if (R.last && Object.keys(R.last.m).length > 2 && !Object.keys(m).length) R.gone++;
      R.last = { m }; R.n++; };
    (function tick(){ requestAnimationFrame(() => { ch.port2.postMessage(0); if (R.on) tick(); }); })(); });
  await bring("N2", 1); await bring("N3", 1); await bring("N2", -1); await bring("N1", -1);
  const rec = await call(cdp, function(){ window.__r.on = false; return { worst: Math.round(window.__r.worst * 10) / 10, gone: window.__r.gone, n: window.__r.n }; });
  T.eq("across three joins and back, no line of words ever moved by itself", rec.n > 60 && rec.worst < 1.5, rec);
  T.eq("and the sheet was never blank", rec.gone === 0, rec);
  await sleep(1200);
  T.eq("nothing has been written to storage by looking", (await stamps(all)) === before);

  T.head("turning the main notes with the sheet open:");
  await click("endNext"); await sleep(200);
  await call(cdp, function(){ const p = document.getElementById("paper"); p.scrollTop += 900; }); await sleep(900);
  s = await look();
  T.eq("scroll the main notes to page 4: the sheet stays, at the same short note", s.open && s.main === "S1P4" && /N1/.test(s.tags), [s.open, s.main, s.tags]);

  T.head("the pen writes on the page it lands on:");
  s = await look();
  let one = null;
  for (let k = 0; k < 12; k++){ one = s.seen.find(o => o.k === "N2-1"); if (one && one.y > s.h * 0.55 && one.y < s.h * 0.9) break; s = await drag(one && one.y < s.h * 0.55 ? 90 : -Math.min(320, s.h - 80)); }
  T.eq("(setup) short note 2 peeps in at the foot, short note 1 is the one in hand", !!one && /N1/.test(s.live), [one, s.live]);
  if (one){
    const n1 = await stored(S.sums[0].id), n2 = await stored(S.sums[1].id);
    const X = s.l + 470, Y = s.t + one.y + 14;
    await penStroke(cdp, line(X, Y, X + 90, Y + 4, 10)); await sleep(50);
    const aft = await look(), same = aft.seen.find(o => o.k === "N2-1");
    T.eq("nothing moves under the nib", !!same && Math.abs(same.y - one.y) < 1.5, [same && same.y, one.y]);
    await sleep(1100);
    const m1 = await stored(S.sums[0].id), m2 = await stored(S.sums[1].id);
    T.eq("the stroke is stored on short note 2, and on no other", m2.strokes.length === n2.strokes.length + 1 && m1.strokes.length === n1.strokes.length, [n1.strokes.length, m1.strokes.length, n2.strokes.length, m2.strokes.length]);
    const nw = m2.strokes.find(a => !n2.strokes.some(b => b.id === a.id));
    /* beside the first line: the words' top is a fixed 21.6-ish units down the page */
    T.eq("and beside the line it was written beside", !!nw && nw.y > 15 && nw.y < 60, nw);
  }

  T.head("the handwriting sits on its words, in hand or not:");
  /* a bar of ink at a known height of each page: is it on the canvas that shows that page, there? */
  const inkAt = (tag, y) => call(cdp, function(tag, y){
    const first = [...document.querySelectorAll('#pracPaper [data-lm="' + tag + '-1"]')][0]; if (!first) return null;
    const host = first.closest("#pracLive, .sheet.prac, .peekpage, .pracpeek"); if (!host) return null;
    const r = host.getBoundingClientRect(), z = r.width / 794, pr = document.getElementById("pracPaper").getBoundingClientRect();
    /* handwriting that is not fixed to the paper keeps its distance from the sheet's edge, as on the main page: held sideways it sits left of the paper */
    const inset = Math.max(0, (pr.width - 794) / 2);
    const sx = r.left + (300 - inset) * z, sy = r.top + y * z; if (sy < pr.top + 4 || sy > pr.bottom - 4) return "off";
    const cvs = [host.querySelector("canvas"), document.getElementById("pracInk")].filter(Boolean);
    for (const cv of cvs){ const c = cv.getBoundingClientRect(); if (!c.width) continue; const px = Math.round((sx - c.left) * cv.width / c.width), py = Math.round((sy - c.top) * cv.height / c.height);
      if (px < 2 || py < 2 || px > cv.width - 3 || py > cv.height - 3) continue; const d = cv.getContext("2d").getImageData(px - 2, py - 2, 5, 5).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 60) return cv.id === "pracInk" ? "live" : "still"; }
    return "missing"; }, tag, y);
  await sleep(1200);
  await bring("N2", 1);
  const kinds = new Set(), pages = new Set(); let bad = 0, asked = 0, last = 0;
  const stepY = Math.min(110, Math.round((await look()).h * .28));      /* a sideways screen shows little of the sheet at a time */
  for (let k = 0; k < Math.ceil(4400 / stepY) && last < 2; k++){ for (const r of S.sums.slice(1, 4)){ const a = await inkAt(r.tag, r.y); if (a === "missing") bad++; if (a === "live" || a === "still"){ kinds.add(a); pages.add(r.tag); asked++; if (r === S.sums[3]) last++; } } await drag(-stepY, { settle: 60 }); }
  T.eq("scrolled past slowly, every page's ink is on the screen where its page is", pages.size === 3 && bad === 0, { asked, bad, pages: [...pages], kinds: [...kinds] });

  T.head("typing, bold and undo act on the sheet:");
  await bring("N2", -1, 60); await sleep(500);
  s = await look();
  const tapAt = async (x, y) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }); await sleep(30); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };
  await sleep(2300);                                         /* the pen is long gone */
  let ln = s.seen.find(o => /^N2-/.test(o.k) && o.y > 40);
  await tapAt(ln.x + 60, s.t + ln.y + 12); await sleep(450);
  T.eq("one tap of a finger does not bring the keyboard", (await ev(cdp, `document.activeElement ? document.activeElement.id : ""`)) !== "pracText");
  await sleep(500);
  await tapAt(ln.x + 60, s.t + ln.y + 12); await sleep(110); await tapAt(ln.x + 60, s.t + ln.y + 12); await sleep(300);
  T.eq("two taps do, on the sheet", (await ev(cdp, `document.activeElement ? document.activeElement.id : ""`)) === "pracText");
  await call(cdp, function(k){ const p = document.querySelector('#pracText [data-lm="' + k + '"]'); const r = document.createRange(); r.selectNodeContents(p); r.collapse(false); const g = getSelection(); g.removeAllRanges(); g.addRange(r); }, ln.k);
  await cdp.send("Input.insertText", { text: " and more" }); await sleep(900);
  T.eq("what is typed is stored on that page", /and more/.test((await stored(S.sums[1].id)).html));
  await call(cdp, function(k){ const p = document.querySelector('#pracText [data-lm="' + k + '"]'); const r = document.createRange(); r.selectNodeContents(p); const g = getSelection(); g.removeAllRanges(); g.addRange(r); }, ln.k);
  await click("fmtBold"); await sleep(900);
  const bold = await stored(S.sums[1].id), mainBold = await call(cdp, function(){ return /<b>|<strong>|font-weight/.test(document.getElementById("body").innerHTML); });
  T.eq("bold makes the sheet's words bold, not the page above", /<b>|<strong>|font-weight/.test(bold.html) && !mainBold, [/<b>/.test(bold.html), mainBold]);
  await click("mode_auto"); await sleep(200);
  s = await look();
  const had = (await stored(S.sums[1].id)).strokes.length;
  const free = s.seen.find(o => /^N2-/.test(o.k) && o.y > 60) || { y: 120 };
  await penStroke(cdp, line(s.l + 480, s.t + free.y + 40, s.l + 560, s.t + free.y + 60, 8)); await sleep(1000);
  T.eq("(setup) a stroke on short note 2", (await stored(S.sums[1].id)).strokes.length === had + 1);
  await sleep(2300);
  await bring("N3", 1); await sleep(300); await bring("N2", -1); await sleep(300);
  /* that button acts as it goes down, so that it can repeat while it is held */
  await call(cdp, function(){ const b = document.getElementById("inkUndo"); ["pointerdown", "pointerup"].forEach(t => b.dispatchEvent(new PointerEvent(t, { bubbles: true, button: 0, pointerId: 5 }))); }); await sleep(1000);
  T.eq("Undo still takes it back after going to the next page and coming back", (await stored(S.sums[1].id)).strokes.length === had, [(await stored(S.sums[1].id)).strokes.length, had]);

  T.head("working pages are one run too:");
  await click("pracClose"); await sleep(900);
  await openNote(cdp, fx, 1);
  await click("pracBtn"); await sleep(1300);
  s = await look();
  T.eq("from page 2: its first working page", s.open && s.kind === "working" && /W1/.test(s.tags) && s.main === "S1P2", [s.kind, s.tags, s.main]);
  s = await bring("W2", 1); T.eq("scroll on: its second", /W2/.test(s.tags) && s.main === "S1P2", [s.tags, s.main]);
  s = await bring("W3", 1); await sleep(500); s = await look();
  T.eq("scroll on: page 5's working, and the main notes are at page 5", /W3/.test(s.tags) && s.main === "S1P5", [s.tags, s.main]);
  s = await bring("W1", -1, 20); await sleep(500); s = await look();
  T.eq("and all the way back", /W1/.test(s.tags) && s.main === "S1P2", [s.tags, s.main]);

  T.head("a new page, and the way back to where you were:");
  await openNote(cdp, fx, 6);                               /* S1P7: inside 6 to 8 */
  await click("sumBtn"); await sleep(1200);
  await click("pracAdd"); await sleep(1500);
  s = await look();
  const run = await call(cdp, async function(nb){ const r = await MarginCore.summaryRun(nb); const t = {}; (await MarginCore.notesIn(nb)).forEach(n => t[n.id] = n.title); return r.map(x => t[(x.covers[0] || {}).noteId]); }, fx.nbId);
  T.eq("+ Page on page 7 starts a short note for page 7, in its place in the run", JSON.stringify(run) === JSON.stringify(["S1P3", "S1P6", "S1P6", "S1P7", "S1P9"]) && s.main === "S1P7", [run, s.main]);
  await bring("N3", -1); await sleep(500); await drag(-160); s = await look();
  const mark = s.seen.find(o => o.y > 60);
  await click("pracClose"); await sleep(900);
  await click("sumBtn"); await sleep(1300);
  const s2 = await look(), again = mark && s2.seen.find(o => o.k === mark.k);
  T.eq("closed and opened again, it is where it was left", !!again && Math.abs(again.y - mark.y) < 4, [mark && [mark.k, Math.round(mark.y)], again && Math.round(again.y), s2.tags]);

  T.head("two fingers:");
  s = await look(); const mid = s.t + s.h * 0.5, mz0 = await ev(cdp, `window.MarginDiag.zoom().z`);
  const under = s.seen.reduce((a, o) => (!a || Math.abs(o.y - s.h * 0.5) < Math.abs(a.y - s.h * 0.5)) ? o : a, null);
  await pinch(cdp, { cx: s.l + s.w / 2, cy: mid, d0: 140, d1: 230, steps: 24, stepMs: 12, hold: 60 }); await sleep(500);
  let g = await look(); let u2 = under && g.seen.find(o => o.k === under.k);
  T.eq("a pinch makes the sheet larger, about the fingers", !!u2 && u2.h > under.h * 1.3 && Math.abs((u2.y - g.h / 2) - (under.y - s.h / 2) * (u2.h / under.h)) < 12, [under && [under.k, under.h, Math.round(under.y)], u2 && [u2.h, Math.round(u2.y)]]);
  const mz1 = await ev(cdp, `window.MarginDiag.zoom().z`); T.eq("and leaves the main page's size alone", mz0 > 0 && Math.abs(mz1 - mz0) < 0.002, [mz0, mz1]);
  await pinch(cdp, { cx: s.l + s.w / 2, cy: mid, d0: 230, d1: 140, steps: 24, stepMs: 12, hold: 60 }); await sleep(500);
  g = await look(); u2 = under && g.seen.find(o => o.k === under.k);
  T.eq("and back", !!u2 && Math.abs(u2.h - under.h) < 1.5, [under && under.h, u2 && u2.h]);

  T.head("the lasso and a picture, measured by the sheet's page and not by the page above:");
  await click("pracClose"); await sleep(700);
  await openNote(cdp, fx, 6);
  await click("sumBtn"); await sleep(1300);
  await bring("N2", -1); await sleep(400); s = await look();
  const spot = async () => { const q = await look(); return q.seen.find(o => /^N2-/.test(o.k) && o.y > 30 && o.y < q.h * 0.45); };
  let o1 = await spot(); const z0 = s.w / 794 > 1 ? 1 : s.w / 794;
  const L0 = (await stored(S.sums[1].id)).strokes;
  await penStroke(cdp, line(s.l + 500, s.t + o1.y + 20, s.l + 550, s.t + o1.y + 40, 8)); await sleep(900);
  const mine = (await stored(S.sums[1].id)).strokes.find(a => !L0.some(b => b.id === a.id));
  await click("tool_lasso"); await sleep(150);
  await penStroke(cdp, [[s.l + 475, s.t + o1.y - 4], [s.l + 520, s.t + o1.y + 30], [s.l + 575, s.t + o1.y + 62], [s.l + 580, s.t + o1.y + 66]]); await sleep(500);
  await penStroke(cdp, line(s.l + 526, s.t + o1.y + 30, s.l + 446, s.t + o1.y + 90, 12)); await sleep(1100);
  const L2 = (await stored(S.sums[1].id)).strokes.filter(a => !L0.some(b => b.id === a.id));
  T.eq("a lassoed stroke goes exactly as far as the pen drags it", !!mine && L2.length === 1 && Math.abs(L2[0].x - (mine.x - 80 / z0)) < 3 && Math.abs(L2[0].y - (mine.y + 60 / z0)) < 3, [mine, L2]);
  await click("tool_pen"); await sleep(2300);
  await call(cdp, async function(){ const c = document.createElement("canvas"); c.width = 400; c.height = 200; c.getContext("2d").fillRect(0, 0, 400, 200);
    const blob = await new Promise(r => c.toBlob(r, "image/png")); const dt = new DataTransfer(); dt.items.add(new File([blob], "x.png", { type: "image/png" }));
    document.getElementById("pracText").dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); }); await sleep(1500);
  const fig = () => call(cdp, function(){ const f = document.querySelector("#pracText figure.imgblock"); if (!f) return null; const r = f.getBoundingClientRect(); return { t: r.top, l: r.left, w: r.width, h: r.height, n: document.querySelectorAll("#body figure").length }; });
  await call(cdp, function(){ const f = document.querySelector("#pracText figure.imgblock"), p = document.getElementById("pracPaper"); if (f) p.scrollTop += f.getBoundingClientRect().top - p.getBoundingClientRect().top - p.clientHeight * 0.35; }); await sleep(600);
  let f1 = await fig();
  T.eq("a pasted picture lands on the sheet, not on the page above", !!f1 && f1.n === 0, f1);
  if (f1){ const cx = f1.l + f1.w / 2, cy = f1.t + Math.min(f1.h / 2, 60); await tapAt(cx, cy); await sleep(500);
    await touchDrag(cdp, { x: cx, x1: cx + 50, y0: cy, y1: cy + 40, steps: 16, stepMs: 12, hold: 80 }); await sleep(900);
    const f2 = await fig(); T.eq("and goes with the finger", !!f2 && Math.abs(f2.l - f1.l - 50) < 4 && Math.abs(f2.t - f1.t - 40) < 4, [f1, f2]); }

  T.head("the sheet itself:");
  const grip = () => call(cdp, function(){ const r = document.getElementById("pracGrip").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const bar = () => ev(cdp, `document.getElementById("pracClose").getBoundingClientRect().height > 0`);
  let gp = await grip(); await tapAt(gp.x, gp.y); await sleep(500); const b1 = await bar(); gp = await grip(); await tapAt(gp.x, gp.y); await sleep(500);
  T.eq("a tap on its top line folds its bar away, another brings it back", !b1 && await bar(), [b1, await bar()]);
  s = await look(); gp = await grip(); await touchDrag(cdp, { x: gp.x, y0: gp.y, y1: gp.y - 120, steps: 14, stepMs: 14 }); await sleep(600); g = await look();
  T.eq("pulled up, it is that much taller", Math.abs(g.h - s.h - 120) < 4, [s.h, g.h]);
  const overlap = await call(cdp, function(){ const h = document.getElementById("pracClose").getBoundingClientRect(); const e = document.elementFromPoint(h.left + h.width / 2, h.top + h.height / 2); return !!(e && e.closest("#pracClose")); });
  T.eq("nothing lies over its Close button", overlap);
  await call(cdp, async function(id){ await MarginCore.addPracticePage(id); }, P[3].id);
  await click("pracKindWork"); await sleep(1100); s = await look();
  T.eq("a working page with nothing on it is passed over (it stays in the notebook)", s.kind === "working" && /\/3$/.test(s.count.trim()) && (await call(cdp, async function(nb){ return (await MarginCore.workingRun(nb)).length; }, fx.nbId)) === 4, [s.kind, s.count]);
  await click("pracKindSum"); await sleep(1000);
  await openNote(cdp, fx, 2, { immerse: false });
  const inList = () => ev(cdp, `document.querySelectorAll("#noteList .row").length`), were = await inList();
  await call(cdp, function(){ const r = [...document.querySelectorAll("#sectionList .drawerrow")].find(e => /note|summary/i.test(e.textContent)); if (r) r.click(); }); await sleep(1300); s = await look();
  T.eq("a tap on the short notes' drawer in the list opens the sheet, and leaves the page and its list alone", s.open && s.kind === "summary" && s.main === "S1P3" && were > 0 && (await inList()) === were, [s.open, s.kind, s.main, were, await inList()]);
  await openNote(cdp, fx, 8); await click("sumBtn"); await sleep(1200);
  await call(cdp, function(){ const p = document.getElementById("paper"); p.scrollTop = p.scrollHeight; }); await sleep(500);
  const foot = await call(cdp, function(){ return { page: document.getElementById("body").closest(".sheet").getBoundingClientRect().bottom, sheet: document.getElementById("pracSheet").getBoundingClientRect().top }; });
  T.eq("the foot of the last page can be scrolled clear of the sheet", foot.page <= foot.sheet + 1, foot);

  T.head("nothing lies on the sheet's own buttons:");
  const lying = () => ev(cdp, `[...document.querySelectorAll("#pracHead button")].filter(b => b.offsetWidth).map(b => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return b === e || b.contains(e) ? "" : b.id + " under " + (e && (e.id || e.className)); }).filter(Boolean).join()`);
  await openNote(cdp, fx, 6, { immerse: false }); await call(cdp, function(){ document.getElementById("backupText").textContent = "Save one now?"; document.getElementById("backupBar").hidden = false; });
  await click("foldPanels"); await sleep(400); await click("sumBtn"); await sleep(1200);      /* the lists folded, every bar up, and the daily backup notice: little is left of the page */
  g = [await lying()]; await click("snap_full"); await sleep(1000); g.push(await lying()); await click("snap_half"); await sleep(1000); g.push(await lying());
  T.eq("at half, at full and back at half (the page chips lay on Close)", g.join("") === "", g);
  await openNote(cdp, fx, 8); await click("sumBtn"); await sleep(1200);

  T.head("what a page can do, a page of the sheet can do too:");
  s = await look();
  const has = q => ev(cdp, `document.querySelectorAll("#pracText ${q}").length`), above = () => ev(cdp, `document.getElementById("body").innerHTML.length`);
  const hx = s.l + 420, hy = s.t + s.h * 0.6, above0 = await above();
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: hx, y: hy, id: 1 }] }); await sleep(950);
  const menu = await ev(cdp, `document.getElementById("holdMenu").hidden ? "" : document.getElementById("holdMenu").textContent`);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(200);
  T.eq("a held finger opens the app's own menu, for the page it is on", /Copy a link to this page/.test(menu) && !/Work this out here/.test(menu), menu.slice(0, 80));
  T.eq("and the browser's own menu stays away", await call(cdp, function(){ const e = new MouseEvent("contextmenu", { bubbles: true, cancelable: true }); document.getElementById("pracPaper").dispatchEvent(e); return e.defaultPrevented; }));
  await call(cdp, function(){ const m = document.getElementById("holdMenu"); m.hidden = true; document.getElementById("quoteBtn").click(); document.getElementById("calloutBtn").click(); const c = document.querySelector("#calloutMenu button"); if (c) c.click();
    document.getElementById("mathBtn").click(); document.getElementById("mathTex").value = "a^2"; document.getElementById("mathSave").click(); }); await sleep(1400);
  g = [await has("blockquote"), await has(".callout"), await has("span.math"), await above() - above0];
  T.eq("a quote, a callout and a sum go into the sheet, not into the page above", g.join() === "1,1,1,0", g);
  s = await look(); const recHere = S.sums.find(r => r.tag === s.live);
  T.eq("and are stored there", !!recHere && /blockquote/.test((await stored(recHere.id)).html) && /data-tex="a\^2"/.test((await stored(recHere.id)).html), s.live);
  await click("pracClose"); await sleep(600);
  await call(cdp, function(id){ const a = document.createElement("a"); a.className = "ilink"; a.setAttribute("data-to", "nt:" + id); a.textContent = "x"; const b = document.getElementById("body"); b.appendChild(a); a.click(); a.remove(); }, S.sums[1].id); await sleep(2200); s = await look();
  T.eq("a link to a short note opens the sheet at that note", s.open && s.live === S.sums[1].tag, [s.open, s.live, S.sums[1].tag]);
  const extra = await call(cdp, async function(id){ return (await MarginCore.createSummaryFor(id, null)).id; }, P[8].id);
  await call(cdp, async function(id){ await MarginCore.savePractice(id, { html: "<p>to be deleted</p>" }); window.confirm = () => true; }, extra);
  await click("pracClose"); await sleep(400); await call(cdp, function(id){ const a = document.createElement("a"); a.className = "ilink"; a.setAttribute("data-to", "nt:" + id); const b = document.getElementById("body"); b.appendChild(a); a.click(); a.remove(); }, extra); await sleep(2000);
  const c1 = (await look()).count; await click("pracDel"); await sleep(1500); s = await look();
  T.eq("a page of the sheet can be deleted: it goes to Recently deleted and the sheet stays up", s.open && Number(c1.split("/")[1]) - Number(s.count.split("/")[1]) === 1 && !!(await call(cdp, async function(id){ return (await MarginCore.getNote(id)).deletedAt; }, extra)), [c1, s.count]);

  T.head("something arrives from another window while the sheet is open:");
  s = await look(); const tagNow = s.live, recNow = S.sums.find(r => r.tag === tagNow) || S.sums[2];
  await call(cdp, async function(id){ const C = MarginCore, k = await C.workInk(id); const st = C.newStroke("pen", "green", 5); st.pts = [100, 900, .7, 300, 900, .7]; st.id = "s_from_elsewhere";
    await C.savePractice(id, { strokes: k.strokes.concat([st]), removed: k.removed, restored: k.restored }); new BroadcastChannel("margin").postMessage({ t: "changed", from: "elsewhere" }); }, recNow.id);
  await sleep(3200);
  s = await look();
  const line0 = s.seen.find(o => o.y > 40) || { y: 100 };
  await penStroke(cdp, line(s.l + 500, s.t + line0.y + 30, s.l + 570, s.t + line0.y + 44, 8)); await sleep(1200);
  const after = await stored(recNow.id);
  T.eq("your next stroke does not take out the one that arrived", after.strokes.some(a => a.id === "s_from_elsewhere"), after.strokes.map(a => a.id.slice(0, 16)));
  T.eq("no script error in all of this", (await look()).errs === 0, await ev(cdp, `JSON.stringify(window.__errs || [])`));
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
