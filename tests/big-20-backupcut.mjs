/* Big reading 20-1: a backup file that is cut off, opened with "Always take the file's copy", must leave
   everything here as it was; with the other ways only what is whole comes in. Its handwriting used to be written before the missing end was noticed.
   Run: node tests/big-20-backupcut.mjs [index.html] */
import fs from "node:fs"; import { createRequire } from "node:module";
import { FakeIDB, loadCore } from "./_idb.mjs";
const html = fs.readFileSync(process.argv[2] || new URL("../index.html", import.meta.url), "utf8"), S = createRequire(import.meta.url)("../sync-client.js");
let ok = 0, bad = 0; const eq = (l, c, d) => { if (c) { ok++; console.log("  ok   " + l); } else { bad++; console.log("  FAIL " + l + (d === undefined ? "" : "   <- " + JSON.stringify(d).slice(0, 400))); } };
const fresh = async () => { const C = loadCore(html, { idb: new FakeIDB(), SyncCore: S }); await C.open(); return C; };
const st = (id, x) => ({ id, t: x, tool: "pen", colour: "ink", width: 2, pts: [x, 1, .5, x + 9, 4, .5] });
const all = async C => { const o = []; for (const s of ["notebooks", "notes", "sections", "chunks", "groups", "assets"]) await C.eachRecord(s, r => o.push(s + JSON.stringify(r))); return o.sort().join("\n"); };
const wait = ms => new Promise(r => setTimeout(r, ms));

console.log("a backup file that is cut off:");
for (const mode of ["theirs", "newest", "both", "mine"]) {
  const C = await fresh(), nb = await C.createNotebook("Optics", "blue"), n = (await C.notesIn(nb.id))[0];
  const ink = await C.getPageInk(n.id, { create: true });
  await C.saveAsset(ink.id, { strokes: [st("old1", 1)] });
  for (let i = 0; i < 4; i++) await C.createImage(n.id, new Blob([new Uint8Array(3000)], { type: "image/png" }), 10, 10);
  /* the page in the file is the newer one for "newest", the older one for the others */
  let file = await C.exportFile({ bytes: "all" }); let t = await file.text();
  if (mode === "newest") t = t.replace(/("lastEdited":)\d+/g, "$1" + (Date.now() + 1e6));
  t = t.slice(0, t.lastIndexOf("]}")) + ',{"id":"zz_last","noteId":' + JSON.stringify(n.id) + ',"kind":"image","w":1,"h":1,"createdAt":1,"lastEdited":1,"data":"data:image/png;base64,' + "A".repeat(400) + '"}]}';
  await wait(5); await C.saveAsset(ink.id, { strokes: [st("old1", 1), st("written later", 50)] });
  const was = await all(C); let msg = "", rep = null;
  /* cut inside the last attachment (a picture, put in here so that it is always the last): everything before it is whole */
  try { rep = await C.importFile(new Blob([t.slice(0, t.length - 40)]), { mode }); } catch (e) { msg = e.message; }
  if (mode === "theirs"){
    eq(mode + ": it is refused, and says why", /cut off/.test(msg) && /whole file only/.test(msg), msg);
    eq(mode + ": what is here is letter for letter as before", (await all(C)) === was, (await C.getAsset(ink.id)).strokes.map(s => s.id));
  } else {
    /* since lane A's night (31 Dec 2026) the other ways take in what is whole in a broken file: they never put anything over something newer */
    const now = (await C.getAsset(ink.id)).strokes.map(s => s.id); eq(mode + ": what is whole comes in, nothing written here is lost, and it says that the file is cut", !msg && rep && rep.cut && now.includes("old1") && now.includes("written later"), [msg, rep, now]);
  }
  /* the whole file still opens, and its handwriting comes */
  const seen = []; const r = await C.importFile(new Blob([t]), { mode }, (a, b) => seen.push(a / b));
  if (mode === "theirs") eq("the whole file does what was asked for", (await C.getAsset(ink.id)).strokes.length === 1, r);
  if (mode === "both") eq("both: nothing written later is lost", (await C.getAsset(ink.id)).strokes.some(s => s.id === "written later"), r);
  eq(mode + ": the percentage only goes up, to 100", seen.every((x, i) => !i || x >= seen[i - 1]) && seen[seen.length - 1] === 1, seen);
}
console.log("\n" + ok + " passed, " + bad + " failed"); process.exitCode = bad ? 1 : 0;
