/* What Claude sends for the foot of a page (big reading, helper 11): it is laid down, the page cannot be saved at that moment (a full or busy storage),
   and he turns the page. The record must not be marked as done as long as the page in storage does not have it.
   Run: node tests/browser-run.mjs big-11 */
import { openTab, makeFixture, openNote, call, sleep, kit, waitFor } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 876, height: 1351, dpr: 1 }), cdp = tab.cdp;
const look = id => call(cdp, async function(id){ const n = await MarginCore.getNote(id), a = (await MarginCore.assetsFor(id)).find(a => a.id === "add_h11"), b = document.getElementById("body"); return { here: b.dataset.noteId === id, seen: b.querySelectorAll('[data-add="add_h11"]').length, stored: (n.html.match(/data-add="add_h11"/g) || []).length, done: !!(a && a.done), own: n.html.length }; }, id);
try {
  const fx = await makeFixture(cdp, { pages: 3, lines: 6 }), id = fx.pages[0].id; await openNote(cdp, fx, 0, { immerse: false }); await sleep(600);
  T.head("Claude has something for this page, and saving fails:");
  await call(cdp, async function(id){
    const C = MarginCore, put = C.saveNote; window.__full = true; window.__refused = 0;
    C.saveNote = function(i, patch){ if (window.__full && i === id && patch && /add_h11/.test(patch.html || "")){ window.__refused++; return Promise.reject(new Error("made up: storage is full")); } return put.apply(C, arguments); };
    const db = await new Promise((res, rej) => { const r = indexedDB.open("margin"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    await new Promise((res, rej) => { const tx = db.transaction(["assets"], "readwrite"); tx.objectStore("assets").put({ id: "add_h11", noteId: id, kind: "addition", html: '<p class="fromclaude" data-add="add_h11">From Claude \u00b7 30 Dec 2026</p><p>The answer to your question.</p>', createdAt: Date.now(), lastEdited: Date.now(), deletedAt: null, editedOn: "claude" }); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); db.close();
    document.dispatchEvent(new Event("visibilitychange")); }, id);
  await waitFor(cdp, `window.__refused > 0`, "the refused write", 15000); await sleep(700); let s = await look(id);
  T.eq("the page in storage does not have it", s.stored === 0 && s.seen === 1, s);
  T.eq("so it is not marked as done", !s.done, s);
  T.head("he closes the app; the next day there is room again:");
  await call(cdp, function(){ MarginCore.setMeta && MarginCore.setMeta("draft", null); }); await sleep(100);
  await openNote(cdp, fx, 0, { immerse: false }); await call(cdp, function(){ document.dispatchEvent(new Event("visibilitychange")); });
  await waitFor(cdp, `!!document.querySelector('#body [data-add="add_h11"]')`, "the piece", 9000).catch(() => null); await sleep(1500); s = await look(id);
  T.eq("what Claude sent stands on the page, once, and is marked", s.here && s.seen === 1 && s.stored === 1 && s.done, s);
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
