/* The monkey: a finger, two fingers and a pen do things at random, and after every one of them the whole screen is compared with
   what ought to be there (b232).

   His fifth change, 29 Dec 2026: ink that is there while scrolling and gone a moment later, "many many times so try to solve all of
   such bugs. Scrolling, zooming out, zooming in, scrolling with zooming … should be flawless". The other suites each repeat one
   thing that once went wrong. This one does what nobody thought of: scroll, throw, pinch, write on whichever page is there, write into
   a throw, rub out, undo, redo, zoom, turn the tablet, add a page, and stops now and then with the fingers still down. It keeps a
   book of its own of every stroke on every page, and looks after each step for
     lost      a stroke of the book that the page no longer has, or one more than there should be
     page      a stroke that landed on another page than the one under the nib, or not where the nib was
     gone      a stroke that ought to be on the screen and is not drawn
     ghost     something drawn where no stroke is
     slip      the page not staying under a finger that is held still
   The same number gives the same run, so a fault can be done again: SEED=7 STEPS=80 node tests/browser-run.mjs monkey   (OUT=<folder> for pictures) */
import { openTab, openNote, call, ev, sleep, waitFor, kit, Cdp, CDP } from "./_browser.mjs";
import { writeFileSync } from "node:fs";
const T = kit(), OUT = process.env.OUT || "", STEPS = +process.env.STEPS || 45, seeds = (process.env.SEED || "1,2,3,4").split(",").map(Number), SAY = !!process.env.SAY;
let W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1300;
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const tab = await openTab({ width: W, height: H, dpr: 1 }), cdp = tab.cdp, DPR = await ev(cdp, "devicePixelRatio");
W = await ev(cdp, "innerWidth"); H = await ev(cdp, "innerHeight");
/* the pictures are compared in a window of its own, so that the app is not held up by it */
const lt = await (await fetch(`${CDP}/json/new?about:blank`, { method: "PUT" })).json(), lab = await Cdp.attach(lt.webSocketDebuggerUrl);
await lab.send("Runtime.enable");
await fetch(`${CDP}/json/activate/${tab.id}`);

const fixture = (seed, pages) => call(cdp, async function(seed, pages){
  const C = MarginCore, nb = await C.createNotebook("__monkey " + seed + " " + Date.now(), "slate"), sec = (await C.sectionsIn(nb.id))[0], first = (await C.notesIn(nb.id))[0], made = [];
  const at0 = Math.max(0, (innerWidth - 794) / 2); await C.setMeta("inkPin", at0);          /* fixed to the paper, as the tablet does it by itself since b232 */
  let a = seed * 7919; const r = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
  for (let i = 0; i < pages; i++){
    const n = i ? await C.createNote(nb.id, "S1P" + (i + 1), sec.id) : first;
    await C.saveNote(n.id, { title: "S1P" + (i + 1), sectionId: sec.id, html: i % 2 ? "" : "<p>typed on page " + (i + 1) + "</p><p>and a second line</p>" });
    const k = await C.getPageInk(n.id, { create: true }), st = [];
    for (let j = 0; j < 14; j++){ const s = C.newStroke("pen", "ink", 2 + r() * 3), x = at0 + 24 + r() * 600, y = 40 + j * 100 + r() * 50, p = []; for (let t = 0; t < 16; t++) p.push(x + t * 7, y + Math.sin(t * .8 + j) * 12, .6); s.pts = p; st.push(s); }
    await C.saveAsset(k.id, { strokes: st }); made.push({ id: n.id, n: i + 1 });
  }
  return { nbId: nb.id, pages: made };
}, seed, pages);
/* only the paper: the bars over it and every word on it are put out of the way */
const bare = () => call(cdp, function(){ if (document.getElementById("__only")) return; const s = document.createElement("style"); s.id = "__only"; s.textContent = ".favbar,.favdot,.jumpbar,.jumpdot,.navchip,.dockrail,.shortstrip,.edgestack,.edgetab,.scrolldot,.zoompop,.endkit,.barrail,.hint,#hint,#penTip,.toast,.m5readbar,.hovernib,.pageend-line span,#zoomSay,.lassobar,.holdmenu,.adpill,.immerseout{visibility:hidden !important;opacity:0 !important} #body,#body *,.prevpeek-body,.prevpeek-body *,.nextpeek-body,.nextpeek-body *{color:#d5e6d5 !important;caret-color:transparent !important}"; document.head.appendChild(s); });

/* where every page on the screen is, and what the page in hand holds */
const look = () => call(cdp, async function(){
  const $ = i => document.getElementById(i), R = e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
  const paper = $("paper"), sheet = paper.querySelector(".sheet"), sr = R(sheet), z = parseFloat(paper.style.getPropertyValue("--z")) || 1, cv = $("inkLayer"), cs = cv.offsetWidth ? cv.getBoundingClientRect().width / cv.offsetWidth : 1, s = z * cs, x0 = sr.l - MarginDiag.inkInset() * s;
  const pages = [{ id: $("body").dataset.noteId, at: 0, x0, y0: sr.t, b: sr.b, s, l: sr.l, r: sr.r }], wrap = document.querySelector(".pagewrap").getBoundingClientRect(), pr = paper.getBoundingClientRect();
  const band = (w, p, c, at) => { const e = $(w), q = $(p); if (!e || e.hidden || e.classList.contains("thin") || !q.offsetParent) return; if (at > 0 && $("pageEnd").hidden) return; const r = R(q); if (r.h < 40) return; pages.push({ id: $(c).getAttribute("data-for"), at, x0: r.l + (x0 - sr.l), y0: r.t, b: r.b, s, l: r.l, r: r.r }); };
  band("prevPeek", "prevPeekPage", "prevPeekInk", -1); band("nextPeek", "nextPeekPage", "nextPeekInk", 1);
  const cl = document.body.classList, cur = MarginDiag.ink();
  return { pages, z, cs, win: [innerWidth, innerHeight, devicePixelRatio], st: paper.scrollTop, sl: paper.scrollLeft, max: paper.scrollHeight - paper.clientHeight, maxL: paper.scrollWidth - paper.clientWidth, view: { l: Math.max(wrap.left, cs === 1 ? pr.left : wrap.left), t: Math.max(wrap.top, cs === 1 ? pr.top : wrap.top), r: Math.min(innerWidth, wrap.left + paper.clientWidth), b: Math.min(innerHeight, wrap.bottom) }, busy: cl.contains("swapping") || cl.contains("pinching") || cl.contains("drawing") || cur.loading, owner: cur.owner, strokes: MarginDiag.strokes().map(q => ({ id: q.id, pts: q.pts, w: q.w || 3 })) };
});
const stored = id => call(cdp, async function(id){ const a = await MarginCore.getPageInk(id), gone = (a && a.removed) || {}, back = (a && a.restored) || {}; return ((a && a.strokes) || []).filter(s => gone[s.id] == null || back[s.id] >= gone[s.id]).map(s => ({ id: s.id, pts: s.pts, w: s.width })); }, id);
async function settle(ms = 7000){ const till = Date.now() + ms; let was = "", same = 0; while (Date.now() < till){ const k = await call(cdp, function(){ const p = document.getElementById("paper"), c = document.body.classList; return [p.scrollTop, p.scrollLeft, p.style.getPropertyValue("--z"), document.getElementById("body").dataset.noteId, c.contains("swapping") || c.contains("pinching") || c.contains("drawing") || MarginDiag.ink().loading].join(); }); if (k === was && !/true$/.test(k)){ if (++same > 3) return true; } else same = 0; was = k; await sleep(45); } return false; }

/* the screen against the book: a picture is only worth something if the page stood in the same place before and after it */
const spot = L => [L.st, L.sl, L.z, L.cs, L.pages.map(p => [p.id, Math.round(p.y0 * 2), Math.round(p.x0 * 2)])].join();
const judge = async (L, book) => {
  let shot = "", want = []; for (let k = 0; k < 8; k++){ const w = L.win[0], h = L.win[1]; shot = (await cdp.send("Page.captureScreenshot", { format: "png", ...(L.win[2] === 1 ? {} : { clip: { x: 0, y: 0, width: w, height: h, scale: 1 / L.win[2] } }) })).data; const M = await look(), ok = spot(M) === spot(L); L = M; if (ok) break; await sleep(60); }
  for (const p of L.pages) for (const q of (book[p.id] ? [...book[p.id].values()] : [])){ const P = []; let out = false; for (let i = 0; i < q.pts.length; i += 3){ const y = p.y0 + q.pts[i + 1] * p.s; P.push(Math.round((p.x0 + q.pts[i] * p.s) * 10) / 10, Math.round(y * 10) / 10); if (y < p.y0 - 2 || y > p.b + 2) out = true; } want.push({ id: q.id, at: p.at, P, w: q.w * p.s, out }); }
  const v = await call(lab, async function(png, want, view){
    const im = new Image(); im.src = "data:image/png;base64," + png; await im.decode(); const w = im.width, h = im.height, c = window.__c || (window.__c = document.createElement("canvas")), m = window.__m || (window.__m = document.createElement("canvas")); c.width = m.width = w; c.height = m.height = h;
    const g = c.getContext("2d", { willReadFrequently: true }), k = m.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0); const D = g.getImageData(0, 0, w, h).data, dark = (x, y) => { const i = (y * w + x) * 4; return D[i] * .3 + D[i + 1] * .59 + D[i + 2] * .11 < 120; };
    const gone = []; k.lineCap = k.lineJoin = "round";
    for (const q of want){ let n = 0, hit = 0; const r = Math.ceil(2.5 + q.w / 2); k.lineWidth = q.w * 1.6 + 9; k.beginPath(); for (let i = 0; i < q.P.length; i += 2) i ? k.lineTo(q.P[i], q.P[i + 1]) : k.moveTo(q.P[0], q.P[1]); if (q.P.length === 2) k.lineTo(q.P[0] + .1, q.P[1]); k.stroke();
      for (let i = 0; i < q.P.length; i += 2){ const x = Math.round(q.P[i]), y = Math.round(q.P[i + 1]); if (x < view.l + 6 || x > view.r - 7 || y < view.t + 6 || y > view.b - 7) continue; n++; let on = false; for (let a = -r; a <= r && !on; a++) for (let b = -r; b <= r && !on; b++) if (x + b >= 0 && y + a >= 0 && x + b < w && y + a < h && dark(x + b, y + a)) on = true; if (on) hit++; }
      if (n && hit / n < .7) gone.push({ id: q.id, at: q.at, out: q.out, seen: hit + " of " + n, x: Math.round(q.P[0]), y: Math.round(q.P[1]) }); }
    const M = k.getImageData(0, 0, w, h).data; const at = []; let ghost = 0, bx = 1e9, by = 1e9, Bx = 0, By = 0;
    for (let y = Math.ceil(view.t) + 3; y < view.b - 3; y++) for (let x = Math.ceil(view.l) + 2; x < view.r - 3; x++) if (dark(x, y) && !M[(y * w + x) * 4 + 3]){ ghost++; if (ghost % 97 === 26 && at.length < 6) at.push([x, y]); bx = Math.min(bx, x); by = Math.min(by, y); Bx = Math.max(Bx, x); By = Math.max(By, y); }
    return { gone, ghost, at, box: ghost ? [bx, by, Bx, By] : null };
  }, shot, want, L.view);
  return { ...v, shot };
};

/* on which layer a dot of the screen stands, and for which page that layer is */
const whose = at => call(cdp, function(at){ const out = {}; for (const c of document.querySelectorAll(".pagewrap canvas")){ const r = c.getBoundingClientRect(); if (!r.width || !c.width) continue; let n = 0; for (const [x, y] of at){ const X = Math.round((x - r.left) * c.width / r.width), Y = Math.round((y - r.top) * c.height / r.height); if (X < 1 || Y < 1 || X > c.width - 2 || Y > c.height - 2) continue; try { const d = c.getContext("2d").getImageData(X - 1, Y - 1, 3, 3).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 40){ n++; break; } } catch (e) {} } if (n) out[c.id || c.className] = n + " of " + at.length + " for " + (c.getAttribute("data-for") || "").slice(0, 8) + " top " + Math.round(r.top) + " h " + Math.round(r.height); } out.hand = document.getElementById("body").dataset.noteId.slice(0, 8); out.top = Math.round(document.querySelector("#paper .sheet").getBoundingClientRect().top); const P = document.getElementById("paper"), k = document.getElementById("inkLayer"), f = window.__tf && window.__tf.inkLayer; out.box = [P.style.top, P.style.height, P.style.left, P.style.width, P.style.transform, P.style.transformOrigin].join(" "); out.cv = [k.style.top, k.style.height, k.style.left, k.style.transform, k.style.transformOrigin].join(" "); out.at = [P.scrollTop, document.querySelector("#paper .sheet").offsetTop, f && Math.round(f.f), document.getElementById("prevPeek").getBoundingClientRect().height]; return out; }, at);
const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
const pen = (type, x, y, more = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, pointerType: "pen", ...(type === "mouseMoved" && !more.down ? {} : { button: "left", buttons: type === "mouseReleased" ? 0 : 1, force: .6 }), ...(type === "mouseMoved" ? {} : { clickCount: 1 }) });
const press = id => ev(cdp, `(function(){ var b = document.getElementById(${JSON.stringify(id)}), o = { bubbles: true, pointerId: 7, pointerType: "mouse" }; if (!b) return false; if (/^g(Un|Re)do$/.test(b.id)){ b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); } b.click(); return true; })()`);
const under = (L, x, y) => { const p = L.pages.find(p => y >= p.y0 && y <= p.b); return p ? { id: p.id, at: p.at, X: (x - p.x0) / p.s, Y: (y - p.y0) / p.s } : null; };
const onScreen = (L, u) => { const p = L.pages.find(p => p.id === u.id); return p ? { x: p.x0 + u.X * p.s, y: p.y0 + u.Y * p.s } : null; };

const sum = { steps: 0, kinds: {}, looks: 0 }, faults = [];
async function run(seed){
  const r = rng(seed * 101 + 7), R = (a, b) => a + r() * (b - a), I = (a, b) => Math.floor(R(a, b + 1)), log = [];
  const fx = await fixture(seed, 4); let book = {}, past = [], future = [], added = 0, side = false;
  for (const p of fx.pages) book[p.id] = new Map((await stored(p.id)).map(s => [s.id, s]));
  await openNote(cdp, fx, I(0, 3)); await bare(); await settle(); await sleep(500);
  const bad = async (kind, step, what, shot) => { faults.push({ seed, step, kind, what, log: log.slice(-3) }); if (SAY || faults.length < 12) console.log(`   ! seed ${seed} step ${step} ${kind}: ${JSON.stringify(what).slice(0, 420)}  after ${log.slice(-2).join(" | ")}`); if (OUT && shot) writeFileSync(`${OUT}/mk_${seed}_${step}_${kind}.png`, Buffer.from(shot, "base64")); };
  const see = async (step, L, tag = "") => { const v = await judge(L, book); sum.looks++; if (v.gone.length) await bad(v.gone.every(g => g.out) ? "gone-past-the-foot" : "gone", step, { tag, gone: v.gone.slice(0, 4), n: v.gone.length }, v.shot); if (v.ghost > 25) await bad("ghost", step, { tag, px: v.ghost, box: v.box, on: await whose(v.at) }, v.shot); return v; };
  /* what the page in hand holds has to be what the book says */
  const same = async (step, L) => { const b = book[L.owner]; if (!b){ await bad("lost", step, { unknownPage: L.owner }); return; } const have = new Map(L.strokes.map(s => [s.id, s])), lost = [...b.keys()].filter(k => !have.has(k)), more = [...have.keys()].filter(k => !b.has(k)); if (lost.length || more.length){ await bad("lost", step, { page: fx.pages.findIndex(p => p.id === L.owner) + 1, lost: lost.length, more: more.length }); book[L.owner] = have; past = []; future = []; } };
  /* fingers held still in the middle of it: a picture, and the page still under them */
  const heldStill = async (step, L0, x0, y0, x, y, tag) => { let L = await look(); for (let k = 0; k < 12; k++){ await sleep(70); const M = await look(), ok = spot(M) === spot(L); L = M; if (ok) break; } const u = under(L0, x0, y0); await see(step, L, tag); if (!u) return; const s = onScreen(L, u); if (!s) return;
    /* (a finger going mostly across moves the page only across, and the other way round: the rails) */
    const ay = Math.abs(y - y0), ax = Math.abs(x - x0), freeY = L.st > 2 && L.st < L.max - 2 && ay > ax * 1.6, freeX = L.sl > 2 && L.sl < L.maxL - 2 && ax > ay * 1.6; if (L.cs === 1 && freeY && Math.abs(s.y - y) > 4) await bad("slip", step, { tag, dy: Math.round((s.y - y) * 10) / 10, z: L.z, from: [x0, y0], to: [x, y], turned: L0.owner !== L.owner, st: [L0.st, L.st, L.max], on: u.at, X: Math.round(s.x - x) }); if (L.cs === 1 && freeX && Math.abs(s.x - x) > 4) await bad("slip", step, { tag, dx: Math.round(s.x - x), z: L.z, from: [x0, y0], to: [x, y] }); };

  for (let step = 1; step <= STEPS; step++){
    sum.steps++; let L = await look(); const V = L.view, k = r(); let kind = "", note = "";
    const px = () => R(V.l + 60, V.r - 170), py = () => R(V.t + 20, V.b - 20);
    const write = async (fast) => { const x = px(), y = py(), n = I(8, 18), dx = R(5, 9), up = R(-10, 22), f = R(.4, 1.1), a = R(4, 16), pts = []; for (let i = 0; i < n; i++) pts.push([Math.round(x + i * dx), Math.round(Math.min(V.b - 3, Math.max(V.t + 3, y + up * i / n * 3 + Math.sin(i * f) * a)))]);
      const L0 = fast ? null : await look(); await pen("mouseMoved", ...pts[0]); const Ld = fast ? null : L0; await pen("mousePressed", ...pts[0]); for (const q of pts.slice(1)){ await pen("mouseMoved", ...q, { down: true }); await sleep(5); } const Lu = fast ? await look() : null; await pen("mouseReleased", ...pts[pts.length - 1]); return { pts, L0: Ld, Lu }; };
    const took = async (step, w) => { /* a stroke has been written: which page has one more, and is it where the nib was? */
      await settle(); const under0 = w.L0 && Math.max(...w.L0.pages.map(p => p.b)), below = w.L0 && w.pts[0][1] > under0, beside = w.L0 && (w.pts[0][0] < w.L0.pages[0].l - 16 || w.pts[0][0] > w.L0.pages[0].r + 16);
      if (below || !w.L0){ await sleep(500); await settle(); for (const id of await call(cdp, async function(nb){ return (await MarginCore.notesIn(nb)).map(n => n.id); }, fx.nbId)) if (!book[id]){ book[id] = new Map(); fx.pages.push({ id, n: fx.pages.length + 1 }); } }       /* under the last page a new one comes */
      const L = await look(); let owner = L.owner, b = book[owner], have = L.strokes; if (!b){ await bad("lost", step, { unknownPage: L.owner }); return; } if (beside){ note += " (beside the page)"; await same(step, L); return; }
      /* written under the last page right after a throw: it is on the new page, and that one need not have come into hand (b244) */
      if (!w.L0 && !have.some(s => !b.has(s.id))){ await sleep(1300); for (const p of L.pages) if (p.id !== L.owner && book[p.id]){ const st = await stored(p.id); if (st.some(s => !book[p.id].has(s.id))){ await same(step, L); owner = p.id; b = book[owner]; have = st; note += " (on the page below)"; break; } } }
      const fresh = have.filter(s => !b.has(s.id)), exp = w.L0 ? under(w.L0, ...w.pts[0]) : null, lost = [...b.keys()].filter(k => !have.some(s => s.id === k));
      if (lost.length) await bad("lost", step, { page: owner, lost: lost.length });
      if (w.L0 && !exp) note += below ? " (under the last page)" : " (on the line)";
      const l1 = L.pages.find(p => p.id === owner), aside = !w.L0 && (w.pts[0][0] < l1.l - 16 || w.pts[0][0] > l1.r + 16);
      if (fresh.length !== 1 && !(aside && !fresh.length)){ await bad("lost", step, { wrote: 1, came: fresh.length, exp: exp && exp.at, below, z: L.z }); }
      for (const s of fresh){ const last = s.pts.length - 3; if (exp && exp.id !== owner) await bad("page", step, { nibOn: exp.at, wentTo: L.pages.find(p => p.id === owner).at });
        const G = w.L0 || w.Lu, p = (G && G.pages.find(p => p.id === owner)) || (owner !== L.owner && L.pages.find(p => p.id === owner)); if (p){ const at = i => [p.x0 + s.pts[i] * p.s, p.y0 + s.pts[i + 1] * p.s], A = at(0), Z = at(last), q0 = w.pts[0], q1 = w.pts[w.pts.length - 1]; const off = Math.max(Math.hypot(A[0] - q0[0], A[1] - q0[1]), Math.hypot(Z[0] - q1[0], Z[1] - q1[1])); if (off > 9) await bad("page", step, { off: Math.round(off), nib: q0, stroke: A.map(Math.round), z: L.z }); }
        const pg = L.pages.find(p => p.id === owner), ys = s.pts.filter((_, i) => i % 3 === 1), foot = (pg.b - pg.y0) / pg.s; if (ys[0] > foot + 9 || ys[0] < -9)      /* half of the line between two pages belongs to each */ await bad("page", step, { startsOutside: Math.round(ys[0]), foot: Math.round(foot) }); }
      const before = new Map(b); book[owner] = new Map(have.map(s => [s.id, s])); past.push({ page: owner, before, after: new Map(book[owner]) }); future = []; };

    if (k < .06){ kind = "lasso"; await settle(); L = await look(); const pick = [...L.pages.flatMap(p => [...(book[p.id] || new Map()).values()].map(s => { let a = 1e9, b = 1e9, A = -1e9, B = -1e9; for (let i = 0; i < s.pts.length; i += 3){ const x = p.x0 + s.pts[i] * p.s, y = p.y0 + s.pts[i + 1] * p.s; a = Math.min(a, x); A = Math.max(A, x); b = Math.min(b, y); B = Math.max(B, y); } return { s, p, a, b, A, B }; }))].filter(o => o.a > V.l + 60 && o.A < V.r - 60 && o.b > V.t + 60 && o.B < V.b - 60);
      if (pick.length){ const o = pick[I(0, pick.length - 1)], cx = (o.a + o.A) / 2, cy = (o.b + o.B) / 2, dx = Math.round(R(-90, 90)), dy = Math.round((r() < .5 ? -1 : 1) * R(60, 420)), ty = Math.max(V.t + 50, Math.min(V.b - 50, cy + dy)), tx = Math.max(V.l + 90, Math.min(V.r - 90, cx + dx)), way = [tx - cx, ty - cy];
        const all = async LL => { const m = []; for (const p of LL.pages) for (const q of await stored(p.id)) m.push({ page: p.id, id: q.id, n: q.pts.length, x: p.x0 + q.pts[0] * p.s, y: p.y0 + q.pts[1] * p.s, q }); return m; };
        await sleep(1300); const was = await all(L), total = async () => { let n = 0; for (const id of Object.keys(book)) n += (await stored(id)).length; return n; }, n0 = await total();
        await press("tool_lasso"); await sleep(80); const seg = async (P0, P1, n) => { await pen("mouseMoved", ...P0); await pen("mousePressed", ...P0); for (let i = 1; i <= n; i++){ await pen("mouseMoved", P0[0] + (P1[0] - P0[0]) * i / n, P0[1] + (P1[1] - P0[1]) * i / n, { down: true }); await sleep(8); } await pen("mouseReleased", ...P1); };
        await seg([o.a - 14, o.b - 14], [o.A + 14, o.B + 14], 12); await sleep(480); const caught = await ev(cdp, `!document.getElementById("lassoBar").hidden`); const mid = [o.s.pts[Math.floor(o.s.pts.length / 6) * 3] * o.p.s + o.p.x0, o.s.pts[Math.floor(o.s.pts.length / 6) * 3 + 1] * o.p.s + o.p.y0];
        note = `at ${Math.round(cx)},${Math.round(cy)} by ${way.map(Math.round)} page ${o.p.at}`;
        if (!caught) await bad("lost", step, { notCaught: 1, note }); else { await seg([cx, cy], [tx, ty], 16); await sleep(500); await press("lassoDone"); await press("tool_pen"); await settle(); await sleep(1500);
          const N = await look(), now = await all(N), n1 = await total(), X = o.p.x0 + o.s.pts[0] * o.p.s + way[0], Y = o.p.y0 + o.s.pts[1] * o.p.s + way[1], hit = now.find(m => m.n === o.s.pts.length && Math.hypot(m.x - X, m.y - Y) < 6), on = L.pages.find(p => ty > p.y0 && ty < p.b);
          if (n1 !== n0) await bad("lost", step, { lasso: "strokes " + n0 + " to " + n1, note }); if (!hit) await bad("page", step, { lasso: "not where it was dropped", note, want: [X, Y].map(Math.round) }); else if (on && hit.page !== on.id) await bad("page", step, { lasso: "stored on another page than it lies on", note });
          for (const id of Object.keys(book)) book[id] = new Map((await stored(id)).map(s => [s.id, s])); past = []; future = [];
          if (hit && r() < .5){ await press("gUndo"); await settle(); await sleep(1500); const U = await look(), back = await all(U), n2 = await total(), pg = U.pages.find(p => p.id === o.p.id); if (n2 !== n0 || (pg && !back.some(m => m.page === o.p.id && m.n === o.s.pts.length && Math.hypot(m.q.pts[0] - o.s.pts[0], m.q.pts[1] - o.s.pts[1]) < 2))) await bad("lost", step, { lasso: "Undo did not bring it back", n: [n0, n1, n2], note }); note += " undone"; for (const id of Object.keys(book)) book[id] = new Map((await stored(id)).map(s => [s.id, s])); } } } }
    else if (k < .27){ kind = "scroll"; const x = Math.round(px()), y0 = Math.round(py()), y1 = Math.round(Math.min(V.b - 8, Math.max(V.t + 8, y0 + (r() < .62 ? -1 : 1) * R(80, 900)))), n = I(4, 26), hold = r() < .4, x1 = Math.round(x + (r() < .25 ? R(-150, 150) : 0)); note = `${y0}>${y1} in ${n}${hold ? " held" : ""}`;
      await touch("touchStart", [{ x, y: y0, id: 1 }]); const L0 = L; for (let i = 1; i <= n; i++){ const X = Math.round(x + (x1 - x) * i / n), Y = Math.round(y0 + (y1 - y0) * i / n); await touch("touchMove", [{ x: X, y: Y, id: 1 }]); await sleep(I(6, 15)); if (hold && i === Math.ceil(n * .6)) await heldStill(step, L0, x, y0, X, Y, "finger down"); } if (hold) await sleep(60); await touch("touchEnd", []); }
    else if (k < .45){ kind = "pinch"; const cx = R(V.l + 200, V.r - 200), cy = R(V.t + 60, V.b - 60), q = R(.5, 1.95), d0 = q > 1 ? R(90, 190) : R(240, 380), d1 = Math.min(420, Math.max(60, d0 * q)), dx = R(-70, 70), dy = R(-120, 120), n = I(8, 26), hold = r() < .5; note = `x${(d1 / d0).toFixed(2)} at ${Math.round(cy)}${hold ? " held" : ""}`;
      const P = (d, ox, oy) => [{ x: cx + ox - d / 2, y: cy + oy, id: 1 }, { x: cx + ox + d / 2, y: cy + oy, id: 2 }]; await touch("touchStart", [P(d0, 0, 0)[0]]); await sleep(12); await touch("touchStart", P(d0, 0, 0));
      for (let i = 1; i <= n; i++){ const t = i / n; await touch("touchMove", P(d0 + (d1 - d0) * t, dx * t, dy * t)); await sleep(I(7, 16)); if (hold && i === Math.ceil(n * .6)){ await sleep(90); await see(step, await look(), "two fingers down"); } }
      await touch("touchEnd", [P(d1, dx, dy)[1]]); await sleep(10); await touch("touchEnd", []); }
    else if (k < .70){ kind = "write"; const w = await write(false); note = `at ${w.pts[0]}`; log.push(`${step} ${kind} ${note}`); await took(step, w); }
    else if (k < .76){ kind = "throw+write"; const x = Math.round(px()), up = r() < .6, y0 = Math.round(up ? V.b - R(60, 200) : V.t + R(60, 200)), y1 = Math.round(up ? y0 - R(250, 600) : y0 + R(250, 600)), n = I(4, 9); await touch("touchStart", [{ x, y: y0, id: 1 }]); for (let i = 1; i <= n; i++){ await touch("touchMove", [{ x, y: Math.round(y0 + (y1 - y0) * i / n), id: 1 }]); await sleep(8); } await touch("touchEnd", []); await sleep(I(20, 260)); const w = await write(true); note = `at ${w.pts[0]}`; log.push(`${step} ${kind} ${note}`); await took(step, w); }
    else if (k < .82){ kind = "rub"; await settle(); L = await look(); const all = L.pages.flatMap(p => [...(book[p.id] || new Map()).values()].map(s => ({ s, p }))).map(o => ({ ...o, m: [o.p.x0 + o.s.pts[Math.floor(o.s.pts.length / 6) * 3] * o.p.s, o.p.y0 + o.s.pts[Math.floor(o.s.pts.length / 6) * 3 + 1] * o.p.s] })).filter(o => o.m[0] > V.l + 40 && o.m[0] < V.r - 40 && o.m[1] > V.t + 40 && o.m[1] < V.b - 40);
      if (all.length){ const o = all[I(0, all.length - 1)], [mx, my] = o.m; note = `at ${Math.round(mx)},${Math.round(my)} page ${o.p.at}`; await press("tool_eraser"); await sleep(60); await pen("mouseMoved", mx, my - 26); await pen("mousePressed", mx, my - 26); for (let d = -22; d <= 26; d += 6){ await pen("mouseMoved", mx, my + d, { down: true }); await sleep(8); } await pen("mouseReleased", mx, my + 26); await press("tool_pen"); await settle(); const N = await look(), b = book[N.owner], left = new Set(N.strokes.map(s => s.id)); if (N.owner !== o.p.id) await bad("page", step, { rubbedOn: o.p.at, inHand: N.pages[0].id === o.p.id }); else { if (left.has(o.s.id)) await bad("lost", step, { notRubbed: 1 }); const before = new Map(b), more = N.strokes.filter(s => !b.has(s.id)); if (more.length) await bad("lost", step, { rubbingMade: more.length }); book[N.owner] = new Map(N.strokes.map(s => [s.id, s])); past.push({ page: N.owner, before, after: new Map(book[N.owner]) }); future = []; } } }
    else if (k < .88){ const back = r() < .65 || !future.length; kind = back ? "undo" : "redo"; const from = back ? past : future, o = from.pop(); if (o && o.made){ await press(back ? "gUndo" : "gRedo"); await sleep(700); await settle(); (back ? future : past).push(o); note = back ? "the page put in" : "the page again"; const there = await call(cdp, async function(nb){ return (await MarginCore.notesIn(nb)).map(n => n.id); }, fx.nbId); for (const id of o.made){ if (there.includes(id) === back) await bad("lost", step, { page: back ? "still there after Undo" : "not back after Redo" }); if (back) delete book[id]; else book[id] = new Map((await stored(id)).map(s => [s.id, s])); } }
      else if (o){ await press(back ? "gUndo" : "gRedo"); await sleep(120); await settle(); const N = await look(); if (N.owner !== o.page) await bad("page", step, { undoWentTo: N.owner === o.page }); book[o.page] = new Map(back ? o.before : o.after); (back ? future : past).push(o); if (N.owner === o.page) await same(step, N); } }
    else if (k < .94){ kind = "button"; const b = ["zoomIn", "zoomOut", "zoomOut", "zoomLabel", "zoomIn"][I(0, 4)], n = b === "zoomLabel" ? 1 : I(1, 3); note = `${b} x${n}`; for (let i = 0; i < n; i++){ await press(b); await sleep(60); } }
    else if (k < .97){ kind = "turn the tablet"; side = !side; await cdp.send("Emulation.setDeviceMetricsOverride", { width: side ? H : W, height: side ? W : H, deviceScaleFactor: DPR, mobile: false, screenWidth: side ? H : W, screenHeight: side ? W : H }); await sleep(300); }
    else if (added < 2){ kind = "new page"; if (await call(cdp, function(){ return !!document.getElementById("endInsert"); })){ added++; const N = await call(cdp, async function(nb){ document.getElementById("endInsert").click(); await new Promise(r => setTimeout(r, 900)); return (await MarginCore.notesIn(nb)).map(n => n.id); }, fx.nbId); const made = N.filter(id => !book[id]); for (const id of made){ book[id] = new Map(); fx.pages.push({ id, n: fx.pages.length + 1 }); } if (made.length){ past.push({ made }); future = []; } } }      /* a page put in is a step for Undo as well (b241) */
    if (!/write/.test(kind)) log.push(`${step} ${kind} ${note}`);
    sum.kinds[kind] = (sum.kinds[kind] || 0) + 1;
    if (!await settle()) await bad("stuck", step, {});
    L = await look(); await same(step, L); await see(step, L);
  }
  if (side) await cdp.send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: DPR, mobile: false, screenWidth: W, screenHeight: H });
  /* and what is stored is what was written */
  await sleep(2500); let ok = true, n = 0; for (const id of Object.keys(book)){ const s = await stored(id), b = book[id]; n += b.size; if (s.length !== b.size || s.some(q => !b.has(q.id))){ ok = false; await bad("stored", STEPS, { page: fx.pages.findIndex(p => p.id === id) + 1, book: b.size, stored: s.length }); } }
  return { ok, n };
}
try {
  for (const seed of seeds){ const was = faults.length, t0 = Date.now(), e = await run(seed), f = faults.slice(was), by = {}; f.forEach(x => by[x.kind] = (by[x.kind] || 0) + 1); T.eq(`run ${seed}: ${STEPS} steps, ${e.n} strokes, nothing lost, gone, doubled or elsewhere (${Math.round((Date.now() - t0) / 1000)} s)`, !f.length, by); }
  console.log("\n" + JSON.stringify(sum));
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { try { await fetch(`${CDP}/json/close/${lt.id}`); } catch (e) {} await tab.close(); T.done(); }
