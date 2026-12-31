/* The big reading, part 04 (findings 04-1 and 04-2).
   1. He taps another page while storage is slow and goes on typing on the page that is still there: those letters are kept.
   2. A folder whose own folder was deleted on the other device, or two folders each inside the other: they and the notebooks in them can still be found.
   Run: node tests/all.mjs big-04 */
import { openTab, openNote, makeFixture, call, ev, sleep, waitFor, kit } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: 876, height: 1351 }), cdp = tab.cdp;
const stored = id => call(cdp, async id => (await MarginCore.getNote(id)).html, id);
try {
  const fx = await makeFixture(cdp, { pages: 3, lines: 6 });
  const [A, B, D] = fx.pages.map(p => p.id);
  await openNote(cdp, fx, 0, { immerse: false });
  const caret = () => call(cdp, () => { const b = document.getElementById("body"); b.focus(); const r = document.createRange(); r.selectNodeContents(b.lastElementChild); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
  /* the page asked for comes half a second late, as from a disk that is busy (sooner than the save that runs by itself, 700 ms after a letter) */
  const slow = ms => call(cdp, ms => { const C = MarginCore; window.__get = window.__get || C.getNote; C.getNote = ms ? function(id){ const a = arguments; return new Promise(r => setTimeout(r, ms)).then(() => window.__get.apply(C, a)); } : window.__get; }, ms);
  const onScreen = id => waitFor(cdp, `document.getElementById("body").dataset.noteId === ${JSON.stringify(id)}`, "the other page");

  T.head("typing on while the next page is still coming:");
  await caret(); await cdp.send("Input.insertText", { text: " before" });
  await slow(500);
  await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${B}"; true`); await sleep(150);
  T.eq("(the old page is still there)", (await ev(cdp, `document.getElementById("body").dataset.noteId`)) === A);
  await caret(); await cdp.send("Input.insertText", { text: " lastwords" });
  await onScreen(B); await slow(0); await sleep(1500);
  let a = await stored(A), b = await stored(B);
  T.eq("what was typed before the tap is kept", / before/.test(a));
  T.eq("what was typed after it is kept as well", /lastwords/.test(a), a.slice(-120));
  T.eq("and stands on its own page only", !/lastwords|before/.test(b));

  T.head("two pages asked for, one straight after the other:");
  await caret(); await slow(500);
  await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${A}"; true`); await sleep(200);
  await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${D}"; true`); await sleep(150);
  await caret(); await cdp.send("Input.insertText", { text: " secondwords" });
  await onScreen(D); await slow(0); await sleep(1500);
  b = await stored(B); a = await stored(A); const d = await stored(D);
  T.eq("the letters are on the page they were typed on", /secondwords/.test(b), b.slice(-120));
  T.eq("and on no other", !/secondwords/.test(a + d));

  T.head("a notebook deleted straight after typing stays deleted:");
  const gone = await makeFixture(cdp, { pages: 1, lines: 3 });
  await openNote(cdp, gone, 0, { immerse: false });
  await ev(cdp, `window.confirm = () => true; document.getElementById("editNotebook").click(); true`); await sleep(500);
  await call(cdp, () => { const p = document.createElement("p"); p.textContent = "late"; const b = document.getElementById("body"); b.appendChild(p); b.dispatchEvent(new InputEvent("input", { bubbles: true })); document.getElementById("nbDelete").click(); });
  await sleep(2500);
  T.eq("it is in Recently deleted", await call(cdp, async id => !!(await MarginCore.getNotebook(id)).deletedAt, gone.nbId));

  T.head("folders whose place is gone:");
  const f = await call(cdp, async () => {
    const C = MarginCore, book = async (n, g) => { const nb = await C.createNotebook(n, "slate"); await C.updateNotebook(nb.id, { groupId: g }); return nb.id; };
    const up = await C.createGroup("Away", "slate", null), kid = await C.createGroup("Left behind", "slate", up.id);
    const x = await C.createGroup("Ring one", "slate", null), y = await C.createGroup("Ring two", "slate", x.id), ok = await C.createGroup("Well placed", "slate", kid.id);
    const r = { up: up.id, kid: kid.id, x: x.id, y: y.id, ok: ok.id, inKid: await book("In left behind", kid.id), inOk: await book("In well placed", ok.id), inY: await book("In ring two", y.id) };
    await C.updateGroup(up.id, { deletedAt: Date.now() });      /* as the sync brings it: deleted there, without knowing what was put into it here */
    await C.updateGroup(x.id, { parentId: y.id });               /* there "one into two", here "two into one" */
    return r;
  });
  await ev(cdp, `location.hash = "#/"; true`); await sleep(300);
  await cdp.send("Page.navigate", { url: (await ev(cdp, `location.origin + location.pathname`)) + "?f=" + Date.now() + "#/" });
  await waitFor(cdp, `typeof MarginCore === "object" && document.querySelector("#notebookList [data-nb]")`, "the list"); await sleep(1200);
  const seen = () => call(cdp, () => ({ list: [...document.querySelectorAll("#notebookList [data-nb], #notebookList [data-group]")].map(e => e.dataset.nb || e.dataset.group), home: [...document.querySelectorAll("#homeFolders [data-group], #homeBooks [data-nb]")].map(e => e.dataset.nb || e.dataset.group) }));
  const s = await seen(), once = (l, id) => l.filter(q => q === id).length === 1;
  T.eq("the folder left behind is in the list, once", once(s.list, f.kid));
  T.eq("and the notebook in it", once(s.list, f.inKid));
  T.eq("and what is deeper stays where it was: below it, not at the top", once(s.list, f.inOk) && !s.home.includes(f.ok));
  T.eq("it stands on Home as well", once(s.home, f.kid));
  T.eq("two folders inside each other: both in the list, once", once(s.list, f.x) && once(s.list, f.y));
  T.eq("and the notebook in them", once(s.list, f.inY));
  T.eq("one of the two is on Home, the other in it", s.home.includes(f.x) !== s.home.includes(f.y));
  T.eq("the deleted folder is not back", !s.list.includes(f.up) && !s.home.includes(f.up));
  T.eq("nothing was written for that: storage still says what the sync brought", await call(cdp, async f => { const g = await MarginCore.allGroups(), at = id => g.find(q => q.id === id).parentId; return at(f.kid) === f.up && at(f.x) === f.y && at(f.y) === f.x; }, f));
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e)); }
await tab.close();
T.done();
