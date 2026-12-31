/* Without a pen (point 14 of the night plan, B6 in NEXT.md; 31 Dec 2026).

   "Finger too" and "Pen and mouse" stood in Settings and did nothing: since the new writing screen only a pen could draw. A phone, or a
   laptop without a pen, could draw nothing at all, and nothing said why. Now the finger or the mouse draws where somebody has chosen it on
   that very device; it is offered once, on a device that never saw a pen; and on the tablet nothing is different.
   Run: node tests/browser-run.mjs hand        also at --size=390x844x3 (a phone) and 1366x768x1 (a laptop) */
import { openTab, makeFixture, openNote, paperBox, penStroke, line, touchDrag, pinch, call, ev, sleep, waitFor, kit } from "./_browser.mjs";
import { writeFileSync } from "node:fs";
const T = kit(), tab = await openTab({ bars: true }), cdp = tab.cdp;
const ink = id => call(cdp, async id => { const a = await MarginCore.getPageInk(id); return a ? a.strokes.length : 0; }, id);
const rect = s => call(cdp, function(s){ const e = [...document.querySelectorAll(s)].find(x => x.getBoundingClientRect().width); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, s);
const tap = async s => { const p = await rect(s); if (!p) return false; await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...p, id: 1 }] }); await sleep(40); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(350); return true; };
const click = async s => { const p = await rect(s); if (!p) return false; for (const type of ["mousePressed", "mouseReleased"]) await cdp.send("Input.dispatchMouseEvent", { type, ...p, button: "left", buttons: type === "mousePressed" ? 1 : 0, clickCount: 1 }); await sleep(350); return true; };
const mouse = async pts => { await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: pts[0][0], y: pts[0][1] }); await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: pts[0][0], y: pts[0][1], button: "left", buttons: 1, clickCount: 1 }); for (const [x, y] of pts.slice(1)) { await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "left", buttons: 1 }); await sleep(10); } const [x, y] = pts[pts.length - 1]; await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 }); };
const asked = () => ev(cdp, `document.getElementById("notice").hidden ? "" : document.getElementById("noticeText").textContent`), more = async (id, n, ms = 4000) => { const t = Date.now(); let k; do { await sleep(150); k = await ink(id); } while (k <= n && Date.now() - t < ms); return k; };
const fresh = () => ev(cdp, `(["margin-draws", "margin-pen-seen"].forEach(k => localStorage.removeItem(k)), true)`);
const bar = () => ev(cdp, `!document.getElementById("backupBar").hidden`);
try {
  T.head("the first minute, with nothing in the app yet:");
  /* the kit gives every tab a backup ten days old (lane A); somebody who has just come has none */
  await ev(cdp, `MarginCore.setMeta("lastBackup", 0).then(() => { document.getElementById("backupBar").hidden = true; return 1; })`); await cdp.send("Page.reload"); await sleep(1500);
  await ev(cdp, `location.hash = "#/"`); await sleep(2500); T.eq("no red line asks for a backup of nothing", !(await bar()));
  const day = await call(cdp, async function(){ const C = MarginCore, nb = await C.createNotebook("Yesterday", "teal"), n = (await C.notesIn(nb.id))[0]; await C.modify("notes", n.id, x => Object.assign(x, { createdAt: Date.now() - 2 * 864e5 })); return { nbId: nb.id, pages: [{ id: n.id }] }; });
  await openNote(cdp, day, 0, { immerse: false }); await waitFor(cdp, `!document.getElementById("backupBar").hidden`, "the reminder", 6000).catch(() => {}); T.eq("with a page from yesterday it does", await bar());
  const small = await ev(cdp, "Math.min(innerWidth, innerHeight) < 600"), up = await call(cdp, () => ["favBar", "jumpBar", "favDot", "jumpDot"].map(i => { const e = document.getElementById(i); return !!(e && e.getBoundingClientRect().width); }));
  T.eq(small ? "on a phone the two floating bars begin as two small buttons" : "the floating bars are up", small ? !up[0] && !up[1] && up[2] && up[3] : up[1] && !up[3], up);
  await call(cdp, async nb => { await MarginCore.deleteNotebook(nb); await MarginCore.emptyTrash(); }, day.nbId);
  const fx = await makeFixture(cdp, { pages: 2, lines: 8 }); await fresh(); await openNote(cdp, fx, 0, { immerse: false }); await ev(cdp, `(document.getElementById("backupBar").hidden = true)`);
  const id = fx.pages[0].id; let b, X, X2, Y; 
  const where = async () => { b = await paperBox(cdp); X = b.l + b.w * .42; X2 = b.l + b.w * .7; Y = b.t + b.h * (b.h > 900 ? .36 : .62);      };      /* on a tall screen the next page begins below the middle; the lists beside the page fold when somebody writes: asked anew each time */
  await where();
  const draw = async () => { await where(); return touchDrag(cdp, { x: X, x1: X + 40, y0: Y, y1: Y - 90, steps: 14 }); }, top = async () => (await paperBox(cdp)).st;

  T.head("nothing chosen: as ever, the finger moves the page and only a pen writes:");
  let n = await ink(id), s = await top(); await draw(); await sleep(1500);
  T.eq("one finger scrolls and writes nothing", (await ink(id)) === n && Math.abs((await top()) - s) > 20, [n, await ink(id), s, await top()]);
  await where(); await mouse(line(X, Y, X2, Y - 40, 10)); await sleep(1200); T.eq("the mouse writes nothing", (await ink(id)) === n);

  T.eq("where there is handwriting already nobody asks", !(await asked()), await asked());

  { const typed = await call(cdp, async function(){ const C = MarginCore, nb = await C.createNotebook("Typed", "teal"), n = (await C.notesIn(nb.id))[0]; await C.saveNote(n.id, { html: "<p>only typed words here</p>" }); return { nbId: nb.id, pages: [{ id: n.id }] }; }); await openNote(cdp, typed, 0, { immerse: false }); await draw(); await sleep(500); T.eq("nor on a page with words, where a finger scrolls", !(await asked()), await asked()); }

  T.head("a finger that draws over an empty page, where no pen was ever seen:");
  const blank = await call(cdp, async nb => (await MarginCore.createNotebook("Empty", "teal")).id, fx.nbId), bid = await call(cdp, async nb => (await MarginCore.notesIn(nb))[0].id, blank), empty = { nbId: blank, pages: [{ id: bid }] };
  await openNote(cdp, empty, 0, { immerse: false }); await ev(cdp, `(document.getElementById("backupBar").hidden = true)`); await sleep(400); await draw(); await sleep(500); const q = await asked(); T.eq("it is offered, in one plain sentence", /one finger can draw, and two fingers move the page/.test(q), q);
  if (process.env.MARGIN_SHOT) writeFileSync(process.env.MARGIN_SHOT, Buffer.from((await cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64"));
  await tap("#noticeOk"); T.eq("the message is gone", !(await asked())); await openNote(cdp, fx, 0, { immerse: false }); await ev(cdp, `(document.getElementById("backupBar").hidden = true)`);
  n = await ink(id); s = await top(); await draw(); let k = await more(id, n); T.eq("one finger draws a line now, and the page stands still", k === n + 1 && (await top()) === s, [n, k, s, await top()]);
  const pts = await call(cdp, async id => { const a = await MarginCore.getPageInk(id); const p = a.strokes[a.strokes.length - 1].pts; return Math.round(Math.hypot(p[p.length - 3] - p[0], p[p.length - 2] - p[1])); }, id); T.eq("a whole line, not a dot", pts > 60, pts);
  n = k; s = await top(); await where(); await pinch(cdp, { cx: b.l + b.w * .5, cy: Y, d0: 120, d1: 120, dy: s > 60 ? 160 : -160 }); await sleep(1400);
  T.eq("two fingers move the page and leave no mark on it", (await ink(id)) === n && Math.abs((await top()) - s) > 60, [n, await ink(id), s, await top()]);

  T.head("typing, rubbing out, closing the app:");
  await tap("#inkTools button[aria-label=Type]"); n = await ink(id); await draw(); await sleep(1300); T.eq("while he types the finger scrolls, as ever", (await ink(id)) === n, [n, await ink(id)]);
  await openNote(cdp, fx, 0, { immerse: false }); await ev(cdp, `(document.getElementById("backupBar").hidden = true)`); n = await ink(id); await draw(); k = await more(id, n); T.eq("after a restart the finger still draws", k === n + 1, [n, k]);
  await tap("#tool_eraser"); n = k; const e0 = await paperBox(cdp); await where(); await touchDrag(cdp, { x: X + (X2 - X) * .5, y0: Y - 90, y1: Y + 60, steps: 20 }); await sleep(1500); T.eq("the eraser follows the finger too", (await ink(id)) < n, [n, await ink(id), e0.st]);
  T.eq("the choice stays on this device: nothing for the other ones is written", (await call(cdp, () => MarginCore.getMeta("inkInput", null))) !== "any" && (await ev(cdp, `localStorage.getItem("margin-draws")`)) === "any");

  T.head("and with a pen beside it:");
  await tap("#tool_pen"); n = await ink(id); await where(); await penStroke(cdp, line(X, Y - 160, X2, Y - 150, 12)); k = await more(id, n); T.eq("(the pen writes)", k === n + 1, [n, k]);
  await touchDrag(cdp, { x: X2, y0: Y - 140, y1: Y - 110, steps: 8 }); await sleep(1300); T.eq("the hand that comes to rest beside the pen writes nothing", (await ink(id)) === k, [k, await ink(id)]);

  T.head("a device that knows a pen, and one with a mouse:");
  await fresh(); await ev(cdp, `localStorage.setItem("margin-pen-seen", "1")`); await openNote(cdp, empty, 0, { immerse: false }); await draw(); await sleep(500); T.eq("on the tablet nobody asks", !(await asked()), await asked());
  await fresh(); await openNote(cdp, empty, 0, { immerse: false }); await ev(cdp, `(document.getElementById("backupBar").hidden = true)`); await where(); await mouse(line(X, Y, X2, Y - 40, 10)); await sleep(500); T.eq("the mouse is asked for by its name", /Shall the mouse draw too/.test(await asked()), await asked());
  await click("#noticeNo"); await where(); await mouse(line(X, Y, X2, Y - 40, 10)); await sleep(500); T.eq("No is remembered", !(await asked()), await asked());
  await openNote(cdp, fx, 0, { immerse: false }); await ev(cdp, `(document.getElementById("backupBar").hidden = true)`);
  await call(cdp, function(){ const e = document.getElementById("setInput"); e.value = "penmouse"; e.dispatchEvent(new Event("change")); }); await sleep(200); n = await ink(id); await where(); await mouse(line(X, Y, X2, Y - 40, 12)); k = await more(id, n); T.eq("chosen in Settings: the mouse draws", k === n + 1, [n, k]);
  s = await top(); await draw(); await sleep(1200); T.eq("and the finger still moves the page", (await ink(id)) === k && (await top()) !== s, [k, await ink(id)]);
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 500)); }
finally { await tab.close(); T.done(); }
