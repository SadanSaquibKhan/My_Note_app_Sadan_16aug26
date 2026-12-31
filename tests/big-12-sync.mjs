/* Faults on the way between two devices that the big reading found (helpers 12 and 15, night of 30 Dec 2026), each as a scene of its own.
   All of them failed on b246. Run: node tests/big-12-sync.mjs [12-6 ... 12-10, 15-1, 15-3] */
import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { makeDevice } from "./syncsim.mjs"; import { startSyncServer } from "./_syncserver.mjs";
const here = path.dirname(fileURLToPath(import.meta.url)), S = createRequire(import.meta.url)("../sync-client.js");
let bad = 0; const eq = (l, c, d) => { if (!c) bad++; console.log((c ? "  ok   " : "  FAIL ") + l + (c || d === undefined ? "" : "   <- " + JSON.stringify(d).slice(0, 300))); };
const server = o => startSyncServer({ workerPath: path.join(here, "../sync-server/worker.js"), schemaPath: path.join(here, "../sync-server/schema.sql"), ...o });
const only = /^1[25]-/.test(process.argv[2] || "") ? process.argv[2] : "", part = async (n, f) => { if (only && only !== n) return; console.log("\n" + n); try { await f(); } catch (e) { eq("it ran to its end", false, String(e && e.stack || e)); } };

await part("12-6", async () => {
  /* one device makes a long page bold, the other changes one word in it */
  const lines = n => Array.from({ length: n }, (_, i) => `<p>line number ${i} says something</p>`);
  for (const n of [199, 201]) {
    const base = lines(n).join(""), bold = lines(n).map(l => l.replace("<p>", "<p><b>").replace("</p>", "</b></p>")).join(""), word = base.replace("number 100 says", "number 100 loudly says");
    const got = S.splitBlocks(S.mergeHtml(base, bold, word, "b").html).length;
    eq(`a page of ${n} lines, changed on both sides, still has ${n} lines`, got === n, got);
  }
});
await part("12-7", async () => {
  /* a program: he indents a line on the tablet, and writes a sentence below it on the laptop */
  const base = "<pre>if x:\nprint(1)</pre><p>two</p>", indented = "<pre>if x:\n    print(1)</pre><p>two</p>", below = "<pre>if x:\nprint(1)</pre><p>two more</p>";
  const m = S.mergeHtml(base, indented, below, "b");
  eq("the spaces at the beginning of a line of code are kept", m.html.includes("\n    print(1)") || m.clash, m);
});
await part("12-8", async () => {
  /* one picture whose bytes the browser cannot read any more */
  const srv = await server({ r2: false }), a = await makeDevice("a", srv), b = await makeDevice("b", srv);
  const nb = await a.C.createNotebook("Physics", "slate"), p = await a.C.createNote(nb.id, "S1P1", null); await a.C.saveNote(p.id, { html: "<p>before</p>" });
  await a.sync(); await b.sync(); await a.sync();
  const pic = await a.C.createImage(p.id, new Blob([new Uint8Array(5000)], { type: "image/jpeg" }), 10, 10);
  const real = a.C.getAsset; a.C.getAsset = id => real(id).then(r => r); const sync0 = a.C.getSynced;
  const broken = r => { if (r && r.id === pic.id && r.blob) { const f = r.blob; r = { ...r, blob: { size: f.size, type: f.type, slice: () => ({ arrayBuffer: () => Promise.reject(new Error("NotReadableError: the file could not be read")) }) } }; } return r; };
  a.C.getSynced = (s, id) => sync0(s, id).then(broken); a.C.getAsset = id => real(id).then(broken);
  await a.C.saveNote(p.id, { html: "<p>before</p><p>written after the picture</p>" });
  for (let i = 0; i < 4; i++) await a.sync({ hand: 1 }).catch(() => {});
  await b.sync();
  eq("the words he writes still reach the other device", String((await b.C.getNote(p.id)).html).includes("written after the picture"), { err: a.E.state.err, waiting: a.E.state.waiting });
  a.E.close(); b.E.close(); a.C.close(); b.C.close(); await srv.close();
});
await part("12-9", async () => {
  /* recordings nobody has any more (a backup without sound was brought back), and an older one that the tablet has */
  for (const n of [2, 3]) {
    const srv = await server({ r2: false }), a = await makeDevice("a", srv), b = await makeDevice("b", srv);
    const nb = await a.C.createNotebook("Physics", "slate"), p = await a.C.createNote(nb.id, "S1P1", null), day = 86400000;
    const rec = async (name, age) => { const x = await a.C.createAudio(p.id, new Blob([new TextEncoder().encode(name.repeat(300))], { type: "audio/webm" }), Date.now(), 5); await a.C.saveAsset(x.id, { name, createdAt: Date.now() - age * day }); return x.id; };
    const old = await rec("old", 20), dead = []; for (let i = 0; i < n; i++) dead.push(await rec("dead" + i, 10));
    await a.E.sync();                                                        /* the records are on the server, with the names of their sound */
    for (const id of dead) await a.C.modify("assets", id, r => { r.blob = null; return r; }, true);
    let there = false; const t0 = Date.now();
    while (!there && Date.now() - t0 < 25000) { for (const d of [b, a]) { d.E.resend(); await d.E.sync(); } await new Promise(r => setTimeout(r, 300)); const x = await b.C.getAsset(old); there = !!(x && x.blob && x.blob.size); }
    eq(`the older recording comes, though ${n} newer ones are nowhere`, there, { asked: srv.db.prepare("SELECT device,substr(h,1,6) AS h,need FROM asks").all() });
    a.E.stop(); b.E.stop(); await new Promise(r => setTimeout(r, 2700)); a.E.close(); b.E.close(); a.C.close(); b.C.close(); await srv.close();
  }
});
await part("12-10", async () => {
  /* the server's table was set back to how it was yesterday (Cloudflare can do that) */
  const srv = await server({ r2: false }), a = await makeDevice("a", srv), b = await makeDevice("b", srv);
  const nb = await a.C.createNotebook("Physics", "slate"), p = await a.C.createNote(nb.id, "S1P1", null); await a.C.saveNote(p.id, { html: "<p>first</p>" });
  await a.sync(); await b.sync();
  const then = srv.db.prepare("SELECT * FROM records").all();
  for (let i = 0; i < 9; i++) { await a.C.saveNote(p.id, { html: `<p>first</p><p>today ${i}</p>` }); await a.sync(); } await b.sync(); await a.sync();
  srv.db.exec("DELETE FROM records"); for (const r of then) { const k = Object.keys(r); srv.db.prepare(`INSERT INTO records (${k.join()}) VALUES (${k.map(() => "?").join()})`).run(...Object.values(r)); }
  const q = await a.C.createNote(nb.id, "S1P2", null); await a.C.saveNote(q.id, { html: "<p>a new page</p>" });
  for (let i = 0; i < 4; i++) { await a.sync({ hand: 1 }); await b.sync({ hand: 1 }); }
  eq("a page written afterwards reaches the other device", !!(await b.C.getNote(q.id)), { says: a.E.state.err || "no error", waiting: a.E.state.waiting });
  a.E.close(); b.E.close(); a.C.close(); b.C.close(); await srv.close();
});
await part("15-1", async () => {
  /* a picture put on a page while the other device was shut for more than a day: its bytes have numbers below the record that is read in the daily comparison */
  const srv = await server({ r2: false }), a = await makeDevice("a", srv), b = await makeDevice("b", srv), nb = await a.C.createNotebook("Physics", "slate"), p = await a.C.createNote(nb.id, "S1P1", null); for (let i = 0; i < 3; i++) for (const d of [a, b]) await d.sync();
  const im = await a.C.createImage(p.id, new Blob([Uint8Array.from({ length: 90000 }, (_, i) => (i * 7) % 251)], { type: "image/jpeg" }), 400, 300); await a.sync(); a.skew = b.skew = 192 * 3600e3; for (let i = 0; i < 3; i++) for (const d of [b, a]) await d.sync();
  const got = await b.C.getAsset(im.id); eq("a picture arrives with its bytes, also when the other device was shut for days", !!got && !!got.blob && got.blob.size === 90000, got && got.blob && got.blob.size); a.E.close(); b.E.close(); a.C.close(); b.C.close(); await srv.close();
});
await part("15-3", async () => {
  const srv = await server({ r2: false }), a = await makeDevice("a", srv), b = await makeDevice("b", srv), old = await a.C.createNotebook("Physics", "slate"), nw = await a.C.createNotebook("Maths", "slate"), p = await a.C.createNote(old.id, "S1P1", null), q = await a.C.createNote(old.id, "S1P2", null); for (let i = 0; i < 3; i++) for (const d of [a, b]) await d.sync();
  await a.C.saveNote(p.id, { notebookId: nw.id, sectionId: null }); await b.C.deleteNotebook(old.id); for (let i = 0; i < 4; i++) for (const d of (i ? [a, b] : [b, a])) await d.sync();
  const x = await a.C.getNote(p.id), y = await b.C.getNote(p.id), z = await a.C.getNote(q.id); eq("a page put into another notebook does not go into the trash with the old one", !x.deletedAt && !y.deletedAt && x.notebookId === nw.id && y.notebookId === nw.id, [x.deletedAt, y.deletedAt, y.notebookId === nw.id]); eq("what was still in the old one goes with it", !!z.deletedAt);
  a.E.close(); b.E.close(); a.C.close(); b.C.close(); await srv.close();
});
console.log(bad ? "\n" + bad + " failed" : "\nall ok"); process.exit(bad ? 1 : 0);
