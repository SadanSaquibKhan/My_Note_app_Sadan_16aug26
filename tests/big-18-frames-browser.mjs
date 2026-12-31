/* Scrolling and zoom at random, every painted frame looked at (the big reading, 30 Dec 2026). Findings only.
   The monkey looks after each step; this one looks at every frame in between: finger, throw, catch, pinch, a finger left down after a pinch, Ctrl and wheel,
   the zoom buttons, the tablet turned, something arriving from another window, one into the other with no pause.
     jump     the page moves on the screen by more than the hand or the throw explains (or while nothing should move)
     slip     the page not staying under one finger
     anchor   the spot between two fingers not staying between them
     white    a stretch of the screen with no page in it
     blank    a page on the screen without its words;   ink: a page on the screen without its handwriting
     lost     zoomed in and back, turned and back, away and back: not the same place
   SEED=1,2 STEPS=60 MARGIN_W=876 MARGIN_H=1351 node tests/_big-18-rig.mjs big-18-frames-browser.mjs   (SAY=1: every fault) */
import { openTab, openNote, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit(), STEPS = +process.env.STEPS || 60, seeds = (process.env.SEED || "1").split(",").map(Number), SAY = !!process.env.SAY, ONLY = (process.env.ONLY || "").split(",").filter(Boolean);
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const tab = await openTab({ width: +process.env.MARGIN_W || 876, height: +process.env.MARGIN_H || 1351, dpr: 1 }), cdp = tab.cdp;
const W = await ev(cdp, "innerWidth"), H = await ev(cdp, "innerHeight");
const PAGES = 9;
const fixture = seed => call(cdp, async function(seed, N){
  const C = MarginCore, nb = await C.createNotebook("__b18 " + seed + " " + Date.now(), "slate"), sec = (await C.sectionsIn(nb.id))[0], first = (await C.notesIn(nb.id))[0], made = [];
  const at0 = Math.max(0, (innerWidth - 794) / 2); await C.setMeta("inkPin", at0);
  let a = seed * 7919; const r = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
  for (let i = 1; i <= N; i++){
    const n = i > 1 ? await C.createNote(nb.id, "S1P" + i, sec.id) : first, lines = [44, 0, 20, 85, 6, 44, 30, 60, 12][(i + seed) % 9], deep = [1400, 1400, 900, 2600, 1400, 1400, 700, 1400, 1400][(i * 2 + seed) % 9];
    let html = ""; for (let L = 1; L <= lines; L++) html += `<p data-lm="${i}-${L}">P${i} L${L} the quick brown fox ${i}.${L}</p>`;
    await C.saveNote(n.id, { title: "S1P" + i, sectionId: sec.id, html });
    const k = await C.getPageInk(n.id, { create: true }), v = C.newStroke("pen", "blue", 8), p = []; for (let y = 60; y <= deep; y += 40) p.push(at0 + 400, y, .7); v.pts = p; const st = [v];
    for (let j = 0; j < 70; j++){ const s = C.newStroke("pen", "ink", 2), x = at0 + 30 + (j % 10) * 34, y = 100 + Math.floor(j / 10) * 180, q = []; for (let t = 0; t < 20; t++) q.push(x + t, y + Math.sin(t + j) * 8, .6); s.pts = q; st.push(s); }
    await C.saveAsset(k.id, { strokes: st }); made.push({ id: n.id, n: i, lines, deep });
  }
  return { nbId: nb.id, pages: made, at0 };
}, seed, PAGES);

/* the recorder: what is painted, per frame */
const record = fx => call(cdp, function(fx){
  if (window.__b18) return; const R = window.__b18 = { F: [], p: {}, n: 0 }, $ = i => document.getElementById(i), byId = {}; fx.pages.forEach(p => byId[p.id] = p); let last = fx.pages.length; const known = id => { if (id && !byId[id]) byId[id] = { n: ++last, lines: 0, deep: 0 }; return byId[id]; };      /* pulling at the end of the last page makes a new one */
  const st = document.createElement("style"); st.textContent = ".favbar,.favdot,.jumpbar,.jumpdot,.toast,.hint{visibility:hidden !important;pointer-events:none !important}"; document.head.appendChild(st);
  ["pointerdown", "pointermove"].forEach(t => window.addEventListener(t, e => { if (e.pointerType === "touch") R.p[e.pointerId] = [e.clientX, e.clientY]; }, true));
  ["pointerup", "pointercancel"].forEach(t => window.addEventListener(t, e => { delete R.p[e.pointerId]; }, true));
  const ch = new MessageChannel(), seen = (cv, x, y) => { const r = cv.getBoundingClientRect(); if (!r.width || !cv.width) return "none"; const X = Math.round((x - r.left) * cv.width / r.width), Y = Math.round((y - r.top) * cv.height / r.height); if (X < 3 || Y < 3 || X > cv.width - 4 || Y > cv.height - 4) return "off"; const d = cv.getContext("2d").getImageData(X - 3, Y - 2, 7, 5).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) return ""; return "empty"; };
  ch.port1.onmessage = () => {
    const paper = $("paper"), body = $("body"), sheet = paper && paper.querySelector(".sheet"); if (!sheet || !known(body.dataset.noteId)) { R.F.push({ t: performance.now(), no: 1 }); return; }
    const cv = $("inkLayer"), cs = cv.offsetWidth ? cv.getBoundingClientRect().width / cv.offsetWidth : 1, z = parseFloat(paper.style.getPropertyValue("--z")) || 1, s = z * cs, sr = sheet.getBoundingClientRect(), wr = document.querySelector(".pagewrap").getBoundingClientRect(), pr = paper.getBoundingClientRect(), x0 = sr.left - MarginDiag.inkInset() * s;
    const vt = Math.max(0, cs === 1 ? pr.top : wr.top), vb = Math.min(innerHeight, wr.bottom), P = [{ id: body.dataset.noteId, at: 0, y0: sr.top, b: sr.bottom, x0, el: body, cv }];
    const band = (w, p, c, bd, at) => { const e = $(w), q = $(p); if (!e || e.hidden || !q || !q.offsetParent) return; if (at > 0 && $("pageEnd").hidden) return; const r = q.getBoundingClientRect(); if (r.height < 40) return; P.push({ id: $(c).getAttribute("data-for"), at, thin: e.classList.contains("thin"), y0: r.top, b: r.bottom, x0: x0 + r.left - sr.left, el: $(bd), cv: $(c) }); };
    band("prevPeek", "prevPeekPage", "prevPeekInk", "prevPeekBody", -1); band("nextPeek", "nextPeekPage", "nextPeekInk", "nextPeekBody", 1);
    const f = { t: performance.now(), st: paper.scrollTop, sl: paper.scrollLeft, mx: paper.scrollHeight - paper.clientHeight, mL: paper.scrollWidth - paper.clientWidth, z, s, cs, x0, vt, vb, vl: pr.left, sw: document.body.classList.contains("swapping") ? 1 : 0, p: Object.values(R.p).map(q => q.slice()), P: [], bad: [] };
    for (const p of P){ const m = known(p.id); if (!m){ const here = byId[body.dataset.noteId].n; if (p.b > vt + 30 && p.y0 < vb - 30 && !(p.at > 0 && here === last) && !(p.at < 0 && here === 1)) f.bad.push(["who", p.at, here]); continue; } f.P.push([m.n, Math.round(p.y0 * 10) / 10, Math.round(p.b * 10) / 10, p.at]); const a = Math.max(p.y0, vt), b = Math.min(p.b, vb); if (b - a < 60 || p.thin) continue;
      /* words */ const l1 = p.el.querySelector("[data-lm]"); if (m.lines && (!l1 || +l1.getAttribute("data-lm").split("-")[0] !== m.n)) f.bad.push(["blank", m.n, p.at, l1 ? l1.getAttribute("data-lm") : "no words", Math.round(b - a)]);
      /* the long blue line down the page */ const X = p.x0 + (fx.at0 + 400) * s; if (X > pr.left + 8 && X < Math.min(innerWidth, pr.right) - 8) for (let k = 0; k < 3; k++){ const y = a + 14 + (b - a - 28) * k / 2, u = (y - p.y0) / s; if (u < 75 || u > m.deep - 15) continue; const w = seen(p.cv, X, y); if (w){ f.bad.push(["ink", m.n, p.at, w, Math.round(y)]); break; } } }
    /* a stretch with no page */ const iv = f.P.map(q => [q[1], q[2]]).sort((x, y) => x[0] - y[0]); let y = vt; for (const [a, b] of iv){ if (a > y + 1 && a - y > 90 && a > vt){ const top = y === vt, first = f.P.some(q => q[0] === 1 && q[1] >= a - 1); if (!(top && first)) f.bad.push(["white", Math.round(y), Math.round(Math.min(a, vb))]); } y = Math.max(y, b); } if (vb - y > 90 && !f.P.some(q => q[0] === last)) f.bad.push(["white", Math.round(y), Math.round(vb)]);
    R.F.push(f); };
  (function tick(){ ch.port2.postMessage(0); requestAnimationFrame(tick); })();
}, fx);
const take = () => ev(cdp, "(function(){ var F = window.__b18.F; window.__b18.F = F.slice(-1); return F; })()");
const now = async () => (await ev(cdp, "window.__b18.F.slice(-1)"))[0];
async function rest(ms = 6000){ const till = Date.now() + ms; let was = "", n = 0; while (Date.now() < till){ const f = await now(), k = [f.st, f.sl, f.z, f.cs, f.sw, JSON.stringify(f.P)].join(); if (k === was && !f.sw){ if (++n > 4) return true; } else n = 0; was = k; await sleep(60); } return false; }
const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
const press = id => ev(cdp, `(function(){ var b = document.getElementById(${JSON.stringify(id)}); if (b) b.click(); return !!b; })()`);
/* the spot of the paper at a height of the screen */
const spot = (f, y = (f.vt + f.vb) / 2) => { let q = f.P.find(p => y >= p[1] && y <= p[2]); if (!q) q = f.P.slice().sort((a, b) => Math.min(Math.abs(a[1] - y), Math.abs(a[2] - y)) - Math.min(Math.abs(b[1] - y), Math.abs(b[2] - y)))[0]; return { n: q[0], u: (y - q[1]) / f.s, x: ((f.vl + 400) - f.x0) / f.s }; };
/* where that spot is in another frame, or null */
const at = (f, s) => { const q = f.P.find(p => p[0] === s.n); return q ? q[1] + s.u * f.s : null; };

const all = [], count = {};
async function run(seed){
  const r = rng(seed * 131 + 5), R = (a, b) => a + r() * (b - a), I = (a, b) => Math.floor(R(a, b + 1)), log = [], fx = await fixture(seed);
  await openNote(cdp, fx, I(0, PAGES - 1)); await record(fx); await sleep(700); await take(); let lastT = 0, side = false, step = 0, ws = W, hs = H; const faults = [];
  const bad = (kind, what) => { faults.push(kind); count[kind] = (count[kind] || 0) + 1; if (SAY || faults.length < 25) console.log(`   ! seed ${seed} step ${step} ${kind}: ${JSON.stringify(what)}   after ${log.slice(-2).join(" | ")}`); };
  /* the frames of a step */
  const judge = (F, how) => { const runs = {}; F = F.filter(f => !f.no); if (F.length && F[0].t === lastT) F[0].bad = []; if (F.length) lastT = F[F.length - 1].t;
    for (let i = 0; i < F.length; i++){ const f = F[i]; for (const b of f.bad){ const k = b[0] + " p" + b[1] + " " + (b[3] || ""); (runs[k] = runs[k] || []).push([i, b, Math.round(f.t)]); } }
    for (const k of Object.keys(runs)){ const L = runs[k], ms = L[L.length - 1][2] - L[0][2]; bad(L[0][1][0], { frames: L.length, of: F.length, ms, first: L[0][1], z: +F[L[0][0]].s.toFixed(3), endsStep: L[L.length - 1][0] === F.length - 1 }); }
    if (how.turned) return; let worst = null, slip = null, anch = null, base = null, b2 = null;
    for (let i = 1; i < F.length; i++){ const a = F[i - 1], f = F[i], y = (a.vt + a.vb) / 2, sp = spot(a, y), Y = at(f, sp), n = f.p.length;
      /* the page against the hand */
      if (Y != null && !how.wheel && !how.button){ const d = Y - y, hand = n && a.p.length ? Math.abs(f.p[0][1] - a.p[0][1]) : 0, pr1 = i > 1 ? Math.abs(F[i - 1].jumped || 0) : 0, dt = Math.max(1, f.t - a.t); f.jumped = d; const zoomed = Math.abs(f.s / a.s - 1);
        const room = n >= 2 || a.p.length >= 2 || zoomed > .0005 ? Math.max(120, 400 * zoomed + hand * 2 + 60) : Math.max(40, hand * 1.5 + 30, pr1 * 2.2 + 30, dt * 6.5); if (Math.abs(d) > room && (!worst || Math.abs(d) > Math.abs(worst.d))) worst = { d: Math.round(d), hand: Math.round(hand), before: Math.round(pr1), dt: Math.round(dt), fingers: [a.p.length, n], frame: i, of: F.length, z: [+a.s.toFixed(3), +f.s.toFixed(3)], st: [a.st, f.st, f.mx].map(Math.round), page: [a.P.find(q => !q[3]) && a.P.find(q => !q[3])[0], f.P.find(q => !q[3]) && f.P.find(q => !q[3])[0]] }; }
      /* one finger: the page under it stays there (not at the two ends, not sideways) */
      if (n === 1 && how.one){ if (!base){ if (i > 2) base = { sp: spot(f, f.p[0][1]), y: f.p[0][1], w: f, moved: 0 }; } else { const Z = at(f, base.sp), ends = f.st < 3 || f.st > f.mx - 3; if (ends || Z == null) base = null; else { const off = Z - f.p[0][1]; if (Math.abs(off) > 14){ if (!slip || Math.abs(off) > Math.abs(slip.off)) slip = { off: Math.round(off), frame: i, of: F.length, st: [Math.round(f.st), Math.round(f.mx)], z: +f.s.toFixed(3) }; } } } } else if (n !== 1) base = null;
      /* two fingers: the spot between them */
      if (n === 2){ const my = (f.p[0][1] + f.p[1][1]) / 2; if (!b2) b2 = { sp: spot(f, my), y: my }; else { const Z = at(f, b2.sp), ends = f.st < 3 || f.st > f.mx - 3; if (Z != null && !ends){ const off = Z - my; if (Math.abs(off) > 24 && (!anch || Math.abs(off) > Math.abs(anch.off))) anch = { off: Math.round(off), frame: i, of: F.length, z: +f.s.toFixed(3), st: [Math.round(f.st), Math.round(f.mx)], cs: +f.cs.toFixed(3) }; } else if (ends) b2 = null; } } else b2 = null; }
    if (worst) bad("jump", worst); if (slip) bad("slip", slip); if (anch) bad("anchor", anch); };
  const box = async () => { let f = await now(); for (let i = 0; i < 40 && f.no; i++){ await sleep(80); f = await now(); } return { ...f, l: Math.max(0, f.vl) + 60, r: ws - 60, t: f.vt + 30, b: f.vb - 30 }; };
  const drag = async (V, { up = r() < .6, n = I(5, 24), far = R(150, 900), lift = true, pause = 0 } = {}) => { const x = R(V.l + 60, V.r - 120), y0 = up ? R(V.b - 260, V.b) : R(V.t, V.t + 260), y1 = Math.max(V.t - 20, Math.min(V.b + 20, y0 + (up ? -far : far))); await touch("touchStart", [{ x, y: y0, id: 1 }]); let y = y0; for (let i = 1; i <= n; i++){ y = Math.round(y0 + (y1 - y0) * i / n); await touch("touchMove", [{ x, y, id: 1 }]); await sleep(I(5, 14)); } if (pause) await sleep(pause); if (lift) await touch("touchEnd", []); return { x, y, y0, up }; };
  const pinch = async (V, q, { cx = R(V.l + 200, V.r - 200), cy = R(V.t + 80, V.b - 80), n = I(8, 24), move = true, one = false } = {}) => { const d0 = q > 1 ? 110 : 330, d1 = Math.max(50, d0 * q), dx = move ? R(-50, 50) : 0, dy = move ? R(-110, 110) : 0, P = (d, t) => [{ x: cx + dx * t - d / 2, y: cy + dy * t, id: 1 }, { x: cx + dx * t + d / 2, y: cy + dy * t, id: 2 }]; await touch("touchStart", [P(d0, 0)[0]]); await sleep(10); await touch("touchStart", P(d0, 0)); for (let i = 1; i <= n; i++){ await touch("touchMove", P(d0 + (d1 - d0) * i / n, i / n)); await sleep(I(6, 15)); }
    const e = P(d1, 1); await touch("touchEnd", [e[1]]); if (one){ const y1 = Math.max(V.t, Math.min(V.b, e[0].y + (r() < .5 ? -1 : 1) * R(150, 450))); for (let i = 1; i <= 14; i++){ await touch("touchMove", [{ x: e[0].x, y: Math.round(e[0].y + (y1 - e[0].y) * i / 14), id: 1 }]); await sleep(10); } } await touch("touchEnd", []); };
  const wheel = async (V, ctrl, n, dy) => { const x = Math.round((V.l + V.r) / 2), y = Math.round(R(V.t + 60, V.b - 60)); for (let i = 0; i < n; i++){ await cdp.send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY: dy, modifiers: ctrl ? 2 : 0 }); await sleep(I(8, 30)); } };
  const outside = () => ev(cdp, `(function(){ var c = new BroadcastChannel("margin"); c.postMessage({ t: "changed", from: "another-window" }); setTimeout(function(){ c.close(); }, 50); return true; })()`);
  const same = async (A, name, more) => { const B = await now(), own = A.P.find(q => !q[3]), own2 = B.P.find(q => !q[3]); if (/away|reload/.test(name) && own[1] > A.vt + 1 && own2 && own2[0] === own[0] && Math.abs(own2[1] - B.vt) < 40){ count["(head of the page was in sight: opened at its head)"] = (count["(head of the page was in sight: opened at its head)"] || 0) + 1; return; } const q = at(B, spot(A)), y = (A.vt + A.vb) / 2, edge = A.st < 4 || A.st > A.mx - 4 || B.st < 4 || B.st > B.mx - 4; const off = q == null ? 9999 : Math.round(q - (B.vt + B.vb) / 2); if (!edge && Math.abs(off) > 40) bad("lost", { name, ...more, off, was: spot(A), is: spot(B), z: [+A.s.toFixed(3), +B.s.toFixed(3)] }); };
  const turn = async () => { side = !side; ws = side ? H : W; hs = side ? W : H; await cdp.send("Emulation.setDeviceMetricsOverride", { width: ws, height: hs, deviceScaleFactor: 1, mobile: false, screenWidth: ws, screenHeight: hs }); };
  const K = [["drag", 10], ["throw", 14], ["throws", 12], ["catch", 8], ["throw+pinch", 9], ["pinch", 14], ["pinch+finger", 8], ["there and back", 7], ["ctrl wheel", 6], ["wheel", 6], ["buttons", 5], ["throw+button", 5], ["throw+outside", 8], ["turn", 4], ["turn twice", 3], ["away and back", 5], ["reload", 2]].filter(k => !ONLY.length || ONLY.includes(k[0])), sumK = K.reduce((a, k) => a + k[1], 0);
  for (step = 1; step <= STEPS; step++){ let k = r() * sumK, kind = ""; for (const [n, w] of K){ kind = n; if ((k -= w) < 0) break; } const V = await box(), how = {}, note = [];
    if (kind === "drag"){ how.one = 1; const d = await drag(V, { n: I(14, 40), pause: 130 }); note.push(d.up ? "up" : "down"); }
    else if (kind === "throw"){ how.one = 1; const d = await drag(V, { n: I(4, 10) }); note.push(d.up ? "up" : "down"); }
    else if (kind === "throws"){ const up = r() < .6, n = I(3, 7); for (let i = 0; i < n; i++){ await drag(V, { up, n: I(4, 8), far: R(300, 800) }); await sleep(I(20, 200)); } note.push(n + (up ? " up" : " down")); }
    else if (kind === "catch"){ await drag(V, { n: I(4, 8), far: R(400, 900) }); await sleep(I(30, 400)); how.one = 1; const y = R(V.t + 200, V.b - 200); await touch("touchStart", [{ x: V.l + 200, y, id: 1 }]); await sleep(I(60, 300)); await touch("touchEnd", []); }
    else if (kind === "throw+pinch"){ await drag(V, { n: I(4, 8), far: R(400, 900) }); await sleep(I(10, 300)); const q = r() < .5 ? R(1.2, 2.2) : R(.4, .85); await pinch(V, q); note.push("x" + q.toFixed(2)); }
    else if (kind === "pinch"){ const q = r() < .5 ? R(1.15, 2.4) : R(.35, .88), one = r() < .2; await pinch(V, q, { one }); note.push("x" + q.toFixed(2)); }
    else if (kind === "pinch+finger"){ const q = r() < .5 ? R(1.2, 2) : R(.45, .85); await pinch(V, q, { one: true }); note.push("x" + q.toFixed(2)); }
    else if (kind === "there and back"){ await rest(); const A = await now(), q = r() < .5 ? R(1.3, 2) : 1 / R(1.3, 2), cx = (V.l + V.r) / 2, cy = (V.t + V.b) / 2; await pinch(V, q, { cx, cy, n: 16, move: false }); await rest(); const M = await now(), back = A.s / M.s; if (Math.abs(M.s / A.s - 1) > .05){ await pinch(V, back, { cx, cy, n: 16, move: false }); await rest(); await same(A, "zoomed and back", { q: +q.toFixed(2) }); } note.push("x" + q.toFixed(2)); }
    else if (kind === "ctrl wheel"){ how.wheel = 1; await wheel(V, true, I(2, 8), r() < .5 ? -100 : 100); }
    else if (kind === "wheel"){ how.wheel = 1; await wheel(V, false, I(3, 14), r() < .6 ? 120 : -120); }
    else if (kind === "buttons"){ how.button = 1; await rest(); const A = await now(), b = ["zoomIn", "zoomOut", "zoomLabel"][I(0, 2)], n = b === "zoomLabel" ? 1 : I(1, 4); for (let i = 0; i < n; i++){ await press(b); await sleep(I(15, 90)); } await rest(); await same(A, "button " + b, { n }); note.push(b + n); }
    else if (kind === "throw+button"){ how.button = 1; await drag(V, { n: I(4, 8), far: R(400, 900) }); await sleep(I(10, 250)); await press(["zoomIn", "zoomOut", "zoomLabel"][I(0, 2)]); }
    else if (kind === "throw+outside"){ const n = I(1, 4), up = r() < .6; for (let i = 0; i < n; i++){ await drag(V, { up, n: I(4, 8), far: R(400, 900) }); if (r() < .7) await outside(); await sleep(I(10, 160)); } note.push(n + (up ? " up" : " down")); }
    else if (kind === "turn"){ how.turned = 1; await rest(); const A = await now(); await turn(); await sleep(500); await rest(); const B = await now(), a = spot(A, A.vt + 2), q = at(B, a); /* turning holds the top of the screen, by design (zoomHold, how.refit) */ if (q == null || Math.abs(q - B.vt - 2) > 60) if (!(A.st < 4 || A.st > A.mx - 4 || B.st < 4 || B.st > B.mx - 4)) bad("lost", { name: "turned: what was at the top is not there", off: q == null ? null : Math.round(q - B.vt), was: a, is: spot(B), z: [A.s, B.s].map(q => +q.toFixed(3)) }); }
    else if (kind === "turn twice"){ how.turned = 1; await rest(); const A = await now(); await turn(); await sleep(I(60, 900)); await turn(); await sleep(500); await rest(); await same(A, "turned and back", {}); }
    else if (kind === "away and back"){ how.turned = 1; await rest(); await sleep(900); const A = await now(), me = A.P.find(q => !q[3])[0], o = fx.pages[(me + I(2, 6)) % PAGES], h = id => `#/nb/${fx.nbId}/note/${id}`; if (o.n !== me){ await ev(cdp, `location.hash = ${JSON.stringify(h(o.id))}`); await sleep(I(300, 1200)); await rest(); await take(); await ev(cdp, `location.hash = ${JSON.stringify(h(fx.pages[me - 1].id))}`); await sleep(700); await rest(); await same(A, "away and back", { by: o.n }); } }
    else if (kind === "reload"){ how.turned = 1; await rest(); await sleep(1500); const A = await now(), me = A.P.find(q => !q[3])[0]; await cdp.send("Page.navigate", { url: (await ev(cdp, "location.href")).replace(/\?[^#]*/, "?r=" + Date.now()).replace(/#.*/, "") + `#/nb/${fx.nbId}/note/${fx.pages[me - 1].id}` }); for (let i = 0; i < 200; i++){ await sleep(60); if (await ev(cdp, `typeof MarginDiag === "object" && !!document.getElementById("body") && document.getElementById("body").dataset.noteId === ${JSON.stringify(fx.pages[me - 1].id)}`).catch(() => 0)) break; } await sleep(900); if (!await ev(cdp, `document.body.classList.contains("immersed") || document.body.classList.contains("immerse")`)) { } await record(fx); await sleep(300); await rest(); await same(A, "reloaded", {}); }
    log.push(`${step} ${kind} ${note.join(" ")}`); count["#" + kind] = (count["#" + kind] || 0) + 1;
    if (r() < .55 && !await rest()) bad("restless", {}); judge(await take(), how); }
  await rest(); judge(await take(), { turned: 1 }); if (side) await turn(); return faults; }
try { for (const s of seeds){ const t = Date.now(), f = await run(s), by = {}; f.forEach(k => by[k] = (by[k] || 0) + 1); all.push(...f); T.eq(`seed ${s}: ${STEPS} steps, ${W} x ${H}, every frame as it should be (${Math.round((Date.now() - t) / 1000)} s)`, !f.length, by); } }
catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { console.log(JSON.stringify(count)); await tab.close(); T.done(); }
