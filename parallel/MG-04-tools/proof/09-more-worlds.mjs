/* The random worlds of tests/syncsim.mjs with more of real life in them: the trash is emptied, the app is killed half-way
   through a round, pages big enough to go in parts (PART lowered), a rested device; and one more thing checked at the end:
   a stroke drawn on a page AFTER or WHILE it was deleted elsewhere must not end in the trash. Run: node 09 <worlds> <first> [ops] */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)); let src = fs.readFileSync(path.join(here, "../tests/syncsim.mjs"), "utf8");
const ops = (process.argv[4] || "purge,kill,big").split(",");
src = src.replace(/from "\.\//g, 'from "../tests/');
let sc = fs.readFileSync(path.join(here, "../sync-client.js"), "utf8"); if (ops.includes("big")) sc = sc.replace("var PART = 1500000;", "var PART = 700;").replace("(rec.strokes || []).length > 300", "(rec.strokes || []).length > 1"); fs.writeFileSync(path.join(here, "_sync-client-big.cjs"), sc);
src = src.replace('("../sync-client.js")', '("./_sync-client-big.cjs")');
src = src.replace("async sync(d) { await d.sync(); },", `async sync(d) { await d.sync(); },
    async purge(d) { await d.C.emptyTrash(); },
    async kill(d) { /* the app is gone in the middle of a round: what had been written stays, nothing else happens */
      const { FakeIDB } = await import("../tests/_idb.mjs"); const old = d.idb, wasOff = d.offline; const go = d.sync().catch(() => {}); await new Promise(r => setTimeout(r, ri(25)));
      for (let i = 0; i < 200 && Object.values(old.dbs).some(b => b.line.some(t => t.mode !== "readonly" && t.state === "running")); i++) await new Promise(setImmediate);
      const c = new FakeIDB(); for (const [n, b] of Object.entries(old.dbs)) { const e = c.dbs[n] = { name: n, version: b.version, stores: {}, line: [] }; for (const [s, t] of Object.entries(b.stores)) e.stores[s] = { name: s, keyPath: t.keyPath, map: new Map([...t.map].map(([k, v]) => [k, structuredClone(v)])), ix: structuredClone(t.ix), sorted: null }; }
      d.offline = true; d.E.close(); await go; d.C.close(); d.idb = c; d.offline = wasOff; await d.start(); },`);
const weights = { purge: 1, kill: 2 }; src = src.replace("restart: 1 }", "restart: 1" + ops.filter(o => weights[o]).map(o => `, ${o}: ${weights[o]}`).join("") + " }");
/* handwriting that ended in the trash although nobody deleted the page after it was drawn */
src = src.replace("const homeless =", `const binned = a0.filter(r => typeof r.html === "string" && r.notebookId && r.deletedAt).map(r => r.id), penBin = a0.filter(r => r.kind === "page" && binned.includes(r.noteId)).flatMap(r => r.strokes.map(s => s.id)).filter(i => !rubbed.has(i)); if (penBin.length && process.env.PENBIN) say("handwriting in the trash that nobody deleted", penBin);
  const blankInk = a0.filter(r => r.kind === "page" && r.deletedAt && !binned.includes(r.noteId) && A[0]["notes/" + r.noteId]).filter(r => r.strokes.some(s => !rubbed.has(s.id))); if (blankInk.length) say("page alive, its handwriting deleted", blankInk.map(r => r.id));
  const homeless =`);
fs.writeFileSync(path.join(here, "_worlds.mjs"), src);
process.argv[1] = path.join(here, "_worlds.mjs"); process.argv[2] = process.argv[2] || "60"; await import("./_worlds.mjs");
