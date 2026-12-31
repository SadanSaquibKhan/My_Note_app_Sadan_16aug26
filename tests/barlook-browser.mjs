/* Size and see-through of the two bars and the three side tabs; nothing at the foot of the page that is not needed (b242).

   His changes 13 and 18, 29 Dec 2026: "I should be able to change the transparency and size of all these three … the two shortcut bars, and … these … pages,
   sections, and notebooks." And: "At the bottom left, you can see L01p6w1, Short note 1 … is it redundant … while I'm writing it is taking some area
   unnecessarily."   b241 has neither see-through nor a size for the tabs, and the two tabs at the foot are always there.
   Run: node tests/browser-run.mjs barlook */
import { openTab, openNote, call, ev, sleep, kit } from "./_browser.mjs";
import { writeFileSync } from "node:fs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, SHOT = process.env.SHOT || "";
const tab = await openTab({ width: W, height: H, dpr: 1, bars: true, float: true }), cdp = tab.cdp;
await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__errs = []; addEventListener("error", e => __errs.push(e.message)); addEventListener("unhandledrejection", e => __errs.push("promise: " + (e.reason && e.reason.message || e.reason)));` });
await ev(cdp, `localStorage.removeItem("margin-bars"); 1`); await cdp.send("Page.reload"); await sleep(2500);
const snap = async n => { if (SHOT) writeFileSync(`${SHOT}/bl_${n}.png`, Buffer.from((await cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64")); };
const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts }), mouse = (type, x, y, o = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "none", ...o });
const rect = s => call(cdp, s => { const e = document.querySelector(s), r = e && e.getBoundingClientRect(); return r && r.width ? { x: r.left, y: r.top, w: r.width, h: r.height, op: +getComputedStyle(e).opacity } : null; }, s);
const tapOn = async s => { const r = await rect(s); await touch("touchStart", [{ x: r.x + r.w / 2, y: r.y + r.h / 2, id: 1 }]); await sleep(40); await touch("touchEnd", []); await sleep(450); };
const away = async () => { await mouse("mouseMoved", W / 2, H * .8); await sleep(320); };
const set = (of, v) => call(cdp, function(of, v){ const s = document.querySelector('.barlook input[data-of="' + of + '"]'); if (!s) return null; s.value = v; s.dispatchEvent(new Event("input", { bubbles: true })); return s.value; }, of, v);
const pick = name => call(cdp, function(name){ const b = [...document.querySelectorAll(".barlook .m5seg button")].filter(x => x.textContent === name)[0]; if (!b) return false; b.click(); return true; }, name);
const cfg = k => call(cdp, k => JSON.parse(localStorage.getItem("margin-bars") || "{}")[k], k);
const fixture = () => call(cdp, async function(){ const C = MarginCore, nb = await C.createNotebook("__look " + Date.now(), "slate"), s1 = (await C.sectionsIn(nb.id))[0], n = (await C.notesIn(nb.id))[0]; await C.saveNote(n.id, { title: "S1P1", sectionId: s1.id, html: "<p>words</p>" }); const m = await C.createNote(nb.id, "S1P2", s1.id); return { nbId: nb.id, pages: [{ id: n.id, n: 1 }, { id: m.id, n: 2 }] }; });
const open = async (fx, k) => { await openNote(cdp, fx, k, { immerse: false }); await ev(cdp, `if (document.body.dataset.focus !== "1") document.getElementById("focusBtn").click(); 1`); await sleep(800); };
try {
  const fx = await fixture(); await open(fx, 0); await away();
  T.head("a tap on the six dots of a bar:");
  const f0 = await rect("#favBar"), j0 = await rect("#jumpBar"), e0 = await rect("#edgeStack"); await tapOn("#favGrip"); await snap("window");
  T.eq("opens size and see-through, for all three things at the edges", JSON.stringify(await ev(cdp, `[...document.querySelectorAll(".barlook .m5seg button")].map(b => b.textContent)`)) === JSON.stringify(["Beside the page", "Over the page", "Favourites", "Shortcuts", "Side tabs"]), await ev(cdp, `(document.querySelector(".barlook") || {}).textContent`));
  T.eq("the bar has not moved, and its place is not nailed down", JSON.stringify(await rect("#favBar")) === JSON.stringify(f0) && !(await cfg("favPos")), [f0, await rect("#favBar"), await cfg("favPos")]);

  T.head("see-through:");
  await set("fav-see", 60); await away(); let r = [await rect("#favBar"), await rect("#jumpBar"), await rect("#edgeStack")]; await snap("see");
  T.eq("60 %: the favourites bar alone is faint", Math.abs(r[0].op - .4) < .02 && r[1].op === 1 && r[2].op === 1, r.map(x => x.op));
  await mouse("mouseMoved", r[0].x + 20, r[0].y + 60); await sleep(350); T.eq("under the pointer it is there in full", (await rect("#favBar")).op === 1, (await rect("#favBar")).op); await away();
  await ev(cdp, `document.body.classList.add("pennear"); 1`); await sleep(350); const near1 = (await rect("#favBar")).op; await set("fav-see", 85); await sleep(300); const near2 = (await rect("#favBar")).op; await ev(cdp, `document.body.classList.remove("pennear"); 1`);
  T.eq("while the pen writes it is as faint as all that floats, or fainter if he wants it so", Math.abs(near1 - .22) < .02 && Math.abs(near2 - .15) < .02, [near1, near2]);

  T.head("the shortcuts bar and the side tabs from the same window:");
  await pick("Shortcuts"); await set("jump-size", 30); await set("jump-see", 30); await pick("Side tabs"); await set("edge-size", 30); await set("edge-see", 50); await away(); await snap("small"); r = [await rect("#jumpHome"), await rect("#jumpBar"), await rect("#edgeList"), await rect("#edgeStack")];
  T.eq("the shortcuts bar is smaller and fainter", Math.abs(r[0].w - 30) <= 1 && r[1].h < j0.h * .8 && Math.abs(r[1].op - .7) < .02, r.slice(0, 2));
  T.eq("so are the three tabs", Math.abs(r[2].h - 30) <= 1 && Math.abs(r[2].w - 26) <= 1.5 && r[3].h < e0.h * .75 && Math.abs(r[3].op - .5) < .02, r.slice(2));
  await touch("touchStart", [{ x: W / 2, y: H * .8, id: 1 }]); await sleep(40); await touch("touchEnd", []); await sleep(500);          /* the first tap elsewhere only shuts the window */
  await tapOn("#edgeList"); await sleep(400); T.eq("and still do their work", await ev(cdp, `document.body.dataset.focus !== "1" && document.getElementById("listPane").offsetWidth > 0`), await ev(cdp, `JSON.stringify([document.body.dataset.focus, document.getElementById("listPane").offsetWidth, document.querySelector(".m5menu") && document.querySelector(".m5menu").hidden])`)); await ev(cdp, `document.getElementById("focusBtn").click(); 1`); await sleep(500);

  T.head("dragged, the bar moves and no window comes:");
  await ev(cdp, `document.querySelectorAll(".m5menu").forEach(m => m.hidden = true); 1`); const g = await rect("#jumpGrip"), b0 = await rect("#jumpBar"); await touch("touchStart", [{ x: g.x + g.w / 2, y: g.y + g.h / 2, id: 1 }]); for (let i = 1; i <= 8; i++){ await touch("touchMove", [{ x: g.x + g.w / 2 - 12 * i, y: g.y + g.h / 2 + 5 * i, id: 1 }]); await sleep(20); } await touch("touchEnd", []); await sleep(400);
  const b1 = await rect("#jumpBar"); T.eq("it goes with the finger", Math.abs(b1.x - b0.x + 96) < 4 && Math.abs(b1.y - b0.y - 40) < 4 && !!(await cfg("jumpPos")) && !(await ev(cdp, `[...document.querySelectorAll(".barlook")].some(e => e.offsetWidth)`)), [b0, b1]);

  T.head("kept on this device:");
  await cdp.send("Page.reload"); await sleep(2800); await open(fx, 0); await away(); r = [await rect("#favBar"), await rect("#jumpBar"), await rect("#edgeStack"), await rect("#edgeList")];
  T.eq("after a restart all three are as he left them", Math.abs(r[0].op - .15) < .02 && Math.abs(r[1].op - .7) < .02 && Math.abs(r[2].op - .5) < .02 && Math.abs(r[3].h - 30) <= 1, r);
  T.eq("Settings show the same", JSON.stringify(await ev(cdp, `["favSeeOut", "jumpSizeOut", "jumpSeeOut", "edgeSizeOut", "edgeSeeOut"].map(i => document.getElementById(i).textContent)`)) === JSON.stringify(["85 %", "30 px", "30 %", "30 px", "50 %"]), await ev(cdp, `["favSeeOut", "jumpSizeOut", "jumpSeeOut", "edgeSizeOut", "edgeSeeOut"].map(i => document.getElementById(i).textContent)`));

  T.head("the tabs at the foot of the page:");
  await ev(cdp, `document.getElementById("pracBtn").click(); 1`); await sleep(1500); const sheet = await ev(cdp, `document.body.dataset.prac`); await ev(cdp, `document.getElementById("pracClose").click(); 1`); await sleep(1200); await snap("foot");
  T.eq("a sheet put away leaves nothing on the page: the icons at the top and the flag lead back", !!sheet && await ev(cdp, `document.getElementById("dockRail").hidden`), [sheet, await ev(cdp, `document.getElementById("dockRail").textContent`)]);
  await ev(cdp, `document.getElementById("jumpPlaces").click(); 1`); await sleep(300); await snap("places"); const row = await call(cdp, () => { const m = document.getElementById("jumpPop"), h = [...m.querySelectorAll(".jumph")].filter(x => /Sheets you had open/.test(x.textContent))[0]; return h && h.nextElementSibling ? h.nextElementSibling.textContent : ""; });
  T.eq("the flag's list names it", /working sheet/.test(row), row);
  await call(cdp, () => { const h = [...document.querySelectorAll("#jumpPop .jumph")].filter(x => /Sheets you had open/.test(x.textContent))[0]; h.nextElementSibling.click(); }); await sleep(1500); T.eq("a tap there opens it again", !!(await ev(cdp, `document.body.dataset.prac`))); await ev(cdp, `document.getElementById("pracClose").click(); 1`); await sleep(900);
  await ev(cdp, `(function(){ const j = document.getElementById("setJumpBar"); j.checked = false; j.dispatchEvent(new Event("change", { bubbles: true })); document.getElementById("immerseBtn").click(); return 1; })()`); await sleep(1500); T.eq("only the page on the screen and no shortcuts bar: then the tab is there, it is the only way", !(await ev(cdp, `document.getElementById("dockRail").hidden`)), await ev(cdp, `document.getElementById("dockRail").textContent`));
  await ev(cdp, `(function(){ document.getElementById("immerseBtn").click(); const j = document.getElementById("setJumpBar"); j.checked = true; j.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()`); await sleep(1200); T.eq("the bars are back, and it is gone again", await ev(cdp, `document.getElementById("dockRail").hidden`));
  await ev(cdp, `(function(){ const j = document.getElementById("setDockTabs"); j.checked = true; j.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()`); await sleep(400); T.eq("who wants the tabs always has a switch", !(await ev(cdp, `document.getElementById("dockRail").hidden`)));
  T.eq("no error was thrown", (await ev(cdp, `(window.__errs || []).slice(0, 3)`)).length === 0, await ev(cdp, `(window.__errs || []).slice(0, 3)`));
} catch (e) { T.eq("the test runs through", false, String(e && e.stack || e).slice(0, 500)); }
const bad = T.done(); await tab.close(); process.exit(bad ? 1 : 0);
