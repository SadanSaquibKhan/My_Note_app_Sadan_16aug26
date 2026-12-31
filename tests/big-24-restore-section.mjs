/* A notebook brought back from Recently Deleted, and a section deleted (restoreNotebook, deleteSection). No suite ever ran either (helper 24, coverage). */
import fs from "fs";
import { FakeIDB, loadCore } from "./_idb.mjs";
const html = fs.readFileSync(process.argv[2] || "index.html", "utf8");
let pass = 0, bad = 0;
const eq = (label, ok) => { ok ? pass++ : bad++; console.log((ok ? "  ok   " : "  FAIL ") + label); };
let now = 0; const C = loadCore(html, { idb: new FakeIDB(), skew: () => now += 5 }); await C.open();
const stroke = x => { const s = C.newStroke("pen", "ink", 2); s.pts = [x, 10, .5, x + 5, 20, .5]; return s; };
const strokesOf = async id => (await C.assetsFor(id)).filter(a => a.strokes).flatMap(a => (a.strokes || []).map(s => s.pts[0])).join();
const ids = async nb => (await C.notesIn(nb)).map(n => n.id).sort().join();

const nb = await C.createNotebook("Maths", "slate");
const sec = await C.createSection(nb.id, "Algebra", "slate");
const ck = await C.createChunk(nb.id, sec.id, "Rings", 1000);
const a = await C.createNote(nb.id, "A", sec.id), b = await C.createNote(nb.id, "B", sec.id), gone = await C.createNote(nb.id, "thrown away earlier", sec.id);
const ink = await C.getPageInk(a.id, { create: true }); await C.saveAsset(ink.id, { strokes: [stroke(11)] });
const work = await C.addPracticePage(a.id);
await C.deleteNote(gone.id);

console.log("delete a section:");
const before = await ids(nb.id);
await C.deleteSection(sec.id);
const home = (await C.sectionsIn(nb.id)).find(s => s.isDefault || s.name === "sec0");
eq("every page of the notebook is still there, working page too", await ids(nb.id) === before);
eq("its pages moved to the first section", !!home && (await C.getNote(a.id)).sectionId === home.id && (await C.getNote(b.id)).sectionId === home.id);
eq("the handwriting stays with its page", await strokesOf(a.id) === "11");
eq("the section itself is gone from the list", !(await C.sectionsIn(nb.id)).some(s => s.id === sec.id));
eq("the working page did not fall into the ordinary section", (await C.getNote(work.id)).sectionId !== (home && home.id));
let refused = false; try { await C.deleteSection(home.id); } catch (e) { refused = true; }
eq("the first section cannot be deleted", refused);

console.log("delete the notebook and bring it back:");
const whole = await ids(nb.id), secs = (await C.sectionsIn(nb.id)).map(s => s.id).sort().join();
await C.deleteNotebook(nb.id);
eq("deleted: no page is shown", await ids(nb.id) === "");
await C.restoreNotebook(nb.id);
eq("the notebook is back", !(await C.getNotebook(nb.id)).deletedAt);
eq("every page it had is back, working page too", await ids(nb.id) === whole);
eq("the handwriting is back", await strokesOf(a.id) === "11");
eq("its sections are back", (s => secs.split(",").every(i => s.includes(i)))((await C.sectionsIn(nb.id)).map(s => s.id)));
if ((await C.sectionsIn(nb.id)).some(s => s.id === sec.id)) console.log("  note a section deleted on its own earlier comes back too (parallel/big/24.md, 24-1)");
eq("its group of pages is back", (await C.chunksIn(nb.id)).some(c => c.id === ck.id));
eq("a page thrown away before stays in Recently Deleted", !!(await C.getNote(gone.id)).deletedAt && (await C.trash()).some(t => t.id === gone.id));
console.log("\n" + pass + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
