/* The first look of somebody new, on a phone, a tablet and a laptop (F4 of the plan, 1 Jan 2027): the page has the room, the three dots are in sight, and on a phone
   the pages of every section can be reached. Each device here is a window of its own with nothing in it, as for a stranger.  Run: node tests/browser-run.mjs firstlook */
import { Cdp, CDP, APP, ev, call, sleep, waitFor, kit } from "./_browser.mjs";
const T = kit(), j = u => fetch(CDP + u).then(r => r.json()), br = await Cdp.attach((await j("/json/version")).webSocketDebuggerUrl);
const AND = m => `Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 ${m ? "Mobile " : ""}Safari/537.36`;
async function device(w, h, d, touch, ua){
  const ctx = (await br.send("Target.createBrowserContext", {})).browserContextId, id = (await br.send("Target.createTarget", { url: "about:blank", browserContextId: ctx, width: w, height: h })).targetId;
  let t; for (let i = 0; i < 30 && !t; i++){ t = (await j("/json")).find(x => x.id === id); await sleep(100); }
  const cdp = await Cdp.attach(t.webSocketDebuggerUrl); await cdp.send("Page.enable"); await cdp.send("Runtime.enable"); await cdp.send("Network.enable"); await cdp.send("Network.setBypassServiceWorker", { bypass: true });
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: d, mobile: !!touch, screenWidth: w, screenHeight: h });
  if (touch) await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 }); if (ua) await cdp.send("Emulation.setUserAgentOverride", { userAgent: ua });
  const boot = async () => { await cdp.send("Page.navigate", { url: APP + "?boot=" + Date.now() }); await waitFor(cdp, `document.readyState === "complete" && typeof MarginCore === "object"`, "boot", 30000); await sleep(900); };
  const tap = async (x, y) => { if (touch){ await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }); await sleep(30); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); }
    else { await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 }); await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 }); } };
  /* a real tap in the middle of the first visible thing that fits: false if nothing is there or something else lies over it */
  const on = async (sel, txt = "", wait = 700) => { const p = await call(cdp, function(sel, txt){ const e = [...document.querySelectorAll(sel)].find(e => (!txt || e.textContent.includes(txt)) && e.getBoundingClientRect().width > 2); if (!e) return null;
      const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, h = document.elementFromPoint(x, y); return h && (h === e || e.contains(h)) ? [x, y] : null; }, sel, txt); if (!p) return false; await tap(p[0], p[1]); await sleep(wait); return true; };
  const firstBook = async () => { await on(".welrow button", "Make my first notebook"); await cdp.send("Input.insertText", { text: "Biology" });
    for (const type of ["keyDown", "keyUp"]) await cdp.send("Input.dispatchKeyEvent", { type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 }); await sleep(600);
    if (await ev(cdp, `document.getElementById("nbDlg").open`)) await call(cdp, () => { const b = [...document.querySelectorAll("#nbDlg button")].find(b => /create|make|save|add|ok/i.test(b.textContent)); if (b) b.click(); });
    await waitFor(cdp, `!!document.getElementById("body").dataset.noteId`, "its first page", 8000).catch(() => {}); await sleep(900); };
  const look = () => call(cdp, function(){ const q = s => document.querySelector(s), box = e => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== "hidden" ? { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) } : null; };
    const row = [...document.querySelectorAll(".m5top button, .m5top input")].filter(e => box(e)); return { view: document.body.dataset.view, paper: box(q("#paper")), sec: box(q("#secPane")), list: box(q("#listPane")), fav: box(q("#favBar")), jump: box(q("#jumpBar")), tabs: box(q("#edgeStack")),
      dots: box([...document.querySelectorAll(".m5top .m5btn")].pop()), rec: box(q("#recBtn")), over: row.filter(e => box(e).r > innerWidth + 1).map(e => e.id || e.title), wide: document.scrollingElement.scrollWidth - innerWidth, name: (q("#noteTitle") || {}).value || (q("#noteTitle") || {}).textContent || "" }; });
  return { cdp, boot, tap, on, look, firstBook, close: async () => { try { await br.send("Target.disposeBrowserContext", { browserContextId: ctx }); } catch (e) {} } };
}
const z = d => call(d.cdp, () => { const p = document.querySelector("#body p, #body div, #body"); return Math.round(parseFloat(getComputedStyle(p).fontSize) * MarginDiag.zoom().z * 10) / 10; });
try {
  T.head("a phone, 360 wide:"); let d = await device(360, 740, 3, 1, AND(1)), c = d.cdp; await d.boot(); let s = await d.look();
  T.eq("the first screen: the row at the top fits, nothing past the edge", !s.over.length && s.wide <= 0 && s.dots && s.dots.r <= 361, s);
  await d.firstBook(); s = await d.look();
  T.eq("the first page has the whole width, no bar and no tab lies on it", s.view === "note" && s.paper.w >= 355 && !s.fav && !s.jump && !s.tabs, s);
  T.eq("the three dots and the microphone are in sight", s.dots && s.dots.r <= 361 && s.rec && s.rec.r <= 361 && !s.over.length, s);
  await ev(c, `[...document.querySelectorAll(".m5top .m5btn")].pop().click()`); await sleep(400);
  const menu = await ev(c, `document.querySelector(".m5menu") ? document.querySelector(".m5menu").innerText : [...document.querySelectorAll("[role=menu], .menu, .pop")].filter(e => e.getBoundingClientRect().width > 2).map(e => e.innerText).join("|")`);
  T.eq("what had no room in the row is behind them", /Redo/i.test(menu) && /short note/i.test(menu) && /rough|practice|working/i.test(menu), menu.slice(0, 300)); await ev(c, `document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`); await sleep(200);

  T.head("its lists:"); await call(c, async function(){ const C = MarginCore, nb = (await C.allNotebooks())[0]; for (let k = 2; k < 4; k++){ const s = await C.createSection(nb.id, "Chapter " + k, "blue"); for (let i = 1; i < 4; i++) await C.createNote(nb.id, "S" + k + "P" + i, s.id); } });
  const at = await ev(c, `location.hash`); await d.boot(); if (await ev(c, `document.body.dataset.view`) !== "note"){ await ev(c, `location.hash = ${JSON.stringify(at)}`); await sleep(900); }
  s = await d.look(); T.eq("the second start looks like the first", s.view === "note" && !s.fav && !s.jump && !s.tabs && s.paper.w >= 355, s);
  const first = s.name; T.eq("the button for the lists is there", await d.on(".m5side")); s = await d.look();
  T.eq("it shows the sections and, beside them, the pages", s.view === "notebook" && s.sec && s.sec.w > 90 && s.list && s.list.r >= 355 && s.list.w > 190, s);
  T.eq("another section can be tapped", await d.on("#sectionList .row", "Chapter 3")); s = await d.look();
  T.eq("then its pages stand in the list, and nothing else has happened", s.view === "notebook" && await ev(c, `[...document.querySelectorAll("#noteList .row")].filter(r => /S3P/.test(r.textContent)).length === 3`), s);
  T.eq("one of them can be tapped", await d.on("#noteList .row", "S3P2", 1100)); s = await d.look(); T.eq("and is the page one sees", s.view === "note" && s.name === "S3P2", s.name);
  await d.on(".m5side"); s = await d.look(); const inList = s.view === "notebook" && await ev(c, `/Chapter 3/.test((document.querySelector("#sectionList [aria-current=true], #sectionList .sel, #sectionList .on") || {}).textContent)`); await d.on(".m5side", "", 1100); s = await d.look();
  T.eq("the same button goes to the list of that section, and from there back to the page", inList && s.view === "note" && s.name === "S3P2", { inList, v: s.view, n: s.name });

  T.head("typing on it:"); const small = await z(d); await d.tap(150, 320); await sleep(90); await d.tap(150, 320); await sleep(900); const big = await z(d);
  T.eq("letters are at least 13 points high while one types (they are " + small + " on the whole page)", small < 10 && big >= 13, { small, big });
  const text = "A line that is typed on the phone, and which is longer than what its window shows at this size, so that it has to follow"; for (const ch of text){ await c.send("Input.insertText", { text: ch }); } await sleep(500);
  const car = await call(c, () => { const q = getSelection().getRangeAt(0).getClientRects()[0], p = document.getElementById("paper").getBoundingClientRect(); return q ? { x: q.left, y: q.top, l: p.left, r: p.right, t: p.top, b: p.bottom } : null; });
  T.eq("the window follows the cursor", car && car.x >= car.l && car.x <= car.r && car.y >= car.t && car.y <= car.b, car);
  await ev(c, `document.querySelector("#fmtBar [data-i=pen]").click()`); await sleep(700); const back = await z(d), kept = await call(c, async () => MarginCore.getMeta("zr:" + document.getElementById("body").dataset.noteId, null));
  T.eq("with the pen the whole page is back, and no zoom was remembered", Math.abs(back - small) < .2 && (kept == null || Math.abs(kept - 1) < .02), { back, small, kept });
  T.eq("the line is on the page", await ev(c, `document.getElementById("body").textContent.includes(${JSON.stringify(text.slice(0, 40))})`)); await d.close();

  T.head("a tablet, 800 wide:"); d = await device(800, 1230, 1.5, 1, AND(0)); c = d.cdp; await d.boot(); await d.firstBook(); s = await d.look();
  T.eq("the first page has nearly the whole width", s.paper.w >= 740 && !s.fav && !s.jump && !s.tabs, s); T.eq("nothing in the row at the top is cut off", !s.over.length && s.dots && s.dots.r <= 801, s);
  await d.on(".m5side"); s = await d.look(); T.eq("the lists are one tap away", s.view === "note" && s.list && s.list.w > 120, s);
  /* his own library comes by sync: the settings of his other device want the bars */
  await call(c, async function(){ const C = MarginCore, cfg = await C.getMeta("cfg", null) || {}; await C.setMeta("cfg", Object.assign({}, cfg, { favBar: true, jumpBar: true })); }); await d.boot(); await sleep(600); s = await d.look();
  T.eq("settings that come from another device and want the bars bring them up", s.fav && s.jump, s); await d.close();

  T.head("a tablet on which there are notes already:"); d = await device(800, 1230, 1.5, 1, AND(0)); c = d.cdp; await d.boot();
  await call(c, async function(){ const C = MarginCore; await C.createNotebook("Old", "slate"); const c = await C.getMeta("cfg", null) || {}; c.favBar = c.jumpBar = true; delete c.edgeTabs; delete c.listMin; delete c.secMin; await C.setMeta("cfg", c); localStorage.removeItem("margin-bars"); }); await d.boot(); const nb = await call(c, async () => { const C = MarginCore, n = (await C.allNotebooks())[0]; return "#/nb/" + n.id + "/note/" + (await C.notesIn(n.id))[0].id; });
  await ev(c, `location.hash = ${JSON.stringify(nb)}`); await sleep(1200); s = await d.look(); T.eq("nothing has changed for it: bars, tabs and lists as they were", s.fav && s.jump && s.tabs && s.list && s.list.w > 120, s);
  const tabs = async v => { await call(c, v => { const b = document.getElementById("setEdgeTabs"); b.checked = v; b.dispatchEvent(new Event("change")); }, v); await sleep(400); return !!(await d.look()).tabs; };
  const off = await tabs(false), on = await tabs(true); T.eq("the three tabs can be switched off and on", !off && on, { off, on }); await d.close();

  T.head("a laptop, 1366 wide:"); d = await device(1366, 660, 1, 0); c = d.cdp; await d.boot(); await d.firstBook(); s = await d.look();
  T.eq("the lists stand beside the page, no bar lies on it", s.list && s.list.w > 150 && s.sec && !s.fav && !s.jump && !s.tabs && s.paper.w > 800, s); T.eq("nothing in the row at the top is cut off", !s.over.length, s.over); await d.close();

  /* b265: on a wide screen the first page was as wide as the window, with letters of 36 points */
  const wide = () => call(c, () => { const p = document.getElementById("paper").getBoundingClientRect(), s = document.getElementById("body").closest(".sheet").getBoundingClientRect(); return { page: Math.round(s.width), room: Math.round(p.width), side: Math.round(s.left - p.left) }; });
  T.head("a computer, 1900 wide:"); d = await device(1900, 900, 1, 0); c = d.cdp; await d.boot(); await d.firstBook(); let w = await wide(); await ev(c, `document.getElementById("focusBtn").click()`); await sleep(900); const alone = await wide();
  T.eq("the first page is a sheet on the desk, about 1,200 wide with the lists away", alone.page > 1050 && alone.page < 1300 && alone.side > 100 && w.page > 750 && w.page < 1100, [w, alone]); await d.boot(); await sleep(400);
  T.eq("  and at the next start as well", Math.abs((await wide()).page - alone.page) < 6 || Math.abs((await wide()).page - w.page) < 6, [await wide(), alone, w]); await d.close();
  T.head("a tablet lying down, 1400 wide:"); d = await device(1400, 827, 2, 1, AND(0)); c = d.cdp; await d.boot(); await d.firstBook(); w = await wide(); T.eq("its page has the whole width, for the pen", w.page >= w.room - 4, w); await d.close();
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 600)); } finally { T.done(); process.exit(); }
