/* A picture in the hand (b240; his changes 14, 15 and 17): the page stands still while it is pulled, a new one goes where one is looking, it can be
   carried over to the next page, every tool of its bar is in sight, and Undo knows all of it, a crop as well, and goes there.
   Run: node tests/browser-run.mjs picmove */
import { openTab, openNote, call, ev, sleep, penStroke, line, kit } from "./_browser.mjs";
import { writeFileSync, mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, SHOT = process.env.SHOT || "";
const tab = await openTab({ width: W, height: H, dpr: 1, bars: true }), cdp = tab.cdp;
const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
const snap = async n => { if (SHOT) writeFileSync(`${SHOT}/pm_${n}.png`, Buffer.from((await cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64")); };
const errs = () => ev(cdp, `(window.__errs || []).slice(0, 3)`);
await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__errs = []; addEventListener("error", e => __errs.push(e.message)); addEventListener("unhandledrejection", e => __errs.push("promise: " + (e.reason && e.reason.message || e.reason)));` });
/* three pages: a photograph (900 x 600, each corner another colour) in the text of page 1, writing on page 2, page 3 empty */
const fixture = big => call(cdp, async function(big){
  const C = MarginCore, nb = await C.createNotebook("__pm " + Date.now(), "slate"), s1 = (await C.sectionsIn(nb.id))[0], first = (await C.notesIn(nb.id))[0], ids = [first.id];
  for (let k = 2; k <= 3; k++) ids.push((await C.createNote(nb.id, "S1P" + k, s1.id)).id);
  const c = document.createElement("canvas"); c.width = 900; c.height = 600; const g = c.getContext("2d"); g.fillStyle = "#cfe3ff"; g.fillRect(0, 0, 900, 600); [["#c00", 0, 0], ["#0a0", 780, 0], ["#00c", 0, 480], ["#fa0", 780, 480]].forEach(q => { g.fillStyle = q[0]; g.fillRect(q[1], q[2], 120, 120); });
  const a = await C.createImage(ids[0], await new Promise(r => c.toBlob(r, "image/png")), 900, 600);
  await C.saveNote(ids[0], { title: "S1P1", sectionId: s1.id, html: `<figure class="imgblock" data-img="${a.id}" data-pct="${big}" data-align="left" data-ar="1.5"></figure><p>words after it</p><p>more words</p>` });
  await C.saveNote(ids[1], { title: "S1P2", sectionId: s1.id, html: "<p>words on page two</p>" }); await C.saveNote(ids[2], { title: "S1P3", sectionId: s1.id, html: "<p><br></p>" });
  const k = await C.getPageInk(ids[1], { create: true }), st = []; for (let i = 0; i < 5; i++){ const s = C.newStroke("pen", "blue", 3), p = []; for (let j = 0; j < 20; j++) p.push(200 + j * 14, 420 + i * 46 + Math.sin(j) * 9, .5); s.pts = p; st.push(s); } await C.saveAsset(k.id, { strokes: st });
  return { nbId: nb.id, pages: ids.map((id, n) => ({ id, n: n + 1 })) }; }, big);
const open = async (fx, k) => { await openNote(cdp, fx, k, { immerse: false }); await ev(cdp, `if (document.body.dataset.focus !== "1") document.getElementById("focusBtn").click(); 1`); await call(cdp, function(){ const n = document.getElementById("backupNag") || document.querySelector(".nag"); if (n) n.hidden = true; }); await sleep(500); };
const here = () => ev(cdp, `document.getElementById("body").dataset.noteId`), top = () => ev(cdp, `document.getElementById("paper").scrollTop`);
const figs = () => call(cdp, () => [...document.querySelectorAll("#body figure.imgblock")].map(f => { const r = (f.querySelector("img") || f).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, on: f.classList.contains("on"), free: f.dataset.free === "1", pct: +f.dataset.pct, id: f.dataset.img, ar: +f.dataset.ar, cap: f.dataset.cap || "", side: f.dataset.align || "" }; }));
const stored = (fx, k) => call(cdp, async function(id){ const n = await MarginCore.getNote(id), d = document.createElement("div"); d.innerHTML = n.html || ""; return [...d.querySelectorAll("figure.imgblock")].map(f => [f.dataset.img, f.dataset.free === "1" ? "free" : "line", Math.round(+f.dataset.pct * 10) / 10, f.dataset.x ? Math.round(+f.dataset.x) : "", f.dataset.y ? Math.round(+f.dataset.y) : ""].join(" ")); }, fx.pages[k].id);
const asset = id => call(cdp, async function(id){ const a = await MarginCore.getAsset(id); return a ? { w: a.w, h: a.h, size: a.blob.size, orig: a.orig ? a.orig.size : 0, page: a.noteId } : null; }, id);
const mid = f => [(f.l + f.r) / 2, (Math.max(f.t, 160) + Math.min(f.b, H - 20)) / 2], tapAt = async (x, y) => { await touch("touchStart", [{ x, y, id: 1 }]); await sleep(50); await touch("touchEnd", []); await sleep(420); };
const pick = async (k = 0) => { let f = (await figs())[k]; if (!f.on){ const c = mid(f); await tapAt(c[0], c[1]); f = (await figs())[k]; } return f; };
const drag = async (x0, y0, way, end = true, ms = 14) => { await touch("touchStart", [{ x: x0, y: y0, id: 1 }]); await sleep(30); for (const p of way){ await touch("touchMove", [{ x: p[0], y: p[1], id: 1 }]); await sleep(ms); } if (end){ await touch("touchEnd", []); await sleep(500); } };
const press = async id => { const b = await call(cdp, function(id){ const e = document.getElementById(id), r = e.getBoundingClientRect(); return e.disabled || !r.width ? null : [r.left + r.width / 2, r.top + r.height / 2]; }, id); if (!b) return false; await tapAt(b[0], b[1]); await sleep(250); return true; };
const menu = async words => { await press("imgMoreBtn"); const b = await call(cdp, function(w){ const e = [...document.querySelectorAll("#m5Menu button")].find(b => b.textContent.trim() === w), r = e && e.getBoundingClientRect(); return e && !e.disabled ? [r.left + r.width / 2, r.top + r.height / 2] : null; }, words); if (!b) return false; await tapAt(b[0], b[1]); await sleep(450); return true; };
const undo = async () => { const ok = await press("gUndo"); await sleep(900); return ok; }, redo = async () => { const ok = await press("gRedo"); await sleep(900); return ok; };
const near = (a, b, d) => Math.abs(a - b) <= d;
try {
  T.head("its bar:");
  let fx = await fixture(60); await open(fx, 0); let f = await pick(0);
  const bar = await call(cdp, function(){ const b = document.getElementById("imgBar"), r = b.getBoundingClientRect(), k = [...b.querySelectorAll("button")].filter(e => e.offsetWidth).map(e => { const q = e.getBoundingClientRect(); return { t: e.textContent.trim(), in: q.left >= r.left - 1 && q.right <= r.right + 1 && q.top >= r.top - 1 && q.bottom <= r.bottom + 1, cut: e.scrollWidth > e.clientWidth + 1, w: Math.round(q.width) }; }); return { hidden: b.hidden, on: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, slides: b.scrollWidth > b.clientWidth + 1, k }; });
  T.eq("a tap takes it in hand, and all of its tools are in sight, none cut off", f.on && !bar.hidden && bar.on && !bar.slides && bar.k.length === 7 && bar.k.every(q => q.in && !q.cut && q.w >= 40), bar);
  T.eq("what they do is written on them", bar.k.map(q => q.t).join(" ") === "Crop Turn Copy Lock Caption Delete More", bar.k.map(q => q.t)); await snap("bar");

  T.head("pulled smaller, the page stands still:");
  for (const big of [100, 80]){
    fx = await fixture(big); await open(fx, 0); await ev(cdp, `document.getElementById("paper").scrollTop = 170; 1`); await sleep(500); f = await pick(0); const s0 = await top(), x = f.r, y = f.b, way = Array.from({ length: 24 }, (_, i) => [x - 12 * (i + 1), y - 8 * (i + 1)]);
    let far = 0, moved = 0; await touch("touchStart", [{ x, y, id: 1 }]); await sleep(30); for (const p of way){ await touch("touchMove", [{ x: p[0], y: p[1], id: 1 }]); await sleep(30); const q = (await figs())[0]; far = Math.max(far, Math.hypot(q.r - p[0], q.b - p[1])); moved = Math.max(moved, Math.abs(await top() - s0)); } await touch("touchEnd", []); await sleep(400);
    f = (await figs())[0]; T.eq(`${big} % wide: the page does not move, and the corner stays under the finger`, moved < 1 && far < 6 && f.pct < big - 20, { moved, far: Math.round(far), pct: f.pct });
    const b2 = await call(cdp, function(){ const b = document.getElementById("imgBar").getBoundingClientRect(), g = document.querySelector("#body figure.imgblock").getBoundingClientRect(); return [Math.round(b.top - g.bottom), Math.round(g.top - b.bottom)]; });
    T.eq("its bar comes back beside it", (b2[0] >= 0 && b2[0] < 60) || (b2[1] >= 0 && b2[1] < 60), b2);
  }
  await undo(); T.eq("Undo: as large as before", (await figs())[0].pct === 80, (await figs())[0].pct);

  T.head("a new one goes where one is looking:");
  const dir = mkdtempSync(join(tmpdir(), "pm-")), png = join(dir, "photo.png"); writeFileSync(png, Buffer.from(await call(cdp, async function(){ const c = document.createElement("canvas"); c.width = 640; c.height = 480; const g = c.getContext("2d"); g.fillStyle = "#284"; g.fillRect(0, 0, 640, 480); return c.toDataURL("image/png").split(",")[1]; }), "base64"));
  await cdp.send("DOM.enable"); await cdp.send("Page.setInterceptFileChooserDialog", { enabled: true });
  const choose = async () => { const d = await cdp.send("DOM.getDocument", { depth: 0 }), n = await cdp.send("DOM.querySelector", { nodeId: d.root.nodeId, selector: "#imgFile" }); await cdp.send("DOM.setFileInputFiles", { nodeId: n.nodeId, files: [png] }); await sleep(1300); };
  const wish = async () => { await ev(cdp, `document.getElementById("imgFile").click(); 1`); await sleep(120); };
  fx = await fixture(40); await open(fx, 0);
  /* page 2 fills the middle of the screen, page 1 is still the one in hand */
  await call(cdp, function(){ const p = document.getElementById("paper"), n = document.getElementById("nextPeekPage").getBoundingClientRect(), v = p.getBoundingClientRect(); p.scrollTop += n.top - v.top - v.height * .43; }); await sleep(500);
  const was = await here(); await cdp.send("Runtime.evaluate", { expression: `document.getElementById("imgFile").click()`, userGesture: true }); await sleep(120); await choose();
  const h2 = await here(), g2 = await figs(), st2 = await stored(fx, 1), v2 = await call(cdp, function(){ const r = document.getElementById("paper").getBoundingClientRect(); return [r.top, r.bottom]; });
  T.eq("on the page in the middle of the screen, not on the one above", h2 === fx.pages[1].id && g2.length === 1 && st2.length === 1 && (await stored(fx, 0)).length === 1, { was: was === fx.pages[0].id ? 1 : 2, now: h2 === fx.pages[1].id ? 2 : 1, st2 });
  T.eq("all of it in sight, and in the hand", g2.length === 1 && g2[0].on && g2[0].free && g2[0].t >= v2[0] && g2[0].b <= v2[1], [g2, v2]);
  T.eq("it does not lie on the writing", await call(cdp, function(){ const f = document.querySelector("#body figure.imgblock"); if (!f) return false; const r = f.getBoundingClientRect(), p = document.getElementById("paper").getBoundingClientRect(), i = MarginDiag.inkInset || 0, z = MarginDiag.zoom || 1; const b = document.getElementById("body").closest(".sheet").getBoundingClientRect(); return MarginDiag.strokesFull().every(s => { for (let k = 0; k < s.pts.length; k += 3){ const y = b.top + s.pts[k + 1] * z; if (y > r.top && y < r.bottom){ const x = p.left + (MarginDiag.inkInset || 0) + s.pts[k] * z - document.getElementById("paper").scrollLeft; if (x > r.left && x < r.right) return false; } } return true; }); })); await snap("new");
  await undo(); T.eq("Undo takes it out", (await figs()).length === 0 && (await stored(fx, 1)).length === 0); await redo(); T.eq("Redo puts it back", (await figs()).length === 1);
  await open(fx, 0); await ev(cdp, `document.getElementById("mode_type").click(); 1`); await sleep(300); await call(cdp, function(){ const kb = [...document.querySelectorAll("#inkTools button")].find(b => b.getAttribute("data-i") === "keyboard"); if (kb) kb.click(); const p = document.querySelectorAll("#body p")[0], r = document.createRange(); r.selectNodeContents(p); r.collapse(false); document.getElementById("body").focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }); await cdp.send("Input.insertText", { text: " typed" }); await sleep(700);
  await cdp.send("Runtime.evaluate", { expression: `document.getElementById("imgFile").click()`, userGesture: true }); await sleep(100); await choose(); const g3 = await figs(); T.eq("while typing it goes in at the caret, between the lines", g3.length === 2 && !g3[1].free && await call(cdp, function(){ const f = document.querySelectorAll("#body figure.imgblock")[1]; return /typed/.test(f.previousElementSibling ? f.previousElementSibling.textContent : f.parentNode.textContent); }), g3);
  await cdp.send("Page.setInterceptFileChooserDialog", { enabled: false });

  T.head("carried over to the next page:");
  fx = await fixture(40); await open(fx, 0); await call(cdp, function(){ const p = document.getElementById("paper"), n = document.getElementById("nextPeekPage").getBoundingClientRect(), v = p.getBoundingClientRect(); p.scrollTop += n.top - v.top - v.height * .62; }); await sleep(600);
  /* from between the lines: first down into sight, then over the join */
  await ev(cdp, `document.getElementById("paper").scrollTop = 0; 1`); await sleep(400); f = await pick(0); let c = mid(f); const at0 = await stored(fx, 0);
  await touch("touchStart", [{ x: c[0], y: c[1], id: 1 }]); await sleep(40); const foot = await call(cdp, () => document.getElementById("paper").getBoundingClientRect().bottom);
  for (let i = 1; i <= 12; i++){ await touch("touchMove", [{ x: c[0] + 6 * i, y: c[1] + (foot - 22 - c[1]) * i / 12, id: 1 }]); await sleep(16); }
  let hands = new Set(), gone = 0, seen = null; for (let i = 0; i < 200; i++){ await touch("touchMove", [{ x: c[0] + 72 + (i & 1), y: foot - 22, id: 1 }]); await sleep(24); hands.add(await here()); const q = (await figs())[0]; if (!q) gone++; seen = await call(cdp, () => { const n = document.getElementById("nextPeekPage").getBoundingClientRect(), v = document.getElementById("paper").getBoundingClientRect(); return [n.top - v.top, v.height]; }); if (seen[0] < seen[1] * .3) break; }
  T.eq("held near the edge, the page rolls on under it, and no page is turned meanwhile", seen[0] < seen[1] * .4 && hands.size === 1 && gone === 0, { seen, hands: hands.size, gone }); await snap("over");
  const drop = [c[0] + 90, foot - 300]; for (let i = 1; i <= 6; i++){ await touch("touchMove", [{ x: drop[0], y: foot - 22 + (drop[1] - foot + 22) * i / 6, id: 1 }]); await sleep(16); } await sleep(60); const inHand = (await figs())[0]; await touch("touchEnd", []); await sleep(1500);
  const s1 = await stored(fx, 0), s2 = await stored(fx, 1), now = (await figs())[0];
  T.eq("let go there, it belongs to that page, and is no longer on the first", await here() === fx.pages[1].id && s1.length === 0 && s2.length === 1 && s2[0].split(" ")[1] === "free", { s1, s2 }); T.eq("it lies where it was let go, as large as it was, in the hand", !!now && now.on && near(now.l, inHand.l, 3) && near(now.t, inHand.t, 3) && near(now.r - now.l, inHand.r - inHand.l, 3), { inHand, now }); await snap("there");
  T.eq("its record belongs to that page", !!now && (await asset(now.id)).page === fx.pages[1].id && (await asset(now.id)).w === 900, now && await asset(now.id));
  await undo(); await sleep(900); T.eq("one Undo: back on the first page, where it was, and it is gone from the second", await here() === fx.pages[0].id && JSON.stringify(await stored(fx, 0)) === JSON.stringify(at0) && (await stored(fx, 1)).length === 0, [await stored(fx, 0), at0, await stored(fx, 1)]);
  const u1 = await call(cdp, function(){ const f = document.querySelector("#body figure.imgblock"), r = f && f.getBoundingClientRect(), v = document.getElementById("paper").getBoundingClientRect(); return !!r && r.bottom > v.top + 40 && r.top < v.bottom - 40; }); T.eq("and one sees it", u1);
  await redo(); await sleep(900); T.eq("one Redo: on the second page again", await here() === fx.pages[1].id && (await stored(fx, 0)).length === 0 && (await stored(fx, 1)).length === 1, [await stored(fx, 0), await stored(fx, 1)]);

  T.head("crop, turn, and Undo from another page:");
  fx = await fixture(60); await open(fx, 0); f = await pick(0); const a0 = await asset(f.id); await press("imgCrop"); const e = await call(cdp, function(){ const r = document.querySelector('[data-crop="e"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await drag(e[0], e[1], Array.from({ length: 10 }, (_, i) => [e[0] - (f.r - f.l) * .05 * (i + 1), e[1]])); await call(cdp, function(){ [...document.querySelectorAll(".cropbar button")].find(b => b.textContent === "Crop").click(); }); await sleep(900);
  let q = (await figs())[0], a1 = await asset(f.id); T.eq("half of it is left, as large on the page as that half was, in the same place", near(a1.w, 450, 14) && a1.h === 600 && near(q.r - q.l, (f.r - f.l) / 2, 8) && near(q.b - q.t, f.b - f.t, 8) && near(q.l, f.l, 3), { a1, before: f, after: q }); T.eq("the whole picture is kept beside it", a1.orig === a0.size);
  await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${fx.pages[2].id}"; 1`); await sleep(1500); T.eq("(setup) on page 3", await here() === fx.pages[2].id);
  await undo(); await sleep(1100); q = (await figs())[0]; let a2 = await asset(f.id); T.eq("Undo goes to page 1 and gives the whole picture back", await here() === fx.pages[0].id && a2.w === 900 && a2.size === a0.size && !a2.orig && !!q && near(q.pct, 60, .2) && near(q.ar, 1.5, .01), { a2, q });
  await redo(); await sleep(500); a2 = await asset(f.id); q = (await figs())[0]; T.eq("Redo crops it again", near(a2.w, 450, 14) && near(q.r - q.l, (f.r - f.l) / 2, 8), { a2, q });
  await pick(0); await menu("The whole picture again"); a2 = await asset(f.id); q = (await figs())[0]; T.eq("The whole picture again: all of it, in its own shape", a2.w === 900 && a2.h === 600 && near((q.r - q.l) / (q.b - q.t), 1.5, .03), { a2, q });
  await pick(0); f = (await figs())[0]; await press("imgTurn"); await sleep(500); q = (await figs())[0]; a2 = await asset(f.id); T.eq("a quarter turn: standing now, no larger and no smaller", a2.w === 600 && a2.h === 900 && near(q.r - q.l, f.b - f.t, 6) && near(q.b - q.t, f.r - f.l, 8), { a2, f, q }); await snap("turn");
  T.eq("turned to the right: what was at the top left is at the top right", await call(cdp, async function(id){ const a = await MarginCore.getAsset(id), im = await createImageBitmap(a.blob), c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0); const p = g.getImageData(c.width - 40, 40, 1, 1).data; return p[0] > 150 && p[1] < 60 && p[2] < 60; }, f.id));
  await undo(); a2 = await asset(f.id); T.eq("Undo turns it back", a2.w === 900 && a2.h === 600, a2);

  T.head("lock, copy, second one, caption, delete:");
  f = await pick(0); await press("imgLock"); const lk = await call(cdp, () => [document.getElementById("imgLock").textContent, document.querySelectorAll(".imggrip").length, document.getElementById("imgCrop").disabled]); c = mid((await figs())[0]); const p0 = JSON.stringify(await stored(fx, 0)); await drag(c[0], c[1], line(c[0], c[1], c[0] + 60, c[1] + 90, 8)); T.eq("locked: the finger moves nothing, and the way back is written on the bar", lk[0] === "Unlock" && lk[1] === 0 && lk[2] && JSON.stringify(await stored(fx, 0)) === p0, [lk, p0, await stored(fx, 0)]);
  await pick(0); if (await ev(cdp, `document.getElementById("imgLock").textContent`) === "Unlock") await press("imgLock"); await pick(0); T.eq("A second one beside it", await menu("A second one beside it") && (await figs()).length === 2 && (await figs())[1].on, await figs()); await undo(); T.eq("Undo: one again", (await figs()).length === 1);
  await call(cdp, function(){ window.prompt = () => "Fig. 1"; }); await pick(0); await press("imgCaption"); T.eq("a caption", (await figs())[0].cap === "Fig. 1"); await undo(); T.eq("is one step for Undo", (await figs())[0].cap === "" && (await figs()).length === 1, await figs());
  await pick(0); await press("imgCopy"); await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${fx.pages[2].id}"; 1`); await sleep(1400); await touch("touchStart", [{ x: W * .5, y: H * .5, id: 1 }]); await sleep(1000); await touch("touchEnd", []); await sleep(200); const paste = await call(cdp, function(){ const b = [...document.querySelectorAll("#holdMenu button")].find(b => /^Paste/.test(b.textContent)); if (!b) return false; b.click(); return true; }); await sleep(1200);
  T.eq("copied on page 1, pasted on page 3", paste && (await stored(fx, 2)).length === 1 && (await stored(fx, 0)).length === 1, [paste, await stored(fx, 2)]);
  await open(fx, 0); await pick(0); await press("imgRemove"); T.eq("Delete", (await figs()).length === 0); await undo(); T.eq("Undo brings it back", (await figs()).length === 1);
  T.eq("no error was thrown", (await errs()).length === 0, await errs());
} catch (e) { T.eq("the test runs through", false, String(e && e.stack || e).slice(0, 500)); }
const bad = T.done(); await tab.close(); process.exit(bad ? 1 : 0);
