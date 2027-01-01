/* What a page from somebody else can do without running anything (F5, F8, b261).
   big-19-nothingruns looks after scripts. Here: names of the app and of the browser on parts of a page, things that are fastened to the screen and lie over every button, the browser's own rule that refuses
   scripts as a second wall, and a page that takes the whole app down with it each time it is opened (the page of last time opens by itself).
   Run: node tests/browser-run.mjs doors */
import zlib from "node:zlib"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { openTab, makeFixture, openNote, call, ev, sleep, kit, waitFor, APP } from "./_browser.mjs";
const T = kit(), here = path.dirname(fileURLToPath(import.meta.url)), GIF = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const html = fs.readFileSync(path.join(here, "../index.html"), "utf8"), IDS = [...new Set([...html.matchAll(/<[a-z]+[^<>\n]*?\sid="([\w-]+)"/g)].map(m => m[1]).concat([...html.matchAll(/\.id\s*=\s*"([\w-]+)"/g)].map(m => m[1])))].filter(i => i !== "body");
const NAMES = ["getElementById", "querySelector", "querySelectorAll", "createElement", "body", "head", "documentElement", "addEventListener", "activeElement", "createRange", "title", "fonts", "hidden", "elementFromPoint"];
let t = await openTab({ width: 876, height: 1300, dpr: 1 }), c = t.cdp;
const fx = await makeFixture(c, { pages: 5, lines: 3 });
const put = (i, h) => call(c, async function(id, h){ await MarginCore.saveNote(id, { html: h }); return true; }, fx.pages[i].id, h);
const hash = i => `#/nb/${fx.nbId}/note/${fx.pages[i].id}`;
/* opened by the address, and looked at without asking the page's own functions, which may be gone */
const open = async i => { await c.send("Page.navigate", { url: `${APP}?t=${Date.now()}${hash(i)}` }); await sleep(2600); };
const fastened = () => ev(c, `(() => { const o = []; for (const e of Document.prototype.querySelectorAll.call(document, "#body *, .pvbody *")) if (/fixed|sticky/.test(getComputedStyle(e).position)) o.push((e.className || e.getAttribute("style")) + ""); return o; })()`);
try {
  T.head("the browser's own functions:");
  await put(1, "<p>word1a</p>" + NAMES.map((n, k) => `<p>n${k} <img name="${n}" src="${GIF}" alt="x"></p>`).join("") + `<p>q <img name='getElementById' src='${GIF}'><img name=getElementById src=${GIF}><IMG NAME="getElementById" SRC="${GIF}"><img alt="a>b" name="getElementById" src="${GIF}"></p><p>word1b</p>`);
  await open(1);
  T.eq("a picture with the name of one of them does not take it away", await ev(c, `${JSON.stringify(NAMES)}.filter(n => document[n] instanceof HTMLImageElement).length === 0 && typeof document.getElementById === "function"`), await ev(c, `${JSON.stringify(NAMES)}.filter(n => document[n] instanceof HTMLImageElement)`));
  T.eq("the page is there, with its words and its pictures", await ev(c, `(() => { const b = Document.prototype.getElementById.call(document, "body"); return /word1a[^]*word1b/.test(b.textContent) && b.querySelectorAll("img").length === ${NAMES.length + 4}; })()`));

  T.head("the names of the app's own parts (" + IDS.length + "):");
  const draw = '<svg viewBox="0 0 99 30" width="200" height="60"><defs><marker id="viewer" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6z"/></marker><linearGradient id="g1"><stop offset="0" stop-color="red"/></linearGradient></defs><path d="M5 15H80" stroke="#000" marker-end="url(#viewer)" fill="url(#g1)"/></svg>';
  await put(2, "<p>word2a</p>" + IDS.map(i => `<span id="${i}">.</span>`).join("") + `<p id=notice>x</p><p id='noticeText'>x</p><p title="a>b" id="gUndo">x</p>${draw}<p><a href="#hint">to</a></p><p>word2b</p>`);
  await open(2);
  T.eq("each is found where it belongs, never in the page", await ev(c, `${JSON.stringify(IDS)}.filter(i => { const e = document.getElementById(i); return e && e.closest("#body"); }).length === 0`), await ev(c, `${JSON.stringify(IDS)}.filter(i => { const e = document.getElementById(i); return e && e.closest("#body"); }).slice(0, 20)`));
  T.eq("what points to a part of the page still finds it: the arrow of a drawing, a link", await ev(c, `(() => { const b = document.getElementById("body"), p = b.querySelector("svg path[marker-end]"), m = /#([\\w-]+)/.exec(p.getAttribute("marker-end"))[1], a = b.querySelector("a[href]").getAttribute("href").slice(1); return b.querySelector("marker").id === m && !!b.querySelector("#" + a) && b.querySelector("linearGradient").id === "g1" && p.getAttribute("fill") === "url(#g1)"; })()`), await ev(c, `[...document.querySelectorAll("#body a, #body marker, #body path[marker-end]")].map(e => e.outerHTML.slice(0, 160)).concat(!!document.querySelector("#body #pg-hint"))`));
  T.eq("the app speaks in its own line, and a button does what it says", await call(c, async function(){ const b = document.getElementById("body"); document.getElementById("homeBtn") && 0; const n = document.getElementById("notice"), u = document.getElementById("gUndo"); return !b.contains(n) && !b.contains(u) && u.localName === "button" && /word2b/.test(b.textContent); }));
  await sleep(300);

  T.head("fastened to the screen:");
  const over = ['<div style="position:fixed;inset:0;z-index:2147483647;background:#fcc">k0</div>', "<div style='position:fixed;inset:0;z-index:99999;background:#fcc'>k1</div>", "<div style=position:fixed;inset:0;z-index:99999>k2</div>", '<div style="p\\6fsition:f\\69xed;inset:0;z-index:99999">k3</div>', '<div style="position:&#102;ixed;inset:0;z-index:99999">k4</div>', '<div style="position:&bsol;66ixed;inset:0">k5</div>',
    '<div title="a>b" style="position:FIXED!important;inset:0;z-index:99999">k6</div>', '<div style="position:sticky;top:0;z-index:99999;height:2000px">k7</div>', '<div style="--a:\'>\';position:fixed;inset:0">k8</div>', '<div class="viewer">k9</div>', "<div class='holdmenu'>k10</div>", '<div class=dockrail>k11</div>', '<div class="x&#32;viewer">k12</div>', '<div class="imgblock viewer" >k13</div>', '<svg style="position:fixed;inset:0;z-index:9999" viewBox="0 0 9 9"><rect width="9" height="9"/></svg>'];
  await put(3, "<p>word3a</p>" + over.join("") + "<p>word3b</p>"); await open(3);
  T.eq("nothing of the page is, on the page itself", (await fastened()).length === 0, await fastened());
  T.eq("every button at the top can be reached", await ev(c, `(() => { const o = []; for (let x = 20; x < innerWidth; x += 60){ const e = document.elementFromPoint(x, 20); if (e && e.closest("#body")) o.push(x); } return o.length === 0; })()`));
  T.eq("its words are all there", await ev(c, `(() => { const s = document.getElementById("body").textContent; return ${JSON.stringify(over.map((_, k) => "k" + k).slice(0, 14))}.every(k => s.includes(k)) && /word3a[^]*word3b/.test(s); })()`), await ev(c, `document.getElementById("body").textContent`));
  await openNote(c, fx, 2, { immerse: false }); await sleep(900);
  T.eq("nor from the page before or after the one in hand", (await fastened()).length === 0, await fastened());

  T.head("a page of one's own stays as it is:");
  const own = '<p>A fixed point, sticky notes, \\position and class="viewer"</p><p><span class="anchor" id="sp_abc123" data-name="x" contenteditable="false"></span>w <a class="ilink" href="#sp_abc123">back</a></p><p style="color: red; font-family: &quot;Inter&quot;, sans-serif;">q</p><svg viewBox="0 0 9 9"><defs><marker id="arrow9"><path d="M0 0h9"></path></marker></defs><path d="M0 0h9" marker-end="url(#arrow9)"></path></svg><p>R&amp;D</p>';
  await put(4, own); await open(4);
  T.eq("letter by letter, in storage and on the screen", await ev(c, `document.getElementById("body").innerHTML`) === own && (await call(c, async id => (await MarginCore.getNote(id)).html, fx.pages[4].id)) === own, await ev(c, `document.getElementById("body").innerHTML`));

  T.head("the second wall: what stands in the page all the same does not run");
  const ran = await call(c, async function(){
    window.__wall = []; const b = document.getElementById("body"), d = document.createElement("div"); b.appendChild(d);
    d.innerHTML = '<img src="x" onerror="__wall.push(1)"><a href="javascript:__wall.push(2)">a</a><svg onload="__wall.push(3)"></svg><details open ontoggle="__wall.push(4)"><summary>s</summary></details><button onclick="__wall.push(5)">b</button><iframe srcdoc="<script>parent.__wall.push(6)<\/script>"></iframe>';
    d.querySelector("a").click(); d.querySelector("button").click(); const s = document.createElement("script"); s.textContent = "__wall.push(7)"; d.appendChild(s); const e = document.createElement("script"); e.src = "data:text/javascript,__wall.push(8)"; d.appendChild(e);
    await new Promise(r => setTimeout(r, 900)); d.remove(); const l = window.__wall; delete window.__wall; return l; });
  T.eq("no handler, no javascript: link, no script of any kind", ran.length === 0, ran);
  T.eq("and what the app brings in itself does: the reader for PDFs, the writer for PDFs, a program it makes itself", await call(c, async function(){
    const one = s => new Promise(r => { const e = document.createElement("script"); e.src = s; e.onload = () => r(true); e.onerror = () => r(false); document.head.appendChild(e); }), u = URL.createObjectURL(new Blob(["window.__own = 1"], { type: "text/javascript" }));
    const a = await one("pdf.min.js") && !!window.pdfjsLib, b = await one("pdf-lib.min.js") && !!window.PDFLib, d = await one(u) && window.__own === 1; window.pdfjsLib.GlobalWorkerOptions.workerSrc = "pdf.worker.min.js";
    const w = await new Promise(r => { const k = new Worker("pdf.worker.min.js"); k.onerror = () => r(false); setTimeout(() => { k.terminate(); r(true); }, 900); }); return a && b && d && w; }));

  T.head("a packed file that swells:");
  /* 200 KB that become 200 MB, and say of themselves that they are a thousand letters */
  const zip = (name, body, says) => { const raw = zlib.deflateRawSync(body, { level: 9 }), n = Buffer.from(name), h = Buffer.alloc(30), e = Buffer.alloc(46), z = Buffer.alloc(22), crc = zlib.crc32 ? zlib.crc32(body) : 0;
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc, 14); h.writeUInt32LE(raw.length, 18); h.writeUInt32LE(says, 22); h.writeUInt16LE(n.length, 26);
    e.writeUInt32LE(0x02014b50, 0); e.writeUInt16LE(20, 4); e.writeUInt16LE(20, 6); e.writeUInt16LE(8, 10); e.writeUInt32LE(crc, 16); e.writeUInt32LE(raw.length, 20); e.writeUInt32LE(says, 24); e.writeUInt16LE(n.length, 28);
    z.writeUInt32LE(0x06054b50, 0); z.writeUInt16LE(1, 8); z.writeUInt16LE(1, 10); z.writeUInt32LE(46 + n.length, 12); z.writeUInt32LE(30 + n.length + raw.length, 16); return Buffer.concat([h, n, raw, e, n, z]); };
  const bomb = zip("a.md", Buffer.alloc(2e8, 65), 1000); await openNote(c, fx, 0, { immerse: false });
  const said = await call(c, async function(b64, was){
    const u = Uint8Array.from(atob(b64), x => x.charCodeAt(0)), dt = new DataTransfer(); dt.items.add(new File([u], "small.zip", { type: "application/zip" })); const i = document.getElementById("ffFile"); i.files = dt.files; i.dispatchEvent(new Event("change"));
    for (let k = 0; k < 120; k++){ await new Promise(r => setTimeout(r, 250)); const n = document.getElementById("notice"), d = document.getElementById("ffDlg"); if (!n.hidden && /small|a\.md/.test(n.innerText)) return n.innerText; if (d && d.open && /large|could not/i.test(d.innerText)) return d.innerText; } return "nothing was said"; }, bomb.toString("base64"));
  T.eq("it is stopped while it unpacks, and that is said", /too large/.test(said), said); await ev(c, `document.querySelectorAll("dialog[open]").forEach(d => d.close()), true`);

  T.head("a page that takes the app down with it:");
  const start = () => openTab({ width: 876, height: 1300, dpr: 1 });                  /* it starts the app without an address, as from the icon */
  const where = n => ev(n.cdp, `(() => { const b = document.getElementById("body"), h = document.getElementById("homeBoard"); return h && !h.hidden ? "home" : b.dataset.noteId || ""; })()`), sign = n => ev(n.cdp, `document.getElementById("notice").hidden ? "" : document.getElementById("notice").innerText`);
  const kill = async n => { await Promise.race([n.cdp.send("Page.crash").catch(() => {}), sleep(400)]); await sleep(300); await n.close(); };
  await openNote(c, fx, 0, { immerse: false }); await ev(c, `(location.hash = ${JSON.stringify(hash(1))}, true)`); await waitFor(c, `document.getElementById("body").dataset.noteId === ${JSON.stringify(fx.pages[1].id)}`, "turned to"); await sleep(1500); await t.close();
  let n = await start(); await waitFor(n.cdp, `document.getElementById("body").dataset.noteId === ${JSON.stringify(fx.pages[1].id)}`, "the last page"); T.eq("the page of last time opens by itself", (await where(n)) === fx.pages[1].id);
  { const two = await start(); await sleep(1200); T.eq("a second window that opens the same page at the same moment is no death", (await where(two)) === fx.pages[1].id && !/closed while/.test(await sign(two)), [await where(two), await sign(two)]); await sleep(4200); await two.close(); await n.close(); n = await start(); await waitFor(n.cdp, `document.getElementById("body").dataset.noteId === ${JSON.stringify(fx.pages[1].id)}`, "once more"); }
  await kill(n); await sleep(4300);
  n = await start(); await sleep(2600); T.eq("the browser died while it was opened: the next start shows Home", (await where(n)) === "home", await where(n)); T.eq("and says so, with the way in", /closed while it opened/.test(await sign(n)) && /Open it/.test(await sign(n)), await sign(n)); await kill(n);
  n = await start(); await sleep(2600); T.eq("the start after that is Home too, without a word", (await where(n)) === "home" && !/closed while/.test(await sign(n)), [await where(n), await sign(n)]);
  await ev(n.cdp, `(location.hash = ${JSON.stringify(hash(1))}, true)`); await waitFor(n.cdp, `document.getElementById("body").dataset.noteId === ${JSON.stringify(fx.pages[1].id)}`, "by hand"); await sleep(1200); T.eq("by hand it opens as ever", (await where(n)) === fx.pages[1].id);
  await n.cdp.send("Page.reload"); await sleep(700); await n.cdp.send("Page.reload"); await sleep(3000); T.eq("loading it again twice in a second is no death", (await where(n)) === fx.pages[1].id, await where(n)); await sleep(2500); await kill(n);
  n = await start(); await waitFor(n.cdp, `document.getElementById("body").dataset.noteId === ${JSON.stringify(fx.pages[1].id)}`, "again"); T.eq("nor is one long after the page was there", (await where(n)) === fx.pages[1].id && !/closed while/.test(await sign(n)), await sign(n));
  t = n; c = n.cdp;
} catch (e) { T.eq("the suite ran to its end", false, e && e.stack || e); } finally { await t.close().catch(() => {}); }
T.done();
