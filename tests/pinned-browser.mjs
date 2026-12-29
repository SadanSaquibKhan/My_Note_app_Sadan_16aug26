/* Handwriting stays on its paper when the tablet is turned (b232).

   A stroke is kept by its distance from page x = 0, and that was the margin of the window as it is right now: upright 41 units, on its side 303.
   So turning the tablet moved everything written a quarter of a page to the left of its lines. The switch against it (b209) waited in Settings to be
   found. Now the tablet finds the right margin from the strokes themselves, once, and nothing is changed in them.
   Run: node tests/browser-run.mjs pinned */
import { openTab, openNote, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit(), A = 876, B = 1400, tab = await openTab({ width: A, height: B, dpr: 1, android: true }), cdp = tab.cdp;
const turn = async (w, h) => { await cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false, screenWidth: w, screenHeight: h }); await sleep(900); };
const fixture = (left, n) => call(cdp, async function(left, n){ const C = MarginCore, nb = await C.createNotebook("__pin " + Date.now(), "slate"), sec = (await C.sectionsIn(nb.id))[0], first = (await C.notesIn(nb.id))[0], made = [];
  for (let i = 0; i < 2; i++){ const p = i ? await C.createNote(nb.id, "S1P" + (i + 1), sec.id) : first; await C.saveNote(p.id, { title: "S1P" + (i + 1), sectionId: sec.id, html: "<p>one</p>" }); const k = await C.getPageInk(p.id, { create: true }), st = [];
    for (let j = 0; j < n; j++){ const s = C.newStroke("pen", "ink", 3), x = left + 20 + (j * 97) % 660, y = 60 + j * 40, q = []; for (let t = 0; t < 12; t++) q.push(x + t * 7, y + 5 * Math.sin(t), .6); s.pts = q; st.push(s); } await C.saveAsset(k.id, { strokes: st }); made.push({ id: p.id, n: i + 1 }); } return { nbId: nb.id, pages: made }; }, left, n);
/* how far the first stroke stands from the paper's left edge, in units of the page */
const from = () => call(cdp, function(){ return MarginDiag.strokes().length ? Math.round((MarginDiag.strokes()[0].pts[0] - MarginDiag.inkInset()) * 10) / 10 : null; });
const clean = () => call(cdp, async function(){ localStorage.removeItem("margin-autopin"); for (const n of await MarginCore.allNotes()) await MarginCore.deleteNote(n.id); const db = await new Promise((r, j) => { const q = indexedDB.open("margin"); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); }).catch(() => null); if (db){ await new Promise(r => { const t = db.transaction("meta", "readwrite"); t.objectStore("meta").delete("inkPin"); t.oncomplete = r; t.onerror = r; t.onabort = r; }); db.close(); } return [...(db ? db.objectStoreNames : [])].join(); });
try {
  T.head("written upright, never told anything:");
  let fx = await fixture(41, 20); await openNote(cdp, fx, 0); await sleep(600); const up0 = await from(); await turn(B, A); const side0 = await from(); await turn(A, B);
  T.eq("(before it is pinned the writing slides when the tablet is turned)", Math.abs(up0 - side0) > 200, [up0, side0]);
  await openNote(cdp, fx, 0); await sleep(7000); const up1 = await from(); await turn(B, A); const side1 = await from(); await turn(A, B);
  T.eq("a few seconds after the start it is part of the paper: upright nothing has moved", up1 === up0, [up0, up1]); T.eq("and on its side it stands in the same place", side1 === up1, [up1, side1]);
  T.eq("the switch in Settings shows it", await call(cdp, async function(){ document.getElementById("setBtn").click(); await new Promise(r => setTimeout(r, 500)); const on = document.getElementById("setInkPin").checked; document.getElementById("setClose").click(); return on; }));
  T.head("he takes it away himself:");
  await call(cdp, async function(){ document.getElementById("setBtn").click(); await new Promise(r => setTimeout(r, 400)); const c = document.getElementById("setInkPin"); c.click(); document.getElementById("setClose").click(); return true; }); await sleep(400);
  await call(cdp, function(){ localStorage.removeItem("margin-autopin"); }); await openNote(cdp, fx, 0); await sleep(7000); T.eq("it stays away", await ev(cdp, `MarginCore.getMeta("inkPin", "never").then(function(v){ return v === null; })`));
  T.head("written with the tablet on its side:");
  await clean(); fx = await fixture(303, 20); await openNote(cdp, fx, 0); await sleep(7000);
  T.eq("the margin is that of the tablet on its side", await ev(cdp, `MarginDiag.inkInset()`) === 303, await ev(cdp, `MarginDiag.inkInset()`));
  T.head("hardly anything written:");
  await clean(); fx = await fixture(41, 4); await openNote(cdp, fx, 0); await sleep(7000); T.eq("it waits until there is something to go by", await ev(cdp, `MarginCore.getMeta("inkPin", "never")`) === "never", await ev(cdp, `MarginCore.getMeta("inkPin", "never")`));
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
