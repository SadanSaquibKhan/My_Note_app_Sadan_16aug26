/* Beside the page, not over it (b251).
   His change 25, 31 Dec 2026: "those two shortcut bars and the three icons, pages, sections, notebooks, take up the left side writing space, even at 100 % zoom. In Samsung Notes
   this is solved in a better way." One slim strip at the edge carries all of them, and the page begins beside it.
   Run: node tests/browser-run.mjs sidestrip */
import { openTab, openNote, call, ev, sleep, kit, penStroke, line } from "./_browser.mjs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1255, tab = await openTab({ width: W, height: H, dpr: 1, bars: true, red: false }), cdp = tab.cdp;
const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
const box = s => call(cdp, function(s){ const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height } : null; }, s);
const tap = async s => { const b = await box(s); if (!b) return false; await touch("touchStart", [{ x: b.x, y: b.y, id: 1 }]); await sleep(50); await touch("touchEnd", []); await sleep(450); return true; };
const pull = async (s, x, y) => { const b = await box(s); if (!b) return false; await touch("touchStart", [{ x: b.x, y: b.y, id: 1 }]); for (let i = 1; i <= 14; i++){ await touch("touchMove", [{ x: b.x + (x - b.x) * i / 14, y: b.y + (y - b.y) * i / 14, id: 1 }]); await sleep(16); } await sleep(60); await touch("touchEnd", []); await sleep(600); return true; };
const size = async (w, h) => { await cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false, screenWidth: w, screenHeight: h }); await sleep(900); };
const kept = () => ev(cdp, `JSON.parse(localStorage.getItem("margin-bars") || "{}")`);
/* how many points of the page lie under something of Margin's that floats at the left or right */
const over = () => call(cdp, function(){ const p = document.getElementById("paper").getBoundingClientRect(), o = []; for (const id of ["favBar", "jumpBar", "edgeStack", "sideStrip", "favDot", "jumpDot"]){ const e = document.getElementById(id); if (!e) continue; const r = e.getBoundingClientRect(), w = Math.min(r.right, p.right) - Math.max(r.left, p.left), h = Math.min(r.bottom, p.bottom) - Math.max(r.top, p.top); if (r.width && w > 0.5 && h > 0.5) o.push(id + " " + Math.round(w) + "x" + Math.round(h)); } return o; });
try {
  const ids = await call(cdp, async function(){ const C = MarginCore, o = []; for (const [n, c] of [["Paper review", "slate"], ["Signals", "green"], ["Week", "amber"]]){ const nb = await C.createNotebook(n, c), s = await C.createSection(nb.id, "L01"), a = await C.createNote(nb.id, "One", s.id), b = await C.createNote(nb.id, "Two", s.id); for (const x of [a, b]) await C.saveNote(x.id, { html: Array.from({ length: 20 }, (_, i) => "<div>Line " + (i + 1) + "</div>").join("") }); o.push({ nb: nb.id, p: a.id, q: b.id }); } return o; });
  for (const q of ids){ await ev(cdp, `location.hash = "#/nb/${q.nb}/note/${q.p}"`); await sleep(600); }
  const open = async () => { await openNote(cdp, { nbId: ids[1].nb, pages: [{ id: ids[1].p }] }, 0, { immerse: false }); await sleep(700); if (!(await ev(cdp, `document.body.classList.contains("panelsoff")`))) await ev(cdp, `document.getElementById("focusBtn").click()`); await sleep(700); };
  await open();
  T.head("nothing stands over the page:");
  const lies = await over(); T.eq("neither the bars nor the three list buttons cover a point of it", lies.length === 0, lies);
  let s = await box("#sideStrip"), p = await box("#paper"); T.eq("one strip at the edge, and the page begins beside it", !!s && s.l === 0 && s.w <= 48 && Math.abs(p.l - s.r) < 1 && Math.abs(p.r - W) < 1, [s, p]);
  T.eq("at 100 % the page fills what is left", Math.abs((await box(".sheet")).w - (s ? p.w : -1)) < 1.5, [await box(".sheet"), p]);
  const all = await call(cdp, function(){ return [...document.querySelectorAll("#sideStrip button")].map(b => { const r = b.getBoundingClientRect(); return [b.id || b.dataset.fav, Math.round(r.left), Math.round(r.width), Math.round(r.height), Math.round(r.bottom)]; }).filter(b => b[2]); });
  T.eq("lists, pens and shortcuts stand in it, all on the screen", all.length >= 14 && all.some(b => b[0] === "edgeList") && all.some(b => b[0] === "pens") && all.some(b => b[0] === "jumpHome") && all.every(b => b[4] <= H + 1 && b[1] >= 0 && b[1] + b[2] <= 46), all.filter(b => b[4] > H + 1 || b[1] + b[2] > 46).concat([["of", all.length]]));
  T.eq("tools large enough for a finger", all.filter(b => !/Grip/.test(b[0])).every(b => b[2] >= 30 && b[3] >= 25), all.filter(b => b[2] < 30 || b[3] < 25));
  T.head("the pen writes up to the strip:");
  p = await box("#paper"); await penStroke(cdp, line(p.l + 5, p.t + 700, p.l + 60, p.t + 712)); await sleep(700);
  const ink = () => call(cdp, async function(id){ const a = await MarginCore.getPageInk(id); return a ? a.strokes.map(x => [x.pts[0], x.pts[1]]) : []; }, ids[1].p);
  const k = await ink(); T.eq("a line begun five points beside it is a line on the page", k.length === 1, k);
  T.head("windows open beside it:");
  await tap('#favBar [data-fav="pens"]:nth-of-type(6)'); const pens = await call(cdp, function(){ return [...document.querySelectorAll('#favBar [data-fav="pens"]')].map(b => b.getAttribute("aria-pressed")); }); T.eq("a tap takes a pen", pens.filter(x => x === "true").length === 1, pens);
  await ev(cdp, `document.querySelector('#favBar [data-fav="pens"][aria-pressed="true"]').click()`); await sleep(400); const pop = await box("#favPop"); T.eq("a second tap: its window, beside the strip", !!pop && !!s && pop.l >= s.r, pop); await touch("touchStart", [{ x: W * .7, y: H * .8, id: 1 }]); await touch("touchEnd", []); await sleep(500);
  await tap("#jumpPlaces"); const pl = await box("#jumpPop"); T.eq("places: beside the strip too", !!pl && !!s && pl.l >= s.r, pl); await touch("touchStart", [{ x: W * .7, y: H * .9, id: 1 }]); await touch("touchEnd", []); await sleep(500);
  await tap("#edgeList"); const li = await box("#listPane"), s2 = await box("#sideStrip"); T.eq("the page list opens between strip and page, the strip does not move", !!li && !!s2 && li.l >= s2.r - 1 && s2.l === 0 && (await box("#jumpHome")) !== null, [li, s2]);
  await ev(cdp, `document.getElementById("focusBtn").click()`); await sleep(700);
  T.head("a sheet for rough work:"); await ev(cdp, `document.getElementById("pracBtn").click()`); await sleep(900); const sh = await box("#pracSheet"), s3 = await box("#sideStrip"); T.eq("it opens beside the strip, every tool stays in reach", !!sh && !!s3 && Math.abs(sh.l - s3.r) < 1 && Math.abs(s3.b - H) < 1, [sh, s3]); await ev(cdp, `document.getElementById("pracClose").click()`); await sleep(700);
  T.head("pulled out, and put back:");
  await pull("#jumpGrip", W * .6, H * .45); let j = await box("#jumpBar"), f = await box("#favBar"); s = await box("#sideStrip");
  T.eq("the shortcuts float where the finger let go; the rest stays in the strip", !!j && Math.abs(j.x - W * .6) < 40 && !!f && !!s && f.r <= s.r + 1 && (await kept()).jumpSide === false && (await kept()).favSide !== false, [j, f, await kept()]);
  await cdp.send("Page.reload", {}); await sleep(1800); await open(); j = await box("#jumpBar"); T.eq("after the app is closed and opened again it still floats there", !!j && Math.abs(j.x - W * .6) < 40, j);
  await pull("#favGrip", W * .4, H * .4); T.eq("both out: no strip, the page has the whole width, the three buttons at the edge as before", !(await box("#sideStrip")) && Math.abs((await box("#paper")).w - W) < 1 && (await box("#edgeStack")).l === 0, [await box("#sideStrip"), await box("#paper"), await box("#edgeStack")]);
  const k2 = await ink(); T.eq("the writing has not moved on its page", JSON.stringify(k2) === JSON.stringify(k), [k, k2]);
  await pull("#favGrip", 4, H * .5); await pull("#jumpGrip", 4, H * .6); T.eq("pulled to the edge, both stand beside the page again", (await box("#jumpBar")) && (await box("#jumpBar")).r <= (await box("#sideStrip")).r + 1 && (await over()).length === 0 && (await kept()).jumpSide === true, [await box("#jumpBar"), await over(), await kept()]);
  await pull("#favGrip", W - 3, H * .5); s = await box("#sideStrip"); p = await box("#paper"); T.eq("pulled to the other edge, the whole strip goes there", !!s && Math.abs(s.r - W) < 1 && p.l === 0 && Math.abs(p.r - s.l) < 1, [s, p]);
  await sleep(600); const chips = await call(cdp, function(){ const s = document.getElementById("sideStrip").getBoundingClientRect(); return ["secChip", "bookChip"].map(i => document.getElementById(i)).filter(c => !c.hidden).map(c => Math.round(c.getBoundingClientRect().right - s.left)); }); T.eq("the page numbers keep off it", chips.every(c => c <= 0), chips);
  await pull("#favGrip", 3, H * .5); s = await box("#sideStrip"); T.eq("and back", !!s && s.l === 0, s);
  T.head("the tablet on its side:"); await size(1400, 750); s = await box("#sideStrip"); const last = await call(cdp, function(){ const b = [...document.querySelectorAll("#jumpBar button")].filter(x => x.offsetWidth).pop(); return b.id; });
  const wide = await call(cdp, function(){ const s = document.getElementById("sideStrip"); return [s.scrollHeight, s.clientHeight, Math.round(s.getBoundingClientRect().width)]; }); T.eq("the strip is as wide as before", !!s && s.w <= 48, wide);
  if (wide[0] > wide[1] + 2){ await touch("touchStart", [{ x: 22, y: 640, id: 1 }]); for (let i = 1; i <= 20; i++){ await touch("touchMove", [{ x: 22, y: 640 - i * 24, id: 1 }]); await sleep(16); } await touch("touchEnd", []); await sleep(700); }
  const lb = await box("#" + last); T.eq("the last button can be reached with a finger", !!lb && lb.b <= 751, [last, lb, wide]);
  T.head("where there is no width to give away:"); await size(390, 844); T.eq("a phone has no strip", !(await box("#sideStrip")) && Math.abs((await box("#paper")).w - 390) < 1, [await box("#sideStrip"), await box("#paper")]); await size(W, H); T.eq("and the tablet has it again", !!(await box("#sideStrip")) && (await over()).length === 0, await over());
  T.head("settings:"); await ev(cdp, `(function(){ const c = document.getElementById("setSide"); c.checked = false; c.dispatchEvent(new Event("change")); return true; })()`); await sleep(500); T.eq("switched off, both float", !(await box("#sideStrip")) && (await kept()).favSide === false && (await kept()).jumpSide === false, await kept());
  await ev(cdp, `(function(){ const c = document.getElementById("setSide"); c.checked = true; c.dispatchEvent(new Event("change")); return true; })()`); await sleep(500); T.eq("switched on, both stand beside the page", !!(await box("#sideStrip")) && (await over()).length === 0, await over());
  await ev(cdp, `(function(){ const c = document.getElementById("setSideSize"); c.value = 52; c.dispatchEvent(new Event("input")); return true; })()`); await sleep(600); s = await box("#sideStrip"); p = await box("#paper"); T.eq("larger: strip 57 wide, the page still beside it", !!s && Math.abs(s.w - 57) < 1 && Math.abs(p.l - s.r) < 1, [s, p]);
  await ev(cdp, `location.hash = "#/"`); await sleep(900); T.eq("Home: no strip", !(await box("#sideStrip")));
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 600)); }
const bad = T.done(); await tab.close(); process.exit(bad ? 1 : 0);
