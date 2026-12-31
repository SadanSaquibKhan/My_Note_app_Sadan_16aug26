/* Words that storage refused, of a page that has been left since (big reading 14, finding 14-1).
   He types, turns the page at once, and the write is refused (device full). The message said that saving is
   tried again by itself; it was not, because by then another page was open. b246 fails here.
   Run: node tests/browser-run.mjs big-14-words */
import { openTab, makeFixture, openNote, call, ev, sleep, waitFor, kit } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 876, height: 1300, dpr: 1 }), cdp = tab.cdp;
const htmlOf = id => call(cdp, async function(id){ return ((await MarginCore.getNote(id)).html || "").replace(/&nbsp;|\u00a0/g, " "); }, id);
const typeAtEnd = async text => {
  await call(cdp, function(){ const b = document.getElementById("body"); b.focus(); const r = document.createRange(); r.selectNodeContents(b.lastElementChild); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
  await cdp.send("Input.insertText", { text });
};
const shown = () => ev(cdp, `document.getElementById("notice").hidden ? "" : document.getElementById("noticeText").textContent`);
/* a full device as the app meets it: the write seems to go, then the browser takes the whole step back */
const full = on => call(cdp, function(on){ window.__full = on; if (window.__fullOn) return; window.__fullOn = 1;
  const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function(){ const r = put.apply(this, arguments), t = this.transaction;
    if (window.__full && t.db.name === "margin" && this.name === "notes") Promise.resolve().then(() => { try { t.abort(); } catch (e) {} }); return r; }; }, on);
const to = async p => { await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${p.id}"`); await waitFor(cdp, `document.getElementById("body").dataset.noteId === ${JSON.stringify(p.id)}`, "page open"); };
let fx;
try {
  fx = await makeFixture(cdp, { pages: 4, lines: 12 }); const P = fx.pages;
  T.head("typed, the page turned at once, and the device is full:");
  await openNote(cdp, fx, 0); await full(true);
  await typeAtEnd(" LEFTBEHIND"); await to(P[2]); await sleep(1200);
  T.eq("(setup) the write was refused", !(await htmlOf(P[0].id)).includes("LEFTBEHIND"));
  T.eq("he is told, and why", /storage of this device is full/.test(await shown()), await shown());
  T.eq("it does not say that the words are still on the screen", !/still on the screen/.test(await shown()), await shown());
  await full(false); await sleep(8500);
  const h = await htmlOf(P[0].id);
  T.eq("with room again the words are saved by themselves, on their own page", h.includes("LEFTBEHIND"), h.slice(-60));
  T.eq("once, and nowhere else", h.split("LEFTBEHIND").length === 2 && !(await htmlOf(P[2].id)).includes("LEFTBEHIND"));

  T.head("he comes back and writes on, before the refused words are in:");
  await openNote(cdp, fx, 1); await full(true);
  await typeAtEnd(" FIRSTPART"); await to(P[3]); await sleep(900);
  await to(P[1]); await sleep(500); await full(false);
  await call(cdp, function(){ const b = document.getElementById("body"); b.focus(); const r = document.createRange(); r.selectNodeContents(b.firstElementChild); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
  await cdp.send("Input.insertText", { text: " SECONDPART" }); await sleep(9000);
  const g = await htmlOf(P[1].id), b = await ev(cdp, `document.getElementById("body").textContent`);
  T.eq("both are in storage, each once", g.split("FIRSTPART").length === 2 && g.split("SECONDPART").length === 2, [g.split("FIRSTPART").length - 1, g.split("SECONDPART").length - 1]);
  T.eq("and both stand on the page", b.includes("FIRSTPART") && b.includes("SECONDPART"));
} catch (e) { console.log("SUITE ERROR " + (e && e.stack || e)); process.exitCode = 1; }
finally { T.done(); await tab.close(); }
