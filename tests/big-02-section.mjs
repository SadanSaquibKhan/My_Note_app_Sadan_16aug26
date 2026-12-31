/* 02-4: the pages of a deleted section move to the first one, also if the deleted one was called "Sec1".
   On b246 they were left in the section that is gone, and stood in no list any more.
   The app's own storage code on a small storage in memory. Run: node tests/big-02-section.mjs [index.html] */
import fs from "node:fs"; import { createRequire } from "node:module";
import { FakeIDB, loadCore } from "./_idb.mjs";
const html = fs.readFileSync(process.argv[2] || new URL("../index.html", import.meta.url), "utf8"), S = createRequire(import.meta.url)("../sync-client.js");
let ok = 0, bad = 0; const eq = (l, c, d) => { if (c) { ok++; console.log("  ok   " + l); } else { bad++; console.log("  FAIL " + l + (d === undefined ? "" : "   <- " + JSON.stringify(d))); } };
const fresh = async () => { const C = loadCore(html, { idb: new FakeIDB(), SyncCore: S }); await C.open(); return C; };
{
  const C = await fresh(), nb = await C.createNotebook("Optics"), first = (await C.sectionsIn(nb.id))[0];
  await C.updateSection(first.id, { name: "Lenses" });
  const s = await C.createSection(nb.id, "Sec1"), n = await C.createNote(nb.id, "S1P2", s.id); await C.saveNote(n.id, { html: "<p>words</p>" });
  await C.deleteSection(s.id);
  const secs = await C.sectionsIn(nb.id), r = await C.getNote(n.id);
  eq("the page of a deleted section called Sec1 is in a section that is there", secs.some(x => x.id === r.sectionId), { page: r.sectionId === s.id ? "in the deleted section" : r.sectionId });
  eq("with its words, and not deleted", r.html === "<p>words</p>" && !r.deletedAt);
}
console.log("\n" + ok + " passed, " + bad + " failed"); process.exitCode = bad ? 1 : 0;
