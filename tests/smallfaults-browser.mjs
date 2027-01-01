/* Small faults out of the list (parallel/OPEN.md), each of them wrong every time it came up. Repaired in b262.
   04-3 "Number the pages S1P1": the open page got its old name back with the next word · 04-6 renaming a section made it the one in hand · 14-9 a picture at the caret that could not be read said nothing ·
   03-11 "Empty trash" waited for ever when the browser took the step back · 07-11 a recording that was cut off and cannot be saved was never mentioned · 08-9 Undo after taking out an attachment took words along.
   Run: node tests/browser-run.mjs smallfaults */
import { openTab, makeFixture, openNote, call, ev, sleep, kit, waitFor, APP } from "./_browser.mjs";
const T = kit(), t = await openTab({ width: 1180, height: 1000, dpr: 1 }), c = t.cdp, until = (e, ms = 8000) => waitFor(c, e, e.slice(0, 80), ms).then(() => true, () => false);
const note = () => ev(c, `document.getElementById("notice").hidden ? "" : document.getElementById("noticeText").textContent`), quiet = () => ev(c, `document.getElementById("noticeOk").click(), document.getElementById("notice").hidden = true, true`);
const caret = () => call(c, function(){ const b = document.getElementById("body"); b.focus(); const r = document.createRange(); r.selectNodeContents(b); r.collapse(false); const g = getSelection(); g.removeAllRanges(); g.addRange(r); return true; });
try {
  const fx = await makeFixture(c, { pages: 3, lines: 2 });
  T.head("04-3, Number the pages:");
  await call(c, async function(ids){ await MarginCore.saveNote(ids[0], { title: "Something" }); await MarginCore.saveNote(ids[1], { title: "S1P7 Loop" }); await MarginCore.saveNote(ids[2], { title: "Third" }); }, fx.pages.map(p => p.id));
  await openNote(c, fx, 1, { immerse: false }); await sleep(500); await ev(c, `document.getElementById("fixNamesBtn").click(), true`); await until(`/Renamed/.test(document.getElementById("hint").textContent)`); await sleep(300);
  const shown = await ev(c, `document.getElementById("noteTitle").value`); T.eq("the line at the top shows the new name", /^S1P\d+ Loop$/.test(shown) && shown !== "S1P7 Loop", shown);
  await caret(); await c.send("Input.insertText", { text: " one more word" }); await sleep(2200); const kept = await call(c, async id => { const n = await MarginCore.getNote(id); return [n.title, /one more word/.test(n.html)]; }, fx.pages[1].id); T.eq("and it is still there after the next word", kept[0] === shown && kept[1], kept);

  T.head("04-6, a section gets another name:");
  await call(c, async function(nb){ await MarginCore.createSection(nb, "Second", "blue"); }, fx.nbId); await openNote(c, fx, 0, { immerse: false }); await sleep(700);
  const rows = () => ev(c, `[...document.querySelectorAll("#sectionList .row, #secList .row")].map(b => [b.textContent.trim().slice(0, 12), b.getAttribute("aria-current")])`), before = await rows();
  await ev(c, `(() => { const b = [...document.querySelectorAll("#sectionList .row, #secList .row")].find(b => /Second/.test(b.textContent)); b.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })); return true; })()`); await until(`document.getElementById("secDlg").open`); await ev(c, `(document.getElementById("secName").value = "Renamed", document.getElementById("secSave").click(), true)`); await until(`!document.getElementById("secDlg").open`); await sleep(600);
  const after = await rows(); T.eq("the one in hand stays in hand", after.some(r => /Renamed/.test(r[0])) && after.findIndex(r => r[1] === "true") === before.findIndex(r => r[1] === "true") && !after.some(r => /Renamed/.test(r[0]) && r[1] === "true"), [before, after]);

  T.head("14-9, a picture at the caret that is none:");
  await openNote(c, fx, 0, { immerse: false }); await ev(c, `document.getElementById("m5Keys") && 0, true`); await call(c, function(){ const k = document.querySelector('[title^="Type"], [aria-label^="Type"]'); if (k) k.click(); return true; }); await sleep(300); await caret(); await sleep(200); await quiet();
  await call(c, function(){ const i = document.getElementById("imgFile"), d = new DataTransfer(); d.items.add(new File(["no picture"], "holiday.png", { type: "image/png" })); i.files = d.files; i.dispatchEvent(new Event("change")); return true; }); await until(`!document.getElementById("notice").hidden && /holiday/.test(document.getElementById("noticeText").textContent)`, 5000); T.eq("it says which one, and why", /holiday/.test(await note()), await note()); await quiet();

  T.head("08-9, an attachment is taken out:");
  await call(c, async function(id){ const a = await MarginCore.createFile(id, new Blob(["x"], { type: "text/plain" }), "list.txt", "text/plain"); await MarginCore.saveNote(id, { html: '<p>first line</p><p><span class="filechip" contenteditable="false" data-file="' + a.id + '">list.txt</span></p><p>end</p>' }); }, fx.pages[2].id);
  await openNote(c, fx, 2, { immerse: false }); await sleep(500); await caret(); await c.send("Input.insertText", { text: " typed just now" }); await sleep(900); await ev(c, `(window.confirm = () => true, document.querySelector("#body .filechip").dispatchEvent(new MouseEvent("dblclick", { bubbles: true })), true)`); await sleep(500);
  T.eq("it is gone", await ev(c, `!document.querySelector("#body .filechip")`)); await ev(c, `(() => { const b = document.getElementById("gUndo"), o = { bubbles: true, pointerId: 7, pointerType: "mouse" }; b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); return true; })()`); await sleep(600); T.eq("Undo brings it back and leaves the words alone", await ev(c, `!!document.querySelector("#body .filechip") && /typed just now/.test(document.getElementById("body").textContent)`), await ev(c, `document.getElementById("body").textContent`));

  T.head("03-11, Empty trash, and the browser takes the step back:");
  const gone = await call(c, async function(nb){ const C = MarginCore, n = await C.createNote(nb, "thrown away", null); await C.deleteNote(n.id); const was = IDBDatabase.prototype.transaction; IDBDatabase.prototype.transaction = function(s, m){ const t = was.apply(this, arguments); if (m === "readwrite" && s && s.length === 6) Promise.resolve().then(() => { try { t.abort(); } catch (e) {} }); return t; };
    const r = await Promise.race([C.purgeItem("note", n.id).then(() => "done", e => "refused: " + (e && e.message)), new Promise(q => setTimeout(() => q("no answer at all"), 2500))]); IDBDatabase.prototype.transaction = was; return r; }, fx.nbId); T.eq("there is an answer", /^refused/.test(gone), gone);

  T.head("07-11, a recording that was cut off and cannot be saved:");
  await call(c, async function(id){ const d = await new Promise((r, x) => { const q = indexedDB.open("margin-rec", 1); q.onupgradeneeded = () => { q.result.createObjectStore("sessions", { keyPath: "sid" }); q.result.createObjectStore("parts", { keyPath: ["sid", "seq"] }); }; q.onsuccess = () => r(q.result); q.onerror = () => x(q.error); }); const at = Date.now() - 600000;
    await new Promise(r => { const t = d.transaction(["sessions", "parts"], "readwrite"); t.objectStore("sessions").put({ sid: "s_test", noteId: id, startedAt: at, pages: [], mime: "audio/webm" }); t.objectStore("parts").put({ sid: "s_test", seq: 0, at: at + 9000, blob: new Blob(["xxxx"], { type: "audio/webm" }) }); t.oncomplete = r; }); d.close(); }, fx.pages[0].id);
  await c.send("Page.addScriptToEvaluateOnNewDocument", { source: `(() => { let C; Object.defineProperty(window, "MarginCore", { configurable: true, get(){ return C; }, set(v){ C = v; if (v) v.createAudio = () => Promise.reject(new Error("the storage said no")); } }); })()` });
  await c.send("Page.navigate", { url: `${APP}?t=${Date.now()}#/nb/${fx.nbId}/note/${fx.pages[0].id}` }); const told = await until(`document.getElementById("notice") && !document.getElementById("notice").hidden && /cut off/.test(document.getElementById("noticeText").textContent)`, 15000); T.eq("he is told that it is kept and tried again", told && /kept aside/.test(await note()) && /next start/.test(await note()), told && await note());
  T.eq("and it is still there", await call(c, async function(){ const d = await new Promise(r => { const q = indexedDB.open("margin-rec", 1); q.onsuccess = () => r(q.result); }); const n = await new Promise(r => { const q = d.transaction("parts", "readonly").objectStore("parts").count(); q.onsuccess = () => r(q.result); }); d.close(); return n === 1; }));
} catch (e) { T.eq("the suite ran to its end", false, e && e.stack || e); } finally { await t.close(); }
T.done();
