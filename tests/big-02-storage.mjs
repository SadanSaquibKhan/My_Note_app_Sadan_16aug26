/* 02-1: the browser ends the connection to the storage by itself (Chrome: a "close" event, after which every
   transaction throws). On b246 the dead connection was kept: no save went through until the app was opened anew.
   The app's own storage code on a small storage in memory. Run: node tests/big-02-storage.mjs [index.html] */
import fs from "node:fs"; import { createRequire } from "node:module";
import { FakeIDB, loadCore } from "./_idb.mjs";
const html = fs.readFileSync(process.argv[2] || new URL("../index.html", import.meta.url), "utf8"), S = createRequire(import.meta.url)("../sync-client.js");
let ok = 0, bad = 0; const eq = (l, c, d) => { if (c) { ok++; console.log("  ok   " + l); } else { bad++; console.log("  FAIL " + l + (d === undefined ? "" : "   <- " + JSON.stringify(d))); } };
const fresh = async () => { const C = loadCore(html, { idb: new FakeIDB(), SyncCore: S }); await C.open(); return C; };
const cut = db => { db.closed = true; if (db.onclose) db.onclose({ target: db }); };      /* what Chrome does */
const tried = p => p.then(() => "", e => e.message);
{
  const C = await fresh(), nb = await C.createNotebook("Optics"), n = (await C.notesIn(nb.id))[0], me = C.deviceId();
  await C.saveNote(n.id, { html: "<p>before</p>" });
  const old = await C.open(); cut(old);
  let e = await tried(C.saveNote(n.id, { html: "<p>before and after</p>" })); eq("a save after the connection was cut goes through", !e, e);
  const r = await C.getNote(n.id).catch(() => null); eq("and the words are there", r && r.html === "<p>before and after</p>", r && r.html);
  eq("it is still the same device", C.deviceId() === me);
  const now = await C.open().catch(() => null); eq("the storage was opened anew", now && now !== old && !now.closed);
  if (old.onclose) old.onclose({ target: old });
  eq("a late word from the old connection does not disturb the new one", (await C.open()) === now);
  cut(await C.open()); e = await tried(C.createNote(nb.id, "S1P2")); eq("the same a second time", !e, e);
}
/* the two small storages beside it: the pieces of a running recording, and the daily copy on the device */
for (const [what, name, start, use] of [["the pieces of a recording", "recStore", "  var recStore = {", s => s.tx(["parts"], "readwrite", t => t.objectStore("parts").put({ sid: "a", seq: Math.random() }))],
                                        ["the copy on the device", "safe", "  var safe = {", s => s.set("a", 1)]]) {
  const a = html.indexOf(start), box = new Function("indexedDB", html.slice(a, html.indexOf("\n  };", a) + 5) + "\n  return " + name + ";")(new FakeIDB());
  await use(box); cut(await box.open());
  const e = await tried(use(box)); eq(what + ": written also after the connection was cut", !e, e);
}
console.log("\n" + ok + " passed, " + bad + " failed"); process.exitCode = bad ? 1 : 0;
