/* A recording that went on over several pages is not lost with the page it was begun on (MG-04, a find of MG-03).
   The app's own storage code on a storage in memory. Run: node tests/soundstays.mjs [index.html] */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { FakeIDB, loadCore } from "./_idb.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), html = fs.readFileSync(process.argv[2] && fs.existsSync(process.argv[2]) ? process.argv[2] : path.join(root, "index.html"), "utf8");
let S = null; try { S = createRequire(import.meta.url)("../sync-client.js"); } catch (e) {}
let pass = 0, fail = 0; const eq = (name, ok, got) => { if (ok) pass++; else fail++; console.log((ok ? "  ok   " : "  FAIL ") + name + (ok || got === undefined ? "" : "   <- " + JSON.stringify(got).slice(0, 300))); };
const C = loadCore(html, { idb: new FakeIDB(), SyncCore: S, skew: () => 0 }); await C.open(); const written = []; if (C.onWrote) C.onWrote((store, l) => { if (store === "assets") written.push(...l.map(a => a.id)); });
const nb = await C.createNotebook("Lectures", "slate"), page = async () => (await C.createNote(nb.id, "", null)).id, sound = () => new Blob([Uint8Array.from({ length: 5000 }, (_, i) => i % 251)], { type: "audio/webm" });
const rec = async (first, ...others) => (await C.createAudio(first, sound(), 1000, 60, [first, ...others].map((id, i) => ({ at: 1000 + i, noteId: id })))).id, on = async id => (await C.audioTouching(id)).map(a => a.id), get = id => C.getAsset(id);
{ const a = await page(), b = await page(), c = await page(), r = await rec(a, b, c), im = (await C.createImage(a, new Blob(["x"], { type: "image/png" }), 1, 1)).id;
  await C.deleteNote(a); const x = await get(r); eq("the page it was begun on is deleted: it stays, with the next page", !x.deletedAt && x.noteId === b && x.blob.size === 5000, x);
  eq("it is still offered on both other pages", (await on(b)).includes(r) && (await on(c)).includes(r)); eq("a picture of that page goes with it, as before", !!(await get(im)).deletedAt);
  await C.restoreNote(a); eq("the page comes back: it is offered there too, and the picture is back", (await on(a)).includes(r) && !(await get(im)).deletedAt);
  await C.deleteNote(a); await C.emptyTrash(); eq("that page erased for good: the recording is there, with its sound", !!(await get(r)) && (await get(r)).blob.size === 5000 && !(await get(im)), await get(r));
  await C.deleteNote(b); eq("the next one deleted: it goes to the last", (await get(r)).noteId === c && !(await get(r)).deletedAt); await C.deleteNote(c); eq("no page left: now it goes into the trash with the last one", !!(await get(r)).deletedAt);
  await C.restoreNote(c); eq("and comes back with it", !(await get(r)).deletedAt && (await on(c)).includes(r)); }
{ /* the way builds before this one left it: deleted together with the page */
  const a = await page(), b = await page(), r = await rec(a, b); await C.deleteNote(a); const x = await get(r); x.noteId = a; x.deletedAt = (await C.getNote(a)).deletedAt; await C.putRaw("assets", x); written.length = 0;
  await C.emptyTrash(); const y = await get(r); eq("deleted with its page by an older build: erasing that page hands it over instead", !!y && y.noteId === b && !y.deletedAt && (await on(b)).includes(r), y); if (C.onWrote) eq("and the other device is told", written.includes(r), written); }
{ const a = await page(), b = await page(), r = await rec(a, b), x0 = await get(r); await C.deleteNote(b); await C.deleteNote(a); eq("both in the trash: so is the recording", !!(await get(r)).deletedAt);
  await C.purgeItem("note", a); const x = await get(r); eq("only the first erased: it waits in the trash with the second", !!x && x.noteId === b && !!x.deletedAt, x); await C.restoreNote(b); eq("and comes back with that one", !(await get(r)).deletedAt && x0.blob.size === (await get(r)).blob.size); }
{ const a = await page(), r = await rec(a); await C.deleteNote(a); eq("a recording of one page only goes with it, as before", !!(await get(r)).deletedAt); await C.emptyTrash(); eq("and is erased with it", !(await get(r))); }
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
