/* A piece of the page (b219): what can be done with something once it is circled, or touched.

   Everything is asked of the screen or of storage, so the same questions can be put to an older build.
   Run: node tests/browser-run.mjs piece */
import { openTab, makeFixture, openNote, penStroke, line, call, ev, sleep, kit, waitFor } from "./_browser.mjs";
const T = kit();
const [W, H] = process.env.MARGIN_W ? [+process.env.MARGIN_W, +process.env.MARGIN_H] : [779, 1244];
const tab = await openTab({ width: W, height: H, dpr: 1 }), cdp = tab.cdp;
const click = async (id, wait = 350) => { const ok = await ev(cdp, `(() => { const b = document.getElementById(${JSON.stringify(id)}); if (!b) return false; const o = { bubbles: true, cancelable: true, pointerId: 7, pointerType: "mouse", button: 0 };
  if (b.id === "gUndo"){ b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); } b.click(); return true; })()`); await sleep(wait); return ok; };
const read = id => call(cdp, async function(id){ const a = await MarginCore.getPageInk(id), n = await MarginCore.getNote(id);
  const ss = Array.from((a && a.strokes) || []), bad = ss.filter(s => !s || !s.id || !Array.isArray(s.pts) || !s.pts.length || s.pts.length % 3 || !s.pts.every(Number.isFinite) || !Number.isFinite(s.width)).length;
  const d = document.createElement("div"); d.innerHTML = n.html || "";
  return { bad, gone: Object.keys((a && a.removed) || {}), html: n.html || "", words: d.textContent.trim(), figs: [...d.querySelectorAll("figure.imgblock")].map(f => ({ img: f.dataset.img, x: +f.dataset.x, y: +f.dataset.y, pct: +f.dataset.pct, lock: f.dataset.lock || "" })),
    strokes: ss.map(s => ({ id: s.id, tool: s.tool, colour: s.colour, width: s.width, x0: Math.min(...s.pts.filter((v, i) => i % 3 === 0)), x1: Math.max(...s.pts.filter((v, i) => i % 3 === 0)), y0: Math.min(...s.pts.filter((v, i) => i % 3 === 1)), y1: Math.max(...s.pts.filter((v, i) => i % 3 === 1)), p: s.pts.filter((v, i) => i % 3 === 2), n: s.pts.length })) }; }, id);
let broken = 0; const page = async (id, wait = 1100) => { await sleep(wait); const r = await read(id); broken += r.bad; return r; };
const asset = id => call(cdp, async function(id){ const a = await MarginCore.getAsset(id); if (!a) return null; const b = await createImageBitmap(a.blob), c = document.createElement("canvas"); c.width = b.width; c.height = b.height; const x = c.getContext("2d"); x.drawImage(b, 0, 0);
  const at = (fx, fy) => [...x.getImageData(Math.floor(fx * (b.width - 1)), Math.floor(fy * (b.height - 1)), 1, 1).data].slice(0, 3); return { of: a.noteId, w: b.width, h: b.height, mid: at(.5, .5), corner: at(.02, .02) }; }, id);
const seed = (id, defs) => call(cdp, async function(id, defs){ const C = MarginCore, a = await C.getPageInk(id, { create: true });
  const ss = defs.map(d => { const s = C.newStroke(d.tool || "pen", d.colour || "ink", d.width || 3), n = 30, pts = []; for (let i = 0; i <= n; i++) pts.push(d.x0 + (d.x1 - d.x0) * i / n, d.y + (d.up || 0) * Math.sin(i / n * Math.PI * 2), .35 + .3 * Math.sin(i / n * Math.PI)); s.pts = pts; return s; });
  await C.saveAsset(a.id, { strokes: ss }); return ss.map(s => s.id); }, id, defs);
/* a page of a PDF, white, with one red box at 40..60 % across and 30..40 % down; or a loose picture, all blue */
const picture = (id, kind) => call(cdp, async function(id, kind){ const c = document.createElement("canvas"); c.width = kind === "pdf" ? 1588 : 400; c.height = kind === "pdf" ? 2246 : 300; const x = c.getContext("2d");
  x.fillStyle = kind === "pdf" ? "#ffffff" : "#2040ff"; x.fillRect(0, 0, c.width, c.height); if (kind === "pdf"){ x.fillStyle = "#ff0000"; x.fillRect(c.width * .4, c.height * .3, c.width * .2, c.height * .1); }
  const b = await new Promise(r => c.toBlob(r, "image/png")), a = await MarginCore.createImage(id, b, c.width, c.height);
  const html = kind === "pdf" ? '<figure class="imgblock pdfpage" contenteditable="false" data-img="' + a.id + '" data-pct="100" data-lock="1" data-pdfpage="1" data-ratio="' + (c.width / c.height).toFixed(4) + '"></figure><p><br></p>'
    : kind === "flow" ? '<p>Typed words above</p><figure class="imgblock" contenteditable="false" data-img="' + a.id + '" data-pct="40"></figure><p><br></p>'
    : '<p>Typed words above</p><figure class="imgblock" contenteditable="false" data-img="' + a.id + '" data-pct="30" data-free="1" data-x="20" data-y="300"></figure><p><br></p>';
  await MarginCore.saveNote(id, { html }); return a.id; }, id, kind);
const origin = () => call(cdp, function(){ const p = document.getElementById("paper"), z = parseFloat(p.style.getPropertyValue("--z")) || 1, r = document.getElementById("body").closest(".sheet").getBoundingClientRect(); return { x: r.left - window.MarginDiag.inkInset() * z, y: r.top, z }; });
const scr = async (x, y) => { const o = await origin(); return [o.x + x * o.z, o.y + y * o.z]; };
const drag = async (x0, y0, x1, y1) => { const a = await scr(x0, y0), b = await scr(x1, y1); await penStroke(cdp, line(a[0], a[1], b[0], b[1], 30), { stepMs: 10 }); await sleep(400); };
const dot = async (x, y) => { const a = await scr(x, y); await penStroke(cdp, [a, a], { stepMs: 20 }); await sleep(350); };
const near = async () => { const [x, y] = [W * .6, H * .7]; for (let i = 0; i < 4; i++){ await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x + i, y: y + i, pointerType: "pen" }); await sleep(40); } await sleep(700); };
const tool = async t => { if (!await ev(cdp, `document.getElementById("tool_${t}").getAttribute("aria-pressed") === "true"`)) await click("tool_" + t); };
let fx, P; const open = async (n, t) => { await openNote(cdp, fx, n, { immerse: false }); await near(); await tool(t || "lasso"); };
const caught = () => ev(cdp, `!document.getElementById("lassoBar").hidden`);
const box = async (x0 = 120, y0 = 170, x1 = 340, y1 = 300) => { await click("lassoDone", 100); await tool("lasso"); await drag(x0, y0, x1, y1); await sleep(350); return caught(); };
const shorts = () => call(cdp, async function(nb){ return (await MarginCore.summaryRun(nb)).map(n => ({ id: n.id, about: (n.covers || []).map(c => c.noteId) })); }, fx.nbId);
const bar = () => call(cdp, function(){ const b = document.getElementById("lassoBar"), r = b.getBoundingClientRect(), vis = e => !!e && !!e.offsetWidth; return { on: !b.hidden, in: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, text: (document.getElementById("lassoPromote") || {}).textContent, names: [...b.querySelectorAll("button")].filter(vis).map(e => e.id), sheet: !document.getElementById("pracSheet").hidden }; });
const close = (a, b, t = 3) => Math.abs(a - b) <= t;
const WORD = [{ x0: 150, x1: 300, y: 200, up: 8 }, { x0: 150, x1: 300, y: 260, up: 8 }, { x0: 150, x1: 300, y: 450, up: 8 }];

try {
  fx = await makeFixture(cdp, { pages: 9, lines: 0 }); P = fx.pages.map(p => p.id);
  /* the pin ("Keep handwriting fixed to the paper"): sideways, without it, page x = 0 lies left of the paper */
  await call(cdp, async function(){ await MarginCore.setMeta("lassoShape", "rect"); await MarginCore.setMeta("presets", null); await MarginCore.setMeta("inkPin", 0); });
  for (const id of P) await seed(id, WORD);
  const pdf = await picture(P[1], "pdf"), loose = await picture(P[2], "loose");

  T.head("the bar of a selection:");
  await open(0); T.eq("(setup) the box caught something", await box());
  let b = await bar();
  T.eq("it is whole on the screen, and says where a copy can go", b.on && b.in && /short note/i.test(b.text), b);
  T.eq("nothing to paste, no Paste; no typed words, nothing about words", !b.names.includes("lassoPaste") && !b.names.includes("lassoToText"), b.names);
  const plain = (await read(P[0])).html; await click("lassoToText");
  T.eq("asked to turn handwriting into words, it leaves the page alone", (await page(P[0])).html.replace(/<p><br><\/p>/g, "") === plain.replace(/<p><br><\/p>/g, ""), (await read(P[0])).html.slice(-160));

  T.head("into the short note, the first of this notebook:");
  T.eq("(setup) there is none yet", (await shorts()).length === 0);
  await open(0); await box(); const was = await page(P[0], 200);
  await click("lassoPromote", 2600); let s = await shorts();
  T.eq("one is started, for this page", s.length === 1 && s[0].about.includes(P[0]), s);
  let sum = s[0] && s[0].id, k = sum ? await page(sum) : { strokes: [], figs: [] }, w = was.strokes;
  const first = k;
  T.eq("the two strokes are in it, as they were, side by side as they were", k.strokes.length === 2 && k.strokes.every((x, i) => close(x.x1 - x.x0, w[i].x1 - w[i].x0) && x.colour === w[i].colour && x.width === w[i].width) && close(k.strokes[1].y0 - k.strokes[0].y0, 60), k.strokes.map(x => [x.x0, x.y0, x.x1, x.y1]));
  b = await bar();
  T.eq("the sheet is open, and they are still selected there", b.sheet && b.on && /main page/i.test(b.text), b);
  T.eq("on the page they came from nothing has changed", JSON.stringify((await read(P[0])).strokes) === JSON.stringify(w));
  await click("gUndo"); T.eq("one Undo takes them out of the short note again", sum && (await page(sum)).strokes.length === 0, sum && (await read(sum)).strokes.length);
  await click("gRedo"); T.eq("and Redo puts them back", sum && (await page(sum)).strokes.length === 2);

  T.head("a second piece, of a PDF page, with the writing on it:");
    await seed(P[1], [{ x0: 340, x1: 460, y: 395, up: 8 }]); await open(1); T.eq("(setup) the box caught something", await box(290, 310, 510, 480));
  await click("lassoPromote", 2600); k = sum ? await page(sum) : k;
  T.eq("it lies below the first one", k.strokes.length === 3 && k.strokes[2].y0 > k.strokes[1].y1 + 10, k.strokes.map(x => [Math.round(x.y0), Math.round(x.y1)]));
  T.eq("with one picture behind it", k.figs.length === 1 && !k.figs[0].lock, k.figs);
  let a = k.figs[0] && await asset(k.figs[0].img);
  T.eq("that is the piece in the frame and no more, sharp, and belongs to the short note", !!a && a.of === sum && close(a.w, 440, 12) && close(a.h, 340, 12) && close(k.figs[0].pct, 27.7, 1), [a, k.figs[0]]);
  T.eq("red in the middle, white at the corner", !!a && a.mid[0] > 240 && a.mid[1] < 20 && a.corner.every(v => v > 240), a);
  const lk = (k.html || "").match(/data-to="nt:([^"#]+)"/);
  T.eq("it comes from another page than the one this short note leads to, and says so with a link", !!lk && lk[1] === P[1] && /S1P2/.test(k.words) && !/data-to/.test(first.html || ""), [lk && lk[1] === P[1], k.words]);
  T.eq("still one short note in the notebook", (await shorts()).length === 1);

  T.head("the bin on a PDF page:");
  await open(1); await box(290, 310, 510, 480); await click("lassoDelete"); k = await page(P[1]);
  T.eq("takes the writing", k.strokes.length === 0, k.strokes.length);
  T.eq("and leaves the page of the PDF where it is", k.figs.length === 1 && k.figs[0].img === pdf, k.figs);
  await click("gUndo"); k = await page(P[1]); T.eq("Undo brings the writing back", k.strokes.length === 1);
  T.eq("and the page of the PDF is there as well", k.figs.length === 1, k.figs);
  await box(100, 330, 270, 470); b = await bar();                              /* (higher up it lies under the tools on a low screen) */
  T.eq("a frame with no writing in it can still be copied, not deleted", b.on && await ev(cdp, `document.getElementById("lassoDelete").disabled && !document.getElementById("lassoCopy").disabled`), b);

  T.head("a piece of a PDF page, copied and pasted on another page:");
  await box(300, 300, 500, 375);                                             /* above the writing: with writing in the frame, Copy takes the writing */
  await click("lassoCopy"); await click("lassoDone");
  await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${P[3]}"`); await waitFor(cdp, `document.getElementById("body").dataset.noteId === "${P[3]}"`, "page 4"); await sleep(900); await near(); await tool("lasso"); await box();
  /* on an empty spot there is nothing to circle: a finger held there has to offer it */
  await click("lassoDone"); await sleep(1800); const [fx1, fy1] = await scr(420, H > W ? 700 : 330); await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: fx1, y: fy1, id: 1 }] }); await sleep(1100);
  T.eq("a finger held on the page offers Paste", await call(cdp, function(){ const m = document.getElementById("holdMenu"); return !m.hidden && [...m.querySelectorAll("button")].some(b => b.textContent.trim() === "Paste" && !b.disabled); }));
  await call(cdp, function(){ document.getElementById("holdMenu").hidden = true; }); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(300); await near(); await tool("lasso"); await box();
  await click("lassoPaste", 1500); k = await page(P[3]);
  T.eq("it is there, and is a picture of its own", k.figs.length === 1 && k.figs[0].img !== pdf && (await asset(k.figs[0].img)).of === P[3], k.figs);
  T.eq("the writing of that page is untouched", k.strokes.length === 3);

  T.head("a loose picture, copied to another page, is a copy of its own:");
  await open(2); await box(120, 290, 460, 520); await click("lassoCopy"); await open(4); await box(); await click("lassoPaste", 1500); k = await page(P[4]);
  T.eq("it is pasted", k.figs.length === 1, k.figs);
  a = k.figs[0] && await call(cdp, async function(id){ const a = await MarginCore.getAsset(id); return a && a.noteId; }, k.figs[0].img);
  T.eq("and belongs to the page it is on: erasing the other page for good cannot take it along", a === P[4] && k.figs[0].img !== loose, [a === P[2] ? "it belongs to the page it was copied from" : a]);

  T.head("at 150 %, a picture goes where the pen takes it:");
  await open(2); await call(cdp, function(){ for (let i = 0; i < 30 && (parseFloat(document.getElementById("paper").style.getPropertyValue("--z")) || 1) < 1.45; i++) document.getElementById("zoomIn").click(); }); await sleep(900); await call(cdp, function(y){ const p = document.getElementById("paper"); p.scrollTop += y - p.getBoundingClientRect().top - 120; }, (await scr(0, 290))[1]); await sleep(400);        /* the picture in sight, either way up */
  const z = (await origin()).z, f0 = (await read(P[2])).figs[0]; await box(170, 310, 380, 440); await drag(270, 370, 370, 420); k = await page(P[2]);
  const wide = await call(cdp, function(){ const b = document.getElementById("body"), p = document.getElementById("paper"); return b.getBoundingClientRect().width / (parseFloat(p.style.getPropertyValue("--z")) || 1); });
  T.eq("100 to the right and 50 down, as the pen", z > 1.4 && close((k.figs[0].x - f0.x) / 100 * wide, 100, 6) && close(k.figs[0].y - f0.y, 50, 6), { z, right: (k.figs[0].x - f0.x) / 100 * wide, down: k.figs[0].y - f0.y });
  await call(cdp, function(){ for (let i = 0; i < 30 && (parseFloat(document.getElementById("paper").style.getPropertyValue("--z")) || 1) > 1.0; i++) document.getElementById("zoomOut").click(); });

  T.head("a picture that has never been moved, with writing on it:");
  await picture(P[8], "flow"); await seed(P[8], [{ x0: 90, x1: 200, y: 110, up: 8 }, { x0: 90, x1: 200, y: 900, up: 8 }]); await open(8);
  /* on the screen, in page units */
  const figs = async () => { const o = await origin(); return (await call(cdp, function(){ return [...document.querySelectorAll("#body figure.imgblock img")].map(f => { const r = f.getBoundingClientRect(); return [r.left, r.top, r.width]; }); })).map(r => [(r[0] - o.x) / o.z, (r[1] - o.y) / o.z, r[2] / o.z]); };
  const g0 = await figs(); await box(70, 80, 260, 200); await drag(150, 130, 210, 170); const g1 = await figs(); k = await page(P[8]);
  T.eq("60 to the right and 40 down, picture and writing alike", close(g1[0][0] - g0[0][0], 60, 2) && close(g1[0][1] - g0[0][1], 40, 2) && close(k.strokes.find(x => x.y0 < 500).x0, 150, 2), [g0[0], g1[0], k.strokes.map(x => [x.x0, x.y0])]);
  await click("gUndo"); await sleep(300); const g2 = await figs(); T.eq("one Undo and it lies in the text again", close(g2[0][0], g0[0][0], 1) && close(g2[0][1], g0[0][1], 1), [g0[0], g2[0]]);
  await box(70, 80, 260, 200); await click("lassoCopy"); await click("lassoDone"); await box(80, 880, 230, 930); await click("lassoPaste", 1500); const g3 = await figs(); k = await page(P[8]);
  const w0 = k.strokes.find(x => x.y0 < 500), w1 = k.strokes[k.strokes.length - 1];
  T.eq("copied and pasted, the writing lies on the same spot of the picture", g3.length === 2 && close(g3[1][0] - w1.x0, g3[0][0] - w0.x0, 2) && close(g3[1][1] - w1.y0, g3[0][1] - w0.y0, 2) && close(g3[1][2], g3[0][2], 2), [g3, [w0.x0, w0.y0], [w1.x0, w1.y0]]);

  T.head("a selection gets the look of one of my pens:");
  await open(5); await box(); await click("lassoStyle"); const pens = await call(cdp, function(){ return [...document.querySelectorAll("#lassoPens button")].map(b => b.title); });
  T.eq("they stand in its colour window, without the highlighter", pens.length >= 3 && !pens.some(t => /highlighter/i.test(t)), pens);
  await call(cdp, function(){ const b = [...document.querySelectorAll("#lassoPens button")].find(b => /blue/.test(b.title)); if (b) b.click(); }); await sleep(300); k = await page(P[5]);
  T.eq("blue, and as thin as that pen; the third stroke stays", k.strokes.filter(x => x.colour === "blue" && Math.abs(x.width - .567) < .3).length === 2 && k.strokes.some(x => x.colour === "ink" && x.width === 3), k.strokes.map(x => [x.colour, x.width]));
  await click("gUndo"); k = await page(P[5]); T.eq("one Undo and they are as before", k.strokes.length === 3 && k.strokes.every(x => x.colour === "ink" && x.width === 3), k.strokes.map(x => [x.colour, x.width]));

  T.head("change writing that is there, by touching it:");
  /* two words on a line, a highlight over the first, and a line below */
  await seed(P[6], [{ x0: 150, x1: 180, y: 300, up: 7 }, { x0: 184, x1: 215, y: 300, up: 7 }, { x0: 219, x1: 240, y: 300, up: 7 }, { x0: 262, x1: 290, y: 300, up: 7 }, { x0: 294, x1: 330, y: 300, up: 7 }, { tool: "marker", colour: "amber", width: 6, x0: 145, x1: 245, y: 300 }, { x0: 150, x1: 330, y: 380, up: 7 }]);
  await open(6, "pen"); await click("tool_pen"); let there = await call(cdp, function(){ const f = document.getElementById("favPop"); if (f.hidden) return ""; const b = f.querySelector('[data-colour="red"]'); if (b) b.click(); const c = f.querySelector('[data-for="pcTouch"]'); if (!c) return "no such thing"; c.click(); return "on"; }); await sleep(400);
  T.eq("it is in the pen's window", there === "on", there);
  T.eq("a line on the screen says what the pen does now", await call(cdp, function(){ const b = document.querySelector(".pcbar"); if (!b) return false; const r = b.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth; }));
  const seven = (await read(P[6])).strokes; await dot(200, 300); k = await page(P[6]);
  const reds = x => x.strokes.map((s, i) => s.colour === "red" ? i : -1).filter(i => i >= 0).join();
  T.eq("a tap: the whole word is red, the next word and the line below are not, the highlight neither", k.strokes.length === 7 && reds(k) === "0,1,2", [k.strokes.length, reds(k)]);
  T.eq("nothing has moved", k.strokes.every((x, i) => close(x.x0, seven[i].x0, .02) && close(x.y1, seven[i].y1, .02)));
  T.eq("for the other device they are new strokes, and the old ones are gone", seven.slice(0, 3).every(x => k.gone.includes(x.id)) && k.strokes.slice(0, 3).every(x => !seven.some(y => y.id === x.id)), k.gone.length);
  await click("gUndo"); k = await page(P[6]); T.eq("one Undo for the word", reds(k) === "" && k.strokes.length === 7 && k.strokes.every((x, i) => x.id === seven[i].id), reds(k));
  await drag(275, 270, 275, 410); k = await page(P[6]);
  T.eq("a line drawn across: what it crosses, and only that", reds(k) === "3,6" && k.strokes.length === 7, reds(k));
  await call(cdp, function(){ const b = document.querySelector(".pcbar button"); if (b) b.click(); }); await sleep(200); await drag(150, 600, 330, 604); k = await page(P[6]);
  T.eq("Done, and the pen writes again", k.strokes.length === 8 && close(k.strokes[7].y0, 600, 8), k.strokes.length);

  T.head("out of a working page, on to the main page:");
  await open(7, "pen"); await click("pracBtn", 1600); const work = await call(cdp, async function(id){ return (await MarginCore.practicePages(id)).map(n => n.id); }, P[7]); if (work[0]) await seed(work[0], [{ x0: 200, x1: 320, y: 90, up: 8 }]);
  await openNote(cdp, fx, 7, { immerse: false }); await near(); await click("pracBtn", 1600); await tool("lasso");
  const q = await call(cdp, function(){ const c = document.querySelector("#pracLive canvas") || document.getElementById("pracText"), t = document.getElementById("pracText").getBoundingClientRect(); return [t.left, t.top, t.width]; }), zs = q[2] / 794, before = (await read(P[7])).strokes.length;
  const o7 = await call(cdp, function(){ const s = document.querySelector("#pracLive"); const r = s.getBoundingClientRect(); return [r.left, r.top, r.width]; });
  await penStroke(cdp, line(o7[0] + 170 * o7[2] / 794, o7[1] + 60 * o7[2] / 794, o7[0] + 350 * o7[2] / 794, o7[1] + 120 * o7[2] / 794, 30), { stepMs: 10 }); await sleep(700); b = await bar();
  T.eq("the button says so", b.on && /main page/i.test(b.text) && b.names.includes("lassoPromote"), b);
  await click("lassoPromote", 1600); k = await page(P[7]);
  T.eq("a copy is on the main page, where it can be seen", k.strokes.length === before + 1 && await call(cdp, function(){ const r = document.getElementById("lassoBar").getBoundingClientRect(), s = document.getElementById("pracSheet").getBoundingClientRect(); return !document.getElementById("lassoBar").hidden && r.top >= 0 && r.top < s.top + 60; }), k.strokes.map(x => [Math.round(x.x0), Math.round(x.y0)]));
  T.eq("and it stayed on the working page", work[0] && (await read(work[0])).strokes.length === 1);

  T.head("the page a picture was copied from is erased for good:");
  await openNote(cdp, fx, 0, { immerse: false }); await call(cdp, async function(id){ await MarginCore.deleteNote(id); await MarginCore.purgeItem("note", id); }, P[2]); k = await read(P[4]);
  a = k.figs[0] && await call(cdp, async function(id){ const a = await MarginCore.getAsset(id); return !!(a && a.blob && a.blob.size); }, k.figs[0].img);
  T.eq("the copy on the other page still has its picture", a === true, a);

  T.head("pictures that were copied before b219, one record on two pages (b220):");
  const share = (a, b) => call(cdp, async function(a, b){ const n = await MarginCore.getNote(a); await MarginCore.saveNote(b, { html: n.html }); }, a, b);
  const who = id => call(cdp, async function(id){ const a = await MarginCore.getAsset(id); return a ? a.noteId + (a.blob && a.blob.size ? "" : " without a picture") : "gone"; }, id);
  let x1 = await picture(P[5], "loose"); await share(P[5], P[6]);
  await call(cdp, async function(id){ await MarginCore.deleteNote(id); await MarginCore.purgeItem("note", id); }, P[5]);
  T.eq("the page it belonged to is erased for good: it is handed to the page that still shows it", await who(x1) === P[6], await who(x1));
  T.eq("and the erased page is gone with its handwriting", await call(cdp, async function(id){ const n = await MarginCore.getNote(id), l = await MarginCore.assetsFor(id, { includeDeleted: true }); return !n && !l.length; }, P[5]));
  await call(cdp, async function(id){ await MarginCore.deleteNote(id); await MarginCore.purgeItem("note", id); }, P[6]);
  T.eq("nobody shows it any more: it goes", await who(x1) === "gone", await who(x1));
  x1 = await picture(P[7], "loose"); await share(P[7], P[8]);
  await call(cdp, async function(a, b){ await MarginCore.deleteNote(a); await MarginCore.deleteNote(b); await MarginCore.emptyTrash(); }, P[7], P[8]);
  T.eq("both pages in the bin, and the bin emptied: nothing of it is left behind", await who(x1) === "gone", await who(x1));
  /* what the app does by itself when it starts, thirty-one days later */
  const all = () => call(cdp, async function(nb){ const out = {}; for (const n of await MarginCore.notesIn(nb)){ const a = await MarginCore.assetsFor(n.id); out[n.id] = [(n.html || "").length, a.length, a.reduce((k, x) => k + ((x.strokes || []).length) + (x.blob ? x.blob.size : 0), 0)].join("/"); } return out; }, fx.nbId);
  await call(cdp, async function(id){ await MarginCore.deleteNote(id); }, P[3]); const stay = await all(), n30 = await call(cdp, async function(){ return MarginCore.purgeExpired(Date.now() + 31 * 86400000); }), after = await all();
  T.eq("after thirty days the deleted page goes, and every other page is as it was", n30 === 1 && Object.keys(stay).length >= 4 && !stay[P[3]] && JSON.stringify(stay) === JSON.stringify(after) && await call(cdp, async function(id){ return !(await MarginCore.getNote(id)); }, P[3]), [n30, stay, after]);

  T.head("storage:");
  T.eq("no stroke was ever stored undefined or with a point that is not a number", broken === 0, broken);
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 700)); }
await tab.close(); T.done();
