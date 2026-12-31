/* 02-3: a page put in moves up the names behind it in its own section only. On b246 the pages of
   other sections with the same names were renamed too, and at the end of a notebook without a word.
   The app's own storage code on a small storage in memory. Run: node tests/big-02-names.mjs [index.html] */
import fs from "node:fs"; import { createRequire } from "node:module";
import { FakeIDB, loadCore } from "./_idb.mjs";
const html = fs.readFileSync(process.argv[2] || new URL("../index.html", import.meta.url), "utf8"), S = createRequire(import.meta.url)("../sync-client.js");
let ok = 0, bad = 0; const eq = (l, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x === y) { ok++; console.log("  ok   " + l); } else { bad++; console.log("  FAIL " + l + "   <- " + x + ", not " + y); } };
const C = loadCore(html, { idb: new FakeIDB(), SyncCore: S }); await C.open();
const titles = async (nb, s) => C.sortPages((await C.notesIn(nb.id)).filter(n => n.sectionId === s.id)).map(n => n.title);
const book = async (names) => { const nb = await C.createNotebook("Optics"), a = await C.createSection(nb.id, "Lenses"), b = await C.createSection(nb.id, "Chapter 1"), p = { a: [], b: [] };
  for (const t of names) { p.a.push(await C.createNote(nb.id, t, a.id)); p.b.push(await C.createNote(nb.id, t, b.id)); } return { nb, a, b, p }; };

for (const [what, names, after] of [["names with a number", ["Lecture 1", "Lecture 2", "Lecture 3"], ["Lecture 1", "Lecture 2", "Lecture 3", "Lecture 4"]],
                                    ["S1P1 names", ["S1P1", "S1P2 Loop", "S1P3"], ["S1P1", "S1P2", "S1P3 Loop", "S1P4"]]]) {
  const o = await book(names), r = await C.insertPagesAfter(o.nb.id, o.p.a[0].id, [""]);
  eq(what + ": the section with the new page moves up", await titles(o.nb, o.a), after);
  eq(what + ": the other section keeps its names", await titles(o.nb, o.b), names);
  eq(what + ": Undo hears only of the pages that were moved", r.moved.map(m => m.id).sort(), o.p.a.slice(1).map(n => n.id).sort());
  eq(what + ": the new page is in the section of the page before it", r.pages[0].sectionId, o.a.id);
}
{ /* writing on below the last page: nothing at all may be renamed */
  const nb = await C.createNotebook("Notes"), a = await C.createSection(nb.id, "A"), b = await C.createSection(nb.id, "B"); let last;
  for (let i = 1; i <= 6; i++) await C.createNote(nb.id, "Week " + i, a.id);
  for (let i = 1; i <= 2; i++) last = await C.createNote(nb.id, "Week " + i, b.id);
  const n = await C.insertPageAfter(nb.id, last.id);
  eq("a page at the end is the next one of its section", n.title, "Week 3");
  eq("a page at the end renames no page of another section", await titles(nb, a), ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5", "Week 6"]);
}
console.log("\n" + ok + " passed, " + bad + " failed"); process.exitCode = bad ? 1 : 0;
