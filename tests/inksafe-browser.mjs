/* What you wrote reaches storage, on the page you wrote it on (b208).

   Ways it did not, each found by reading the save paths. This same suite run
   against the previous build (b207) fails 1, 3 and 4 below; 2 passes there
   only because lifting the pen blurs the page and the blur saves it — the
   path itself was open, and is pinned shut here.

   1. A stroke drawn while the page's handwriting was still loading was lost.
      The surface held an empty stand-in list while the real strokes were on
      their way; the stroke went onto the stand-in and was thrown away with it.
      (The same gap could also SAVE the stand-in over the page's handwriting.)
   2. The handwriting's save reported the whole page as saved, taking the dirty
      flag down while typed words were still waiting for their own write.
   3. Anything typed while a save was in the air was reported saved along with
      it, and then not written until the next edit.
   4. Turning the page in that same moment dropped those words for good: the
      save in the air made flush() stand down, and the page was replaced.

   Storage is slowed on purpose here, so the gaps are wide enough to hit every
   time. Run: node tests/browser-run.mjs inksafe */
import { openTab, makeFixture, openNote, paperBox, liveInfo, penStroke, line, call, ev, sleep, waitFor, kit } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: 876, height: 1300, dpr: 1 });
const cdp = tab.cdp;
const inkN = id => call(cdp, async function(id){ const a = await MarginCore.__getPageInk0 ? await MarginCore.__getPageInk0(id) : await MarginCore.getPageInk(id); return a ? (a.strokes || []).length : 0; }, id);
const htmlOf = id => call(cdp, async function(id){ const n = await MarginCore.getNote(id); return n.html || ""; }, id);
const typeAtEnd = async text => {
  await call(cdp, function(){ const b = document.getElementById("body"); b.focus(); const r = document.createRange(); r.selectNodeContents(b.lastElementChild); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
  await cdp.send("Input.insertText", { text });
};
try {
  const fx = await makeFixture(cdp, { pages: 4, lines: 12 });
  const P = fx.pages;
  await openNote(cdp, fx, 0);
  const g = await paperBox(cdp);
  const cx = Math.round(g.l + g.w / 2);

  T.head("a stroke drawn while the page's handwriting is still loading:");
  const had = await inkN(P[2].id);
  /* page 3's handwriting takes nine tenths of a second to arrive */
  await call(cdp, function(slow){
    const C = MarginCore; C.__getPageInk0 = C.__getPageInk0 || C.getPageInk;
    C.getPageInk = function(id, o){ return id === slow ? new Promise(r => setTimeout(r, 900)).then(() => C.__getPageInk0(id, o)) : C.__getPageInk0(id, o); };
  }, P[2].id);
  await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${P[2].id}"`);
  await waitFor(cdp, `document.getElementById("body").dataset.noteId === ${JSON.stringify(P[2].id)}`, "page 3 mounted");
  await sleep(120);
  await penStroke(cdp, line(cx - 100, g.t + 500, cx + 100, g.t + 520, 10));      /* drawn before the ink has arrived */
  await sleep(3200);
  const now = await inkN(P[2].id);
  T.eq("the page still has every stroke it had", now >= had, [had, now]);
  T.eq("and the new one as well", now === had + 1, [had, now]);
  await call(cdp, function(){ const C = MarginCore; if (C.__getPageInk0) C.getPageInk = C.__getPageInk0; });

  T.head("typing, then drawing straight afterwards:");
  await openNote(cdp, fx, 1);
  await typeAtEnd(" TYPEDTHENDREW");
  await sleep(150);
  await penStroke(cdp, line(cx - 100, g.t + 700, cx + 100, g.t + 720, 10));
  await sleep(3000);
  T.eq("the words were saved", (await htmlOf(P[1].id)).includes("TYPEDTHENDREW"));
  T.eq("and the lamp is not lying about it", (await ev(cdp, `document.body.dataset.save`)) !== "dirty");

  T.head("typing while a save is in the air:");
  await openNote(cdp, fx, 3);
  /* every write of a page takes half a second */
  await call(cdp, function(){ const C = MarginCore; C.__saveNote0 = C.__saveNote0 || C.saveNote;
    C.saveNote = function(id, patch){ return new Promise(r => setTimeout(r, 500)).then(() => C.__saveNote0(id, patch)); }; });
  await typeAtEnd(" FIRSTWORDS");
  await sleep(850);                                   /* the autosave has started and is waiting on storage */
  await cdp.send("Input.insertText", { text: " SECONDWORDS" });
  await sleep(3500);
  await call(cdp, function(){ const C = MarginCore; if (C.__saveNote0) C.saveNote = C.__saveNote0; });
  const h = await htmlOf(P[3].id);
  T.eq("what was typed before the save is there", h.includes("FIRSTWORDS"));
  T.eq("and so is what was typed during it", h.includes("SECONDWORDS"));

  T.head("turning the page while a save is in the air:");
  await openNote(cdp, fx, 0);
  await call(cdp, function(){ const C = MarginCore; C.__saveNote0 = C.__saveNote0 || C.saveNote;
    C.saveNote = function(id, patch){ return new Promise(r => setTimeout(r, 500)).then(() => C.__saveNote0(id, patch)); }; });
  await typeAtEnd(" BEFORESAVE");
  await sleep(850);
  await cdp.send("Input.insertText", { text: " DURINGSAVE" });
  /* and the page is left at once, by scrolling into the next one */
  await call(cdp, function(){ const p = document.getElementById("paper"), n = document.getElementById("nextPeekPage"); const pr = p.getBoundingClientRect(), nr = n.getBoundingClientRect(); p.scrollTop += (nr.top - pr.top) - pr.height * 0.25; });
  await sleep(400);
  T.eq("(setup) the page did turn", (await liveInfo(cdp)).mounted === P[1].id, await liveInfo(cdp));
  await sleep(3200);
  await call(cdp, function(){ const C = MarginCore; if (C.__saveNote0) C.saveNote = C.__saveNote0; });
  const h1 = await htmlOf(P[0].id);
  T.eq("the words typed during the save went with the page they were typed on", h1.includes("DURINGSAVE") && h1.includes("BEFORESAVE"), h1.slice(-80));
  T.eq("and did not land on the page turned to", !(await htmlOf(P[1].id)).includes("DURINGSAVE"));
} catch (e) { console.log("SUITE ERROR " + (e && e.stack || e)); process.exitCode = 1; }
finally { T.done(); await tab.close(); }
