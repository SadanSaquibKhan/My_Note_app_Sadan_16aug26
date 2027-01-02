/* What was found, what is starred, the bookmarks, the weak topics, all rough working, the trash (2 Jan 2027): there the list is the answer, and it must be seen, whatever is folded away.
   One writes with the lists folded, or with "Only the page". From there Home's search said "No note open. Pick a note on the left", and there was nothing on the left: the list had no size at all.
   Lying down, the list also gets the room of the page that is not there. Run: node tests/browser-run.mjs foundlists */
import { openTab, makeFixture, openNote, call, ev, sleep, waitFor, kit } from "./_browser.mjs";
const T = kit();
const VIEWS = [["trash", "trashRow", "Recently deleted"], ["starred", "starredRow", "Starred"], ["marks", "marksRow", "Bookmarks"], ["weak", "weakRow", "Weak topics"], ["pracAll", "pracAllRow", "All rough working"]];
/* what of the list can really be seen: its box, and that nothing lies over its middle */
const seen = cdp => call(cdp, function(){
  const at = id => { const e = document.getElementById(id), r = e.getBoundingClientRect(), s = getComputedStyle(e); return s.display === "none" || s.visibility === "hidden" ? [0, 0, 0, 0] : [r.left, r.top, r.width, r.height].map(Math.round); };
  const l = at("listPane"), d = at("docPane"), top = l[2] ? document.elementFromPoint(l[0] + l[2] / 2, l[1] + Math.min(90, l[3] / 2)) : null;
  return { view: document.body.dataset.view, list: l, page: d, title: document.getElementById("listTitle").textContent, free: !!top && document.getElementById("listPane").contains(top),
    rows: document.querySelectorAll("#noteList .row").length, blank: [...document.querySelectorAll(".blank .mk")].some(e => e.getBoundingClientRect().width > 0), w: innerWidth, h: innerHeight };
});
const good = s => s.list[2] >= Math.min(270, s.w - 2) && s.list[3] > 250 && s.free && !s.blank;

for (const [W, H] of [[1280, 800], [876, 1351], [390, 800]]){
  const tab = await openTab({ width: W, height: H }), cdp = tab.cdp;
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false }); await sleep(300);      /* three screens in one suite, whatever size the run has */
  T.head(W + " wide, " + H + " high:");
  try {
    const fx = await makeFixture(cdp, { pages: 3, lines: 6 });
    for (const [how, on] of [["the lists folded away", "focusBtn"], ["only the page", "immerseBtn"]]){
      await openNote(cdp, fx, 1, { immerse: false, settle: 700 });
      await call(cdp, function(id){ const k = id === "focusBtn" ? "focus" : "immerse"; if (document.body.dataset[k] !== "1") document.getElementById(id).click(); }, on); await sleep(400);
      const away = await call(cdp, () => [document.body.dataset.focus || "", document.body.dataset.immerse || "", getComputedStyle(document.getElementById("listPane")).display]);
      T.eq("(" + how + ": the page stands alone)", away[2] === "none", away);
      await ev(cdp, `document.getElementById("chromeHome").click(); 1`); await sleep(600);
      await call(cdp, function(){ const b = document.getElementById("homeFind"); b.focus(); b.value = "fox 2.3"; b.dispatchEvent(new Event("input", { bubbles: true })); });
      await waitFor(cdp, `document.body.dataset.view === "search" && document.querySelectorAll("#noteList .row").length > 0`, "something found", 8000).catch(() => 0); await sleep(300);
      const s = await seen(cdp); T.eq(how + ", then a search on Home: what was found is there to be seen", s.view === "search" && s.rows > 0 && good(s), s);
      if (W >= 1000) T.eq("  and it has the room of the page that is not there", s.list[0] + s.list[2] >= W - 3 && !s.page[2], s);
      await ev(cdp, `document.querySelector("#noteList .row").click(); 1`); await waitFor(cdp, `document.body.dataset.view === "note"`, "the found page", 8000).catch(() => 0); await sleep(700);
      const back = await call(cdp, () => [document.body.dataset.view, document.body.dataset.focus || "", getComputedStyle(document.getElementById("listPane")).display]);
      T.eq("  a tap on it opens the page, and there the lists are as they were", back[0] === "note" && (on !== "focusBtn" || (back[1] === "1" && back[2] === "none")), back);
      for (const [v, row, title] of VIEWS){
        await ev(cdp, `document.getElementById("chromeHome").click(); 1`); await sleep(450); await ev(cdp, `document.getElementById("${row}").click(); 1`);
        await waitFor(cdp, `document.body.dataset.view === "${v}"`, title, 5000).catch(() => 0); await sleep(450);
        const t = await seen(cdp); T.eq("  " + title + ": seen too", t.view === v && t.title === title && good(t), t);
        if (on === "focusBtn" && v === "trash"){ await ev(cdp, `history.back(); 1`); await sleep(300); }
        await openNote(cdp, fx, 1, { immerse: false, settle: 350 }); await call(cdp, function(id){ const k = id === "focusBtn" ? "focus" : "immerse"; if (document.body.dataset[k] !== "1") document.getElementById(id).click(); }, on); await sleep(150);
      }
      await call(cdp, function(id){ const k = id === "focusBtn" ? "focus" : "immerse"; if (document.body.dataset[k] === "1") document.getElementById(id).click(); }, on); await sleep(200);
    }
  } catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 400)); } finally { await tab.close(); }
}
T.done();
