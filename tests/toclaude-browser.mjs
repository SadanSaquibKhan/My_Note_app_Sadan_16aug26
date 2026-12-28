/* Pages for Claude (b223): one PDF with what you see, and the typed words as text.

   The file is taken apart here with nothing but zlib: sheets, pictures, words. Nothing of a page may
   change by it. Run: node tests/browser-run.mjs toclaude */
import { openTab, makeFixture, openNote, call, ev, sleep, kit, waitFor } from "./_browser.mjs";
import { inflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
const T = kit(), [W, H] = process.env.MARGIN_W ? [+process.env.MARGIN_W, +process.env.MARGIN_H] : [779, 1244];
const tab = await openTab({ width: W, height: H, dpr: 1 }), cdp = tab.cdp;
/* what is saved is caught before the browser makes a download of it */
await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__errs = []; window.__files = []; addEventListener("error", e => __errs.push(String(e.message)));
  (function(){ const c = console.error; console.error = function(){ __errs.push([...arguments].map(x => x && x.stack || String(x)).join(" ")); c.apply(console, arguments); }; const u = URL.createObjectURL; URL.createObjectURL = function(b){ if (b instanceof File && /pdf/.test(b.type)) __files.push(b); return u.call(URL, b); }; HTMLAnchorElement.prototype.click = (o => function(){ if (!this.download) o.call(this); })(HTMLAnchorElement.prototype.click); })();` });
/* a PDF of ours -> { sheets: [{ w, h, words, at: [[x, y, s]], dark(x, y) }], titles } */
const pdf = buf => { const s = buf.toString("latin1"), obj = {}; for (const m of s.matchAll(/(?:^|\n)(\d+) 0 obj\n/g)){ const a = m.index + m[0].length, k = s.indexOf("stream\n", a), e = s.indexOf("endobj", a); let head = s.slice(a, k > 0 && k < e ? k : e), data = null; const l = /\/Length (\d+)>>$/.exec(head); if (l) data = buf.subarray(k + 7, k + 7 + +l[1]); obj[m[1]] = { head, data }; }
  const uni = h => { let o = ""; for (let i = 0; i < h.length; i += 4) o += String.fromCharCode(parseInt(h.slice(i, i + 4), 16)); return o; }, map = {}; for (const m of obj[4].data.toString().matchAll(/<(\w{4})> <(\w+)>/g)) map[m[1]] = uni(m[2]);
  const kids = /\/Kids\[([^\]]*)\]/.exec(obj[2].head)[1].match(/\d+(?= 0 R)/g), xref = +/startxref\n(\d+)/.exec(s)[1], rows = s.slice(xref).split("\n").slice(3); const good = Object.keys(obj).every(id => s.startsWith(id + " 0 obj", +rows[id - 1].slice(0, 10)));
  return { good, titles: Object.values(obj).map(o => /\/Title <FEFF(\w*)>\/Parent/.exec(o.head)).filter(Boolean).map(m => uni(m[1])), sheets: kids.map(k => { const p = obj[k].head, [, , w, h] = /MediaBox\[(\S+) (\S+) (\S+) (\S+)\]/.exec(p).slice(1).map(Number), c = inflateSync(obj[/Contents (\d+)/.exec(p)[1]].data).toString(), im = obj[/\/I (\d+)/.exec(p)[1]], iw = +/Width (\d+)/.exec(im.head)[1], ih = +/Height (\d+)/.exec(im.head)[1];
    const at = [...c.matchAll(/1 0 0 1 (\S+) (\S+) Tm <(\w+)>/g)].map(m => [+m[1], +m[2], m[3].match(/.{4}/g).map(x => map[x]).join("")]), jpeg = /DCTDecode/.test(im.head), px = jpeg ? null : inflateSync(im.data), pal = jpeg ? "" : /<(\w+)>/.exec(im.head)[1];
    const dot = (x, y) => { const i = px[Math.round(y) * iw + Math.round(x)] * 6; return [0, 2, 4].map(q => parseInt(pal.slice(i + q, i + q + 2), 16)); };
    return { w, h, iw, ih, jpeg, words: at.map(a => a[2]).join("\n"), at, dot, dark: (x, y, r = 3) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.min(...dot(x + a, y + b)) < 120) return true; return false; } }; }) }; };

const files = async () => { const n = await ev(cdp, `__files.length`), out = []; for (let i = 0; i < n; i++){ const r = await call(cdp, async function(i){ const a = new Uint8Array(await __files[i].arrayBuffer()); let s = ""; for (let k = 0; k < a.length; k += 32768) s += String.fromCharCode.apply(null, a.subarray(k, k + 32768)); return [__files[i].name, btoa(s)]; }, i); const b = Buffer.from(r[1], "base64"); if (process.env.KEEP) writeFileSync(process.env.KEEP + "/" + (files.n = (files.n || 0) + 1) + ".pdf", b); out.push(Object.assign(pdf(b), { name: r[0], size: b.length })); } await ev(cdp, `__files.length = 0; 1`); return out; };
const press = re => call(cdp, function(s){ const b = [...document.querySelectorAll("#tcDlg button, #tcDlg label")].find(x => new RegExp(s, "i").test(x.textContent)); if (!b) return false; b.click(); return true; }, re);
const open = async () => { await ev(cdp, `document.getElementById("tcBtn").click(); 1`); await waitFor(cdp, `document.getElementById("tcDlg").open`, "the window"); await sleep(150); };
const make = async (what, more) => { await open(); if (what) await press(what); if (more) await more(); await press("^Make the file"); await waitFor(cdp, `/^Ready/.test(document.querySelector("#tcDlg .tcsum")?.textContent || "")`, "the file", 90000); const said = await ev(cdp, `document.querySelector("#tcDlg .tcsum").textContent`); await press("^Save the file"); await sleep(1300); const f = await files(); f.said = said; return f; };
const store = nb => call(cdp, async function(nb){ const out = {}; for (const n of await MarginCore.notesIn(nb)){ const a = await MarginCore.getPageInk(n.id); out[n.id] = [n.title, n.html, n.lastEdited, a && JSON.stringify(a.strokes).length, a && a.lastEdited]; } return JSON.stringify(out); }, nb);
const seed = (id, defs) => call(cdp, async function(id, defs){ const a = await MarginCore.getPageInk(id, { create: true }); await MarginCore.saveAsset(a.id, { strokes: defs.map(d => { const s = MarginCore.newStroke("pen", d[4] || "ink", 3), p = []; for (let i = 0; i <= 20; i++) p.push(d[0] + (d[2] - d[0]) * i / 20, d[1] + (d[3] - d[1]) * i / 20, .6); s.pts = p; return s; }) }); }, id, defs);

try {
  const fx = await makeFixture(cdp, { pages: 5, lines: 0 }), P = fx.pages.map(p => p.id);
  await call(cdp, async function(){ await MarginCore.setMeta("inkPin", 0); });
  await seed(P[0], [[100, 200, 300, 200], [100, 400, 300, 400, "blue"]]);
  /* a long page: a line every 40, so there is always a gap to cut in */
  await seed(P[1], Array.from({ length: 60 }, (_, i) => [80, 60 + i * 40, 600, 60 + i * 40]));
  await call(cdp, async function(id){ const C = MarginCore, d = C.Md.svg('<svg viewBox="0 0 640 200"><rect x="20" y="20" width="600" height="160" fill="#ff0000"/></svg>'), a = await C.createImage(id, new Blob([d.s], { type: "image/svg+xml" }), d.w, d.h);
    await C.saveNote(id, { title: "S1P3 Loop", html: C.Md.toHtml("# The loop\n\nThe error is $e = r - y$, 5 \u03a9 at 20 \u00b0C.\n\n| Part | Value |\n|---|---:|\n| R | 4.7 |\n") + C.Md.picture(a.id, d.w, d.h, "Drawn by Claude") }); const k = await C.getPageInk(id, { create: true }); await C.saveAsset(k.id, { strokes: [] }); }, P[2]);
  await call(cdp, async function(id){ const c = document.createElement("canvas"); c.width = 800; c.height = 1131; const x = c.getContext("2d"), im = x.createImageData(800, 1131); for (let i = 0; i < im.data.length; i += 4){ im.data[i] = (i * 7) & 255; im.data[i + 1] = (i >> 5) & 255; im.data[i + 2] = (i >> 9) & 255; im.data[i + 3] = 255; } x.putImageData(im, 0, 0); const b = await new Promise(r => c.toBlob(r, "image/png")), a = await MarginCore.createImage(id, b, 800, 1131);
    await MarginCore.saveNote(id, { html: '<figure class="imgblock pdfpage" contenteditable="false" data-img="' + a.id + '" data-pct="100" data-lock="1" data-pdfpage="1" data-ratio="1.4137"></figure><p><br></p>' }); }, P[3]);
  await cdp.send("Page.reload"); await waitFor(cdp, `document.readyState === "complete" && typeof MarginCore === "object"`, "boot"); await sleep(700);
  await openNote(cdp, fx, 0, { immerse: false }); await sleep(600); const was = await store(fx.nbId);

  T.head("the window:");
  await open(); const w = await call(cdp, function(){ const d = document.getElementById("tcDlg"), r = d.getBoundingClientRect(); return { words: d.innerText, fits: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, small: [...d.querySelectorAll("button,select,.tcsw")].filter(b => b.offsetHeight && b.offsetHeight < 40).length }; });
  T.eq("it asks which pages, and fits on the screen", /This page/.test(w.words) && /This section/.test(w.words) && /The whole notebook/.test(w.words) && w.fits && !w.small, w);
  await ev(cdp, `document.getElementById("tcDlg").close(); 1`);

  T.head("this page:");
  let f = await make(""), a = f[0], s = a && a.sheets[1];
  T.eq("one file, whole and well formed; first the sheet that explains it, then the page", f.length === 1 && a.good && a.sheets.length === 2 && /1 sheet|2 sheets/.test(f.said) && a.titles.join() === "About this file,S1P1", [f.said, a && a.titles]);
  T.eq("the first sheet says what it is and how to write back", /For Claude/.test(a.sheets[0].words) && /Markdown file \(\.md\)/.test(a.sheets[0].words) && /```svg/.test(a.sheets[0].words) && /S1P1 \(sheet 2\)/.test(a.sheets[0].words), a.sheets[0].words.slice(0, 500));
  const k = s.iw / 794, Y = y => (y + 30) * k;
  T.eq("the handwriting is in the picture, where it stands on the page, in its colour", s.dark(200 * k, Y(200)) && s.dot(200 * k, Y(400))[2] > 180 && s.dot(200 * k, Y(400))[0] < 90 && !s.dark(200 * k, Y(300)), [s.dot(200 * k, Y(200)), s.dot(200 * k, Y(400)), s.dot(200 * k, Y(300))]);
  T.eq("a line of 0.8 mm is sharp enough to read: two dots to a unit", k > 1.9, k);
  T.eq("the name of the page is there as a word, and that there is handwriting", /^S1P1\n/.test(s.words) && /handwriting on this sheet/.test(s.words), s.words);

  T.head("the whole notebook:");
  f = await make("whole notebook"); a = f[0]; const by = t => a.sheets.filter(x => x.words.split("\n")[0].startsWith(t));
  T.eq("every page is in it, in order, with its name", a.good && a.titles.join() === "About this file,S1P1,S1P2,S1P3 Loop,S1P4,S1P5", a.titles);
  const long = by("S1P2"); T.eq("a page of 2400 is cut into sheets of the shape of A4", long.length === 3 && long.every(x => x.ih / x.iw < 1.6), long.map(x => [x.iw, x.ih]));
  const rows = long.map(x => { let n = 0, on = false; for (let y = 40 * k; y < x.ih; y++){ const d = Math.min(...x.dot(300 * k, y)) < 120; if (d && !on) n++; on = d; } return n; });
  T.eq("no line is lost, none is cut through, none is there twice", rows.reduce((a, b) => a + b, 0) === 60, rows);
  const typed = by("S1P3")[0];
  T.eq("typed words are text, a formula is LaTeX, signs of every kind are right", /The loop/.test(typed.words) && /\$e = r - y\$/.test(typed.words) && /5 \u03a9 at 20 \u00b0C\./.test(typed.words) && /Drawn by Claude/.test(typed.words) && /4\.7/.test(typed.words), typed.words);
  const t1 = typed.at.find(x => /The error is/.test(x[2])), f1 = typed.iw / typed.w;
  T.eq("and they lie over the letters you see", !!t1 && typed.dark((t1[0] + 6) * f1, typed.ih - (t1[1] + 3) * f1, 9), t1);
  await openNote(cdp, fx, 2); await sleep(700); const here = await call(cdp, function(){ const w = document.createTreeWalker(document.getElementById("body"), 4); let n; while ((n = w.nextNode())) if (/The error is/.test(n.nodeValue)) break; const r = document.createRange(); r.selectNodeContents(n); const a = r.getClientRects()[0], s = document.querySelector(".sheet").getBoundingClientRect(), z = s.width / 794; return [(a.left - s.left) / z, (a.top - s.top) / z, a.height / z]; }), f2 = typed.w / 794;
  const pl = [t1[0] / f2, (typed.h - t1[1]) / f2 - 30]; T.eq("they stand where they stand on the page in hand, so the handwriting lies beside the right word", Math.abs(pl[0] - here[0]) < 1.5 && Math.abs(pl[1] - here[1] - here[2] * .8) < 1.5, [pl, here]);
  let red = 0; for (let y = 0; y < typed.ih; y += 6){ const d = typed.dot(typed.iw * .3, y); if (d[0] > 230 && d[1] < 40) red++; } T.eq("a drawing (SVG) is in the picture", red > 20, red);
  const photo = by("S1P4")[0]; T.eq("a photograph goes as a photograph (JPEG) and fills its sheet", photo.jpeg && Math.abs(photo.ih / photo.iw - 1.4137 - 30 / 794) < .02, [photo.jpeg, photo.ih / photo.iw]);
  T.eq("not one letter and not one stroke of the notebook has changed", await store(fx.nbId) === was);

  T.head("from here to there, with and without the first sheet:");
  f = await make("From", async () => { await call(cdp, function(){ const s = document.querySelectorAll("#tcDlg select"); s[0].value = "2"; s[0].dispatchEvent(new Event("change")); s[1].value = "4"; s[1].dispatchEvent(new Event("change")); }); await press("first sheet that explains"); });
  a = f[0]; T.eq("only those pages; and then no sheet of words to Claude, a plain PDF for anybody", a.titles.join() === "S1P3 Loop,S1P4,S1P5" && !/For Claude/.test(a.sheets[0].words) && !/handwriting on this/.test(a.sheets.map(x => x.words).join()), [a.titles, a.sheets[0].words.slice(0, 200)]);
  await open(); T.eq("the choice about the first sheet is remembered", await ev(cdp, `!document.querySelectorAll("#tcDlg input[type=checkbox]")[1].checked`)); await press("first sheet that explains"); await ev(cdp, `document.getElementById("tcDlg").close(); 1`);
  await ev(cdp, `document.getElementById("pickBtn").click(); 1`); await sleep(300); await call(cdp, function(ids){ ids.forEach(id => document.querySelector('#noteList button.row[data-note="' + id + '"]').click()); }, [P[4], P[0]]); await sleep(200); await ev(cdp, `document.getElementById("pickClaude").click(); 1`); await waitFor(cdp, `document.getElementById("tcDlg").open`, "the window"); await press("^Make the file"); await waitFor(cdp, `/^Ready/.test(document.querySelector("#tcDlg .tcsum")?.textContent || "")`, "the file", 60000); await press("^Save the file"); await sleep(900); f = await files();
  T.eq("pages selected in the list, in the order of the notebook", f.length === 1 && f[0].titles.join() === "About this file,S1P1,S1P5", f.map(x => x.titles)); await ev(cdp, `document.getElementById("pickCancel").click(); 1`);

  T.head("what hangs off a page; at night; a browser that cannot draw the words with their looks:");
  await call(cdp, async function(a, b){ const C = MarginCore, w = await C.addPracticePage(a), s = await C.createSummaryFor(b, null); await C.saveNote(w.id, { html: "<p>worked out here</p>" }); await C.saveNote(s.id, { html: "<p>in short</p>" }); }, P[0], P[2]); await openNote(cdp, fx, 0, { immerse: false }); await sleep(500);
  await ev(cdp, `document.body.classList.add("dark"); 1`); f = await make("whole notebook", () => press("Short notes and working pages too")); a = f[0]; const own = a.sheets.filter(x => /worked out here|in short/.test(x.words)).map(x => x.words.split("\n")[0]);
  T.eq("the working page and the short note stand behind the page they belong to", own.length === 2 && /^Working page of S1P1/.test(own[0]) && /^Short note, from S1P3/.test(own[1]) && a.titles.indexOf(own[0]) === a.titles.indexOf("S1P1") + 1 && a.titles.indexOf(own[1]) === a.titles.indexOf("S1P3 Loop") + 1, [own, a.titles]);
  const night = a.sheets.find(x => x.words.startsWith("S1P3")), t2 = night.at.find(x => /The error is/.test(x[2])), f3 = night.iw / night.w; T.eq("with the dark look of the app the sheets are white and the words dark all the same", Math.min(...night.dot(night.iw - 20, night.ih - 20)) > 240 && night.dark((t2[0] + 6) * f3, night.ih - (t2[1] + 3) * f3, 9), night.dot(night.iw - 20, night.ih - 20)); await ev(cdp, `document.body.classList.remove("dark"); 1`);
  await ev(cdp, `(() => { const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src"); Object.defineProperty(HTMLImageElement.prototype, "src", { configurable: true, get(){ return d.get.call(this); }, set(v){ d.set.call(this, /foreignObject/.test(String(v).slice(0, 900)) ? "data:image/png;base64,AAAA" : v); } }); window.__src = d; })(); 1`);
  f = await make("From", async () => { await call(cdp, function(){ const s = document.querySelectorAll("#tcDlg select"); s[1].value = "2"; s[1].dispatchEvent(new Event("change")); s[0].value = "2"; s[0].dispatchEvent(new Event("change")); }); }); a = f[0].sheets.find(x => x.words.startsWith("S1P3")); const t3 = a.at.find(x => /The error is/.test(x[2]));
  T.eq("the words are there all the same, each line in its place", a.dark((t3[0] + 6) * f3, a.ih - (t3[1] + 3) * f3, 9)); await ev(cdp, `Object.defineProperty(HTMLImageElement.prototype, "src", __src); 1`);

  T.head("more than Claude can look at in one file:");
  await call(cdp, async function(nb){ const s = (await MarginCore.sectionsIn(nb))[0]; for (let i = 6; i <= 104; i++){ const n = await MarginCore.createNote(nb, "S1P" + i, s.id); const a = await MarginCore.getPageInk(n.id, { create: true }), k = MarginCore.newStroke("pen", "ink", 3); k.pts = [100, 100, .5, 200, 120, .5]; await MarginCore.saveAsset(a.id, { strokes: [k] }); } }, fx.nbId);
  await openNote(cdp, fx, 0, { immerse: false }); await sleep(500); const t0 = Date.now(); f = await make("whole notebook"); const ms = Date.now() - t0;
  T.eq("104 pages: two files, none with more than 100 sheets, nothing missing", f.length === 2 && f.every(x => x.good && x.sheets.length <= 100) && f[0].titles.length + f[1].titles.length === 106 && /part 1 of 2\.pdf$/.test(f[0].name), f.map(x => [x.name, x.sheets.length, x.titles.length, x.size]));
  T.eq("it stays small: far under the 30 MB a Project takes", f.every(x => x.size < 6e6), f.map(x => x.size)); console.log("       (" + ms + " ms for 104 pages here)");
  await open(); await press("whole notebook"); await press("^Make the file"); await sleep(60); await press("^Stop"); await waitFor(cdp, `[...document.querySelectorAll("#tcDlg button")].some(b => /^Make the file/.test(b.textContent))`, "the choices again", 15000); T.eq("Stop stops, and the choices are there again", (await files()).length === 0); await ev(cdp, `document.getElementById("tcDlg").close(); 1`);

  T.head("a PDF page as the neighbour of the page in hand:");
  await openNote(cdp, fx, 2); await sleep(900); const see = q => call(cdp, function(q){ const e = document.querySelector(q + " figure.pdfpage img"); if (!e) return null; const b = e.getBoundingClientRect(), h = e.closest(".sheet,.peekpage").getBoundingClientRect(); return [b.left, b.width, b.height, b.top - h.top].map(v => Math.round(v)); }, q);
  const near = await see("#nextPeekBody"); await openNote(cdp, fx, 3); await sleep(900); const live = await see("#body");
  T.eq("it stands exactly where it will stand when you come to it (it was a tenth smaller)", !!near && JSON.stringify(near) === JSON.stringify(live), [near, live]);

  const errs = await ev(cdp, `(window.__errs || []).filter(e => !/favicon|manifest|ERR_/.test(e))`); T.eq("no error on the way", errs.length === 0, errs.slice(0, 3));
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 700)); }
await tab.close(); T.done();
