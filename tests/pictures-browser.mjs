/* Pictures under the finger (b228): a rest opens the picture's own menu, a corner stays under the finger,
   nothing stays in the hand after an interruption, and Undo knows what was done to a picture.
   Run: node tests/browser-run.mjs pictures */
import { openTab, openNote, call, ev, sleep, touchDrag, kit, waitFor } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: 876, height: 1300, dpr: 1 }), cdp = tab.cdp;
const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
/* looked at while the finger still rests: this Chrome makes a click of the lift, which a tablet does not after a long touch, and it would fall on the menu */
const hold = async (x, y, ms = 950) => { await touch("touchStart", [{ x, y, id: 1 }]); await sleep(ms); const m = await menus(); await ev(cdp, `["holdMenu", "imgMenu"].forEach(id => { document.getElementById(id).hidden = true; })`); await touch("touchEnd", []); await sleep(200); return m; };
const tap = async (x, y) => { await touch("touchStart", [{ x, y, id: 1 }]); await sleep(60); await touch("touchEnd", []); await sleep(250); };
const fig = k => call(cdp, function(k){ const f = document.querySelector(`#body figure[data-k="${k}"]`); if (!f) return null; const r = f.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2, on: f.classList.contains("on"), pct: Number(f.getAttribute("data-pct")), x: f.getAttribute("data-x"), y: f.getAttribute("data-y"), lock: f.getAttribute("data-lock") }; }, k);
/* on a tablet on its side the lower ones are out of sight: brought into it first */
const see = async k => { await call(cdp, function(k){ const p = document.getElementById("paper"), r = p.getBoundingClientRect(), f = document.querySelector(`#body figure[data-k="${k}"]`).getBoundingClientRect(); if (f.top < r.top + 70 || f.bottom > r.bottom - 70) p.scrollTop += f.top - r.top - Math.max(80, (r.height - f.height) / 2); }, k); await sleep(450); return fig(k); };
const menus = () => call(cdp, () => ({ page: !document.getElementById("holdMenu").hidden, pic: !document.getElementById("imgMenu").hidden }));
const away = async () => { await ev(cdp, `document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))`); await sleep(80); };
const undo = async () => { await ev(cdp, `(() => { const b = document.getElementById("gUndo"), o = { bubbles: true, pointerId: 7 }; b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); })()`); await sleep(500); }, redo = async () => { await ev(cdp, `document.getElementById("gRedo").click()`); await sleep(500); };
const st = () => ev(cdp, `document.getElementById("paper").scrollTop`);
const near = (a, b, d = 4) => Math.abs(a - b) <= d;
/* Undo shows the place, and may move the page a little for that: on the page it has to stand where it stood */
const top = () => ev(cdp, `document.getElementById("body").getBoundingClientRect().top`);
try {
  const fx = await call(cdp, async function(){
    const C = MarginCore, nb = await C.createNotebook("__pictures " + Date.now(), "slate"), n = (await C.notesIn(nb.id))[0];
    const pic = async (w, h, c) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d"); g.fillStyle = c; g.fillRect(0, 0, w, h); return C.createImage(n.id, await new Promise(r => cv.toBlob(r, "image/png")), w, h); };
    const a = await pic(400, 200, "#c33"), b = await pic(400, 200, "#3a3"), c = await pic(300, 300, "#33c"), d = await pic(800, 300, "#ccc");
    const f = (a, k, pct, more, ar) => `<figure class="imgblock" contenteditable="false" data-k="${k}" data-img="${a.id}" data-pct="${pct}" data-ar="${ar}" ${more || ""}></figure>`;
    await C.saveNote(n.id, { title: "S1P1", html: `<p>first line</p>${f(a, "left", 40, 'data-align="left"', 2)}<p>second line</p>${f(b, "mid", 40, 'data-align="center"', 2)}<p>third line</p>${f(c, "free", 30, 'data-align="left" data-free="1" data-x="50" data-y="700"', 1)}${f(d, "pdf", 60, 'data-align="left" data-pdfpage="1"', 2.6667)}<p>last line</p>` });
    return { nbId: nb.id, pages: [{ id: n.id, n: 1 }] };
  });
  await openNote(cdp, fx, 0, { immerse: false, settle: 1200 });
  if (await ev(cdp, `document.getElementById("paper").getBoundingClientRect().left > 100`)){ await ev(cdp, `document.querySelector(".m5side") && document.querySelector(".m5side").click()`); await sleep(500); }
  await call(cdp, function(){ const p = document.getElementById("paper"), f = document.querySelector('#body figure[data-k="left"]').getBoundingClientRect(); p.scrollTop += f.top - p.getBoundingClientRect().top - 120; }); await sleep(400);

  T.head("a finger resting on a picture:");
  let f = await fig("left"), m = await hold(f.cx, f.cy);
  T.eq("not picked up before: its own menu, not the page's", m.pic && !m.page, m); await away();
  T.eq("and it is picked up", (await fig("left")).on);
  f = await fig("left"); m = await hold(f.cx, f.cy);
  T.eq("picked up before: only its own menu", m.pic && !m.page, m); await away();
  await tap((await fig("left")).r + 60, (await fig("left")).cy); f = await fig("left"); await tap(f.cx, f.cy); m = await menus();
  T.eq("a short tap picks it up and opens nothing", (await fig("left")).on && !m.pic && !m.page && await ev(cdp, `!document.querySelector(".viewer") || document.querySelector(".viewer").hidden`), m);

  T.head("moving and sizing:");
  const s0 = await st(); f = await fig("left"); const t0 = await top();
  await touchDrag(cdp, { x: f.cx, y0: f.cy, x1: f.cx + 90, y1: f.cy + 60, steps: 20, stepMs: 12 }); await sleep(300);
  let g = await fig("left"); T.eq("it goes where the finger goes", near(g.l - f.l, 90, 10) && near(g.t - f.t, 60, 10), [g.l - f.l, g.t - f.t]);
  T.eq("and the page does not scroll meanwhile", near(await st(), s0, 1));
  await undo(); let h = await fig("left"), t1 = await top(); T.eq("Undo puts it back", h && near(h.l, f.l) && near(h.t - t1, f.t - t0), [h && h.l - f.l, h && h.t - t1 - f.t + t0]);
  T.eq("and leaves the words alone", await ev(cdp, `/first line/.test(document.getElementById("body").innerText) && /last line/.test(document.getElementById("body").innerText)`));
  await redo(); h = await fig("left"); t1 = await top(); T.eq("Redo moves it again", h && near(h.l, g.l) && near(h.t - t1, g.t - t0), [h.l - g.l, h.t - t1 - g.t + t0]); await undo();
  f = await fig("left"); await tap(f.cx, f.cy); f = await fig("left");
  await touchDrag(cdp, { x: f.r, y0: f.b, x1: f.r + 80, y1: f.b + 40, steps: 20, stepMs: 12 }); await sleep(300); g = await fig("left");
  T.eq("the lower right corner stays under the finger (" + Math.round(g.r - f.r) + " for 80)", near(g.r - f.r, 80, 10) && near(g.l, f.l, 2), g.r - f.r);
  await undo(); h = await fig("left"); T.eq("Undo gives it its size back", h && near(h.r - h.l, f.r - f.l, 2), h && h.pct);
  f = await see("mid"); await tap(f.cx, f.cy); f = await fig("mid"); await touchDrag(cdp, { x: f.r, y0: f.b, x1: f.r + 60, y1: f.b + 30, steps: 20, stepMs: 12 }); await sleep(300); g = await fig("mid");
  { const w = (f.r - f.l) / 2, h = f.b - f.t, best = (60 * w + 30 * h) / (w * w + h * h) * w; T.eq("one in the middle grows to both sides alike, its corner as near to the finger as its shape allows (b237)", near(g.r - f.r, best, 6) && near(f.l - g.l, best, 6), [g.r - f.r, f.l - g.l, best]); } await undo();
  f = await see("free"); await tap(f.cx, f.cy); f = await fig("free"); await touchDrag(cdp, { x: f.l, y0: f.t, x1: f.l - 60, y1: f.t - 60, steps: 20, stepMs: 12 }); await sleep(300); g = await fig("free");
  T.eq("a placed one by its upper left corner: that corner follows, the opposite one stays", near(f.l - g.l, 60, 10) && near(g.r, f.r, 4) && near(g.b, f.b, 5), [f.l - g.l, g.r - f.r, g.b - f.b]); await undo();

  T.head("interrupted:");
  f = await see("free"); await tap(f.cx, f.cy); f = await fig("free");
  await touch("touchStart", [{ x: f.cx, y: f.cy, id: 1 }]); for (let i = 1; i <= 8; i++){ await touch("touchMove", [{ x: f.cx - i * 5, y: f.cy, id: 1 }]); await sleep(12); } await touch("touchCancel", []); await sleep(250);
  g = await fig("free"); for (let i = 0; i < 8; i++){ await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 200 + i * 20, y: 500 + i * 10, pointerType: "pen" }); await sleep(15); } await sleep(150);
  h = await fig("free"); T.eq("a pen passing by afterwards does not carry it off", near(h.l, g.l, 1) && near(h.t, g.t, 1), [h.l - g.l, h.t - g.t]);
  T.eq("where the finger had brought it is kept", near(f.l - h.l, 40, 10), f.l - h.l);

  T.head("never out of reach:");
  await call(cdp, function(){ const p = document.getElementById("paper"), b = document.getElementById("body").getBoundingClientRect(), r = p.getBoundingClientRect(); p.scrollTop += b.bottom - r.bottom + 60; }); await sleep(500);
  if (await ev(cdp, `document.querySelector('#body figure[data-k="free"]').getBoundingClientRect().bottom < document.getElementById("paper").getBoundingClientRect().top + 40`)) await call(cdp, function(){ const f = document.querySelector('#body figure[data-k="free"]'), z = window.MarginDiag.zoom().z, b = document.getElementById("body").getBoundingClientRect(); f.setAttribute("data-y", Math.round(b.height / z - 420)); f.style.top = Math.round(b.height / z - 420) + "px"; });
  await sleep(200); f = await fig("free"); await tap(f.cx, f.cy); f = await fig("free"); const bb = await call(cdp, () => { const b = document.getElementById("body").getBoundingClientRect(), p = document.getElementById("paper").getBoundingClientRect(); return { b: b.bottom, p: p.bottom }; });
  await touchDrag(cdp, { x: f.cx, y0: f.cy, x1: f.cx, y1: Math.min(bb.p - 6, f.cy + 900), steps: 24, stepMs: 12 }); await sleep(300); g = await fig("free");
  const b2 = await ev(cdp, `document.getElementById("body").getBoundingClientRect().bottom`); T.eq("dragged past the foot it stays on the page", g.t < b2 - 20, [g.t, b2]);

  T.head("a file on the page:");
  await call(cdp, async function(){ const i = document.getElementById("anyFile"), d = new DataTransfer(); d.items.add(new File(["%PDF-1.4 test"], "notes.pdf", { type: "application/pdf" })); i.files = d.files; i.dispatchEvent(new Event("change")); }); await sleep(900);
  await call(cdp, function(){ const b = [...document.querySelectorAll("dialog[open] button")].find(b => /As an icon on this page/.test(b.textContent)); if (b) b.click(); }); await sleep(900);      /* a PDF is asked about first (b241) */
  T.eq("(it is there)", await ev(cdp, `document.querySelectorAll("#body .filechip").length`) === 1);
  await undo(); T.eq("Undo takes it off again", await ev(cdp, `document.querySelectorAll("#body .filechip").length`) === 0);
  await redo(); T.eq("Redo brings it back", await ev(cdp, `document.querySelectorAll("#body .filechip").length`) === 1);

  T.head("a page of a PDF is the page:");
  await call(cdp, function(){ const p = document.getElementById("paper"), f = document.querySelector('#body figure[data-k="pdf"]').getBoundingClientRect(); p.scrollTop += f.top - p.getBoundingClientRect().top - 150; }); await sleep(400);
  f = await see("pdf"); m = await hold(f.l + (f.r - f.l) * .4, f.cy); T.eq("a rest on it opens the page's menu", m.page && !m.pic, m); await away();
  T.eq("all four pictures are still there, once each", await ev(cdp, `["left","mid","free","pdf"].every(k => document.querySelectorAll('#body figure[data-k="' + k + '"]').length === 1)`));
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e)); }
await tab.close();
T.done();
