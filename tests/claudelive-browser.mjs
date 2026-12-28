/* From the page to Claude and back (MG-07), with everything real but Cloudflare itself:
   the app in a browser, its sync, the sync server, the link for Claude, one database.
   He writes with the pen, types and puts a picture in; Claude reads it. Claude adds a
   page; it shows up in the app with its figure. Nothing that was there has changed.
   Another sync server or another build: SYNC_WORKER=<worker.js> (with its schema.sql beside it).
   Run: node tests/browser-run.mjs claudelive */
import { existsSync, mkdtempSync, rmSync, readFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { join, dirname } from "node:path"; import { inflateSync } from "node:zlib"; import { fileURLToPath } from "node:url";
import { openTab, makeFixture, openNote, ev, call, waitFor, sleep, penStroke, kit } from "./_browser.mjs"; import { startSyncServer } from "./_syncserver.mjs";
const K = kit(), here = dirname(fileURLToPath(import.meta.url)), at = p => join(here, "..", p), KEY = "test-key";
const syncJs = process.env.SYNC_WORKER || at("sync-server/worker.js"), dir = mkdtempSync(join(tmpdir(), "mg07live-")), dbFile = join(dir, "d1.sqlite"), schemaPath = existsSync(join(dirname(syncJs), "schema.sql")) ? join(dirname(syncJs), "schema.sql") : at("sync-server/schema.sql");
const r2 = process.env.NO_R2 !== "1", sync = await startSyncServer({ workerPath: syncJs, schemaPath, dbFile, r2 }), link = await startSyncServer({ workerPath: at("claude-link/worker.js"), schemaPath, dbFile, r2 });
/* the sign-in, as Claude does it */
const ver = "v".repeat(64), REDIR = "https://claude.ai/api/mcp/auth_callback", dig = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ver))).toString("base64url");
const ok = await fetch(link.url + "/authorize", { method: "POST", redirect: "manual", body: new URLSearchParams({ response_type: "code", client_id: "x", redirect_uri: REDIR, code_challenge: dig, code_challenge_method: "S256", state: "s", password: KEY, add: "1" }) });
const pass = (await (await fetch(link.url + "/token", { method: "POST", body: new URLSearchParams({ grant_type: "authorization_code", code: new URL(ok.headers.get("location")).searchParams.get("code"), code_verifier: ver, redirect_uri: REDIR, client_id: "x" }) })).json()).access_token;
let n = 0; const tool = async (name, args = {}) => { if (sync.files) for (const [k, v] of sync.files) link.files.set(k, v);      /* one file store for both */
  const j = await (await fetch(link.url + "/mcp", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + pass }, body: JSON.stringify({ jsonrpc: "2.0", id: ++n, method: "tools/call", params: { name, arguments: args } }) })).json(); return j.result || { isError: true, content: [{ type: "text", text: JSON.stringify(j) }] }; };
const said = r => r.content.filter(c => c.type === "text").map(c => c.text).join("\n"), pics = r => r.content.filter(c => c.type === "image");
const table = () => new Map(sync.db.prepare("SELECT * FROM records").all().map(r => [r.store + "/" + r.id, JSON.stringify(r)]));
/* how much of a picture of handwriting is ink */
const inked = b64 => { const p = Buffer.from(b64, "base64"), W = p.readUInt32BE(16), H = p.readUInt32BE(20), bits = p[24]; let q = 33, z = []; while (q < p.length){ const l = p.readUInt32BE(q); if (p.toString("latin1", q + 4, q + 8) === "IDAT") z.push(p.subarray(q + 8, q + 8 + l)); q += 12 + l; } const raw = inflateSync(Buffer.concat(z)), row = 1 + Math.ceil(W * bits / 8); let c = 0; for (let y = 0; y < H; y++) for (let x = 1; x < row; x++) if (raw[y * row + x]) c++; return { W, H, c }; };

const { cdp, close } = await openTab(), errs = []; const fx = await makeFixture(cdp, { pages: 3, lines: 5 });
await openNote(cdp, fx, 1);
/* press "Sync now" and wait until the app says what came of it (every build says it in the same little window) */
const syncNow = async () => { await ev(cdp, `(document.getElementById("notice").hidden = true, document.getElementById("noticeText").textContent = "", document.getElementById("syncNow").click(), true)`); await waitFor(cdp, `!document.getElementById("notice").hidden && !!document.getElementById("noticeText").textContent`, "a sync", 90000); const t = await ev(cdp, `(t => (document.getElementById("notice").hidden = true, t))(document.getElementById("noticeText").textContent)`); if (/could not/i.test(t)) throw new Error(t); await sleep(400); };

K.head("he writes, Claude reads:");
{
  await call(cdp, function(url, key){ document.getElementById("syncUrl").value = url; document.getElementById("syncKey").value = key; document.getElementById("syncSave").click(); }, sync.url, KEY);
  await waitFor(cdp, `/can reach the server/.test(document.getElementById("noticeText").textContent)`, "the first contact", 60000); await syncNow();
  const box = await call(cdp, function(){ const p = document.getElementById("paper").getBoundingClientRect(), r = document.getElementById("body").getBoundingClientRect(), t = Math.max(r.top, p.top); return { x: r.left, y: t + (Math.min(p.bottom, innerHeight - 60) - t) * .55 }; });
  const before = await call(cdp, async id => { const a = await MarginCore.getPageInk(id); return a ? a.strokes.length : 0; }, fx.pages[1].id);
  for (let k = 0; k < 5; k++) await penStroke(cdp, Array.from({ length: 24 }, (_, i) => [box.x + 90 + k * 50 + i * 1.6, box.y + Math.sin(i / 2 + k) * 14]));
  await sleep(900);
  const img = await call(cdp, async function(id){ const C = MarginCore, c = document.createElement("canvas"); c.width = 320; c.height = 200; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 320, 200); g.fillStyle = "#c00"; g.fillRect(40, 40, 120, 90); const b = await new Promise(r => c.toBlob(r, "image/png")); return (await C.createImage(id, b, 320, 200)).id; }, fx.pages[1].id);
  await call(cdp, async function(img){ const b = document.getElementById("body"); b.insertAdjacentHTML("beforeend", '<h2>Bench setup</h2><p>The <b>photodiode</b> sits behind the slit.</p><figure class="imgblock" contenteditable="false" data-img="' + img + '" data-pct="50" data-align="left" data-ar="1.6" data-cap="The bench"></figure>'); b.dispatchEvent(new InputEvent("input", { bubbles: true })); }, img); await sleep(1200);
  const after = await call(cdp, async id => (await MarginCore.getPageInk(id)).strokes.length, fx.pages[1].id); K.eq("the pen has written on the page", after === before + 5, { before, after });
  await syncNow(); const r = await tool("read_page", { page: "last" }), w = said(r);
  K.eq("\"my last page\" is that page: its words", !r.isError && /S1P2/.test(w) && /## Bench setup/.test(w) && /\*\*photodiode\*\*/.test(w) && /P2 L3 the quick brown fox/.test(w), w.slice(0, 500));
  const ps = pics(r), i1 = ps.length ? inked(ps[0].data) : null; K.eq("its handwriting, as a picture with ink in it, and its photo", ps.length >= 2 && i1.c > 1500 && /The bench/.test(w), { n: ps.length, i1 });
  const l = said(await tool("list")); K.eq("the notebook is in the list", /__test \d+: 3, /.test(l), l);
  const f = said(await tool("find", { words: "slit" })); K.eq("a typed word is found", /S1P2/.test(f), f);
}

let page = "";
K.head("Claude adds, he sees it:");
{
  const was = table();
  const content = "The noise of the first stage is $i_n = \\sqrt{2qI}$.\n\n| Stage | Gain |\n|---|---:|\n| TIA | 1 MΩ |\n| PGA | 10 |\n\n```svg Signal path\n<svg viewBox=\"0 0 400 120\"><rect x=\"10\" y=\"30\" width=\"90\" height=\"50\" fill=\"none\" stroke=\"#1a1d1b\"/><text x=\"30\" y=\"60\">TIA &rarr;</text></svg>\n```\n\n- [ ] check the pole";
  const more = "\n\n```tikz The filter\n\\begin{circuitikz}\\draw (0,0) to[R=$R$] (3,0) to[C=$C$] (3,-2) node[ground]{};\\end{circuitikz}\n```\n";
  const r = await tool("add_page", { notebook: fx.nbId, title: "Noise <b>budget</b> & \"limits\"", content: content + more }), w = said(r); page = (/\[(nt_\w+)\]/.exec(w) || [])[1]; const url = "#/nb/" + fx.nbId + "/note/" + page;
  K.eq("Claude is told that it is there, and where", !r.isError && !!page && /with 2 figures/.test(w) && /From Claude/.test(w), w);
  const now = table(); K.eq("not one letter of his notes has changed on the server", [...was].every(([k, v]) => now.get(k) === v) && now.size > was.size, [now.size, was.size]);
  await syncNow();
  await openNote(cdp, fx, 1, { immerse: false }); await sleep(500);
  const names = q => call(cdp, function(q){ return Array.from(document.querySelectorAll(q)).filter(e => e.offsetParent).map(e => e.innerText.replace(/\s+/g, " ").trim()).filter(Boolean); }, q);
  if (process.env.SHOT){ const { writeFileSync } = await import("node:fs"); const c = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 80 }); writeFileSync(process.env.SHOT + "_1.jpg", Buffer.from(c.data, "base64")); }
  const secs = await names("#sectionList > *"); K.eq("the section \"From Claude\" is in the lists", secs.some(x => /From Claude/.test(x)), secs);
  await ev(cdp, `(location.hash = ${JSON.stringify(url)}, true)`); await waitFor(cdp, `document.getElementById("body").dataset.noteId === ${JSON.stringify(page)}`, "the page from Claude"); await sleep(1200);
  const s = await call(cdp, function(){ const b = document.getElementById("body"), f = b.querySelector("figure.imgblock"), i = f && f.querySelector("img"); return { top: b.innerText.trim().split("\n")[0], h1: (b.querySelector("h1") || {}).textContent, cells: Array.from(b.querySelectorAll("table td")).map(c => c.textContent).join("|"), math: b.querySelectorAll("span.math .katex-html").length, img: i ? i.naturalWidth : 0, shown: i ? Math.round(i.getBoundingClientRect().width) : 0, miss: f ? f.classList.contains("missing") : null, cap: f && f.textContent.trim(), todo: b.querySelectorAll("li.todo").length }; });
  K.eq("its address opens it: \"From Claude\", the day, the heading as it was written", /^from claude · \d+ \w{3} \d{4}$/i.test(s.top) && s.h1 === "Noise <b>budget</b> & \"limits\"", s);
  K.eq("its table, its formula, its tick box", s.cells === "TIA|1 MΩ|PGA|10" && s.math === 1 && s.todo === 1, s);
  K.eq("its figure is there to be seen", s.img >= 400 && s.shown > 100 && s.miss === false && /Signal path/.test(s.cap), s);
  const tk = await call(cdp, async function(){ const f = document.querySelectorAll("#body figure.imgblock")[1], i = f && f.querySelector("img"); return f ? { w: i.naturalWidth, miss: f.classList.contains("missing"), src: (await (await MarginCore.getAsset(f.getAttribute("data-img"))).blob.text()).includes("<desc>tikz") } : null; });
  K.eq("a circuit he gets in TikZ is a drawing on the page", !!tk && tk.w > 200 && !tk.miss && tk.src, tk);
  await openNote(cdp, { nbId: fx.nbId, pages: [{ id: page, n: 1 }] }, 0, { immerse: false }); await sleep(500);
  if (process.env.SHOT){ const { writeFileSync } = await import("node:fs"); const c = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 80 }); writeFileSync(process.env.SHOT + "_2.jpg", Buffer.from(c.data, "base64")); }
  const back = said(await tool("read", { pages: page })); K.eq("asked for the page again, Claude gets the few lines it was drawn from, not a picture", /```tikz\n\\begin\{circuitikz\}/.test(back), back.slice(-500));
  const l2 = await names("#noteList > *"); K.eq("... and in it the page, under its own name", l2.some(x => x.includes('Noise <b>budget</b> & "limits"')), l2);
  const sec = await call(cdp, async id => { const n = await MarginCore.getNote(id), s = (await MarginCore.sectionsIn(n.notebookId)).find(x => x.id === n.sectionId); return s && s.name; }, page); K.eq("it stands in the section \"From Claude\"", sec === "From Claude", sec);
}

K.head("it is his page now:");
{
  const spot = await call(cdp, function(){ const p = document.getElementById("paper").getBoundingClientRect(), b = document.getElementById("body").getBoundingClientRect(); return { x: b.left + b.width * .5, y: Math.max(p.top, b.top) + (Math.min(p.bottom, innerHeight - 60) - Math.max(p.top, b.top)) * .6 }; });
  await penStroke(cdp, Array.from({ length: 30 }, (_, i) => [spot.x - 45 + i * 3, spot.y + Math.sin(i / 3) * 12])); await sleep(700);
  await call(cdp, function(){ const b = document.getElementById("body"); b.insertAdjacentHTML("beforeend", "<p>my own remark</p>"); b.dispatchEvent(new InputEvent("input", { bubbles: true })); }); await sleep(1200); await syncNow();
  const r = await tool("read_page", { page }), w = said(r); K.eq("he writes on it, by hand and by keyboard, and Claude reads both", /my own remark/.test(w) && /\| TIA \| 1 MΩ \|/.test(w) && pics(r).some(p => inked(p.data).c > 40), w.slice(0, 600));
  await call(cdp, async id => MarginCore.deleteNote(id), page).catch(() => null); await syncNow(); const d = await tool("read_page", { page }); K.eq("he throws it away: it is gone for Claude too", d.isError === true || /deleted/i.test(said(d)), said(d).slice(0, 200));
  const left = await call(cdp, async ids => { const o = []; for (const id of ids){ const n = await MarginCore.getNote(id), a = await MarginCore.getPageInk(id); o.push([!!n && !n.deletedAt, a.strokes.length]); } return o; }, fx.pages.map(p => p.id)); K.eq("his own pages are all as they were", left.every(x => x[0]) && left[0][1] === 62 && left[1][1] === 67 && left[2][1] === 62, left);
}
K.head("what Claude has read once need not be looked at again:");
{
  const id = fx.pages[0].id, kept = said(await tool("keep_text", { page: id, text: "servo loop in his own hand" })); let r = await tool("read", { pages: id });
  K.eq("the kept words come instead of the picture", /Kept/.test(kept) && /servo loop in his own hand/.test(said(r)) && !pics(r).length, [kept, said(r).slice(0, 300), pics(r).length]);
  const f = said(await tool("list", { find: "servo hand" })); K.eq("and they are found", /S1P1/.test(f) && /handwriting/.test(f), f);
  await openNote(cdp, fx, 0); const spot = await call(cdp, function(){ const p = document.getElementById("paper").getBoundingClientRect(); return { x: p.left + p.width * .5, y: p.top + p.height * .5 }; });
  await penStroke(cdp, Array.from({ length: 30 }, (_, i) => [spot.x - 45 + i * 3, spot.y + Math.sin(i / 3) * 12])); await sleep(900); await syncNow(); r = await tool("read", { pages: id });
  K.eq("he writes on: the page is looked at again", pics(r).length > 0 && !/servo loop in his own hand/.test(said(r)), [said(r).slice(0, 300), pics(r).length]);
}
K.head("Claude draws on a page he has (1.2):");
{
  const id = fx.pages[2].id, words = 'The path of the light:\n\n```tikz The path\n\\draw[->] (0,0) -- (4,0) node[right]{$I_{ph}$};\n```\n';
  await openNote(cdp, fx, 2); await syncNow(); const was = table();
  const look = (q = "") => call(cdp, async function(id, q){ const b = document.getElementById("body"), n = await MarginCore.getNote(id), adds = (await MarginCore.assetsFor(id)).filter(a => a.kind === "addition"), here = b.dataset.noteId === id, el = here && b.querySelector("[data-add]"), S = await MarginCore.getPageInk(id);
    let low = 0; (S ? S.strokes : []).forEach(s => { for (let i = 1; i < s.pts.length; i += 3) low = Math.max(low, s.pts[i]); }); const z = b.getBoundingClientRect().width / b.offsetWidth, f = here && b.querySelector("[data-add] ~ figure.imgblock"), im = f && f.querySelector("img"), p = document.getElementById("adPill");
    return { here, on: here ? b.querySelectorAll("[data-add]").length : -1, stored: (n.html.match(/data-add=/g) || []).length, adds: adds.length, done: adds.filter(a => a.done).length, pill: p ? p.innerText.replace(/\s+/g, " ").trim() : "", top: el ? Math.round((el.getBoundingClientRect().top - b.getBoundingClientRect().top) / z) : 0, low: Math.round(low), fig: im ? im.naturalWidth : 0, first: n.html.slice(0, 200), strokes: S ? S.strokes.length : 0, by: n.editedOn, me: MarginCore.deviceId() }; }, id, q);
  const a0 = await look(); const r = await tool("add_page", { to_page: id, content: words }), now = table();
  K.eq("it goes beside the page: not one letter of what he has is changed on the server", !r.isError && /foot of S1P3/.test(said(r)) && [...was].every(([k, v]) => now.get(k) === v) && now.size === was.size + 3, [said(r), now.size - was.size]);
  K.eq("Claude reads it as part of the page already", /The path of the light/.test(said(await tool("read", { pages: id }))));
  await syncNow(); await waitFor(cdp, `!!document.querySelector("#body [data-add]")`, "the piece on the page", 9000).catch(() => null); await sleep(900); let s = await look();
  K.eq("this device wrote last on the page: it stands there by itself, once, with its drawing", s.on === 1 && s.stored === 1 && s.adds === 1 && s.done === 1 && s.fig > 100, s);
  K.eq("right below everything that was there, the handwriting too", s.top > s.low && s.top < s.low + 140 && s.first === a0.first && s.strokes === a0.strokes, [s.top, s.low]); K.eq("one line says so and offers to show it", /From Claude, at the foot of this page/.test(s.pill) && /Show/.test(s.pill), s.pill);
  await call(cdp, function(){ document.querySelector("#adPill .adshow").click(); }); await sleep(500); const seen = await call(cdp, function(){ const e = document.querySelector("#body [data-add]").getBoundingClientRect(); return { y: e.top, h: innerHeight, pill: !!document.getElementById("adPill") }; }); K.eq("Show brings him there", seen.y > 0 && seen.y < seen.h && !seen.pill, seen);
  await syncNow(); const srv = table(); const rec = JSON.parse(sync.db.prepare("SELECT body FROM records WHERE store = 'assets' AND id LIKE 'add_%'").get().body); K.eq("the server knows that it is laid down, and Claude reads it once", !!rec.done && (said(await tool("read", { pages: id })).match(/The path of the light/g) || []).length === 1, rec.done);
  /* Undo takes it out, and it stays out */
  await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "z", code: "KeyZ", modifiers: 2, windowsVirtualKeyCode: 90 }); await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "z", code: "KeyZ", modifiers: 2, windowsVirtualKeyCode: 90 }); await sleep(900); s = await look(); K.eq("Undo takes it out", s.on === 0 && s.strokes === a0.strokes, s);
  await syncNow(); await openNote(cdp, fx, 1); await openNote(cdp, fx, 2); await sleep(1800); s = await look(); K.eq("and it does not come again", s.on === 0 && s.done === 1, s);
  /* another device wrote last on the page: this one asks first */
  await call(cdp, async function(id){ const n = await MarginCore.getNote(id); n.editedOn = "dev-other"; n.lastEdited = Date.now(); await MarginCore.putRaw("notes", n); }, id); await openNote(cdp, fx, 1); await openNote(cdp, fx, 2);
  await tool("add_page", { to_page: id, title: "Second", content: "One more line." }); await syncNow(); await waitFor(cdp, `!!document.getElementById("adPill")`, "the line that asks", 9000).catch(() => null); s = await look();
  K.eq("another device wrote last on it: this one lays nothing down by itself, it asks", s.on === 0 && s.stored === 0 && /Claude has something for this page/.test(s.pill), s);
  await call(cdp, function(){ document.querySelector("#adPill .adshow").click(); }); await sleep(1500); s = await look(); K.eq("a tap, and it stands there", s.on === 1 && s.done === 2 && !s.pill, s);
  /* switched off between the page and the mark */
  await call(cdp, async function(id){ const a = (await MarginCore.assetsFor(id)).filter(a => a.kind === "addition").pop(); delete a.done; await MarginCore.putRaw("assets", a); }, id); await openNote(cdp, fx, 1); await openNote(cdp, fx, 2); await sleep(2200); s = await look(); K.eq("switched off in between: it is not laid down twice", s.on === 1 && s.stored === 1, s);
  /* it arrives while the pen is writing */
  await tool("add_page", { to_page: id, content: "It waited for the pen." }); const spot = await call(cdp, function(){ const p = document.getElementById("paper"), b = document.getElementById("body"), r = p.getBoundingClientRect(); p.scrollTop += b.getBoundingClientRect().top - r.top - 20; const t = b.getBoundingClientRect(); return { x: t.left + t.width * .5, y: Math.max(t.top, r.top) + r.height * .45 }; }); await sleep(900);
  await call(cdp, function(){ document.getElementById("syncNow").click(); }); let early = 0; for (let k = 0; k < 14; k++){ await penStroke(cdp, Array.from({ length: 16 }, (_, i) => [spot.x - 150 + k * 20 + i, spot.y + Math.sin(i / 2 + k) * 9])); await sleep(150); early = Math.max(early, (await look()).on); }
  const during = await call(cdp, async id => (await MarginCore.assetsFor(id)).filter(a => a.kind === "addition").length, id); await sleep(4500); s = await look();
  K.eq("while the pen is writing nothing moves under it; then it is laid down, below what was just written", during === 3 && early === 1 && s.on === 2 && s.done === 3 && s.strokes === a0.strokes + 14, { during, early, s });
  /* it asks here, and meanwhile the other device lays it down */
  await call(cdp, async function(id){ const n = await MarginCore.getNote(id); n.editedOn = "dev-other"; n.lastEdited = Date.now(); await MarginCore.putRaw("notes", n); }, id); await openNote(cdp, fx, 1); await openNote(cdp, fx, 2);
  await tool("add_page", { to_page: id, content: "Laid down by the other one." }); await syncNow(); await waitFor(cdp, `!!document.getElementById("adPill")`, "the line that asks", 9000).catch(() => null); const asks = (await look()).pill;
  const row = q => { const r = sync.db.prepare("SELECT * FROM records WHERE " + q).get(); return { store: r.store, id: r.id, body: JSON.parse(r.body) }; }, last = row("store = 'assets' AND body LIKE '%Laid down by the other one%'"), pg = row(`store = 'notes' AND id = '${id}'`), t9 = Date.now() + 2000;
  last.body.done = last.body.lastEdited = t9; last.body.editedOn = "dev-other"; pg.body.html += last.body.html; pg.body.lastEdited = t9; pg.body.editedOn = "dev-other";
  await fetch(sync.url + "/push", { method: "POST", headers: { "x-margin-key": KEY, "content-type": "application/json" }, body: JSON.stringify({ records: [last, pg].map(x => ({ ...x, updated_at: t9, deleted: 0, device: "dev-other" })) }) });
  await syncNow(); await sleep(2500); s = await look(); K.eq("the line stops asking, and offers to show it", /has something for this page/.test(asks) && /at the foot of this page/.test(s.pill) && s.on === 3 && s.done === 4, [asks, s]);
  /* the other device typed something new on it; a tap here must not save the older page over that */
  await tool("add_page", { to_page: id, content: "The fifth." }); const pg2 = row(`store = 'notes' AND id = '${id}'`), t10 = Date.now() + 4000; pg2.body.html = pg2.body.html.replace("P3 L2 the quick brown fox 3.2", "P3 L2 the quick brown fox 3.2 NEWER WORDS"); pg2.body.lastEdited = t10; pg2.body.editedOn = "dev-other";
  await fetch(sync.url + "/push", { method: "POST", headers: { "x-margin-key": KEY, "content-type": "application/json" }, body: JSON.stringify({ records: [{ ...pg2, updated_at: t10, deleted: 0, device: "dev-other" }] }) });
  await syncNow(); await waitFor(cdp, `/has something/.test((document.getElementById("adPill") || {}).innerText || "")`, "it asks", 9000).catch(() => null); await call(cdp, function(){ document.querySelector("#adPill .adshow").click(); }); await sleep(2500); s = await look(); const html = await call(cdp, async id => (await MarginCore.getNote(id)).html, id);
  K.eq("a tap on it never saves an older page over newer words of the other device", s.on === 4 && s.stored === 4 && /NEWER WORDS/.test(html) && /The fifth/.test(html), [s, html.slice(0, 260)]);
}
await close(); await sync.close(); await link.close(); rmSync(dir, { recursive: true, force: true }); K.done();
