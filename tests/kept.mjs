/* The pages kept in hand for the lists (31 Dec 2026, a very large library).

   Opening a page used to read every page of the library out of storage five times, and all handwriting and pictures once
   more after every word that was saved. Now the pages are read once and the list is kept up by whatever writes. Such a list
   is only worth something if it is NEVER different from storage. So: two windows of the app on one storage do things at
   random, and after every step both lists, the marks (handwriting, attachment) and the recordings are compared with what
   storage says when it is read from the beginning.
   Run: node tests/kept.mjs [index.html]      SEEDS=40 STEPS=60 for more */
import fs from "node:fs"; import { createRequire } from "node:module"; import { FakeIDB, loadCore } from "./_idb.mjs";
const html = fs.readFileSync(process.argv[2] || new URL("../index.html", import.meta.url), "utf8"), S = createRequire(import.meta.url)("../sync-client.js");
let ok = 0, bad = 0; const eq = (l, c, d) => { if (c) { ok++; console.log("  ok   " + l); } else { bad++; console.log("  FAIL " + l + (d === undefined ? "" : "   <- " + JSON.stringify(d).slice(0, 500))); } };
/* what one window says, the others hear a moment later, never itself */
const wire = () => { const all = []; return class { constructor(){ all.push(this); } postMessage(d){ const c = structuredClone(d); for (const o of all) if (o !== this) queueMicrotask(() => o.onmessage && o.onmessage({ data: c })); } }; };
const rnd = seed => { let x = seed * 2654435761 >>> 0 || 1; return n => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x % n; }; };
const raw = (C, s) => C.open().then(db => new Promise(r => { const q = db.transaction([s]).objectStore(s).getAll(); q.onsuccess = () => r(q.result); }));
const str = l => l.map(x => JSON.stringify(x, Object.keys(x).sort())).sort().join("\n"), tick = () => new Promise(r => setTimeout(r, 0));
const st = (id, x) => ({ id, t: x, tool: "pen", colour: "ink", width: 2, pts: [x, 1, .5, x + 9, 4, .5] });

async function agree(C, where) {
  const notes = await raw(C, "notes"), seen = await C.lookNotes();
  if (str(notes) !== str(seen)) { const a = new Map(seen.map(n => [n.id, JSON.stringify(n)])); return where + ": another list of pages: " + notes.filter(n => a.get(n.id) !== JSON.stringify(n)).map(n => n.id + " " + n.title + (n.deletedAt ? " (deleted)" : "")).slice(0, 3) + " / " + seen.filter(n => !notes.some(x => x.id === n.id)).map(n => n.id).slice(0, 3); }
  const assets = await raw(C, "assets"), marks = await C.pageMarks(notes.map(n => n.id));
  for (const n of notes) { const own = assets.filter(a => a.noteId === n.id && !a.deletedAt), ink = own.some(a => a.kind === "ink" || (a.kind === "page" && a.strokes.length)), att = own.some(a => a.kind === "image" || a.kind === "file"), m = marks[n.id];
    if (!m || !!m.ink !== ink || !!m.att !== att) return where + ": other marks on " + n.id + " " + JSON.stringify([m, ink, att]); }
  const snd = (await C.audioIndex()).map(a => a.id + a.noteId).sort().join(), own = assets.filter(a => a.kind === "audio" && !a.deletedAt).map(a => a.id + a.noteId).sort().join();
  return snd === own ? "" : where + ": other recordings";
}

console.log("\ntwo windows at random, their lists against storage after every step:");
const seeds = +(process.env.SEEDS || 12), steps = +(process.env.STEPS || 40); let first = "", done = 0; const used = {};
for (let seed = 1; seed <= seeds && !first; seed++) {
  const idb = new FakeIDB(), Channel = wire(), W = [loadCore(html, { idb, SyncCore: S, Channel }), loadCore(html, { idb, SyncCore: S, Channel })], r = rnd(seed); for (const C of W) await C.open();
  const nb = await W[0].createNotebook("One", "slate"), nb2 = await W[0].createNotebook("Two", "teal");
  for (const C of W) await C.lookNotes();
  for (let i = 0; i < steps && !first; i++) {
    const C = W[r(2)], all = await raw(C, "notes"), live = all.filter(n => !n.deletedAt), n = live[r(live.length || 1)] || (await C.createNote(nb.id, "again")), other = live[r(live.length || 1)] || n;
    const acts = {
      write: () => C.saveNote(n.id, { html: "<p>word " + r(999) + "</p>" }), rename: () => C.saveNote(n.id, { title: "T" + r(99) }), star: () => C.saveNote(n.id, { starred: !n.starred }),
      page: () => C.createNote([nb, nb2][r(2)].id, "S1P" + r(50)), copy: () => C.duplicateNote(n.id), sheet: () => C.addPracticePage(n.id), short: () => C.createSummaryFor(n.id, null),
      ink: () => C.saveInk(n.id, { strokes: [st("s" + i, i)], removed: {}, restored: {} }, {}), rub: async () => { const a = await C.getPageInk(n.id, { create: true }); const gone = {}; a.strokes.forEach(s => gone[s.id] = Date.now()); return C.saveAsset(a.id, { strokes: [], removed: gone }); },
      picture: () => C.createImage(n.id, new Blob(["x"], { type: "image/jpeg" }), 4, 3), sound: () => C.createAudio(n.id, new Blob(["y"], { type: "audio/webm" }), 1, 2, [{ t: 0, id: n.id }]),
      unpicture: async () => { const a = (await raw(C, "assets")).filter(a => a.noteId === n.id && !a.deletedAt && a.kind !== "page"); if (a.length) return C.tombstoneAssets([a[0].id]); },
      hand: async () => { const a = (await raw(C, "assets")).filter(a => a.noteId === n.id && a.kind === "image" && !a.deletedAt)[0]; if (a) return C.saveAsset(a.id, { noteId: other.id }); },
      bin: () => C.deleteNote(n.id), back: async () => { const b = all.filter(x => x.deletedAt)[0]; if (b) return C.restoreNote(b.id); }, erase: async () => { const b = all.filter(x => x.deletedAt)[0]; if (b) return C.purgeItem("note", b.id); },
      book: () => C.deleteNotebook(nb2.id), books: () => C.restoreNotebook(nb2.id), empty: () => C.emptyTrash(), late: () => C.purgeExpired(Date.now() + 90 * 864e5),
      sync: () => C.modify("notes", n.id, x => x && Object.assign(x, { html: "<p>from the other device " + i + "</p>", lastEdited: Date.now() + 5 }), true), again: () => C.createNotebook("Three " + i, "blue"),
      /* asked for in the same breath as the save, before it is done */
      race: async () => { const p = C.saveNote(n.id, { html: "<p>race " + i + "</p>" }), l = await C.lookNotes(); await p; if (!l.some(x => x.id === n.id && x.html.includes("race " + i))) throw new Error("the list was older than the save before it"); } };
    const names = Object.keys(acts), k = names[(["empty", "book", "late"].includes(names[r(names.length)]) && r(3)) ? r(6) : r(names.length)]; used[k] = (used[k] || 0) + 1;
    try { await acts[k](); } catch (e) { if (/older than/.test(e.message)) first = "seed " + seed + " step " + i + ": " + e.message; }
    await tick(); done++;
    if (!first) { const w = r(2); for (const j of [w, 1 - w]) { const f = await agree(W[j], j ? "the second window" : "the first window"); if (f && !first) first = "seed " + seed + " step " + i + " after " + k + " in the " + (C === W[0] ? "first" : "second") + ": " + f; } }
  }
}
eq(done + " steps, " + Object.keys(used).length + " kinds of them: never another answer than storage gives", !first, first);
eq("(setup) every kind of step came up", Object.keys(used).length >= 22 || seeds < 8, used);

console.log("\na large library is not read again and again:");
{ const idb = new FakeIDB(), C = loadCore(html, { idb, SyncCore: S }); await C.open(); const nb = await C.createNotebook("Big", "slate"); let p; for (let i = 0; i < 60; i++) p = await C.createNote(nb.id, "S1P" + (i + 2)); await C.saveInk(p.id, { strokes: [st("a", 1)], removed: {}, restored: {} }, {});
  const db = await C.open(), proto = Object.getPrototypeOf(db.transaction(["notes"]).objectStore("notes")); let n = 0, k = 0; const ga = proto.getAll; proto.getAll = function(q){ if (q === undefined) { if (this.name === "notes") n++; if (this.name === "assets") k++; } return ga.apply(this, arguments); };
  const look = () => Promise.all([C.notesSnapshot(), C.trash(), C.practicesGrouped(), C.summariesFor(p.id), C.search("word", {}), C.audioIndex(), C.pageMarks([p.id])]);
  await C.purgeExpired(); await C.migrateWorkingToNotes(); await look(); eq("from the start to the first page: all pages once, all handwriting never", n === 1 && k === 0, { n, k });
  for (let i = 0; i < 5; i++) { await C.saveNote(p.id, { html: "<p>word " + i + "</p>" }); await look(); } eq("five words later: not once more", n === 1 && k === 0, { n, k });
  const h = await C.search("word 4", {}); eq("and the last word is found", h.length === 1 && h[0].note.id === p.id, h.length);
  const l = await C.lookNotes(); l[0].title = "scribbled over"; eq("whoever scribbles over the list he was given changes nothing for the next one", !(await C.lookNotes()).some(x => x.title === "scribbled over"));
  await C.deleteNote(p.id); eq("the trash has it at once", (await C.trash()).some(x => x.id === p.id)); n = 0; await C.purgeExpired(Date.now() + 864e5); eq("nothing due: storage is not asked", n === 0, n);
  await C.purgeExpired(Date.now() + 90 * 864e5); eq("something due: storage itself is asked before it is erased", n >= 1 && !(await C.lookNotes()).some(x => x.id === p.id), n);
  proto.getAll = ga; }
console.log("\n" + ok + " passed, " + bad + " failed"); process.exitCode = bad ? 1 : 0;
