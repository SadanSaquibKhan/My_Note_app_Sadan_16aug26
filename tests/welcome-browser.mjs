/* The first five minutes of somebody who has never been here (point 15 of the night plan, 31 Dec 2026; C's findings 23-5, 23-6, 23-7, 23-11):
   an empty app says what it is and what to do next; the help has small pictures and speaks of today's app.  Run: node tests/browser-run.mjs welcome */
import { openTab, call, ev, sleep, waitFor, kit } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 876, height: 1300 }), cdp = tab.cdp, press = w => call(cdp, w => { const b = [...document.querySelectorAll(".welrow button")].find(b => b.textContent === w); if (b) b.click(); return !!b; }, w);
const esc = async () => { await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }); await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }); await sleep(300); };
try {
  T.head("an empty app:"); await ev(cdp, `location.hash = "#/"`); await sleep(900);
  T.eq("it says what it is, in two sentences", await ev(cdp, `/handwriting/.test((document.querySelector(".welcome p") || {}).textContent) && !document.querySelector("#homeFolders .empty, #homeBooks .empty")`));
  await press("What can I do here?"); await sleep(500);
  const g = await call(cdp, () => ({ open: document.getElementById("featDlg").open, n: document.querySelectorAll(".featrow").length, pics: [...document.querySelectorAll(".featpic")].filter(p => p.getBoundingClientRect().width > 20 && (p.querySelector("svg") || /url\(/.test(getComputedStyle(p).maskImage || getComputedStyle(p).webkitMaskImage))).length, first: document.querySelector(".feathead").textContent }));
  T.eq("the help opens, begins at the beginning, and every row has its picture", g.open && /Begin/i.test(g.first) && g.n >= 30 && g.pics === g.n, g);
  await call(cdp, () => document.querySelectorAll(".featrow")[2].click()); T.eq("a tap tells more, and says so to a screen reader", await ev(cdp, `document.querySelectorAll(".featrow")[2].getAttribute("aria-expanded") === "true" && document.querySelectorAll(".featmore")[2].getBoundingClientRect().height > 10`)); await esc();
  T.eq("Escape closes it", !(await ev(cdp, `document.getElementById("featDlg").open`)));
  T.head("the first notebook:"); await press("Make my first notebook"); await sleep(400); T.eq("the window for it is there", await ev(cdp, `document.getElementById("nbDlg").open`)); await cdp.send("Input.insertText", { text: "Biology" });
  await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" }); await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await waitFor(cdp, `!!document.getElementById("body").dataset.noteId`, "its first page", 6000).catch(() => {}); T.eq("Enter makes it, and its first page lies open", await ev(cdp, `document.body.dataset.view === "note" && !!document.getElementById("body").dataset.noteId`));
  await ev(cdp, `location.hash = "#/"`); await sleep(900); T.eq("the welcome is gone", await ev(cdp, `!document.querySelector(".welcome") && document.querySelectorAll("#homeBooks .homecard").length === 1`));
  T.head("a quick note:"); await call(cdp, () => (document.getElementById("quickBtn") || document.getElementById("fabNote") || [...document.querySelectorAll("button")].find(b => /quick note/i.test(b.title + (b.getAttribute("aria-label") || "")))).click()); await sleep(1500);
  const q = await call(cdp, async () => { const C = MarginCore, i = (await C.allNotebooks()).find(b => b.name === "Inbox"); return i ? (await C.notesIn(i.id)).length : -1; }); T.eq("one page, not two", q === 1, q);
  T.head("a search that finds nothing:"); await ev(cdp, `location.hash = "#/"`); await sleep(700); await call(cdp, () => { const f = document.getElementById("homeFind") || document.getElementById("searchBox"), i = f.matches("input") ? f : f.querySelector("input") || document.getElementById("searchBox"); i.focus(); i.value = "zzqqy"; i.dispatchEvent(new Event("input", { bubbles: true })); }); await sleep(1500);
  T.eq("it says that handwriting is not searched", await ev(cdp, `/handwriting is not/.test(document.body.innerText)`));
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 500)); } finally { await tab.close(); T.done(); }
