/* Small faults the big reading found and nobody had repaired (session C's list "For B", 31 Dec 2026). Each line below names its finding.
   Run: node tests/browser-run.mjs smallrepairs */
import { openTab, makeFixture, openNote, call, ev, sleep, waitFor, penStroke, paperBox, line, kit } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 876, height: 1300 }), cdp = tab.cdp;
const key = async (k, code, vk, mod = 0) => { const t = k.length === 1 && !mod ? { text: k } : {}; await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: k, code, windowsVirtualKeyCode: vk, modifiers: mod, ...t }); await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: vk, modifiers: mod }); };
const words = () => ev(cdp, `document.getElementById("body").innerText.replace(/\\u200b/g, "").trim()`), stat = () => ev(cdp, `document.getElementById("findStat").textContent`);
const set = async html => { await call(cdp, h => { const b = document.getElementById("body"); b.innerHTML = h; b.dispatchEvent(new Event("input", { bubbles: true })); }, html); await sleep(900); };
const caretEnd = () => call(cdp, () => { const b = document.getElementById("body"), r = document.createRange(); b.focus(); r.selectNodeContents(b.lastElementChild); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
try {
  const fx = await makeFixture(cdp, { pages: 4, lines: 4 }), P = fx.pages.map(p => p.id); await openNote(cdp, fx, 0, { immerse: false, settle: 1200 });
  T.head("a sign of multiplication stays (09-3):");
  await set("<p>x</p>"); await caretEnd(); for (const c of " 2*3*4 a*b*c") await key(c, "", c.charCodeAt(0)); await sleep(300);
  T.eq("2*3*4 and a*b*c stand as they were typed", (await words()).includes("2*3*4 a*b*c") && !(await ev(cdp, `document.querySelector("#body i, #body em")`)), await words());
  for (const c of " *so* ") await key(c, "", c.charCodeAt(0)); await sleep(300); T.eq("*so* is still italic", await ev(cdp, `[...document.querySelectorAll("#body i, #body em")].some(e => e.textContent === "so")`), await ev(cdp, `document.getElementById("body").innerHTML`));

  T.head("find and replace:");
  await set("<p>fox one</p><p>fox two</p><p>fox three</p>"); await ev(cdp, `document.getElementById("findBtn").click()`);
  const look = w => call(cdp, w => { const f = document.getElementById("findWhat"); f.value = w; f.dispatchEvent(new Event("input", { bubbles: true })); }, w); await look("fox"); await sleep(600);
  await ev(cdp, `document.getElementById("findNext").click()`); T.eq("the second of three is marked", /^2 of 3/.test(await stat()), await stat());
  await call(cdp, () => { document.getElementById("findWith").value = "cat"; document.getElementById("findGo").click(); }); await sleep(400);
  T.eq("Replace changes the one he looks at, not the first (09-10)", (await words()).replace(/\n+/g, "|") === "fox one|cat two|fox three", await words()); T.eq("and says how many are left", /Replaced 1\. 2 left/.test(await stat()), await stat());
  await sleep(900); T.eq("what is stored has no yellow in it", await call(cdp, async id => { const h = (await MarginCore.getNote(id)).html; return /cat two/.test(h) && !/findhit/.test(h); }, P[0]));
  await ev(cdp, `document.getElementById("findClose").click()`); T.eq("Close takes the yellow away (09-9)", !(await ev(cdp, `!!document.querySelector("mark.findhit")`)));
  await call(cdp, () => { const b = document.getElementById("gUndo"), o = { bubbles: true, pointerId: 7 }; b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); b.click(); }); await sleep(500); T.eq("one Undo gives the word back", (await words()).replace(/\n+/g, "|") === "fox one|fox two|fox three", await words());

  T.head("many empty lines (09-12):");
  await call(cdp, () => { document.getElementById("body").innerHTML = "<p>top</p>" + "<p><br></p>".repeat(45); const p = document.getElementById("body").children[42], r = document.createRange(); document.getElementById("body").focus(); r.setStart(p, 0); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); p.dataset.t = "me"; });
  await call(cdp, () => document.getElementById("body").dispatchEvent(new Event("input", { bubbles: true }))); await sleep(1500);
  T.eq("the line he stands in is not taken away at saving", await ev(cdp, `(() => { const s = getSelection(), n = s.anchorNode; return !!n && n.isConnected && document.getElementById("body").contains(n) && document.getElementById("body").children.length >= 43; })()`), await ev(cdp, `document.getElementById("body").children.length`));

  T.head("the lasso's own bar and Ctrl+V:");
  await set("<p>one line of words</p>"); const b = await paperBox(cdp);
  await call(cdp, async () => { const c = await MarginCore.getMeta("cfg", {}) || {}; c.lassoPopOff = { dx: 900, dy: 1500 }; await MarginCore.setMeta("cfg", c); }); await cdp.send("Page.reload"); await waitFor(cdp, `!!document.getElementById("body") && !!document.getElementById("body").dataset.noteId`, "the page again"); await sleep(1500);
  const mid = await call(cdp, () => { const r = document.getElementById("body").getBoundingClientRect(); return { x: r.left + r.width * .3, y: Math.max(r.top, 120) + 260 }; });
  await penStroke(cdp, line(mid.x, mid.y, mid.x + 120, mid.y + 20)); await sleep(500); await ev(cdp, `document.getElementById("tool_lasso").click()`); await sleep(200);
  await penStroke(cdp, line(mid.x - 30, mid.y - 30, mid.x + 170, mid.y + 60, 14)); await sleep(700);      /* a box, corner to corner */
  const bar = await call(cdp, () => { const e = document.getElementById("lassoBar"), r = e.getBoundingClientRect(); return { on: !e.hidden, l: r.left, t: r.top, r: r.right, b: r.bottom, W: innerWidth, H: innerHeight }; });
  T.eq("dragged far away once, it still stands on the screen (06-7)", bar.on && bar.l >= 0 && bar.t >= 0 && bar.r <= bar.W && bar.b <= bar.H, bar);
  const n0 = await ev(cdp, `document.querySelectorAll("#body *").length`); await ev(cdp, `document.getElementById("lassoCopy").click()`); await sleep(300);
  await ev(cdp, `if (document.getElementById("findBar").hidden) document.getElementById("findBtn").click(); document.getElementById("findWhat").focus()`); const stop = await call(cdp, () => { const e = new KeyboardEvent("keydown", { key: "v", ctrlKey: true, bubbles: true, cancelable: true }); document.getElementById("findWhat").dispatchEvent(e); return e.defaultPrevented; });
  T.eq("Ctrl+V in a box for words goes into that box, not onto the page (09-11)", !stop && n0 === await ev(cdp, `document.querySelectorAll("#body *").length`));

  T.head("another notebook, from the page's own menu (04-5):");
  const nb2 = await call(cdp, async id => { const C = MarginCore; await C.addPracticePage(id); return (await C.createNotebook("Elsewhere", "blue")).id; }, P[1]); await openNote(cdp, fx, 1, { immerse: false, settle: 1200 }); await ev(cdp, `document.getElementById("moveNoteBtn").click()`); await sleep(500);
  T.eq("the window offers it", await call(cdp, () => { const b = [...document.querySelectorAll("#moveList button")].find(b => b.textContent === "Elsewhere"); if (b) b.click(); return !!b; })); await sleep(1500);
  T.eq("the page and its working stand in the other notebook, and the page is open", await call(cdp, async (id, nb) => { const C = MarginCore, n = await C.getNote(id), w = await C.practicesFor(id); return n.notebookId === nb && w.length === 1 && w[0].notebookId === nb && document.getElementById("body").dataset.noteId === id; }, P[1], nb2));
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 500)); } finally { await tab.close(); T.done(); }
