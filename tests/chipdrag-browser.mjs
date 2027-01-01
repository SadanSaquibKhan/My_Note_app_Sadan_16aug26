/* The two page chips at the edge are one scroll bar over all pages (b229).

   Asked for six times, in the user's words: "dragging it must scroll the pages smoothly",
   "it freezes at the page boundary while the number moves on", "it speeds up when the next
   page shows". The body of a page and the join used to be moved by two different sums, so
   the page crawled, then raced; and a page that was not next door was opened at once, so
   the join was never seen.

   What is asked here of every painted frame, finger moving at one speed all the way:
   the view never stands still while the finger moves, never goes back, moves at one speed,
   shows every line, the number names the page in the middle of the screen, the handwriting
   lies on its page, and letting go moves nothing.

   Run: node tests/browser-run.mjs chipdrag */
import { openTab, openNote, liveInfo, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: 779, height: 1244, dpr: 2.25 });
const cdp = tab.cdp;
/* the shortcuts bar stands on the right by itself and lies over the way of the chips; he has his on the left */
await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "#jumpBar,#jumpDot{display:none !important}"; document.head.appendChild(s); });` });
const only = (process.argv.find(a => a.startsWith("--only=")) || "").slice(7);
const want = k => !only || only.split(",").includes(k);

/* a notebook: pages per section, typed lines per page, paper added per page; tall: a height of its own for some, like the pages of a PDF (b257), 0 for none */
const makeBook = (secs, lines, extra, tall) => call(cdp, async function(secs, lines, extra, tall){
  const C = MarginCore, nb = await C.createNotebook("__chip " + Date.now(), "slate");
  const first = (await C.notesIn(nb.id))[0], s0 = (await C.sectionsIn(nb.id))[0];
  const made = [], ex = {}; let k = 0;
  for (let s = 0; s < secs.length; s++){
    const sec = s ? await C.createSection(nb.id, "Sec" + (s + 1), "blue", { order: s + 1 }) : s0;
    for (let p = 1; p <= secs[s]; p++, k++){
      const n = k ? await C.createNote(nb.id, "S" + (s + 1) + "P" + p, sec.id) : first;
      const L = lines[k % lines.length]; let html = "";
      for (let i = 1; i <= L; i++) html += `<p data-lm="${k + 1}-${i}">S${s + 1}P${p} line ${i} the quick brown fox</p>`;
      const own = tall ? tall[k % tall.length] : 0; await C.saveNote(n.id, { title: "S" + (s + 1) + "P" + p, sectionId: sec.id, html, ...(own ? { look: { f: 1, t: own } } : {}) });
      const a = await C.getPageInk(n.id, { create: true }), strokes = [];
      const more = (extra && extra[k]) || 0; if (more) ex[n.id] = more;
      const y = 300 + 40 * (k % 12), bar = C.newStroke("pen", "ink", 6); bar.pts = [120, y, .7, 250, y, .7, 380, y, .7, 500, y, .7, 620, y, .7]; strokes.push(bar);
      for (let q = 0; q < 40; q++){ const st = C.newStroke("pen", "ink", 2), x0 = 80 + (q % 8) * 78, y0 = 160 + Math.floor(q / 8) * 260, pts = []; if (own && y0 > own - 60) continue;
        for (let i = 0; i < 24; i++) pts.push(x0 + i * 2 + Math.sin(i + q) * 6, y0 + Math.cos(i * .7 + q) * 10, .6); st.pts = pts; strokes.push(st); }
      await C.saveAsset(a.id, { strokes });
      made.push({ id: n.id, n: k + 1, barY: y, sec: s + 1, p });
    }
  }
  if (Object.keys(ex).length) await C.setMeta("pageExtra", ex);
  return { nbId: nb.id, pages: made };
}, secs, lines, extra || null, tall || null);

/* ---- what is on the screen in every painted frame ---- */
const startFrames = fx => call(cdp, function(ids){
  const R = window.__cr = { f: [], on: true }, at = {}; ids.forEach((id, i) => { at[id] = i; });
  window.__fy = window.__fy || { y: null, down: false };
  if (!window.__fyOn){ window.__fyOn = true;
    ["pointerdown", "pointermove"].forEach(t => document.addEventListener(t, e => { if (t === "pointerdown" || window.__fy.down){ window.__fy.y = e.clientY; window.__fy.down = true; } }, true));
    ["pointerup", "pointercancel"].forEach(t => document.addEventListener(t, () => { window.__fy.down = false; }, true)); }
  const ch = new MessageChannel(), g = id => document.getElementById(id);
  ch.port1.onmessage = () => { if (!R.on) return;
    const p = g("paper"), b = g("body"), pr = p.getBoundingClientRect(), z = parseFloat(p.style.getPropertyValue("--z")) || 1, s = p.querySelector(".sheet").getBoundingClientRect();
    const box = (wrap, page) => { const w = g(wrap), e = g(page); if (!w || w.hidden || w.classList.contains("thin") || !e || e.offsetParent === null) return null; const r = e.getBoundingClientRect(); return r.height > 20 ? [r.top - pr.top, r.height] : null; };
    const D = window.MarginDiag, tf = window.__tf.inkLayer, cr = g("inkLayer").getBoundingClientRect(), inset = D && D.inkInset ? D.inkInset() : 0;
    R.f.push({ t: performance.now(), y: window.__fy.down ? window.__fy.y : null, live: b.dataset.noteId in at ? at[b.dataset.noteId] : -1, z, H: pr.height, top: s.top - pr.top, h: s.height,
      prev: box("prevPeek", "prevPeekPage"), next: g("pageEnd").hidden ? null : box("nextPeek", "nextPeekPage"),
      book: g("bookChip").textContent, sec: g("secChip").textContent, sw: document.body.classList.contains("swapping") ? 1 : 0,
      ink: tf ? Math.round((cr.top + tf.f / (window.devicePixelRatio || 1) - s.top) * 10) / 10 : 0, inkX: tf ? Math.round((cr.left + tf.e / (window.devicePixelRatio || 1) - (s.left - inset * z)) * 10) / 10 : 0,
      cb: (r => r.top + r.height / 2)(g("bookChip").getBoundingClientRect()), cs: (r => r.top + r.height / 2)(g("secChip").getBoundingClientRect()) }); };
  (function tick(){ if (!R.on) return; window.__frame++; ch.port2.postMessage(0); requestAnimationFrame(tick); })();
}, fx.pages.map(p => p.id));
const stopFrames = () => call(cdp, function(){ const R = window.__cr; R.on = false; return R.f; });

/* Where the top of the screen is, down all the pages laid under each other, in page units. The distance
   from each page to the next is the one that was really on the screen, so it does not matter which page
   is the live one. */
function lay(all, n){
  const seen = Array.from({ length: n }, () => []), tall = Array.from({ length: n }, () => []);
  for (const f of all){ if (f.live < 0) continue;
    tall[f.live].push(f.h / f.z);
    if (f.next) seen[f.live].push((f.next[0] - f.top) / f.z);
    if (f.prev && f.live > 0) seen[f.live - 1].push((f.top - f.prev[0]) / f.z); }
  const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
  const pitch = seen.map((a, i) => a.length ? med(a) : (tall[i].length ? med(tall[i]) + 12 : 1512)), cum = [0];
  pitch.forEach((h, i) => cum.push(cum[i] + h));
  return { cum, last: tall[n - 1].length ? med(tall[n - 1]) : pitch[n - 1] };
}
const pos = (L, f) => L.cum[Math.max(0, f.live)] - f.top / f.z;
function look(frames, L, dir, label){
  const F = frames.filter(f => f.y != null && f.live >= 0).map(f => ({ ...f, g: pos(L, f) }));
  const out = { frames: F.length, stuck: [], back: [], skipped: [], wrong: 0, wrongAt: null, sw: 0, ink: 0, turns: 0, pages: [], rate: [] };
  const y0 = F.length ? F[0].y : 0;
  /* the part of the drag in which the finger is really under way, away from both ends */
  const gLo = Math.min(...F.map(f => f.g)), gHi = Math.max(...F.map(f => f.g));
  let s = 0, wrongFrom = null;
  for (let i = 0; i < F.length; i++){
    const f = F[i], a = F[i - 1];
    if (!out.pages.length || out.pages[out.pages.length - 1] !== f.live + 1) out.pages.push(f.live + 1);
    out.sw += f.sw; if (Math.abs(f.ink) > 1.5) out.ink = Math.max(out.ink, Math.abs(f.ink));
    /* the number against the page in the middle of the screen; close to a join either is right */
    const mid = f.g + .5 * f.H / f.z, k = Math.max(0, L.cum.findIndex((c, q) => c <= mid && (L.cum[q + 1] === undefined || mid < L.cum[q + 1])));
    const near = Math.min(Math.abs(mid - L.cum[k]), Math.abs(mid - (L.cum[k + 1] ?? 1e9))) < .14 * f.H / f.z, num = label(f);
    if (num !== k + 1 && !near){ if (wrongFrom == null) wrongFrom = f.t; if (f.t - wrongFrom > out.wrong){ out.wrong = Math.round(f.t - wrongFrom); out.wrongAt = [num, k + 1]; } } else wrongFrom = null;
    if (!a) continue;
    if (Math.abs(f.y - y0) < 14 || f.t - a.t > 400) { s = i; continue; }
    const d = (f.g - a.g) * dir; if (d < -6) out.back.push([a.live + 1, Math.round(d)]);
    const gap = Math.abs(f.g - a.g) - f.H / f.z; if (gap > 60 && f.t - a.t < 150) out.skipped.push([a.live + 1, f.live + 1, Math.round(gap), Math.abs(f.g - a.g), Math.abs(f.y - a.y)]);
    /* windows of 14 px of finger */
    while (s < i && (f.y - F[s + 1].y) * dir >= 14) s++;
    const df = (f.y - F[s].y) * dir, dg = (f.g - F[s].g) * dir;
    if (df >= 14 && f.g > gLo + 150 && f.g < gHi - 150){ const r = dg / df; out.rate.push({ r, at: f.live + 1, g: f.g }); if (dg < 2) out.stuck.push(f.live + 1); }
  }
  const rs = out.rate.map(x => x.r).sort((x, y) => x - y), q = p => rs.length ? rs[Math.min(rs.length - 1, Math.floor(rs.length * p))] : 0;
  out.slow = Math.round(q(.05) * 10) / 10; out.mid = Math.round(q(.5) * 10) / 10; out.fast = Math.round(q(.95) * 10) / 10; out.uneven = Math.round((q(.95) / Math.max(.01, q(.05))) * 100) / 100;
  /* a screenful between two frames is a hole only if the finger did not go that far: flung over a whole book, or on a slow machine, it does */
  out.skipped = out.skipped.filter(s => s[3] > 2 * Math.max(1, s[4]) * Math.max(1, out.mid)).map(s => s.slice(0, 3));
  delete out.rate; return out;
}
/* taken only when the chips have come to rest: a second after a page opens they fold to the edge, and a point read before that is another chip's a moment later */
const chipAt = async id => { let was = ""; for (let i = 0; i < 25; i++){ const now = await ev(cdp, `["secChip", "bookChip"].map(i => { const r = document.getElementById(i).getBoundingClientRect(); return [r.left, r.top].map(Math.round).join() + document.getElementById(i).classList.contains("tuck"); }).join()`); if (now === was) break; was = now; await sleep(120); } return chipPoint(id); };
const chipPoint = id => call(cdp, function(id){ const e = document.getElementById(id), r = e.getBoundingClientRect(), p = document.getElementById("paper").getBoundingClientRect(); let x = r.left + r.width / 2, y = r.top + r.height / 2;
  for (let yy = r.top + 3; yy < r.bottom - 2; yy += 3) for (let xx = r.left + 3; xx < Math.min(r.right, p.right) - 1; xx += 3){ const h = document.elementFromPoint(xx, yy); if (h === e || e.contains(h)){ if (Math.abs(yy - y) < 6) return { x: xx, y: yy, top: p.top + 28, bot: p.bottom - 28 }; } }
  return { x, y, top: p.top + 28, bot: p.bottom - 28 }; }, id);
const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1, radiusX: 1, radiusY: 1, force: .6 }] });       /* a fine point: at the very top the two chips overlap */
/* a finger on the chip, moving at so many pixels a second, by the clock */
async function drag(chip, speed, to, { off = 0, hold = 0, jitter = 0 } = {}){
  const c = await chipAt(chip), y0 = c.y + off, dir = to > y0 ? 1 : -1;
  await touch("touchStart", c.x, y0); await sleep(60);
  const t0 = Date.now(); let y = y0;
  while ((to - y) * dir > .01){ y = y0 + dir * Math.min(Math.abs(to - y0), speed * (Date.now() - t0) / 1000); await touch("touchMove", c.x, y); await sleep(9); }
  const h0 = Date.now(); let k = 0; while (Date.now() - h0 < hold){ await touch("touchMove", c.x, y + (jitter ? (k++ % 2 ? jitter : -jitter) : 0)); await sleep(30); }
  await touch("touchEnd"); return { y0, y, dir, track: [c.top, c.bot] };
}
const num = s => Number(String(s).split("/")[0].replace(/^S\d+\s+/, "").trim());
const bookNo = f => num(f.book);
const rest = async () => { await sleep(700); };
const brief = o => JSON.stringify({ slow: o.slow, mid: o.mid, fast: o.fast, uneven: o.uneven, stuck: o.stuck.length, back: o.back.length, skipped: o.skipped.length, wrongMs: o.wrong, wrongAt: o.wrongAt, ink: o.ink, sw: o.sw, pages: o.pages.join(" "), frames: o.frames });

async function sweep(fx, chip, name, { speed = 90, from = 0, limits = {}, zoom = null } = {}){
  const n = fx.pages.length, lim = Object.assign({ uneven: 1.8, wrong: 260, holes: 0 }, limits);
  await openNote(cdp, fx, from); if (zoom) { await call(cdp, function(z){ const b = document.getElementById(z < 1 ? "zoomOut" : "zoomIn"); for (let i = 0; i < 12; i++){ const p = document.getElementById("paper"), now = parseFloat(p.style.getPropertyValue("--z")) || 1; if ((z < 1 && now <= z) || (z >= 1 && now >= z)) break; b && b.click(); } }, zoom); await sleep(600); }
  await startFrames(fx);
  const c = await chipAt(chip), all = [];
  const down = await drag(chip, speed, c.bot + 4), f1 = await (async () => { await rest(); return stopFrames(); })();
  await startFrames(fx);
  await drag(chip, speed, c.top - 4); await rest(); const f2 = await stopFrames();
  all.push(...f1, ...f2);
  const L = lay(all, n), lab = chip === "bookChip" ? bookNo : f => num(f.sec) + fx.pages.findIndex(p => p.sec === fx.pages[Math.max(0, f.live)].sec);
  for (const [d, F] of [[1, f1], [-1, f2]]){
    const o = look(F, L, d, lab), way = d > 0 ? "down" : "up"; console.log("     " + name + ", " + way + ": " + brief(o));
    T.eq(name + ", " + way + ": the view never stands still under a moving finger", o.stuck.length === 0, o.stuck.slice(0, 8));
    T.eq("   it never goes against the finger", o.back.length === 0, o.back.slice(0, 5));
    T.eq("   one speed: the fast stretches at most " + lim.uneven + " times the slow ones", o.uneven <= lim.uneven, [o.slow, o.fast]);
    T.eq("   nothing is passed over unseen", o.skipped.length <= lim.holes, o.skipped.slice(0, 4));
    T.eq("   the number names the page in the middle of the screen", o.wrong <= lim.wrong, [o.wrong, o.wrongAt]);
    T.eq("   the handwriting lies on its page in every frame", o.ink <= 2, o.ink);
    /* let go: nothing moves */
    const lastDown = F.map(f => f.y != null).lastIndexOf(true), g1 = pos(L, F[lastDown]), tail = F.slice(lastDown + 1).filter(f => f.live >= 0), g2 = pos(L, tail[tail.length - 1]);
    /* the view is some forty milliseconds behind a moving finger; what is left of that way it still goes, and no more */
    const lag = 25 + speed * Math.max(1, o.mid) * .07; T.eq("   letting go moves nothing but the last bit of the way", Math.abs(g2 - g1) < lag, [Math.round(g1), Math.round(g2), Math.round(lag)]);
    const end = chip === "bookChip" ? [0, L.cum[n - 1] + L.last] : (() => { const s = fx.pages[from].sec, a = fx.pages.findIndex(p => p.sec === s), b = fx.pages.map(p => p.sec).lastIndexOf(s); return [L.cum[a], b === n - 1 ? L.cum[b] + L.last : L.cum[b + 1] - 12]; })();
    const f = tail[tail.length - 1], goal = d > 0 ? end[1] - f.H / f.z : end[0];
    T.eq("   and it ends " + (d > 0 ? "with the foot of the last page at the foot of the screen" : "at the top of the first page"), Math.abs(g2 - goal) < 60, [Math.round(g2), Math.round(goal)]);
  }
  void down;
}

try {
  let fx;
  if (want("plain")){
    T.head("eight pages of the same length, the grey chip, slowly:");
    fx = await makeBook([8], [40]);
    await sweep(fx, "bookChip", "slowly");
    T.head("the same, briskly:");
    await sweep(fx, "bookChip", "briskly", { speed: 420, limits: { uneven: 3.2, wrong: 330, holes: 2 } });
  }
  if (want("sheets")){
    T.head("pages with a height of their own, as a PDF of A4 and slides brings them, among others (b257):");
    fx = await makeBook([9], [6, 12], null, [1151, 900, 0, 900, 1151, 1151, 900]);
    await sweep(fx, "bookChip", "sheets"); await sweep(fx, "secChip", "sheets, the blue chip", { from: 4 });
  }
  if (want("typed")){
    T.head("pages of very different length, some with ninety typed lines, paper added to others:");
    fx = await makeBook([7], [20, 90, 40, 75, 10, 90, 30], { 2: 750, 4: 1500 });
    await sweep(fx, "bookChip", "long pages", { limits: { uneven: 2.2 } });
  }
  if (want("sections")){
    T.head("three sections: the grey chip over all of them, the blue one inside its own:");
    fx = await makeBook([3, 4, 3], [40]);
    await sweep(fx, "bookChip", "over the sections");
    await sweep(fx, "secChip", "inside section 2", { from: 4, speed: 70 });
  }
  if (want("small")){
    T.head("zoomed out to half:");
    fx = await makeBook([10], [40]);
    await sweep(fx, "bookChip", "at half size", { zoom: .5, limits: { uneven: 2 } });
  }
  if (want("grab")){
    T.head("the chip is taken, held on a join, tapped, flung:");
    fx = await makeBook([6], [40]);
    await openNote(cdp, fx, 2);
    await call(cdp, function(){ const p = document.getElementById("paper"); p.scrollTop += 420; }); await sleep(500);
    /* taken off its middle: the page does not jump to the finger */
    await startFrames(fx);
    const c0 = await chipAt("bookChip");
    await touch("touchStart", c0.x, c0.y + 9); await sleep(80);
    for (let i = 1; i <= 14; i++){ await touch("touchMove", c0.x, c0.y + 9 + i); await sleep(24); }
    await sleep(250); await touch("touchEnd"); await rest();
    let F = await stopFrames(), L = lay(F, 6), g = F.filter(f => f.live >= 0).map(f => pos(L, f)), step = 0; for (let i = 1; i < g.length; i++) step = Math.max(step, Math.abs(g[i] - g[i - 1]));
    const per = (L.cum[5] + L.last - F[0].H / F[0].z) / (c0.bot - c0.top);
    T.eq("taken beside its middle, the page starts from where it is (no jump)", step < 5 * per + 20, [Math.round(step), Math.round(per)]);
    T.eq("and goes as far as the finger went", Math.abs((g[g.length - 1] - g[0]) - 14 * per) < 9 * per, [Math.round(g[g.length - 1] - g[0]), Math.round(14 * per)]);
    /* a hand resting where one page takes over from the next */
    await openNote(cdp, fx, 2);
    const at = async frac => call(cdp, function(frac){ const p = document.getElementById("paper"), n = document.getElementById("nextPeekPage"), pr = p.getBoundingClientRect(), nr = n.getBoundingClientRect(); p.scrollTop += (nr.top - pr.top) - pr.height * frac; }, frac);
    await at(.62); await sleep(500);
    const d0 = (await liveInfo(cdp)).diag;
    await startFrames(fx);
    const c1 = await chipAt("bookChip"); await drag("bookChip", 60, c1.y + 14, { hold: 1500, jitter: 1 }); await rest();
    F = await stopFrames(); const d1 = (await liveInfo(cdp)).diag;
    T.eq("a hand resting on a join does not turn pages to and fro", (d1.lightTurns + d1.fullTurns) - (d0.lightTurns + d0.fullTurns) <= 1, [d0, d1]);
    /* tap: end, start */
    await openNote(cdp, fx, 0); await sleep(200);
    const tap = async () => { let c = await chipAt("bookChip"); const tucked = await ev(cdp, `document.getElementById("bookChip").classList.contains("tuck")`);
      if (tucked){ await touch("touchStart", c.x, c.y); await sleep(40); await touch("touchEnd"); await sleep(120); c = await chipAt("bookChip"); }
      await touch("touchStart", c.x, c.y); await sleep(50); await touch("touchEnd"); await sleep(900); };
    await tap(); let li = await liveInfo(cdp);
    T.eq("a tap at the start goes to the end", li.mounted === fx.pages[5].id, li.title);
    const foot = await call(cdp, function(){ const p = document.getElementById("paper").getBoundingClientRect(), s = document.getElementById("body").closest(".sheet").getBoundingClientRect(); return Math.round(s.bottom - p.bottom) + 0; });          /* + 0: a minus nought does not come through the wire */
    T.eq("...with the foot of the last page at the foot of the screen", foot != null && Math.abs(foot) < 8, String(foot));
    await tap(); li = await liveInfo(cdp);
    T.eq("and a tap there goes back to the start", li.mounted === fx.pages[0].id, li.title);
    const headY = await call(cdp, function(){ const p = document.getElementById("paper").getBoundingClientRect(), s = document.getElementById("body").closest(".sheet").getBoundingClientRect(); return Math.round(s.top - p.top) + 0; });
    T.eq("...at the top of the first page", Math.abs(headY) < 8, headY);
  }
  if (want("fling")){
    T.head("sixty pages, the finger flung over most of them:");
    fx = await makeBook([20, 20, 20], [12]);
    await openNote(cdp, fx, 0);
    await startFrames(fx);
    const c = await chipAt("bookChip"), span = c.bot - c.top;
    await touch("touchStart", c.x, c.y); await sleep(50);
    for (let i = 1; i <= 8; i++){ await touch("touchMove", c.x, c.y + span * .7 * i / 8); await sleep(16); }
    await sleep(500); const mid = await liveInfo(cdp), F1 = (await call(cdp, function(){ return window.__cr.f; })).slice(-1)[0];
    await touch("touchEnd"); await rest();
    const F = await stopFrames(), end = await liveInfo(cdp), last = F[F.length - 1];
    T.eq("half a second later the page under the finger is there", Math.abs(num(F1.book) - 42) <= 3 && F1.live + 1 === num(F1.book), [F1.book, F1.live + 1]);
    T.eq("letting go keeps that page and that number", end.mounted === mid.mounted && last.book === F1.book, [F1.book, last.book]);
    T.eq("the address says the same page", end.hash.endsWith(end.mounted), end.hash);
    T.eq("and the handwriting is on it", await call(cdp, async function(id){ const D = window.MarginDiag.ink(); const a = await MarginCore.getPageInk(id); return D.owner === id && D.ids.length === a.strokes.length; }, end.mounted), 0);
    /* and back, dragged at a pace that passes several pages a second: the view keeps moving */
    await startFrames(fx);
    await drag("bookChip", 160, c.y + 30); await rest();
    const B = await stopFrames(), L = lay(B, 60), o = look(B, L, -1, bookNo); console.log("     back over forty pages: " + brief(o));
    T.eq("back over forty pages: the view never stands still", o.stuck.length === 0, o.stuck.slice(0, 8));
    T.eq("   never goes against the finger", o.back.length === 0, o.back.slice(0, 5));
    T.eq("   and the number keeps up", o.wrong <= 400, [o.wrong, o.wrongAt]);
  }
  if (want("mouse")){
    T.head("with the mouse of the laptop:");
    fx = await makeBook([8], [40]);
    await openNote(cdp, fx, 0);
    await startFrames(fx);
    const c = await chipAt("bookChip"), m = (type, y, b) => cdp.send("Input.dispatchMouseEvent", { type, x: c.x, y, button: b ? "left" : "none", buttons: b ? 1 : 0, clickCount: type === "mouseMoved" ? 0 : 1 });
    await m("mouseMoved", c.y, 0); await m("mousePressed", c.y, 1);
    const t0 = Date.now(); let y = c.y; while (y < c.bot - 60){ y = c.y + 120 * (Date.now() - t0) / 1000; await m("mouseMoved", y, 1); await sleep(12); }
    await m("mouseReleased", y, 1); await rest();
    const F = await stopFrames(), L = lay(F, 8), o = look(F, L, 1, bookNo); console.log("     mouse: " + brief(o));
    T.eq("the view never stands still, never goes back", o.stuck.length === 0 && o.back.length === 0, [o.stuck.slice(0, 5), o.back.slice(0, 5)]);
    T.eq("one speed", o.uneven <= 2, [o.slow, o.fast]);
  }
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
