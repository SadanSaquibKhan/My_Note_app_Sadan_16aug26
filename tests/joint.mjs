/* Where the work of the four builders of the night to 31 Dec 2026 meets: storage, a backup file, the trash and the copying between two devices, each as a scene
   of its own. Every one of them lost something before. Run: node tests/joint.mjs [index.html] */
import path from "node:path"; import { fileURLToPath } from "node:url";
import { makeDevice } from "./syncsim.mjs"; import { startSyncServer } from "./_syncserver.mjs";
const here = path.dirname(fileURLToPath(import.meta.url));
let bad = 0; const eq = (l, c, d) => { if (!c) bad++; console.log((c ? "  ok   " : "  FAIL ") + l + (c || d === undefined ? "" : "   <- " + JSON.stringify(d).slice(0, 300))); };
const two = async () => { const srv = await startSyncServer({ workerPath: path.join(here, "../sync-server/worker.js"), schemaPath: path.join(here, "../sync-server/schema.sql"), r2: false }), a = await makeDevice("a", srv), b = await makeDevice("b", srv);
  return { a, b, both: async (n = 4) => { for (let i = 0; i < n; i++) for (const d of [a, b]) await d.sync(); }, end: async () => { for (const d of [a, b]) { d.E.close(); d.C.close(); } await srv.close(); } }; };
const drawn = async (d, id) => ((await d.C.getPageInk(id)) || { strokes: [] }).strokes.length, words = async (d, id) => ((await d.C.getNote(id)) || {}).html;
const line = (C, x) => { const s = C.newStroke("pen", "ink", 2); s.pts = [x, 2, .5, 30, 40, .5]; return s; };

console.log("a backup file is opened while the copying brings newer pages:");
for (const mode of ["both", "newest", "theirs"]) {
  const { a, b, both, end } = await two(), nb = await b.C.createNotebook("Physics", "slate"), p = await b.C.createNote(nb.id, "S1P1", null);
  await b.C.saveNote(p.id, { html: "<p>old</p>" }); await b.C.saveInk(p.id, { strokes: [line(b.C, 1)] }, {});
  const file = await b.C.exportFile({ bytes: "all" });
  await b.C.saveNote(p.id, { html: "<p>old</p><p>newer words</p>" }); { const k = await b.C.getPageInk(p.id); await b.C.saveInk(p.id, { strokes: k.strokes.concat(line(b.C, 9)) }, b.C.inkSigs(k.strokes)); } await b.sync();
  /* the file has been compared with what is here, and just before it is written the round brings the page in */
  const db = await a.C.open(), real = db.transaction; let once = true, n = 0;
  db.transaction = function (names, m) { const t = real.call(db, names, m); if (once && m === "readonly" && String(names) === "chunks") { once = false; const os = t.objectStore.bind(t); t.objectStore = x => { const s = os(x), all = s.getAll.bind(s); s.getAll = q => { const r = all(q), w = { get result() { return r.result; } }; r.onsuccess = () => { n++; a.sync().then(() => w.onsuccess({ target: w })); }; return w; }; return s; }; } return t; };
  await a.C.importFile(file, { mode }); await both();
  const got = [await words(a, p.id), await words(b, p.id), await drawn(a, p.id), await drawn(b, p.id)];
  if (mode === "theirs") { const kept = (await b.C.allVersions()).concat(await a.C.allVersions()); eq("\u201ctheirs\u201d: the file's page is taken as asked, and the newer words are kept beside it", n === 1 && /old/.test(got[0]) && (/newer/.test(got[0]) || kept.some(v => /newer words/.test(v.html))), [got, kept.length]); }
  else eq(`\u201c${mode}\u201d: the newer words and strokes stay, on both devices`, n === 1 && /newer words/.test(got[0]) && /newer words/.test(got[1]) && got[2] === 2 && got[3] === 2, [n, got]);
  eq("and no page is there twice", (await a.C.allNotes()).length === (await b.C.allNotes()).length && (await a.C.allNotes()).filter(x => x.html).length === 1, (await a.C.allNotes()).map(x => x.title));
  await end();
}

console.log("the browser empties the storage while the app is open and copies:");
for (const what of [["margin", "margin-sync"], ["margin"]]) {
  const { a, b, both, end } = await two(), open = a.idb.open.bind(a.idb), conns = [];
  a.idb.open = (n, v) => { const r = open(n, v), t = setInterval(() => { if (!r.result) return; clearInterval(t); conns.push([n, r.result]); }, 0); return r; };
  a.E.close(); a.C.close(); await a.start();
  const nb = await a.C.createNotebook("Physics", "slate"), p = await a.C.createNote(nb.id, "S1P1", null); await a.C.saveNote(p.id, { html: "<p>one</p>" }); await a.C.saveInk(p.id, { strokes: [line(a.C, 1)] }, {}); await both(3);
  await a.C.saveNote(p.id, { html: "<p>one</p><p>not sent yet</p>" }); const q = await a.C.createNote(nb.id, "S1P2", null); await a.C.saveNote(q.id, { html: "<p>new here</p>" });
  const back = { notebooks: await a.C.allNotebooks(), notes: await a.C.allNotes(), sections: await a.C.sectionsIn(nb.id) }; a.C.onEmptied(() => { if (a.E.emptied) a.E.emptied(); return back; });
  await new Promise(r => setTimeout(r, 30)); for (const n of what) delete a.idb.dbs[n]; for (const c of conns) if (what.includes(c[0]) && c[1].onclose) c[1].onclose();
  await a.C.getNote(p.id); await both();
  eq(`(${what.join(" and ")}) the words are put back and reach the other device, new pages too`, /not sent yet/.test(await words(a, p.id)) && /not sent yet/.test(await words(b, p.id)) && /new here/.test(await words(b, q.id)), [await words(b, p.id), await words(b, q.id)]);
  eq("the handwriting comes back from the server", await drawn(a, p.id) === 1 && await drawn(b, p.id) === 1, [await drawn(a, p.id), await drawn(b, p.id)]);
  await end();
}

console.log("a page is put into another notebook here, while a working sheet and a short note are begun for it on the other device:");
{ const { a, b, both, end } = await two(), old = await a.C.createNotebook("Old", "slate"), nw = await a.C.createNotebook("New", "slate"), p = await a.C.createNote(old.id, "S1P1", null), q = await a.C.createNote(old.id, "S1P2", null); await both(3);
  await a.C.moveToNotebook([p.id], nw.id); const w = await b.C.addPracticePage(p.id), s = await b.C.createSummaryFor(p.id), o = await b.C.addPracticePage(q.id), t = await b.C.createSummaryFor(p.id); await b.C.addCover(t.id, q.id); await b.C.saveNote(w.id, { html: "<p>working</p>" }); await both(3);
  await a.C.sendHome(old.id); await a.C.deleteNotebook(old.id); await both();
  for (const d of [a, b]) { const g = id => d.C.getNote(id), x = await g(w.id), y = await g(s.id);
    eq(`(${d.name}) the old notebook thrown away: the sheet and the short note are with their page`, !x.deletedAt && x.notebookId === nw.id && x.html === "<p>working</p>" && !y.deletedAt && y.notebookId === nw.id, [x.deletedAt, x.notebookId === nw.id, y.deletedAt, y.notebookId === nw.id]);
    eq("what belongs to a page that was still in it goes with it", !!(await g(q.id)).deletedAt && !!(await g(o.id)).deletedAt && !!(await g(t.id)).deletedAt); }
  await end(); }
console.log(bad ? "\n" + bad + " failed" : "\nall ok"); process.exit(bad ? 1 : 0);
