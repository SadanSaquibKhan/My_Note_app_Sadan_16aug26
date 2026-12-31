/* The museum: notebooks that old builds wrote, opened by this one (31 Dec 2026).
   His prompt of that day: "there may be a radical step in future, and then we may regret: we should have done it differently from the start". What must never happen is that a
   later Margin cannot read, or changes, what an earlier one has stored. tests/museum/ holds the storage of old builds as they left it (made by _museum-make.mjs, from the
   very first, 15 Aug 2026, on). Each is put into an empty browser, the present app is opened on it as after an update, and everything has to be there, to the last point.
   And the second way in: tests/museum/files/ holds the backup file that each of these builds wrote of the same notebooks. A file that somebody has saved has to open in every later Margin (b253).
   A build that changes what is stored: add one of its own to the museum.
   Run: node tests/browser-run.mjs museum */
import { existsSync, readdirSync, readFileSync } from "node:fs"; import { dirname, join } from "node:path"; import { fileURLToPath } from "node:url";
import { openTab, openNote, call, ev, sleep, kit, PORT, waitFor } from "./_browser.mjs"; import { fill } from "./_museum-fill.mjs";
const T = kit(), dir = join(dirname(fileURLToPath(import.meta.url)), "museum"), list = readdirSync(dir).filter(f => /\.json$/.test(f)).sort((a, b) => (parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10)));
const tab = await openTab({ width: 876, height: 1251, dpr: 1, red: false }), cdp = tab.cdp, at = "http://127.0.0.1:" + PORT;
T.eq("there are samples from the first build on", list.length >= 6 && list[0] === "v11.json", list);
T.eq("and the backup file of each", list.every(f => existsSync(join(dir, "files", f))), list.filter(f => !existsSync(join(dir, "files", f))));
for (const [f, way] of list.flatMap(f => [[f, "storage"], [f, "file"]])){
  const m = JSON.parse(readFileSync(join(dir, f), "utf8")), saved = way === "file" ? readFileSync(join(dir, "files", f), "utf8") : ""; T.head(m.build + (saved ? ", its backup file (form " + JSON.parse(saved).format + "):" : " (storage version " + m.db.version + "):"));
  try {
    /* the same address without the app; its storage is made exactly as the old build had it */
    await cdp.send("Page.navigate", { url: at + "/licences.html?" + m.build }); await waitFor(cdp, `document.readyState === "complete" && typeof MarginCore === "undefined"`, "an empty page"); await sleep(300);
    await call(cdp, fill, saved ? null : m.db);
    await cdp.send("Page.navigate", { url: at + "/index.html?museum=" + m.build }); await waitFor(cdp, `document.readyState === "complete" && typeof MarginCore === "object"`, "boot"); await sleep(1500);
    if (saved){ const r = await call(cdp, async function(text){ const s = await MarginCore.importFile(new File([text], "margin-backup.json", { type: "application/json" }), {}); return { notes: s.notes || s.addedNotes || s, bad: s.skipped || 0 }; }, saved); T.eq("it is taken", !!r, r); await sleep(400); }
    const now = await call(cdp, async function(w){
      const C = MarginCore, o = { books: (await C.allNotebooks()).map(b => b.name), pages: [], order: {} }, txt = h => { const d = document.createElement("div"); d.innerHTML = h || ""; return d.textContent.replace(/\s+/g, " ").trim(); };
      for (const p of w.pages){ const n = await C.getNote(p.id), k = await C.getPageInk(p.id); o.pages.push(n ? { title: n.title, nb: n.notebookId, gone: !!n.deletedAt, text: txt(n.html), tags: (n.tags || []).join(), strokes: k ? k.strokes.map(q => ({ tool: q.tool, colour: q.colour, width: q.width, pts: Array.from(q.pts) })) : [] } : null); if (!o.order[p.nb]) o.order[p.nb] = C.sortPages((await C.notesIn(p.nb)).filter(x => !x.deletedAt)).map(x => x.id); }
      const pic = w.picture ? await C.getAsset(w.picture.id) : null; o.pic = pic && pic.blob ? [pic.blob.size, pic.w, pic.h] : null; o.sheets = []; for (const s of w.sheets){ const pr = await C.getPractice(s.note, { create: false }), k = pr ? (pr.strokes && pr.strokes.length ? pr.strokes : ((await C.getPageInk(pr.id)) || { strokes: [] }).strokes) : []; o.sheets.push(k.length); }
      if (w.source){ const f = await C.getAsset(w.source.id), im = await C.getAsset(w.source.pic), b = f && f.blob ? new Uint8Array(await f.blob.arrayBuffer()) : []; o.source = { size: b.length, whole: b.length > 0 && b.every((v, i) => v === i * 7 % 251), role: f && f.role, n: f && f.n, on: f && f.noteId, src: im && im.src }; }
      o.mus = await C.getMeta("museum", null); return o;
    }, m.want);
    T.eq("both notebooks, by their names", m.want.books.every(b => now.books.includes(b)), now.books);
    T.eq("every page, in its notebook, with its title and its words", now.pages.every((p, i) => p && !p.gone && p.nb === m.want.pages[i].nb && p.title === m.want.pages[i].title && p.text === m.want.pages[i].text), now.pages.map((p, i) => p && p.text === m.want.pages[i].text ? "ok" : [p && p.title, p && p.text, m.want.pages[i].text]));
    const mine = m.want.pages.filter(p => p.nb === m.want.pages[0].nb).map(p => p.id), got = now.order[m.want.pages[0].nb].filter(x => mine.includes(x)); T.eq("in the order they had", got.join() === mine.join(), [got, mine]);
    const same = (a, b) => a.length === b.length && a.every((s, i) => s.tool === b[i].tool && s.colour === b[i].colour && Math.abs(s.width - b[i].width) < 1e-6 && s.pts.length === b[i].pts.length && s.pts.every((v, n) => Math.abs(v - b[i].pts[n]) < 0.011));
    T.eq("every stroke, to the point: tool, colour, width", now.pages.every((p, i) => p && same(m.want.pages[i].strokes, p.strokes)) && now.pages[1].strokes.length === 5, now.pages.map(p => p && p.strokes.length));
    if (m.want.picture) T.eq("the picture, byte for byte", !!now.pic && now.pic[0] === m.want.picture.bytes, [now.pic, m.want.picture]);
    if (m.want.source) T.eq("the PDF that a page was made from, byte for byte, and the page that knows it", now.source.size === m.want.source.bytes && now.source.whole && now.source.role === "source" && now.source.n === 9 && now.source.on === m.want.source.note && JSON.stringify(now.source.src) === JSON.stringify({ f: m.want.source.id, p: 3, x: 0, w: .68 }), now.source);
    if (m.want.sheets.length) T.eq("the working sheet with its line", now.sheets.every((n, i) => n === m.want.sheets[i].n), now.sheets);
    if (!saved) T.eq("what it had noted for itself", !!now.mus && now.mus.made === "by this build", now.mus);
    const h = m.want.pages[1]; await openNote(cdp, { nbId: h.nb, pages: [{ id: h.id }] }, 0, { immerse: false }); await sleep(900);
    const seen = await call(cdp, function(){ const c = document.getElementById("inkLayer"), g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return { n, words: document.getElementById("body").textContent.trim() }; }); T.eq("opened: the writing is drawn, the words are there", seen.n > 1500 && /One typed line/.test(seen.words), seen);
    if (m.want.picture){ await openNote(cdp, { nbId: h.nb, pages: [{ id: m.want.picture.note }] }, 0, { immerse: false }); await sleep(1100); const im = await call(cdp, function(){ const i = document.querySelector("#body figure.imgblock img"); return i ? [i.naturalWidth, i.naturalHeight, Math.round(i.getBoundingClientRect().width)] : null; }); T.eq("and the picture is shown", !!im && im[0] === 320 && im[1] === 180 && im[2] > 60, im); }
    /* written on in this build: the old lines stay as they are */
    const on = await call(cdp, async function(id){ const C = MarginCore, k = await C.getPageInk(id), before = JSON.stringify(k.strokes), q = C.newStroke("pen", "green", 2); q.pts = [50, 50, .5, 90, 60, .5]; const list = k.strokes.concat([q]); await C.saveAsset(k.id, { strokes: list }); const n = await C.getNote(id); await C.saveNote(id, { html: n.html + "<p>added today</p>" }); const z = await C.getPageInk(id), m = await C.getNote(id); return [z.strokes.length, JSON.stringify(z.strokes.slice(0, 5)) === before, /added today/.test(m.html) && /One typed line/.test(m.html)]; }, h.id); T.eq("written on today, the old lines stay untouched", on[0] === 6 && on[1] && on[2], on);
  } catch (e) { T.eq(m.build + " ran to its end", false, String(e && e.stack || e).slice(0, 500)); }
}
const bad = T.done(); await tab.close(); process.exit(bad ? 1 : 0);
