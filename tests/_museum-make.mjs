/* Sample notebooks of old builds, for museum-browser.mjs. By hand, once per build worth keeping (every tenth or so, and each one that stores something new):
     node tests/_museum-make.mjs <commit of that build> [<commit> ...]        with the repository's history, a Chrome on MARGIN_CDP
   The old build itself makes the notebooks and writes them; what lies in its storage afterwards is kept as it is in tests/museum/<build>.json,
   and the backup file which that build writes of them in tests/museum/files/<build>.json (b253). `--files` makes only that file, for samples that are there already. Nothing private is in it. */
import { execFileSync } from "node:child_process"; import { createServer } from "node:http"; import { readFileSync, writeFileSync, mkdirSync } from "node:fs"; import { dirname, join } from "node:path"; import { fileURLToPath } from "node:url";
import { Cdp, CDP, ev, call, sleep, waitFor } from "./_browser.mjs"; import { fill } from "./_museum-fill.mjs";
const here = dirname(fileURLToPath(import.meta.url)), out = join(here, "museum"), only = process.argv.includes("--files"); mkdirSync(join(out, "files"), { recursive: true });
const git = f => execFileSync("git", ["show", f], { cwd: join(here, ".."), maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] });
const keep = async (cdp, build) => { const s = await call(cdp, async function(){ return JSON.stringify(await MarginCore.exportBundle()); }); writeFileSync(join(out, "files", build + ".json"), s + "\n"); console.log(build, "backup file", s.length, "form", JSON.parse(s).format); };
for (const h of process.argv.slice(2).filter(a => a !== "--files")){
  const files = {}; for (const f of ["index.html", "sync-client.js"]) try { files["/" + f] = git(h + ":" + f); } catch (e) {}
  const srv = createServer((q, r) => { const p = q.url.split("?")[0], f = files[p]; r.writeHead(f || p === "/empty" ? 200 : 404, { "content-type": /js$/.test(p) ? "text/javascript" : "text/html; charset=utf-8" }); r.end(f || "<p>nothing"); });
  await new Promise(r => srv.listen(0, "127.0.0.1", r)); const url = "http://127.0.0.1:" + srv.address().port + "/index.html";
  const t = await (await fetch(CDP + "/json/new?about:blank", { method: "PUT" })).json(), cdp = await Cdp.attach(t.webSocketDebuggerUrl); await cdp.send("Page.enable"); await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 876, height: 1251, deviceScaleFactor: 1, mobile: false }); await cdp.send("Page.navigate", { url }); await waitFor(cdp, `document.readyState === "complete" && typeof MarginCore === "object"`, "boot"); await sleep(1200);
  const build = (await ev(cdp, "MarginCore.BUILD")).replace(/^.*\u00B7\s*(b\d+).*$/, "$1").replace(/^(v\d+).*$/, "$1");
  if (only){
    const m = JSON.parse(readFileSync(join(out, build + ".json"), "utf8")); await cdp.send("Page.navigate", { url: url.replace("index.html", "empty") }); await waitFor(cdp, `document.readyState === "complete" && typeof MarginCore === "undefined"`, "an empty page"); await sleep(300);
    await call(cdp, fill, m.db); await cdp.send("Page.navigate", { url }); await waitFor(cdp, `document.readyState === "complete" && typeof MarginCore === "object"`, "boot"); await sleep(900); await keep(cdp, build); await fetch(CDP + "/json/close/" + t.id); srv.close(); continue;
  }
  const want = await call(cdp, async function(){
    const C = MarginCore, has = f => typeof C[f] === "function", w = { books: [], pages: [], sheets: [] };
    const g = has("createGroup") ? await C.createGroup("Old folder", "blue") : null;
    const a = await C.createNotebook("Old notebook", "green"), b = await C.createNotebook("Second notebook", "amber"); w.books.push("Old notebook", "Second notebook"); if (g && has("saveNotebook")) try { await C.saveNotebook(b.id, { groupId: g.id }); } catch (e) {}
    const s = has("createSection") ? await C.createSection(a.id, "Lecture 1") : null;
    const page = async (nb, title, html, sec) => { const n = await C.createNote(nb.id, title, sec ? sec.id : undefined); await C.saveNote(n.id, { title, html, tags: ["old", "exam"] }); return n; };
    const p1 = await page(a, "Typed page", "<h2>The servo loop</h2><p>Words <b>bold</b>, <i>slanted</i> and <u>underlined</u>: caf\u00e9, \u03bcV, \u0939\u093f\u0928\u094d\u0926\u0940, \u0627\u0631\u062f\u0648.</p><ul><li>first</li><li>second</li></ul><table><tbody><tr><td>gain</td><td>120 dB</td></tr></tbody></table><p>The last line.</p>", s);
    const p2 = await page(a, "Handwritten page", "<p>One typed line over the writing.</p>", s);
    const ink = await C.getPageInk(p2.id, { create: true }), st = [];
    [["pen", "ink", 2], ["pen", "blue", 3.5], ["pen", "#0f36c2", 1.2], ["marker", "amber", 14], ["pencil", "red", 2]].forEach(function(k, i){ const q = C.newStroke(k[0], k[1], k[2]); q.pts = []; for (let n = 0; n < 40; n++) q.pts.push(100 + n * 12, 160 + i * 120 + Math.round(Math.sin(n / 4) * 200) / 10, Math.round((0.3 + 0.4 * Math.abs(Math.sin(n / 9))) * 100) / 100); st.push(q); });
    await C.saveAsset(ink.id, { strokes: st });
    const p3 = await page(a, "Page with a picture", "<p>Above the picture.</p>", s), cv = document.createElement("canvas"); cv.width = 320; cv.height = 180; const x = cv.getContext("2d"); x.fillStyle = "#0a7"; x.fillRect(0, 0, 320, 180); x.fillStyle = "#fff"; x.fillRect(40, 40, 90, 60);
    const blob = await new Promise(r => cv.toBlob(r, "image/png"));
    let pic = null; for (const f of ["createImage"]) if (!pic && has(f)) try { pic = await C[f](p3.id, blob, 320, 180); } catch (e) {}
    if (pic && pic.id) await C.saveNote(p3.id, { html: '<p>Above the picture.</p><figure class="imgblock" contenteditable="false" data-img="' + pic.id + '" data-pct="70"></figure><p>Below the picture.</p>' });
    const p4 = await page(b, "In the second notebook", "<p>Something short.</p>", null);
    if (has("getPractice")) try { const pr = await C.getPractice(p1.id, { create: true }); if (pr && has("savePractice")){ const q = C.newStroke("pen", "red", 3); q.pts = [100, 100, .5, 200, 150, .6, 300, 120, .5]; await C.savePractice(pr.id, { strokes: [q] }); w.sheets.push({ note: p1.id, n: 1 }); } } catch (e) {}
    /* a page of a PDF, and the PDF itself beside it (b254) */
    let p5 = null; if (has("keepSource")){ const f = new File([Uint8Array.from({ length: 3000 }, (_, i) => i * 7 % 251)], "old paper.pdf", { type: "application/pdf" }), src = await C.sourceFor(f); p5 = await page(b, "Page of a PDF", "", null); const im = await C.createImage(p5.id, blob, 320, 180, { f: src.id, p: 3, x: 0, w: .68 });
      await C.saveNote(p5.id, { html: '<figure class="imgblock pdfpage" contenteditable="false" data-img="' + im.id + '" data-pct="100" data-lock="1" data-pdfpage="1" data-ratio="0.5625"></figure><p>Written under the PDF.</p>', words: "what the PDF says" }); await C.keepSource(src.id, p5.id, f, f.name, f.type, 9); w.source = { note: p5.id, id: src.id, pic: im.id, bytes: f.size }; }
    await C.setMeta("museum", { made: "by this build" });
    for (const p of [p1, p2, p3, p4].concat(p5 || [])){ const n = await C.getNote(p.id), k = await C.getPageInk(p.id); w.pages.push({ id: p.id, nb: n.notebookId, title: n.title, text: (function(h){ const d = document.createElement("div"); d.innerHTML = h; return d.textContent.replace(/\s+/g, " ").trim(); })(n.html), strokes: k ? k.strokes.map(q => ({ tool: q.tool, colour: q.colour, width: q.width, pts: Array.from(q.pts) })) : [] }); }
    w.picture = pic && pic.id ? { note: p3.id, id: pic.id, bytes: blob.size } : null; return w;
  });
  await sleep(700);
  const db = await call(cdp, async function(){
    const list = (await indexedDB.databases()).filter(d => d.name === "margin"), b64 = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(String(f.result).split(",")[1] || ""); f.readAsDataURL(b); });
    const pack = async v => { if (v instanceof Blob) return { $blob: v.type, b: await b64(v) }; if (v instanceof ArrayBuffer) return { $buf: await b64(new Blob([v])) }; if (ArrayBuffer.isView(v)) return { $view: v.constructor.name, b: await b64(new Blob([v])) }; if (v instanceof Date) return { $date: +v }; if (Array.isArray(v)){ const o = []; for (const x of v) o.push(await pack(x)); return o; } if (v && typeof v === "object"){ const o = {}; for (const k of Object.keys(v)) o[k] = await pack(v[k]); return o; } return v; };
    const d = await new Promise((y, n) => { const q = indexedDB.open("margin"); q.onsuccess = () => y(q.result); q.onerror = () => n(q.error); }), o = { version: list[0].version, stores: {} };
    for (const s of d.objectStoreNames){ const t = d.transaction(s).objectStore(s), rows = await new Promise(y => { const q = t.getAll(); q.onsuccess = () => y(q.result); }), ix = Array.from(t.indexNames).map(i => { const x = t.index(i); return [i, x.keyPath, x.unique, x.multiEntry]; }); o.stores[s] = { key: t.keyPath, ix, rows: await pack(rows) }; }
    d.close(); return o;
  });
  await keep(cdp, build);
  writeFileSync(join(out, build + ".json"), JSON.stringify({ build, commit: h, made: new Date().toISOString().slice(0, 10), want, db }) + "\n");
  console.log(build, "stores", Object.entries(db.stores).map(([k, v]) => k + " " + v.rows.length).join(", "), "| picture", !!want.picture, "| sheets", want.sheets.length); await fetch(CDP + "/json/close/" + t.id); srv.close();
}
process.exit(0);
