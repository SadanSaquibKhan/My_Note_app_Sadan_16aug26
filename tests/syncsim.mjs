/* Two or three devices, one server, and everything that can go wrong (MG-04).

   Each device is the app's REAL storage code (MarginCore, out of index.html) on a
   storage of its own, the REAL sync engine (sync-client.js) and its own clock. The
   server is the REAL Worker (sync-server/worker.js). Then thousands of things are
   done at random: pages written, moved, starred, deleted, restored, words typed on
   the same page on both, strokes drawn and rubbed out, pictures cropped — with the
   network going away for a while, answers lost after the server had already done
   the work, all of them syncing at the same moment, the app closed half-way, the
   app killed in the middle of a round, the trash emptied, handwriting too long for
   one row, and one clock hours wrong.

   At the end everybody syncs, and then it must be true that
     1. every device holds exactly the same,
     2. no word and no stroke is gone that nobody took out: it is on a page, or in
        a version kept beside the page,
        and nothing drawn on a page after it was deleted elsewhere lies in the trash,
     3. next to nothing is there twice (counted, not failed: a line that is there
        twice is seen and struck out; the merge prefers that to melting two lines).
   Run: node tests/syncsim.mjs [seeds] [first seed]      WORKER=<file> for another server */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { FakeIDB, FakeKeyRange, loadCore } from "./_idb.mjs"; import { startSyncServer } from "./_syncserver.mjs";
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, "..");
const S = createRequire(import.meta.url)("../sync-client.js"), html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const SEEDS = Number(process.argv[2]) || 40, FIRST = Number(process.argv[3]) || 1, VERBOSE = !!process.env.VERBOSE;
const worker = process.env.WORKER || path.join(root, "sync-server/worker.js"), schema = path.join(path.dirname(worker), "schema.sql");
const STORES = ["notebooks", "notes", "sections", "chunks", "groups", "assets"];

/* what the app had written is there after it is killed, and nothing else */
export function copyOf(idb) { const c = new FakeIDB(); for (const [n, b] of Object.entries(idb.dbs)) { const e = c.dbs[n] = { name: n, version: b.version, stores: {}, line: [] }; for (const [s, t] of Object.entries(b.stores)) e.stores[s] = { name: s, keyPath: t.keyPath, map: new Map([...t.map].map(([k, v]) => [k, structuredClone(v)])), ix: structuredClone(t.ix), sorted: null }; } return c; }
export async function makeDevice(name, srv, o = {}) {
  const d = { name, idb: new FakeIDB(), offline: false, skew: o.skew || 0, log: [], key: o.key };
  const now = () => Date.now() + d.skew;
  const f = async (p, q = {}) => {
    if (d.offline) throw new Error("Failed to fetch");
    const r = await fetch((d.url || srv.url) + p, { method: q.method || "GET", headers: { "x-margin-key": d.key || "test-key", ...(q.raw ? {} : { "content-type": "application/json" }) }, body: q.raw ? q.raw : q.text != null ? q.text : q.body ? JSON.stringify(q.body) : undefined });
    if (q.bytes && r.ok) return r.arrayBuffer();
    const t = await r.text(); let j = {}; try { j = (o.S || S).readAnswer(t); } catch (e) { if (r.ok) throw e; }
    if (!r.ok) throw Object.assign(new Error(j.error || "HTTP " + r.status), { status: r.status });
    return j;
  };
  d.start = async () => {
    d.C = loadCore(o.html || html, { idb: d.idb, SyncCore: o.S || S, skew: () => d.skew });      /* o.html, o.S: an older Margin (b254) */
    await d.C.open();
    d.E = (o.S || S).makeEngine({ ...(o.more || {}), C: d.C, indexedDB: d.idb, range: (a, b) => FakeKeyRange.bound(a, b), crypto: globalThis.crypto, Blob, fetch: f, place: () => d.url || srv.url, now, locks: null, name, applied: i => { d.log.push(i); }, soundFrom: () => 0, patience: 0, part: o.part,
      app: o.app === undefined ? 999 : o.app, packs: o.packs === undefined ? !!process.env.MARGIN_PACKS : o.packs, least: 1 });      /* MARGIN_PACKS=1: handwriting goes packed (b252) */
    d.C.onWrote(d.E.mark); d.C.onPurge(d.E.bury);
    await d.E.start();
  };
  d.move = url => { d.url = url; };
  d.sync = async q => { const r = await d.E.sync(q || {}); await d.E.files(); return r; };
  d.all = async () => { const out = {}; for (const s of STORES.concat("meta")) { const l = []; await d.C.eachRecord(s, r => l.push(r)); for (const r of l) { if (s === "meta" && d.C.localMetaKey(r.k)) continue; out[s + "/" + (r.k || r.id)] = r; } } return out; };
  await d.start();
  return d;
}

let packedRows = 0;
async function world(seed) {
  let x = seed * 7919 + 13; const rnd = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; }, ri = n => Math.floor(rnd() * n), pick = l => l[ri(l.length)];
  const srv = await startSyncServer({ workerPath: worker, schemaPath: schema, r2: !process.env.NOFILES && seed % 3 === 0 });
  const n = 2 + (seed % 4 === 0 ? 1 : 0), skews = [0, seed % 5 === 0 ? -3 * 3600e3 : seed % 7 === 0 ? 26 * 3600e3 : 0, 0];
  const D = []; for (let i = 0; i < n; i++) D.push(await makeDevice("abc"[i], srv, { skew: skews[i], part: seed % 3 === 1 ? 700 : 0 }));
  const words = new Set(), gone = new Set(), strokes = new Set(), rubbed = new Set(); let u = 0, sid = 0;
  const W = d => { const w = "w" + d.name + (++u).toString(36) + "x"; words.add(w); return w; };
  const inPage = h => (String(h).match(/\bw[abc][0-9a-z]+x\b/g) || []);
  const alive = async d => (await d.C.allNotes()).filter(p => !p.worksFor);
  const nb = await D[0].C.createNotebook("Physics", "slate"); const s1 = await D[0].C.createSection(nb.id, "one"), s2 = await D[0].C.createSection(nb.id, "two");
  for (let i = 0; i < 3; i++) { const p = await D[0].C.createNote(nb.id, "S1P" + (i + 1), s1.id); await D[0].C.saveNote(p.id, { html: `<p>${W(D[0])} first line</p><p>${W(D[0])} second line</p><p>${W(D[0])} third</p>` }); }
  for (const d of D) await d.sync(); for (const d of D) await d.sync();
  const act = {
    async type(d) { const l = await alive(d); if (!l.length) return; const p = pick(l), was = { html: p.html, title: p.title, pinned: p.pinned }, b = S.splitBlocks(p.html), k = ri(10), at = ri(b.length || 1);
      if (k < 3 || !b.length) b.splice(ri(b.length + 1), 0, `<p>${W(d)} new line</p>`);
      else if (k < 7) { const t = S.tokens(b[at]), spots = t.map((y, j) => /^[a-z]/i.test(y) ? j : -1).filter(j => j >= 0); if (!spots.length) return; t[pick(spots)] += " " + W(d); b[at] = t.join(""); }
      else if (k < 8) { const t = S.tokens(b[at]), spots = t.map((y, j) => /^[a-z]/i.test(y) ? j : -1).filter(j => j >= 0); if (!spots.length) return; const j = pick(spots); inPage(t[j]).forEach(w => gone.add(w)); t[j] = W(d); b[at] = t.join(""); }
      else { inPage(b[at]).forEach(w => gone.add(w)); b.splice(at, 1); }
      if (ri(4) === 0) await d.sync();                              /* something arrives while the sentence is being typed */
      await d.C.saveNote(p.id, { html: b.join(""), title: p.title, pinned: p.pinned }, was); },
    async ink(d) { const l = await alive(d); if (!l.length) return; const p = pick(l), a = await d.C.getPageInk(p.id) || { strokes: [] }, known = d.C.inkSigs(a.strokes);
      const list = a.strokes.slice(), removed = {}, restored = {};
      for (let i = 0; i < 1 + ri(3); i++) { const id = d.name + (++sid); strokes.add(id); list.push({ id, t: Date.now() + sid, tool: "pen", colour: "ink", width: 2, pts: [ri(700), ri(900), .5, ri(700), ri(900), .5] }); }
      if (ri(3) === 0 && a.strokes.length) { const g = pick(a.strokes); list.splice(list.findIndex(s => s.id === g.id), 1); if (ri(2)) removed[g.id] = Date.now() + d.skew; rubbed.add(g.id); }
      if (ri(5) === 0 && a.strokes.length) { const m = list.findIndex(s => s.id === pick(a.strokes).id); if (m >= 0) list[m] = { ...list[m], pts: list[m].pts.map(v => v + 3) }; }
      if (ri(4) === 0) await d.sync();
      await d.C.saveInk(p.id, { strokes: list, removed, restored }, known); await d.C.bumpNote(p.id); },
    async star(d) { const l = await alive(d); if (l.length) { const p = pick(l); await d.C.saveNote(p.id, ri(2) ? { starred: !p.starred } : { tags: p.tags.concat("t" + (++u)) }); } },
    async page(d) { const l = await d.C.allNotebooks(); if (!l.length) return; const b = pick(l), s = await d.C.sectionsIn(b.id); const p = await d.C.createNote(b.id, "", s.length ? pick(s).id : null); await d.C.saveNote(p.id, { html: `<p>${W(d)} on a new page</p>` }); },
    async move(d) { const l = await alive(d); if (l.length) await d.C.saveNote(pick(l).id, { sectionId: pick([s1.id, s2.id]) }); },
    async del(d) { const l = await alive(d); if (l.length < 2) return; const p = pick(l); inPage(p.html).forEach(w => gone.add(w)); const a = await d.C.getPageInk(p.id); (a ? a.strokes : []).forEach(s => rubbed.add(s.id)); await d.C.deleteNote(p.id); },
    async undel(d) { const t = (await d.C.trash()).filter(i => i.kind === "note"); if (t.length) await d.C.restoreNote(pick(t).id); },
    async book(d) { if (ri(3)) { const b = await d.C.createNotebook("Book " + (++u), "slate"); const p = await d.C.createNote(b.id, "p", null); await d.C.saveNote(p.id, { html: `<p>${W(d)} in a new notebook</p>` }); }
      else { const l = (await d.C.allNotebooks()).filter(b => b.id !== nb.id); if (!l.length) return; const b = pick(l); for (const p of await d.C.notesIn(b.id)) { inPage(p.html).forEach(w => gone.add(w)); const a = await d.C.getPageInk(p.id); (a ? a.strokes : []).forEach(s => rubbed.add(s.id)); } await d.C.deleteNotebook(b.id); } },
    async pic(d) { const l = await alive(d); if (!l.length) return; const mk = () => new Blob([Uint8Array.from({ length: 60000 + ri(9000) }, () => ri(256))], { type: "image/jpeg" });
      const all = []; await d.C.eachRecord("assets", a => { if (a.kind === "image" && !a.deletedAt && a.blob) all.push(a); });
      if (all.length && ri(2)) { const a = pick(all); if (a.orig && ri(2)) await d.C.saveAsset(a.id, { blob: a.orig, orig: null, w: 400, h: 300 }); else await d.C.saveAsset(a.id, { orig: a.orig || a.blob, blob: mk(), w: 100 + ri(200), h: 100 + ri(200) }); }
      else { const p = pick(l), a = await d.C.createImage(p.id, mk(), 400, 300); await d.C.saveNote(p.id, { html: p.html + `<figure class="imgblock" data-img="${a.id}"></figure>` }, { html: p.html }); } },
    async cfg(d) { const c = (await d.C.getMeta("cfg", null)) || {}; c[pick(["a", "b", "c"])] = ++u; c.railMin = d.name; await d.C.setMeta("cfg", c); },
    async sync(d) { await d.sync(); }, async sync2(d) { await d.sync(); },
    /* everybody at the same moment, the answers a little late, and somebody writing meanwhile */
    async race(d) { if (srv.faults) srv.faults.delayMs = ri(4); const all = D.map(x => x.sync()); if (ri(2)) { await new Promise(r => setTimeout(r, ri(12))); try { await act[pick(["type", "ink", "star"])](d); } catch (e) { if (!/fetch/i.test(e.message)) throw e; } } await Promise.all(all); if (srv.faults) srv.faults.delayMs = 0; },
    async net(d) { d.offline = ri(3) === 0; }, async lost() { if (srv.faults) { if (ri(2)) srv.faults.dropResponseNext = 1; else srv.faults.failNext = 1; } },
    async restart(d) { d.E.close(); d.C.close(); await d.start(); },
    async purge(d) { for (const p of (await d.C.trash()).filter(i => i.kind === "note")) { const n = await d.C.getNote(p.id), a = await d.C.getPageInk(p.id); inPage(n && n.html).forEach(w => gone.add(w)); (a ? a.strokes : []).forEach(s => rubbed.add(s.id)); }
      const dead = []; await d.C.eachRecord("notes", n => { if (n.deletedAt) dead.push(n); }); for (const n of dead) { inPage(n.html).forEach(w => gone.add(w)); await d.C.eachRecord("assets", a => { if (a.noteId === n.id && a.kind === "page") a.strokes.forEach(s => rubbed.add(s.id)); }); }
      await d.C.emptyTrash(); },
    /* the app is gone in the middle of a round: what had been written stays, nothing else happens */
    async kill(d) { const old = d.idb, off = d.offline, go = d.sync().catch(() => {}); await new Promise(r => setTimeout(r, ri(25)));
      for (let i = 0; i < 200 && Object.values(old.dbs).some(b => b.line.some(t => t.mode !== "readonly" && t.state === "running")); i++) await new Promise(setImmediate);
      const c = copyOf(old); d.offline = true; d.E.close(); await go; d.C.close(); d.idb = c; d.offline = off; await d.start(); }
  };
  const plan = Object.entries({ type: 9, ink: 7, star: 2, page: 2, move: 1, del: 1, undel: 1, book: 1, pic: 2, cfg: 1, sync: 6, sync2: 3, race: 4, net: 2, lost: 1, restart: 1, purge: 1, kill: 2 }).flatMap(([k, c]) => Array(c).fill(k));
  const story = [];
  for (let i = 0; i < 70; i++) { const d = pick(D), k = pick(plan); story.push(d.name + ":" + k); try { await act[k](d); } catch (e) { story.push("!" + e.message); if (VERBOSE) console.log(e); if (!/fetch/i.test(e.message)) throw Object.assign(e, { story }); } }
  if (srv.faults) { srv.faults.dropResponseNext = 0; srv.faults.failNext = 0; } D.forEach(d => { d.offline = false; });
  for (let r = 0; r < 7; r++) for (const d of D) { await d.sync({ hand: 1 }); }
  /* ---- is it true? ---- */
  let doubled = 0; const wrong = [], A = await Promise.all(D.map(d => d.all())), say = (what, more) => wrong.push(what + (more ? ": " + JSON.stringify(more).slice(0, 700) : ""));
  D.forEach(d => { if (d.E.state.err) say(d.name + " still reports", d.E.state.err); if (d.E.state.waiting) { const db = d.idb.dbs["margin-sync"].stores; say(d.name + " still has something waiting", [...db.dirty.map.values()].map(m => [m.k, m.n, !!(d.idb.dbs.margin || Object.values(d.idb.dbs)[0]).stores[m.k.split("/")[0]]?.map.get(m.k.split("/")[1]), !!db.graves.map.get(m.k), d.E.state.stuck[m.k]])); } });
  const keys = new Set(A.flatMap(a => Object.keys(a)));
  const alive_ = id => A.some(a => a["notes/" + id] && !a["notes/" + id].deletedAt);
  for (const k of keys) { if (A.every(a => !a[k] || a[k].deletedAt)) continue;            /* in the trash on one, erased for good on the other */
    const of = A.map(a => a[k] && a[k].noteId).find(Boolean); if (k.startsWith("assets/") && of && !alive_(of) && A.some(a => !a[k])) continue;      /* so is its page */
    const s = k.split("/")[0], p = A.map(a => S.print(s, a[k])); if (new Set(p).size > 1) say("not the same everywhere, " + k, A.map(a => S.essence(s, a[k]))); }
  for (const [k, r] of Object.entries(A[0])) if (r.kind === "image" && !r.deletedAt && A[0]["notes/" + r.noteId] && !A[0]["notes/" + r.noteId].deletedAt) { const b = []; for (const a of A) { const q = a[k]; b.push(q ? [q.blob ? S.hash(Buffer.from(await q.blob.arrayBuffer()).toString("latin1")) : null, q.orig ? S.hash(Buffer.from(await q.orig.arrayBuffer()).toString("latin1")) : null] : "none"); } if (new Set(b.map(y => JSON.stringify(y))).size > 1) say("the picture's bytes differ, " + k, b); }
  const a0 = Object.values(A[0]), text = a0.filter(r => typeof r.html === "string").map(r => r.html).join(" "), have = new Set(inPage(text));
  const lost = [...words].filter(w => !gone.has(w) && !have.has(w)); if (lost.length) say("words lost", lost);
  a0.filter(r => r.notebookId && typeof r.html === "string").forEach(p => { const c = {}; inPage(p.html).forEach(w => c[w] = (c[w] || 0) + 1); doubled += Object.keys(c).filter(w => c[w] > 1).length; });
  const hidden = a0.filter(r => r.notebookId && typeof r.html === "string" && r.deletedAt).flatMap(p => inPage(p.html)).filter(w => !gone.has(w) && !inPage(a0.filter(r => typeof r.html === "string" && !r.deletedAt).map(r => r.html).join(" ")).includes(w)); if (hidden.length) say("words only in the trash that nobody put there", hidden);
  const ids = new Set(); a0.filter(r => r.kind === "page").forEach(r => r.strokes.forEach(s => ids.add(s.id))); const inkLost = [...strokes].filter(i => !rubbed.has(i) && !ids.has(i)); if (inkLost.length) say("strokes lost", inkLost);
  const dead = a0.filter(r => typeof r.html === "string" && r.notebookId && r.deletedAt).map(r => r.id), penBin = a0.filter(r => r.kind === "page" && dead.includes(r.noteId)).flatMap(r => r.strokes.map(s => s.id)).filter(i => !rubbed.has(i)); if (penBin.length) say("handwriting in the trash that nobody deleted", penBin);
  const blank = a0.filter(r => r.kind === "page" && r.deletedAt && !dead.includes(r.noteId) && A[0]["notes/" + r.noteId] && r.strokes.some(s => !rubbed.has(s.id))); if (blank.length) say("page alive, its handwriting deleted", blank.map(r => r.id));
  const homeless = a0.filter(r => typeof r.html === "string" && r.notebookId && !r.deletedAt && (!A[0]["notebooks/" + r.notebookId] || A[0]["notebooks/" + r.notebookId].deletedAt)); if (homeless.length) say("pages in no notebook", homeless.map(p => p.id));
  const versions = a0.filter(r => r.kind === "version" && !r.quiet).length;
  D.forEach(d => { d.E.close(); d.C.close(); }); const st = srv.stats; if (srv.db) packedRows += srv.db.prepare(`SELECT COUNT(*) AS n FROM records WHERE instr(body, '"pk":{') > 0`).get().n; await srv.close();
  return { wrong, story, versions, doubled, words: words.size, strokes: strokes.size, requests: st.requests, records: keys.size };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0, v = 0, w = 0, q = 0, dd = 0; const t0 = Date.now(), firsts = [];
  for (let i = 0; i < SEEDS; i++) { const seed = FIRST + i; let r; try { r = await world(seed); } catch (e) { r = { wrong: ["it stopped: " + (e.stack || e)], story: e.story || [], versions: 0, words: 0, strokes: 0, requests: 0 }; }
    v += r.versions; dd += r.doubled || 0; w += r.words + r.strokes; q += r.requests;
    if (r.wrong.length) { bad++; if (firsts.length < 4 || VERBOSE) firsts.push("seed " + seed + "\n     " + r.wrong.slice(0, 5).join("\n     ") + (VERBOSE ? "\n     " + r.story.join(" ") : "")); } }
  console.log((bad ? "  FAIL " : "  ok   ") + (SEEDS - bad) + " of " + SEEDS + " worlds ended with the same notes everywhere and nothing lost   (" + w + " words and strokes, " + v + " versions kept, " + dd + " words there twice, " + q + " requests, " + Math.round((Date.now() - t0) / 1000) + " s)");
  firsts.forEach(f => console.log("     " + f)); if (process.env.MARGIN_PACKS){ console.log("     " + packedRows + " rows of handwriting lay packed on the servers"); if (!packedRows) bad++; } console.log("\n" + (bad ? 0 : 1) + " passed, " + (bad ? 1 : 0) + " failed"); process.exitCode = bad ? 1 : 0;
}
