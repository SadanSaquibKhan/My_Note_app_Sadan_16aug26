/* A backup file that is damaged where the pages stand (A10; 2 Jan 2027). It was refused whole, though one page of a thousand was hit. Now: every page the damage did not touch is taken in letter for letter, with its handwriting;
   of the page that was hit what stands before and after the hole, with a line that says so; handwriting whose page is gone gets a page. Nothing that is whole on the device gives way to a piece.
   Run: node tests/tornbackup.mjs [index.html]   (SEED=… N=… for other damages) */
import fs from "node:fs"; import { createRequire } from "node:module"; import { FakeIDB, loadCore } from "./_idb.mjs";
const html = fs.readFileSync(process.argv[2] || new URL("../index.html", import.meta.url), "utf8"), S = createRequire(import.meta.url)("../sync-client.js");
/* the same numbers in every run: the order of a file's records hangs on them, and a damage that was found once must be found again */
let idSeed = +(process.env.SEED || 7) * 7919 + 1; const idRnd = n => (idSeed = (idSeed * 48271) % 2147483647) % n, hex = n => Array.from({ length: n }, () => idRnd(16).toString(16)).join("");
Object.defineProperty(globalThis, "crypto", { configurable: true, value: { randomUUID: () => [8, 4, 4, 4, 12].map(hex).join("-"), getRandomValues: a => { for (let i = 0; i < a.length; i++) a[i] = idRnd(256); return a; }, subtle: globalThis.crypto.subtle } });
let ok = 0, bad = 0; const eq = (l, c, d) => { if (c) { ok++; console.log("  ok   " + l); } else { bad++; console.log("  FAIL " + l + (d === undefined ? "" : "   <- " + JSON.stringify(d).slice(0, 500))); } };
const fresh = async () => { const C = loadCore(html, { idb: new FakeIDB(), SyncCore: S }); await C.open(); return C; };
const SIX = [0, 1, 2, 3, 4, 5], ink = k => SIX.map(j => ({ id: "s" + k + "_" + j, t: k * 10 + j, tool: "pen", colour: "ink", width: 2, pts: [k, j, .5, k + 9, 4, .5] })), inkIds = k => ink(k).map(s => s.id).join();
const PAGES = 14, wordsOf = k => Array.from({ length: 9 }, (_, i) => `<p class="a">Page ${k}, line ${i}: "quoted", a \\ stroke and <b>bold</b> \u00e4\u0939</p>`).join("");
async function library(big){
  const C = await fresh(), made = [];
  for (const name of ["Optics", "Circuits"]){ const nb = await C.createNotebook(name, "blue"), sec = (await C.sectionsIn(nb.id))[0], s2 = await C.createSection(nb.id, "Second");
    for (let k = 1; k <= PAGES / 2; k++){ const n = k === 1 ? (await C.notesIn(nb.id))[0] : await C.createNote(nb.id, "S1P" + k, k > 4 ? s2.id : sec.id), no = made.length + 1; await C.saveNote(n.id, { title: name + " " + k, html: wordsOf(no) + (big ? "<p>" + "long ".repeat(big) + "</p>" : "") });
      const a = await C.getPageInk(n.id, { create: true }); await C.saveAsset(a.id, { strokes: ink(no) }); made.push({ id: n.id, ink: a.id, title: name + " " + k, nb: nb.id, no }); } }
  await C.createImage(made[2].id, new Blob([new Uint8Array(3000)], { type: "image/png" }), 10, 10);
  return { C, made, text: await (await C.exportFile({ bytes: "all" })).text() };
}
const open = async (t, C, mode = "both") => { C = C || await fresh(); let rep = null, err = ""; try { rep = await C.importFile(new Blob([t]), { mode }); } catch (e) { err = e.message; } const l = await C.allNotes({ includeDeleted: true }); return { C, rep, err, notes: l, by: Object.fromEntries(l.map(n => [n.id, n])) }; };
const strokes = async (C, id) => ((await C.getAsset(id)) || { strokes: [] }).strokes.map(s => s.id).join();
const at = (t, rec) => { const i = t.indexOf('{"id":"' + rec + '"'); let d = 0, q = false; for (let j = i; j < t.length; j++){ const c = t[j]; if (q){ if (c === "\\") j++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === "{" || c === "[") d++; else if ((c === "}" || c === "]") && !--d) return [i, j + 1]; } return [i, t.length]; };
/* every page whose record the damage did not touch must be here letter for letter, with its handwriting */
async function rest(r, L, from, to, orig){ const miss = []; for (const p of L.made){ const [a, b] = at(orig, p.id), hit = !(b <= from || a >= to), n = r.by[p.id]; if (!hit && (!n || n.html !== wordsOf(p.no) + (L.big || "") || n.title !== p.title)) miss.push([p.no, n ? "changed" : "gone"]); const [x, y] = at(orig, p.ink), have = await strokes(r.C, p.ink); if (!(x < to && y > from)){ if (have !== inkIds(p.no)) miss.push([p.no, "ink"]); }
    /* a page of handwriting that was hit: every stroke outside the hole, as long as the page's own number is to be read */
    else if (from > x + 70) for (const s of ink(p.no)){ const [u, v] = at(orig, s.id); if (!(u < to && v > from) && !have.split(",").includes(s.id)) miss.push([p.no, "stroke " + s.id]); } } return miss; }
const L = await library(), t = L.text, P = k => L.made[k - 1];

console.log("a hole in the middle of a page's words:");
{ const i = t.indexOf("Page 5, line 4"), u = t.slice(0, i) + "\0".repeat(60) + t.slice(i + 60), r = await open(u), n = r.by[P(5).id] || {};
  eq("the file opens, and the report says what was hit", !r.err && r.rep && r.rep.hurt === 1 && r.rep.torn === 1 && !r.rep.cut, [r.err, r.rep]); eq("the other thirteen are whole, each with its handwriting", !(await rest(r, L, i, i + 60, t)).length, await rest(r, L, i, i + 60, t));
  eq("the page itself: its name, its notebook, the words before and behind the hole, and it says so", n.title === P(5).title && n.notebookId === P(5).nb && /Page 5, line 3/.test(n.html) && /Page 5, line 8/.test(n.html) && /Only a part of this page/.test(n.html), n); eq("  and its handwriting", await strokes(r.C, P(5).ink) === inkIds(5)); }
console.log("one bad letter in the handwriting of a page:");
{ const [a] = at(t, "s5_2"), u = t.slice(0, a + 40) + "\0" + t.slice(a + 41), r = await open(u); eq("five of its six strokes are here (it used to cost the whole page), and the report says it", !r.err && await strokes(r.C, P(5).ink) === inkIds(5).replace("s5_2,", "") && r.rep.inkPart === 1 && !r.rep.broken, [r.err, r.rep, await strokes(r.C, P(5).ink)]);
  const v = t.lastIndexOf('{"id":"s'), w = await open(t.slice(0, v + 30)); eq("cut off in the middle of a page's handwriting: its strokes before the place", !w.err && w.rep.cut && w.rep.inkPart === 1, [w.err, w.rep]); }
console.log("one quotation mark lost (the count of all that follow is wrong):");
{ const i = t.indexOf('"title":"' + P(3).title) + 8, u = t.slice(0, i) + "x" + t.slice(i + 1), r = await open(u), m = await rest(r, L, i, i + 1, t); eq("everything else is read, the handwriting and the picture too", !r.err && !m.length && (await r.C.assetsFor(P(3).id)).some(a => a.kind === "image"), [r.err, m, r.rep]); eq("  that page keeps its words, whole", (r.by[P(3).id] || {}).html === wordsOf(3) && r.rep.torn === 0, r.by[P(3).id]); }
console.log("a hole from one page into the next, with the beginning of the second:");
{ const [a] = at(t, P(7).id), i = a - 200, j = a + 90, u = t.slice(0, i) + "\0".repeat(j - i) + t.slice(j), r = await open(u), m = await rest(r, L, i, j, t); eq("all others are whole", !r.err && !m.length, [r.err, m]);
  const all = r.notes.map(n => n.html).join("\n"); eq("the words of both are here somewhere", /Page 6, line 2/.test(all) && /Page 7, line 6/.test(all), r.rep); eq("  and the handwriting of the second has a page one can open", await strokes(r.C, P(7).ink) === inkIds(7) && !!r.by[P(7).id] && !r.by[P(7).id].deletedAt, r.by[P(7).id]); }
console.log("cut off in the middle of the pages:");
{ const i = t.indexOf("Page 9, line 5"), r = await open(t.slice(0, i)), before = L.made.filter(p => at(t, p.id)[1] <= i); eq("what stands before is here (" + before.length + " pages), and the report says that the rest is missing", !r.err && r.rep.cut && r.rep.hurt > 0 && before.every(p => r.by[p.id] && r.by[p.id].html === wordsOf(p.no)) && /Page 9, line 4/.test((r.by[P(9).id] || {}).html), [r.err, r.rep]);
  const again = await open(t, r.C, "both"); eq("  the whole file opened after it brings the rest", again.notes.filter(n => !n.conflictOf).length >= PAGES && !(await rest({ C: r.C, by: again.by }, L, t.indexOf('{"id":"' + P(9).id), at(t, P(9).id)[1], t)).length, again.rep); }
console.log("on a device that has the notes:");
{ const C = await fresh(); await open(t, C); await C.saveNote(P(5).id, { html: wordsOf(5) + "<p>written later</p>" }); const i = t.indexOf("Page 5, line 4"), u = t.slice(0, i) + "\0".repeat(60) + t.slice(i + 60);
  for (const mode of ["both", "newest", "mine"]){ const v = mode === "newest" ? u.replace(/("lastEdited":)\d+/g, "$1" + (Date.now() + 1e7)) : u, r = await open(v, C, mode); eq(mode + ": yours stays, whole", /written later/.test(r.by[P(5).id].html) && !/Only a part/.test(r.by[P(5).id].html), [r.err, r.rep]); }
  const was = JSON.stringify((await C.allNotes({ includeDeleted: true })).map(n => n.html).sort()), r = await open(u, C, "theirs"); eq("\u201ctake the one from the file\u201d: refused, and nothing is changed", /whole file only/.test(r.err) && JSON.stringify((await C.allNotes({ includeDeleted: true })).map(n => n.html).sort()) === was, r.err); }
console.log("first the damaged file, then a whole one:");
{ const [a] = at(t, P(7).id), u = t.slice(0, a - 200) + "\0".repeat(290) + t.slice(a + 90);
  for (const mode of ["both", "newest", "mine"]){ const r = await open(u, null, mode), w = await open(t, r.C, mode), m = await rest(w, L, -2, -1, t); eq(mode + ": every page is as it was, and stands in its notebook; no second copy of a page with a hole", !m.length && w.by[P(7).id].notebookId === P(7).nb && !w.by[P(7).id].torn && !w.notes.some(n => n.conflictOf), [m, w.rep]); } }
console.log("larger than one stretch of reading (4 MB), a lost mark in the first:");
{ const B = await library(70000); B.big = "<p>" + "long ".repeat(70000) + "</p>"; const i = B.text.indexOf('"title":"' + B.made[1].title) + 8, u = B.text.slice(0, i) + B.text.slice(i + 1), r = await open(u), m = await rest(r, B, i, i + 1, B.text); eq("(" + Math.round(u.length / 1e5) / 10 + " MB) all others are whole, with their handwriting", !r.err && !m.length, [r.err, m.slice(0, 5)]); }
{ const r = await open(t); eq("a file with nothing wrong is read as ever", !r.err && !r.rep.hurt && !r.rep.cut && r.notes.length === PAGES && !(await rest(r, L, -2, -1, t)).length, r.rep); const x = await open('{"app":"margin","notes":"' + "x".repeat(50)); eq("a file with nothing to save in it is refused in words", /Nothing was taken in|isn't a Nibleaf/.test(x.err), [x.err, x.rep]); }

const N = +(process.env.N || 150), seed0 = +(process.env.SEED || 7); let seed = seed0, worst = []; const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
console.log(N + " damages at random (SEED=" + seed0 + "):");
const wordsEnd = t.indexOf(',"assets":[');
for (let c = 0; c < N; c++){
  const from = 40 + rnd(rnd(4) ? wordsEnd - 60 : t.length - 60), len = [1, 2, 7, 40, 300, 2500][rnd(6)], to = Math.min(t.length - 3, from + len), kind = ["nul", "gone", "noise", "marks"][rnd(4)];
  const fill = kind === "nul" ? "\0".repeat(to - from) : kind === "gone" ? "" : kind === "noise" ? Array.from({ length: to - from }, () => String.fromCharCode(32 + rnd(95))).join("") : '"\\'.repeat(Math.ceil((to - from) / 2)).slice(0, to - from);
  const r = await open(t.slice(0, from) + fill + t.slice(to)), m = r.err ? [["refused", r.err]] : await rest(r, L, from - 2, to + 2, t);
  /* (a piece cut out without a trace can leave a file that reads as a whole one: then there is nothing to notice) */
  if (!r.err && r.rep.hurt) for (const p of L.made){ const [x, y] = at(t, p.ink), [h, z] = at(t, p.id); if ((y <= from || x >= to) && !(h < to + 2 && z > from - 2) ? false : (y <= from || x >= to) && !r.by[p.id]) m.push([p.no, "handwriting without a page"]); }
  if (m.length) worst.push({ c, kind, from, len, m: m.slice(0, 3) });
}
eq("every page that was not touched is whole, with its handwriting, and no handwriting is without a page", !worst.length, worst.slice(0, 4));
console.log("\n" + ok + " passed, " + bad + " failed" + (worst.length ? "  (" + worst.length + " of " + N + " damages)" : "")); process.exitCode = bad ? 1 : 0;
