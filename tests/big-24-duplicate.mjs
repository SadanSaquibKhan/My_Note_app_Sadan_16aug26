/* "Duplicate" on a page and on a notebook (duplicateNote, duplicateNotebook). No suite ever ran either (helper 24, coverage). */
import fs from "fs";
import { FakeIDB, loadCore } from "./_idb.mjs";
const html = fs.readFileSync(process.argv[2] || "index.html", "utf8");
let pass = 0, bad = 0;
const eq = (label, ok) => { ok ? pass++ : bad++; console.log((ok ? "  ok   " : "  FAIL ") + label); };
const C = loadCore(html, { idb: new FakeIDB(), skew: () => 0 }); await C.open();
const stroke = x => { const s = C.newStroke("pen", "ink", 2); s.pts = [x, 10, .5, x + 5, 20, .5]; return s; };
const strokesOf = async id => (await C.assetsFor(id)).filter(a => a.strokes).flatMap(a => (a.strokes || []).map(s => s.pts[0])).sort((a, b) => a - b).join();

const nb = await C.createNotebook("Physics", "slate");
const sec = await C.createSection(nb.id, "Optics", "slate");
const ck = await C.createChunk(nb.id, sec.id, "Lenses", 1000);
const page = await C.createNote(nb.id, "Lens formula", sec.id);
const ink = await C.getPageInk(page.id, { create: true }); await C.saveAsset(ink.id, { strokes: [stroke(11), stroke(22)] });
const pic = await C.createImage(page.id, new Blob(["picture-bytes"], { type: "image/png" }), 40, 30);
const work = await C.addPracticePage(page.id);
const wink = await C.getPageInk(work.id, { create: true }); await C.saveAsset(wink.id, { strokes: [stroke(77)] });
await C.saveNote(page.id, { html: `<p>typed words</p><img data-img="${pic.id}"><span data-pracid="${work.id}">w</span>`, chunkId: ck.id, tags: ["exam"] });
const before = JSON.stringify([await C.getNote(page.id), await C.assetsFor(page.id), await C.getNote(work.id), await C.assetsFor(work.id)]);

async function check(label, copy, sameBook){
  eq(label + ": the copy is another page, with the typed words and the tag", copy.id !== page.id && /typed words/.test(copy.html) && (copy.tags || []).join() === "exam");
  eq(label + ": both pen strokes are on the copy", await strokesOf(copy.id) === "11,22");
  const imgs = (await C.assetsFor(copy.id)).filter(a => a.kind === "image");
  eq(label + ": the picture is its own record, bytes and all", imgs.length === 1 && imgs[0].id !== pic.id && imgs[0].blob && await imgs[0].blob.text() === "picture-bytes");
  eq(label + ": the text names the copy's picture, not the original's", imgs.length === 1 && copy.html.includes(imgs[0].id) && !copy.html.includes(pic.id));
  const w = (copy.html.match(/data-pracid="([^"]*)"/) || [])[1], sheet = w && w !== work.id ? await C.getNote(w) : null;
  eq(label + ": the working page is copied too and hangs off the copy", !!sheet && sheet.worksFor === copy.id && sheet.notebookId === copy.notebookId);
  eq(label + ": its handwriting is there", !!sheet && await strokesOf(sheet.id) === "77");
  if (!sameBook){
    const s = (await C.sectionsIn(copy.notebookId)).find(x => x.id === copy.sectionId), k = copy.chunkId && (await C.chunksIn(copy.notebookId)).find(x => x.id === copy.chunkId);
    eq(label + ": it stands in the copied section and group", !!s && s.name === "Optics" && s.id !== sec.id && !!k && k.name === "Lenses" && k.id !== ck.id);
  }
}
console.log("copy a page:");
await check("page", await C.duplicateNote(page.id), true);
console.log("copy a notebook:");
const nb2 = await C.duplicateNotebook(nb.id);
const copy2 = (await C.notesIn(nb2.id)).find(n => n.title === "Lens formula");
eq("notebook: the page is in it", !!copy2);
if (copy2) await check("notebook", copy2, false);
eq("the original page, its ink, picture and working are untouched", JSON.stringify([await C.getNote(page.id), await C.assetsFor(page.id), await C.getNote(work.id), await C.assetsFor(work.id)]) === before);
console.log("\n" + pass + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
