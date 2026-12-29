/* The corner stays under the nib (b237, his twelfth change: "they start with the corner, but when I keep increasing the size, it deviates from my pen nib").
   Handwriting goes wherever the nib goes; within 7 px of the line from corner to corner it keeps its shape. A picture and typed words keep their shape always:
   the corner is the place on that line nearest to the pen. At every zoom, with the lasso and with the picture's own grips. And what was found beside it: a straight
   line leapt to eight times its size, a picture in the text fell out of it, typed lines were printed over each other, a box round a picture took words from the other side of the page along.
   Run: node tests/browser-run.mjs corner */
import { openTab, openNote, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, SIDE = W > H;
const tab = await openTab({ width: W, height: H, dpr: 1 }), cdp = tab.cdp;
await call(cdp, function(){ window.__errs = []; addEventListener("error", e => __errs.push(String(e.message))); });
const mouse = (type, x, y, o = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !o.buttons ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1, ...o });
const P = { pointerType: "pen" }, D = { ...P, buttons: 1, force: .5 };
const J = JSON.stringify, near = (a, b, t = 1.5) => a && b && a.every((v, i) => Math.abs(v - b[i]) <= t);
const fx = await call(cdp, async function(){
  const C = MarginCore, nb = await C.createNotebook("__corner " + Date.now(), "slate"), n = (await C.notesIn(nb.id))[0], c = document.createElement("canvas"); c.width = 300; c.height = 200; const g = c.getContext("2d"); g.fillStyle = "#cfe3ff"; g.fillRect(0, 0, 300, 200); g.fillStyle = "#246"; g.fillRect(20, 20, 60, 60);
  const mk = async () => (await C.createImage(n.id, await new Promise(r => c.toBlob(r, "image/png")), 300, 200)).id, a = await mk(), b = await mk(), d = await mk();
  const fig = (id, pct, more, css) => `<figure class="imgblock" contenteditable="false" data-img="${id}" data-pct="${pct}" ${more} style="width:${pct}%;${css || ""}"></figure>`;
  await C.saveNote(n.id, { title: "S1P1", html: "<p>One two three four five words on a line</p><p>second line</p>" + fig(a, 30, 'data-align="left"') + "<p>after it</p>" + fig(d, 24, 'data-align="center"') + "<p>after that</p>" + "<p><br></p>".repeat(16) + fig(b, 22, 'data-free="1" data-x="66" data-y="64"', "position:absolute;left:66%;top:64px") });
  const k = await C.getPageInk(n.id, { create: true }), st = [], S = (x0, y0, w, h, m) => { const s = C.newStroke("pen", "blue", 3), p = []; for (let j = 0; j <= 30; j++) p.push(x0 + w * j / 30, y0 + h / 2 + Math.sin(j / 30 * Math.PI * 2 * m) * h / 2, .5); s.pts = p; st.push(s); };
  S(300, 520, 60, 60, 1); S(380, 520, 50, 60, 2); S(450, 520, 45, 60, 1); S(300, 650, 200, 1, 1); S(320, 720, 60, 190, 2);
  await C.setMeta("inkPin", 41);        /* counted from the edge of the paper, or on a wide screen the handwriting lies left of it */
  await C.saveAsset(k.id, { strokes: st }); return { nbId: nb.id, pages: [{ id: n.id, n: 1 }] }; });
await openNote(cdp, fx, 0, { immerse: false }); await sleep(500); await ev(cdp, `document.getElementById("focusBtn").click(); 1`); await sleep(500);
const origin = () => call(cdp, function(){ const p = document.getElementById("paper"), z = parseFloat(p.style.getPropertyValue("--z")) || 1, r = document.getElementById("body").closest(".sheet").getBoundingClientRect(); return { x: r.left - window.MarginDiag.inkInset() * z, y: r.top, z }; });
const scr = async (x, y) => { const o = await origin(); return [o.x + x * o.z, o.y + y * o.z]; };
const tool = async t => { if (await ev(cdp, `document.getElementById("tool_${t}").getAttribute("aria-pressed")`) !== "true") await ev(cdp, `document.getElementById("tool_${t}").click()`); await sleep(100); };
const box = async () => { const b = await ev(cdp, `MarginDiag.lassoBox()`); return b && b.slice(0, 4); };
const zoomTo = async n => { await ev(cdp, `document.getElementById("zoomLabel").click(); 1`); await sleep(200); for (let i = 0; i < Math.abs(n); i++){ await ev(cdp, `document.getElementById("${n > 0 ? "zoomIn" : "zoomOut"}").click(); 1`); await sleep(100); } await sleep(250); return (await origin()).z; };
/* the page is brought so that the place lies in the middle of what is seen */
const show = async (x, y) => { await call(cdp, function(){ const p = document.getElementById("paper"); p.scrollTop = 0; p.scrollLeft = 0; }); await sleep(60); const a = await scr(x, y); await call(cdp, function(x, y){ const p = document.getElementById("paper"); p.scrollLeft += x; p.scrollTop += y; }, a[0] - W / 2, a[1] - H * .52); await sleep(140); };
const drop = async () => { await ev(cdp, `document.getElementById("lassoDone").click(); 1`); await tool("lasso"); await sleep(380); };
const drag = async (a, b, n = 12) => { await mouse("mouseMoved", a[0], a[1], P); await mouse("mousePressed", a[0], a[1], D); for (let i = 1; i <= n; i++){ await mouse("mouseMoved", a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, D); await sleep(6); } await mouse("mouseReleased", b[0], b[1], P); await sleep(420); };
const catchAt = async (x0, y0, x1, y1) => { await drop(); await show((x0 + x1) / 2, (y0 + y1) / 2); await drag(await scr(x0, y0), await scr(x1, y1)); return box(); };
const corner = (b, k) => [k[1] === "e" ? b[2] : b[0], k[0] === "s" ? b[3] : b[1]], across = k => (k[0] === "s" ? "n" : "s") + (k[1] === "e" ? "w" : "e");
/* pulls a corner along a way; what was seen at every step */
const pull = async (k, way, off = [0, 0], up = true) => { const b0 = await box(), c0 = corner(b0, k), x0 = c0[0] + off[0], y0 = c0[1] + off[1], seen = []; await mouse("mouseMoved", x0, y0, P); await mouse("mousePressed", x0, y0, D);
  for (const d of way){ await mouse("mouseMoved", x0 + d[0], y0 + d[1], D); await sleep(9); const b = await box(), c = corner(b, k); seen.push({ d, b, off: Math.hypot(c[0] - x0 - d[0], c[1] - y0 - d[1]) }); }
  const e = way[way.length - 1]; if (up){ await mouse("mouseReleased", x0 + e[0], y0 + e[1], P); await sleep(260); } return { b0, seen, worst: Math.max(...seen.map(s => s.off)), end: seen[seen.length - 1] }; };
const way = (dx, dy, n = 12) => Array.from({ length: n }, (_, i) => [dx * (i + 1) / n, dy * (i + 1) / n]);
const press = async id => { const b = await call(cdp, function(k){ const r = document.getElementById(k).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); await mouse("mousePressed", b[0], b[1], { buttons: 1 }); await sleep(30); await mouse("mouseReleased", b[0], b[1]); await sleep(260); };
const ink = () => call(cdp, function(){ return JSON.stringify(MarginDiag.strokes().map(s => s.pts.map(v => Math.round(v * 10)))); });
const rects = sel => call(cdp, function(sel){ return [...document.querySelectorAll(sel)].map(e => { const r = (e.querySelector("img") || e).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }); }, sel);
const FLAT = [285, 505, 510, 595], TALL = [305, 705, 395, 925];
try {
  T.head("handwriting: the corner is where the nib is");
  for (const zn of [0, 2, -2]){
    const z = await zoomTo(zn), start = await ink(); let worst = 0, still = 0, what = null, free = 0;
    for (const [r, k, d] of [[FLAT, "se", [95, 95]], [FLAT, "nw", [-70, -80]], [FLAT, "ne", [90, -20]], [FLAT, "sw", [40, 60]], [TALL, "se", [90, 30]], [TALL, "nw", [30, 60]]]){ if (r === TALL && 220 * z > H * .62) continue;        /* it does not fit on a low screen */
      const f = await catchAt(...r); if (!f){ T.eq(`(setup) caught at ${z.toFixed(2)}`, false); continue; } const o = await pull(k, way(...(z < 1 && k === "nw" && r === TALL ? [14, -30] : d))), a = corner(o.b0, across(k));
      if (o.worst > worst){ worst = o.worst; what = [k, d]; } free = Math.max(free, o.end.off); still = Math.max(still, ...o.seen.map(s => Math.hypot(corner(s.b, across(k))[0] - a[0], corner(s.b, across(k))[1] - a[1]))); await press("gUndo"); }
    T.eq(`zoom ${z.toFixed(2)}: never more than 8 px from the nib on the way`, worst <= 8, { worst: +worst.toFixed(1), what });
    T.eq(`zoom ${z.toFixed(2)}: off the line it is exactly under it, and the corner across stays`, free <= 1 && still <= 1, [+free.toFixed(1), +still.toFixed(1)]);
    T.eq(`zoom ${z.toFixed(2)}: Undo gives all of it back`, await ink() === start);
  }
  await zoomTo(0);
  { const f = await catchAt(...FLAT), w = f[2] - f[0], h = f[3] - f[1], u = [w / Math.hypot(w, h), h / Math.hypot(w, h)], shake = Array.from({ length: 16 }, (_, i) => { const l = 8 * (i + 1), q = (i % 2 ? 1 : -1) * 4; return [u[0] * l - u[1] * q, u[1] * l + u[0] * q]; });
    const o = await pull("se", shake), r = o.seen.map(s => (s.b[2] - s.b[0]) / (s.b[3] - s.b[1]) / (w / h)); T.eq("along the line, with a trembling hand, the letters keep their shape", r.every(v => Math.abs(v - 1) < .012) && o.end.b[2] - o.end.b[0] > w * 1.2, r.map(v => +v.toFixed(3)).slice(-4)); await press("gUndo"); }
  { const f = await catchAt(...FLAT), o = await pull("se", [[1, 0], [2, 1], [3, 1], ...way(80, 70)], [9, 8]); T.eq("caught beside the corner: nothing jumps, and after a little way the corner is under the nib", Math.abs(o.seen[0].b[2] - f[2]) < 3 && Math.abs(o.seen[1].b[2] - f[2]) < 5 && o.end.off <= 1, { first: o.seen.slice(0, 3).map(s => +(s.b[2] - f[2]).toFixed(1)), end: +o.end.off.toFixed(1) }); await press("gUndo"); }
  T.head("a straight line:");
  { const f = await catchAt(285, 630, 520, 672); T.eq("its four corners lie apart", f && f[3] - f[1] >= 18, f && f.map(Math.round)); const o = await pull("se", [[2, 1], [4, 1], ...way(60, 30)]); T.eq("no leap at the first touch, then the nib leads it", Math.abs(o.seen[1].b[2] - f[2]) < 12 && o.worst <= 8, { first: +(o.seen[1].b[2] - f[2]).toFixed(1), worst: +o.worst.toFixed(1) }); await press("gUndo"); }
  T.head("pictures:");
  const figs = () => rects("#body figure"), pg = async r => { const o = await origin(); return [(r[0] - o.x) / o.z, (r[1] - o.y) / o.z, (r[2] - o.x) / o.z, (r[3] - o.y) / o.z]; };
  const nearest = (b0, k, d) => { const w = b0[2] - b0[0], h = b0[3] - b0[1], x = k[1] === "e" ? 1 : -1, y = k[0] === "s" ? 1 : -1, t = ((w + x * d[0]) * w + (h + y * d[1]) * h) / (w * w + h * h); return Math.hypot(w * t - w - x * d[0], h * t - h - y * d[1]); };
  { await show(500, 300); const p = await pg((await figs())[2]), f = await catchAt(p[2] + 8, p[3] + 8, p[0] - 8, p[1] - 8); T.eq("the box round it takes nothing else along, no words from the other side of the page", await ev(cdp, `document.getElementById("lassoCount").textContent`) === "1 picture", await ev(cdp, `document.getElementById("lassoCount").textContent`));
    for (const [k, d] of [["sw", [-60, 50]], ["se", [-40, -10]]]){ const f = await box(), o = await pull(k, way(...d)), pic = (await figs())[2], e = o.end.b, a = across(k); T.eq(`laid freely, ${k}: the corner is as near as its shape allows, the picture fills the frame, the corner across stays`, Math.abs(o.end.off - nearest(o.b0, k, d)) < 2 && near(pic, e, 2) && near(corner(e, a), corner(f, a), 1.5), { off: +o.end.off.toFixed(1), best: +nearest(o.b0, k, d).toFixed(1), pic: pic.map(Math.round), frame: e.map(Math.round) }); await press("gUndo"); await drop(); await drag(await scr(p[2] + 8, p[3] + 8), await scr(p[0] - 8, p[1] - 8)); } }
  { await show(300, 250); const was = await figs(), p = await pg(was[0]); await catchAt(p[2] + 8, p[3] + 4, p[0] + 20, p[1] + 20); const f = await box(), o = await pull("se", way(60, 50)), now = await figs(), after = (await rects("#body > p"))[2];
    T.eq("in the text: the frame is the whole picture, though only a part was caught", near(f, (await figs()).length ? [f[0], f[1], f[2], f[3]] : f) && f[2] - f[0] > (p[2] - p[0]) * .98 * (await origin()).z, f && f.map(Math.round));
    T.eq("in the text, by the lasso: it stays there, larger, and the words below stay below", now[0][2] - now[0][0] > (was[0][2] - was[0][0]) + 40 && after[1] >= now[0][3] - 3 && await ev(cdp, `!document.querySelector("#body figure").hasAttribute("data-free")`) && o.end.off < 12, { pic: now[0].map(Math.round), words: after.map(Math.round), off: +o.end.off.toFixed(1) }); await press("gUndo"); T.eq("Undo: as it was", near((await figs())[0].slice(2).map((v, i) => v - now[0][i]), was[0].slice(2).map((v, i) => v - was[0][i]), 2)); }
  { /* with the finger, by the picture's own grips */
    await drop(); await tool("pen"); await sleep(1700);
    const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] });
    for (const [i, k, d, name] of [[0, "se", [20, 80], "at the left margin, pulled downwards"], [1, "se", [40, 60], "in the middle"], [2, "nw", [-50, -20], "laid freely"], [2, "se", [-30, -60], "laid freely, smaller"]]){
      await show(400, i === 1 ? 420 : i === 2 && SIDE ? 110 : 250); let r = (await figs())[i]; const m = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; await touch("touchStart", ...m); await sleep(40); await touch("touchEnd"); await sleep(350);
      r = (await figs())[i]; const c = corner(r, k); await touch("touchStart", ...c); for (let j = 1; j <= 12; j++){ await touch("touchMove", c[0] + d[0] * j / 12, c[1] + d[1] * j / 12); await sleep(12); } const e = (await figs())[i], q = corner(e, k); await touch("touchEnd"); await sleep(400);
      const w = r[2] - r[0], h = r[3] - r[1], ex = (i === 1 ? w / 2 : w) * (k[1] === "e" ? 1 : -1), ey = h * (k[0] === "s" ? 1 : -1), g = (d[0] * ex + d[1] * ey) / (ex * ex + ey * ey), best = Math.hypot(g * ex - d[0], g * ey - d[1]), off = Math.hypot(q[0] - c[0] - d[0], q[1] - c[1] - d[1]);
      T.eq(`by the finger, ${name}: as near to it as the shape allows`, Math.abs(off - best) < 3.5 && Math.abs((e[2] - e[0]) / (e[3] - e[1]) - w / h) < .03, { off: +off.toFixed(1), best: +best.toFixed(1), was: r.map(Math.round), is: e.map(Math.round) }); await ev(cdp, `document.activeElement && document.activeElement.blur(); 1`); await press("gUndo"); await sleep(200); }
  }
  T.head("typed words:");
  { await show(300, 120); const word = (a, b) => call(cdp, function(a, b){ const t = document.querySelector("#body > p").firstChild, g = document.createRange(); g.setStart(t, a); g.setEnd(t, b); const r = g.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, a, b);
    const zw = (await origin()).z, w0 = await word(8, 18), a = [w0[0] - 5, w0[1] - 3, w0[2] + 5, w0[3] + 3]; await drop(); await drag([a[0], a[1]], [a[2], a[3]]); const f = await box(); T.eq("the frame goes round the words that were caught", f && near(f, [w0[0] - 4 * zw, w0[1], w0[2] + 4 * zw, w0[3]], 3), { f: f && f.map(Math.round), words: w0.map(Math.round) });
    const o = await pull("se", way(SIDE ? 420 : 230, 40)), w1 = await word(8, 18), all = await call(cdp, function(){ const p = document.querySelector("#body > p"), g = document.createRange(); g.selectNodeContents(p); const l = [...g.getClientRects()].filter(r => r.width > 1).map(r => [r.left, r.top, r.right, r.bottom]); return { l, left: document.getElementById("body").getBoundingClientRect().left, lh: parseFloat(getComputedStyle(p).lineHeight), fs: parseFloat(getComputedStyle(p).fontSize) }; });
    T.eq("larger: the frame is still round them, the corner near the nib", near(o.end.b, [w1[0] - 4 * zw, w1[1], w1[2] + 4 * zw, w1[3]], 4) && Math.abs(o.end.b[2] - (f[2] + (SIDE ? 420 : 230))) < 14 * zw, { frame: o.end.b.map(Math.round), words: w1.map(Math.round), nib: Math.round(f[2] + 230) });
    T.eq("no line is printed over another, nothing left of the page", all.lh >= all.fs * .98 && all.l.every(r => r[0] >= all.left - 2), { lh: all.lh, fs: all.fs, left: Math.round(all.left), first: Math.round(all.l[0][0]) });
    await sleep(900); const z1 = (await origin()).z; await openNote(cdp, fx, 0, { immerse: false }); await sleep(500); await show(300, 120); const z2 = (await origin()).z, w2 = (await word(8, 18)).map(v => v * z1 / z2); T.eq("opened again it looks the same", Math.abs((w2[2] - w2[0]) - (w1[2] - w1[0])) < 2 && Math.abs((w2[3] - w2[1]) - (w1[3] - w1[1])) < 2, [w1.map(Math.round), w2.map(Math.round)]); }
  const errs = await ev(cdp, `(window.__errs || []).slice(0, 3)`); T.eq("no error on the way", !errs || !errs.length, errs);
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
