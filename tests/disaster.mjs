/* The way back after a disaster, tried out: the server's database is new or was put back to last week, a device is
   empty or comes back with last month's notes, a clock is a year wrong, a backup file is only half there, the
   browser's storage is full. The app's real storage, the real engine, the real server; every scene ends with the same
   three questions: is anything he wrote gone, has anything he threw away come back, do both devices and the server agree?

   The random worlds at the end let all of it happen at any moment, also twice and one into the other.
   Run: node tests/disaster.mjs [worlds] [first world]        WORKER=<file> for another server      ONLY=<word of a heading> */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { startSyncServer } from "./_syncserver.mjs"; import { makeDevice, copyOf } from "./syncsim.mjs"; import { FakeIDB, loadCore } from "./_idb.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), S = createRequire(import.meta.url)("../sync-client.js"), W = process.env.WORKER || path.join(root, "sync-server/worker.js");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8"), DAY = 86400000, YEAR = 365 * DAY, SEEDS = /^\d+$/.test(process.argv[2]) ? Number(process.argv[2]) : 8, FIRST = Number(process.argv[3]) || 1, ONLY = process.env.ONLY || "";
let pass = 0, fail = 0; const eq = (name, ok, got) => { if (ok) pass++; else fail++; console.log((ok ? "  ok   " : "  FAIL ") + name + (ok || got === undefined ? "" : "   <- " + JSON.stringify(got).slice(0, 500))); };
const part = async (title, fn) => { if (ONLY && !title.includes(ONLY)) return; console.log("\n" + title + ":"); try { await fn(); } catch (e) { eq(title + ": it ran to its end", false, e.stack || String(e)); } };
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---- the things a person does ---- */
const strokes = (tag, n) => Array.from({ length: n }, (_, i) => ({ id: tag + i, t: Date.now() + i, tool: "pen", colour: "ink", width: 2, pts: [i * 7 % 700, 10, .5, i * 9 % 700, 40, .5] }));
const draw = async (d, id, more, drop = []) => { const a = await d.C.getPageInk(id) || { strokes: [], removed: {}, restored: {} }, known = d.C.inkSigs(a.strokes), removed = {}; drop.forEach(x => { removed[x] = Date.now() + d.skew; });
  await d.C.saveInk(id, { strokes: a.strokes.filter(s => !drop.includes(s.id)).concat(more), removed, restored: {} }, known); await d.C.bumpNote(id); };
const type = async (d, id, h) => { const p = await d.C.getNote(id); await d.C.saveNote(id, { html: h }, { html: p.html, title: p.title, pinned: p.pinned }); };
const add = async (d, id, line) => type(d, id, (await d.C.getNote(id)).html + "<p>" + line + "</p>");
const ink = async (d, id) => { const a = await d.C.getPageInk(id); return a ? a.strokes.map(s => s.id).sort().join() : ""; };
const pixels = (n, k) => new Blob([Uint8Array.from({ length: n }, (_, i) => (i * k + (i >> 5)) % 251)], { type: "image/jpeg" });
const photo = async (d, id, k) => { const a = await d.C.createImage(id, pixels(60000, k), 400, 300), p = await d.C.getNote(id); await d.C.saveNote(id, { html: p.html + `<figure class="imgblock" data-img="${a.id}"></figure>` }, { html: p.html }); return a.id; };
const say = async (d, id) => { const n = await d.C.getNote(id); return !n ? "(not here)" : (n.deletedAt ? "(in the trash) " : "") + n.html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(); };
const settle = async (D, n = 4) => { for (let i = 0; i < n; i++) for (const d of D) await d.sync(); };
const reopen = async (d, idb) => { d.E.close(); d.C.close(); if (idb) d.idb = idb; await d.start(); };
const server = (o = {}) => startSyncServer({ workerPath: W, schemaPath: path.join(path.dirname(W), "schema.sql"), ...o });
/* Cloudflare's "go back in time": the whole database as it was, numbers and all */
const TABLES = ["records", "files", "info", "tray", "asks"];
const photoOf = srv => Object.fromEntries(TABLES.map(t => [t, srv.db.prepare("SELECT * FROM " + t).all()]));
const putBack = (srv, was) => { for (const t of TABLES) { srv.db.exec("DELETE FROM " + t); for (const r of (was || {})[t] || []) { const k = Object.keys(r); srv.db.prepare(`INSERT INTO ${t} (${k.join()}) VALUES (${k.map(() => "?").join()})`).run(...k.map(x => r[x])); } } };

/* ---- the three questions ---- */
const sum = async b => b && b.size ? S.hash(Buffer.from(await b.arrayBuffer()).toString("latin1")) : null;
/* what the server would give somebody who comes with nothing: the server is asked by a new device, so its rows are read by the real program */
async function agree(D, srv, o = {}) {
  for (const d of [...D, ...D]) await d.sync({ hand: 1 });                    /* what is heavy waits a few seconds between two sendings; a tap on Sync does not */
  const N = await makeDevice("newcomer", srv, o); await settle([N], 3); const all = [...D, N], A = await Promise.all(all.map(d => d.all())), bad = [];
  for (const d of D) { if (d.E.state.err) bad.push(d.name + " reports " + d.E.state.err); if (d.E.state.waiting) bad.push(d.name + " has something waiting"); }
  for (const k of new Set(A.flatMap(a => Object.keys(a)))) { const s = k.split("/")[0]; if (s === "meta") continue;
    if (A.every(a => !a[k] || a[k].deletedAt)) continue;                                                   /* thrown away: here still in the trash, there gone for good */
    const p = A.map(a => a[k] ? S.print(s, a[k]) : "-"); if (new Set(p).size > 1) bad.push(k + " differs: " + all.map((d, i) => d.name + " " + (p[i] === "-" ? "has it not" : A[i][k].deletedAt ? "in the trash" : p[i])).join(", "));
    if (A[0][k] && A[0][k].kind === "image" && !A[0][k].deletedAt) for (const slot of ["blob", "orig"]) { const h = []; for (const a of A) h.push(await sum((a[k] || {})[slot])); if (new Set(h).size > 1) bad.push("the picture " + k + " (" + slot + "): " + all.map((d, i) => d.name + " " + h[i]).join(", ")); } }
  N.E.close(); N.C.close(); return bad;
}
/* two devices with a library that has seen some use: pages, handwriting, pictures (one cropped), a page in the trash, one erased for good */
async function library(o = {}) {
  const srv = await server(o), T = await makeDevice("tablet", srv, o), L = await makeDevice("laptop", srv, o), nb = await T.C.createNotebook("Physics", "slate"), sec = await T.C.createSection(nb.id, "Waves"), p = [];
  for (let i = 0; i < 8; i++) { const n = await T.C.createNote(nb.id, "S1P" + (i + 1), i < 4 ? sec.id : null); p.push(n.id); await type(T, n.id, `<p>page ${i} first line</p>`); await draw(T, n.id, strokes("p" + i + "_", 4)); }
  const pic = [await photo(T, p[0], 3), await photo(T, p[1], 5)]; await settle([T, L], 3);
  await L.C.saveAsset(pic[1], { orig: pixels(60000, 5), blob: pixels(20000, 7), w: 200, h: 150 }); await L.C.deleteNote(p[6]); await settle([T, L], 3);
  for (let i = 0; i < 30; i++) { await add(i % 2 ? T : L, p[2 + i % 3], "line " + i); await (i % 2 ? T : L).sync(); }          /* the numbers go up */
  await settle([T, L], 2);
  return { srv, T, L, nb, sec, p, pic, end: async (...m) => { for (const d of [T, L, ...m]) { d.E.close(); d.C.close(); } await srv.close(); } };
}
const top = srv => srv.db.prepare("SELECT COALESCE(MAX(seq),0) AS n FROM records").get().n;

/* ======================= 1. the server ======================= */
for (const [how, empty] of [["the server's database is empty again", true], ["the server was put back to last week", false]]) for (const open of ["the app stays open", "the app was closed meanwhile"]) await part(how + ", " + open, async () => {
  const { srv, T, L, nb, p, end } = await library(), was = photoOf(srv), high = top(srv);
  /* what was done since that day */
  await add(T, p[0], "written this week"); await draw(L, p[0], strokes("week", 5)); const n = await T.C.createNote(nb.id, "new this week", null); await type(T, n.id, "<p>a new page</p>"); await draw(T, n.id, strokes("new", 6)); const im = await photo(L, p[3], 11);
  await L.C.saveAsset((await L.C.getNote(p[0])).html.match(/data-img="([^"]+)"/)[1], { orig: pixels(60000, 3), blob: pixels(15000, 13), w: 100, h: 90 });
  await T.C.deleteNote(p[5]); await L.C.restoreNote(p[6]); await add(L, p[6], "out of the trash again"); await settle([T, L], 3);
  for (let i = 0; i < 6; i++) { await add(L, p[4], "more " + i); await settle([L, T], 1); }
  const said = await Promise.all(p.map(x => say(T, x)));
  if (empty) putBack(srv, null); else putBack(srv, was);
  eq("(the devices ask for numbers the server has not given out)", top(srv) < high + 1 && (await T.E.kv("seq")) > top(srv), [top(srv), await T.E.kv("seq")]);
  if (open === "the app was closed meanwhile") for (const d of [T, L]) await reopen(d);
  /* nobody has noticed anything: he goes on writing on one of them, and looks at the other */
  await add(T, p[1], "after the disaster"); await T.sync(); await L.sync(); await add(L, p[2], "on the laptop too"); await settle([L, T], 3);
  eq("what he writes next is on the other device after a few rounds", /after the disaster/.test(await say(L, p[1])) && /on the laptop too/.test(await say(T, p[2])), [await say(L, p[1]), await say(T, p[2])]);
  const bad = await agree([T, L], srv); eq("both devices and the server have the same", !bad.length, bad);
  const now = await Promise.all(p.map(x => say(L, x))), lost = said.flatMap((h, i) => h.split(" ").filter(w => !now[i].split(" ").includes(w))); eq("not one word is gone", !lost.length, lost);
  eq("the new page, its handwriting and the new picture are there", /a new page/.test(await say(L, n.id)) && (await ink(L, n.id)).split(",").length === 6 && !!(await T.C.getAsset(im)).blob, [await say(L, n.id), await ink(L, n.id)]);
  eq("the page thrown away stays in the trash, the one taken out stays out", /^\(in the trash\)/.test(await say(L, p[5])) && !/trash\)/.test(await say(T, p[6])), [await say(L, p[5]), await say(T, p[6])]);
  await end();
});

/* The dangerous one: while the laptop is shut, the tablet writes so much that the numbers pass the place the laptop had come to. The laptop asks for
   "everything after 90", gets an answer, and what was given the numbers 60 to 90 a second time it would never hear of. */
for (const o of [{}, { part: 700 }, { r2: true }]) await part("put back to last week, and the numbers are given out a second time while the laptop is shut" + (o.part ? " (long pages in parts)" : o.r2 ? " (with a file store)" : ""), async () => {
  const { srv, T, L, nb, p, end } = await library(o), was = photoOf(srv); await add(L, p[0], "last thing on the laptop"); for (let i = 0; i < 5; i++) { await add(T, p[4], "before " + i); await settle([T, L], 1); } await settle([T, L], 2); const at = await L.E.kv("seq");
  putBack(srv, was); await T.sync({ hand: 1 }); await add(T, p[1], "first of all"); await draw(T, p[1], strokes("gap", 7)); const im = await photo(T, p[1], 17); await T.sync({ hand: 1 }); await T.sync({ hand: 1 });
  const n = await T.C.createNote(nb.id, "made in between", null); await type(T, n.id, "<p>in between</p>"); await T.sync(); for (let i = 0; i < 40 && top(srv) < at + 6; i++) { await add(T, p[4], "on " + i); await T.sync(); }
  eq("(the numbers have passed the laptop's place)", top(srv) > at, [top(srv), at]); await reopen(L); await settle([L, T], 3);
  eq("the laptop has what lay in the gap: words, strokes, the picture with its bytes, the new page", /first of all/.test(await say(L, p[1])) && /gap6/.test(await ink(L, p[1])) && !!((await L.C.getAsset(im)) || {}).blob && /in between/.test(await say(L, n.id)), [await say(L, p[1]), await ink(L, p[1]), !!((await L.C.getAsset(im)) || {}).blob, await say(L, n.id)]);
  const bad = await agree([T, L], srv, o); eq("both devices and the server have the same", !bad.length, bad); eq("the last thing on the laptop is on the server again", /last thing on the laptop/.test(await say(T, p[0]))); await end();
});
await part("the new database has not even a table yet", async () => {
  const { srv, T, L, p, end } = await library(), N = await server(); N.db.exec("DROP TABLE records"); for (const d of [T, L]) d.move(N.url); await add(T, p[0], "written meanwhile"); await T.sync(); await L.sync();
  eq("sync says what is missing, and nothing here is touched", /'records' is missing/.test(T.E.state.err) && /written meanwhile/.test(await say(T, p[0])) && T.E.state.waiting === 1, [T.E.state.err, T.E.state.waiting]);
  N.db.exec(fs.readFileSync(path.join(path.dirname(W), "schema.sql"), "utf8")); await settle([T, L], 4); const bad = await agree([T, L], N); eq("as soon as the table is there, everything goes there by itself", !bad.length && /written meanwhile/.test(await say(L, p[0])), bad); await N.close(); await end();
});
await part("put back while both are open, and the laptop is only read on", async () => {
  const { srv, T, L, p, end } = await library(), was = photoOf(srv); await add(L, p[0], "from the laptop"); await settle([L, T], 2); putBack(srv, was); await add(T, p[1], "after it"); await T.sync(); await L.sync(); await T.sync(); await L.sync();
  L.skew += 11 * 60000; await settle([L, T], 2); eq("ten minutes later it has seen to it by itself", /after it/.test(await say(L, p[1])), await say(L, p[1])); const bad = await agree([T, L], srv); eq("both devices and the server have the same", !bad.length, bad); await end();
});
/* Known, and left as it is until he has decided: everywhere erased for good means that nobody can tell the server any more that it was thrown away.
   So it comes back out of the older database, onto the shelf and not into the trash. Nothing is lost by it, and it comes back whole. */
await part("erased for good on both devices, and then the server is put back to a day before that", async () => {
  const { srv, T, L, p, pic, end } = await library(), was = photoOf(srv), said = await say(T, p[1]); await T.C.deleteNote(p[1]); await settle([T, L], 2); for (const d of [T, L]) await d.C.purgeItem("note", p[1]); for (const d of [T, L]) await reopen(d); await settle([T, L], 2); putBack(srv, was);
  for (const d of [T, L]) await reopen(d); await settle([T, L], 4); const whole = async d => await say(d, p[1]) === said && (await ink(d, p[1])).split(",").length === 4 && ((await d.C.getAsset(pic[1]) || {}).blob || {}).size === 20000; eq("(known) the page is back on both, whole: words, handwriting, picture", await whole(T) && await whole(L), [await say(T, p[1]), await ink(T, p[1]), await say(L, p[1]), await ink(L, p[1])]);
  const bad = await agree([T, L], srv); eq("both devices and the server have the same", !bad.length, bad); await end();
});
await part("an ordinary day: nothing has gone back", async () => {
  const { srv, T, L, p, end } = await library(); srv.stats.reset(); for (let i = 0; i < 20; i++) { await add(i % 2 ? T : L, p[i % 5], "day " + i); await settle([T, L], 1); }
  eq("the whole list is not compared again and again", (srv.stats.byPath["GET /index"] || 0) <= 2, srv.stats.byPath); srv.stats.reset(); for (const d of [T, L]) await reopen(d); await settle([T, L], 2);
  eq("one short question more at a start", srv.stats.byPath["GET /index"] === 2 && !srv.stats.byPath["POST /get"], srv.stats.byPath); await end();
});

/* ======================= 2. a device is empty ======================= */
const everything = srv => JSON.stringify(srv.db.prepare("SELECT store,id,deleted,body FROM records WHERE NOT (store = 'meta') ORDER BY store,id").all());
for (const o of [{}, { part: 700 }, { r2: true }]) await part("a new tablet, the server is full" + (o.part ? " (long pages in parts)" : o.r2 ? " (with a file store)" : ""), async () => {
  const { srv, T, L, p, pic, end } = await library(o), was = everything(srv), said = await Promise.all(p.map(x => say(T, x))), drawn = await Promise.all(p.map(x => ink(T, x)));
  await reopen(T, new FakeIDB()); await settle([T, L], 2); eq("every page and every stroke is back", JSON.stringify(await Promise.all(p.map(x => say(T, x)))) === JSON.stringify(said) && JSON.stringify(await Promise.all(p.map(x => ink(T, x)))) === JSON.stringify(drawn));
  eq("the pictures too, the cropped one with its original", (await T.C.getAsset(pic[0])).blob.size === 60000 && (await T.C.getAsset(pic[1])).blob.size === 20000 && (await T.C.getAsset(pic[1])).orig.size === 60000);
  eq("nothing on the server was touched by that", everything(srv) === was); const bad = await agree([T, L], srv, o); eq("both devices and the server have the same", !bad.length, bad); await end();
});
await part("a new tablet that was written on before the password was typed in", async () => {
  const { srv, T, L, p, end } = await library(); await L.C.setMeta("cfg", { theme: "dark", stabilise: 40, joinGap: 20 }); await L.sync(); T.offline = true; await reopen(T, new FakeIDB()); const b = await T.C.createNotebook("Quick", "teal"), n = await T.C.createNote(b.id, "S1P1", null); await type(T, n.id, "<p>on the empty tablet</p>");
  T.offline = false; await settle([T, L], 3); eq("what he wrote there goes to the laptop", /on the empty tablet/.test(await say(L, n.id))); eq("the settings he had come to it", ((await T.C.getMeta("cfg", null)) || {}).theme === "dark"); const bad = await agree([T, L], srv); eq("both devices and the server have the same", !bad.length, bad); await end();
});
for (const gone of ["margin", "margin-sync"]) await part("only one of the browser's two databases is gone: " + (gone === "margin" ? "the notes" : "what sync had noted"), async () => {
  const { srv, T, L, p, pic, end } = await library(), was = everything(srv), said = await Promise.all(p.map(x => say(T, x))); await add(L, p[0], "meanwhile"); await L.sync(); const c = copyOf(T.idb); delete c.dbs[gone]; await reopen(T, c); await settle([T, L], 3);
  eq("every page is there, also what came meanwhile", (await Promise.all(p.map(x => say(T, x)))).every((h, i) => h === said[i] + (i ? "" : " meanwhile")), await Promise.all(p.map(x => say(T, x)))); eq("the pictures have their bytes", !!(await T.C.getAsset(pic[0]) || {}).blob && !!(await T.C.getAsset(pic[1]) || {}).blob);
  eq("nothing was taken for thrown away", srv.db.prepare("SELECT COUNT(*) AS n FROM records WHERE deleted = 1 AND store = 'notes'").get().n === 1); const bad = await agree([T, L], srv); eq("both devices and the server have the same", !bad.length, bad); await end();
});

/* ======================= 3. a device with the notes of an earlier day ======================= */
/* A copy of the browser's data as it was: an old tablet out of the drawer, a restored profile, a machine set back. `day`: how old it is */
const aged = (idb, day) => { const c = copyOf(idb), kv = c.dbs["margin-sync"].stores.kv.map; for (const k of ["day", "told"]) if (kv.get(k)) kv.get(k).v -= day * DAY; return c; };
for (const [how, day] of [["an old tablet out of the drawer, last month's notes on it", 31], ["the tablet is set back to this morning", 0.2]]) for (const wrote of [false, true]) await part(how + (wrote ? ", and he writes on it before it has copied anything" : ""), async () => {
  const { srv, T, L, nb, p, pic, end } = await library(), then = aged(T.idb, day);
  /* a month of work on both */
  await add(T, p[0], "tablet, since then"); await draw(T, p[0], strokes("since", 5), ["p0_1"]); await add(L, p[0], "laptop, since then"); await settle([T, L], 2); const im = await photo(T, p[2], 19); await T.C.saveAsset(pic[0], { orig: pixels(60000, 3), blob: pixels(9000, 23), w: 90, h: 70 });
  const n = await T.C.createNote(nb.id, "since then", null); await type(T, n.id, "<p>a page since then</p>"); await draw(T, n.id, strokes("np", 4)); await T.C.deleteNote(p[5]); await L.C.deleteNote(p[7]); await settle([T, L], 3);
  for (const d of [T, L]) for (const i of await d.C.trash()) if (i.id === p[7]) await d.C.purgeItem("note", i.id);                       /* one is erased for good, on both */
  await settle([T, L], 2); if (wrote) T.offline = true; await reopen(T, then);
  if (wrote) { await type(T, p[0], "<p>on the old copy</p>" + (await T.C.getNote(p[0])).html); await draw(T, p[0], strokes("old", 2)); await add(T, p[3], "and here"); T.offline = false; }
  await settle([T, L], 4); const a = await say(T, p[0]), b = await say(L, p[0]);
  eq("the page both worked on has everything on both", a === b && /tablet, since then/.test(a) && /laptop, since then/.test(a) && (!wrote || /on the old copy/.test(a)), [a, b]);
  const i = await ink(T, p[0]); eq("its handwriting too, and what was rubbed out stays out", i === await ink(L, p[0]) && /since4/.test(i) && !/p0_1/.test(i) && (!wrote || /old1/.test(i)), [i, await ink(L, p[0])]);
  eq("what this very tablet had made since then comes back to it: the page, the picture, the crop", /a page since then/.test(await say(T, n.id)) && /np3/.test(await ink(T, n.id)) && ((await T.C.getAsset(im) || {}).blob || {}).size === 60000 && ((await T.C.getAsset(pic[0]) || {}).blob || {}).size === 9000, [await say(T, n.id), ((await T.C.getAsset(im) || {}).blob || {}).size, ((await T.C.getAsset(pic[0]) || {}).blob || {}).size]);
  eq("what was thrown away meanwhile does not come back", /trash/.test(await say(T, p[5])) && /trash|not here/.test(await say(T, p[7])) && /trash|not here/.test(await say(L, p[7])), [await say(T, p[5]), await say(T, p[7]), await say(L, p[7])]);
  const bad = await agree([T, L], srv); eq("both devices and the server have the same", !bad.length, bad); await end();
});
await part("the battery dies: the last lines had gone to the server and are not on the tablet's own disk", async () => {
  for (const back of ["at once", "after he has written on"]) for (const sent of [1, 2]) {
    const { srv, T, L, p, end } = await library(), before = copyOf(T.idb); for (let i = 0; i < sent; i++) { await type(T, p[0], (await T.C.getNote(p[0])).html.replace("page 0", "page 0 written" + i)); await draw(T, p[0], strokes("lost" + i, 2)); await T.sync({ hand: 1 }); }
    if (back !== "at once") T.offline = true; await reopen(T, before); if (back !== "at once") { await type(T, p[0], (await T.C.getNote(p[0])).html.replace("first line", "first line afterwards")); await draw(T, p[0], strokes("after", 2)); await T.C.setMeta("x", 1); T.offline = false; }
    await settle([T, L], 3); const h = await say(T, p[0]), k = await ink(T, p[0]), ok = Array.from({ length: sent }, (_, i) => i).every(i => h.includes("written" + i) && k.includes("lost" + i + "1")) && (back === "at once" || (h.includes("afterwards") && k.includes("after1")));
    const bad = await agree([T, L], srv); eq(`${sent} sending${sent > 1 ? "s" : ""} forgotten, copied ${back}: all of it is there, on both`, ok && !bad.length, [h, k, bad]); await end();
  }
});
await part("the tablet is set back, and the server is new as well", async () => {
  for (const wrote of [false, true]) { const { srv, T, L, nb, p, end } = await library(), then = aged(T.idb, 0.2); await add(T, p[0], "sent and forgotten"); const n = await T.C.createNote(nb.id, "x", null); await type(T, n.id, "<p>begun</p>"); const later = aged(T.idb, 0.2); await add(T, n.id, "and gone on"); await settle([T, L], 3);
    for (const c of [then, later]) { putBack(srv, null); await reopen(T, c); if (wrote) await add(T, p[0], "on the old copy"); await T.sync(); await T.sync(); L.skew += 11 * 60000; await settle([L, T], 3); }
    const h = await say(L, p[0]), g = await say(L, n.id), bad = await agree([T, L], srv); eq((wrote ? "written on before it copies" : "copied at once") + ": what only the laptop still knows of the tablet's words is not taken away by the older copy", /sent and forgotten/.test(h) && (!wrote || /on the old copy/.test(h)) && /begun and gone on/.test(g) && !bad.length, [h, g, bad]); await end(); }
});
await part("the browser's data was copied to a second computer: two devices that take themselves for the same one", async () => {
  const { srv, T, L, p, end } = await library(), Z = await makeDevice("twin", srv); await reopen(Z, copyOf(T.idb)); eq("(they have one name)", Z.C.deviceId() === T.C.deviceId()); await T.sync(); await Z.sync();
  await type(T, p[0], "<p>one</p>" + (await T.C.getNote(p[0])).html); await add(T, p[1], "only here"); await add(Z, p[0], "two"); await T.sync(); await Z.sync(); await settle([T, Z], 2); for (const d of [T, Z]) d.skew += 11 * 60000; await settle([T, Z, L], 3);
  const all = []; for (const d of [T, Z, L]) all.push(await say(d, p[0]) + " / " + await say(d, p[1])); eq("what each wrote is on all of them", all.every(h => /one page 0/.test(h) && /two/.test(h) && /only here/.test(h)), all); await end(Z);
});

/* ======================= 4. a wrong clock ======================= */
const versions = async (d, id) => { const l = []; await d.C.eachRecord("assets", a => { if (a.kind === "version" && a.noteId === id) l.push(a.html.replace(/<[^>]*>/g, " ")); }); return l.join(" | "); };
for (const [how, off] of [["a year ahead", YEAR], ["in 1970", -Date.now() + 3 * DAY]]) await part("the tablet's clock stands " + how, async () => {
  const { srv, T, L, nb, p, end } = await library(); T.skew = off; await reopen(T);
  await add(T, p[0], "tablet, wrong clock"); await draw(T, p[0], strokes("wt", 3), ["p0_0"]); await add(L, p[0], "laptop, right clock"); await draw(L, p[0], strokes("wl", 3), ["p0_1"]); await settle([T, L], 3); const a = await say(T, p[0]);
  eq("both wrote on one page: all of it is there", a === await say(L, p[0]) && /tablet, wrong/.test(a) && /laptop, right/.test(a) && await ink(L, p[0]) === "p0_2,p0_3,wl0,wl1,wl2,wt0,wt1,wt2", [a, await ink(L, p[0])]);
  await type(T, p[1], "<p>the voltage is 5 by the tablet</p>"); await wait(4); await type(L, p[1], "<p>the voltage is 7 by the laptop</p>"); await settle([T, L], 3); const one = await say(L, p[1]), other = await versions(L, p[1]);
  eq("the very same words changed on both, the laptop's later in truth: one is on the page, the other is kept beside it", one === await say(T, p[1]) && /5 by/.test(one + other) && /7 by/.test(one + other), [one, other]);
  const n = await T.C.createNote(nb.id, "made with a wrong clock", null); await type(T, n.id, "<p>new with a wrong clock</p>"); await T.C.deleteNote(p[5]); await settle([T, L], 2); await L.C.restoreNote(p[6]); await settle([L, T], 2);
  T.skew = 0; await reopen(T); await settle([T, L], 2);                                                    /* the clock is right again */
  await add(T, p[0], "tablet, right again"); await draw(T, p[0], strokes("ra", 2)); await add(L, p[0], "laptop, still right"); await settle([T, L], 3); const b = await say(L, p[0]);
  eq("the clock is right again: what is written now arrives, and nothing older comes over it", b === await say(T, p[0]) && ["tablet, wrong", "laptop, right clock", "tablet, right again", "laptop, still right"].every(w => b.includes(w)) && /ra1/.test(await ink(L, p[0])), b);
  await type(L, n.id, "<p>rewritten on the laptop</p>"); await settle([L, T], 2); await type(T, n.id, "<p>rewritten on the tablet</p>"); await settle([T, L], 2); eq("a page from the wrong time can be rewritten", /^rewritten on the tablet$/.test(await say(L, n.id)), await say(L, n.id));
  await L.C.deleteNote(p[3]); await settle([L, T], 2); eq("thrown away is thrown away, taken out is out, on both", /trash/.test(await say(T, p[3])) && /trash/.test(await say(L, p[5])) && !/trash/.test(await say(T, p[6])), [await say(T, p[3]), await say(L, p[5]), await say(T, p[6])]);
  const bad = await agree([T, L], srv); eq("both devices and the server have the same", !bad.length, bad); await end();
});
await part("the trash and a wrong clock", async () => {
  const { srv, T, L, p, end } = await library(); await T.C.deleteNote(p[0]); await T.C.purgeExpired(); T.skew = YEAR; await reopen(T); for (let i = 0; i < 3; i++) { await T.C.purgeExpired(); T.skew += DAY; }
  eq("a clock a year ahead does not empty the trash for good", /trash/.test(await say(T, p[0])) && /p0_3/.test(await ink(T, p[0]) || JSON.stringify([...T.idb.dbs.margin.stores.assets.map.values()].filter(a => a.noteId === p[0]))), await say(T, p[0]));
  T.skew = -Date.now() + DAY; await T.C.deleteNote(p[1]); T.skew = 0; await T.C.purgeExpired(); eq("nor does a page thrown away in 1970 go for good when the clock is right again", /trash/.test(await say(T, p[1])), await say(T, p[1]));
  let gone = 0; for (let i = 0; i < 40 && !gone; i++) { T.skew += DAY; await T.C.purgeExpired(); if (!await T.C.getNote(p[0])) gone = i + 1; }
  eq("after thirty days that have really been, it is emptied as ever", gone >= 29 && gone <= 32, gone); await end();
});
await part("the clock jumps back in the middle", async () => {
  const { srv, T, L, p, end } = await library(); T.skew = YEAR; await draw(T, p[0], Array.from({ length: 900 }, (_, i) => ({ id: "big" + i, t: i, tool: "pen", colour: "ink", width: 2, pts: Array.from({ length: 60 }, (_, j) => (i * j) % 700 + .25) }))); await T.sync(); await wait(5);
  await draw(T, p[0], strokes("later", 2)); await T.sync(); T.skew = 0; await T.sync(); T.skew = 60000; await T.sync(); await L.sync(); eq("a page full of handwriting, written on after the jump, is sent within a minute, not next year", /later1/.test(await ink(L, p[0])), (await ink(L, p[0])).slice(0, 80));
  T.skew = YEAR; await reopen(T); await T.E.setkv("day", Date.now() + YEAR); T.skew = 0; await reopen(T); await L.C.saveNote(p[1], { starred: true }); await L.sync(); srv.stats.reset(); await T.sync(); eq("the daily look over the whole list does not wait for next year either", (srv.stats.byPath["GET /index"] || 0) >= 1 && Math.abs(await T.E.kv("day") - Date.now()) < DAY, [srv.stats.byPath, await T.E.kv("day")]); await end();
});
await part("rubbed out with one clock, brought back with another", async () => {
  /* the app's own two lines that say "rubbed out" and "back again" */
  const body = /S\.markGone = function\(ids\)\{[\s\S]*?\n    \};[\s\S]*?S\.markBack = function\(ids\)\{[\s\S]*?\n    \};/.exec(html)[0], surface = (d, a) => { const s = { strokes: a.strokes.slice(), removed: { ...a.removed }, restored: { ...a.restored } }; class D extends Date { static now() { return Date.now() + d.skew; } } new Function("S", "Date", body)(s, D); return s; };
  const save = (d, id, s, known) => d.C.saveInk(id, { strokes: s.strokes, removed: s.removed, restored: s.restored }, known);
  for (const [how, first, then] of [["a year ahead, then right", YEAR, 0], ["set right by half a minute in between", 0, -30000]]) {
    const { srv, T, L, p, end } = await library(); T.skew = first; let a = await T.C.getPageInk(p[0]), known = T.C.inkSigs(a.strokes), s = surface(T, a), out = s.strokes.find(x => x.id === "p0_2"); s.strokes = s.strokes.filter(x => x !== out); s.markGone(["p0_2"]); await save(T, p[0], s, known); await settle([T, L], 1);
    T.skew = then; a = await T.C.getPageInk(p[0]); known = T.C.inkSigs(a.strokes); s = surface(T, a); s.strokes.push(out); s.markBack(["p0_2"]); await save(T, p[0], s, known); await settle([T, L], 2);
    eq(`${how}: Undo brings the stroke back, on both`, /p0_2/.test(await ink(T, p[0])) && /p0_2/.test(await ink(L, p[0])), [await ink(T, p[0]), await ink(L, p[0])]);
    T.skew = then - 60000; a = await T.C.getPageInk(p[0]); known = T.C.inkSigs(a.strokes); s = surface(T, a); s.strokes = s.strokes.filter(x => x.id !== "p0_2"); s.markGone(["p0_2"]); await save(T, p[0], s, known); await settle([T, L], 2); eq(`${how}: rubbed out once more it is gone, on both`, !/p0_2/.test(await ink(T, p[0]) + await ink(L, p[0])), [await ink(T, p[0]), await ink(L, p[0])]); await end();
  }
});

await part("the daily safety copies and a clock that was a year ahead", async () => {
  /* the app's own lines, with a store in memory */
  const src = /  function lately\(t, ms\)\{[\s\S]*?\n  function safetyCopy\(why, big\)\{[\s\S]*?\n  \}\n/.exec(html)[0], t0 = Date.now(); let skew = YEAR, l = [];
  class D extends Date { static now() { return t0 + skew; } } const store = { put: c => { l.push(c); return {}; }, delete: at => { l = l.filter(c => c.at !== at); return {}; } };
  const safe = { list: async () => l.slice().sort((a, b) => b.at - a.at), tx: async (a, b, fn) => { fn(store); } };
  const copy = new Function("safe", "C", "squeeze", "navigator", "window", "Date", "var copying = null;\n" + src + "\nreturn safetyCopy;")(safe, { allNotes: async () => [1, 2], exportFile: async () => new Blob(["x"]) }, async b => b, {}, { console }, D);
  for (let i = 0; i < 7; i++) { await copy(""); skew += DAY; } eq("(a week with the clock a year ahead: five copies)", l.length === 5, l.length);
  skew = 0; await copy(""); eq("the clock is right again: today's copy is made", l.some(c => Math.abs(c.at - t0) < DAY), l.map(c => Math.round((c.at - t0) / DAY)));
  for (let i = 0; i < 6; i++) { skew += DAY; await copy(""); await copy(""); } eq("one a day, and they are the ones that stay", l.length === 5 && l.every(c => c.at < t0 + 30 * DAY), l.map(c => Math.round((c.at - t0) / DAY)));
});

/* ======================= 5. half a backup file, and other files ======================= */
const alone = async idb => { const C = loadCore(html, { idb: idb || new FakeIDB(), SyncCore: S }); await C.open(); return { C, skew: 0, idb: idb }; };
const rows = async d => { const o = {}; for (const s of ["notebooks", "notes", "sections", "chunks", "groups", "assets"]) await d.C.eachRecord(s, r => { o[s + "/" + r.id] = r; }); return o; };
const shape = async o => { const l = []; for (const k of Object.keys(o).sort()) l.push(k + " " + S.print(k.split("/")[0], o[k]) + " " + (o[k].deletedAt || 0) + " " + (await sum(o[k].blob)) + " " + (await sum(o[k].orig))); return l; };
/* a library with one of everything, and letters that are three and four bytes long */
async function shelf() {
  const d = await alone(), C = d.C, nb = await C.createNotebook("भौतिकी \"1\" {a}", "slate"), sec = await C.createSection(nb.id, "Waves"), p = [];
  for (let i = 0; i < 5; i++) { const n = await C.createNote(nb.id, "S1P" + (i + 1), i < 3 ? sec.id : null); p.push(n.id); await type(d, n.id, `<p>पृष्ठ ${i} 😀 the words of page ${i} \\ {x</p>`); await draw(d, n.id, strokes("b" + i + "_", 3)); }
  const pic = await photo(d, p[0], 3); await C.saveAsset(pic, { orig: pixels(5000, 3), blob: pixels(4000, 4) }); await photo(d, p[1], 5);
  const aud = await C.createAudio(p[1], pixels(9000, 8), 1000, 3, [{ t: 0, noteId: p[1] }]); await C.setMeta("cfg", { theme: "dark" }); return { d, p, nb, pic, aud: aud.id };
}
const plainWords = m => typeof m === "string" && m.length > 10 && m.length < 260 && !/JSON|token|position|undefined|object|Unexpected|Error/.test(m);
/* the app's own lines that put the report into words */
const words = new Function(/  function some\(n, one, many\)\{[\s\S]*?\n  function importReport\(r\)\{[\s\S]*?\n  \}\n/.exec(html)[0] + "\nreturn importReport;")();
const open = async (d, blob, mode = "both") => { try { const r = await d.C.importFile(blob, { mode }); return { r, says: words(r) }; } catch (e) { return { no: true, says: e.message }; } };

await part("a backup file cut off, at every place that matters", async () => {
  const { d, p } = await shelf(), file = await d.C.exportFile({ bytes: "all" }), raw = new Uint8Array(await file.arrayBuffer()), text = await file.text(), full = await rows(d), enc = new TextEncoder(), at = c => enc.encode(text.slice(0, c)).length;
  const border = text.indexOf('"assets":[') + 10, cuts = new Set([1, 2, at(border) - 1, at(border), at(border) + 1, raw.length - 1, raw.length - 2, raw.length - 3]);
  for (const m of text.matchAll(/\},\{"id":"(?:nt|ink|img|aud|nb)_|\],"|पृ|😀/g)) for (const k of [0, 1, 2]) cuts.add(at(m.index) + k); for (let i = 1; i < 25; i++) cuts.add(Math.floor(raw.length * i / 25));
  const ends = JSON.parse(text).assets.map(a => { const t = JSON.stringify(a); return ["assets/" + a.id, at(text.indexOf(t) + t.length)]; }), whole = upTo => ends.filter(e => e[1] <= upTo).map(e => e[0]);
  /* where each record of the words ends: what is whole before the cut has to come in (A10, 2 Jan 2027: until then a file cut off among its pages was refused whole) */
  const J = JSON.parse(text), till = {}; for (const s of ["notebooks", "notes", "sections", "chunks", "groups"]) for (const r of J[s] || []) { const t = JSON.stringify(r); till[s + "/" + r.id] = at(text.indexOf(t) + t.length); } const firstEnd = Math.min(...Object.entries(till).filter(e => /^note/.test(e[0])).map(e => e[1]));
  const bad = []; let nothing = 0, half = 0;
  for (const c of [...cuts].filter(c => c > 0 && c < raw.length).sort((a, b) => a - b)) {
    const E = await alone(), own = await E.C.createNotebook("mine", "teal"), n = await E.C.createNote(own.id, "S1P1", null); await type(E, n.id, "<p>was here before</p>"); const before = await shape(await rows(E)), x = await open(E, new Blob([raw.slice(0, c)])), now = await rows(E), after = await shape(now);
    if (!plainWords(x.says)) bad.push(c + ": it says " + x.says); if (before.some(l => !after.includes(l))) bad.push(c + ": what was here has changed");
    if (x.no) { nothing++; if (after.length !== before.length) bad.push(c + ": it says no, and has written " + (after.length - before.length) + " records all the same"); if (c > firstEnd) bad.push(c + ": there is something whole in this file, and nothing came in"); continue; }
    half++; if (!/cut off/.test(x.says)) bad.push(c + ": it does not say that the file is cut off: " + x.says);
    const miss = Object.keys(full).filter(k => !k.startsWith("assets/") && !now[k] && (c >= at(border) || till[k] <= c)); if (miss.length) bad.push(c + ": not there: " + miss); const pics = whole(c).filter(k => !now[k] || S.print("assets", now[k]) !== S.print("assets", full[k])); if (pics.length) bad.push(c + ": whole in the file and not taken in: " + pics);
    const y = await open(E, file); if (y.no) bad.push(c + ": the whole file afterwards is refused: " + y.says);
    const end = await shape(await rows(E)); for (const l of await shape(full)) if (!end.includes(l)) { bad.push(c + ": still different after the whole file: " + l); break; }
  }
  eq(`${nothing + half} places: nothing here is touched, all words and every whole attachment come in or nothing does, in one plain sentence; the whole file fills up the rest`, !bad.length && half > 20 && nothing > 1, [nothing, half, bad.slice(0, 6)]);
});
await part("a file longer than one stretch of reading: the border falls into the middle of a letter", async () => {
  const bad = []; for (let shift = 0; shift < 3; shift++) { const A = await alone(), nb = await A.C.createNotebook("x".repeat(shift + 1), "slate"), n = await A.C.createNote(nb.id, "S1P1", null), long = "<p>" + "नमस्ते😀 ".repeat(200000) + "</p>"; await type(A, n.id, long); const f = await A.C.exportFile({ bytes: "all" }), B = await alone(), x = await open(B, f); if (x.no || (await B.C.getNote(n.id)).html !== long) bad.push([shift, f.size, x.says]); }
  eq("every letter arrives", !bad.length, bad);
});
await part("a damaged place in the middle of a backup file", async () => {
  const { d, p, pic, aud } = await shelf(), text = await (await d.C.exportFile({ bytes: "all" })).text(), full = await rows(d), cut = (a, b, by) => text.slice(0, a) + by + text.slice(b), i = text.indexOf('{"id":"' + pic + '"'), mid = text.indexOf('"data":"', i) + 900;
  for (const [how, t] of [["one letter of a picture's record is wrong", cut(text.indexOf('"kind"', i) + 5, text.indexOf('"kind"', i) + 6, "")], ["a stretch of nothing in the picture (a bad place on the disk)", cut(mid, mid + 512, "\0".repeat(512))], ["a stretch of rubbish with a quotation mark in it", cut(mid, mid + 300, 'q"w{e' + "z".repeat(295))], ["rubbish with two marks and brackets", cut(mid, mid + 300, '"]}{[" ' + "z".repeat(293))], ["the picture stops and the next thing begins", cut(mid, text.indexOf('},{"id":"', mid) - 9, "")]]) {
    const E = await alone(), x = await open(E, new Blob([t])), now = await rows(E), miss = Object.keys(full).filter(k => !now[k]); eq(how + ": everything else comes in, and it says so", !x.no && miss.length <= 1 && miss.every(k => k === "assets/" + pic) && /damaged/.test(x.says) && plainWords(x.says), [x.says, miss]);
  }
  const E = await alone(), own = await E.C.createNotebook("mine", "teal"), was = await shape(await rows(E)), n = text.indexOf('{"id":"' + p[2] + '"'), x = await open(E, new Blob([cut(n + 3, n + 5, "")])); const now = await rows(E), after = await shape(now), miss = Object.keys(full).filter(k => !now[k]), all = Object.values(now).map(r => r.html || "").join("\n");
  eq("a page's own record is broken (A10; it was refused whole): every other one comes in, its words too, what was here is as it was, in one plain sentence", !x.no && plainWords(x.says) && /damaged/.test(x.says) && miss.every(k => k === "notes/" + p[2]) && /the words of page 2 /.test(all) && was.every(l => after.includes(l)), [x.says, miss]);
});
await part("files that are something else", async () => {
  const E = await alone(), nb = await E.C.createNotebook("mine", "teal"), n = await E.C.createNote(nb.id, "S1P1", null); await type(E, n.id, "<p>was here before</p>"); const was = JSON.stringify(await shape(await rows(E)));
  for (const [what, b] of [["an empty file", new Blob([])], ["only blanks", new Blob(["  \n "])], ["a picture", pixels(5000000, 7)], ["the notes of another program", new Blob(['{"app":"other","version":3,"notes":[{"id":"x","html":"y"}],"assets":[{"id":"img_x"}]}'])], ["a list", new Blob(['[{"id":"nt_1","html":"<p>a</p>"}]'])], ["null", new Blob(["null"])], ["a web page", new Blob(["<!doctype html><html><body>sign in to download</body></html>"])]]) {
    const x = await open(E, b); eq(what + ": refused in one plain sentence, nothing touched", x.no && plainWords(x.says) && was === JSON.stringify(await shape(await rows(E))), x.says); }
});
await part("a whole backup whose parts stand in another order (sorted by another program, or written long ago): attachments before the pages", async () => {
  const { d } = await shelf(), b = JSON.parse(await (await d.C.exportFile({ bytes: "all" })).text()), full = await rows(d), t = JSON.stringify(Object.fromEntries(Object.keys(b).sort().map(k => [k, b[k]])));
  const E = await alone(), x = await open(E, new Blob([t])), now = await rows(E), miss = Object.keys(full).filter(k => !now[k]); eq("everything comes in", t.indexOf('"assets"') < t.indexOf('"notes"') && !x.no && !miss.length && plainWords(x.says), [x.says, miss]);
  { const { notes, ...rest } = b, G = await alone(), z = await open(G, new Blob([JSON.stringify({ ...rest, notes })])), has = await rows(G); eq("also with the notebooks before them and only the pages behind", !z.no && Object.keys(full).every(k => has[k]), z.says); }
  const F = await alone(), y = await open(F, new Blob([t.slice(0, t.indexOf('"notes"') + 200)])); eq("cut off before the pages: it says so, and no page and no notebook is made", y.no && /cut off/.test(y.says) && plainWords(y.says) && !(await F.C.allNotes()).length && !(await F.C.allNotebooks()).length, y.says);
});
await part("a backup of a newer version of the app", async () => {
  const { d, p } = await shelf(), b = JSON.parse(await (await d.C.exportFile({ bytes: "all" })).text()); b.format += 3; b.schema += 2; b.boards = [{ id: "bd_1", name: "something new" }]; b.notes[0].mood = "new"; const { assets, ...head } = b, t = JSON.stringify({ ...head, assets });
  const E = await alone(), x = await open(E, new Blob([t])); eq("what is known comes in, a field nobody knows is kept with its page, and it says what to do", !x.no && (await E.C.allNotes()).length === b.notes.length && (await E.C.getNote(b.notes[0].id)).mood === "new" && /newer version/.test(x.says) && plainWords(x.says), x.says);
});
await part("a file opened on a device that has newer notes", async () => {
  for (const mode of ["both", "newest", "mine", "theirs"]) { const { d, p, pic } = await shelf(), file = await d.C.exportFile({ bytes: "all" }); await wait(3);
    await add(d, p[0], "newer line"); await draw(d, p[0], strokes("newer", 2), ["b0_0"]); await type(d, p[1], "<p>all rewritten</p>"); await d.C.saveAsset(pic, { blob: pixels(3000, 9), w: 55, h: 44 }); await d.C.deleteNote(p[3]); const was = await rows(d), x = await open(d, file, mode), now = await rows(d), all = Object.values(now).filter(r => !r.deletedAt).map(r => r.html || "").join(" ");
    if (mode !== "theirs") eq(`"${mode}": nothing newer is written over`, JSON.stringify(await shape(was)) === JSON.stringify((await shape(now)).filter(l => was[l.split(" ")[0]])), x.says);
    eq(`"${mode}": no word that stood here is nowhere`, /newer line/.test(all) && /all rewritten/.test(all), x.says); }
  const { d, p } = await shelf(), file = await d.C.exportFile({ bytes: "all" }); await wait(3); await type(d, p[2], "<p>one line of it was struck out since</p>"); await type(d, p[2], "<p></p>"); const x = await open(d, file); eq("words that the newer page has no more: the page stays, and it says so", /newer/.test(x.says) && (await d.C.getNote(p[2])).html === "<p></p>", x.says);
  /* two devices that were never copied to one another: the laptop's line was written first, the tablet struck another one out later */
  const T = await shelf(), L = await alone(); await open(L, await T.d.C.exportFile({ bytes: "all" })); await wait(3); await add(L, T.p[0], "written on the laptop"); await wait(3); await type(T.d, T.p[0], "<p></p>"); await open(L, await T.d.C.exportFile({ bytes: "all" }));
  eq("a page that says less, saved later on the other device, does not take the words away here", /written on the laptop/.test((await L.C.getNote(T.p[0])).html), (await L.C.getNote(T.p[0])).html);
});
await part("a file whose pages were edited after the ones here, \"whichever was edited last\"", async () => {
  const T = await shelf(), L = await alone(); await open(L, await T.d.C.exportFile({ bytes: "all" })); await wait(3); await add(L, T.p[0], "words of the laptop"); await draw(L, T.p[0], strokes("lap", 2)); await wait(3); await add(T.d, T.p[0], "words of the tablet"); await draw(T.d, T.p[0], strokes("tab", 2), ["b0_1"]);
  const x = await open(L, await T.d.C.exportFile({ bytes: "all" }), "newest"), i = await ink(L, T.p[0]), v = await versions(L, T.p[0]); eq("the file's page is there, the words that stood here are kept beside it, and no stroke is gone but the one rubbed out", /words of the tablet/.test(await say(L, T.p[0])) && /words of the laptop/.test(v) && i === "b0_0,b0_2,lap0,lap1,tab0,tab1", [x.says, await say(L, T.p[0]), v, i]);
});
await part("a file from long ago, with its sections after the attachments", async () => {
  const { d, p } = await shelf(), b = await d.C.exportBundle({}), text = JSON.stringify(b), full = await rows(d); eq("(it is written that way)", text.indexOf('"assets":[') < text.indexOf('"sections":['));
  const E = await alone(), x = await open(E, new Blob([text])), end = await shape(await rows(E)); eq("whole: everything comes in", !x.no && (await shape(full)).every(l => end.includes(l)), x.says);
  const F = await alone(), y = await open(F, new Blob([text.slice(0, text.indexOf('"sections":[') - 2000)])); eq("cut off in the attachments: the pages come in, and it says that the file is cut off", !y.no && /cut off/.test(y.says) && plainWords(y.says) && (await Promise.all(p.map(i => say(F, i)))).every((h, i) => h.includes("the words of page " + i)), y.says);
});
await part("a page was erased for good, sync has told everybody, and he opens an old backup to have it back", async () => {
  const { srv, T, L, p, pic, end } = await library(), file = await T.C.exportFile({ bytes: "all" }), said = await say(T, p[1]); await wait(3); await T.C.deleteNote(p[1]); await settle([T, L], 2); for (const d of [T, L]) await d.C.purgeItem("note", p[1]); await settle([T, L], 1);
  await T.C.importFile(file, { mode: "both" }); await settle([T, L], 3); eq("it is not lost: it lies in the trash (it had been thrown away after the backup was made)", (await say(T, p[1])).endsWith(said), await say(T, p[1]));
  await T.C.restoreNote(p[1]); await settle([T, L], 3); eq("put back from there it stays, on both, with handwriting and the picture's bytes", await say(L, p[1]) === said && await say(T, p[1]) === said && (await ink(L, p[1])).split(",").length === 4 && !!(await L.C.getAsset(pic[1])).blob, [await say(L, p[1]), await ink(L, p[1])]);
  const bad = await agree([T, L], srv); eq("both devices and the server have the same", !bad.length, bad); await end();
});

/* ======================= 6. the storage is full in the middle of it ======================= */
await part("the browser's storage refuses in the middle of opening a backup", async () => {
  const { d } = await shelf(), file = await d.C.exportFile({ bytes: "all" }), full = await rows(d), bad = []; let none = 0, some = 0;
  for (let n = 0; n < 40; n += 1) { const idb = new FakeIDB(), E = await alone(idb), own = await E.C.createNotebook("mine", "teal"), q = await E.C.createNote(own.id, "S1P1", null); await type(E, q.id, "<p>was here before</p>"); const before = await shape(await rows(E)), w0 = idb.writes; let shut = true; Object.defineProperty(idb, "full", { get: () => shut && idb.writes - w0 >= n, set() {} });
    const x = await open(E, file), after = await shape(await rows(E)), whole = after.length === before.length + Object.keys(full).length; if (!plainWords(x.says)) bad.push(n + ": it says " + x.says); if (before.some(l => !after.includes(l))) bad.push(n + ": what was here has changed");
    if (!whole && !/room/.test(x.says)) bad.push(n + ": it does not say why: " + x.says); if (x.no) { none++; if (after.length !== before.length) bad.push(n + ": it says no, and has written all the same"); } else if (!whole) { some++; if (Object.keys(full).some(k => k.startsWith("notes/") && !after.some(l => l.startsWith(k)))) bad.push(n + ": attachments came in and words did not"); }
    shut = false; const y = await open(E, file), end = await shape(await rows(E)); if (y.no || (await shape(full)).some(l => !end.includes(l))) bad.push(n + ": opened again with room, it does not fill up: " + y.says); }
  eq("words first, then what there is room for; it says so; the same file again goes on where it stopped", !bad.length && none > 0 && some > 0, [none, some, bad.slice(0, 5)]);
});

/* ======================= all of it, at any moment ======================= */
/* Quiet worlds: one thing after the other, everybody copies in between, and a list on the side says what must be there: every word and every stroke, and none that was taken out.
   Wild worlds: both write at once, without a net now and then, and a disaster comes in the middle. Then the list says less: what has a holder after the disaster (a device, or the server) must be everywhere at the end. */
async function world(seed, wild) {
  let x = seed * 7919 + (wild ? 77 : 13); const rnd = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; }, ri = n => Math.floor(rnd() * n), pick = l => l[ri(l.length)];
  const o = seed % 3 === 1 ? { part: 700 } : seed % 3 === 2 ? { r2: true } : {}, srv = await server(o), D = [await makeDevice("tablet", srv, o), await makeDevice("laptop", srv, o)], must = new Map(), story = [], old = [], copies = []; let u = 0;
  const nb = await D[0].C.createNotebook("Physics", "slate"), wrong = [], put = (id, w, v) => { if (!must.has(id)) must.set(id, { w: new Set(), s: new Set(), dead: false }); must.get(id)[w].add(v); };
  const page = async d => { const n = await d.C.createNote(nb.id, "S1P" + (++u + 9), null), w = "w" + (++u) + "x"; await type(d, n.id, `<p>${w} begins</p>`); put(n.id, "w", w); return n.id; };
  for (let i = 0; i < 4; i++) await page(D[0]); await settle(D, 3);
  const alive = async d => (await d.C.allNotes()).filter(n => must.has(n.id)), read = h => String(h).match(/\bw\d+x\b/g) || [];
  const act = {
    async write(d) { const n = pick(await alive(d)); if (!n) return; const w = "w" + (++u) + "x", b = S.splitBlocks(n.html); b.splice(ri(b.length + 1), 0, `<p>${w} line</p>`); await type(d, n.id, b.join("")); put(n.id, "w", w); },
    async strike(d) { const n = pick(await alive(d)); if (!n) return; const b = S.splitBlocks(n.html); if (b.length < 2) return; const g = b.splice(ri(b.length), 1)[0]; await type(d, n.id, b.join("")); read(g).forEach(w => must.get(n.id).w.delete(w)); },
    async draw(d) { const n = pick(await alive(d)); if (!n) return; const l = strokes("s" + (++u) + "_", 1 + ri(4)); await draw(d, n.id, l); l.forEach(s => put(n.id, "s", s.id)); },
    async rub(d) { const n = pick(await alive(d)); if (!n) return; const a = await d.C.getPageInk(n.id); if (!a || !a.strokes.length) return; const s = pick(a.strokes).id; await draw(d, n.id, [], [s]); must.get(n.id).s.delete(s); },
    async page(d) { await page(d); }, async pic(d) { const n = pick(await alive(d)); if (n) await photo(d, n.id, ++u); },
    async bin(d) { const l = await alive(d); if (l.length < 3) return; const n = pick(l); await d.C.deleteNote(n.id); must.get(n.id).dead = true; },
    async unbin(d) { const t = (await d.C.trash()).filter(i => must.has(i.id)); if (!t.length) return; const id = pick(t).id; await d.C.restoreNote(id); must.get(id).dead = false; },
    async copy() { await settle(D.filter(d => !d.offline), 1); }
  };
  /* what somebody still has after a disaster */
  const held = async () => { const all = JSON.stringify(srv.db.prepare("SELECT body FROM records").all()) + JSON.stringify(await Promise.all(D.map(d => d.all()))); for (const p of must.values()) { for (const w of p.w) if (!all.includes(w)) p.w.delete(w); for (const s of p.s) if (!all.includes('"' + s + '"') && !all.includes('\\"' + s + '\\"')) p.s.delete(s); } };
  const bad = {
    async serverBack() { if (!old.length) return; putBack(srv, pick(old)); }, async serverNew() { putBack(srv, null); },
    async deviceBack(d) { const c = copies.filter(c => c.d === d); if (!c.length) return; await reopen(d, aged(pick(c).idb, pick([0, 0, 31]))); }, async deviceNew(d) { await reopen(d, new FakeIDB()); },
    async clock(d) { d.skew = pick([0, 0, YEAR, -Date.now() + 5 * DAY, -40000, 3600000]); if (ri(2)) await reopen(d); }, async restart(d) { await reopen(d); }
  };
  const same = async when => { const all = await Promise.all(D.map(d => d.all())); for (const [i, d] of D.entries()) { const a = all[i]; if (d.E.state.err) wrong.push(when + ": " + d.name + " reports " + d.E.state.err);
      for (const [id, p] of must) { const n = a["notes/" + id], k = Object.values(a).filter(r => r.kind === "page" && r.noteId === id && !r.deletedAt).flatMap(r => r.strokes.map(s => s.id)), dead = !n || !!n.deletedAt, kept = Object.values(a).filter(r => r.kind === "version" && r.noteId === id).map(r => r.html).join(" ");
        if (!wild) { if (!n) { if (p.w.size) wrong.push(when + ": " + d.name + " has not the page of " + [...p.w]); continue; } if (dead !== p.dead) { wrong.push(when + ": " + d.name + ": the page of " + [...p.w] + (dead ? " is in the trash" : " is out of the trash")); continue; }
          const w = [...new Set(read(n.html))].sort().join(), m = [...p.w].sort().join(); if (w !== m) wrong.push(when + ": " + d.name + " reads " + w + ", must be " + m); if (!dead && k.sort().join() !== [...p.s].sort().join()) wrong.push(when + ": " + d.name + " sees strokes " + k + ", must be " + [...p.s]); }
        else if (!p.dead) { const t = (n ? n.html : "") + kept, no = [...p.w].filter(w => !t.includes(w)), ns = [...p.s].filter(s => !k.includes(s)); if (no.length || ns.length) wrong.push(when + ": " + d.name + " has lost " + no + " " + ns + (dead ? " (the page is " + (n ? "in the trash" : "not here") + ")" : "")); } } } };
  const mild = ["write", "write", "write", "draw", "draw", "rub", "strike", "page", "pic", "bin", "unbin"], worst = ["serverBack", "serverBack", "serverNew", "deviceBack", "deviceBack", "deviceNew", "clock", "clock", "restart"];
  for (let i = 0; i < 34 && !wrong.length; i++) {
    const d = pick(D), harm = i > 6 && ri(4) === 0, k = harm ? pick(worst) : pick(wild ? [...mild, "copy", "copy", "copy"] : mild); story.push(d.name[0] + ":" + k);
    if (wild && !harm) d.offline = ri(4) === 0; if (harm) { await bad[k](d); if (k !== "clock" && k !== "restart") await held(); } else await act[k](d);
    if (!wild) { if (harm) D.forEach(z => { z.skew += 11 * 60000; }); await settle(D, harm ? 5 : 3); await same(i + " " + k); }
    if (ri(3) === 0) { old.push(photoOf(srv)); } if (ri(4) === 0) copies.push({ d, idb: copyOf(d.idb) });
  }
  D.forEach(d => { d.offline = false; d.skew += 11 * 60000; }); for (let i = 0; i < 6; i++) for (const d of D) await d.sync({ hand: 1 }); await same("at the end"); if (!wrong.length) wrong.push(...await agree(D, srv, o));
  D.forEach(d => { d.E.close(); d.C.close(); }); await srv.close(); return { wrong, story };
}
for (const wild of [false, true]) await part(wild ? "wild worlds: both write at once, and disasters in the middle of it" : "quiet worlds: one disaster after the other, and a list of what must be there", async () => {
  /* those that once found something are always among them */
  const list = [...Array.from({ length: SEEDS }, (_, i) => FIRST + i), ...(/^\d+$/.test(process.argv[2]) ? [] : wild ? [129, 138, 1146, 3036, 3058] : [3092, 3184])], bad = [];
  for (const seed of list) { let r; try { r = await world(seed, wild); } catch (e) { r = { wrong: ["it stopped: " + (e.stack || e)], story: [] }; } if (r.wrong.length) bad.push("world " + seed + ": " + r.wrong.slice(0, 3).join("; ") + "   [" + r.story.join(" ") + "]"); }
  eq(`${list.length - bad.length} of ${list.length} worlds ended as they must`, !bad.length, bad.length); bad.slice(0, 5).forEach(b => console.log("     " + b.slice(0, 1500)));
});

console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
