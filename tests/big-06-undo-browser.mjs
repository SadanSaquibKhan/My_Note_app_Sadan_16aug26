/* What the lasso and "find and replace" take away can be had back (big reading 06, findings 8 and 9).
   On a working sheet the lasso took typed words out and put copied ones in without a step for Undo: gone and stored so. "All" in find and
   replace did the same on every page. Run: node tests/all.mjs big-06-undo */
import { openTab, makeFixture, openNote, penStroke, line, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 876, height: 1300, dpr: 1 }), cdp = tab.cdp;
/* Undo acts on the press and Redo on the click: a real tap is both */
const click = async id => { await ev(cdp, `(() => { const b = document.getElementById(${JSON.stringify(id)}), o = { bubbles: true, cancelable: true, pointerId: 7, pointerType: "mouse", button: 0 };
  if (b.id === "gUndo"){ b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); } b.click(); return true; })()`); await sleep(350); };
const words = host => call(cdp, function(host){ return [...document.getElementById(host).querySelectorAll("p[data-lm]")].map(p => p.textContent).join("|"); }, host);
const sheet = id => call(cdp, async function(id){ const r = (await MarginCore.practicesFor(id))[0], k = await MarginCore.workInk(r.id), d = document.createElement("div"); d.innerHTML = r.html || "";
  return { n: (k.strokes || []).length, words: [...d.querySelectorAll("p[data-lm]")].map(p => p.textContent).join("|") }; }, id);
/* a box round the first line and what is written on it */
const box = async host => {
  await click("tool_lasso");
  const where = () => call(cdp, function(host){ const p = document.getElementById(host).querySelector("p[data-lm]"), g = document.createRange(); g.selectNodeContents(p); const r = g.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, host);
  let r = await where();
  /* the pen comes near before it touches: that is when the lists fold and the page takes its place */
  const near = (x, y) => cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, pointerType: "pen" });
  await near(r[0] + 200, r[1] + 60); await sleep(150); await near(r[0] + 204, r[1] + 62); await sleep(800); r = await where();
  await penStroke(cdp, line(r[0] - 8, r[1] - 3, r[2] + 12, r[3] + 1, 24), { stepMs: 10 }); await sleep(600);
  T.eq("(setup) the box caught something", await ev(cdp, `!document.getElementById("lassoBar").hidden`)); };
try {
  const fx = await makeFixture(cdp, { pages: 2, lines: 6 }), P = fx.pages;
  await call(cdp, async function(ids){ const C = MarginCore; for (const id of ids){ const a = await C.getPageInk(id, { create: true }); await C.saveAsset(a.id, { strokes: [] }); }
    const r = await C.addPracticePage(ids[0]); await C.savePractice(r.id, { html: '<p data-lm="a">alpha words</p><p data-lm="b">beta words</p><p data-lm="c">gamma words</p>', strokes: [] }); }, P.map(p => p.id));
  await openNote(cdp, fx, 0, { immerse: false });

  T.head("typed words on a working sheet, deleted with the lasso:");
  await click("pracBtn"); await sleep(1200);
  const all = "alpha words|beta words|gamma words", rest = "beta words|gamma words";
  T.eq("(setup) the sheet shows its words", await words("pracText") === all, await words("pracText"));
  await box("pracText"); await click("lassoDelete"); await sleep(900);
  T.eq("the bin takes the line", await words("pracText") === rest, await words("pracText"));
  await click("gUndo"); await sleep(1000);
  T.eq("Undo brings it back", await words("pracText") === all, await words("pracText"));
  T.eq("and it is stored", (await sheet(P[0].id)).words === all, await sheet(P[0].id));
  await click("gRedo"); T.eq("Redo takes it again", await words("pracText") === rest, await words("pracText"));
  await click("gUndo"); T.eq("and Undo brings it back again", await words("pracText") === all, await words("pracText"));

  T.head("words and handwriting together:");
  await click("tool_pen");
  const q = await call(cdp, function(){ const g = document.createRange(); g.selectNodeContents(document.querySelector("#pracText p[data-lm]")); const r = g.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; });
  await penStroke(cdp, line(q[0] + 6, (q[1] + q[3]) / 2, q[2] - 20, (q[1] + q[3]) / 2 + 2, 14)); await sleep(1300);
  T.eq("(setup) one stroke on the line", (await sheet(P[0].id)).n === 1, await sheet(P[0].id));
  await box("pracText"); await click("lassoDelete"); await sleep(1100);
  let s = await sheet(P[0].id); T.eq("both go", s.n === 0 && s.words === rest, s);
  await click("gUndo"); await sleep(1100); s = await sheet(P[0].id);
  T.eq("one Undo brings both back", s.n === 1 && s.words === all, s);
  await click("gRedo"); await sleep(1100); s = await sheet(P[0].id);
  T.eq("one Redo takes both", s.n === 0 && s.words === rest, s);
  await click("gUndo"); await sleep(1100); s = await sheet(P[0].id); T.eq("and back", s.n === 1 && s.words === all, s);

  T.head("pasted on the sheet:");
  await box("pracText"); await click("lassoCopy"); await click("lassoPaste"); await sleep(1100); s = await sheet(P[0].id);
  T.eq("(setup) a copy stands there", s.n === 2 && s.words === all + "|alpha words", s);
  await click("gUndo"); await sleep(1100); s = await sheet(P[0].id);
  T.eq("one Undo takes it away, words and writing", s.n === 1 && s.words === all, s);
  await click("pracClose"); await sleep(900);

  T.head("the main page as before:");
  await openNote(cdp, fx, 1, { immerse: false }); await sleep(400); const page = await words("body");
  await box("body"); await click("lassoDelete"); T.eq("the line goes", await words("body") === page.split("|").slice(1).join("|"), await words("body"));
  await click("gUndo"); T.eq("one Undo brings it back", await words("body") === page, await words("body")); await click("lassoDone"); await click("tool_pen");

  T.head("find and replace, all of them, with nothing in the second field:");
  await click("findBtn");
  await call(cdp, function(){ const w = document.getElementById("findWhat"); w.value = "fox"; w.dispatchEvent(new Event("input", { bubbles: true })); document.getElementById("findWith").value = ""; }); await sleep(500);
  await click("findAll"); await sleep(500); const gone = await words("body");
  T.eq("(setup) the word is gone everywhere", !/fox/.test(gone) && gone.length > 20, gone);
  await click("gUndo"); await sleep(500); T.eq("one Undo brings all of them back", await words("body") === page, await words("body"));
  await click("gRedo"); await sleep(500); T.eq("Redo takes them again", await words("body") === gone, await words("body"));
  await click("gUndo"); await sleep(1200);
  T.eq("and they are stored", await call(cdp, async function(id){ return ((await MarginCore.getNote(id)).html.match(/fox/g) || []).length; }, P[1].id) === 6);
} catch (e) { T.eq("the test runs through", false, String(e && e.stack || e).slice(0, 400)); }
const bad = T.done(); await tab.close(); process.exit(bad ? 1 : 0);
