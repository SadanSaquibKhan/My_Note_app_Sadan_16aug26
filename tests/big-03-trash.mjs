/* Whatever is deleted can be found in the trash, and what comes back can be seen (the big reading, helper 03).
   Page A is thrown away, then the whole notebook, then A is taken back: the notebook came back with A alone; its other
   pages were in no list any more, not in the trash either. And A itself named a section that was still deleted.
   The app's own storage code on a storage in memory. Run: node tests/big-03-trash.mjs [index.html] */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { FakeIDB, loadCore } from "./_idb.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), html = fs.readFileSync(process.argv[2] && fs.existsSync(process.argv[2]) ? process.argv[2] : path.join(root, "index.html"), "utf8");
const S = createRequire(import.meta.url)("../sync-client.js");
let pass = 0, fail = 0; const eq = (name, ok, got) => { if (ok) pass++; else fail++; console.log((ok ? "  ok   " : "  FAIL ") + name + (ok || got === undefined ? "" : "   <- " + JSON.stringify(got).slice(0, 300))); };
let ahead = 0;
const C = loadCore(html, { idb: new FakeIDB(), SyncCore: S, skew: () => ahead }); await C.open();
const ids = async () => (await C.trash()).map(i => i.id), alive = async id => { const n = await C.getNote(id); return !!n && !n.deletedAt; };
/* what the page list of the app shows: a page of a section that is there */
const listed = async (nb, id) => { const secs = await C.ensureDefaultSection(nb), n = (await C.notesIn(nb)).find(x => x.id === id); return !!n && secs.some(s => s.id === n.sectionId); };
const book = async name => { const nb = await C.createNotebook(name, "slate"), s = await C.createSection(nb.id, "Lenses"), k = await C.createChunk(nb.id, s.id, "Week 1"), p = []; for (let i = 0; i < 3; i++) { const n = await C.createNote(nb.id, name + (i + 1), s.id, { chunkId: k.id }); await C.saveNote(n.id, { html: "<p>words " + i + "</p>" }); p.push(n.id); } return { nb: nb.id, s: s.id, k: k.id, p }; };

console.log("\na page thrown away, then its notebook, then the page taken back:");
{ const b = await book("Optics"), [a, x, y] = b.p;
  await C.deleteNote(a); await C.deleteNotebook(b.nb);
  let t = await ids(); eq("(setup) the trash has the page and the notebook, not each page of it", t.includes(a) && t.includes(b.nb) && !t.includes(x), t);
  await C.restoreNote(a);
  eq("the page is back, and its notebook", await alive(a) && !(await C.getNotebook(b.nb)).deletedAt);
  eq("it stands in the page list: its section came back too", await listed(b.nb, a));
  eq("and so did its grouping", !((await C.getChunk(b.k)) || {}).deletedAt);
  t = await ids(); eq("the other pages of that notebook are in the trash, where they can be found", t.includes(x) && t.includes(y) && !t.includes(b.nb), t);
  ahead = 40 * 864e5; await C.purgeExpired(); ahead = 0;
  eq("the monthly clearing does not take them: nobody ever saw them there", !!(await C.getNote(x)) && !!(await C.getNote(y)));
  await C.restoreNote(x); eq("one of them taken back is there, with its words", await alive(x) && (await C.getNote(x)).html === "<p>words 1</p>" && await listed(b.nb, x) && !(await ids()).includes(x));
  await C.emptyTrash(); eq("\"Empty trash\" takes what it shows, and nothing that is alive", !(await C.getNote(y)) && await alive(a) && await alive(x)); }

console.log("\na page thrown away, then its section, then the page taken back:");
{ const b = await book("Mirrors"), a = b.p[0]; await C.deleteNote(a); await C.deleteSection(b.s); await C.restoreNote(a); eq("it stands in the page list", await alive(a) && await listed(b.nb, a)); }

console.log("\nas before:");
{ const b = await book("Waves"); await C.deleteNotebook(b.nb); let t = await ids(); eq("a deleted notebook is one line in the trash", t.includes(b.nb) && !b.p.some(p => t.includes(p)), t);
  await C.restoreNotebook(b.nb); eq("it comes back with all its pages", (await Promise.all(b.p.map(alive))).every(Boolean) && !(await ids()).length);
  const c = await book("Heat"); await C.deleteNotebook(c.nb); const n = c.p[0], one = b.p[0]; await C.deleteNote(one); for (let d = 1; d <= 31; d++){ ahead = d * 864e5; await C.purgeExpired(); if (d === 29) eq("not before the thirtieth day on which the app was open", !!(await C.getNote(one))); } ahead = 0;
  eq("after 30 days a deleted notebook and a deleted page are cleared", !(await C.getNote(n)) && !(await C.getNotebook(c.nb)) && !(await C.getNote(one)) && await alive(b.p[1])); }
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
