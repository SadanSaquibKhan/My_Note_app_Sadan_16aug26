/* The big reading, helper 15: two devices, made-up histories at random (findings only).

   Built on tests/syncsim.mjs (the real storage out of index.html, the real sync-client.js, the real server program), but it looks at what
   that one does not: notebooks, sections, chunks, folders and titles; moving a page to another notebook; taking a page or a notebook out of
   the trash; one page erased for good; Undo of a rub-out; time that passes (minutes, days, more than the 30 days of the trash), clocks that
   jump while the app is open; and it asks harder questions at the end:
     same      both devices hold the same, and nothing waits or reports an error
     words     every word typed is on a living page of a living notebook or in a kept version, unless somebody struck it out or threw the page away
               (and a page taken out of the trash again counts as not thrown away)
     strokes   the same for handwriting; and a stroke that was rubbed out has not come back
     pictures  every picture shown on a page is there, with its bytes, on both
     old       a title, a name or the shape of a stroke that somebody had already replaced has not come back
   Two ways of playing: "free" (both write, offline, at the same moment, killed half-way) and "turns" (one writes, both sync, the next one: then
   the sync may not change anything at all of what the writer had).

   Every step has a random number of its own, so a history can be shortened by leaving steps out:
     node tests/_big-15-twodev.mjs [how many] [first seed] [free|turns]
     node tests/_big-15-twodev.mjs shrink <seed> <free|turns>            the shortest history that still shows it
   A history written by hand: export run(steps, options). */
import { fileURLToPath } from "node:url"; import path from "node:path"; import { createRequire } from "node:module";
/* one made-up clock for the server and both devices: it goes on a little with every look at it, and as far as a step says */
let vt = 1767225600000; const tick = () => Math.floor(vt += 0.02); Date.now = tick;
const { makeDevice, copyOf } = await import("./syncsim.mjs"); const { startSyncServer } = await import("./_syncserver.mjs");
const S = createRequire(import.meta.url)("../sync-client.js");
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, ".."), worker = process.env.WORKER || path.join(root, "sync-server/worker.js"), schema = path.join(path.dirname(worker), "schema.sql");
const MIN = 60e3, HOUR = 3600e3, DAY = 86400e3;
const rng = seed => { let x = (seed * 2654435761) >>> 0; const f = () => { x = (x + 0x6D2B79F5) >>> 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return f; };
const WEIGHT = { type: 8, strike: 2, ink: 6, rub: 3, unrub: 2, shift: 2, title: 3, star: 1, tag: 1, page: 3, insert: 1, sec: 2, book: 2, del: 3, undel: 3, delbook: 1, undelbook: 2, delsec: 1, newsec: 1, secname: 1, bookname: 1, newbook: 1,
  chunk: 2, delchunk: 1, folder: 1, infolder: 1, delfolder: 1, pic: 2, crop: 2, uncrop: 1, picout: 1, picback: 1, dup: 1, purge1: 1, purge: 1, cfg: 1, sync: 10, race: 4, net: 2, lost: 1, restart: 1, kill: 2, wait: 5, clock: 1 };
const FREE = Object.entries(WEIGHT).flatMap(([k, n]) => Array(n).fill(k)), TURNS = FREE.filter(k => !["sync", "race", "net", "lost", "kill"].includes(k));

export function plan(seed, mode) { const r = rng(seed * 31 + (mode === "turns" ? 7 : 0)), l = mode === "turns" ? TURNS : FREE, out = []; const n = mode === "turns" ? 30 : 60; for (let i = 0; i < n; i++) out.push(["ab"[r() < .5 ? 0 : 1], l[Math.floor(r() * l.length)], Math.floor(r() * 1e9)]); return out; }
export function options(seed) { return { r2: seed % 3 === 0, part: seed % 4 === 1 ? 700 : 0, skew: [0, seed % 5 === 0 ? -3 * HOUR : seed % 7 === 0 ? 26 * HOUR : seed % 11 === 0 ? -400 * DAY : 0] }; }

export async function run(steps, o = {}) {
  vt = 1767225600000; const mode = o.mode || "free", srv = await startSyncServer({ workerPath: worker, schemaPath: schema, r2: !!o.r2 });
  let at = 0; const D = []; for (let i = 0; i < 2; i++) { const d = await makeDevice("ab"[i], srv, { skew: (o.skew || [])[i] || 0, part: o.part || 0 }); const st = d.start; d.start = async () => { await st(); await d.C.purgeExpired(); }; D.push(d); }
  const by = { a: D[0], b: D[1] }, wrong = [], story = [], say = (k, m) => wrong.push(k + ": " + (typeof m === "string" ? m : JSON.stringify(m)).slice(0, 600));
  /* what somebody did, as the one who did it saw it */
  const words = {}, strokes = {}, replaced = new Set(); let u = 0;                        /* words[w] = strokes[id] = { gone, off: Set of deletion times not taken back } */
  const nu = () => (++u).toString(36);
  const word = d => { const w = "w" + d.name + nu() + "x"; words[w] = { gone: 0, off: new Set() }; return w; }, inText = h => String(h || "").match(/\bw[ab][0-9a-z]+x\b/g) || [];
  const order = l => l.slice().sort((x, y) => (x.createdAt || 0) - (y.createdAt || 0) || (x.id < y.id ? -1 : 1));
  const inkOf = async (d, id) => (await d.C.assetsFor(id, { includeDeleted: true })).filter(a => a.kind === "page").flatMap(a => a.strokes || []);
  const ofPage = async (d, p) => inText(p.html).map(w => words[w]).concat((await inkOf(d, p.id)).map(s => strokes[s.id])).filter(Boolean);
  const pages = async d => { const books = new Set((await d.C.allNotebooks()).map(b => b.id)); return order((await d.C.allNotes()).filter(p => books.has(p.notebookId))); };
  const nb = await D[0].C.createNotebook("Physics", "slate"), s2 = await D[0].C.createSection(nb.id, "two");
  for (const p of await D[0].C.notesIn(nb.id)) await D[0].C.saveNote(p.id, { html: `<p>${word(D[0])} first line</p><p>${word(D[0])} second line</p>` });
  { const p = await D[0].C.createNote(nb.id, "S2P1", s2.id); await D[0].C.saveNote(p.id, { html: `<p>${word(D[0])} other page</p>` }); }
  const nb2 = await D[0].C.createNotebook("Maths", "slate"); for (const p of await D[0].C.notesIn(nb2.id)) await D[0].C.saveNote(p.id, { html: `<p>${word(D[0])} maths</p>` });
  for (let i = 0; i < 2; i++) for (const d of D) await d.sync({ hand: 1 });
  const bytes = r => new Blob([Uint8Array.from({ length: 900 + Math.floor(r() * 300) }, () => Math.floor(r() * 256))], { type: "image/jpeg" });
  const act = {
    async type(d, r, pick, ri) { const p = pick(await pages(d)); if (!p) return; const b = S.splitBlocks(p.html), w = word(d); b.splice(ri(b.length + 1), 0, `<p>${w} new line</p>`); if (ri(4) === 0 && mode === "free") await d.sync(); await d.C.saveNote(p.id, { html: b.join("") }, { html: p.html, title: p.title, pinned: p.pinned }); return w + " on " + nm(p); },
    async strike(d, r, pick, ri) { const p = pick((await pages(d)).filter(p => inText(p.html).length)); if (!p) return; const b = S.splitBlocks(p.html), i = ri(b.length), x = inText(b[i]); if (/data-img/.test(b[i])) return; b.splice(i, 1); x.forEach(w => { if (words[w]) words[w].gone = 1; }); await d.C.saveNote(p.id, { html: b.join("") }, { html: p.html, title: p.title, pinned: p.pinned }); return x + " on " + nm(p); },
    async ink(d, r, pick, ri) { const p = pick(await pages(d)); if (!p) return; const a = await d.C.getPageInk(p.id) || { strokes: [] }, known = d.C.inkSigs(a.strokes), l = a.strokes.slice(), ids = [];
      for (let i = 0; i < 1 + ri(2); i++) { const id = "k" + d.name + nu(); strokes[id] = { gone: 0, off: new Set(), p: p.id }; ids.push(id); l.push({ id, t: Date.now() + d.skew, tool: "pen", colour: "ink", width: 2, look: "L" + nu(), pts: [ri(700), ri(900), .5, ri(700), ri(900), .5] }); }
      if (ri(4) === 0 && mode === "free") await d.sync(); await d.C.saveInk(p.id, { strokes: l, removed: {}, restored: {} }, known); await d.C.bumpNote(p.id); return ids + " on " + nm(p); },
    async rub(d, r, pick) { const p = pick(await withInk(d)); if (!p) return; const a = await d.C.getPageInk(p.id), known = d.C.inkSigs(a.strokes), s = pick(a.strokes); await d.C.saveInk(p.id, { strokes: a.strokes.filter(x => x.id !== s.id), removed: { [s.id]: Math.max(Date.now() + d.skew, ((a.restored || {})[s.id] || 0) + 1) }, restored: {} }, known); strokes[s.id].gone = 1; (d.undo = d.undo || []).push({ p: p.id, s }); return s.id + " on " + nm(p); },
    /* Undo, as makeSurface.markBack does it */
    async unrub(d, r, pick) { const x = (d.undo || []).pop(); if (!x) return; const n = await d.C.getNote(x.p); if (!n || n.deletedAt) return; const a = await d.C.getPageInk(x.p); if (!a || a.strokes.some(s => s.id === x.s.id)) return; await d.C.saveInk(x.p, { strokes: a.strokes.concat([x.s]), removed: {}, restored: { [x.s.id]: Math.max(Date.now() + d.skew, ((a.removed || {})[x.s.id] || 0) + 1) } }, d.C.inkSigs(a.strokes)); strokes[x.s.id].gone = 0; return x.s.id + " on " + nm(n); },
    async shift(d, r, pick, ri) { const p = pick(await withInk(d)); if (!p) return; const a = await d.C.getPageInk(p.id), known = d.C.inkSigs(a.strokes), s = pick(a.strokes), m = { ...s, look: "L" + nu(), pts: s.pts.map(v => v + 3) }; replaced.add(s.look); await d.C.saveInk(p.id, { strokes: a.strokes.map(x => x.id === s.id ? m : x), removed: {}, restored: {} }, known); return s.id + " on " + nm(p); },
    async title(d, r, pick) { const p = pick(await pages(d)); if (!p) return; const n = "T" + nu() + "q"; replaced.add("title " + p.title); await d.C.saveNote(p.id, { title: n }); return nm(p) + " becomes " + n; },
    async star(d, r, pick) { const p = pick(await pages(d)); if (p) { await d.C.saveNote(p.id, { starred: !p.starred }); return nm(p); } },
    async tag(d, r, pick) { const p = pick(await pages(d)); if (p) { await d.C.setTags(p.id, p.tags.concat("t" + nu())); return nm(p); } },
    async page(d, r, pick) { const b = pick(order(await d.C.allNotebooks())); if (!b) return; const s = pick(order(await d.C.sectionsIn(b.id))), p = await d.C.createNote(b.id, "T" + nu() + "q", s ? s.id : null), w = word(d); await d.C.saveNote(p.id, { html: `<p>${w} on a new page</p>` }); return p.title + " " + w + " in " + b.name; },
    async insert(d, r, pick) { const p = pick(await pages(d)); if (!p) return; const g = await d.C.insertPageAfter(p.notebookId, p.id), w = word(d); await d.C.saveNote(g.id, { html: `<p>${w} between</p>` }); return w + " after " + nm(p); },
    async sec(d, r, pick) { const p = pick(await pages(d)); if (!p) return; const s = pick(order(await d.C.sectionsIn(p.notebookId))); if (s) { await d.C.saveNote(p.id, { sectionId: s.id }); return nm(p) + " to " + s.name; } },
    async book(d, r, pick, ri) { const p = pick(await pages(d)), b = p && pick(order(await d.C.allNotebooks()).filter(x => x.id !== p.notebookId)); if (!b) return; await d.C.saveNote(p.id, ri(2) ? { notebookId: b.id, sectionId: null } : { notebookId: b.id }); (moves[p.id] = moves[p.id] || []).push({ d: d.name, from: p.notebookId, to: b.id }); return nm(p) + " to notebook " + b.name; },
    async del(d, r, pick) { const l = await pages(d); if (l.length < 3) return; const p = pick(l), x = await ofPage(d, p); await d.C.deleteNote(p.id); const at = (await d.C.getNote(p.id)).deletedAt; x.forEach(e => e.off.add(at)); return nm(p); },
    async undel(d, r, pick) { const l = (await d.C.trash()).filter(i => i.kind === "note"); if (!l.length) return; const i = pick(l), p = await d.C.getNote(i.id); (await ofPage(d, p)).forEach(e => e.off.delete(p.deletedAt)); await d.C.restoreNote(i.id); return nm(p); },
    async delbook(d, r, pick) { const l = order(await d.C.allNotebooks()); if (l.length < 2) return; const b = pick(l), ps = await d.C.notesIn(b.id), x = []; for (const p of ps) x.push([p.id, await ofPage(d, p)]); await d.C.deleteNotebook(b.id); const at = (await d.C.getNotebook(b.id)).deletedAt; for (const [id, l2] of x) { l2.forEach(e => e.off.add(at)); (bin[id] = bin[id] || []).push({ at, from: b.id, d: d.name }); } return b.name + " with " + ps.map(nm); },
    async undelbook(d, r, pick) { const l = (await d.C.trash()).filter(i => i.kind === "notebook"); if (!l.length) return; const i = pick(l), at = (await d.C.getNotebook(i.id)).deletedAt; for (const p of (await d.C.allNotes({ includeDeleted: true })).filter(p => p.deletedVia === i.id && p.deletedAt)) (await ofPage(d, p)).forEach(e => { e.off.delete(p.deletedAt); e.off.delete(at); }); await d.C.restoreNotebook(i.id); return i.label; },
    async delsec(d, r, pick) { const b = pick(order(await d.C.allNotebooks())); if (!b) return; const s = pick(order(await d.C.sectionsIn(b.id)).filter(s => !s.isDefault && s.name !== "sec0" && !s.kind)); if (s) { await d.C.deleteSection(s.id); return s.name + " of " + b.name; } },
    async newsec(d, r, pick) { const b = pick(order(await d.C.allNotebooks())); if (b) { const n = "Z" + nu() + "q"; await d.C.createSection(b.id, n); return n + " in " + b.name; } },
    async secname(d, r, pick) { const b = pick(order(await d.C.allNotebooks())); if (!b) return; const s = pick(order(await d.C.sectionsIn(b.id)).filter(s => !s.isDefault)); if (s) { const n = "Z" + nu() + "q"; replaced.add("name " + s.name); await d.C.updateSection(s.id, { name: n }); return s.name + " becomes " + n; } },
    async bookname(d, r, pick) { const b = pick(order(await d.C.allNotebooks())); if (b) { const n = "N" + nu() + "q"; replaced.add("name " + b.name); await d.C.updateNotebook(b.id, { name: n }); return b.name + " becomes " + n; } },
    async newbook(d) { const n = "N" + nu() + "q", b = await d.C.createNotebook(n, "slate"), w = word(d), p = (await d.C.notesIn(b.id))[0]; await d.C.saveNote(p.id, { html: `<p>${w} in a new notebook</p>` }); return n + " " + w; },
    async chunk(d, r, pick, ri) { const p = pick(await pages(d)); if (!p) return; const l = order(await d.C.chunksIn(p.notebookId)); const c = l.length && ri(2) ? pick(l) : await d.C.createChunk(p.notebookId, p.sectionId, "C" + nu()); await d.C.saveNote(p.id, { chunkId: c.id }); return nm(p) + " in " + c.name; },
    async delchunk(d, r, pick) { const b = pick(order(await d.C.allNotebooks())), c = b && pick(order(await d.C.chunksIn(b.id))); if (c) { await d.C.deleteChunk(c.id); return c.name; } },
    async folder(d, r, pick, ri) { const l = order(await d.C.allGroups()), g = await d.C.createGroup("G" + nu(), "slate", ri(2) && l.length ? pick(l).id : null); return g.name; },
    async infolder(d, r, pick, ri) { const g = pick(order(await d.C.allGroups())); if (!g) return; if (ri(3) === 0) { const h = pick(order(await d.C.allGroups())); try { await d.C.moveGroup(h.id, g.id); return h.name + " into " + g.name; } catch (e) { return; } } const b = pick(order(await d.C.allNotebooks())); if (b) { await d.C.updateNotebook(b.id, { groupId: g.id }); return b.name + " into " + g.name; } },
    async delfolder(d, r, pick) { const g = pick(order(await d.C.allGroups())); if (g) { await d.C.deleteGroup(g.id); return g.name; } },
    async pic(d, r, pick) { const p = pick(await pages(d)); if (!p) return; const a = await d.C.createImage(p.id, bytes(r), 400, 300); await d.C.saveNote(p.id, { html: p.html + `<figure class="imgblock" data-img="${a.id}"></figure>` }, { html: p.html }); return "picture on " + nm(p); },
    async crop(d, r, pick) { const x = pick(await shown(d)); if (!x) return; await d.C.saveAsset(x.a.id, { orig: x.a.orig || x.a.blob, blob: bytes(r), w: 100 + Math.floor(r() * 200), h: 90 }); return "on " + nm(x.p); },
    async uncrop(d, r, pick) { const x = pick((await shown(d)).filter(x => x.a.orig)); if (!x) return; await d.C.saveAsset(x.a.id, { blob: x.a.orig, orig: null, w: 400, h: 300 }); return "on " + nm(x.p); },
    async picout(d, r, pick) { const x = pick(await shown(d)); if (!x) return; const f = `<figure class="imgblock" data-img="${x.a.id}"></figure>`; await d.C.saveNote(x.p.id, { html: x.p.html.replace(f, "") }, { html: x.p.html }); await d.C.tombstoneAssets([x.a.id]); (d.pics = d.pics || []).push({ p: x.p.id, a: x.a.id, f }); return "from " + nm(x.p); },
    async picback(d) { const x = (d.pics || []).pop(); if (!x) return; const p = await d.C.getNote(x.p), a = await d.C.getAsset(x.a); if (!p || p.deletedAt || !a || p.html.includes(x.a)) return; await d.C.reviveAsset(x.a); await d.C.saveNote(x.p, { html: p.html + x.f }, { html: p.html }); return "to " + nm(p); },
    async dup(d, r, pick) { const p = pick(await pages(d)); if (p) { const twin = await d.C.getPageInk(p.id); (twin ? twin.strokes : []).forEach(s => { if (strokes[s.id]) strokes[s.id].twin = 1; });      /* the copy has strokes of the same names: from now on a name says no more which of the two is meant */
      await d.C.duplicateNote(p.id); return nm(p); } },
    async purge1(d, r, pick) { const i = pick(await d.C.trash()); if (!i) return; const l = await d.C.allNotes({ includeDeleted: true }); for (const p of l) if (p.id === i.id || p.notebookId === i.id || p.deletedVia === i.id) { (await ofPage(d, p)).forEach(e => e.off.add("purge")); } const living = l.filter(p => p.notebookId === i.id && !p.deletedAt); await d.C.purgeItem(i.kind, i.id); for (const p of living) if (!await d.C.getNote(p.id)) say("alive", nm(p) + " is erased for good with a notebook in the trash, though it was not deleted itself"); return i.label; },
    async purge(d) { const l = await d.C.trash(), ids = new Set(l.map(i => i.id)); for (const p of await d.C.allNotes({ includeDeleted: true })) if (ids.has(p.id) || ids.has(p.notebookId) || ids.has(p.deletedVia)) (await ofPage(d, p)).forEach(e => e.off.add("purge")); await d.C.emptyTrash(); return l.map(i => i.label).join(); },
    async cfg(d) { const c = (await d.C.getMeta("cfg", null)) || {}; c["abc"[u % 3]] = ++u; await d.C.setMeta("cfg", c); return ""; },
    async sync(d) { await d.sync(); return ""; },
    async race(d, r, pick, ri) { if (srv.faults) srv.faults.delayMs = ri(3); await Promise.all(D.map(x => x.sync())); if (srv.faults) srv.faults.delayMs = 0; return ""; },
    async net(d, r, pick, ri) { d.offline = ri(2) === 0; return d.offline ? "off" : "on"; },
    async lost(d, r, pick, ri) { if (srv.faults) { if (ri(2)) srv.faults.dropResponseNext = 1; else srv.faults.failNext = 1; } return ""; },
    async restart(d) { d.E.close(); d.C.close(); await d.start(); d.undo = []; d.pics = []; return ""; },
    async kill(d, r, pick, ri) { const old = d.idb, off = d.offline, go = d.sync().catch(() => {}); await new Promise(z => setTimeout(z, ri(15)));
      for (let i = 0; i < 200 && Object.values(old.dbs).some(b => b.line.some(q => q.mode !== "readonly" && q.state === "running")); i++) await new Promise(setImmediate);
      const c = copyOf(old); d.offline = true; d.E.close(); await go; d.C.close(); d.idb = c; d.offline = off; await d.start(); d.undo = []; d.pics = []; return ""; },
    async wait(d, r, pick, ri) { const w = [3e3, 20e3, 4 * MIN, 40 * MIN, 5 * HOUR, 1.2 * DAY, 8 * DAY, o.long === false ? DAY : 35 * DAY][ri(8)]; vt += w; return w < HOUR ? Math.round(w / 1e3) + " s" : Math.round(w / HOUR) + " h"; },
    async clock(d, r, pick, ri) { d.skew = [0, 0, -2 * HOUR, 5 * HOUR, -3 * DAY, 90e3][ri(6)]; return d.skew / MIN + " min"; }
  };
  const moves = {}, bin = {}, nm = p => p ? "'" + (p.title || p.id.slice(-4)) + "'" : "?";
  const withInk = async d => { const out = []; for (const p of await pages(d)) { const a = await d.C.getPageInk(p.id); if (a && a.strokes.length) out.push(p); } return out; };
  const shown = async d => { const out = []; for (const p of await pages(d)) for (const m of p.html.matchAll(/data-img="([^"]+)"/g)) { const a = await d.C.getAsset(m[1]); if (a && !a.deletedAt && a.blob && a.noteId === p.id) out.push({ p, a }); } return out.sort((x, y) => x.a.createdAt - y.a.createdAt); };
  const mean = async d => { const all = await d.all(), out = {}; for (const [k, r] of Object.entries(all)) out[k] = [S.print(k.split("/")[0], r), r]; return out; };
  try {
    for (const [who, what, n] of steps) { const d = by[who], r = rng(n), ri = k => Math.floor(r() * k), pick = l => l[Math.floor(r() * l.length)]; vt += 7; at++; let said;
      try { said = await act[what](d, r, pick, ri); } catch (e) { if (!/fetch/i.test(e.message)) { e.story = story; throw e; } said = "!" + e.message; }
      if (said !== undefined) story.push(who + " " + what + (said ? " " + said : ""));
      /* the list of pages the app keeps in hand (lane B, `lookNotes`) is what storage has, after everything one does and after every sync */
      for (const x of D) if (x.C.lookNotes) { const hand = new Map((await x.C.lookNotes()).map(n => [n.id, JSON.stringify(n)])), all = await x.C.allNotes({ includeDeleted: true }); if (hand.size !== all.length || all.some(n => hand.get(n.id) !== JSON.stringify(n))) say("hand", "after '" + story.at(-1) + "' the list in hand on " + x.name + " is old"); }
      if (mode === "turns" && said !== undefined) { const was = await mean(d), other = D.find(x => x !== d); await d.sync({ hand: 1 }); await other.sync({ hand: 1 }); await d.sync({ hand: 1 }); await other.sync({ hand: 1 });
        for (const x of [d, other]) { const is = await mean(x); for (const k of new Set([...Object.keys(was), ...Object.keys(is)])) { const p = was[k], q = is[k]; if ((!p || p[1].deletedAt) && (!q || q[1].deletedAt)) continue; const own = (p || q)[1].noteId; if (k.startsWith("assets/") && own && (!was["notes/" + own] || was["notes/" + own][1].deletedAt)) continue;
          if (!p || !q || p[0] !== q[0]) { say("turns", "after '" + story.at(-1) + "' the sync changed " + k + " on " + x.name + ": " + JSON.stringify([p && S.essence(k.split("/")[0], p[1]), q && S.essence(k.split("/")[0], q[1])])); } } }
        if (wrong.length) break; } }
    if (srv.faults) { srv.faults.dropResponseNext = 0; srv.faults.failNext = 0; srv.faults.delayMs = 0; } D.forEach(d => { d.offline = false; });
    for (let i = 0; i < 7; i++) { vt += 70e3; for (const d of D) await d.sync({ hand: 1 }); }
    /* ---- the questions ---- */
    const A = await Promise.all(D.map(d => d.all())), dead = r => !r || r.deletedAt;
    D.forEach(d => { if (d.E.state.err) say("same", d.name + " still reports " + d.E.state.err); if (d.E.state.waiting) say("same", d.name + " still has something waiting"); });
    for (const k of new Set(A.flatMap(a => Object.keys(a)))) { if (A.every(a => dead(a[k]))) continue; const own = A.map(a => a[k] && a[k].noteId).find(Boolean); if (k.startsWith("assets/") && own && A.every(a => dead(a["notes/" + own]))) continue;
      const s = k.split("/")[0]; if (S.print(s, A[0][k]) !== S.print(s, A[1][k])) say("same", k + " differs: " + JSON.stringify(A.map(a => S.essence(s, a[k])))); }
    for (let i = 0; i < 2; i++) { const a = A[i], l = Object.values(a), where = " (on " + "ab"[i] + ")", pg = l.filter(r => typeof r.html === "string" && r.notebookId), ok = p => !dead(p) && !dead(a["notebooks/" + p.notebookId]);
      const lost = pg.filter(p => !p.deletedAt && !ok(p)); if (lost.length) say("homeless", lost.map(p => nm(p) + " is alive in a notebook that is not") + where);
      const have = new Set(pg.filter(ok).concat(l.filter(r => r.kind === "version" && !r.deletedAt)).flatMap(r => inText(r.html))), miss = Object.keys(words).filter(w => !words[w].gone && !words[w].off.size && !have.has(w));
      if (miss.length) say("words", miss.map(w => { const p = pg.find(p => p.html.includes(w)); return w + (p ? " on " + nm(p) + (p.deletedAt ? " in the trash" : "") : " nowhere"); }).join(", ") + where);
      const ink = {}; l.filter(r => r.kind === "page" && !r.deletedAt && ok(a["notes/" + r.noteId] || {})).forEach(r => (r.strokes || []).forEach(s => { if (!strokes[s.id] || strokes[s.id].p === r.noteId) ink[s.id] = s; }));
      const mi = Object.keys(strokes).filter(s => !strokes[s].gone && !strokes[s].off.size && !ink[s] && !strokes[s].twin); if (mi.length) say("strokes", mi.map(s => { const r = l.find(r => r.kind === "page" && r.strokes.some(x => x.id === s)); return s + (r ? " in the trash or out of sight" : " nowhere"); }).join(", ") + where);
      const back = Object.keys(ink).filter(s => strokes[s] && strokes[s].gone && !strokes[s].twin); if (back.length) say("rubbed", back + " was rubbed out and is back" + where);
      const oldLook = Object.values(ink).filter(s => replaced.has(s.look) && !(strokes[s.id] && strokes[s.id].twin)); if (oldLook.length) say("old", oldLook.map(s => s.id) + " lies where it lay before" + where);
      const oldName = pg.filter(p => ok(p) && replaced.has("title " + p.title) && /^T/.test(p.title)).map(nm).concat(l.filter(r => (r.notebookId || r.colour) && !r.deletedAt && /^[NZ]\w/.test(r.name || "") && replaced.has("name " + r.name)).map(r => r.name)); if (oldName.length) say("old", oldName + " was renamed and has its old name back" + where);
      for (const p of pg.filter(ok)) for (const m of (p.html || "").matchAll(/data-img="([^"]+)"/g)) { const q = a["assets/" + m[1]]; if (dead(q)) say("pictures", "the picture shown on " + nm(p) + " is " + (q ? "in the trash" : "nowhere") + where); else if (!q.blob || !q.blob.size) say("pictures", "the picture shown on " + nm(p) + " has no bytes" + where); }
      /* moved to another notebook on one device, then the old notebook was thrown away on the other, which had not heard of it */
      for (const p of pg.filter(p => p.deletedAt && p.deletedVia && p.deletedVia !== p.notebookId && !dead(a["notebooks/" + p.notebookId]) && moves[p.id] && bin[p.id] && moves[p.id].some(m => bin[p.id].some(b => b.d !== m.d && b.from === m.from)))) say("moved", nm(p) + " had been moved to another notebook and went into the trash with the old one; the trash does not list it" + where);
    }
    for (const [k, r] of Object.entries(A[0])) if (r.kind === "image" && !r.deletedAt && A[1][k] && !dead(A[0]["notes/" + r.noteId])) { const b = []; for (const a of A) for (const s of ["blob", "orig"]) b.push(a[k][s] ? S.hash(Buffer.from(await a[k][s].arrayBuffer()).toString("latin1")) : null); if (b[0] !== b[2]) say("pictures", "the two show different pictures " + b); else if (b[1] !== b[3]) say("original", "the uncropped original is on one device only " + b); }
  } catch (e) { say("stopped", (e.stack || String(e)).slice(0, 500)); }
  D.forEach(d => { try { d.E.close(); d.C.close(); } catch (e) {} }); await srv.close();
  return { wrong, story, at };
}
export const kindOf = w => w.split(":")[0];
export async function shrink(steps, o, kind) {
  const bad = async l => { const r = await run(l, o); return r.wrong.some(w => kindOf(w) === kind); }; let n = Math.ceil(steps.length / 2), cur = steps;
  while (n >= 1) { let cut = false; for (let i = 0; i < cur.length;) { const c = cur.slice(0, i).concat(cur.slice(i + n)); if (c.length < cur.length && await bad(c)) { cur = c; cut = true; } else i += n; } if (n === 1 && !cut) break; if (!cut || n > 1) n = n === 1 ? 1 : Math.floor(n / 2); }
  return cur;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , a1, a2, a3] = process.argv;
  if (a1 === "shrink") { for (const one of a2.split(",")) { const [sd, md] = one.split(":"), seed = Number(sd), mode = md || a3 || "free", o = { ...options(seed), mode }, all = plan(seed, mode), r = await run(all, o); if (!r.wrong.length) console.log("seed " + seed + " is good this time");
    for (const kind of new Set(r.wrong.map(kindOf))) { let best = o, l = await shrink(all.slice(0, r.at), o, kind); for (const simpler of [{ ...best, skew: [0, 0] }, { ...best, skew: [0, 0], part: 0 }, { ...best, skew: [0, 0], part: 0, r2: false }]) if ((await run(l, simpler)).wrong.some(w => kindOf(w) === kind)) best = simpler; l = await shrink(l, best, kind); const e = await run(l, best); console.log("seed " + seed + " " + mode + " [" + kind + "] " + JSON.stringify(best) + "\n   " + e.story.join("\n   ") + "\n   => " + e.wrong.slice(0, 3).join("\n   => ") + "\n   steps " + JSON.stringify(l)); } } }
  else { const n = Number(a1) || 200, first = Number(a2) || 1, modes = a3 ? [a3] : ["free", "turns"]; let bad = 0; const kinds = {}, t0 = performance.now();
    for (const mode of modes) for (let seed = first; seed < first + n; seed++) { const r = await run(plan(seed, mode), { ...options(seed), mode }); if (r.wrong.length) { bad++; for (const k of new Set(r.wrong.map(kindOf))) (kinds[k] = kinds[k] || []).push({ seed, mode, w: r.wrong.find(w => kindOf(w) === k) }); } }
    console.log("seeds " + first + " to " + (first + n - 1) + ", " + modes.join(" and ") + ": " + (n * modes.length - bad) + " of " + n * modes.length + " good (" + Math.round((performance.now() - t0) / 1000) + " s)");
    for (const [k, l] of Object.entries(kinds)) { console.log("  [" + k + "] " + l.length + " x: " + l.slice(0, 14).map(x => x.mode + " " + x.seed).join(", ")); l.slice(0, 2).forEach(x => console.log("      " + x.mode + " " + x.seed + " " + x.w.slice(0, 420))); }
    process.exitCode = bad ? 1 : 0; }
}
