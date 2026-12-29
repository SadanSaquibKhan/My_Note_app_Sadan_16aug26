/* Words stand where he taps (b233).
   His tenth change, 29 Dec 2026: "when I double tap with the finger, then I should be able to type at that very place … right now the cursor appears
   at the top only", with a picture of a page of handwriting. Looked at here: two taps anywhere, and what is typed stands there; more words above it do
   not push it away; Enter, a list, the page next door, a sheet, near the foot; nothing is left behind where nothing was typed.
   Run: node tests/browser-run.mjs typehere */
import { openTab, openNote as openIt, call, ev, sleep, pinch, kit } from "./_browser.mjs";
/* first everything is saved: Chrome asks before it leaves a page with something unsaved on it */
const openNote = async (...a) => { await sleep(1600); await openIt(...a); };
const T = kit(), H = +process.env.MARGIN_H || 1351, tab = await openTab({ width: +process.env.MARGIN_W || 876, height: H, dpr: 1 }), cdp = tab.cdp;
/* the places were chosen on the tablet held upright; on its side they move up with the lower screen (typing near its foot scrolls the page, as it should) */
const Y = v => Math.round(H > 1100 ? v : v * .56), side = H <= 1100;
const fixture = () => call(cdp, async function(){ const C = MarginCore, nb = await C.createNotebook("__type " + Date.now(), "slate"), sec = (await C.sectionsIn(nb.id))[0], first = (await C.notesIn(nb.id))[0], made = [];
  for (let i = 0; i < 4; i++){ const p = i ? await C.createNote(nb.id, "S1P" + (i + 1), sec.id) : first; await C.saveNote(p.id, { title: "S1P" + (i + 1), sectionId: sec.id, html: i === 1 ? "<p>typed at the top</p><p>second line</p>" : "" }); const k = await C.getPageInk(p.id, { create: true }), s = C.newStroke("pen", "ink", 3); s.pts = [200, 300, .6, 300, 320, .6]; await C.saveAsset(k.id, { strokes: [s] }); made.push({ id: p.id, n: i + 1 }); } return { nbId: nb.id, pages: made }; });
const tap = async (x, y) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }); await sleep(45); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };
const twice = async (x, y) => { await tap(x, y); await sleep(110); await tap(x, y); await sleep(450); };
const write = async t => { await cdp.send("Input.insertText", { text: t }); await sleep(120); };
const enter = async () => { await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" }); await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 }); await sleep(120); };
const where = (word, host = "body") => call(cdp, function(word, host){ const w = document.createTreeWalker(document.getElementById(host), NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())){ const i = n.data.indexOf(word); if (i >= 0){ const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + word.length); const b = r.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), b: Math.round(b.bottom) }; } } return null; }, word, host);
const focus = () => call(cdp, function(){ const a = document.activeElement; return a && a.isContentEditable ? a.id : ""; });
const at = (p, x, y, z = 1.1) => !!p && Math.abs(p.x - x) < 12 * z && y > p.y - 18 * z && y < p.b + 18 * z;
const html = id => call(cdp, async function(id){ return (await MarginCore.getNote(id)).html; }, id);
const pen = () => call(cdp, function(){ const b = [...document.querySelectorAll("#m5Tools .m5btn, #inkTools .m5btn, .m5tools button")].find(b => /Pen|Write/.test(b.title || "")); document.getElementById("tool_pen").click(); return !!b; });
try {
  const fx = await fixture(); await openNote(cdp, fx, 0); await sleep(500);
  T.head("a page with handwriting only:");
  await twice(420, Y(700)); T.eq("the keyboard is asked for", await focus() === "body", await focus());
  await write("resistor"); let p = await where("resistor"); T.eq("the word stands where he tapped", at(p, 420, Y(700)), p);
  await enter(); await write("ten kilo"); const q = await where("ten kilo"); T.eq("Enter: the next line begins under it", q && Math.abs(q.x - p.x) < 3 && q.y > p.y + 20 && q.y < p.y + (side ? 110 : 80), [p, q]);
  await tap(150, Y(420)); await sleep(450); await write("above"); let a = await where("above"); T.eq("one tap goes on somewhere else, also above", at(a, 150, Y(420), side ? 1.8 : 1.1), a);
  const p2 = await where("resistor"); T.eq("and the first word has not moved", p2 && Math.abs(p2.y - p.y) < 2 && Math.abs(p2.x - p.x) < 2, [p, p2]);
  await enter(); await write("more"); if (!side){ await enter(); await write("and more"); }          /* on a low screen there is room for one line only between the two */
  const p3 = await where("resistor"); T.eq("nor with three lines above it", p3 && Math.abs(p3.y - p.y) < 2, [p, p3]);
  await tap(300, Y(1100)); await sleep(400); await tap(500, Y(950)); await sleep(400); await write("end"); await sleep(1500);
  const h = await html(fx.pages[0].id); T.eq("a place that was tapped and left leaves no empty line behind", (h.match(/<p[^>]*><br><\/p>/g) || []).length === 0, h.slice(0, 600));
  await openNote(cdp, fx, 0); await sleep(500); const p4 = await where("resistor"); T.eq("after opening the page again it is where it was", p4 && Math.abs(p4.x - p.x) < 2 && Math.abs(p4.y - p.y) < 2, [p, p4]);
  T.head("on a page with typed words:");
  await openNote(cdp, fx, 1); await sleep(500); await twice(300, Y(900)); await write("free"); p = await where("free"); T.eq("in the blank part", at(p, 300, Y(900), side ? 1.8 : 1.1), p);
  const w = await where("second line"); await tap(w.x + 30, (w.y + w.b) / 2); await sleep(400); await write("X"); T.eq("a tap on words puts the cursor into the words", /secX|seX|secoX|sX|secondX|seconX/.test(await ev(cdp, `document.getElementById("body").textContent`)), await ev(cdp, `document.getElementById("body").textContent`));
  await tap(560, Y(1000)); await sleep(400); await write("- "); await write("point"); p = await where("point"); T.eq("a list begins there as well", p && p.y > Y(1000) - 70 && p.y < Y(1000) + 40 && p.x > 540, p);
  T.head("near the foot, and on the page below:");
  const base = side ? 1 : 0;                              /* on a low screen the place on the page below is near its head: there an empty one is needed */
  await openNote(cdp, fx, base); await sleep(400); await call(cdp, function(){ const p = document.getElementById("paper"), f = document.querySelector("#paper .sheet").getBoundingClientRect().bottom; p.scrollTop += f - innerHeight + (innerHeight > 1100 ? 420 : 380); }); await sleep(500);
  const g = await call(cdp, function(){ return { foot: document.querySelector("#paper .sheet").getBoundingClientRect().bottom, next: document.getElementById("nextPeekPage").getBoundingClientRect().top, hand: document.getElementById("body").dataset.noteId, extra: document.getElementById("body").offsetHeight }; });
  if (g.hand === fx.pages[base].id){ await twice(300, g.foot - 90); await write("foot"); p = await where("foot"); T.eq("a hand's breadth above the foot: it types there, and the page is no longer than before", at(p, 300, g.foot - 90, side ? 1.8 : 1.1) && await ev(cdp, `document.getElementById("body").offsetHeight`) === g.extra, [p, g, await ev(cdp, `document.getElementById("body").offsetHeight`)]);
    await pen(); await sleep(700); await twice(400, g.next + (side ? 160 : 230)); await write("below"); p = await where("below"); const hand = await ev(cdp, `document.getElementById("body").dataset.noteId`); T.eq("on the page below: that page is the one typed on", hand === fx.pages[base + 1].id && at(p, 400, g.next + (side ? 160 : 230), side ? 1.8 : 1.1), [p, hand === fx.pages[base + 1].id, g.next]); }
  else T.eq("(setup) the first page is in hand", false, g);
  /* the page above still fills most of the screen; then one line after the other, until the page has to move with the caret (b244) */
  if (!side){ const f2 = await fixture(); await openNote(cdp, f2, 0); await sleep(400); await call(cdp, function(){ const p = document.getElementById("paper"), f = document.querySelector("#paper .sheet").getBoundingClientRect().bottom; p.scrollTop += f - innerHeight + 330; }); await sleep(700); await pen(); await sleep(700);
    const n0 = await ev(cdp, `document.getElementById("nextPeekPage").getBoundingClientRect().top`), hand0 = await ev(cdp, `document.getElementById("body").dataset.noteId`), hands = []; await twice(400, Math.round(n0 + 120)); await sleep(500);
    for (let i = 1; i <= 14; i++){ await write("word" + i); hands.push(await ev(cdp, `document.getElementById("body").dataset.noteId`)); await sleep(150); await enter(); await sleep(200); } await sleep(1800);
    const h1 = await html(f2.pages[0].id), h2 = await html(f2.pages[1].id), miss = []; for (let i = 1; i <= 14; i++) if (!new RegExp("word" + i + "(?!\\d)").test(h2)) miss.push(i);
    T.eq("typed on the page below while the page above fills the screen: all fourteen lines are on that page", hand0 === f2.pages[0].id && !miss.length && !/word\d/.test(h1), { miss, above: (h1.match(/word\d+/g) || []), hands: hands.map(h => f2.pages.findIndex(p => p.id === h) + 1).join("") }); }
  T.head("on a working sheet, close up:");
  await openNote(cdp, fx, 2); await sleep(400); await ev(cdp, `document.getElementById("pracBtn").click()`); await sleep(1800); const S = await call(cdp, function(){ const r = document.getElementById("pracText").getBoundingClientRect(), p = document.getElementById("pracPaper").getBoundingClientRect(); return { x: r.left + r.width * .5, y: Math.min(p.bottom - 60, r.top + 260) }; });
  await twice(S.x, S.y); await write("sheet"); p = await where("sheet", "pracText"); T.eq("the word stands where he tapped", at(p, S.x, S.y), [p, S]);
  await ev(cdp, `document.getElementById("pracBtn").click()`); await sleep(900); await openNote(cdp, fx, 3); await sleep(500); await pinch(cdp, { cx: 438, cy: Y(600), d0: 150, d1: 270 }); await sleep(900); await twice(430, Y(640)); await write("near"); p = await where("near"); T.eq("zoomed in", at(p, 430, Y(640), side ? 3.2 : 1.9), p);
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
