/* What he wants changed (b227): one icon, wherever something bothers him.

   In his words (28 Dec 2026): "I will press that icon. Now I will speak that change I want, or I can type … it will not implement
   or execute that change … but it will save it well. Also I should be able to add screenshots … from that same icon I should have
   this option that I can open the main builder chat … less friction."

   Asked here: is the picture of the screen, which the app makes by itself, really the screen (it is held against the browser's own
   screenshot); does what is said, typed and drawn arrive whole on a page of its own; does nothing get lost when the window is
   closed; does the way to the chat know what is waiting; and does "Done in b…" come back.
   Run: node tests/browser-run.mjs changes */
import { openTab, makeFixture, openNote, call, ev, sleep, kit, waitFor } from "./_browser.mjs";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351;
const tab = await openTab({ width: W, height: H, dpr: +process.env.MARGIN_DPR || 2, bars: true }), cdp = tab.cdp;
/* a microphone that behaves as Chrome does on Android: it stops at every pause, and says what it has heard again and again, longer each time */
await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `
  window.__errs = []; addEventListener("error", e => __errs.push(String(e.message))); (function(){ const c = console.error; console.error = function(){ __errs.push([...arguments].map(a => a && a.message || String(a)).join(" ")); c.apply(console, arguments); }; })();
  window.__mic = { on: null, starts: 0, langs: [] };
  window.SpeechRecognition = window.webkitSpeechRecognition = function(){ const me = this; me.start = () => { __mic.on = me; __mic.starts++; __mic.langs.push(me.lang); setTimeout(() => me.onstart && me.onstart({}), 0); }; me.stop = me.abort = () => { if (__mic.on === me) __mic.on = null; setTimeout(() => me.onend && me.onend({}), 0); }; };
  window.__say = l => { const r = __mic.on; if (r) r.onresult({ resultIndex: 0, results: l.map(t => Object.assign([{ transcript: t, confidence: 0 }], { isFinal: true })) }); };
  window.__pause = () => { const r = __mic.on; __mic.on = null; if (r) r.onend({}); };
  window.__fail = e => { const r = __mic.on; if (r){ r.onerror({ error: e }); __mic.on = null; r.onend({}); } };
  window.__opened = []; window.open = function(u){ __opened.push(String(u)); return null; };
  window.__copied = ""; try { Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: t => { __copied = t; return Promise.resolve(); } } }); } catch (e) {}` });
const tap = async (x, y, wait = 60) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }); await sleep(45); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(wait); };
const at = sel => call(cdp, function(sel){ const e = typeof sel === "string" ? document.querySelector(sel) : null; if (!e) return null; e.scrollIntoView({ block: "nearest", inline: "nearest" }); const r = e.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } : null; }, sel);
const touch = async (sel, wait) => { const p = await at(sel); if (!p) return false; await tap(p.x, p.y, wait); return true; };
const press = (words, scope = "#cgDlg") => call(cdp, function(words, scope){ const b = [...document.querySelectorAll(scope + " button")].find(b => b.offsetParent !== null && new RegExp(words, "i").test(b.textContent + " " + (b.getAttribute("aria-label") || ""))); if (!b) return false; b.click(); return true; }, words, scope);
/* the same with a finger: a browser opens another page only soon after a real touch */
const fingerOn = async (words, wait = 60) => { const p = await call(cdp, function(words){ const b = [...document.querySelectorAll("#cgDlg button")].find(b => b.offsetParent !== null && new RegExp(words, "i").test(b.textContent)); if (!b) return null; b.scrollIntoView({ block: "nearest" }); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, words); if (!p) return false; await tap(p.x, p.y, wait); return true; };
const win = () => call(cdp, function(){ const d = document.getElementById("cgDlg"), t = document.getElementById("cgText"), r = d.getBoundingClientRect(); return { open: d.open, words: t ? t.value : null, pics: [...d.querySelectorAll(".cgpic")].map(p => (p.querySelector(".cgsee span") || {}).textContent), shown: d.querySelectorAll(".cgpic img").length,
  foot: [...d.querySelectorAll(".cgfoot .ffrow")].map(b => b.textContent), say: (d.querySelector(".cgsay:not([hidden])") || {}).textContent || "", fits: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight + 1, focus: document.activeElement && document.activeElement.tagName,
  small: [...d.querySelectorAll("button")].filter(b => b.offsetParent !== null).map(b => b.getBoundingClientRect()).filter(q => q.height < 34).length }; });
const pic = (n = 1) => waitFor(cdp, `document.getElementById("cgDlg").open && document.querySelectorAll("#cgDlg .cgpic img").length >= ${n}`, "the picture", 15000);
const book = () => call(cdp, async function(){ const C = MarginCore, nb = (await C.allNotebooks()).filter(b => b.name === "Margin changes"); if (!nb.length) return null; const secs = await C.sectionsIn(nb[0].id), l = await C.notesIn(nb[0].id), out = [];
  for (const n of l){ const a = (await C.assetsFor(n.id)).filter(x => x.kind === "image"); out.push({ id: n.id, title: n.title, html: n.html, sec: (secs.find(s => s.id === n.sectionId) || {}).name, pics: a.map(x => ({ w: x.w, h: x.h, size: x.blob && x.blob.size, type: x.blob && x.blob.type, id: x.id })) }); }
  return { many: nb.length, id: nb[0].id, secs: secs.filter(s => !s.kind).map(s => s.name), secIds: secs.filter(s => !s.kind).map(s => s.id), pages: out.sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true })) }; });
/* two pictures, held against each other in blocks of 12 x 12: how much the worst hundredth of them differs, 0 to 255 */
const apart = (one, two) => call(cdp, async function(one, two){
  const load = s => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = s; }), A = await load(one), B = await load(two), w = Math.round(innerWidth / 12), h = Math.round(innerHeight / 12), px = im => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; }, a = px(A), b = px(B), d = [];
  for (let i = 0; i < a.length; i += 4) d.push((Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3);
  d.sort((x, y) => x - y); return { mean: Math.round(d.reduce((x, y) => x + y, 0) / d.length * 100) / 100, worst: Math.round(d[Math.floor(d.length * .99)]) }; }, one, two);
const real = async () => "data:image/png;base64," + (await cdp.send("Page.captureScreenshot", { format: "png" })).data;
const mine = (i = 0) => call(cdp, async function(i){ const im = document.querySelectorAll("#cgDlg .cgpic img")[i], b = await (await fetch(im.src)).blob(); return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); }, i);
const later = `(() => { const d = Date.now; Date.now = () => d() + 30000; try { return MarginReloadSafe(); } finally { Date.now = d; } })()`;          /* may a new build be loaded, half a minute after the last touch? */
const dir = mkdtempSync(join(tmpdir(), "chg-"));

try {
  const fx = await makeFixture(cdp, { pages: 4, lines: 12 });
  await openNote(cdp, fx, 1, { immerse: false }); await call(cdp, function(){ document.getElementById("paper").scrollTop += 260; }); await sleep(900);
  const here = await ev(cdp, `document.getElementById("body").dataset.noteId`), html0 = await call(cdp, async id => (await MarginCore.getNote(id)).html, here);

  T.head("the icon:");
  const spots = await call(cdp, function(){ return [...document.querySelectorAll(".cgbtn")].map(b => { const r = b.getBoundingClientRect(); return { in: b.closest(".m5top") ? "top row" : b.closest("#jumpBar") ? "shortcuts" : b.closest("#setDlg") ? "settings" : "?", w: Math.round(r.width), h: Math.round(r.height), hidden: b.offsetParent === null }; }); });
  T.eq("it stands in the top row and in Settings; the shortcuts bar has it only while the top row is away", ["top row", "shortcuts", "settings"].every(k => spots.some(s => s.in === k)) && spots.find(s => s.in === "shortcuts").hidden && !spots.find(s => s.in === "top row").hidden, spots);
  T.eq("large enough for a finger", spots.filter(s => !s.hidden).every(s => s.w >= 34 && s.h >= 34), spots);

  T.head("a tap on it:");
  const true1 = await real();
  await touch("#cgBtn"); let w = await win();
  T.eq("a small window opens at once", w.open && w.fits, w);
  T.eq("and no keyboard comes up by itself", w.focus !== "TEXTAREA", w.focus);
  await pic(); w = await win();
  T.eq("the picture of the screen is in it already", w.pics.length === 1 && w.pics[0] === "This screen", w.pics);
  let d = await apart(true1, await mine());
  T.eq("and it is the screen as it was: bars, lists, words, handwriting", d.mean < 3.4 && d.worst < 36, d);
  T.eq("nothing in the window is too small for a finger", !w.small, w.small);

  T.head("typed, drawn on, saved:");
  await touch("#cgText"); await cdp.send("Input.insertText", { text: "The eraser is <too> small.\nMake it bigger & rounder." });
  await touch(".cgsee", 400);
  const cv = await at(".cgsheet canvas");
  T.eq("a tap on the picture shows it large, to draw on", !!cv && cv.w > W * .5, cv);
  const pen = async pts => { const m = (type, p, b) => cdp.send("Input.dispatchMouseEvent", { type, x: p[0], y: p[1], button: b ? "left" : "none", buttons: b ? 1 : 0, clickCount: type === "mouseMoved" ? 0 : 1, pointerType: "pen", force: .6 }); await m("mouseMoved", pts[0], 0); await m("mousePressed", pts[0], 1); for (const p of pts.slice(1)){ await m("mouseMoved", p, 1); await sleep(8); } await m("mouseReleased", pts[pts.length - 1], 1); };
  const ring = Array.from({ length: 25 }, (_, i) => [cv.x + Math.cos(i / 24 * 6.283) * 70, cv.y + Math.sin(i / 24 * 6.283) * 40]);
  await pen(ring); await pen([[cv.x - 100, cv.y + 90], [cv.x + 100, cv.y + 90]]); await press("^Undo"); await sleep(80);
  await press("^Done"); await sleep(350); w = await win();
  T.eq("back in the window the words are still there and the picture is marked", /too> small/.test(w.words) && w.pics[0] === "Marked", w);
  const red = src => call(cdp, async function(src){ const im = new Image(); im.src = src; await im.decode(); const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext("2d"); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0, y1 = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 190 && d[i + 1] < 90 && d[i + 2] < 80){ n++; y1 = Math.max(y1, Math.floor(i / 4 / c.width)); } return { n, low: y1 / c.height }; }, src);
  const r1 = await red(await mine());
  T.eq("the ring is on it, the line taken back is not", r1.n > 500 && r1.low < (cv.y + 80 - (cv.y - cv.h / 2)) / cv.h, r1);
  await press("^Save"); await waitFor(cdp, `!document.getElementById("cgDlg").open`, "saved", 15000); await sleep(300);
  let b = await book();
  T.eq("it is a page of its own: notebook \u201cMargin changes\u201d, section \u201cOpen\u201d, \u201cChange 1\u201d", b && b.many === 1 && b.secs.join() === "Open,Done" && b.pages.length === 1 && b.pages[0].title === "Change 1" && b.pages[0].sec === "Open", b);
  const p1 = b.pages[0];
  T.eq("every word is there, as he wrote it", /<p>The eraser is &lt;too&gt; small\.<\/p><p>Make it bigger &amp; rounder\.<\/p>/.test(p1.html), p1.html.slice(0, 200));
  T.eq("under it, by itself: the build, the device, the page and the time", /class="cgwhere">b\d+ \u00b7 \w+ \d+ \u00d7 \d+ \u00b7 __test \d+ \u203a Sec1 \u203a S1P[23] \u00b7 zoom \d+ % \u00b7 .*\d{4}, \d\d:\d\d</.test(p1.html), p1.html.slice(120, 420));
  T.eq("and the picture, large enough to read and not heavy", p1.pics.length === 1 && Math.max(p1.pics[0].w, p1.pics[0].h) >= 1100 && Math.max(p1.pics[0].w, p1.pics[0].h) <= 1800 && p1.pics[0].size < 700000 && p1.html.includes(p1.pics[0].id), p1.pics);
  const now = await call(cdp, async function(id){ return { on: document.getElementById("body").dataset.noteId === id, html: (await MarginCore.getNote(id)).html, hash: location.hash.endsWith(id), n: document.getElementById("cgBtn").getAttribute("data-n") }; }, here);
  T.eq("he is where he was, his page is untouched", now.on && now.hash && now.html === html0, [now.on, now.hash]);
  T.eq("and the icon says that one is waiting", now.n === "1", now.n);

  T.head("with a menu open:");
  await call(cdp, function(){ [...document.querySelectorAll(".m5top > .m5btn")].pop().click(); }); await sleep(250);
  const menu = await call(cdp, function(){ const m = document.getElementById("m5Menu"); return !m.hidden && m.getBoundingClientRect().height; });
  const true2 = await real(); await touch("#cgBtn"); await pic(); d = await apart(true2, await mine());
  const shut = await call(cdp, function(){ return document.getElementById("m5Menu").hidden; });
  T.eq("the menu is on the picture, though it has closed meanwhile", menu > 200 && shut && d.mean < 4.6 && d.worst < 48, [menu, shut, d]);

  await press("Not now"); await sleep(120);

  T.head("only the page on the screen:");
  await ev(cdp, `document.getElementById("immerseBtn").click()`); await sleep(3600);          /* the short message about it has gone again */
  const alone = await call(cdp, function(){ const v = id => { const r = document.getElementById(id).getBoundingClientRect(); return r.width >= 34 && r.height >= 34; }; return [v("cgBtn"), v("jumpWish")]; }), true4 = await real();
  await touch("#jumpWish"); await pic(1); d = await apart(true4, await mine());
  T.eq("the shortcuts bar has the icon then, and it does the same", !alone[0] && alone[1] && (await win()).open && d.mean < 3.4 && d.worst < 36, [alone, d]);
  await press("Not now"); await sleep(100); await ev(cdp, `document.getElementById("jumpPage").click()`); await sleep(3200);
  await touch("#cgBtn"); await pic(1);

  T.head("spoken, in pieces, as Android's Chrome hands it over:");
  await press("^Speak"); await sleep(60);
  await call(cdp, function(){ __say(["the"]); __say(["the", "the page"]); __say(["the", "the page", "the page chip"]); }); await sleep(30);
  await call(cdp, function(){ __pause(); }); await sleep(260);
  await call(cdp, function(){ __say(["should be"]); __say(["should be", "should be smaller"]); }); await sleep(30);
  w = await win(); const mic = await ev(cdp, `JSON.stringify([__mic.starts, __mic.langs[0]])`);
  T.eq("said once, written once, also over a pause", w.words === "The page chip should be smaller", w.words);
  T.eq("it goes on listening after the pause, in Indian English", mic === '[2,"en-IN"]', mic);
  await press("Listening"); await sleep(120); await call(cdp, function(){ __pause(); }); await sleep(250);
  T.eq("and stops when he stops it", await ev(cdp, `__mic.on === null && __mic.starts === 2`), await ev(cdp, `__mic.starts`));

  T.head("closed without saving:");
  await press("Not now"); await sleep(150);
  T.eq("nothing is saved", (await book()).pages.length === 1);
  await cdp.send("Page.reload"); await waitFor(cdp, `document.readyState === "complete" && !!document.getElementById("cgBtn") && !!document.getElementById("body").dataset.noteId`, "the app again", 20000); await sleep(900);
  await touch("#cgBtn"); w = await win();
  T.eq("but his words are still there, even after a restart", w.words === "The page chip should be smaller", w.words);

  T.head("his own screenshots:");
  const big = await call(cdp, async function(){ const c = document.createElement("canvas"); c.width = 1752; c.height = 2702; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 1752, 2702); g.fillStyle = "#1a5"; g.fillRect(100, 100, 700, 700); return c.toDataURL("image/png").split(",")[1]; });
  writeFileSync(join(dir, "Screenshot_1.png"), Buffer.from(big, "base64")); writeFileSync(join(dir, "Screenshot_2.png"), Buffer.from(big, "base64")); writeFileSync(join(dir, "notes.txt"), "no picture");
  const doc = await cdp.send("DOM.getDocument"), q = await cdp.send("DOM.querySelector", { nodeId: doc.root.nodeId, selector: "#cgFile" });
  await pic(1); await cdp.send("DOM.setFileInputFiles", { nodeId: q.nodeId, files: ["Screenshot_1.png", "Screenshot_2.png", "notes.txt"].map(f => join(dir, f)) }); await pic(3); w = await win();
  T.eq("two at once are taken in beside the screen; what is no picture is left out", w.pics.join() === "This screen,Picture,Picture", w.pics);
  await call(cdp, function(){ document.querySelectorAll("#cgDlg .cgx")[0].click(); }); await sleep(100);
  T.eq("the picture of the screen can be thrown away", (await win()).pics.join() === "Picture,Picture");
  await press("^Save"); await waitFor(cdp, `!document.getElementById("cgDlg").open`, "saved", 15000); await sleep(300); b = await book();
  T.eq("\u201cChange 2\u201d has both, made no larger than they have to be", b.pages.length === 2 && b.pages[1].title === "Change 2" && b.pages[1].pics.length === 2 && b.pages[1].pics.every(p => p.h === 1800 && p.w === 1167), b.pages[1]);
  await touch("#cgBtn"); T.eq("the next window is empty again", (await win()).words === "" && await ev(cdp, `localStorage.getItem("margin-change")`) === null);
  await press("^Save"); await sleep(100); w = await win();
  T.eq("nothing said and nothing drawn: it asks, and saves no empty page", w.open && /few words/.test(w.say) && (await book()).pages.length === 2, w.say);

  T.head("the microphone is not to be had:");
  await press("^Speak"); await sleep(40); await call(cdp, function(){ __fail("not-allowed"); }); await sleep(60); w = await win();
  T.eq("it says so, and names the way out", /microphone of the keyboard/.test(w.say), w.say);
  await press("Not now"); await sleep(120);

  T.head("on the laptop, a picture from the clipboard:");
  await touch("#cgBtn"); await pic(1);
  await call(cdp, async function(b64){ const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), dt = new DataTransfer(); dt.items.add(new File([u], "image.png", { type: "image/png" })); document.getElementById("cgText").dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); }, big); await pic(2);
  T.eq("it is taken in, and is not put on the page behind the window", (await win()).pics.join() === "This screen,Picture" && await call(cdp, async (id, h) => (await MarginCore.getNote(id)).html === h, here, html0));

  await press("Not now"); await sleep(150);

  T.head("a screenshot that another app shares with Nibleaf:");
  const q2 = await cdp.send("DOM.querySelector", { nodeId: (await cdp.send("DOM.getDocument")).root.nodeId, selector: "#ffFile" });
  await cdp.send("DOM.setFileInputFiles", { nodeId: q2.nodeId, files: [join(dir, "Screenshot_1.png")] }); await waitFor(cdp, `document.getElementById("ffDlg").open`, "the question where to", 15000); await sleep(200);
  const rows = await call(cdp, function(){ return [...document.querySelectorAll("#ffDlg .ffrow b")].map(b => b.textContent); });
  T.eq("the first thing offered is a change in Nibleaf", rows[0] === "Something in Nibleaf should be different", rows);
  await press("Something in Nibleaf should be different", "#ffDlg"); await pic(2); w = await win();
  T.eq("and the picture is in the window, beside the one from the clipboard that was not saved yet", w.open && w.pics.join() === "Picture,Picture" && !(await ev(cdp, `document.getElementById("ffDlg").open`)), w.pics);

  T.head("the way to the builder chat:");
  await call(cdp, function(){ const t = document.getElementById("cgText"); t.value = "Third thing"; t.dispatchEvent(new Event("input")); });
  await fingerOn("Open the builder chat"); await waitFor(cdp, `__opened.length > 0`, "the chat", 20000); b = await book(); let o = await ev(cdp, `JSON.stringify([__opened, __copied])`);
  T.eq("what was not saved yet is saved first", b.pages.length === 3 && /Third thing/.test(b.pages[2].html), b.pages.length);
  T.eq("as long as no chat is known a new one opens, with the sentence in it", /https:\/\/claude\.ai\/new\?q=Build%20my%20changes/.test(o), o.slice(0, 200));
  T.eq("the sentence names all that is waiting", /Change 1, Change 2, Change 3/.test(o), o.slice(-200));
  await call(cdp, async function(nb, sec){ const C = MarginCore, n = await C.createNote(nb, "S2P1 Builder chat", sec); await C.saveNote(n.id, { html: '<p class="fromclaude">From Claude</p><p><a class="ilink ext" href="https://claude.ai/chat/aaaa-1111">https://claude.ai/chat/aaaa-1111</a></p>' }); await new Promise(r => setTimeout(r, 20)); const m = await C.createNote(nb, "S2P2 Builder chat", sec); await C.saveNote(m.id, { html: "<p>https://claude.ai/chat/bbbb-2222</p>" }); __opened.length = 0; }, b.id, b.secIds[1]);
  if ((await win()).open){ await press("Not now"); await sleep(100); }
  await touch("#cgBtn", 500); const held = await ev(cdp, later); await fingerOn("Open the builder chat"); await waitFor(cdp, `__opened.length > 0`, "the chat", 20000);
  T.eq("a page \u201cBuilder chat\u201d tells it which one; the newest counts", await ev(cdp, `__opened[0]`) === "https://claude.ai/chat/bbbb-2222", await ev(cdp, `JSON.stringify(__opened)`));
  T.eq("that page is not taken for a change", await ev(cdp, `document.getElementById("cgBtn").getAttribute("data-n")`) === "3");
  T.eq("while the window is open no new build is loaded under his hands; back from the chat it may be", held === false && (await win()).open && await ev(cdp, later) === true, [held, (await win()).open]);
  if ((await win()).open){ await press("Not now"); await sleep(100); }
  await touch("#cgBtn", 500); await ev(cdp, `__opened.length = 0; Object.defineProperty(navigator, "userActivation", { configurable: true, value: { isActive: false } })`);
  await fingerOn("Open the builder chat"); await waitFor(cdp, `/Ready\. Tap once more/.test(document.getElementById("cgDlg").textContent)`, "the second tap asked for", 9000);
  const none = await ev(cdp, `__opened.length`); await fingerOn("Open the builder chat"); await sleep(100);
  T.eq("the copying took longer than a browser waits after a tap: it asks for a second one, which opens at once", none === 0 && await ev(cdp, `__opened.join()`) === "https://claude.ai/chat/bbbb-2222", [none, await ev(cdp, `__opened.join()`)]);
  if ((await win()).open){ await press("Not now"); await sleep(100); }

  T.head("the old chat has become long: a new one in the same project (his change 16):");
  await ev(cdp, `delete navigator.userActivation; __opened.length = 0; __copied.length = 0; 1`); await touch("#cgBtn", 500); await press("Start a new builder chat"); await sleep(150); const how = await ev(cdp, `(document.querySelector("#cgDlg .cgnew1") || {}).textContent || ""`);
  T.eq("the window says in three steps how", /first message is copied/.test(how) && /Paste, and send/.test(how) && /writes its address/.test(how), how.slice(0, 200));
  await press("Copy the message and open the project"); await waitFor(cdp, `__opened.length > 0`, "the projects", 20000); o = await ev(cdp, `JSON.stringify([__opened, __copied])`);
  T.eq("no project is known yet: the list of projects opens; the message names what to read and what is open", /"https:\/\/claude\.ai\/projects"/.test(o) && /Read HANDOFF\.md/.test(o) && /Change 1, Change 2, Change 3/.test(o) && /Builder chat/.test(o), o.slice(0, 300));
  await call(cdp, async function(nb, sec){ const C = MarginCore; await new Promise(r => setTimeout(r, 20)); const n = await C.createNote(nb, "S2P3 Builder chat", sec); await C.saveNote(n.id, { html: "<p>The project: https://claude.ai/project/cccc-3333</p><p>Time for a new chat: https://claude.ai/chat/dddd-4444</p>" }); __opened.length = 0; }, b.id, b.secIds[1]);
  if ((await win()).open){ await press("Not now"); await sleep(100); }
  await touch("#cgBtn", 900); T.eq("Claude has written that it is time: the line is green and says so", /has become long/.test((await win()).foot.join(" ")) && await ev(cdp, `[...document.querySelectorAll("#cgDlg .cgready")].some(e => /Start a new/.test(e.textContent))`), (await win()).foot);
  await press("Start a new builder chat"); await sleep(150); await press("Copy the message and open the project"); await waitFor(cdp, `__opened.length > 0`, "the project", 20000); T.eq("now the project itself opens", await ev(cdp, `__opened[0]`) === "https://claude.ai/project/cccc-3333", await ev(cdp, `__opened.join()`));
  if ((await win()).open){ await press("Not now"); await sleep(100); }
  await ev(cdp, `__opened.length = 0; 1`); await touch("#cgBtn", 700); await fingerOn("Open the builder chat"); await waitFor(cdp, `__opened.length > 0`, "the chat", 20000); T.eq("and the address of the project is not taken for the chat's", await ev(cdp, `__opened[0]`) === "https://claude.ai/chat/dddd-4444", await ev(cdp, `__opened.join()`));
  if ((await win()).open){ await press("Not now"); await sleep(100); }

  T.head("Claude has built one of them:");
  await call(cdp, async function(id){ const db = await new Promise((res, rej) => { const r = indexedDB.open("margin"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); await new Promise((res, rej) => { const tx = db.transaction(["assets"], "readwrite"); tx.objectStore("assets").put({ id: "add_test1", noteId: id, kind: "addition", html: '<p data-add="add_test1">Done in b228: the eraser is larger. Try it on a word.</p>', createdAt: Date.now(), lastEdited: Date.now(), deletedAt: null, editedOn: "claude" }); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); db.close(); }, b.pages[0].id);
  await touch("#cgBtn", 700); w = await win(); b = await book();
  T.eq("the window says which one, and in which build", /Change 1 is done/.test(w.foot[0]) && /in b228/.test(w.foot[0]), w.foot);
  T.eq("its page has gone to \u201cDone\u201d, the others are still open", b.pages.find(p => p.title === "Change 1").sec === "Done" && b.pages.filter(p => p.sec === "Open").length === 2, b.pages.map(p => [p.title, p.sec]));
  T.eq("the icon: two waiting, and green for what can be tried", await ev(cdp, `document.getElementById("cgBtn").getAttribute("data-n") === "2" && document.getElementById("cgBtn").classList.contains("cgnew")`));
  await press("Change 1 is done"); await waitFor(cdp, `document.getElementById("body").dataset.noteId === ${JSON.stringify(b.pages[0].id)}`, "the page", 15000); await sleep(1800);
  T.eq("a tap opens the page, with Claude's line at its foot", /Done in b228/.test(await ev(cdp, `document.getElementById("body").textContent`)), await ev(cdp, `document.getElementById("body").textContent.slice(0, 200)`));
  T.eq("seen: the icon is quiet again", !(await ev(cdp, `document.getElementById("cgBtn").classList.contains("cgnew")`)));

  T.head("in Settings, and thrown away:");
  await call(cdp, function(){ document.getElementById("setBtn").click(); }); await sleep(500); const true3 = await real(); await touch("#setDlg .cgbtn"); await pic(1); d = await apart(true3, await mine());
  T.eq("the window opens over Settings, and its picture shows Settings", (await win()).open && d.mean < 3.4 && d.worst < 40, d);
  await call(cdp, function(){ const t = document.getElementById("cgText"); t.value = "In Settings"; t.dispatchEvent(new Event("input")); }); await press("^Save"); await waitFor(cdp, `!document.getElementById("cgDlg").open`, "saved", 15000); await sleep(200); b = await book();
  T.eq("the line under it says in which part of Settings", /in Settings/.test(b.pages.find(p => /In Settings/.test(p.html)).html));
  await call(cdp, function(){ document.getElementById("setDlg").close(); }); await sleep(100);
  const ids = await call(cdp, async function(id){ const C = MarginCore; await C.updateNotebook(id, { deletedAt: Date.now() }); const n = await C.ownNotebook("nb_marginchanges", "Margin changes", "orange", [{ id: "sc_marginchangesopen", name: "Open" }]); return [id, n.id]; }, b.id);
  T.eq("tablet and laptop make the notebook under one and the same name; one thrown away stays thrown away", ids[0] === "nb_marginchanges" && ids[1] !== ids[0], ids);
  T.head("a page with markup that no XML picture would take, and a picture that fails:");
  await openNote(cdp, fx, 2, { immerse: false }); await sleep(500);
  await call(cdp, function(){ const b = document.getElementById("body"), d = document.createElement("div"); d.id = "odd"; d.innerHTML = '<o:p>from Word</o:p><span @click="x" x:y="1" 9z="2">odd names</span><audio controls></audio>'; d.appendChild(document.createTextNode("half an emoji \ud83d and a bell \u0007")); b.appendChild(d); });
  await touch("#cgBtn"); await pic(1); w = await win(); T.eq("odd names, half an emoji: the picture comes all the same", w.pics[0] === "This screen" && !w.say, w);
  await press("Not now"); await sleep(120); await call(cdp, function(){ document.getElementById("odd").remove(); window.__xs = XMLSerializer.prototype.serializeToString; XMLSerializer.prototype.serializeToString = function(){ throw new Error("no memory left"); }; });
  await touch("#cgBtn"); await waitFor(cdp, `!document.querySelector("#cgDlg .cgpic")`, "the failure", 9000); await sleep(100); w = await win();
  T.eq("it says so, and names the way out", /picture of the screen did not work/.test(w.say) && /two buttons/.test(w.say), w.say);
  await call(cdp, function(){ XMLSerializer.prototype.serializeToString = window.__xs; const t = document.getElementById("cgText"); t.value = "Without a picture"; t.dispatchEvent(new Event("input")); }); await press("^Save"); await waitFor(cdp, `!document.getElementById("cgDlg").open`, "saved", 15000); await sleep(200);
  const bare = await call(cdp, async function(){ const C = MarginCore, l = []; for (const nb of await C.allNotebooks()) if (nb.name === "Margin changes") l.push(...await C.notesIn(nb.id)); const n = l.find(n => /Without a picture/.test(n.html)); return n ? n.html : ""; });
  T.eq("his words are saved, and the line under them says why there is no picture", /no picture of the screen: no memory left</.test(bare), bare.slice(-200));
  const errs1 = await ev(cdp, `JSON.stringify(window.__errs || [])`); T.eq("no error so far but the one made here", errs1 === '["the screen no memory left"]', errs1);

  T.head("the two floating bars, put on one another (as in his picture of 28 Dec):");
  await call(cdp, function(h){ const b = JSON.parse(localStorage.getItem("margin-bars") || "{}"); Object.assign(b, { favBar: true, jumpBar: true, favMin: false, jumpMin: false, favPos: { x: 6, y: Math.round(h * .16) }, jumpPos: { x: 6, y: h - 60 } }); localStorage.setItem("margin-bars", JSON.stringify(b)); }, H);
  await openNote(cdp, fx, 1, { immerse: false }); await ev(cdp, `document.getElementById("immerseBtn").click()`); await sleep(1200);
  const two = await call(cdp, function(){ const r = id => { const e = document.getElementById(id), q = e.getBoundingClientRect(); return { l: Math.round(q.left), t: Math.round(q.top), r: Math.round(q.right), b: Math.round(q.bottom), on: !e.hidden && q.width > 0 }; }; return { fav: r("favBar"), jump: r("jumpBar"), kept: JSON.parse(localStorage.getItem("margin-bars")).favPos }; });
  const f = two.fav, j = two.jump, over = !(f.r <= j.l || f.l >= j.r || f.b <= j.t || f.t >= j.b);
  T.eq("neither covers the other, both are whole on the screen", f.on && j.on && !over && f.t >= 0 && j.t >= 0 && f.b <= H && j.b <= H && f.r <= W && j.r <= W, two);
  T.eq("and the place he gave them is not forgotten", two.kept && two.kept.x === 6 && two.kept.y === Math.round(H * .16), two.kept);
  const errs = await ev(cdp, `JSON.stringify(window.__errs || [])`); T.eq("no error on the way", errs === "[]", errs);
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 500)); }
finally { await tab.close(); T.done(); }
