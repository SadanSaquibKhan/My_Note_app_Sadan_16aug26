/* Only reading (b218): one tap, and nothing on the page can be written, moved or rubbed out.
   And the lists that are not a notebook (starred, bookmarks) show their pages; the trash says how long.

   Everything is asked of the screen or of storage, so the same questions can be put to an older build
   (b217 has no such switch: it stops at the first question).
   Run: node tests/browser-run.mjs reading */
import { openTab, makeFixture, openNote, penStroke, touchDrag, line, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const SIZES = process.env.MARGIN_W ? [[+process.env.MARGIN_W, +process.env.MARGIN_H]] : [[779, 1244], [1244, 779]];
const mouse = (cdp, type, x, y, o = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !o.buttons ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1, ...o });
const hush = cdp => call(cdp, function(){ if (!document.getElementById("hush")){ const s = document.createElement("style"); s.id = "hush"; s.textContent = ".notice, #favBar, #jumpBar{display:none !important}"; document.head.appendChild(s); } });
const near = async (cdp, w, h) => { await hush(cdp); for (let i = 0; i < 6; i++){ await mouse(cdp, "mouseMoved", w * .62 + i, h * .72 + i, { pointerType: "pen" }); await sleep(30); } await sleep(600); };
const at = (cdp, css) => call(cdp, function(css){ const e = [...document.querySelectorAll(css)].find(e => e.getBoundingClientRect().width); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, css);
const tap = async (cdp, css) => { const p = await at(cdp, css); if (!p) return false; await mouse(cdp, "mouseMoved", p[0], p[1]); await mouse(cdp, "mousePressed", p[0], p[1], { buttons: 1 }); await sleep(30); await mouse(cdp, "mouseReleased", p[0], p[1]); await sleep(350); return true; };
const finger = async (cdp, x, y) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); await sleep(40); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };
const inkN = (cdp, id) => call(cdp, async function(id){ const a = await MarginCore.getPageInk(id); return a ? (a.strokes || []).length : 0; }, id);
const stamp = (cdp, id) => call(cdp, async function(id){ const n = await MarginCore.getNote(id), a = await MarginCore.getPageInk(id); return [n.lastEdited, n.title, (n.html || "").length, JSON.stringify(a && a.strokes || []).length].join("/"); }, id);
const now = cdp => call(cdp, function(){ const b = document.querySelector(".m5readbar"), r = b && b.getBoundingClientRect(), p = document.getElementById("paper"); return { bar: !!r && r.width > 0 && r.top >= 0 && r.bottom <= innerHeight, tools: !!document.getElementById("tool_pen").offsetWidth, top: Math.round(p.getBoundingClientRect().top), scroll: Math.round(p.scrollTop), type: document.getElementById("body").getAttribute("contenteditable"), title: document.getElementById("noteTitle").value, focus: (document.activeElement || {}).id || "", on: document.querySelectorAll("#body figure.on").length, hash: location.hash }; });
const dots = async (cdp, words) => call(cdp, function(words){ const b = [...document.querySelectorAll(".m5top .m5btn")].find(b => b.title === "More"); b.click(); const x = [...document.querySelectorAll("#m5Menu .m5item")].find(x => x.textContent === words); if (x) x.click(); else b.click(); return !!x; }, words);

try {
  for (const [w, h] of SIZES){
    const tab = await openTab({ width: w, height: h, dpr: 1 }), cdp = tab.cdp, name = w > h ? "sideways" : "upright", y = h * .5;
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__errs = []; window.addEventListener("error", e => __errs.push(String(e.message)));` });
    const fx = await makeFixture(cdp, { pages: 5, lines: 8 }), P = fx.pages;
    await call(cdp, async function(a, to){ const C = MarginCore; const blob = await new Promise(r => { const c = document.createElement("canvas"); c.width = 300; c.height = 120; c.getContext("2d").fillRect(0, 0, 300, 120); c.toBlob(r, "image/png"); });
      const im = await C.createImage(a, blob, 300, 120), n = await C.getNote(a); await C.saveNote(a, { starred: true, html: '<p><a class="ilink" data-to="nt:' + to + '" href="#/nb/' + n.notebookId + '/note/' + to + '">the other page</a></p><figure class="imgblock" data-img="' + im.id + '" style="width:40%" contenteditable="false"><img alt=""></figure>' + n.html }); }, P[1].id, P[3].id);
    await openNote(cdp, fx, 1, { immerse: false }); await near(cdp, w, h); await sleep(300);
    const was = await stamp(cdp, P[1].id), ink0 = await inkN(cdp, P[1].id), s0 = await now(cdp);

    T.head(`${name}, only reading:`);
    T.eq("it stands behind the three dots", await dots(cdp, "Only read")); await sleep(500);
    let s = await now(cdp);
    T.eq("one line says so where the tools stood, and the page has not moved", s.bar && !s.tools && s.top === s0.top, [s.bar, s.tools, s0.top, s.top]);
    await near(cdp, w, h); await penStroke(cdp, line(w * .3, y, w * .6, y + 30, 20)); await sleep(1500);
    T.eq("the pen writes nothing", (await inkN(cdp, P[1].id)) === ink0, [ink0, await inkN(cdp, P[1].id)]);
    s = await now(cdp); T.eq("and the pen coming near does not bring the tools back", s.bar && !s.tools);
    await finger(cdp, w * .5, y); await sleep(120); await finger(cdp, w * .5, y); await sleep(700); s = await now(cdp);
    T.eq("two finger taps bring no keyboard", s.type !== "true" && s.focus !== "body", [s.type, s.focus]);
    const im = await at(cdp, "#body figure.imgblock"); if (im){ await mouse(cdp, "mousePressed", im[0], im[1], { buttons: 1 }); for (let i = 1; i < 9; i++) await mouse(cdp, "mouseMoved", im[0] + i * 9, im[1] + i * 7, { buttons: 1 }); await mouse(cdp, "mouseReleased", im[0] + 72, im[1] + 56); await sleep(500); }
    s = await now(cdp); T.eq("a picture cannot be taken hold of", !!im && s.on === 0, [!!im, s.on]);
    const s1 = s.scroll; await touchDrag(cdp, { x: w * .5, y0: h * .8, y1: h * .4, steps: 24 }); await sleep(900); s = await now(cdp);
    T.eq("a finger still scrolls", s.scroll !== s1 || s.hash !== s0.hash, [s1, s.scroll]);
    T.eq("the page is exactly as it was stored", (await stamp(cdp, P[1].id)) === was, [was, await stamp(cdp, P[1].id)]);

    await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${P[2].id}"`); await sleep(1400); s = await now(cdp);
    T.eq("it stays so on the next page", s.bar && !s.tools);
    await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${P[1].id}"`); await sleep(1400);
    await call(cdp, function(){ const a = document.querySelector('#body a[data-to]'); if (a){ a.scrollIntoView({ block: "center" }); a.click(); } }); await sleep(1300); s = await now(cdp);
    T.eq("a link on the page leads on", s.hash.indexOf(P[3].id) > 0, s.hash);

    T.head("only the page on the whole screen, and the way back:");
    await call(cdp, function(){ document.getElementById("immerseBtn").click(); }); await sleep(600); s = await now(cdp);
    T.eq("the line is a small pill at the top", s.bar);
    await tap(cdp, ".m5readbar button"); await sleep(400); await call(cdp, function(){ document.getElementById("immerseOut").click(); const p = document.querySelector(".m5pen"); if (p && p.offsetParent) p.click(); }); await sleep(500); await near(cdp, w, h); s = await now(cdp);      /* (after "only the page" the tools are folded, as before) */
    T.eq("a tap on it, and one can write again", !s.bar && s.tools, [s.bar, s.tools]);
    const n0 = await inkN(cdp, P[3].id); await penStroke(cdp, line(w * .3, y, w * .6, y + 30, 20)); await sleep(1600);
    T.eq("the pen writes", (await inkN(cdp, P[3].id)) === n0 + 1, [n0, await inkN(cdp, P[3].id)]);
    await dots(cdp, "Only read"); await sleep(300); await openNote(cdp, fx, 3, { immerse: false }); await near(cdp, w, h); s = await now(cdp); const n1 = await inkN(cdp, P[3].id); await penStroke(cdp, line(w * .3, y + 60, w * .6, y + 80, 20)); await sleep(1600);
    T.eq("after a restart one can write: it is never remembered", !s.bar && s.tools && (await inkN(cdp, P[3].id)) === n1 + 1, [s.bar, s.tools, n1, await inkN(cdp, P[3].id)]);

    T.head("the other lists:");
    await ev(cdp, `location.hash = "#/starred"`); await sleep(1200); await hush(cdp);
    const t0 = Date.now(); let q; do { await sleep(300); q = await call(cdp, function(){ const r = [...document.querySelectorAll("#noteList button.row")]; return [r.length, r.filter(b => b.querySelector(".pgpic canvas")).length, r.filter(b => b.querySelector(".pgpic")).length]; }); } while (q[1] < Math.min(q[0], 5) && Date.now() - t0 < 8000);
    T.eq("a starred page shows its picture", q[0] >= 1 && q[2] === q[0] && q[1] >= 1, q);
    await call(cdp, async function(id){ await MarginCore.deleteNote(id); }, P[4].id); await ev(cdp, `location.hash = "#/trash"`); await sleep(1200);
    T.eq("the trash says how long a page can still come back", await call(cdp, function(){ return [...document.querySelectorAll("#noteList .rowsub")].some(e => /(30|29) days left/.test(e.textContent)); }));
    const errs = await ev(cdp, `window.__errs || []`); T.eq("no error on the way", errs.length === 0, errs.slice(0, 3));
    await tab.close();
  }
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 500)); }
T.done("reading");
