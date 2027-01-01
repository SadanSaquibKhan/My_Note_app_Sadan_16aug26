/* The PDF itself, kept with its pages (b254), between two devices: it comes along behind everything else, and an older Margin on the other side does no harm with it.
   There are a hundred megabytes on the server through which recordings pass (the tray, b244). One PDF of sixty, put ready ahead like a recording, would fill it for days, and the lecture
   recorded after it would not reach the laptop. The pages are whole without the file, so it waits: tried here with the real engine and the real server program.
   Run: node tests/pdftwo.mjs        (for the part with the build before: in a working copy with its history) */
import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module"; import { spawnSync } from "node:child_process"; import { mkdtempSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os";
import { makeDevice } from "./syncsim.mjs"; import { startSyncServer } from "./_syncserver.mjs";
const here = path.dirname(fileURLToPath(import.meta.url)), sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, bad = 0; const eq = (l, c, d) => { if (c) pass++; else bad++; console.log((c ? "  ok   " : "  FAIL ") + l + (c || d === undefined ? "" : "   <- " + JSON.stringify(d).slice(0, 400))); };
const bytes = (n, seed) => { const a = new Uint8Array(n); let x = seed; for (let i = 0; i < n; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; a[i] = x >> 16; } return a; };
const print = async (d, id) => { const a = await d.C.getAsset(id); if (!a || !a.blob) return null; const h = await crypto.subtle.digest("SHA-256", await a.blob.arrayBuffer()); return a.blob.size + ":" + Buffer.from(h).toString("hex").slice(0, 16); };
const world = async (oa = {}, ob = {}) => {
  const srv = await startSyncServer({ workerPath: path.join(here, "../sync-server/worker.js"), schemaPath: path.join(here, "../sync-server/schema.sql"), r2: false }), opt = { trayWait: 20 };
  const a = await makeDevice("tablet", srv, { ...oa, more: { ...opt, ...(oa.more || {}) } }), b = await makeDevice("laptop", srv, { ...ob, more: { ...opt, ...(ob.more || {}) } });
  const nb = await a.C.createNotebook("Optics", "slate"), w = { srv, a, b, nb: nb.id, top: 0 };
  if (!ob.new) for (let i = 0; i < 2; i++) for (const d of [a, b]) await d.sync();                          /* the two know each other */
  w.lie = n => { const q = srv.db.prepare("SELECT h FROM asks WHERE n = ?").all(n).map(x => x.h); return q.length ? srv.db.prepare("SELECT COUNT(*) AS k FROM tray WHERE h = ?").get(q[0]).k : 0; };
  w.asked = n => srv.db.prepare("SELECT device, giver FROM asks WHERE n = ?").all(n);
  w.sizes = []; w.watch = setInterval(() => { try { for (const n of w.sizes) w.top = Math.max(w.top, w.lie(n)); } catch (e) {} }, 3);
  w.pdf = async (n, seed, k = 3) => { const f = new File([bytes(n, seed)], "paper.pdf", { type: "application/pdf" }), s = await a.C.sourceFor(f), p = []; for (let i = 0; i < k; i++) { const q = await a.C.createNote(nb.id, "", null), im = await a.C.createImage(q.id, new Blob([bytes(3000, seed + i)], { type: "image/webp" }), 2000, 2828, { f: s.id, p: i + 1 }); await a.C.saveNote(q.id, { html: '<figure class="imgblock pdfpage" data-img="' + im.id + '"></figure><p><br></p>' }); p.push({ id: q.id, img: im.id }); }
    await a.C.keepSource(s.id, p[0].id, f, f.name, f.type, k); w.sizes.push(n); return { id: s.id, p }; };
  w.rec = async (n, seed) => { const q = await a.C.createNote(nb.id, "", null); return (await a.C.createAudio(q.id, new Blob([bytes(n, seed)], { type: "audio/webm" }), Date.now(), 60, [])).id; };
  /* both are open, or one alone, until something is so */
  w.go = async (l, done, ms = 25000) => { const t = Date.now(); for (;;) { for (const d of l) { await d.sync().catch(e => { if (!/fetch/i.test(e.message)) throw e; }); d.E.resend(); } await sleep(15); if (await done()) return true; if (Date.now() - t > ms) return false; } };
  w.end = async () => { clearInterval(w.watch); for (const d of [a, b]) { d.E.stop(); d.E.close(); d.C.close(); } await sleep(30); await srv.close(); };
  return w;
};

console.log("he brings in a PDF on the tablet and records a lecture; the laptop is shut:");
{ const w = await world(), { a, b } = w; b.offline = true; const P = await w.pdf(12e6, 5), r = await w.rec(3e6, 9);
  await w.go([a], () => w.lie(3e6) === 6, 12000); for (let i = 0; i < 6; i++) { await a.sync(); await sleep(30); }
  eq("the recording is put ready for the laptop, the PDF is not", w.lie(3e6) === 6 && w.asked(3e6).length === 1 && !w.asked(12e6).length, [w.lie(3e6), w.asked(12e6)]);
  a.offline = true; b.offline = false; await w.go([b], async () => !!(await print(b, r)), 12000);
  const f = await b.C.getAsset(P.id), im = await b.C.getAsset(P.p[2].img); eq("the laptop opens alone: the lecture is there, and every page of the PDF", (await print(b, r)) === (await print(a, r)) && im && im.blob && im.src.f === P.id && im.src.p === 3, [await print(b, r), im && im.src]);
  eq("the PDF itself is known there, and still to come", f && f.role === "source" && !f.blob && f.name === "paper.pdf", f && [f.role, !!f.blob]); eq("it does not count as a file of that page", !(await b.C.filesFor(P.p[0].id)).length);
  a.offline = false; const all = await w.go([a, b], async () => !!(await print(b, P.id)), 40000); eq("both open: it comes, the very same bytes", all && (await print(b, P.id)) === (await print(a, P.id)), [await print(a, P.id), await print(b, P.id)]);
  eq("never more than eight megabytes of it lay on the server", w.top > 0 && w.top <= 16, w.top); await w.go([b, a], () => w.lie(12e6) === 0 && !w.asked(12e6).length, 8000); eq("and at the end nothing of it", w.srv.db.prepare("SELECT COUNT(*) AS k FROM tray").get().k === 0, w.srv.db.prepare("SELECT COUNT(*) AS k FROM tray").get());
  await w.end(); }

console.log("\na small PDF and a long recording, both missing on the laptop:");
{ const w = await world({}, { new: true }), { a, b } = w; b.offline = true; const P = await w.pdf(11e5, 21), r = await w.rec(9e6, 23); await a.sync(); await a.sync(); await sleep(80); eq("(setup) nothing is put ready for somebody who was never there", !w.asked(9e6).length && !w.lie(9e6));
  a.offline = true; b.offline = false; await b.sync(); await b.sync(); await sleep(80); eq("(setup) the laptop asks for both", w.asked(9e6).length === 1 && w.asked(11e5).length === 1, [w.asked(9e6), w.asked(11e5)]);
  const name = n => w.srv.db.prepare("SELECT h FROM asks WHERE n = ?").get(n).h, R = name(9e6), F = name(11e5); w.srv.stats.log.length = 0; a.offline = false; await w.go([a, b], async () => !!(await print(b, r)) && !!(await print(b, P.id)), 40000);
  const puts = w.srv.stats.log.filter(e => e.method === "PUT" && /^\/tray\//.test(e.path)).map(e => e.path.split("/")[2]); eq("the recording goes first, though the PDF is smaller", puts.filter(x => x === R).length === 18 && puts.filter(x => x === F).length === 3 && puts.lastIndexOf(R) < puts.indexOf(F), puts.map(x => x === R ? "R" : x === F ? "F" : "?").join(""));
  await w.end(); }

console.log("\nover mobile data, and with little room:");
{ let mobile = true; const w = await world({ more: { metered: () => mobile } }), { a, b } = w, P = await w.pdf(9e5, 31), r = await w.rec(8e5, 33); await w.go([a, b], async () => !!(await print(b, r)), 15000); for (let i = 0; i < 5; i++) { for (const d of [a, b]) { d.E.resend(); await d.sync(); } await sleep(30); }
  eq("a short recording goes, a PDF never does", !!(await print(b, r)) && !(await print(b, P.id)), [await print(b, r), await print(b, P.id)]); eq("and nothing speaks of waiting for Wi-Fi", !a.E.state.waitWifi, a.E.state.waitWifi); mobile = false; eq("on Wi-Fi it comes", await w.go([a, b], async () => !!(await print(b, P.id)), 20000)); await w.end(); }
{ let room = 1e6; const w = await world({}, { more: { free: async () => room } }), { a, b } = w, P = await w.pdf(9e5, 41); await w.go([a, b], async () => !!(await b.C.getAsset(P.id)), 8000); for (let i = 0; i < 4; i++) { for (const d of [a, b]) { d.E.resend(); await d.sync(); } await sleep(40); }
  eq("no room on the laptop: it stays away, and nothing is said", !(await print(b, P.id)) && !b.E.state.noRoom, [await print(b, P.id), b.E.state.noRoom]); const r = await w.rec(7e5, 43); await w.go([a, b], () => b.E.state.noRoom, 8000); eq("for a recording it is said", b.E.state.noRoom === true, b.E.state.noRoom); room = 1e12; eq("with room again, both come", await w.go([a, b], async () => !!(await print(b, P.id)) && !!(await print(b, r)), 20000)); await w.end(); }

console.log("\nthe laptop still has the Nibleaf of yesterday (b253):");
{ const repo = process.env.MARGIN_REPO || path.join(here, ".."), show = f => spawnSync("git", ["-C", repo, "show", "678ec5a:" + f], { maxBuffer: 1 << 28 }), h = show("index.html"), c = show("sync-client.js");
  if (h.status !== 0 || c.status !== 0) console.log("  --   that build is not at hand here: left out");
  else {
    const dir = mkdtempSync(path.join(tmpdir(), "b253-")); writeFileSync(path.join(dir, "sync-client.js"), c.stdout); const S = createRequire(import.meta.url)(path.join(dir, "sync-client.js"));
    const w = await world({}, { html: h.stdout.toString(), S, app: 253 }), { a, b } = w, P = await w.pdf(9e5, 51); eq("(setup) it is an older one", !b.C.keepSource && !!a.C.keepSource);
    await w.go([a, b], async () => !!(await print(b, P.id)), 20000); eq("it takes the pages, and the PDF like an attached file", (await print(b, P.id)) === (await print(a, P.id)) && !!(await b.C.getNote(P.p[2].id)));
    await b.C.saveAsset(P.p[1].img, { pct: 55 }); await b.C.saveNote(P.p[1].id, { title: "renamed" }); await w.go([b, a], async () => ((await a.C.getNote(P.p[1].id)) || {}).title === "renamed", 8000); const im = await a.C.getAsset(P.p[1].img); eq("a page changed there: here it still knows where it came from", im.pct === 55 && im.src && im.src.f === P.id && im.src.p === 2, im && [im.pct, im.src]);
    await b.C.deleteNote(P.p[0].id); await w.go([b, a], async () => !!((await a.C.getNote(P.p[0].id)) || {}).deletedAt, 8000); await b.C.emptyTrash(); const mid = await a.C.getAsset(P.id); eq("the first page thrown away and erased there takes the file along, there; here the bytes stay", !(await b.C.getAsset(P.id)) && mid && mid.blob && mid.blob.size === 9e5, [!!mid, mid && mid.deletedAt]);
    await a.C.emptyTrash(); const now = await a.C.getAsset(P.id); eq("erased here too: it hangs on another of its pages, alive", now && !now.deletedAt && [P.p[1].id, P.p[2].id].includes(now.noteId) && now.blob.size === 9e5, now && [now.deletedAt, now.noteId]);
    await w.go([a, b], async () => !!(await print(b, P.id)), 15000); eq("and the older one has it again, both hold the same", (await print(b, P.id)) === (await print(a, P.id)) && !!(await b.C.getNote(P.p[1].id)) && !((await a.C.getNote(P.p[1].id)) || {}).deletedAt, [await print(b, P.id), await print(a, P.id)]);
    await w.end();
  } }
console.log("\n" + pass + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
