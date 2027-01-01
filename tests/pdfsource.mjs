/* The PDF itself is kept with the pages that were made from it (b254): what the storage does with it.
   Until b253 a page of a PDF was a picture and its words, and the file was thrown away: sharp at any size, words that can be marked, links, all gone for ever. What is tried here:
   it is there once for all its pages; nothing that shows, copies or gives away a page's files knows of it; it is not written anew when pages are thrown away (it can be sixty
   megabytes); it stays as long as one page made from it is left, and not longer; it is in the backup, and never in a notebook for somebody else.
   The app's own storage code on a storage in memory. Run: node tests/pdfsource.mjs [index.html] */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { FakeIDB, loadCore } from "./_idb.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), html = fs.readFileSync(process.argv[2] && fs.existsSync(process.argv[2]) ? process.argv[2] : path.join(root, "index.html"), "utf8");
const S = createRequire(import.meta.url)("../sync-client.js");
let pass = 0, fail = 0; const eq = (name, ok, got) => { if (ok) pass++; else fail++; console.log((ok ? "  ok   " : "  FAIL ") + name + (ok || got === undefined ? "" : "   <- " + JSON.stringify(got).slice(0, 300))); };
const fresh = async () => { const C = loadCore(html, { idb: new FakeIDB(), SyncCore: S, skew: () => 0 }); await C.open(); return C; };
const C = await fresh(), written = []; C.onWrote((store, l) => { if (store === "assets") written.push(...l.map(a => a.id)); });
if (!C.keepSource){ eq("this build keeps the file that pages were made from", false); console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(1); }
const pdf = (seed, n = 90000) => new File([Uint8Array.from({ length: n }, (_, i) => (i * seed) % 251)], "paper " + seed + ".pdf", { type: "application/pdf" }), pic = () => new Blob([new Uint8Array(400)], { type: "image/webp" });
const text = async b => Buffer.from(await b.arrayBuffer()).toString("base64"), get = id => C.getAsset(id), all = async () => (await C.sources()).map(a => a.id), here = async id => { const n = await C.getNote(id); return n ? (n.deletedAt ? "trash" : "there") : "gone"; };
/* what the import does: the pages first, each with its picture, then the file */
const bring = async (nb, file, pages, part) => {
  const s = await C.sourceFor(file), p = [];
  for (const k of pages){ const n = await C.createNote(nb, "", null), a = await C.createImage(n.id, pic(), 2000, 2828, s ? { f: s.id, p: k, ...part } : null); await C.saveNote(n.id, { html: '<figure class="imgblock pdfpage" data-img="' + a.id + '" data-pdfpage="1"></figure><p><br></p>', words: "page " + k }); p.push({ id: n.id, img: a.id }); }
  if (s && !s.here) await C.keepSource(s.id, p[0].id, file, file.name, file.type, 9);
  return { p, s };
};
const book = async name => (await C.createNotebook(name, "slate")).id;

console.log("\nit is kept, once, beside its pages:");
const nb = await book("Lectures"), f1 = pdf(7), A = await bring(nb, f1, [1, 2, 3]), id = A.s.id, r0 = await get(id);
eq("the very same bytes, with its name and how many pages it has", r0 && await text(r0.blob) === await text(f1) && r0.name === "paper 7.pdf" && r0.mime === "application/pdf" && r0.n === 9 && r0.role === "source", r0);
eq("each picture says which page of it it is", JSON.stringify((await Promise.all(A.p.map(p => get(p.img)))).map(a => a.src)) === JSON.stringify([1, 2, 3].map(p => ({ f: id, p }))));
eq("it is not among the files of the page, and is on no page", !(await C.filesFor(A.p[0].id)).length && !(await C.getNote(A.p[0].id)).html.includes(id));
{ const n = await C.createNote(nb, "", null); await C.keepSource("file_only", n.id, pdf(3), "x", "", 1); const m = await C.pageMarks([n.id]); eq("a page has no paper clip in the list for it", !m[n.id].att, m[n.id]);
  const chip = await C.createFile(n.id, pdf(5), "sheet.pdf", "application/pdf"), m2 = await C.pageMarks([n.id]); eq("for a file that was attached it has one, and that one is listed", m2[n.id].att === 1 && (await C.filesFor(n.id)).map(a => a.id).join() === chip.id, [m2[n.id], (await C.filesFor(n.id)).length]);
  await C.deleteNote(n.id); eq("an attached file goes into the trash with its page, as before", !!(await get(chip.id)).deletedAt); await C.emptyTrash(); eq("both are erased with it", !(await get(chip.id)) && !(await get("file_only"))); }
{ const again = await C.sourceFor(pdf(7)), other = await C.sourceFor(pdf(8)); eq("the same file brought in once more: the one that is there is used", again.id === id && again.here === true, again); eq("another one of the same length is another one", other.id !== id && !other.here, other); }
eq("larger than sixty megabytes: not kept", (await C.sourceFor({ size: 61e6 })) === null);
{ const was = Object.getOwnPropertyDescriptor(navigator, "storage"), say = (quota, usage) => Object.defineProperty(navigator, "storage", { configurable: true, value: { estimate: async () => ({ quota, usage }) } });
  say(1e9, 8e8); eq("a device that is nearly full: his writing needs the room", (await C.sourceFor(pdf(8))) === null); say(1e9, 1e8); eq("with room it is kept", !!(await C.sourceFor(pdf(8)))); if (was) Object.defineProperty(navigator, "storage", was); else delete navigator.storage; }

console.log("\npages are thrown away and come back:");
{ written.length = 0; for (const p of A.p) await C.deleteNote(p.id); const r = await get(id); eq("the import taken back: the file is not touched, not even its date", !r.deletedAt && r.lastEdited === r0.lastEdited && r.noteId === r0.noteId && !written.includes(id), [r.deletedAt, written]);
  eq("the pictures are in the trash with their pages", !!(await get(A.p[0].img)).deletedAt);
  for (const p of A.p) await C.restoreNote(p.id); eq("and back again: all as it was", (await here(A.p[1].id)) === "there" && !(await get(A.p[1].img)).deletedAt && (await get(id)).lastEdited === r0.lastEdited); }
{ await C.deleteNote(A.p[0].id); written.length = 0; await C.emptyTrash(); const r = await get(id);
  eq("its first page is erased for good: it goes to one that stays, whole, and the other device is told", (await here(A.p[0].id)) === "gone" && r && [A.p[1].id, A.p[2].id].includes(r.noteId) && !r.deletedAt && await text(r.blob) === await text(f1) && written.includes(id), [r && r.noteId, A.p.map(p => p.id), written]); }
{ const at = (await get(id)).noteId, rest = A.p[1].id === at ? A.p[2].id : A.p[1].id; await C.deleteNote(at); await C.purgeItem("note", at); eq("that one too: to the last", (await get(id)).noteId === rest);
  await C.deleteNote(rest); eq("the last one in the trash: it waits", !!(await get(id))); await C.emptyTrash(); eq("the last one erased: now it goes too", !(await get(id)) && !(await all()).includes(id), await all()); }
{ const b = await bring(nb, pdf(11), [1, 2, 3]); await C.deleteNote(b.p[0].id); await C.deleteNote(b.p[1].id); await C.purgeItem("note", b.p[0].id); eq("of a page in the trash and one that is there, the one that is there gets it", (await get(b.s.id)).noteId === b.p[2].id, [(await get(b.s.id)).noteId, b.p]);
  await C.emptyTrash(); }
{ const b = await bring(nb, pdf(13), [1, 2]); await C.deleteNote(b.p[0].id); await C.modify("assets", b.s.id, a => { a.deletedAt = Date.now(); a.lastEdited = a.deletedAt; return a; });
  await C.emptyTrash(); const r = await get(b.s.id); eq("an older Nibleaf on the other device threw it away with the first page: it is back when that page is erased", r && !r.deletedAt && r.noteId === b.p[1].id, r && [r.deletedAt, r.noteId]); }
{ const b = await bring(nb, pdf(29), [1, 2]); for (const p of b.p) await C.deleteNote(p.id); const c = await bring(nb, pdf(29), [2]); eq("taken back, then brought in again: the same file serves the new pages", c.s.here && c.s.id === b.s.id, c.s);
  await C.emptyTrash(); const r = await get(b.s.id); eq("and stays with them when the old ones are erased", r && !r.deletedAt && r.noteId === c.p[0].id, r && r.noteId);
  const old = await C.sourceFor(pdf(29)); await C.deleteNote(c.p[0].id); await C.emptyTrash(); const n = await C.createNote(nb, "", null); await C.keepSource(old.id, n.id, pdf(29), "paper 29.pdf", "", 9); eq("erased while an import that counted on it was on its way: it is written down anew", !!(await get(old.id)) && (await get(old.id)).noteId === n.id); await C.deleteNote(n.id); await C.emptyTrash(); }

console.log("\ncopies:");
{ const b = await bring(nb, pdf(17), [1, 2]), n0 = (await all()).length, c = await C.duplicateNote(b.p[0].id), a = (await C.assetsFor(c.id)).filter(x => x.kind === "image")[0];
  eq("a page copied: its picture knows the same file, and there is no second one", a && a.id !== b.p[0].img && a.src.f === b.s.id && a.src.p === 1 && (await all()).length === n0 && !(await C.assetsFor(c.id)).some(x => x.kind === "file"), a && a.src);
  const two = await C.duplicateNotebook(nb), pages = (await C.notesIn(two.id)); let k = 0; for (const n of pages) k += (await C.assetsFor(n.id)).filter(x => x.kind === "file").length; eq("a notebook copied: the same", k === 0 && (await all()).length === n0, [k, n0, (await all()).length]);
  await C.deleteNotebook(nb); await C.emptyTrash(); const r = await get(b.s.id), at = r && await C.getNote(r.noteId);
  eq("the first notebook erased for good: the file goes to the copy", !!r && at && at.notebookId === two.id && await text(r.blob) === await text(pdf(17)), [!!r, at && at.notebookId, two.id]);
  await C.deleteNotebook(two.id); await C.emptyTrash(); eq("the copy too: nothing is left behind", !(await all()).length, await all()); }

console.log("\nout of the house:");
{ const n2 = await book("For somebody"), b = await bring(n2, pdf(19), [2], { x: .32, w: .68 }), secret = (await text(pdf(19))).slice(4000, 4060), o = await C.shareNotebook(n2), t = await o.file.text(), back = JSON.parse(t);
  eq("a notebook for somebody else has the pages, and nothing of the file: not its bytes, not its name", back.assets.filter(a => a.kind === "image").length === 1 && !back.assets.some(a => a.kind === "file") && !t.includes(secret) && !t.includes("paper 19"), back.assets.map(a => a.kind));
  back.assets.push({ id: "file_hidden01", noteId: b.p[0].id, kind: "file", role: "source", name: "hidden.exe", mime: "application/pdf", data: "data:application/pdf;base64,QUJD", createdAt: 1, lastEdited: 1, deletedAt: null });
  const D = await fresh(), open = await D.openShared(new File([JSON.stringify(back)], "x.json")), got = await D.takeShared(open, "new"); eq("a file that stands on no page, hidden in a notebook from somebody else, does not come in, and is counted", !(await D.getAsset("file_hidden01")) && got.left === 1 && !!(await D.getNote(b.p[0].id)), got);
  const im = await D.getAsset(b.p[0].img); eq("its pages are there, with where they came from", im && im.src.f === b.s.id && im.src.x === .32, im && im.src);
  await D.deleteNote(b.p[0].id); await D.emptyTrash(); eq("a picture whose file is not here is no hindrance", !(await D.getNote(b.p[0].id))); }
{ const keep = await C.sources(), file = await C.exportFile({ bytes: "pictures" }), t = await file.text(), E = await fresh(); await E.importFile(new File([t], "backup.json"), {}); const r = await E.getAsset(keep[0].id);
  eq("the backup has it, and gives it back", keep.length === 1 && r && r.role === "source" && r.n === 9 && await text(r.blob) === await text(keep[0].blob), r && [r.role, r.n]);
  const im = (await E.assetsFor(keep[0].noteId)).filter(a => a.kind === "image")[0]; eq("with the place in it that each picture shows", im && im.src.f === keep[0].id && im.src.p === 2 && im.src.w === .68, im && im.src);
  const b2 = JSON.parse(t); b2.assets.forEach(a => { if (a.kind === "image") a.src = "nonsense"; if (a.kind === "file") a.role = { a: 1 }; }); const F = await fresh(); await F.importFile(new File([JSON.stringify(b2)], "backup.json"), {}); const im2 = (await F.assetsFor(keep[0].noteId)).filter(a => a.kind === "image")[0], f2 = await F.getAsset(keep[0].id);
  eq("a damaged backup: what has the wrong form is left out, page and picture are there", im2 && im2.blob && im2.src === undefined && f2 && f2.role === undefined, [im2 && im2.src, f2 && f2.role]); }
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
