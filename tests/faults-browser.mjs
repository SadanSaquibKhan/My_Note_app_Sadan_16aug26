/* The app's own faults (the night of 30 Dec 2026): a small list on this device of what went wrong, and "Report a problem" in Settings.

   Before: a promise that failed was heard by nobody, and there was nothing one could have looked at afterwards.
   What may get into the list is tried in faults.mjs with thousands of errors; here the real app makes real ones, with made-up private words in
   its notes, and a finger, the pen and the keyboard go through the window. SHOTS=<folder> keeps pictures of it.
   Run: node tests/browser-run.mjs faults */
import { openTab, makeFixture, openNote, call, ev, sleep, kit, waitFor, APP } from "./_browser.mjs";
import { makeLecture } from "./_lecture.mjs"; import { writeFileSync } from "node:fs";
const T = kit(), [W, H] = process.env.MARGIN_W ? [+process.env.MARGIN_W, +process.env.MARGIN_H] : [876, 1351];
const tab = await openTab({ width: W, height: H, dpr: 1 }), cdp = tab.cdp;
await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.confirm = () => true; window.alert = () => {}; window.__shared = []; navigator.share = d => { __shared.push(d); return __noShare ? Promise.reject(new DOMException("Share canceled", __noShare)) : Promise.resolve(); }; window.__noShare = ""; window.__dl = [];
  window.__keys = {}; try { const ms = navigator.mediaSession, was = ms.setActionHandler.bind(ms); ms.setActionHandler = (k, f) => { __keys[k] = f; was(k, f); }; } catch (e) {}
  (function(){ const c = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function(){ if (this.download){ const n = this.download; fetch(this.href).then(r => r.text()).then(t => __dl.push([n, t])); return; } return c.call(this); }; })();` });
const list = () => ev(cdp, `window.MarginFaults ? MarginFaults.list() : null`), raw = () => ev(cdp, `localStorage.getItem("margin-faults") || ""`), says = () => ev(cdp, `(document.getElementById("rpSays") || {}).textContent || ""`), said = () => ev(cdp, `(document.getElementById("rpSaid") || {}).textContent || ""`);
const shot = async name => { if (process.env.SHOTS) writeFileSync(process.env.SHOTS + "/" + name + ".png", Buffer.from((await cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64")); };
const spot = css => call(cdp, function(css){ const e = [...document.querySelectorAll(css)].find(e => e.offsetWidth); if (!e) return null; e.scrollIntoView({ block: "nearest" }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, css);
const finger = async css => { const p = await spot(css); if (!p) return false; await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: p[0], y: p[1], id: 1 }] }); await sleep(40); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(300); return true; };
const pen = async css => { const p = await spot(css); if (!p) return false; const o = { x: p[0], y: p[1], pointerType: "pen" }; await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...o }); await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", button: "left", buttons: 1, clickCount: 1, force: .5, ...o }); await sleep(40); await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", button: "left", buttons: 0, clickCount: 1, ...o }); await sleep(300); return true; };
const key = async (k, code) => { await cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: k, code: k, windowsVirtualKeyCode: code }); if (k === "Enter") await cdp.send("Input.dispatchKeyEvent", { type: "char", key: k, text: "\r" }); await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code: k, windowsVirtualKeyCode: code }); await sleep(250); };
const open = () => ev(cdp, `[...document.querySelectorAll("dialog[open]")].map(d => d.id).join()`), row = `.sxfront [data-go="report"]`, btn = n => `#rpDlg .rpdo button:nth-child(${n})`;
const PRIVATE = ["Hedwig", "Zuckerkrankheit", "liebeskummer"], clean = t => PRIVATE.every(w => !t.toLowerCase().includes(w.toLowerCase()));

try {
  const fx = await makeFixture(cdp, { pages: 3, lines: 8 });
  await call(cdp, async function(id, w){ await MarginCore.saveNote(id, { title: "S1P2 " + w[0], html: "<p>" + w[0] + " and the " + w[1] + "</p>" }); }, fx.pages[1].id, PRIVATE);
  await openNote(cdp, fx, 1, { immerse: false });

  T.head("a start and an open page:");
  T.eq("the app makes no fault by itself", (await list() || [0]).length === 0, await list());

  T.head("a fault, a promise that failed, and what the app only wrote to the console:");
  await call(cdp, function(){
    const t = document.getElementById("noteTitle").value + " " + document.getElementById("body").textContent;
    setTimeout(function(){ throw new TypeError("The page " + t + " is not a function"); }, 0);
    Promise.reject(new Error("No page \u201c" + t + "\u201d"));
    MarginCore.saveNote({ toString(){ throw new RangeError(t); } }, { title: t });                              /* (storage refuses it as a name: DataError) the app's own code, asked with nonsense */
    fetch("http://127.0.0.1:1/" + encodeURIComponent(t)).catch(function(e){ console.error(t, e); });
  });
  await waitFor(cdp, `window.MarginFaults && MarginFaults.list().length >= 4`, "four faults", 8000).catch(() => {});
  const l = await list() || [];
  T.eq("all four are in the list, with their kind", l.length === 4 && ["TypeError", "Error", "DataError"].every(k => l.some(f => f.k === k)) && l.some(f => f.m === "is not a function") && l.some(f => f.m === "Failed to fetch"), l);
  T.eq("each says where, when, in which build and what was on the screen", l.length && l.every(f => f.w === "a page" && /^b\d+$/.test(f.b) && Math.abs(Date.now() - f.t) < 60000) && l.some(f => /index\.html:\d+:\d+/.test(f.p)), l);
  T.eq("not a word of the page is in it", l.length > 0 && clean(await raw()), await raw());
  T.eq("he is not disturbed: no message, no window", await ev(cdp, `document.getElementById("notice").hidden && !document.querySelector("dialog[open]") && (document.getElementById("shSaid") || { hidden: true }).hidden`));
  const own = await call(cdp, async function(){ const db = await new Promise((y, n) => { const r = indexedDB.open("margin"); r.onsuccess = () => y(r.result); r.onerror = n; }); let hit = []; for (const s of db.objectStoreNames){ const all = await new Promise(y => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => y(r.result); }); if (/margin-faults|"DataError"/.test(JSON.stringify(all))) hit.push(s); } db.close(); return hit; });
  T.eq("and it is not among the notes", own.length === 0, own);
  await openNote(cdp, fx, 0, { immerse: false });
  T.eq("it is still there after the app was closed and opened", (await list() || []).length === 4);

  T.head("the row in Settings, with a finger:");
  await ev(cdp, `document.getElementById("setBtn").click()`); await sleep(400); await shot("1-settings");
  T.eq("one row \u201cReport a problem\u201d under Help", await ev(cdp, `(function(){ const r = document.querySelectorAll('${row}'); return r.length === 1 && /^Report a problem/.test(r[0].textContent) && /Help/.test(r[0].closest(".sxgroup").textContent); })()`));
  await finger(row); T.eq("a tap opens the window over Settings", await open() === "setDlg,rpDlg", await open());
  const asked = []; cdp.ws.addEventListener("message", e => { const m = JSON.parse(String(e.data)); if (m.method === "Network.requestWillBeSent" && !/^(blob|data):/.test(m.params.request.url)) asked.push(m.params.request.url); });
  const look = () => call(cdp, function(){ const d = document.getElementById("rpDlg"), r = d.getBoundingClientRect(), b = d.querySelector(".ffbody"), small = [...d.querySelectorAll("button, textarea")].filter(e => e.offsetWidth && (e.offsetHeight < 40 || e.offsetWidth < 40)).map(e => e.textContent || e.className); return { fits: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, wide: b.scrollWidth <= b.clientWidth, small, words: document.getElementById("rpWords").value }; });
  let s = await look(); T.eq("it fits on the screen, everything in it is big enough for a finger", s.fits && s.wide && !s.small.length, s);
  T.eq("the box for his words is empty, and comes before the rest", s.words === "" && await ev(cdp, `!!(document.getElementById("rpWords").compareDocumentPosition(document.getElementById("rpSays")) & 4)`));
  let t = await says();
  T.eq("it shows what goes out: build, device, screen, the faults", /\nBuild: b\d+\nDevice: .+\nScreen: \d+ \u00d7 \d+, \u00d7 [\d.]+\n/.test(t) && /\n1\. \w+/.test(t) && /\n4\. \w+/.test(t) && !/\n5\. /.test(t) && !/undefined|NaN|null\b(?! )/.test(t), t);
  T.eq("and no word of a note, no address", clean(t) && !/https?:|127\.0\.0\.1|nb_|nt_/.test(t), t);

  T.head("his words, and three ways out, all by his own hand:");
  await finger("#rpWords"); await cdp.send("Input.insertText", { text: "I pressed Undo and the page went white." }); await sleep(120); t = await says();
  T.eq("what he writes stands in it at once", t.includes("What happened: I pressed Undo and the page went white."), t.slice(0, 200)); await shot("2-window");
  await cdp.send("Browser.grantPermissions", { permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] }).catch(() => {});
  await finger(btn(1)); await waitFor(cdp, `document.getElementById("rpSaid").textContent !== ""`, "an answer to Copy", 4000).catch(() => {});
  T.eq("Copy: exactly what is shown is on the clipboard, and it says so", /^Copied\./.test(await said()) && await ev(cdp, `navigator.clipboard.readText().then(t => t.replace(/\\r/g, ""))`) === t, await said());
  await pen(btn(2)); await waitFor(cdp, `window.__dl.length`, "the file", 4000).catch(() => {}); const f = (await ev(cdp, `window.__dl`))[0] || [];
  T.eq("Save as a file, with the pen: a text with the date in its name, exactly what is shown", /^margin-problem_\d{4}-?\d\d-?\d\d.*_v1\.txt$/.test(f[0] || "") && f[1] === t, f[0]);
  await finger(btn(3)); const sh = await ev(cdp, `window.__shared`); T.eq("Share: the tablet's own list, with exactly this text", sh.length === 1 && sh[0].text === t && !sh[0].url, sh);
  await ev(cdp, `__noShare = "AbortError"; document.getElementById("rpSaid").textContent = ""`); await finger(btn(3)); T.eq("he changes his mind while sharing: nothing is said, and that is no fault", await said() === "" && (await list()).length === 4, await said());
  await ev(cdp, `__noShare = "NotAllowedError"`); await finger(btn(3)); T.eq("sharing does not work: it says what to do instead", /Copy it, or save it/.test(await said()), await said());
  await ev(cdp, `navigator.clipboard.writeText = () => Promise.reject(new DOMException("Write permission denied.", "NotAllowedError"))`); await finger(btn(1));
  T.eq("copying is not allowed: the text is marked, and it says how", /long press/.test(await said()) && (await ev(cdp, `String(getSelection())`)).trim() === t.trim(), await said());
  T.eq("the app itself sent nothing anywhere", asked.length === 0, asked);

  T.head("closing, and what stays:");
  await finger("#rpDlg .ffx"); T.eq("the cross closes it, Settings stand as before", await open() === "setDlg", await open());
  T.eq("the row can be reached and pressed with the keyboard", await call(cdp, function(css){ const r = document.querySelector(css); r.focus(); return document.activeElement === r; }, row)); await key("Enter", 13);
  T.eq("it is open again, his words are still there", await open() === "setDlg,rpDlg" && (await look()).words.startsWith("I pressed Undo"), await open());
  const way = []; await ev(cdp, `document.querySelector("#rpDlg .ffx").focus()`); for (let i = 0; i < 7; i++){ await key("Tab", 9); way.push(await ev(cdp, `(function(e){ return e.closest("#rpDlg") ? e.id || e.textContent : "out"; })(document.activeElement)`)); }
  T.eq("Tab goes through all of it in order", way.join().startsWith("rpWords,rpSays,Copy,Save as a file,Share,rpNone"), way);
  await key("Escape", 27); T.eq("Escape closes this window, not the one under it", await open() === "setDlg", await open());
  const again = async () => { await ev(cdp, `document.querySelectorAll("dialog[open]").forEach(d => d.close()); document.getElementById("setBtn").click()`); await sleep(300); };
  await again(); await ev(cdp, `document.querySelector('${row}').click()`); await sleep(200); await ev(cdp, `document.getElementById("rpDlg").requestClose ? document.getElementById("rpDlg").requestClose() : document.getElementById("rpDlg").close()`); await sleep(200);
  T.eq("the tablet's own Back does the same", await open() === "setDlg", await open());
  await again(); await ev(cdp, `document.querySelector('.sxfront [data-go="guide"]').click()`); await sleep(300); await key("Escape", 27); T.eq("and the guide over Settings closes the same way", await open() === "setDlg", await open());
  await again(); await ev(cdp, `document.getElementById("sxFind").focus()`); await cdp.send("Input.insertText", { text: "error" }); await sleep(200);
  T.eq("\u201cerror\u201d finds it in Settings", await finger(".sxhits button.sxrow") && await open() === "setDlg,rpDlg", await open());

  T.head("the list is emptied:");
  await finger("#rpNone"); T.eq("nothing is left of it, the button goes, his words stay", (await list()).length === 0 && await raw() === "" && /no fault so far/.test(await says()) && !(await spot("#rpNone")) && (await look()).words !== "", await says());
  await ev(cdp, `document.querySelector("#rpDlg .ffx").click(); document.getElementById("setClose").click()`); await sleep(200);
  await ev(cdp, `setTimeout(function(){ Promise.reject(new Error("x")); }, 0)`); await sleep(300); T.eq("the next fault is noted again", (await list()).length === 1);

  T.head("in the dark:");
  await ev(cdp, `document.body.classList.add("dark"); document.getElementById("faultBtn").click()`); await sleep(300); await shot("3-dark");
  const con = await call(cdp, function(){ const rgb = s => (s.match(/[\d.]+/g) || []).map(Number), lum = c => c.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
    const back = e => { let c = [0, 0, 0], a = 0; for (; e; e = e.parentElement){ const b = rgb(getComputedStyle(e).backgroundColor), k = b.length > 3 ? b[3] : b.length ? 1 : 0; c = c.map((v, i) => v + (1 - a) * k * (b[i] || 0)); a += (1 - a) * k; if (a > .98) break; } return c; };
    return [...document.querySelectorAll("#rpDlg h3, #rpDlg p, #rpDlg label, #rpDlg pre, #rpDlg button, #rpDlg textarea")].filter(e => e.offsetWidth && (e.textContent || e.value)).map(e => { const a = lum(rgb(getComputedStyle(e).color)), b = lum(back(e)); return [e.className || e.tagName, Math.round((Math.max(a, b) + .05) / (Math.min(a, b) + .05) * 10) / 10]; }); });
  T.eq("everything can be read (at least 4.5 to 1)", con.length > 6 && con.every(c => c[1] >= 4.5), con);

  T.head("faults the app made by itself, and makes no more:");
  await ev(cdp, `document.querySelectorAll("dialog[open]").forEach(d => d.close()); document.body.classList.remove("dark"); MarginFaults.clear()`);
  const lx = await makeLecture(cdp); await openNote(cdp, lx, 0, { immerse: false });
  await call(cdp, async function(id){ delete __keys.seekforward; const p = window.MarginRec.play(id, 10); for (let i = 0; i < 4000 && !__keys.seekforward; i++) await (i % 50 ? null : new Promise(r => setTimeout(r, 0))); __keys.play(); __keys.pause(); await p; }, lx.audio); await sleep(600);
  T.eq("play and pause on a headset while the sound is still being fetched: no promise fails unheard", (await list()).length === 0, await list());
} catch (e){ T.eq("the run got to its end", false, String(e && e.stack || e).slice(0, 700)); }
await tab.close(); T.done("faults");
