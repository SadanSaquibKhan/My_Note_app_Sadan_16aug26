/* The app as an app (point 19 of the night plan, 31 Dec 2026).

   The most dangerous line of the install file is its "id". Until now there was none, and then the browser takes the start address.
   Another id than that, and the tablet holds the new version for ANOTHER app: a second icon, and an empty one. The trap: an id is
   not read from the folder of the file but from the root of the server, so "./index.html" is wrong and only the whole path is
   right. So both files are asked at the same address the app really has, and the browser itself says who they are.
   Run: node tests/browser-run.mjs install */
import { createServer } from "node:http"; import { readFile } from "node:fs/promises"; import { join, normalize, dirname } from "node:path"; import { fileURLToPath } from "node:url";
import { CDP, Cdp, ev, sleep, kit, waitFor } from "./_browser.mjs"; import { qrFromPath } from "./_qrread.mjs";
const T = kit(), root = normalize(join(dirname(fileURLToPath(import.meta.url)), "..")), AT = "/My_Note_app_Sadan_16aug26/";
let plain = false, off = false; const TYPES = { html: "text/html", js: "text/javascript", webmanifest: "application/manifest+json", png: "image/png", jpg: "image/jpeg", json: "application/json" };
const srv = createServer(async (q, a) => { try { if (off) { q.socket.destroy(); return; } let p = decodeURIComponent(q.url.split("?")[0]); if (!p.startsWith(AT)) throw 0; p = p.slice(AT.length) || "index.html"; let b = await readFile(normalize(join(root, p)));
  if (plain && p === "manifest.webmanifest") { const m = JSON.parse(b); delete m.id; b = JSON.stringify(m); } a.writeHead(200, { "content-type": TYPES[p.split(".").pop()] || "application/octet-stream", "cache-control": "no-store" }); a.end(b); } catch (e) { a.writeHead(404); a.end(); } });
await new Promise(r => srv.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${srv.address().port}${AT}`;
const tab = async () => { const t = await (await fetch(`${CDP}/json/new?about:blank`, { method: "PUT" })).json(), c = await Cdp.attach(t.webSocketDebuggerUrl); await c.send("Page.enable"); await c.send("Runtime.enable"); await c.send("Network.enable"); return { c, close: () => fetch(`${CDP}/json/close/${t.id}`).catch(() => {}) }; };
try {
  T.head("the same app as before:");
  const ids = []; for (plain of [true, false]) { const { c, close } = await tab(); await c.send("Page.navigate", { url: BASE + "index.html" }); await waitFor(c, `typeof MarginCore === "object"`, "the app"); const r = await c.send("Page.getAppId"), m = await c.send("Page.getAppManifest"); ids.push([r.appId, r.recommendedId, (m.errors || []).map(e => e.message)]); await close(); }
  T.eq("the browser takes it for the app that is installed already", !!ids[0][0] && ids[0][0] === ids[1][0], ids);
  T.eq("and finds nothing to complain about in the file", !ids[1][2].length, ids[1][2]);
  const m = JSON.parse(await readFile(join(root, "manifest.webmanifest"), "utf8"));
  T.eq("start and place are untouched", m.start_url === "./index.html" && m.scope === "./", [m.start_url, m.scope]);
  let bad = []; for (const i of [...m.icons, ...(m.screenshots || []), ...(m.shortcuts || []).flatMap(x => x.icons)]) { const b = await readFile(join(root, i.src)).catch(() => null); let w = 0, h = 0; if (b && b[0] === 0x89) { w = b.readUInt32BE(16); h = b.readUInt32BE(20); } else if (b) for (let k = 2; k < b.length - 9;) { if (b[k] !== 0xff) break; const t = b[k + 1]; if (t >= 0xc0 && t <= 0xc3) { h = b.readUInt16BE(k + 5); w = b.readUInt16BE(k + 7); break; } k += 2 + b.readUInt16BE(k + 2); } if (w + "x" + h !== i.sizes) bad.push([i.src, i.sizes, w + "x" + h]); }
  T.eq("every picture it names is there, in the size it says", !bad.length, bad);
  /* what Chrome asks of the pictures in its install window: 320 to 3840, not longer than 2.3 times as wide, one shape for each kind, JPEG or PNG; at most five upright and eight wide ones are shown */
  const shots = m.screenshots || [], of = k => shots.filter(x => x.form_factor === k).map(x => x.sizes.split("x").map(Number)), good = l => l.length >= 3 && l.every(([w, h]) => Math.min(w, h) >= 320 && Math.max(w, h) <= 3840 && Math.max(w, h) / Math.min(w, h) <= 2.3 && w * l[0][1] === h * l[0][0]);
  T.eq("the browser's own window for installing gets pictures, upright and wide, as it wants them", good(of("narrow")) && good(of("wide")) && of("narrow").length <= 5 && shots.every(x => x.label && /^image\/(jpeg|png)$/.test(x.type)), shots.map(x => x.sizes));

  T.head("found where one looks for it (his picture of 2 January 2027):");
  { const { c, close } = await tab(); const more = `(function(){ var b = [].slice.call(document.querySelectorAll("button")).find(function(x){ return /^More/.test(x.title || "") && x.offsetWidth; }); b.click(); })()`, item = `document.querySelector(".m5menu:not([hidden]) #inItem")`, win = `document.querySelector("#inDlg[open]")`;
    const up = async q => { await c.send("Page.navigate", { url: BASE + "index.html" + (q || "") }); await waitFor(c, `typeof MarginCore === "object" && document.body.classList.contains("m5") && !!document.querySelector("#homeFind")`, "the app"); await sleep(900); };
    const fake = `(function(){ var e = new Event("beforeinstallprompt", { cancelable: true }); e.prompt = function(){ window.__asked = (window.__asked || 0) + 1; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome: window.__say || "dismissed" }); window.dispatchEvent(e); return e.defaultPrevented; })()`;
    await up(); T.eq("the browser's own line about it is held back", await ev(c, fake)); await ev(c, more); await sleep(300); T.eq("the three dots on Home have it, as long as this is a tab", await ev(c, `${item} && ${item}.textContent`) === "Install as an app"); await ev(c, `${item}.click()`); await sleep(300);
    T.eq("one press, and the browser asks", await ev(c, "window.__asked") === 1 && !await ev(c, `!!${win}`)); await ev(c, more); await sleep(250); await ev(c, `${item}.click()`); await sleep(300);
    T.eq("it asks only once: after a no the way is shown in words", await ev(c, "window.__asked") === 1 && await ev(c, `!!${win} && ${win}.querySelectorAll(".insteps li").length >= 2 && /address bar/.test(${win}.textContent)`));
    await ev(c, `[].slice.call(${win}.querySelectorAll(".m5seg button"))[0].click()`); await sleep(200); const sq = await ev(c, `(function(){ var g = ${win}.querySelector(".inqr svg"), r = g.getBoundingClientRect(); return [g.firstChild.getAttribute("d"), +g.getAttribute("viewBox").split(" ")[2], r.width, getComputedStyle(g).backgroundColor]; })()`), read = qrFromPath(sq[0], sq[1]);
    T.eq("for another device the address stands there as a square for its camera, and the square says the address", read.text === BASE, read.text); T.eq("dark on white, and no dot smaller than three pixels", sq[3] === "rgb(255, 255, 255)" && sq[2] / sq[1] >= 3, sq.slice(1));
    const kinds = await ev(c, `[].slice.call(${win}.querySelectorAll(".m5seg button")).map(function(b, i){ [].slice.call(${win}.querySelectorAll(".m5seg button"))[i].click(); return [b.textContent, ${win}.querySelectorAll(".insteps li").length, ${win}.scrollWidth <= ${win}.clientWidth + 1]; })`);
    T.eq("Android, Windows, iPad and Mac each have their steps", kinds.length === 4 && kinds.every(k => k[1] >= 2 && k[2]), kinds);
    await c.send("Page.addScriptToEvaluateOnNewDocument", { source: `Object.defineProperty(navigator, "standalone", { get: () => !!window.__app });` });
    await up(); await ev(c, `window.__app = true; 1`); await ev(c, more); await sleep(300); T.eq("the app itself does not offer to install the app", !await ev(c, `!!${item}`) && await ev(c, `!!document.querySelector(".m5menu:not([hidden])")`));
    await ev(c, `document.getElementById("installBtn").click()`); await sleep(300); T.eq("there Settings speaks of another device at once", await ev(c, `!!${win} && !!${win}.querySelector(".inqr svg") && ${win}.querySelector(".m5seg [aria-pressed=true]").textContent`) === "Android");

    T.head("said once, to somebody who writes in a tab:");
    const said = `!document.getElementById("notice").hidden && /among the apps of this device/.test(document.getElementById("noticeText").textContent)`;
    await up(); await ev(c, `(async () => { const n = await MarginCore.createNotebook("Physics", "blue"); await MarginCore.setMeta("lastBackup", Date.now()); return 1; })()`);
    await up(); await ev(c, fake); await sleep(9200); T.eq("not on the first day", !await ev(c, said) && await ev(c, `MarginCore.getMeta("instSaid", 0).then(t => Date.now() - t < 60000)`));
    await ev(c, `MarginCore.setMeta("instSaid", Date.now() - 3 * 864e5)`); await up(); await ev(c, fake); await waitFor(c, said, "the question", 16000).catch(() => {}); T.eq("after two days it is asked", await ev(c, said), await ev(c, `document.getElementById("noticeText").textContent`));
    await ev(c, `document.getElementById("noticeNo").click()`); await up(); await ev(c, fake); await sleep(9800); T.eq("and never again", !await ev(c, said));

    T.head("held or clicked with the right button, the icon starts one thing:");
    const pages = `MarginCore.allNotebooks().then(async l => { const i = l.find(n => n.name === "Inbox"); return i ? (await MarginCore.notesIn(i.id)).length : 0; })`, go = m.shortcuts.map(x => x.url.replace("./index.html", ""));
    T.eq("three of them, in the app's own folder", go.length === 3 && m.shortcuts.every(x => x.url.startsWith("./index.html?do=")) && m.note_taking.new_note_url === m.shortcuts[0].url, go);
    const open = async q => { await c.send("Page.navigate", { url: BASE + "index.html" + q }); await waitFor(c, `typeof MarginCore === "object" && document.body.classList.contains("m5")`, "the app"); }, writing = `document.body.dataset.view === "note" && !!document.getElementById("body").dataset.noteId`;
    await open(go[0]); await waitFor(c, writing, "a page", 12000).catch(() => {}); T.eq("Quick note: a new page in the Inbox stands open", await ev(c, writing) && await ev(c, pages) === 1, await ev(c, pages)); T.eq("and the word is gone from the address", !/do=/.test(await ev(c, "location.href")));
    await sleep(600); await c.send("Page.reload"); await waitFor(c, `typeof MarginCore === "object" && document.body.classList.contains("m5")`, "the app"); await sleep(3500); T.eq("loaded again, it does not make another one", await ev(c, pages) === 1, await ev(c, pages));
    await c.send("Page.addScriptToEvaluateOnNewDocument", { source: `if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async function(){ const a = new AudioContext(), o = a.createOscillator(), d = a.createMediaStreamDestination(); o.connect(d); o.start(); window.__mic = (window.__mic || 0) + 1; return d.stream; };` });
    await open(go[1]); await waitFor(c, `window.__mic === 1 && document.getElementById("recBtn").classList.contains("on")`, "the recording", 15000).catch(() => {}); T.eq("Record: a new page, and the recording runs", await ev(c, "window.__mic") === 1 && await ev(c, pages) === 2 && await ev(c, writing), [await ev(c, "window.__mic"), await ev(c, pages), await ev(c, `document.getElementById("recBtn").className`)]);
    await ev(c, `document.getElementById("recBtn").click()`); await sleep(1200); await open(go[2]); await waitFor(c, `document.activeElement && document.activeElement.id === "homeFind"`, "the field", 12000).catch(() => {}); T.eq("Search my notes: Home, and one can type at once", await ev(c, `document.body.dataset.view + " " + document.activeElement.id`) === "home homeFind", await ev(c, `document.body.dataset.view + " " + document.activeElement.id`));
    T.eq("none of it made a page that was not asked for", await ev(c, pages) === 2); await close(); }

  T.head("started without the internet:");
  const { c, close } = await tab(); await c.send("Page.navigate", { url: BASE + "index.html" }); await waitFor(c, `typeof MarginCore === "object"`, "the app");
  await waitFor(c, `navigator.serviceWorker.ready.then(r => !!r.active && r.active.state === "activated")`, "the helper in the background", 30000);
  await waitFor(c, `caches.keys().then(async k => { const c = await caches.open(k.find(x => /^margin-20/.test(x))); return (await c.keys()).length >= 10; })`, "everything laid by", 30000).catch(() => {});
  off = true; srv.closeAllConnections();
  await c.send("Page.navigate", { url: BASE + "index.html" }); await waitFor(c, `typeof MarginCore === "object" && document.readyState === "complete"`, "the app without the net", 20000); T.eq("the app opens", true);
  T.eq("formulas and PDF pages work too: their programs were laid by", await ev(c, `Promise.all(["./pdf.min.js", "./pdf.worker.min.js", "./sync-client.js"].map(u => fetch(u).then(r => r.ok, () => false))).then(l => l.every(Boolean))`) && await ev(c, `typeof katex === "object"`));
  for (const p of ["privacy.html", "licences.html"]) { await c.send("Page.navigate", { url: BASE + p }); await sleep(700); T.eq(p + " can be read as well", await ev(c, `/Nibleaf/.test(document.title) && !document.getElementById("body")`), await ev(c, "document.title")); }
  await close();
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 600)); }
finally { srv.close(); srv.closeAllConnections(); T.done(); }
