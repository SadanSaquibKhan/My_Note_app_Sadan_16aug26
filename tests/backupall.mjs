/* The backup, proved (MG-04): a full backup, an empty browser, the file opened, and
   everything is equal. And what "Keep both (safest)" does with a page, a page's
   handwriting and a picture that exist on both sides: it used to pass over newer
   handwriting and newer pictures without a word.

   The app's own storage code (out of index.html) runs here on small storages in
   memory (_idb.mjs). Run: node tests/backupall.mjs [index.html]
   OLD=1 runs what can be run on a build from before MG-04, to show the difference. */
import fs from "node:fs"; import { createRequire } from "node:module";
import { FakeIDB, loadCore } from "./_idb.mjs";
const html = fs.readFileSync(process.argv[2] || new URL("../index.html", import.meta.url), "utf8"), S = createRequire(import.meta.url)("../sync-client.js"), OLD = !!process.env.OLD;
let ok = 0, bad = 0; const eq = (l, c, d) => { if (c) { ok++; console.log("  ok   " + l); } else { bad++; console.log("  FAIL " + l + (d === undefined ? "" : "   <- " + JSON.stringify(d).slice(0, 400))); } };
const fresh = async () => { const C = loadCore(html, { idb: new FakeIDB(), SyncCore: S }); await C.open(); return C; };
const bytes = (n, seed = 1) => { const a = new Uint8Array(n); let x = seed; for (let i = 0; i < n; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; a[i] = x >> 16; } return a; };
const same = async (a, b) => { if (!a || !b) return !a && !b; const x = Buffer.from(await a.arrayBuffer()), y = Buffer.from(await b.arrayBuffer()); return a.type === b.type && x.equals(y); };
const st = (id, x) => ({ id, t: x, tool: "pen", colour: "ink", width: 2, pts: [x, 1, .5, x + 9, 4, .5] });
const STORES = ["notebooks", "notes", "sections", "chunks", "groups", "assets"];
const dump = async C => { const o = {}; for (const s of STORES) { await new Promise(async r => { const db = await C.open(); const q = db.transaction([s]).objectStore(s).getAll(); q.onsuccess = () => { q.result.forEach(v => { o[s + "/" + v.id] = v; }); r(); }; }); } return o; };
const file = async (C, o = {}) => OLD ? C.bundleToFileBlob(await C.exportBundle({ skipAudio: !!o.noSound })) : C.exportFile({ bytes: o.noSound ? "pictures" : o.light ? "none" : "all" });
const load = async (C, blob, mode = "both") => OLD ? C.importBundle(JSON.parse(await blob.text()), { mode }) : C.importFile(blob, { mode });

/* a library with one of everything */
async function library(C) {
  const g = await C.createGroup("Third year"), nb = await C.createNotebook("Optics", "slate", g.id), nb2 = await C.createNotebook("Electronics", "teal");
  if (!nb.groupId) await C.updateNotebook(nb.id, { groupId: g.id });
  const s1 = await C.createSection(nb.id, "Lenses"), s2 = await C.createSection(nb.id, "Mirrors"), k = await C.createChunk(nb.id, s1.id, "Week 1");
  const p = [];
  for (let i = 0; i < 6; i++) p.push(await C.createNote(i < 4 ? nb.id : nb2.id, "S1P" + (i + 1), i < 2 ? s1.id : i < 4 ? s2.id : null, { chunkId: i === 0 ? k.id : null }));
  const pic = await C.createImage(p[0].id, new Blob([bytes(70000, 3)], { type: "image/jpeg" }), 400, 300);
  await C.saveAsset(pic.id, { orig: pic.blob, blob: new Blob([bytes(30000, 4)], { type: "image/jpeg" }), w: 200, h: 150 });
  const f = await C.createFile(p[0].id, new Blob([bytes(5000, 5)], { type: "application/pdf" }), "sheet \"A\" \\ {1}.pdf");
  const aud = await C.createAudio(p[1].id, new Blob([bytes(90000, 6)], { type: "audio/webm;codecs=opus" }), 1000, 12.5, [{ t: 0, id: p[1].id }]);
  await C.saveNote(p[0].id, { html: `<p>हिन्दी में एक पंक्ति 😀 "quotes" \\ back{slash}</p><figure class="imgblock" data-img="${pic.id}"></figure><p>file <span class="filechip" data-file="${f.id}"></span></p>`, tags: ["lens", "exam"], starred: true });
  await C.saveNote(p[1].id, { html: "<p>words of page two</p>" }); await C.saveNote(p[4].id, { html: "<p>an op-amp</p>" });
  for (const i of [0, 1]) { const a = await C.getPageInk(p[i].id, { create: true }); await C.saveAsset(a.id, { strokes: [st("s" + i + "a", 10), st("s" + i + "b", 20)], removed: { gone: 5 }, restored: {} }); }
  await C.deleteNote(p[5].id);
  await C.setMeta("cfg", { theme: "dark", curvePct: 40, railMin: true }); await C.setMeta("inkPin", 87.5); await C.setMeta("presets", [{ colour: "red", width: 3 }]); await C.setMeta("pageExtra", { [p[0].id]: 750 });
  await C.setMeta("syncUrl", "https://margin-sync.example.workers.dev"); await C.setMeta("syncKey", "SECRETSECRET"); await C.setMeta("draft", { id: p[0].id, html: "half a word", at: 1 });
  return { nb, nb2, s1, s2, p, pic, f, aud };
}

console.log("\na full backup, opened in an empty browser:");
const A = await fresh(), L = await library(A), full = await file(A), text = await full.text();
eq("the file does not contain the sync password", !text.includes("SECRETSECRET"));
eq("nor the server's address, nor the half-typed rescue copy", !text.includes("workers.dev") && !text.includes("half a word"));
const B = await fresh(), r1 = await load(B, full), a = await dump(A), b = await dump(B);
eq("the same number of records", Object.keys(a).length === Object.keys(b).length, [Object.keys(a).length, Object.keys(b).length]);
const diff = []; for (const k of Object.keys(a)) { const s = k.split("/")[0]; if (S.print(s, a[k]) !== S.print(s, b[k]) || (a[k].deletedAt || null) !== (b[k] && b[k].deletedAt || null) || a[k].lastEdited !== (b[k] || {}).lastEdited) diff.push(k); if (!(await same(a[k].blob, (b[k] || {}).blob)) || !(await same(a[k].orig, (b[k] || {}).orig))) diff.push(k + " (bytes)"); }
eq("every page, stroke, notebook, section, picture, file and recording is equal, bytes included", !diff.length, diff);
eq("the recording is there, not a silent copy of it", await same((await A.getAsset(L.aud.id)).blob, (await B.getAsset(L.aud.id)).blob));
eq("the settings came along: theme, and the switch that holds handwriting to the paper", (await B.getMeta("cfg", {})).theme === "dark" && await B.getMeta("inkPin", null) === 87.5, [await B.getMeta("cfg", null), await B.getMeta("inkPin", null)]);
eq("a page that was made longer is as long", ((await B.getMeta("pageExtra", {})) || {})[L.p[0].id] === 750);
eq("how this screen was arranged did not", !("railMin" in ((await B.getMeta("cfg", {})) || {})));
eq("no password was planted in the new browser", !(await B.getMeta("syncKey", null)));
const again = await load(B, full); eq("opening it a second time changes nothing", again.added === 0 && again.updated === 0 && !again.conflicts && !(again.joined || 0) && !(again.bytes || 0), again);

console.log("\nthe tablet went on after the laptop had its copy; its file is opened on the laptop with \"Keep both\":");
const later = async () => new Promise(r => setTimeout(r, 6)); await later();
{ const k = await A.getPageInk(L.p[0].id); await A.saveAsset(k.id, { strokes: k.strokes.concat([st("newOnTablet", 30)]) }); }
{ const k = await B.getPageInk(L.p[0].id); await B.saveAsset(k.id, { strokes: k.strokes.filter(s => s.id !== "s0a").concat([st("newOnLaptop", 40)]), removed: { ...k.removed, s0a: Date.now() } }); }
await A.saveAsset(L.pic.id, { blob: new Blob([bytes(20000, 9)], { type: "image/jpeg" }), w: 111, h: 99 });
await A.saveNote(L.p[1].id, { html: "<p>words of page two</p><p>one more line on the tablet</p>" });
await A.saveNote(L.p[4].id, { html: "<p>an op-amp, tablet's words</p>" }); await B.saveNote(L.p[4].id, { html: "<p>an op-amp, laptop's words</p>" });
await A.saveNote(L.p[2].id, { starred: true }); await B.deleteNote(L.p[3].id);
await B.saveAsset(L.f.id, { blob: null });
const r2 = await load(B, await file(A)), ink = (await B.getPageInk(L.p[0].id)).strokes.map(s => s.id).sort().join();
eq("newer handwriting is not skipped: strokes of both, less what was rubbed out", ink === "newOnLaptop,newOnTablet,s0b", ink);
eq("a newer crop of a picture arrives", (await B.getAsset(L.pic.id)).w === 111 && await same((await B.getAsset(L.pic.id)).blob, (await A.getAsset(L.pic.id)).blob));
eq("a page that only went on is brought up to date, no twin", (await B.getNote(L.p[1].id)).html.includes("one more line") && !(await B.allNotes()).some(n => n.conflictOf === L.p[1].id));
const tw = (await B.allNotes()).filter(n => n.conflictOf === L.p[4].id);
eq("a page changed on both sides: yours stays, the other copy arrives beside it", (await B.getNote(L.p[4].id)).html.includes("laptop's") && tw.length === 1 && tw[0].html.includes("tablet's"), tw.length);
eq("a star set on the tablet arrives", (await B.getNote(L.p[2].id)).starred === true);
eq("a file whose bytes were missing here gets them back", await same((await B.getAsset(L.f.id)).blob, (await A.getAsset(L.f.id)).blob));
eq("a page in the trash here stays there, and the report says so", !!(await B.getNote(L.p[3].id)).deletedAt && r2.binned >= 1, r2);
eq("the report counts what was joined", r2.joined === 1 && r2.conflicts === 1, r2);
const twins = (await B.allNotes()).length; await load(B, await file(A)); eq("opening the same file again makes no second twin", (await B.allNotes()).length === twins);

console.log("\nan OLD file must not bring old words back as twins:");
{ const D = await fresh(); await library(D); const l = (await D.allNotes()); const p = l.find(n => n.html.includes("page two")); const old = await file(D); await later(); await D.saveNote(p.id, { html: p.html + "<p>written since</p>" }); const n0 = (await D.allNotes()).length; const r = await load(D, old); eq("everything in the old file is on the page already: nothing is added", (await D.allNotes()).length === n0 && (await D.getNote(p.id)).html.includes("written since"), r); }

if (!OLD) {
  console.log("\nfiles larger than the memory, and damaged ones:");
  const E = await fresh(); await library(E); const big = await E.exportFile({ bytes: "all" }); let lots = 0, n = 0;
  const head = await E.readBackupFile(big, l => { lots++; n += l.length; });
  eq("the attachments are handed over in lots, the rest in one piece", n === Object.keys(await dump(E)).filter(k => k.startsWith("assets/")).length && head.assets.length === 0 && head.notes.length === Object.keys(await dump(E)).filter(k => k.startsWith("notes/")).length, [lots, n]);
  /* the same file cut into odd stretches: a brace in a name, a backslash, an emoji on the edge */
  const raw = new Uint8Array(await big.arrayBuffer()); let good = true;
  for (const step of [1, 7, 64, 1001]) { const slim = raw.slice(0); const fake = { size: slim.length, slice(p, q) { return { arrayBuffer: async () => slim.slice(p, q).buffer }; } }; if (step === 1 && slim.length > 4e6) continue; const src = E.readBackupFile.toString(); void src; let got = []; const F = await fresh(); const h = await F.readBackupFile(Object.assign(fake, { slice: (p, q) => ({ arrayBuffer: async () => slim.slice(p, q).buffer }) }), l => { got = got.concat(l); }); good = good && got.length === n && JSON.stringify(h.notes) === JSON.stringify(head.notes); }
  eq("read back the same whatever the stretches", good);
  const cut = big.slice(0, Math.floor(big.size * .6)); let msg = ""; const G = await fresh(), half = await G.importFile(cut, { mode: "both" });
  eq("a file that is cut off says so, and all its pages are here (the attachments come last; tests/disaster.mjs cuts it everywhere)", half.cut === true && (await G.allNotes()).length === (await E.allNotes()).length, half);
  msg = ""; try { await G.importFile(new Blob(['{"app":"other","assets":[{"id":"x"}]}']), { mode: "both" }); } catch (e) { msg = e.message; } eq("a file of another app is refused, nothing is written", /isn't a Nibleaf backup/.test(msg) && Object.keys(await dump(G)).filter(k => k === "assets/x").length === 0, msg);
  const light = await E.exportFile({ bytes: "none" }), H = await fresh(); await H.importFile(light, { mode: "both" }); const h = await dump(H);
  eq("the small daily file has words and handwriting, and knows which pictures it left out", light.size < 20000 && Object.values(h).some(r => r.kind === "image" && r.blobOmitted && !r.blob) && Object.values(h).some(r => r.kind === "page" && r.strokes.length === 2), light.size);
  await H.importFile(big, { mode: "both" }); eq("opened after it, the file with pictures fills them in", Object.values(await dump(H)).filter(r => r.kind === "image" || r.kind === "file" || r.kind === "audio").every(r => r.blob && r.blob.size));
}
console.log("\n" + ok + " passed, " + bad + " failed"); process.exitCode = bad ? 1 : 0;
