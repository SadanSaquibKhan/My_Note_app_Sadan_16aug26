/* A page moved into another notebook takes along what belongs to it (31 Dec 2026, finding 04-5): its rough working and a short note written about
   nothing else. Before, they stayed behind and went away with the old notebook. And a copy keeps the length of a page made longer (09-13). */
import fs from "fs";
import { FakeIDB, loadCore } from "./_idb.mjs";
const html = fs.readFileSync(process.argv[2] || "index.html", "utf8"); let pass = 0, bad = 0;
const eq = (l, ok) => { ok ? pass++ : bad++; console.log((ok ? "  ok   " : "  FAIL ") + l); };
const C = loadCore(html, { idb: new FakeIDB(), skew: () => 0 }); await C.open();
const A = await C.createNotebook("Old", "slate"), B = await C.createNotebook("New", "blue"), secA = await C.createSection(A.id, "Optics", "slate"), ck = await C.createChunk(A.id, secA.id, "Lenses", 1000);
const p1 = await C.createNote(A.id, "One", secA.id), p2 = await C.createNote(A.id, "Two", secA.id); await C.saveNote(p1.id, { chunkId: ck.id, html: "<p>words</p>" });
const w1 = await C.addPracticePage(p1.id), w2 = await C.addPracticePage(p2.id), s1 = await C.createSummaryFor(p1.id, "sp_x"), s12 = await C.createSummaryFor(p1.id); await C.addCover(s12.id, p2.id);
const ink = await C.getPageInk(w1.id, { create: true }), st = C.newStroke("pen", "ink", 2); st.pts = [1, 2, .5, 3, 4, .5]; await C.saveAsset(ink.id, { strokes: [st] });
const g = id => C.getNote(id), kind = async n => ((await C.sectionsIn(n.notebookId)).find(s => s.id === n.sectionId) || {}).kind || "ordinary";
console.log("one page into another notebook:");
await C.moveToNotebook([p1.id], B.id);
{ const n = await g(p1.id), w = await g(w1.id), s = await g(s1.id), b = await g(s12.id), o = await g(w2.id);
  eq("the page is there, in an ordinary section, in no group of the old notebook, words and all", n.notebookId === B.id && !!n.sectionId && await kind(n) === "ordinary" && !n.chunkId && n.html === "<p>words</p>");
  eq("its rough working came along, into the drawer for it", w.notebookId === B.id && w.worksFor === p1.id && await kind(w) === "working");
  eq("with its handwriting", (await C.getPageInk(w1.id)).strokes.length === 1);
  eq("the short note about this page alone came along", s.notebookId === B.id && await kind(s) === "summary" && s.covers[0].notebookId === B.id && s.covers[0].anchorId === "sp_x");
  eq("the one about another page as well stays, and knows where this page is", b.notebookId === A.id && b.covers.find(c => c.noteId === p1.id).notebookId === B.id && b.covers.find(c => c.noteId === p2.id).notebookId === A.id);
  eq("the other page's working stays", o.notebookId === A.id); }
await C.deleteNotebook(A.id);
eq("the old notebook deleted: page, working and short note are still here", !(await g(p1.id)).deletedAt && !(await g(w1.id)).deletedAt && !(await g(s1.id)).deletedAt && !!(await g(p2.id)).deletedAt);
console.log("into the notebook it is in:");
{ const before = JSON.stringify([await g(p1.id), await g(w1.id)]); await C.moveToNotebook([p1.id], B.id); eq("nothing changes", JSON.stringify([await g(p1.id), await g(w1.id)]) === before); }
let no = false; await C.moveToNotebook([p1.id], "nb_gone").catch(() => { no = true; }); eq("a notebook that is not there: refused, nothing moved", no && (await g(p1.id)).notebookId === B.id);
console.log("asked twice at the same moment (02-5):");
{ const nb = await C.createNotebook("Twice", "slate"); for (const x of await C.sectionsIn(nb.id)) await C.updateSection(x.id, { deletedAt: 1 }); await Promise.all([C.ensureDefaultSection(nb.id), C.ensureDefaultSection(nb.id)]); eq("one first section, not two", (await C.sectionsIn(nb.id)).length === 1); }
console.log("words that look like marks (02-9):"); eq("<b> typed as words is shown as it was typed", C.plainText("<p>&amp;lt;b&amp;gt; and &lt;i&gt; &amp; co</p>") === "&lt;b&gt; and <i> & co");
console.log("the length of a page made longer:");
{ await C.setMeta("px:" + p1.id, 900); await C.setMeta("px:" + w1.id, 300); const heard = []; C.onLonger(k => heard.push(...k));
  const c = await C.duplicateNote(p1.id), kid = (await C.practicesFor(c.id))[0]; eq("a copied page and its working are as long as the first", await C.getMeta("px:" + c.id, 0) === 900 && await C.getMeta("px:" + kid.id, 0) === 300 && heard.length === 2);
  const nb = await C.duplicateNotebook(B.id), n = (await C.notesIn(nb.id)).find(x => x.title === "One"); eq("in a copied notebook too", await C.getMeta("px:" + n.id, 0) === 900); }
console.log(`\n${pass} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
