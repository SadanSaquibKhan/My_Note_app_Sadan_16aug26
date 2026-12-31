/* One picture the browser cannot read any more does not take the whole backup with it (the big reading, helper 03).
   The bytes of a picture lie in a file of the browser's own; when that file is gone or broken, reading it fails with
   NotReadableError, every time. The backup then failed as a whole: no file at all, for as long as that picture was there.
   The app's own storage code on a storage in memory. Run: node tests/big-03-backup.mjs [index.html] */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { FakeIDB, loadCore } from "./_idb.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), html = fs.readFileSync(process.argv[2] && fs.existsSync(process.argv[2]) ? process.argv[2] : path.join(root, "index.html"), "utf8");
const S = createRequire(import.meta.url)("../sync-client.js");
let pass = 0, fail = 0; const eq = (name, ok, got) => { if (ok) pass++; else fail++; console.log((ok ? "  ok   " : "  FAIL ") + name + (ok || got === undefined ? "" : "   <- " + JSON.stringify(got).slice(0, 300))); };
/* a picture of exactly this many bytes is the broken one */
const BROKEN = 6667, Real = globalThis.Response; let broken = true;
globalThis.Response = class extends Real { constructor(b, o) { super(b, o); this.no = broken && b instanceof Blob && b.size === BROKEN; }
  arrayBuffer() { return this.no ? Promise.reject(Object.assign(new Error("The requested file could not be read."), { name: "NotReadableError" })) : super.arrayBuffer(); } };
const fresh = async () => { const C = loadCore(html, { idb: new FakeIDB(), SyncCore: S }); await C.open(); return C; }, pic = n => new Blob([new Uint8Array(n).fill(9)], { type: "image/jpeg" });
const A = await fresh(), told = []; if (A.onUnread) A.onUnread(n => told.push(n));
const nb = await A.createNotebook("Optics", "slate"), p = await A.createNote(nb.id, "S1P1", null); await A.saveNote(p.id, { html: "<p>all my words</p>" });
const good = await A.createImage(p.id, pic(5000), 10, 10), bad = await A.createImage(p.id, pic(BROKEN), 10, 10), crop = await A.createImage(p.id, pic(3000), 10, 10); await A.saveAsset(crop.id, { orig: pic(BROKEN) });
await A.saveInk(p.id, { strokes: [{ id: "s1", t: 1, tool: "pen", colour: "ink", width: 2, pts: [1, 1, .5, 9, 4, .5] }] });
const size = async (C, id, f = "blob") => { const a = await C.getAsset(id); return a && a[f] ? a[f].size : 0; };

for (const [name, make] of [["the backup with pictures", () => A.exportFile({ bytes: "pictures" })], ["the full backup", () => A.exportFile({ bytes: "all" })], ["one notebook as a file", async () => A.bundleToFileBlob(await A.exportNotebook(nb.id))]]) {
  console.log("\n" + name + ", with one picture that cannot be read:"); told.length = 0;
  let f = null, why = ""; try { f = await make(); } catch (e) { why = e.message; }
  eq("a file is made", !!f, why); eq("he is told how many could not be read", told.length === 1 && told[0] === 2, told); if (!f) continue;
  const B = await fresh(); await B.importFile(f, { mode: "both" });
  eq("the words, the handwriting and the other pictures are in it", (await B.getNote(p.id)).html === "<p>all my words</p>" && (await B.getPageInk(p.id)).strokes.length === 1 && await size(B, good.id) === 5000);
  eq("a cropped picture whose original is broken still goes as it is seen", await size(B, crop.id) === 3000 && !(await size(B, crop.id, "orig")));
  eq("the broken one is marked as missing, not as an empty picture", !!(await B.getAsset(bad.id)).blobOmitted && !(await size(B, bad.id)));
  const D = await fresh(); broken = false; await D.importFile(await A.exportFile({ bytes: "all" }), {}); broken = true; await D.importFile(f, { mode: "theirs" });
  eq("opened where the picture is still whole, it takes nothing away", await size(D, bad.id) === BROKEN && await size(D, crop.id, "orig") === BROKEN, [await size(D, bad.id), await size(D, crop.id, "orig")]); }
console.log("\nas before:"); broken = false; told.length = 0;
{ const B = await fresh(); await B.importFile(await A.exportFile({ bytes: "all" }), {}); eq("with all pictures readable all of them are in it, and nothing is said", await size(B, bad.id) === BROKEN && await size(B, crop.id, "orig") === BROKEN && !(await B.getAsset(bad.id)).blobOmitted && !told.length); }
eq("the app says it on the screen", /C\.onUnread\(function\(n\)\{[\s\S]{0,200}say\(/.test(html));
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
