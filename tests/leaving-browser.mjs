/* "Your account" for somebody who was invited (night of 30 Dec 2026, point 7): the notes in one file, and "Delete my account", which asks twice,
   only marks, can be taken back for thirty days, and leaves the notes on the device alone. The server's half is tests/leaving.mjs.
   NOT released: it deletes in the end, so it waits for the owner's yes.   Run: node tests/browser-run.mjs leaving     (SHOT=<folder>: pictures) */
import { fileURLToPath } from "node:url";
import { writeFileSync } from "node:fs";
import { APP, kit, sleep } from "./_browser.mjs";
import { dumpAll, openDevice } from "./_twodev.mjs";
import { startSyncServer } from "./_syncserver.mjs";
const T = kit(), SIZE = { width: 876, height: 1351 }, SHOT = process.env.SHOT, worker = fileURLToPath(new URL("../sync-server/worker.js", import.meta.url));
const srv = await startSyncServer({ workerPath: worker, key: "owners-word" });
const until = async (f, ms = 12000) => { const t = Date.now(); for (;;) { let v; try { v = await f(); } catch (e) { v = null; } if (v || Date.now() - t > ms) return v; await sleep(80); } };
const snap = async (d, n) => { if (SHOT) { await sleep(250); writeFileSync(`${SHOT}/lv_${n}.png`, Buffer.from((await d.cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64")); } };
/* a tap in the middle of the first thing that can be seen and has these words (or none) */
const tap = async (d, css, words) => {
  const at = await until(() => d.call(function (css, words) {
    const e = [...document.querySelectorAll(css)].find(e => e.getBoundingClientRect().width > 0 && !e.disabled && (!words || e.textContent.indexOf(words) >= 0)); if (!e) return null;
    const box = e.closest(".sxview, .sxfront"); let r = e.getBoundingClientRect(); if (box) { const b = box.getBoundingClientRect(); if (r.top < b.top || r.bottom > b.bottom) { e.scrollIntoView({ block: "center" }); r = e.getBoundingClientRect(); } }
    const p = [r.left + r.width / 2, r.top + r.height / 2], hit = document.elementFromPoint(p[0], p[1]); return hit && (e === hit || e.contains(hit) || hit.contains(e)) ? p : null; }, css, words || ""), 5000);
  if (!at) throw new Error(d.name + ": nothing to tap: " + css + " " + (words || ""));
  const m = (type, o) => d.cdp.send("Input.dispatchMouseEvent", { type, x: at[0], y: at[1], button: "left", clickCount: 1, ...o });
  await d.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: at[0], y: at[1] }); await m("mousePressed", { buttons: 1 }); await sleep(20); await m("mouseReleased"); await sleep(160);
};
const page = d => d.call(() => document.getElementById("setDlg").open ? document.getElementById("setDlg").dataset.sx : "");
const ask = d => d.call(() => { const D = document.getElementById("ppDlg"); return D && D.open ? { title: D.querySelector("h3").textContent, words: [...D.querySelectorAll("p")].map(p => p.textContent).join(" "), buttons: [...D.querySelectorAll("button")].map(b => b.textContent) } : null; });
const asked = (d, re) => until(async () => { const a = await ask(d); return a && a.buttons.length && (!re || re.test(a.title + " " + a.words)) ? a : null; });
const rows = d => d.call(() => [...document.querySelectorAll("#ppBox .pprow")].map(r => ({ n: +r.dataset.n, name: r.querySelector(".sxname").textContent, how: r.querySelector(".sxnow").textContent, buttons: [...r.querySelectorAll("button")].map(b => b.textContent) })));
const settings = async (d, to) => { await d.ev(`(document.getElementById("setDlg").open || document.getElementById("setBtn").click(), true)`); await sleep(350); if (to) { await tap(d, '.sxfront [data-go="sync"]'); await sleep(250); } };
const people = async d => { await shut(d); await settings(d, "sync"); await tap(d, '.sxpage[data-page="sync"] button.sxrow', "People"); await sleep(500); };
const shut = async d => { await d.ev(`(document.getElementById("setDlg").open && document.getElementById("setClose").click(), true)`); await sleep(250); };
const creds = d => d.call(async () => [await MarginCore.getMeta("syncUrl", ""), await MarginCore.getMeta("syncKey", "")]);
const code = o => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url"), inside = link => JSON.parse(Buffer.from(link.split("#join=")[1], "base64url").toString());
/* everywhere these words could have been left behind */
const traces = (d, words) => d.call(async function (words) {
  const out = [], look = (where, x) => { let s = ""; try { s = JSON.stringify(x) || ""; } catch (e) {} words.forEach(w => { if (s.indexOf(w) >= 0) out.push(where + ": " + w.slice(0, 8)); }); };
  look("address", location.href); look("localStorage", Object.assign({}, localStorage)); look("sessionStorage", Object.assign({}, sessionStorage)); look("state", history.state);
  for (const { name } of await indexedDB.databases()) { const db = await new Promise((a, b) => { const r = indexedDB.open(name); r.onsuccess = () => a(r.result); r.onerror = () => b(r.error); });
    for (const s of Array.from(db.objectStoreNames)) look(name + "/" + s, await new Promise((a, b) => { const q = db.transaction([s]).objectStore(s).getAll(); q.onsuccess = () => a(q.result); q.onerror = () => b(q.error); })); db.close(); }
  for (const c of await caches.keys()) look("cache " + c, (await (await caches.open(c)).keys()).map(r => r.url));
  return out; }, words);
const back = async d => (await d.cdp.send("Page.getNavigationHistory")).entries.map(e => e.url);
const visit = async (d, link) => { await d.cdp.send("Page.navigate", { url: link }); await sleep(150); await d.wait(`document.readyState === "complete" && typeof MarginCore === "object"`, "the link to open"); };
const open = (d, link) => d.ev(`location.hash = ${JSON.stringify("#join=" + link)}`), tail = link => link.split("#join=")[1];                   /* into a window that is open already */
const note = (d, book, words) => d.call(async function (book, words) { const C = MarginCore, nb = await C.createNotebook(book, "blue"), n = (await C.notesIn(nb.id))[0]; await C.saveNote(n.id, { html: "<p>" + words + "</p>" }); return n.id; }, book, words);
const has = (d, words) => d.call(async words => (await MarginCore.allNotes()).some(n => (n.html || "").indexOf(words) >= 0), words);
const quiet = `window.__asked = 0; window.confirm = function(){ window.__asked++; return false; };`, all = [];
const device = async name => { const d = await openDevice(name, SIZE); await d.cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: quiet }); await d.boot(); all.push(d); return d; };
const shelf = n => srv.shelf(srv.db.prepare("SELECT room FROM people WHERE n = ?").get(n).room).prepare("SELECT body FROM records").all().map(r => String(r.body)).join("\n"), table = () => srv.db.prepare("SELECT body FROM records").all().map(r => String(r.body)).join("\n");

const mine = async d => { await shut(d); await settings(d, "sync"); await tap(d, '.sxpage[data-page="sync"] button.sxrow', "Your account"); await until(() => d.ev(`!!document.getElementById("ppGo") || !!document.getElementById("ppKeep")`), 4000); };
const text = d => d.ev(`document.getElementById("ppMine").textContent`), row = (d, w) => d.call(w => [...document.querySelectorAll('.sxpage[data-page="sync"] button.sxrow')].some(b => b.textContent.indexOf(w) >= 0 && b.offsetWidth > 0), w), gone = () => srv.db.prepare("SELECT gone FROM people").get().gone;
try {
  const p = await (await fetch(srv.url + "/people", { method: "POST", headers: { "x-margin-key": "owners-word" }, body: JSON.stringify({ name: "Asha" }) })).json(), link = APP + "#join=" + code({ u: srv.url, k: p.key, n: "Asha" });
  const O = await device("owner"), A = await device("asha"); await O.syncOn(srv.url, "owners-word"); await O.sync(); await visit(A, link); await asked(A); await tap(A, "#ppDlg button", "Yes"); await asked(A, /now/); await tap(A, "#ppDlg button", "OK"); await note(A, "Biology", "ASHASWORDS one"); await A.sync();
  T.head("who sees it:"); await settings(O, "sync"); T.eq("the owner has no such row", !(await row(O, "Your account"))); await shut(O); await settings(A, "sync"); T.eq("somebody who was invited has it", await row(A, "Your account"));
  await mine(A); await snap(A, "1_mine"); T.eq("it says where the notes lie, and offers both", /You use Margin as Asha/.test(await text(A)) && /Take my notes with me/.test(await text(A)) && /Delete my account/.test(await text(A)), await text(A));
  T.head("the notes in one file:"); await A.ev(`(function(){ const o = URL.createObjectURL; URL.createObjectURL = function(b){ if (b instanceof Blob && /json/.test(b.type)) window.__file = b; return o.call(URL, b); }; HTMLAnchorElement.prototype.click = function(){}; })()`); await tap(A, "#ppTake"); await until(() => A.ev("!!window.__file")); const file = await A.ev("window.__file ? window.__file.text() : ''");
  T.eq("everything is in it, the key is not", file.includes("ASHASWORDS") && !file.includes(p.key), file.length);
  T.head("deleting asks twice:"); await mine(A); await tap(A, "#ppGo button, button#ppGo"); let q = await asked(A); await snap(A, "2_ask"); T.eq("first what will happen", q && /30 days/.test(q.words) && q.buttons.join() === "Keep it,Go on", q); await tap(A, "#ppDlg button", "Keep it"); T.eq("Keep it: nothing happens", !gone() && !(await ask(A)));
  await tap(A, "#ppGo"); await asked(A); await tap(A, "#ppDlg button", "Go on"); q = await asked(A, /saved your notes/); T.eq("then whether the notes are saved", q && q.buttons.join() === "Keep it,Delete my account", q); await tap(A, "#ppDlg button", "Keep it"); T.eq("Keep it: still nothing", !gone());
  await note(A, "Biology 2", "LASTWORDS"); await tap(A, "#ppGo"); await asked(A); await tap(A, "#ppDlg button", "Go on"); await asked(A, /saved your notes/); await tap(A, "#ppDlg button", "Delete my account"); await until(() => A.ev(`!!document.getElementById("ppKeep")`)); await sleep(600);
  T.eq("marked, with the day; what was still waiting went out before", gone() > 0 && /marked as deleted/.test(await text(A)) && new RegExp(String(new Date(gone() + 30 * 864e5).getFullYear())).test(await text(A)) && shelf(1).includes("LASTWORDS"), await text(A)); await snap(A, "3_gone");
  T.eq("the notes are still on the device and on the server", (await has(A, "ASHASWORDS")) && shelf(1).includes("ASHASWORDS"));
  await shut(A); await note(A, "Biology 3", "AFTERWARDS"); const c = await A.sync({ quiet: true }); T.eq("nothing is copied any more, and the sign says why and where it can be taken back", !shelf(1).includes("AFTERWARDS") && /marked as deleted/.test(c.title) && /Your account/.test(c.title), c);
  await people(O); T.eq("the owner sees it in his list", !!(await until(async () => /has deleted the account/i.test((await rows(O))[0].how))) && !(await rows(O))[0].buttons.includes("New link"), await rows(O)); await snap(O, "4_owner"); await shut(O);
  T.head("taken back:"); await A.reload(); await mine(A); await tap(A, "#ppKeep"); await until(() => A.ev(`!!document.getElementById("ppGo")`)); T.eq("one tap, also after a new start", !gone() && /Delete my account/.test(await text(A)), await text(A)); await shut(A); await A.sync(); T.eq("what was written meanwhile goes out", !!(await until(() => shelf(1).includes("AFTERWARDS"))));
  T.eq("no errors in any window", all.every(d => !d.errors.length), all.flatMap(d => d.errors).slice(0, 3));
} catch (e) { T.eq("the suite ran to its end", false, e.stack || String(e)); }
finally { for (const d of all) try { await d.close(); } catch (e) {} await srv.close(); T.done(); process.exit(process.exitCode || 0); }
