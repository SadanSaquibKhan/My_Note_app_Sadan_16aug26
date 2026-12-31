/* Undo while the page's handwriting is just on its way into storage (found 31 Dec 2026 by crossing-browser, which failed every second time).
   What had been rubbed out and what was back were handed over as the page's own living lists, and read only when storage had answered. Undo in
   between brought the stroke back in them, but the list of strokes that was being saved was still the one without it: the stroke was taken for one
   rubbed out just now, later than the Undo, on every device. It stood on the page for half a second and was gone.
   Fails on b246. Run: node --no-warnings tests/undoinair.mjs [index.html] */
import fs from "node:fs"; import { createRequire } from "node:module";
import { FakeIDB, loadCore } from "./_idb.mjs";
const html = fs.readFileSync(process.argv[2] || new URL("../index.html", import.meta.url), "utf8"), S = createRequire(import.meta.url)("../sync-client.js");
let ok = 0, bad = 0; const eq = (l, c, d) => { if (c) { ok++; console.log("  ok   " + l); } else { bad++; console.log("  FAIL " + l + (d === undefined ? "" : "   <- " + JSON.stringify(d).slice(0, 300))); } };
const C = loadCore(html, { idb: new FakeIDB(), SyncCore: S }); await C.open();
const st = (id, x) => ({ id, t: x, tool: "pen", colour: "ink", width: 2, pts: [x, 1, .5, x + 9, 4, .5] });
const nb = await C.createNotebook("Optics", "blue"), n = (await C.notesIn(nb.id))[0], a = st("a", 1), b = st("b", 20), has = async () => ((await C.getPageInk(n.id)) || { strokes: [] }).strokes.map(s => s.id).sort().join();

console.log("rubbed out, and Undo while that is being written down:");
await C.saveInk(n.id, { strokes: [a, b], removed: {}, restored: {} }, {}); const known = C.inkSigs([a, b]);
const removed = { b: Date.now() }, restored = {};                                      /* the page's own two lists, which live on */
const air = C.saveInk(n.id, { strokes: [a], removed, restored }, known);
restored.b = Math.max(Date.now(), removed.b + 1); delete removed.b;                       /* Undo (markBack), before storage has answered */
const w = await air;
eq("the stroke is written down as rubbed out then, not as rubbed out later than the Undo", (w.rec.removed.b || 0) < restored.b, [w.rec.removed, restored]);
await C.saveInk(n.id, { strokes: [a, b], removed, restored }, C.inkSigs([a]));             /* and now the page as it stands */
eq("it is back in storage as well", (await has()) === "a,b", await has());

console.log("\nthe other way round, Redo while Undo is being written down:");
const back = { b: Date.now() + 5 }, gone = {}, air2 = C.saveInk(n.id, { strokes: [a, b], removed: gone, restored: back }, C.inkSigs([a, b])); gone.b = back.b + 1; await air2;
await C.saveInk(n.id, { strokes: [a], removed: gone, restored: back }, C.inkSigs([a, b])); eq("rubbed out it stays", (await has()) === "a", await has());
const app = html.slice(html.indexOf('<script id="ui">'));
eq("the page hands over copies, to its own storage and to that of the sheets", /S\.save\(S\.strokes\.slice\(\), Object\.assign\(\{\}, S\.removed\), Object\.assign\(\{\}, S\.restored\), S\.owner\)/.test(app));
console.log("\n" + ok + " passed, " + bad + " failed"); process.exitCode = bad ? 1 : 0;
