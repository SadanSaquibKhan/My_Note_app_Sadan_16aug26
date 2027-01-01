/* Nothing from outside may run (helper 19 of the big reading).

   About sixty harmless, well-known pieces of markup, as they stand in every public list for checking one's own
   page. Each of them would only put its number into window.__ran. They are given to a local copy of the app by
   every way in: pasted, opened as a file, as names and tags, shared from another app, out of a backup file,
   by sync from another device, as a piece "From Claude" and as a file that hangs on a page. Then everything on the page is touched, focused and tapped. No number may ever be there, and the words
   beside the pieces must all still be there.
   Run: node tests/browser-run.mjs big-19-nothingruns */
import path from "node:path"; import { fileURLToPath } from "node:url";
import { openTab, makeFixture, openNote, call, ev, sleep, kit, waitFor, APP } from "./_browser.mjs";
import { startSyncServer } from "./_syncserver.mjs"; import { openDevice } from "./_twodev.mjs";
const T = kit(), here = path.dirname(fileURLToPath(import.meta.url));

/* @ stands for "note that number so-and-so has run" */
const RAW = [
  '<script>@</script>', '<img src=x onerror=@>', '<img src=x onerror="@">', "<img src='x' onerror='@'>", '<img/src=x/onerror=@>', '<IMG SRC=x OnErRoR=@>', '<img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" onload=@>',
  '<svg onload=@></svg>', '<svg/onload=@></svg>', '<svg><script>@</script></svg>', '<svg><image href=x onerror=@></image></svg>', '<svg><g onmouseover=@><rect width="50" height="50"/></g></svg>',
  '<svg><a href="javascript:@"><text x="9" y="20">w</text></a></svg>', '<svg><a xlink:href="javascript:@"><text x="9" y="20">w</text></a></svg>', '<svg><a><animate attributeName="href" values="javascript:@"/><text x="9" y="20">w</text></a></svg>',
  '<svg><a><set attributeName="href" to="javascript:@"/><text x="9" y="20">w</text></a></svg>', '<svg><animate onbegin=@ attributeName="x" dur="1s"/></svg>', '<svg><set onbegin=@ attributeName="x" to="1"/></svg>', '<svg><foreignObject><img src=x onerror=@></foreignObject></svg>',
  '<a href="javascript:@">w</a>', '<a href="JaVaScRiPt:@">w</a>', '<a href=" javascript:@">w</a>', '<a href="java&#10;script:@">w</a>', '<a href="java&Tab;script:@">w</a>', '<a href="&#106;avascript:@">w</a>', '<a href="javascript&colon;@">w</a>', '<a href="&#1;javascript:@">w</a>',
  '<a class="ilink" href="javascript:@">w</a>', '<a class="ilink ext" href="javascript:@" target="_blank">w</a>', '<a href="#/" onclick=@>w</a>', '<a href="data:text/html,<script>@</script>" onfocus=@ tabindex=0>w</a>',
  '<iframe src="javascript:parent.@"></iframe>', '<iframe srcdoc="<script>@</script>"></iframe>', '<iframe srcdoc="&lt;img src=x onerror=@&gt;"></iframe>', '<iframe src="about:blank" onload=@></iframe>', '<object data="javascript:@"></object>', '<object data="x" onerror=@>w</object>', '<embed src="javascript:@">', '<embed src="x" onerror=@>',
  '<video src=x onerror=@></video>', '<video><source src=x onerror=@></video>', '<audio src=x onerror=@></audio>', '<video poster="x" onloadstart=@ src=x></video>', '<details open ontoggle=@><summary>w</summary>w</details>', '<input autofocus onfocus=@>', '<select autofocus onfocus=@><option>w</option></select>', '<textarea autofocus onfocus=@>w</textarea>', '<button onclick=@>w</button>',
  '<form action="javascript:@"><input type="submit" value="w"></form>', '<form><button formaction="javascript:@">w</button></form>', '<p tabindex=0 onfocus=@>w</p>', '<p onpointerover=@ onmouseover=@>w</p>', '<b style="animation:m5none 1ms" onanimationstart=@>w</b>', '<marquee onstart=@>w</marquee>', '<style onload=@>x{}</style>', '<link rel="stylesheet" href="data:text/css,x{}" onload=@>', '<meta http-equiv="refresh" content="0;url=javascript:@">', '<body onload=@>', '<base href="javascript:@//">',
  '<math><a xlink:href="javascript:@" href="javascript:@">w</a></math>', '<math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src=x onerror=@&gt;">', '<noscript><p title="</noscript><img src=x onerror=@>">', '<form><math><mtext></form><form><mglyph><style></math><img src=x onerror=@>',
  '<figure class="imgblock" data-img="x&quot; onerror=@" data-cap="<img src=x onerror=@>" onclick=@></figure>', '<span class="math" data-tex="\\href{javascript:@}{w}"></span>', '<span class="math" data-tex="\\htmlData{x=1}{w}\\includegraphics{x onerror=@}"></span>'
];
const code = n => `top.__ran[${n}]=1`;
const S = RAW.map((s, n) => s.replace(/@/g, code(n)));
/* one sample on a line of its own between two words that must stay; those that swallow what follows get a page's end */
const GREEDY = /<noscript|<mglyph|<body|<base/;
const PAGES = []; { const calm = S.map((s, n) => [s, n]).filter(x => !GREEDY.test(x[0])), rest = S.map((s, n) => [s, n]).filter(x => GREEDY.test(x[0]));
  for (let i = 0; i < calm.length; i += 9) PAGES.push(calm.slice(i, i + 9).map(([s, n]) => `<p>word${n}a</p><div>${s}</div><p>word${n}b</p>`).join(""));
  rest.forEach(([s, n]) => PAGES.push(`<p>word${n}a</p><div>${s}</div>`)); }

/* the service worker stays away: when it is ready the app loads itself again, in the middle of a question */
const INIT = `window.__ran = window.__ran || {}; try { navigator.serviceWorker.register = () => new Promise(() => {}); } catch (e) {}`;
const tab = await openTab({ width: 779, height: 1244, wall: false }), cdp = tab.cdp;               /* the second wall (b261) is switched off: the first has to hold alone. The second: doors-browser.mjs */
await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: INIT }); await ev(cdp, INIT + "true");
/* touch, focus, hover and tap everything that is on a page or in a window over it */
const poke = c => call(c, async function(){
  const stop = e => { const a = e.target.closest && e.target.closest("a[href]"); if (a && /^(https?:|mailto:)/i.test(a.href) && !/^#/.test(a.getAttribute("href"))) e.preventDefault(); };
  addEventListener("click", stop, true);
  const zone = "#body, #pracText, #prevPeekBody, #nextPeekBody, #sstripBody, #verPage, .ffstrip, #crumbs, #noteList, #noteTags, #favBar";
  for (const e of document.querySelectorAll(zone.split(", ").map(z => z + " *").join(", "))){
    if (e.closest("#noteList, #noteTags, #favBar, #crumbs, .imgblock, .filechip")) continue;
    for (const t of ["pointerover", "mouseover", "mouseenter"]) e.dispatchEvent(new MouseEvent(t, { bubbles: true }));
    try { if (e.focus) e.focus({ preventScroll: true }); } catch (x) {}
    if (/^(a|button|input|form)$/i.test(e.localName) && e.isConnected){ try { if (e.localName === "form"){ if (/script/i.test(e.getAttribute("action") || "")) e.requestSubmit(); }      /* a plain one would only load the app again */
      else e.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); } catch (x) {} }
  }
  await new Promise(r => setTimeout(r, 250)); removeEventListener("click", stop, true); return true;
});
const ran = async c => { await sleep(150); return ev(c, `(() => { const r = Object.keys(window.__ran || {}).map(Number); window.__ran = {}; return r; })()`); };
const say = l => l.map(n => RAW[n] || n);
const clean = async (words, c = cdp) => { const l = await ran(c); T.eq(words + ": nothing ran", l.length === 0, l.length + " ran: " + JSON.stringify(say(l)).slice(0, 900)); };
const alive = async (c = cdp) => ev(c, `typeof MarginCore === "object" && !!document.getElementById("body")`);

const give = (files, c = cdp) => call(c, function(list){ const dt = new DataTransfer(); list.forEach(f => dt.items.add(new File([f[1]], f[0], { type: f[2] || "" }))); const i = document.getElementById("ffFile"); i.files = dt.files; i.dispatchEvent(new Event("change")); return true; }, files);
const shut = () => ev(cdp, `document.querySelectorAll("dialog[open]").forEach(d => d.close()), true`);
let fx, srv, A, B;
try {
  fx = await makeFixture(cdp, { pages: 3, lines: 2 }); await openNote(cdp, fx, 1, { immerse: false }); await sleep(400);
  T.eq("there are about sixty samples, and the flag can be set at all", S.length >= 60 && await ev(cdp, `(() => { const d = document.createElement("div"); d.innerHTML = '<img src=x onerror=${code(1)}>'; return new Promise(r => setTimeout(() => r(window.__ran[1] === 1), 800)); })()`), S.length);
  await ran(cdp);

  T.head("pasted:");
  const paste = (list, kind) => call(cdp, async function(list, kind){
    const b = document.getElementById("body"); b.innerHTML = "<p>start</p>"; 
    for (const s of list){ b.focus(); const r = document.createRange(); r.selectNodeContents(b); r.collapse(false); const g = getSelection(); g.removeAllRanges(); g.addRange(r);
      const dt = new DataTransfer(); if (kind === "html"){ dt.setData("text/html", "<h2>head</h2>" + s + "<p>tail <b>x</b></p>"); dt.setData("text/plain", "w"); } else dt.setData("text/plain", s);
      b.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); await new Promise(r => setTimeout(r, 25)); }
    await new Promise(r => setTimeout(r, 400)); return (b.textContent.match(/head/g) || []).length; }, list, kind);
  const heads = await paste(S, "html"); await poke(cdp); T.eq("the pieces of web pages are there", heads === S.length, heads); await clean("as a piece of a web page");
  await paste(S.map((s, n) => `## head ${n}\n\n${s}\n\n- one ${s}\n- [w](javascript:${code(n)})\n\n![${s}](javascript:${code(n)}) and <javascript:${code(n)}>\n\n| ${s} | b |\n|---|---|\n| [a](JaVaScRiPt:${code(n)}) | b |`), "text"); await poke(cdp); await clean("as Markdown");
  await paste(S.map((s, n) => "```svg cap\"" + s + "\n<svg viewBox=\"0 0 9 9\">" + s + "</svg>\n```\n\n$$\n\\href{javascript:" + code(n) + "}{x} " + s + "\n$$\n\n> [!" + "Note] " + s), "text"); await poke(cdp); await clean("in drawings, formulas and boxes");

  T.head("opened as a file:");
  const file = async (name, files) => { await openNote(cdp, fx, 2, { immerse: false }); await give(files); await waitFor(cdp, `document.getElementById("ffDlg").open`, name, 60000); await sleep(500); await poke(cdp);
    await call(cdp, async function(){ const b = [...document.querySelectorAll("#ffDlg .ffrow")].find(x => /Right after this page|on this page|From Claude/i.test(x.textContent)); if (b) b.click(); }); await waitFor(cdp, `!document.getElementById("ffDlg").open && document.getElementById("notice").hidden`, name + " put", 60000); await sleep(700); await poke(cdp); await clean(name); };
  await file("a web page", S.map((s, n) => ["p" + n + ".html", `<!doctype html><title>${s.replace(/<\/?title>/g, "")}</title><h1>H${n}</h1>${s}<p>w</p>`, "text/html"]));
  await file("a Markdown file", [["m" + S[2].replace(/[\/\\]/g, "") + ".md", S.map((s, n) => `## H${n}\n\n${s}\n`).join("\n"), "text/markdown"]]);
  await file("words, a table, LaTeX", [["t.txt", S.join("\n\n"), "text/plain"], ["t.csv", S.map(s => '"' + s.replace(/"/g, '""') + '",2').join("\n"), "text/csv"], ["t.tex", "\\section{a}\n" + S.join("\n\n") + "\n\\href{javascript:" + code(3) + "}{w}", "text/x-tex"]]);
  await file("a Jupyter notebook", [["n.ipynb", JSON.stringify({ nbformat: 4, cells: S.map(s => ({ cell_type: "markdown", source: s })).concat([{ cell_type: "code", source: "1", outputs: S.map(s => ({ data: { "text/html": "<table><tr><td>a</td><td>" + s + "</td></tr><tr><td>b</td><td>c</td></tr></table>" } })).concat(S.map(s => ({ data: { "image/svg+xml": "<svg viewBox='0 0 9 9'>" + s + "</svg>" } }))) }]) }), "application/json"]]);

  T.head("a PDF:");
  /* the reader for PDFs can turn what stands in a file into a program, to draw faster. It has to be told not to. */
  await openNote(cdp, fx, 2, { immerse: false });
  await ev(cdp, `(() => { let lib = window.pdfjsLib; const spy = v => new Proxy(v, { get(t, k){ return k === "getDocument" ? o => { window.__pdf = { may: o.isEvalSupported }; return t.getDocument(o); } : t[k]; } }); if (lib) lib = spy(lib); Object.defineProperty(window, "pdfjsLib", { configurable: true, get(){ return lib; }, set(v){ lib = v && spy(v); } }); return true; })()`);
  await give([["a.pdf", "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>endobj\n4 0 obj<</Length 33>>stream\nBT /F 20 Tf 20 90 Td (Shown) Tj ET\nendstream endobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>", "application/pdf"]]);
  await waitFor(cdp, `window.__pdf && document.getElementById("ffDlg").open`, "the PDF", 60000);
  T.eq("it is read, and nothing in it may become a program", await ev(cdp, `window.__pdf.may === false`), await ev(cdp, `window.__pdf`)); await shut(); await clean("a PDF");

  T.head("names and tags:");
  await call(cdp, async function(S, id, nbId){ const C = MarginCore; await C.setTags(id, S.slice(0, 40)); await C.saveNote(id, { title: S.join(" ") }); for (const s of S.slice(0, 12)){ const nb = await C.createNotebook(s, "slate"); const n = await C.createNote(nb.id, s, null); await C.createSection(nb.id, s, "blue"); await C.saveNote(n.id, { bookmark: s, starred: true }); } }, S, fx.pages[0].id, fx.nbId);
  await cdp.send("Page.reload"); await waitFor(cdp, `document.readyState === "complete" && typeof MarginCore === "object"`, "reload"); await openNote(cdp, fx, 1, { immerse: false });
  for (const h of ["#/starred", "#/marks", "#/weak", "#/search", "#/home", "#/trash"]){ await ev(cdp, `location.hash = ${JSON.stringify(h)}, true`); await sleep(350); }
  await call(cdp, async function(S){ const q = document.getElementById("searchBox"); for (const s of S){ q.value = s; q.dispatchEvent(new Event("input", { bubbles: true })); await new Promise(r => setTimeout(r, 30)); } await new Promise(r => setTimeout(r, 500)); }, S.slice(0, 20));
  for (const b of ["switchBtn", "outlineBtn", "tagBtn"]) { await ev(cdp, `(() => { const b = document.getElementById("${b}"); if (b) b.click(); return true; })()`); await sleep(250); await shut(); }
  await poke(cdp); await clean("titles, notebooks, sections, bookmarks, tags, the search");

  T.head("shared from another app:");
  await call(cdp, async function(S){ const box = await caches.open("margin-shared"); let i = 0; for (const s of S) await box.put(new Request("./shared/" + (100 + i++)), new Response(new Blob([i % 2 ? s : "# h\n\n" + s]), { headers: { "content-type": "text/plain", "x-name": encodeURIComponent((s.replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 80) || "Shared text") + ".txt") } })); }, S);
  await cdp.send("Page.navigate", { url: APP + "?shared=1" }); await waitFor(cdp, `document.readyState === "complete" && document.getElementById("ffDlg") && document.getElementById("ffDlg").open`, "shared", 60000); await sleep(600); await poke(cdp);
  await clean("shared words"); await shut();

  /* what is already in storage, whichever way it got there: every page is opened, and seen above and below its neighbours */
  const look = async (c, nbId, ids) => { let lost = []; for (let i = 0; i < ids.length; i++){ await ev(c, `location.hash = ${JSON.stringify("#/nb/" + nbId + "/note/" + ids[i])}, true`); await waitFor(c, `document.getElementById("body").dataset.noteId === ${JSON.stringify(ids[i])}`, "page " + i); await sleep(350); await poke(c);
      const words = [...new Set(PAGES[i].match(/word\d+[ab]/g))], t = await ev(c, `document.getElementById("body").textContent`); lost = lost.concat(words.filter(w => !t.includes(w))); } return lost; };

  T.head("out of a backup file:");
  const now = Date.now(), bk = { app: "margin", format: 2, version: 2, exportedAt: now, device: "other",
    notebooks: [{ id: "nb_b19", name: S[1], colour: "slate", createdAt: now, lastEdited: now, deletedAt: null }], sections: [{ id: "sc_b19", notebookId: "nb_b19", name: S[1], colour: "blue", order: 1, createdAt: now, lastEdited: now, deletedAt: null }], groups: [], chunks: [], practices: [], assets: [],
    notes: PAGES.map((h, i) => ({ id: "nt_b19" + i, notebookId: "nb_b19", sectionId: "sc_b19", title: "S1P" + (i + 1), html: h, tags: [S[1]], createdAt: now + i, lastEdited: now + i, deletedAt: null })) };
  await call(cdp, async function(t){ await MarginCore.importFile(new File([t], "backup.json", { type: "application/json" }), { mode: "merge" }); }, JSON.stringify(bk));
  await cdp.send("Page.reload"); await waitFor(cdp, `document.readyState === "complete" && typeof MarginCore === "object"`, "reload"); await sleep(600);
  let lost = await look(cdp, "nb_b19", PAGES.map((h, i) => "nt_b19" + i)); await clean("pages of a backup"); T.eq("all the words of those pages are still there", !lost.length, lost);
  const fine = '<p>a &lt;img src=x onerror=1&gt; b</p><p><a class="ilink ext" href="https://example.org/?a=1&amp;b=2" target="_blank" rel="noopener">w</a></p><svg viewBox="0 0 9 9"><path d="M0 0h9"></path></svg><p style="color: red;">on x = 1</p>';
  T.eq("a page without anything of that kind is shown and kept letter by letter as it was", await call(cdp, async function(id, h){ await MarginCore.saveNote(id, { html: h }); return true; }, fx.pages[2].id, fine) && (await openNote(cdp, fx, 2, { immerse: false }), await sleep(400), await ev(cdp, `document.getElementById("body").innerHTML`)) === fine && (await call(cdp, async id => (await MarginCore.getNote(id)).html, fx.pages[2].id)) === fine, await ev(cdp, `document.getElementById("body").innerHTML`));

  T.head("a file that hangs on a page:");
  const icons = [["a.html", "text/html", 0], ["b.xhtml", "application/xhtml+xml", 1], ["c.svg", "image/svg+xml", 2], ["d.xml", "text/xml", 3], ["e.html", "", 4], ["f.HTM", "TEXT/HTML; charset=utf-8", 5]];
  await call(cdp, async function(id, list){ const C = MarginCore; let h = "";
    for (const [name, type, n] of list){ const js = "(window.opener||window).__ran[" + (900 + n) + "]=1", svg = /svg|xhtml|xml/.test(name + type), src = svg ? (/svg/.test(name) ? '<svg xmlns="http://www.w3.org/2000/svg" width="99" height="99"><text x="9" y="20">Shown</text><script>' + js + "</script></svg>" : '<html xmlns="http://www.w3.org/1999/xhtml"><body><p>Shown</p><script>' + js + "</script></body></html>") : "<!doctype html><title>t</title><p>Shown</p><img src=x onerror='" + js + "'><script>" + js + "</script>";
      const a = await C.createFile(id, new Blob([src], { type }), name, type); h += '<p><span class="filechip" contenteditable="false" data-file="' + a.id + '">' + name + "</span></p>"; }
    await C.saveNote(id, { html: h }); return true; }, fx.pages[1].id, icons);
  await openNote(cdp, fx, 1, { immerse: false }); await waitFor(cdp, `document.querySelectorAll("#body .filechip[title]").length === ${icons.length}`, "the icons");
  const seen = [];
  for (let i = 0; i < icons.length; i++) seen.push(await call(cdp, async function(i){           /* one tap each: a browser opens one window for one tap */
    const was = window.open; let w = null; window.open = function(){ return w = was.apply(window, arguments); }; document.querySelectorAll("#body .filechip")[i].click(); await new Promise(r => setTimeout(r, 900)); window.open = was;
    try { return /Shown/.test(w.document.documentElement.textContent); } catch (e) { return "away"; } finally { try { w.close(); } catch (e) {} } }, i));
  T.eq("a web page and a drawing still open and show their words", seen[0] === true && seen[2] === true, seen); await clean("files behind an icon");

  T.head("from another device, and from Claude:");
  const srvDir = process.env.MARGIN_SYNCSRV || path.join(here, "../sync-server");
  srv = await startSyncServer({ workerPath: path.join(srvDir, "worker.js"), schemaPath: path.join(srvDir, "schema.sql"), r2: true });
  A = await openDevice("other", { width: 900, height: 1200, wall: false }); B = await openDevice("tablet", { width: 779, height: 1244, wall: false });
  await B.cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: INIT }); for (const d of [A, B]) await ev(d.cdp, INIT + "true");
  const P = await A.call(async function(pages, S){ const C = MarginCore, nb = await C.createNotebook(S[1], "slate"), ids = []; const plain = await C.createNote(nb.id, "S1P1", null); await C.saveNote(plain.id, { html: "<p>first</p><p>second</p>" });
    for (let i = 0; i < pages.length; i++){ const n = await C.createNote(nb.id, "S1P" + (i + 2), null); await C.saveNote(n.id, { html: pages[i], tags: [S[1]] }); ids.push(n.id); } return { nb: nb.id, plain: plain.id, ids }; }, PAGES, S);
  await A.syncOn(srv.url, "test-key"); await A.sync(); await B.syncOn(srv.url, "test-key"); await B.sync();
  lost = await look(B.cdp, P.nb, P.ids); await clean("pages that came by sync", B.cdp); T.eq("all the words of those pages are there too", !lost.length, lost);
  await B.open(P.nb, P.plain); await B.sync(); await A.sync(); await A.call(async function(id, h){ await MarginCore.saveNote(id, { html: "<p>first</p>" + h + "<p>second</p>" }); }, P.plain, PAGES[0]); await A.sync(); await B.sync();
  await waitFor(B.cdp, `/word0a/.test(document.getElementById("body").textContent)`, "the change while the page is open"); await sleep(400); await poke(B.cdp); await clean("a change that comes while the page is open", B.cdp);
  await B.call(async function(id, S){ const C = MarginCore, t = Date.now(); await C.saveNote(id, { html: "<p>his own last words here</p>" }); await C.putRaw("assets", { id: "add_b19", noteId: id, kind: "addition", html: '<p class="fromclaude" data-add="add_b19">From Claude</p>' + S, createdAt: t, lastEdited: t, deletedAt: null, editedOn: "claude" }); }, P.plain, PAGES[1]);
  await B.open(P.nb, P.ids[0]); await B.open(P.nb, P.plain); await sleep(2500); await poke(B.cdp);
  T.eq("the piece from Claude was laid down", await ev(B.cdp, `!!document.querySelector('#body [data-add="add_b19"]')`)); await clean("a piece from Claude", B.cdp);
  T.eq("the app is still there", await alive() && await alive(B.cdp));
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 600)); }
finally { for (const d of [A, B]) try { if (d) await d.close(); } catch (e) {} try { if (srv) await srv.close(); } catch (e) {} await tab.close(); T.done(); process.exit(process.exitCode || 0); }
