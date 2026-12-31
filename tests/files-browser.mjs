/* Files that become pages (b222): what Claude hands over as a file opens as real pages.

   The files are made here, letter by letter, so the suite needs nothing beside it. Everything is
   asked of the screen or of storage. Run: node tests/browser-run.mjs files */
import { openTab, makeFixture, openNote, penStroke, line, call, ev, sleep, kit, waitFor, APP } from "./_browser.mjs";
import { deflateRawSync } from "node:zlib";
const T = kit(), [W, H] = process.env.MARGIN_W ? [+process.env.MARGIN_W, +process.env.MARGIN_H] : [779, 1244];
const tab = await openTab({ width: W, height: H, dpr: 1 }), cdp = tab.cdp;
await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__errs = []; addEventListener("error", e => __errs.push(String(e.message))); (function(){ const c = console.error; console.error = function(){ __errs.push([...arguments].map(x => x && x.stack || String(x)).join(" ")); c.apply(console, arguments); }; })();` });

/* a .zip, as a zip program writes it */
const CRC = (() => { const t = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }); return b => { let c = ~0; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; }; })();
const zip = files => { const out = [], dir = []; let at = 0;
  for (const [name, data] of files){ const raw = Buffer.from(data), z = deflateRawSync(raw), nm = Buffer.from(name), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(CRC(raw), 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(nm.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10); c.writeUInt32LE(CRC(raw), 16); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(at, 42);
    out.push(h, nm, z); dir.push(c, nm); at += 30 + nm.length + z.length; }
  const d = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16); return Buffer.concat([...out, d, e]); };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAoAAAAFCAIAAADzBuo/AAAAEklEQVR4nGP4z8CAB+GTG8HSALfKY52fTcuYAAAAAElFTkSuQmCC", "base64");
const SVG = '<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="100" width="130" height="70" fill="#e8efff" stroke="#1f4fbf"/><text x="95" y="140" font-size="18">Sensor</text></svg>';
const WORDS = "The noise of the first stage decides what the whole chain can resolve, because everything that comes later is divided by its gain. ".repeat(3);
const MD = "# Noise of a readout\n\n" + WORDS + "\n\nA current is integrated for a time $T_1$:\n\n$$\nN = \\frac{I_x}{I_r} 2^n\n$$\n\n```svg The loop\n" + SVG + "\n```\n\n" +
  ["What sets the limit", "The four sources", "The time", "An example", "What to measure"].map((h, i) => `## ${i + 1}. ${h}\n\n${WORDS}\n\n- first, with **weight** and $\\sqrt{4kTR}$\n- second\n  - under it\n\n${WORDS}\n\n` + (i === 1 ? "| Source | Share |\n|---|---:|\n| Shot | 41 % |\n| Thermal | 33 % |\n\n" : "")).join("") + "- [ ] short the input\n- [x] warm up\n";
const HTML = '<!DOCTYPE html><html><head><title>Step response</title><style>:root{--hot:#d9480f}svg .c{fill:none;stroke:var(--hot);stroke-width:4}svg .t{fill:#1b2a4a;font:600 16px sans-serif}</style></head><body><nav>Menu</nav><h1>Step response</h1><p>It <em>overshoots</em>. See <a href="https://example.org/x">more</a>.</p><figure><svg viewBox="0 0 600 260" width="600" height="260"><path class="c" d="M60 220C120 20 160 30 580 100"/><text class="t" x="70" y="40">y(t)</text></svg><figcaption>It settles.</figcaption></figure><table><tr><th>a</th><th>b</th></tr><tr><td>1</td><td>2</td></tr></table><script>document.body.innerHTML = "HACKED"; try { top.hacked = 1; } catch (e) {}</scr' + 'ipt><img src="x" onerror="top.hacked = 1"></body></html>';
const W_ = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const p = (inner, st, more = "") => `<w:p><w:pPr>${st ? `<w:pStyle w:val="${st}"/>` : ""}${more}</w:pPr>${inner}</w:p>`, r = (t, pr = "") => `<w:r><w:rPr>${pr}</w:rPr><w:t xml:space="preserve">${t}</w:t></w:r>`, li = (t, l, n) => p(r(t), "", `<w:numPr><w:ilvl w:val="${l}"/><w:numId w:val="${n}"/></w:numPr>`);
const mr = t => `<m:r><m:t>${t}</m:t></m:r>`;
const DOCX = zip([["[Content_Types].xml", "<x/>"], ["word/document.xml", `<?xml version="1.0"?><w:document ${W_}><w:body>${p(r("Lab report"), "Title")}${p(r("Five ") + r("parts", "<w:b/>") + r(" and V") + r("os", '<w:vertAlign w:val="subscript"/>'))}${p(r("Method"), "H1")}${li("Short the inputs", 0, 1)}${li("Wait", 0, 1)}${li("a bullet", 0, 2)}${li("under it", 1, 2)}
  <w:p><m:oMathPara><m:oMath><m:sSub><m:e>${mr("V")}</m:e><m:sub>${mr("os")}</m:sub></m:sSub>${mr("=")}<m:f><m:num>${mr("1")}</m:num><m:den>${mr("N")}</m:den></m:f><m:nary><m:naryPr><m:chr m:val="&#8721;"/></m:naryPr><m:sub>${mr("i=1")}</m:sub><m:sup>${mr("N")}</m:sup><m:e>${mr("v")}</m:e></m:nary><m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>${mr("4kTR")}</m:e></m:rad></m:oMath></m:oMathPara></w:p>
  <w:tbl><w:tblPr><w:tblLook w:firstRow="1"/></w:tblPr><w:tr><w:tc>${p(r("Part"))}</w:tc><w:tc>${p(r("Offset"))}</w:tc></w:tr><w:tr><w:tc>${p(r("A"))}</w:tc><w:tc>${p(r("1.2"))}</w:tc></w:tr></w:tbl>${p('<w:r><w:drawing><a:blip r:embed="rId5"/></w:drawing></w:r>')}${p('<w:r><w:br w:type="page"/></w:r>')}${p(r("What next"), "H1")}${p(r("Again at 60 \u00b0C.") + `<w:del>${r("gone")}</w:del>`)}</w:body></w:document>`],
  ["word/_rels/document.xml.rels", '<Relationships><Relationship Id="rId5" Target="media/image1.png"/></Relationships>'], ["word/media/image1.png", PNG], ["word/styles.xml", `<w:styles ${W_}><w:style w:styleId="Title"><w:name w:val="Title"/></w:style><w:style w:styleId="H1"><w:name w:val="heading 1"/></w:style></w:styles>`],
  ["word/numbering.xml", `<w:numbering ${W_}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum><w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/></w:lvl><w:lvl w:ilvl="1"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>`]]);
const TEX = "\\documentclass{article}\\title{On chopping}\n\\tikzset{b/.style={draw,fill=red}}\n\\begin{document}\\maketitle % no\n\\section{Idea}\\label{s} It moves the offset to $f_{ch}$ (see~\\cite{enz96}), about 5\\,\\% of it.\n\\begin{align} V &= A\\,x \\label{e} \\\\ &\\approx B \\end{align}\n\\begin{enumerate}\\item one \\item two \\begin{itemize}\\item \\textbf{deep}\\end{itemize}\\end{enumerate}\n\\begin{tabular}{lr}\\hline Way & Noise \\\\ \\hline auto & $\\sqrt{2}$ \\\\ \\hline\\end{tabular}\n\\begin{figure}\\centering\\resizebox{\\linewidth}{!}{\\begin{tikzpicture} % a drawing\n\\node[b] (a) {$V_{os}$}; \\draw[->] (a) -- (3,0);\\end{tikzpicture}}\\caption{The way}\\end{figure}\n\\end{document}";

const give = async (files, wait = "document.getElementById('ffDlg').open") => { await call(cdp, function(list){ const dt = new DataTransfer(); list.forEach(f => { const b = atob(f[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); dt.items.add(new File([u], f[0], { type: f[2] || "" })); }); const i = document.getElementById("ffFile"); i.files = dt.files; i.dispatchEvent(new Event("change")); },
  files.map(f => [f[0], Buffer.from(f[1]).toString("base64"), f[2]])); if (wait) await waitFor(cdp, wait, "the window", 15000); await sleep(200); };
const win = () => call(cdp, function(){ const d = document.getElementById("ffDlg"), r = d.getBoundingClientRect(), v = window.visualViewport; return { open: d.open, sum: (d.querySelector(".ffsum") || {}).textContent || "", head: (d.querySelector("h3") || {}).textContent || "", rows: [...d.querySelectorAll(".ffrow b")].map(b => b.textContent), minis: d.querySelectorAll(".ffmini").length, warn: [...d.querySelectorAll(".ffwarn")].map(x => x.textContent).join(" "), fits: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, small: [...d.querySelectorAll("button")].filter(b => b.offsetHeight < 40).length }; });
const row = async re => { const ok = await call(cdp, function(s){ const b = [...document.querySelectorAll("#ffDlg .ffrow")].find(x => new RegExp(s, "i").test(x.textContent)); if (!b) return false; b.click(); return true; }, re); await sleep(1500); return ok; };
const titles = () => call(cdp, async function(nb){ return MarginCore.sortPages(await MarginCore.notesIn(nb)).map(n => n.title); }, fx.nbId);
const note = t => call(cdp, async function(nb, t){ const n = (await MarginCore.notesIn(nb)).find(n => new RegExp(t).test(n.title)); if (!n) return null; const a = (await MarginCore.assetsFor(n.id)).filter(x => x.kind === "image"); return { id: n.id, title: n.title, html: n.html, sec: n.sectionId, pics: a.map(x => ({ id: x.id, type: x.blob && x.blob.type, size: x.blob && x.blob.size, w: x.w, h: x.h })) }; }, fx.nbId, t);
const undo = async (id = "gUndo") => { await call(cdp, function(id){ const b = document.getElementById(id), o = { bubbles: true, pointerId: 7 }; b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); b.click(); }, id); await sleep(1500); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let fx;

try {
  fx = await makeFixture(cdp, { pages: 4, lines: 2 }); await openNote(cdp, fx, 1, { immerse: false }); await sleep(500);
  const was = await titles();

  T.head("a long answer of Claude as a file (.md):");
  await give([["Noise of a readout.md", MD]]); let w = await win();
  T.eq("a window says what is in it, and shows the pages small", w.open && /^\d pages \u00b7 1 picture \u00b7 1 table$/.test(w.sum) && w.minis >= 3 && w.head === "Noise of a readout", w);
  T.eq("it fits on the screen, and nothing in it is small for a finger", w.fits && !w.small, w);
  await row("Right after this page"); let now = await titles();
  const n = now.length - was.length;
  T.eq("the pages stand behind the open one, with names, and the later pages moved up", n >= 3 && now[2] === "S1P3 Noise of a readout" && now[now.length - 1] === "S1P" + (4 + n) && now.every((t, i) => t.startsWith("S1P" + (i + 1))), now);
  let a = await note("^S1P3 ");
  T.eq("the first one is open", await ev(cdp, `document.getElementById("body").textContent.includes("A current is integrated")`));
  T.eq("formulas are formulas, the drawing is a picture with its words under it", (a.html.match(/class="math/g) || []).length >= 2 && /<figure[^>]*data-cap="The loop"/.test(a.html) && a.pics.length === 1 && /svg/.test(a.pics[0].type), [a.html.slice(0, 300), a.pics]);
  T.eq("it says which file it came from", /class="fromclaude">From Noise of a readout\.md \u00b7 \d+ \w+ \d{4}</.test(a.html), a.html.slice(0, 120));
  const high = await call(cdp, function(){ const b = document.getElementById("body"), z = parseFloat(getComputedStyle(b.closest(".sheet")).zoom) || 1; return [...b.children].reduce((m, e) => Math.max(m, e.textContent.trim() || e.matches("figure") ? (e.getBoundingClientRect().bottom - b.getBoundingClientRect().top) / z : 0), 0); });
  T.eq("a page is full, not longer than a page", high > 600 && high < 1500, high);
  const all = (await call(cdp, async function(nb){ return MarginCore.sortPages(await MarginCore.notesIn(nb)).map(n => n.html); }, fx.nbId)).slice(2, 2 + n);
  T.eq("nothing is lost and nothing comes twice", ["What sets the limit", "The four sources", "The time", "An example", "What to measure", "short the input", "Thermal"].every(x => all.join("").split(x).length === 2), all.map(x => x.length));
  T.eq("no page ends with a heading", all.every(h => !/<\/h[1-3]>\s*(<p><br><\/p>)?$/.test(h)), all.map(h => h.slice(-60)));
  await undo(); T.eq("one Undo takes all of them out, and the numbers go back", same(await titles(), was), await titles());
  await undo("gRedo"); T.eq("Redo brings them back", same(await titles(), now), await titles()); await undo();

  T.head("into the section \"From Claude\":");
  await openNote(cdp, fx, 1, { immerse: false }); await give([["a.md", "# One\n\nWords.\n\n<!-- page -->\n\n# Two\n\nWords."]]); await row("From Claude");
  let secs = await call(cdp, async function(nb){ return (await MarginCore.sectionsIn(nb)).map(s => s.name); }, fx.nbId); now = await titles();
  T.eq("the section is made, the pages are numbered in it", secs.includes("From Claude") && now.includes("S2P1 One") && now.includes("S2P2 Two") && same(now.filter(t => /^S1/.test(t)), was), [secs, now]);
  await give([["b.md", "# Three\n\nWords."]]); await row("From Claude"); now = await titles(); T.eq("the next file goes behind them", now.includes("S2P3 Three"), now);
  await undo(); await undo(); secs = await call(cdp, async function(nb){ return (await MarginCore.sectionsIn(nb)).map(s => s.name); }, fx.nbId);
  T.eq("Undo takes the empty section away too", same(await titles(), was) && !secs.includes("From Claude"), [secs, await titles()]);

  T.head("on the page itself, below the handwriting:");
  await openNote(cdp, fx, 0, { immerse: false }); const before = await note("^S1P1$"), low = await call(cdp, async function(id){ const a = await MarginCore.getPageInk(id); return Math.max(...a.strokes.flatMap(s => s.pts.filter((v, i) => i % 3 === 1))); }, fx.pages[0].id);
  await give([["c.md", "**Short** answer: $x=2$.\n\n![dot](data:image/png;base64," + PNG.toString("base64") + ")"]]); await row("On this page"); await sleep(600); a = await note("^S1P1$");
  T.eq("what was there is still there, letter for letter, and the new words come behind it", a.html.startsWith(before.html.replace(/(<p><br><\/p>)+$/, "")) && /<b>Short<\/b> answer/.test(a.html) && a.pics.length === before.pics.length + 1, [before.html.slice(-80), a.html.slice(-400)]);
  const top = await call(cdp, function(){ const b = document.getElementById("body"), z = parseFloat(getComputedStyle(b.closest(".sheet")).zoom) || 1, e = [...b.children].find(x => /Short answer/.test(x.textContent)); return (e.getBoundingClientRect().top - b.getBoundingClientRect().top) / z; });
  T.eq("they stand below the lowest line of handwriting", top >= low - 2, [top, low]);
  await undo(); await sleep(400); a = await note("^S1P1$"); T.eq("Undo takes them out again", !/Short/.test(a.html), a.html.slice(-200));

  T.head("a web page (.html), as Claude makes them:");
  await openNote(cdp, fx, 1, { immerse: false }); await give([["step.html", HTML]]); await row("Right after"); a = await note("^S1P3 ");
  T.eq("its name is the page's name; words, link and table are there, the menu is not", a.title === "S1P3 Step response" && /<i>overshoots<\/i>/.test(a.html) && /href="https:\/\/example\.org\/x"/.test(a.html) && /<table class="mdt">/.test(a.html) && !/Menu/.test(a.html), a.html);
  const svg = await call(cdp, async function(id){ return (await (await MarginCore.getAsset(id)).blob.text()); }, a.pics[0].id);
  T.eq("its drawing carries its own colours now, and its words underneath", /rgb\(217, 72, 15\)/.test(svg) && !/class=|var\(/.test(svg) && /data-cap="It settles\."/.test(a.html), svg.slice(0, 500));
  T.eq("nothing in it ran", !(await ev(cdp, "window.hacked")) && !/HACKED/.test(a.html));
  await undo();

  T.head("a Word document (.docx):");
  await give([["Lab report.docx", DOCX]]); await row("Right after"); a = await note("^S1P3 "); const last = await note("^S1P4 ");
  T.eq("title, bold, a lowered letter, numbered and nested lists", a.title === "S1P3 Lab report" && /<h1>Lab report<\/h1>/.test(a.html) && /<b>parts<\/b>/.test(a.html) && /V<sub>os<\/sub>/.test(a.html) && /<h2>Method<\/h2>/.test(a.html) && /<ol><li>Short the inputs<\/li><li>Wait<\/li><\/ol><ul><li>a bullet<ul><li>under it<\/li><\/ul><\/li><\/ul>/.test(a.html), a.html);
  T.eq("Word's formula is a formula", /data-tex="\{V\}_\{os\}=\\frac\{1\}\{N\}\\sum_\{i=1\}\^\{N\} v\\sqrt\{4kTR\}"/.test(a.html), (a.html.match(/data-tex="[^"]*"/) || [])[0]);
  T.eq("table and picture", /<thead><tr><th>Part<\/th>/.test(a.html) && a.pics.length === 1 && a.pics[0].w === 10, [a.pics, a.html.slice(-300)]);
  T.eq("a page that was ended by hand ends; what was crossed out is not there", !!last && last.title === "S1P4 What next" && /60 \u00b0C/.test(last.html) && !/gone/.test(last.html), last && last.html);
  await undo();

  { const D2 = zip([["[Content_Types].xml", "<x/>"], ["word/document.xml", `<?xml version="1.0"?><w:document ${W_}><w:body>${li("First question", 0, 1)}${p(r("Some words to it."))}${li("Second question", 0, 1)}${li("Third question", 0, 1)}${li("Another list", 0, 3)}${p(r("With a note") + '<w:r><w:footnoteReference w:id="2"/></w:r>')}${p('<w:moveTo>' + r("moved here") + '</w:moveTo>')}${p('<w:r><w:pict><w:txbxContent>' + p(r("in a box")) + '</w:txbxContent></w:pict></w:r>')}</w:body></w:document>`],
    ["word/numbering.xml", `<w:numbering ${W_}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="3"><w:abstractNumId w:val="0"/></w:num></w:numbering>`]]);
    await give([["Questions.docx", D2]]); const w2 = await win(); await row("Right after"); const q = await note("^S1P3 ");
    T.eq("Word: a numbering goes on after a paragraph in between, and another list begins at 1 (11-2)", /<ol><li>First question<\/li><\/ol><p>Some words to it\.<\/p><ol start="2"><li>Second question<\/li><li>Third question<\/li><\/ol><ol><li>Another list<\/li><\/ol>/.test(q.html), q.html);
    T.eq("moved words are there; a footnote and a text box that are left out are named (11-7)", /moved here/.test(q.html) && /One footnote is left out/.test(w2.warn) && /one text box/.test(w2.warn), [w2.warn, q.html.slice(-300)]); await undo(); }
  T.head("LaTeX, a table, a drawing, a program, several files in one .zip:");
  await give([["chopping.tex", TEX]]); await row("Right after"); a = await note("^S1P3 ");
  T.eq("LaTeX: headings, formulas, lists, table", /<h1>On chopping<\/h1>/.test(a.html) && /<h2>Idea<\/h2>/.test(a.html) && /data-tex="f_\{ch\}"/.test(a.html) && /\\begin\{aligned\} ?V &amp;= A/.test(a.html) && /<ol><li>one<\/li><li>two<ul><li><b>deep<\/b><\/li><\/ul><\/li><\/ol>/.test(a.html) && /<td class="ar"><span class="math"/.test(a.html) && /5 % of it/.test(a.html) && !/\\(cite|label|hline)/.test(a.html), a.html);
  T.eq("and a drawing in TikZ, with what the head of the file says about it", a.pics.length === 1 && /<i>The way<\/i>/.test(a.html) && !/tikz|resizebox|[{}]\s*</.test(a.html.replace(/data-tex="[^"]*"/g, "")) && /fill="#[0-9a-f]{6}"[^>]*stroke/.test(await call(cdp, async function(id){ return (await (await MarginCore.getAsset(id)).blob.text()); }, a.pics[0].id)), [a.pics, a.html.slice(-700)]);
  await undo(); await give([["prog.tex", "\\documentclass{article}\n\\begin{document}\nIt prints a number. % a remark\n\\begin{lstlisting}[language=C]\nprintf(\"%d\\n\", x); % kept\nreturn 5 % 2;\n\\end{lstlisting}\nDone at 5\\,\\%.\n\\end{document}"]]); await row("Right after"); a = await note("^S1P3 ");
  T.eq("a program keeps everything behind its % signs, a remark in the text goes (11-4)", /printf\((&quot;|")%d\\n(&quot;|"), x\); % kept/.test(a.html) && /return 5 % 2;/.test(a.html) && !/a remark/.test(a.html) && /5 %\./.test(a.html), a.html);
  await undo(); await give([["drift.csv", "t,v,note\n" + Array.from({ length: 90 }, (_, i) => `${i},${(i / 7).toFixed(2)},"p ${i}, ok"`).join("\n")]]); await row("Right after"); now = await titles(); a = await note("^S1P4 ");
  T.eq("a long table goes over several pages, each with its head", now.length >= was.length + 2 && /<thead><tr><th class="ar">t<\/th>/.test(a.html) && /<td>p \d+, ok<\/td>/.test(a.html), [now, a && a.html.slice(0, 200)]);
  await undo(); await give([["loop.svg", SVG], ["blink.ino", "void setup(){ pinMode(13, OUTPUT); }"]]); w = await win(); T.eq("two files at once", w.head === "2 files" && /2 pages/.test(w.sum), w); await row("Right after"); a = await note("blink"); T.eq("a program stays a program", /<pre>void setup\(\)\{ pinMode\(13, OUTPUT\); \}<\/pre>/.test(a.html), a.html); await undo();
  await give([["all.zip", zip([["n/ch 1.md", "# Chapter one\n\n![The plot](img/plot.png)\n\nWords.\n\n```tikz\n\\draw (0,0) -- (3,1);\n```\n"], ["n/img/plot.png", PNG], ["readme.md", "# Read me first\n\nHello."], ["__MACOSX/x.md", "# no"], ["n/lost.png", PNG]])]]); w = await win(); await row("Right after"); a = await note("Chapter one"); now = await titles();
  T.eq("a .zip: every document, the pictures where they belong, the rest at the end", /Read me first/.test(now[2]) && a.pics.length === 2 && !/<pre>/.test(a.html) && /data-cap="The plot"/.test(a.html) && /Pictures/.test(now[4]) && !now.join().includes(" no"), [now, w]);
  await undo();

  T.head("what cannot be opened:");
{ const S1 = SVG.replace("Sensor", "first week"), S2 = SVG.replace("Sensor", "second week").replace("640", "320"); await give([["weeks.zip", zip([["week1/notes.md", "# Week one\n\n![a](images/a.svg)\n"], ["week1/images/a.svg", S1], ["week2/notes.md", "# Week two\n\n![a](./images/a.svg)\n"], ["week2/images/a.svg", S2]])]]); await row("Right after"); const x1 = await note("Week one"), x2 = await note("Week two"), txt = id => call(cdp, async id => await (await MarginCore.getAsset(id)).blob.text(), id);
    T.eq("two folders with a picture of the same name: each document shows its own (11-1)", x1 && x2 && x1.pics.length === 1 && x2.pics.length === 1 && /first week/.test(await txt(x1.pics[0].id)) && /second week/.test(await txt(x2.pics[0].id)) && !(await titles()).some(t => /Pictures/.test(t)), [await titles(), x1 && x1.html]); await undo(); }
  await give([["broken.docx", "not a zip at all"]], ""); await sleep(900); T.eq("a broken file: one sentence, and nothing has changed", !(await win()).open && /Could not open broken\.docx/.test(await ev(cdp, `document.body.innerText`)) && same(await titles(), was), await titles());
  await ev(cdp, `[...document.querySelectorAll("dialog[open]")].forEach(d => d.close()); 1`);

  T.head("the order of pages that have a name:");
  await call(cdp, async function(ids){ await MarginCore.saveNote(ids[1], { title: "S1P2 Loop" }); }, fx.pages.map(p => p.id));
  T.eq("S1P2 keeps its place when it gets a name", same(await titles(), ["S1P1", "S1P2 Loop", "S1P3", "S1P4"]), await titles());
  await openNote(cdp, fx, 1, { immerse: false }); await call(cdp, function(){ document.getElementById("insertPageBtn").click(); }); await sleep(1500);
  T.eq("a page put in behind it is S1P3, and the names stay on their pages", same(await titles(), ["S1P1", "S1P2 Loop", "S1P3", "S1P4", "S1P5"]), await titles());

  T.head("shared from another app (the Claude app, Files):");
  const b = await openTab({ width: W, height: H, dpr: 1 }); await b.cdp.send("Network.setBypassServiceWorker", { bypass: false }); await b.cdp.send("Network.setCacheDisabled", { cacheDisabled: false });
  await b.cdp.send("Page.navigate", { url: APP }); await waitFor(b.cdp, `document.readyState === "complete" && typeof MarginCore === "object"`, "boot"); await waitFor(b.cdp, `navigator.serviceWorker.ready.then(r => !!r.active)`, "the worker"); await b.cdp.send("Page.navigate", { url: APP + "?again" }); await waitFor(b.cdp, `document.readyState === "complete" && !!navigator.serviceWorker.controller`, "the worker in charge");
  const got = await call(b.cdp, async function(md){ const f = new FormData(); f.append("title", "x"); f.append("files", new File([md], "Shared answer.md", { type: "text/markdown" })); const r = await fetch("./share", { method: "POST", body: f }); const c = await caches.open("margin-shared"), k = await c.keys(); return { url: r.url, keys: k.length, name: decodeURIComponent((await c.match(k[0])).headers.get("x-name")) }; }, "# Shared answer\n\nIt came from $x$.");
  T.eq("the file waits in a box of its own, and the app is what opens", /index\.html\?shared=1$/.test(got.url) && got.keys === 1 && got.name === "Shared answer.md", got);
  await b.cdp.send("Page.navigate", { url: APP + "?shared=1" }); await waitFor(b.cdp, `document.getElementById("ffDlg") && document.getElementById("ffDlg").open`, "the window after sharing", 20000);
  const sh = await call(b.cdp, async function(){ return { head: document.querySelector("#ffDlg h3").textContent, left: (await (await caches.open("margin-shared")).keys()).length, url: location.search }; });
  T.eq("the window is there, the box is empty, the address is clean again", sh.head === "Shared answer" && sh.left === 0 && sh.url === "", sh);
  await call(b.cdp, async function(){ for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); });
  if (b.close) await b.close();

  const errs = await ev(cdp, `(window.__errs || []).filter(e => !/favicon|manifest|ERR_|not a \\.zip|cut off/.test(e))`); T.eq("no error on the way", errs.length === 0, errs.slice(0, 3));
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 700)); }
await tab.close(); T.done();
