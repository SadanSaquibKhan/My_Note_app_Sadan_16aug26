/* Handwriting packed for the way to the server (b252): exactly the same comes out again, to the last point; it is a third or less; what arrives damaged is never taken for an
   empty page; and the Claude link reads the same numbers out of it as the app.
   Run: node tests/packed.mjs */
import { createRequire } from "node:module"; import { readFileSync, readdirSync } from "node:fs"; import { fileURLToPath } from "node:url"; import { dirname, join } from "node:path"; import { randomUUID } from "node:crypto";
const root = join(dirname(fileURLToPath(import.meta.url)), ".."), S = createRequire(import.meta.url)(join(root, "sync-client.js"));
let pass = 0, fail = 0; const eq = (n, ok, got) => { if (ok) { pass++; console.log("  ok   " + n); } else { fail++; console.log("  FAIL " + n + (got === undefined ? "" : "   got " + JSON.stringify(got).slice(0, 400))); } };
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), r2 = v => Math.round(v * 100) / 100;
/* writing as a hand makes it: small loops, one letter after the other, points as the app keeps them */
let clock = 1767200000000;
function stroke(x, y, n, more) { const p = []; let a = rnd() * 6, dx = 0, dy = 0, w = .4 + rnd() * .3; for (let i = 0; i < n; i++) { a += (rnd() - .35) * .9; dx = dx * .6 + Math.cos(a) * .9; dy = dy * .6 + Math.sin(a) * .9; x += dx + .15; y += dy; w = Math.min(1, Math.max(.05, w + (rnd() - .5) * .08)); p.push(r2(x), r2(y), r2(w)); }
  clock += int(120, 900); return { id: "s_" + randomUUID(), t: clock, tool: "pen", colour: "ink", width: 2, ms: n * 8 + int(0, 7), pts: p, ...more }; }
function page(n) { const l = []; for (let i = 0; i < n; i++) l.push(stroke(40 + (i * 11) % 700, 60 + Math.floor(i * 11 / 700) * 28, int(8, 46))); return { id: "as_" + randomUUID(), noteId: "nt_" + randomUUID(), kind: "page", strokes: l, removed: {}, restored: {}, createdAt: 1, lastEdited: 2, deletedAt: null, editedOn: "dev", _s: { v: { a: 3 }, c: 2 } }; }
const there = b => JSON.parse(JSON.stringify(b)), back = b => S.unpackInk(there(S.packInk(b)));

console.log("the same comes out again:");
const full = page(1100), P = S.packInk(full), A = JSON.stringify(full), B = JSON.stringify(P);
eq("a full page, sign for sign (the order of the fields, too)", JSON.stringify(S.unpackInk(JSON.parse(B))) === A);
eq("a third of the room or less", B.length <= A.length * .34, [A.length, B.length, +(B.length / A.length).toFixed(3)]);
eq("nothing was left whole", !P.pk.x && P.pk.n === 1100 && P.pk.k.length === 1 && !("strokes" in P), Object.keys(P));
let bad = 0, all = 0; for (let k = 0; k < 300; k++) {
  const b = page(int(1, 25)); b.strokes.forEach((s, i) => { const d = int(0, 13);
    if (d === 1) s.colour = "#0f36c2"; if (d === 2) { delete s.ms; } if (d === 3) { s.nib = "round"; s.flat = 1; s.see = .35; } if (d === 4) s.pts = s.pts.map(v => v * 1.0371); if (d === 5) s.id = "st" + int(1, 99999); if (d === 6) { delete s.t; }
    if (d === 7) s.pts = []; if (d === 8) s.pts = [-5.25, -1200.5, .5, 70000.01, 3, 1]; if (d === 9) s.t = -5; if (d === 10) s.id = "ein Name mit \u00e4 und \u201c\u201d"; if (d === 11) { s.tool = "marker"; s.width = 14.337; s.note = { a: [1, 2, { b: "x" }] }; } if (d === 12) s.pts = s.pts.concat([1, 2]); if (d === 13) s.ms = 3.5; });
  all += b.strokes.length; if (JSON.stringify(back(b)) !== JSON.stringify(there(b))) bad++; }
eq("300 pages with everything that may stand in a stroke: " + all + " strokes", bad === 0, bad);
eq("a page without strokes stays as it is", JSON.stringify(S.packInk({ id: "a", strokes: [] })) === '{"id":"a","strokes":[]}'); eq("so does what is no handwriting", S.packInk({ id: "p", kind: "image" }).kind === "image" && S.packInk(null) === null);
eq("what is not packed is handed on untouched", S.unpackInk(full) === full); eq("packed twice is packed once", JSON.stringify(S.packInk(P)) === B);
{ const l = readdirSync(join(root, "tests/museum")).filter(f => /json$/.test(f)), miss = []; let n = 0; for (const f of l) { const m = JSON.parse(readFileSync(join(root, "tests/museum", f), "utf8")); for (const r of m.db.stores.assets.rows.concat((m.db.stores.practices || { rows: [] }).rows)) if (Array.isArray(r.strokes)) { n += r.strokes.length; if (JSON.stringify(back(r)) !== JSON.stringify(r)) miss.push(f); } }
  eq("handwriting of every old build in the museum (" + n + " strokes)", n > 20 && !miss.length, miss); }

console.log("on its way:");
const row = b => ({ store: "assets", id: b.id, updated_at: 5, deleted: 0, device: "d", body: JSON.stringify(b) });
{ const one = page(30), r = S.reconcile({ store: "assets", entry: null, mine: null, row: row(S.packInk(one)), now: 9, me: "me" }), q = S.reconcile({ store: "assets", entry: null, mine: null, row: row(one), now: 9, me: "me" });
  eq("the app takes a packed row in as if it had never been packed", r.act === "put" && JSON.stringify(r.rec) === JSON.stringify(q.rec) && r.entry.h === q.entry.h && r.rec.strokes.length === 30, [r.act, r.entry.h, q.entry.h]); }
{ const parts = S.splitRow({ store: "assets", id: full.id, updated_at: 9, deleted: 0, device: "d", body: full }, 200000), sent = parts.map(r => ({ ...r, body: JSON.stringify(S.packInk(r.body)) })), got = S.joinRows(sent);
  eq("a page in " + parts.length + " parts, each packed, is whole again", parts.length > 2 && JSON.stringify(got.body.strokes) === JSON.stringify(full.strokes), [parts.length, sent.map(r => r.body.length)]); eq("a part can still be told by its mark, without opening it", sent.every(r => r.body.indexOf('"_p":{') >= 0)); }

console.log("damaged, or from later:");
const say = f => { try { f(); return null; } catch (e) { return e; } }; let took = 0, wrong = 0; const small = S.packInk(page(12));
for (let i = 0; i < 400; i++) { const d = there(small), k = int(0, d.pk.s.length - 1), how = int(0, 3); d.pk.s = how === 0 ? d.pk.s.slice(0, k) : how === 1 ? d.pk.s + "A" : how === 2 ? d.pk.s.slice(0, k) + "\u20ac" + d.pk.s.slice(k + 1) : d.pk.s.slice(0, k) + d.pk.s.slice(k + 1); const e = say(() => S.unpackInk(d)); if (!e) took++; else if (!e.packed || e.future) wrong++; }
eq("cut off, too long, with a foreign sign, one sign missing (400 times): it says so", !took && !wrong, [took, wrong]);
{ const d = there(small); d.pk.v = 2; const e = say(() => S.unpackInk(d)); eq("packed in a way of later: it says which Nibleaf is too old, and never \"empty\"", e && e.future && /newer Nibleaf/.test(e.message), e && e.message); }

console.log("the Claude link reads the same:");
const src = readFileSync(join(root, "claude-link/worker.js"), "utf8"), part = /\nconst SIX = [\s\S]*?\n\}\n/.exec(src)[0], readPacked = new Function("enc", "Say", part + "return readPacked;")(new TextEncoder(), Error);
{ let off = 0, n = 0; for (let k = 0; k < 60; k++) { const b = page(int(8, 40)); b.strokes.forEach((s, i) => { if (i % 5 === 1) s.pts = s.pts.map(v => v * 1.01); if (i % 7 === 2) s.id = "x" + i; if (i % 6 === 3) delete s.ms; if (i % 9 === 4) s.colour = "#0f36c2"; });
    const q = readPacked(there(S.packInk(b)).pk); n += q.out.length; if (q.out.length !== b.strokes.length || !q.out.every((o, i) => o.b - o.a === b.strokes[i].pts.length && o.tool === b.strokes[i].tool && o.colour === b.strokes[i].colour && b.strokes[i].pts.every((v, j) => q.V[o.a + j] === v))) off++; }
  eq("60 pages, " + n + " strokes: every number", !off, off); }

console.log("time (this machine):"); let t0 = performance.now(); for (let i = 0; i < 20; i++) JSON.stringify(S.packInk(full)); const t1 = performance.now(); for (let i = 0; i < 20; i++) S.unpackInk(JSON.parse(B)); const t2 = performance.now(); for (let i = 0; i < 20; i++) JSON.stringify(full); const t3 = performance.now(); for (let i = 0; i < 20; i++) JSON.parse(A); const t4 = performance.now(); for (let i = 0; i < 20; i++) readPacked(JSON.parse(B).pk); const t5 = performance.now();
console.log("  a full page: pack " + ((t1 - t0) / 20).toFixed(1) + " ms (as it was " + ((t3 - t2) / 20).toFixed(1) + "), open " + ((t2 - t1) / 20).toFixed(1) + " ms (as it was " + ((t4 - t3) / 20).toFixed(1) + "), the Claude link " + ((t5 - t4) / 20).toFixed(1) + " ms, " + Math.round(A.length / 1000) + " KB -> " + Math.round(B.length / 1000) + " KB");
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
