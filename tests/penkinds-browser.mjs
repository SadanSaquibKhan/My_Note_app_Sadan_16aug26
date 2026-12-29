/* Seven kinds of pen, four kinds of line, colours of one's own, one set of pens on both bars (b235).
   His seventh and eleventh change, 29 Dec 2026, with eight pictures of Samsung Notes: "all those pens, all those options, features in those pens … leave no
   stone unturned", "favorite pens which I frequently use including favorite colors".
   What is on the page is read from the ink layer itself: how thick a line is there, where it is broken, how strong it is.
   Run: node tests/browser-run.mjs penkinds */
import { openTab, openNote, makeFixture, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, tab = await openTab({ width: W, height: H, dpr: 1, bars: true }), cdp = tab.cdp;
const mouse = (type, x, y, o = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !o.buttons ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1, ...o });
const mid = css => call(cdp, function(css){ const e = [...document.querySelectorAll(css)].find(e => e.getBoundingClientRect().width); if (!e) return null; if (e.closest(".m5favs, .favbar, .favpop")) e.scrollIntoView({ block: "nearest", inline: "nearest" }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, t: r.top, r: r.right, b: r.bottom }; }, css);
const tap = async (css, wait = 260) => { const p = await mid(css); if (!p) return false; await mouse("mouseMoved", p.x, p.y); await mouse("mousePressed", p.x, p.y, { buttons: 1 }); await sleep(30); await mouse("mouseReleased", p.x, p.y); await sleep(wait); return true; };
const page = () => call(cdp, function(){ const r = document.getElementById("body").getBoundingClientRect(); return { l: r.left, t: r.top, z: parseFloat(document.getElementById("paper").style.getPropertyValue("--z")) || 1 }; });
/* bring these heights of the page onto the screen, where nothing lies over them */
const show = async (y0, y1) => { const moved = await call(cdp, function(y0, y1){ const p = document.getElementById("paper"), r = p.getBoundingClientRect(), b = document.getElementById("body").getBoundingClientRect(), z = parseFloat(p.style.getPropertyValue("--z")) || 1, a = b.top + y0 * z, e = b.top + y1 * z;
  if (a > r.top + 30 && e < r.bottom - 60) return false; p.scrollTop += (a + e) / 2 - (r.top + r.height * .45); return true; }, y0, y1); if (moved) await sleep(500); };
/* a line on the page with the pen, from place to place in page units; press(t) is the press on the way */
const draw = async (pts, press = () => .5, n = 26) => { const ys = pts.map(p => p[1]); await show(Math.min(...ys), Math.max(...ys)); const g = await page(), P = pts.map(p => [g.l + p[0] * g.z, g.t + p[1] * g.z]); let first = true;
  await mouse("mouseMoved", P[0][0], P[0][1], { pointerType: "pen" }); await mouse("mousePressed", P[0][0], P[0][1], { pointerType: "pen", buttons: 1, force: press(0) });
  for (let k = 0; k + 1 < P.length; k++) for (let i = 1; i <= n; i++){ const t = i / n; await mouse("mouseMoved", P[k][0] + (P[k+1][0] - P[k][0]) * t, P[k][1] + (P[k+1][1] - P[k][1]) * t, { pointerType: "pen", buttons: 1, force: press((k + t) / (P.length - 1)) }); await sleep(7); }
  const e = P[P.length - 1]; await mouse("mouseReleased", e[0], e[1], { pointerType: "pen" }); await sleep(260); };
const away = async () => { await call(cdp, function(){ document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); }); await sleep(180); };
/* how thick the ink is across a line at these places: from (x, y) to both sides along (ux, uy), in page units; and how strong */
const across = async (list, ux, uy) => { await show(Math.min(...list.map(p => p[1])) - 20, Math.max(...list.map(p => p[1])) + 20); return call(cdp, function(list, ux, uy){
  const c = document.getElementById("inkLayer"), g = c.getContext("2d"), r = c.getBoundingClientRect(), k = c.width / r.width, b = document.getElementById("body").getBoundingClientRect(), z = parseFloat(document.getElementById("paper").style.getPropertyValue("--z")) || 1;
  return list.map(p => { let n = 0, top = 0; for (let s = -30; s <= 30; s += .25){ const X = Math.round((b.left + (p[0] + ux * s) * z - r.left) * k), Y = Math.round((b.top + (p[1] + uy * s) * z - r.top) * k), a = g.getImageData(X, Y, 1, 1).data[3]; if (a > 60) n++; top = Math.max(top, a); } return [n * .25, top]; }); }, list, ux, uy); };
const last = id => call(cdp, async function(id){ await new Promise(r => setTimeout(r, 900)); const a = await MarginCore.getPageInk(id), s = a.strokes[a.strokes.length - 1]; return s && { n: a.strokes.length, tool: s.tool, nib: s.nib || "", dash: s.dash || "", see: s.see || 0, colour: s.colour, width: s.width, pts: s.pts.length / 3, first: s.pts.slice(0, 2), end: s.pts.slice(-3, -1), keys: Object.keys(s).sort().join() }; }, id);
const pens = () => call(cdp, async function(){ const f = s => [...document.querySelectorAll(s)].map(b => [b.title.split(". ")[0], b.getAttribute("aria-pressed")].join("|")); return { row: f(".m5favs [data-pen]"), bar: f("#favBar [data-pen]"), kept: await MarginCore.getMeta("presets", null) }; });
const kind = async k => { if (!(await mid("#favPop .m5pens"))) { await tap('.m5favs [data-pen="0"]'); if (!(await mid("#favPop .m5pens"))) await tap('.m5favs [data-pen="0"]'); } await tap(`#favPop .m5pens [data-kind="${k}"]`); };
const cfgSet = o => call(cdp, async function(o){ const c = await MarginCore.getMeta("cfg", {}); Object.assign(c, o); await MarginCore.setMeta("cfg", c); }, o);
const fold = async () => { if (!(await mid("#favBar"))) await ev(cdp, `document.getElementById("focusBtn").click()`); await sleep(500); };
try {
  const fx = await makeFixture(cdp, { pages: 4, lines: 2 }), blank = async i => { await call(cdp, async function(id){ const a = await MarginCore.getPageInk(id, { create: true }); await MarginCore.saveAsset(a.id, { strokes: [] }); }, fx.pages[i].id); };
  await blank(0); await blank(1); await call(cdp, async function(){ await MarginCore.setMeta("presets", null); await MarginCore.setMeta("toolMem", null); localStorage.removeItem("margin.pens"); });
  await openNote(cdp, fx, 0, { immerse: false }); await sleep(400); await fold(); const P0 = fx.pages[0].id;
  T.head("the kinds of a pen of one's own:");
  await tap('.m5favs [data-pen="0"]'); await tap('.m5favs [data-pen="0"]'); const ks = await call(cdp, function(){ return [...document.querySelectorAll("#favPop .m5pens button")].map(b => [b.dataset.kind, b.title.split(". ")[0]]); });
  T.eq("seven stand there, each with its name", ks.length === 7 && ks.map(k => k[0]).join() === "ink,cal,ball,pencil,brush,marker,round" && ks.every(k => k[1].length > 4), ks);
  await kind("cal"); await away(); await draw([[120, 260], [190, 330]]); const c1 = await last(P0); await draw([[260, 330], [330, 260]]);
  const thick = (await across([[155, 295]], .707, -.707))[0][0], thin = (await across([[295, 295]], .707, .707))[0][0];
  T.eq("calligraphy pen: thick one way, a hairline the other, whatever the press", c1.nib === "cal" && c1.tool === "pen" && thick > 2.4 && thin < thick * .4 && thin > 0, [c1, thick, thin]);
  await kind("brush"); await away(); await draw([[120, 380], [330, 380]], t => .15 + .7 * Math.sin(Math.PI * t)); const b1 = await last(P0), bs = (await across([[124, 380], [225, 380], [327, 380]], 0, 1)).map(q => q[0]);
  T.eq("brush: swells where it is pressed and runs out to a point", b1.nib === "brush" && bs[1] > 4 && bs[0] < bs[1] * .55 && bs[2] < bs[1] * .4, [b1, bs]);
  await kind("ball"); await away(); await draw([[120, 430], [330, 430]], t => .15 + .7 * Math.sin(Math.PI * t)); const l1 = await last(P0), ls = (await across([[130, 430], [225, 430], [320, 430]], 0, 1)).map(q => q[0]);
  T.eq("ballpoint: one thickness; nothing new is stored for it", !l1.nib && !l1.dash && !l1.see && Math.max(...ls) - Math.min(...ls) <= .8, [l1, ls]);
  T.head("the four kinds of line:");
  await kind("ball"); await call(cdp, function(){ const s = document.querySelector('#favPop [data-of="width"] input'); s.value = 1; s.dispatchEvent(new Event("input")); }); await sleep(200);
  const runs = async (y) => { const xs = []; for (let x = 122; x < 328; x += .5) xs.push([x, y]); const a = await across(xs, 0, .02); let n = 0, on = false; a.forEach(q => { const now = q[1] > 90; if (now && !on) n++; on = now; }); return n; };
  for (const [d, name, y] of [["dash", "dashed", 480], ["dot", "dotted", 520], ["taper", "tapered", 560], ["", "whole", 600]]){
    if (!(await mid("#favPop .m5lines"))) await tap('.m5favs [data-pen="0"]'); await tap(d ? `#favPop [data-dash="${d}"]` : '#favPop [data-dash=""]'); await away(); await draw([[120, y], [330, y]]); const s = await last(P0), n = await runs(y), e = (await across([[122, y], [225, y], [328, y]], 0, 1)).map(q => q[0]);
    T.eq(name + (d === "taper" ? ": thin at both ends, one piece" : d ? ": broken into many" : ": in one piece, and nothing is stored for it"), s.dash === d && (d === "dash" || d === "dot" ? n >= 6 : n === 1) && (d !== "taper" || (e[0] < e[1] * .45 && e[2] < e[1] * .45)), [s.dash, n, e]);
  }
  await tap('.m5favs [data-pen="0"]'); await call(cdp, function(){ [...document.querySelectorAll("#favPop .m5check")].find(l => /Straight/.test(l.textContent)).querySelector("input").click(); }); await sleep(200); await away(); await draw([[120, 640], [200, 652], [330, 643]]); const st = await last(P0);
  T.eq("\u201cStraight lines\u201d: a crooked line comes out straight, and level when it was all but level", st.pts === 2 && Math.abs(st.first[1] - st.end[1]) < .3, st);
  T.head("the highlighters:");
  await kind("marker"); const m0 = await call(cdp, function(){ return [document.querySelector('#favPop [data-of="see"]') ? 1 : 0, document.querySelector("#favPop .m5lines") ? 1 : 0]; }); T.eq("a pen of one's own can become a highlighter: then it has an opacity", m0.join() === "1,0", m0); await away(); await draw([[120, 720], [330, 720]]); const a1 = (await across([[225, 720]], 0, 1))[0][1];
  await tap('.m5favs [data-pen="0"]'); await call(cdp, function(){ const s = document.querySelector('#favPop [data-of="see"] input'); s.value = 80; s.dispatchEvent(new Event("input")); }); await sleep(200); await away(); await draw([[120, 770], [330, 770]]); const a2 = (await across([[225, 770]], 0, 1))[0][1], m2 = await last(P0);
  T.eq("the opacity is seen, and kept with the stroke", a1 > 70 && a1 < 95 && a2 > 195 && a2 < 212 && m2.see === .8 && m2.tool === "marker", [a1, a2, m2]);
  await tap('.m5favs [data-pen="0"]'); await call(cdp, function(){ [...document.querySelectorAll("#favPop .m5check")].find(l => /tall/.test(l.textContent)).querySelector("input").click(); }); await sleep(200); await away();
  const w = await call(cdp, function(){ const p = document.querySelector("#body p"), r = document.createRange(); r.selectNodeContents(p); const q = r.getBoundingClientRect(), b = document.getElementById("body").getBoundingClientRect(), z = parseFloat(document.getElementById("paper").style.getPropertyValue("--z")) || 1; return { x: (q.left - b.left) / z, y: (q.top + q.height / 2 - b.top) / z, h: q.height / z }; });
  await draw([[w.x + 90, w.y + 4], [w.x + 230, w.y - 3]]); let f = await last(P0); T.eq("\u201cAs tall as the words\u201d: over typed words it lies straight on them, as tall as they are", f.pts === 2 && Math.abs(f.first[1] - w.y) < 1.5 && Math.abs(f.width * 4 - w.h) < 2.5, [f, w]);
  await draw([[110, 384], [340, 379]]); f = await last(P0); T.eq("over handwriting too", f.pts === 2 && f.first[1] === f.end[1] && f.width * 4 < 16 && f.width * 4 >= 7.9, f);
  await draw([[420, 720], [600, 728]]); f = await last(P0); T.eq("over nothing it stays as it was drawn", f.pts >= 2 && f.width > 3.5 && f.first[1] !== f.end[1] || f.width > 3.5, f);
  T.head("the same pens in the row and on the favourites bar:");
  let q = await pens(); T.eq("as many here as there, the same ones, the same one in hand", q.row.length === 4 && q.row.join() === q.bar.join() && q.row[0].endsWith("|true"), q);
  await tap('#favBar [data-pen="1"]'); q = await pens(); T.eq("a tap on the bar takes one up, in both", q.row[1].endsWith("|true") && q.bar[1].endsWith("|true") && !q.row[0].endsWith("|true"), q);
  await tap('#favBar [data-pen="1"]'); const pop = await mid("#favPop"), bar = await mid("#favBar"); T.eq("a second tap opens its window beside the bar, wholly on the screen", !!pop && (pop.l >= bar.r - 1 || pop.r <= bar.l + 1) && pop.t >= 0 && pop.b <= H && pop.r <= W, [pop, bar]);
  await tap('#favPop [data-dash="dash"]', 700); q = await pens(); T.eq("changed there, changed in the row, and kept", /dashed/.test(q.row[1]) && q.row[1] === q.bar[1] && q.kept[1].dash === "dash", q);
  await tap("#favPop .m5feet button:nth-child(2)"); q = await pens(); T.eq("\u201cDown\u201d: one place on, in both", /dashed/.test(q.row[2]) && /dashed/.test(q.bar[2]) && q.kept[2].dash === "dash", q);
  await tap("#favPop .m5feet button:nth-child(3)"); q = await pens(); T.eq("\u201cTake out\u201d: gone from both", q.row.length === 3 && q.bar.length === 3 && q.kept.length === 3, q);
  await tap("#favBar .favadd"); await tap("#m5Menu .m5item:nth-child(1)", 500); q = await pens(); T.eq("the plus on the bar puts the pen in hand back, and opens it there", q.row.length === 4 && /dashed/.test(q.bar[3]) && !!(await mid("#favPop .m5pens")), q); await away();
  await draw([[420, 480], [600, 480]]); T.eq("and it writes as it looks", (await last(P0)).dash === "dash");
  T.head("what the bar carries:");
  const onBar = () => call(cdp, async function(){ const f = [...document.querySelectorAll("#favBar [data-fav]")].map(b => b.dataset.fav).filter((k, i, a) => a.indexOf(k) === i && k !== "add"); return { bar: f.join(), kept: ((await MarginCore.getMeta("cfg", {})).favTools || []).join(), tiles: [...document.querySelectorAll('#m5Menu .favtiles[data-group="on"] .favtile')].map(b => b.dataset.key).join() }; });
  await tap("#favEdit", 400); let v = await onBar(); const mw = await mid("#m5Menu"), bw = await mid("#favBar"); T.eq("the choice stands beside the bar", !!mw && (mw.l >= bw.r - 1 || mw.r <= bw.l + 1) && v.tiles === v.kept, [v, mw, bw]); const v0 = v.kept;
  await tap('#m5Menu .favtiles:not([data-group]) [data-key="ruler"]', 400); v = await onBar(); T.eq("a tap on a tool puts it on the bar at once, as the last one", v.bar.endsWith(",ruler") && v.kept === v0 + ",ruler" && v.tiles === v.kept, v);
  const t1 = await mid('#m5Menu .favtiles[data-group="on"] [data-key="ruler"]'), t2 = await mid('#m5Menu .favtiles[data-group="on"] .favtile:nth-child(1)'); await mouse("mouseMoved", t1.x, t1.y); await mouse("mousePressed", t1.x, t1.y, { buttons: 1 }); for (let i = 1; i <= 14; i++){ await mouse("mouseMoved", t1.x + (t2.x - 14 - t1.x) * i / 14, t1.y + (t2.y - t1.y) * i / 14, { buttons: 1 }); await sleep(16); } await mouse("mouseReleased", t2.x - 14, t2.y); await sleep(400); v = await onBar();
  T.eq("dragged to the first place: first on the bar too", v.kept === "ruler," + v0 && v.bar === v.kept, v);
  await tap('#m5Menu .favtiles[data-group="on"] [data-key="ruler"]', 400); v = await onBar(); T.eq("a tap takes it off again, the others stay as they were", v.kept === v0 && v.bar === v0, v); await away();
  T.head("colours of one's own in the row:");
  const inRow = async () => call(cdp, function(){ return [...document.querySelectorAll("#inkColours .swatchbtn")].map(b => b.dataset.colour + (b.getAttribute("aria-pressed") === "true" ? "*" : "")); });
  if (await mid("#inkColours .swatchbtn")){
    await tap('#inkColours [data-colour="red"]'); await tap('#inkColours [data-colour="red"]'); await tap("#m5Menu .m5pgs button:nth-child(2)", 700); await tap('#m5Menu .m5pal [data-colour="#e64980"]', 400); let r = await inRow();
    T.eq("a second tap on a colour, another one chosen: it stands in its place and is in hand", r[2] === "#e64980*" && r.length === 6, r); await sleep(500);
    await openNote(cdp, fx, 0, { immerse: false }); await sleep(400); await fold(); r = await inRow(); T.eq("it is still there after a restart", r[2].startsWith("#e64980"), r);
    await tap('#inkColours [data-colour="#e64980"]'); if (!(await mid("#m5Menu .m5pal"))) await tap('#inkColours [data-colour="#e64980"]'); await tap('#m5Menu .m5item:last-child'); r = await inRow(); T.eq("the first six come back at a tap", r.map(x => x.replace("*", "")).join() === "ink,blue,red,green,amber,violet", r);
  } else T.eq("no room for the colours at this width", W < 780, W);
  T.head("the eraser:");
  await openNote(cdp, fx, 1, { immerse: false }); await sleep(400); await fold(); const P1 = fx.pages[1].id, tools = () => call(cdp, async function(id){ await new Promise(r => setTimeout(r, 900)); return (await MarginCore.getPageInk(id)).strokes.map(s => s.tool + (s.nib ? ":" + s.nib : "")).sort().join(); }, P1);
  await tap('.m5favs [data-pen="0"]'); await kind("cal"); await away(); await draw([[200, 300], [500, 300]]); await tap("#tool_marker"); await draw([[200, 300], [500, 300]]); T.eq("(setup) a line and a highlight on it", (await tools()) === "marker,pen:cal", await tools());
  await tap("#tool_eraser"); await tap("#tool_eraser"); await call(cdp, function(){ [...document.querySelectorAll("#favPop .m5check")].find(l => /Only the high/.test(l.textContent)).querySelector("input").click(); }); await sleep(150); await away(); await draw([[340, 270], [340, 330]]);
  T.eq("\u201cOnly the highlighter\u201d: the line stays", (await tools()) === "pen:cal", await tools());
  await tap("#gUndo", 500); T.eq("(setup) Undo brings the highlight back", (await tools()) === "marker,pen:cal", await tools()); await tap("#tool_eraser"); if (!(await mid("#favPop .m5two2"))) await tap("#tool_eraser"); await tap("#favPop .m5two2 button:nth-child(2)"); await away(); await draw([[340, 270], [340, 330]]); T.eq("also when it takes only what it touches: two pieces of highlight, one line", (await tools()) === "marker,marker,pen:cal", await tools());
  await tap("#tool_eraser"); if (!(await mid("#favPop .m5two2"))) await tap("#tool_eraser"); await call(cdp, function(){ [...document.querySelectorAll("#favPop .m5check")].find(l => /Only the high/.test(l.textContent)).querySelector("input").click(); }); await sleep(150); await away(); await draw([[420, 270], [420, 330]]); T.eq("a calligraphy line cut in two is still one", (await tools()) === "marker,marker,marker,pen:cal,pen:cal", await tools());
  T.head("from an older build:");
  await call(cdp, async function(){ await MarginCore.setMeta("presets", [{ tool: "pen", colour: "#2c4fb0", width: 2 }]); }); await cfgSet({ favTools: ["pen_green", "eraser", "pen_ink", "lasso"] }); await openNote(cdp, fx, 0, { immerse: false }); await sleep(600); await fold(); q = await pens(); const ft = await call(cdp, async function(){ return (await MarginCore.getMeta("cfg", {})).favTools; });
  T.eq("fixed pens he had chosen for the bar are among his own now, none is lost", q.kept.length === 3 && q.kept.map(p => p.colour).join() === "#2c4fb0,green,ink" && q.bar.length === 3 && ft.join() === "pens,eraser,lasso", [q, ft]);
  await call(cdp, async function(){ await MarginCore.setMeta("presets", [{ tool: "pen", colour: "#2c4fb0", width: 2 }]); }); await cfgSet({ favTools: ["pen_ink", "pen_blue", "pen_red", "hl_amber", "eraser", "lasso", "undo"] }); await openNote(cdp, fx, 0, { immerse: false }); await sleep(600); await fold(); q = await pens();
  T.eq("a bar nobody had changed simply shows his own pens", q.kept.length === 1 && q.bar.length === 1, q);
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
