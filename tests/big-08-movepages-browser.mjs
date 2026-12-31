/* Several pages moved to another notebook at once (30 Dec 2026, the big reading, 08-2).

   Select pages, Move: b246 changed the notebook only. The page went on naming a section of the notebook it had left, and the list shows the pages of
   the open section: it stood in none, so to him it was gone.   Run: node tests/all.mjs browser big-08-movepages */
import { openTab, makeFixture, openNote, call, ev, sleep, waitFor, APP, kit } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 876, height: 1300, dpr: 1 }), cdp = tab.cdp;
const click = id => ev(cdp, `document.getElementById(${JSON.stringify(id)}).click()`);
const rows = () => call(cdp, function(){ return [...document.querySelectorAll("#noteList [data-note]")].map(b => b.dataset.note); });
try {
  const from = await makeFixture(cdp, { pages: 4, lines: 5 }), to = await call(cdp, async function(){ const C = MarginCore, nb = await C.createNotebook("__goal " + Date.now(), "slate"), p = (await C.notesIn(nb.id))[0]; return { nbId: nb.id, name: nb.name, pages: [{ id: p.id }] }; });
  await openNote(cdp, from, 0, { immerse: false });
  await click("pickBtn"); await sleep(400);
  const two = [from.pages[1].id, from.pages[2].id];
  for (const id of two){ await ev(cdp, `document.querySelector('#noteList [data-note="${id}"]').click()`); await sleep(150); }
  T.eq("(setup) two pages are selected", /^2 /.test(await ev(cdp, `document.getElementById("pickCount").textContent`)), await ev(cdp, `document.getElementById("pickCount").textContent`));
  await click("pickMove"); await sleep(300);
  await call(cdp, function(name){ [...document.querySelectorAll("#moveList button")].find(b => b.textContent === name).click(); }, to.name); await sleep(1200);
  await cdp.send("Page.navigate", { url: `${APP}?t=${Date.now()}#/nb/${to.nbId}/note/${to.pages[0].id}` });
  await waitFor(cdp, `typeof MarginCore === "object" && document.getElementById("body").dataset.noteId === ${JSON.stringify(to.pages[0].id)}`, "the other notebook open"); await sleep(1200);
  const there = await rows(), rec = await call(cdp, async function(ids, nb){ const secs = (await MarginCore.sectionsIn(nb)).map(s => s.id), l = []; for (const id of ids){ const n = await MarginCore.getNote(id); l.push({ here: n.notebookId === nb, strange: !!n.sectionId && !secs.includes(n.sectionId), words: n.html.length > 50 }); } return l; }, two, to.nbId);
  T.eq("both are in the other notebook, with their words", rec.every(r => r.here && r.words), rec);
  T.eq("they name no section of the notebook they left", rec.every(r => !r.strange), rec);
  T.eq("and both stand in its list of pages", two.every(id => there.includes(id)), { there, two });
  await openNote(cdp, from, 0, { immerse: false }); await sleep(600); const left = await rows();
  T.eq("the two others are where they were", left.length === 2 && left.includes(from.pages[0].id) && left.includes(from.pages[3].id), left);
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
