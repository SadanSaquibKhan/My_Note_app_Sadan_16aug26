/* The keyboard comes when he asks for it, and never by itself (P054, said three times: after a picture was put in or tapped, in
   the working area too, and when scrolling into the next page). A keyboard comes up on the tablet as soon as something that can be
   typed in has the focus; so that is what is looked at, after everything that ever raised it.
   Run: node tests/browser-run.mjs keyboard */
import { openTab, openNote, makeFixture, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: +process.env.MARGIN_W || 876, height: +process.env.MARGIN_H || 1351, dpr: 1, bars: true }), cdp = tab.cdp;
await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
const tap = async (x, y, wait = 450) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }); await sleep(50); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(wait); };
const penDot = async (x, y) => { const m = (type, b) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: b ? "left" : "none", buttons: b ? 1 : 0, clickCount: type === "mouseMoved" ? 0 : 1, pointerType: "pen", force: .5 }); await m("mouseMoved", 0); await m("mousePressed", 1); await sleep(40); await m("mouseReleased", 1); await sleep(400); };
const keys = () => call(cdp, function(){ const a = document.activeElement; return !!a && (a.isContentEditable || /^(INPUT|TEXTAREA)$/.test(a.tagName)) ? (a.id || a.tagName) : ""; });
const none = async what => { const k = await keys(); T.eq(what, k === "", k); };
const mid = (id, fx, fy) => call(cdp, function(id, fx, fy){ const r = document.getElementById(id).getBoundingClientRect(); return { x: r.left + r.width * fx, y: r.top + r.height * fy }; }, id, fx, fy);
const put = async () => { await call(cdp, async function(){ const cv = document.createElement("canvas"); cv.width = 300; cv.height = 180; const g = cv.getContext("2d"); g.fillStyle = "#c33"; g.fillRect(0, 0, 300, 180); const b = await new Promise(r => cv.toBlob(r, "image/png")), i = document.getElementById("imgFile"), d = new DataTransfer(); d.items.add(new File([b], "p.png", { type: "image/png" })); i.files = d.files; i.dispatchEvent(new Event("change")); }); await sleep(1400); };
const figure = host => call(cdp, function(host){ const f = document.querySelector(host + " figure.imgblock"); if (!f) return null; f.scrollIntoView({ block: "center" }); const r = f.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, host);
try {
  const fx = await makeFixture(cdp, { pages: 3, lines: 14 });
  await openNote(cdp, fx, 1, { immerse: false }); await sleep(600);
  T.head("on a page:");
  const P = await mid("paper", .6, .4);
  await none("a page just opened");
  await penDot(P.x, P.y); await tap(P.x, P.y); await none("a finger on typed words, after the pen");
  await put(); let f = await figure("#body"); T.eq("(a picture is there)", !!f); await none("a picture put in");
  if (f) await tap(f.x, f.y); await none("the picture tapped"); await tap(P.x, P.y); await none("and a tap beside it");
  for (let i = 0; i < 40; i++){ await call(cdp, () => { document.getElementById("paper").scrollTop += 60; }); await sleep(20); } await sleep(600); await none("scrolled into the next page");
  T.head("on a working sheet:");
  await ev(cdp, `document.getElementById("pracBtn").click()`); await sleep(1800); const S = await mid("pracPaper", .5, .5);
  await none("a sheet just opened"); await penDot(S.x, S.y); await tap(S.x, S.y + 40); await tap(S.x, S.y + 80); await none("a finger on it, twice, after the pen");
  await put(); f = await figure("#pracText"); T.eq("(a picture is there)", !!f); await none("a picture put in");
  if (f) await tap(f.x, f.y); await none("the picture tapped"); await tap(S.x, S.y + 120); await none("and a tap beside it");
  await ev(cdp, `document.getElementById("pracBtn").click()`); await sleep(900);
  T.head("and when he asks for it:");
  await call(cdp, function(){ const b = [...document.querySelectorAll("#inkTools .m5btn")].find(b => b.title === "Type"); if (b) b.click(); }); await sleep(500);
  const Q = await mid("paper", .6, .4); await tap(Q.x, Q.y); T.eq("\u201cType\u201d, then a tap on the page: it is there", (await keys()) === "body", await keys());
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e)); }
await tab.close();
T.done();
