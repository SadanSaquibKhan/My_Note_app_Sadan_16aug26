/* Pages moved by hand: the reckoning (31 Dec 2026, B4 in NEXT.md). The order of the pages is made by the numbers in their names, so moving
   one renames others. Here at random: many kinds of names, one page or several, inside a section and to another one, with gaps, chunks, rough
   working and short notes. After every move the list, read by the app's own rule, has to stand exactly as asked; nothing else may
   have changed; and Undo brings back every single name. Run: node tests/movepages.mjs [index.html]   SEEDS=400 for more */
import fs from "node:fs"; import { createRequire } from "node:module"; import { FakeIDB, loadCore } from "./_idb.mjs";
const html = fs.readFileSync(process.argv[2] || new URL("../index.html", import.meta.url), "utf8"), S = createRequire(import.meta.url)("../sync-client.js");
let ok = 0, bad = 0; const eq = (l, c, d) => { if (c) { ok++; console.log("  ok   " + l); } else { bad++; console.log("  FAIL " + l + (d === undefined ? "" : "   <- " + JSON.stringify(d).slice(0, 700))); } };
const rnd = seed => { let x = seed * 2654435761 >>> 0 || 1; return n => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x % n; }; };
const book = async (titles, more = []) => { const C = loadCore(html, { idb: new FakeIDB(), SyncCore: S }); await C.open(); const nb = await C.createNotebook("B", "slate"), s1 = (await C.sectionsIn(nb.id))[0], first = (await C.notesIn(nb.id))[0], ids = [];
  for (let i = 0; i < titles.length; i++) { if (!i) await C.saveNote(first.id, { title: titles[0] }); ids.push(i ? (await C.createNote(nb.id, titles[i], s1.id)).id : first.id); }
  let s2 = null; const ids2 = []; if (more.length) { s2 = await C.createSection(nb.id, "Two"); for (const t of more) ids2.push((await C.createNote(nb.id, t, s2.id)).id); } return { C, nb, s1, s2, ids, ids2 }; };
const names = async (B, sec) => { const l = (await B.C.notesIn(B.nb.id)).filter(n => n.sectionId === (sec || B.s1).id); return B.C.sortPages(B.C.ordinaryPages(l, await B.C.sectionsIn(B.nb.id))).map(n => n.title); };
const dump = async C => { const db = await C.open(); return new Promise(r => { const q = db.transaction(["notes"]).objectStore("notes").getAll(); q.onsuccess = () => r(new Map(q.result.map(n => [n.id, n]))); }); };

console.log("\nas he would do it:");
{ const B = await book(["S1P1", "S1P2", "S1P3 Loop", "S1P4"]); await B.C.movePages(B.nb.id, [B.ids[2]], B.ids[0], false); eq("page 3 behind page 1: it is page 2 with its name, the rest makes room", (await names(B)).join() === "S1P1,S1P2 Loop,S1P3,S1P4", await names(B)); eq("(it is the same page)", (await B.C.getNote(B.ids[2])).title === "S1P2 Loop"); }
{ const B = await book(["S1P1", "S1P2", "S1P3", "S1P4"]); await B.C.movePages(B.nb.id, [B.ids[0]], B.ids[3], false); eq("the first one to the end: the numbers begin with 1 all the same", (await names(B)).join() === "S1P1,S1P2,S1P3,S1P4" && (await B.C.getNote(B.ids[0])).title === "S1P4", await names(B)); }
{ const B = await book(["S1P1", "S1P2", "S1P3", "S1P4", "S1P5"]); await B.C.movePages(B.nb.id, [B.ids[4], B.ids[3]], B.ids[0], true); const t = []; for (const i of B.ids) t.push((await B.C.getNote(i)).title); eq("two at once to the front, in the order they had", t.join() === "S1P3,S1P4,S1P5,S1P1,S1P2", t); }
{ const B = await book(["p1", "p2", "p3"]); await B.C.movePages(B.nb.id, [B.ids[2]], B.ids[0], true); eq("numbers of his own kind stay of that kind", (await names(B)).join() === "p1,p2,p3" && (await B.C.getNote(B.ids[2])).title === "p1", await names(B)); }
{ const B = await book(["S1P1", "S1P2", "Loose thoughts"]); await B.C.movePages(B.nb.id, [B.ids[2]], B.ids[1], true); eq("a page with a name only gets a number before it", (await names(B)).join() === "S1P1,S1P2 Loose thoughts,S1P3", await names(B)); }
{ const B = await book(["S1P1", "S1P2", "S1P3"], ["S2P1", "S2P2"]); const w = await B.C.addPracticePage(B.ids[1]), sh = await B.C.createSummaryFor(B.ids[1], null); const r = await B.C.movePages(B.nb.id, [B.ids[1]], B.ids2[0], false);
  eq("into another section: in its place there, and the old one closes up", (await names(B)).join() === "S1P1,S1P2" && (await names(B, B.s2)).join() === "S2P1,S2P2,S2P3" && (await B.C.getNote(B.ids[1])).title === "S2P2", [await names(B), await names(B, B.s2)]);
  eq("its rough working and its short note still belong to it", (await B.C.practicePages(B.ids[1])).some(x => x.id === w.id) && (await B.C.summariesFor(B.ids[1])).some(x => x.id === sh.id));
  await B.C.putMoves(r.moves, "to", "from"); eq("Undo: everything as it was", (await names(B)).join() === "S1P1,S1P2,S1P3" && (await names(B, B.s2)).join() === "S2P1,S2P2", [await names(B), await names(B, B.s2)]); }
{ const B = await book(["Lecture 1", "Exercise 1", "Lecture 2"]); const a = JSON.stringify([...(await dump(B.C)).values()]), r = await B.C.movePages(B.nb.id, [B.ids[2]], B.ids[0], true); eq("where no number fits, nothing is written and it is said why", r.why === "names" && JSON.stringify([...(await dump(B.C)).values()]) === a, r); }

console.log("\nat random:");
const N = +(process.env.SEEDS || 120); let first = "", done = 0, refused = 0;
for (let seed = 1; seed <= N && !first; seed++) {
  const r = rnd(seed), kind = r(5), n = 3 + r(9), mk = (s, k) => { let at = 0; return Array.from({ length: k }, (_, i) => { at += 1 + (kind === 1 ? r(3) : 0); return kind === 2 ? "Lecture " + (i + 1) : kind === 3 && r(4) === 0 ? "Name " + "abc"[r(3)] + "x" : kind === 4 && r(5) === 0 ? "" : "S" + s + "P" + at + (r(3) === 0 ? " topic " + "xyz"[r(3)] : ""); }); };
  const B = await book(mk(1, n), r(2) ? mk(2, 2 + r(4)) : []), C = B.C; const secs = await C.sectionsIn(B.nb.id); if (r(2)) { const c = await C.createChunk(B.nb.id, B.s1.id, "Week"); for (const i of B.ids.slice(1, 3)) await C.saveNote(i, { chunkId: c.id }); } if (r(3) === 0) await C.addPracticePage(B.ids[0]);
  for (let step = 0; step < 4 && !first; step++) {
    const read = async s => C.sortPages(C.ordinaryPages((await C.notesIn(B.nb.id)).filter(x => x.sectionId === s.id), secs)).map(x => x.id);
    const L1 = await read(B.s1), L2 = B.s2 ? await read(B.s2) : [], all = L1.concat(L2), take = [...new Set(Array.from({ length: 1 + r(3) }, () => all[r(all.length)]))], to = all[r(all.length)], before = !!r(2); if (take.includes(to)) continue;
    const was = await dump(C), dst = L1.includes(to) ? L1 : L2, order = all.filter(x => take.includes(x)), rest = dst.filter(x => !take.includes(x)), k = rest.indexOf(to) + (before ? 0 : 1), want = rest.slice(0, k).concat(order, rest.slice(k)).join();
    const p = await C.movePages(B.nb.id, take, to, before), now = await dump(C), got = (await read(L1.includes(to) ? B.s1 : B.s2)).join(), titles = m => [...m.values()].map(x => x.title);
    if (p.why) { refused++; if (JSON.stringify([...was.values()]) !== JSON.stringify([...now.values()])) first = `seed ${seed}: refused, and yet something changed`; continue; } done++;
    if (got !== want) first = `seed ${seed} step ${step}: another order: ` + titles(now);
    const other = dst === L1 ? L2 : L1, left = (await read(dst === L1 && B.s2 ? B.s2 : B.s1)).join(); if (other.length && left !== other.filter(x => !take.includes(x)).join()) first = `seed ${seed}: the other section is in another order`;
    for (const [id, a] of was) { const b = now.get(id); for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) if (!["title", "sectionId", "chunkId", "lastEdited", "editedOn"].includes(key) && JSON.stringify(a[key]) !== JSON.stringify(b[key])) first = `seed ${seed}: ${key} changed on ${a.title}`;
      const tail = t => String(t).replace(/^S\d+P\d+\s*/i, "").replace(/^Lecture \d+$/, "").trim(); if (tail(a.title) !== tail(b.title)) first = `seed ${seed}: a name was lost: "${a.title}" became "${b.title}"`; }
    if (kind !== 2 && new Set(titles(now).filter(Boolean)).size < new Set(titles(was).filter(Boolean)).size) first = first || `seed ${seed}: two pages of one name ` + titles(now);
    if (r(2)) { await C.putMoves(p.moves, "to", "from"); const u = await dump(C); for (const [id, a] of was) for (const key of ["title", "sectionId", "chunkId"]) if ((a[key] || "") !== (u.get(id)[key] || "")) first = `seed ${seed}: Undo left ${key} of ${a.title} as ${u.get(id)[key]}`; }
  }
}
eq(done + " moves at random (" + refused + " refused): the order asked for, no name lost, Undo exact", !first && done > N, first || done);
console.log("\n" + ok + " passed, " + bad + " failed"); process.exitCode = bad ? 1 : 0;
