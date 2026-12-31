/* What comes from Claude keeps its shape on the page (MG-07), in a real browser.
   The fault this was written against (b214): the cells of a pasted table ran together,
   a formula came out twice as loose letters, a web link lost its address, and the text
   behind a Copy button (Markdown) stayed full of ## and **.
   Run: node tests/browser-run.mjs fromclaude */
import { openTab, makeFixture, openNote, ev, call, waitFor, sleep, kit } from "./_browser.mjs";
const K = kit(), { cdp, close } = await openTab();
const fx = await makeFixture(cdp, { pages: 4, lines: 6 });
/* a paste as the browser delivers it: an event that carries both forms */
const paste = async (sel, html, text, settle = 350) => { await call(cdp, function(sel, html, text){
    const el = document.querySelector(sel), dt = new DataTransfer(); if (html) dt.setData("text/html", html); dt.setData("text/plain", text);
    const e = new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }); el.dispatchEvent(e); if (!e.defaultPrevented && html) el.focus(), document.execCommand("insertHTML", false, html);
  }, sel, html, text); await sleep(settle); };
const caret = (sel, at) => call(cdp, function(sel, at){ const el = document.querySelector(sel), host = el.closest("#body,#pracText") || el; host.setAttribute("contenteditable", "true"); host.focus();
    const r = document.createRange(), t = el.firstChild; if (at == null || !t || t.nodeType !== 3){ r.selectNodeContents(el); r.collapse(at === 0 ? true : false); } else { r.setStart(t, at); r.collapse(true); } const s = getSelection(); s.removeAllRanges(); s.addRange(r); return true; }, sel, at);
const blank = async (html = "<p><br></p>") => { await ev(cdp, `(document.getElementById("body").innerHTML = ${JSON.stringify(html)}, true)`); await caret("#body > :last-child", 0); };
const page = () => ev(cdp, `document.getElementById("body").innerHTML`);
const look = q => call(cdp, function(q){ const b = document.getElementById("body"); return Array.from(b.querySelectorAll(q)).map(e => ({ t: e.textContent, h: Math.round(e.getBoundingClientRect().height * 10) / 10, a: e.getAttribute("href") || e.getAttribute("data-tex") || "" })); }, q);
await openNote(cdp, fx, 1);
await ev(cdp, `(window.__ran = 0, window.__opened = [], window.open = u => { window.__opened.push(u); return null; }, true)`);

K.head("an answer copied with its formatting:");
{
  const web = await ev(cdp, `(function(){ const k = (t, d) => katex.renderToString(t, { throwOnError: false, displayMode: !!d });
    return '<meta charset="utf-8"><!--StartFragment--><h2 class="x">Noise budget</h2><p style="margin:0">The current is ' + k("i_n = \\\\sqrt{2qI}") + ' and <strong>white</strong>, see <a href="https://example.com/a?b=1&amp;c=2">the sheet</a>.</p>' + k("V_o = -I R_f", true) +
      '<table><thead><tr><th>Stage</th><th style="text-align:right">Gain</th></tr></thead><tbody><tr><td>TIA</td><td style="text-align:right">10</td></tr><tr><td>PGA</td><td style="text-align:right">4</td></tr></tbody></table>' +
      '<h4>Small head</h4><ul><li><p>one</p><ul><li>inner</li></ul></li><li>two</li></ul><ol start="3"><li>three</li></ol><pre><code class="python">for i in x:\\n    go(i)</code></pre><blockquote><p>said</p></blockquote><img src="x" onerror="window.__ran = 1"><script>window.__ran = 2</script><!--EndFragment-->'; })()`);
  await blank(); await paste("#body", web, "ignored"); const h = await page(), cells = await look("table td, table th"), math = await look("span.math");
  K.eq("the table is a table: six cells, its own numbers in them", cells.map(c => c.t).join("|") === "Stage|Gain|TIA|10|PGA|4", cells.map(c => c.t).join("|") || h.slice(0, 200));
  K.eq("each formula is there once, as a formula", math.length === 2 && math[0].a === "i_n = \\sqrt{2qI}" && math[1].a === "V_o = -I R_f", math.map(m => m.a));
  K.eq("... and drawn", await ev(cdp, `document.querySelectorAll("#body span.math .katex-html").length === 2 && document.querySelectorAll("#body span.math.block").length === 1`));
  K.eq("the link kept its address", (await look("a")).some(a => a.a === "https://example.com/a?b=1&c=2"));
  K.eq("headings, lists inside lists, numbers that begin at 3, code with its indent", /<h2>Noise budget<\/h2>/.test(h) && /<h3>Small head<\/h3>/.test(h) && /<li>one<ul><li>inner<\/li><\/ul><\/li>/.test(h) && /<ol start="3">/.test(h) && /<pre>for i in x:\n {4}go\(i\)<\/pre>/.test(h), h.slice(0, 900));
  K.eq("nothing in a copied page can run", (await ev(cdp, "window.__ran")) === 0);
  const rows = await look("table tr"), lead = await ev(cdp, `parseFloat(getComputedStyle(document.getElementById("body")).lineHeight) * (parseFloat(document.getElementById("paper").style.getPropertyValue("--z")) || 1)`);
  K.eq("a row of the table is as high as a line of the page", rows.length === 3 && rows.every(r => Math.abs(r.h - lead) < .6), { rows: rows.map(r => r.h), lead });
  await ev(cdp, `document.querySelector("#body a").click()`); const op = await ev(cdp, "window.__opened"); K.eq("a tap on a web link opens it", op.length === 1 && op[0] === "https://example.com/a?b=1&c=2", op);
}

K.head("the text behind a Copy button:");
{
  const md = "## Result\n\nThe **gain** is $A_v = 40$ and costs $5 or $6.\n\n| Part | Value |\n|---|---:|\n| R1 | 4.7k |\n| C1 | 10n |\n\n1. solder\n2. measure\n   - twice\n\n- [ ] tidy up\n- [x] done\n\n```\nx = 1\n```\n\n\\[ P = VI \\]";
  await blank(); await paste("#body", "", md); const h = await page(), m = await look("span.math");
  K.eq("no ## and no ** are left", !/##|\*\*/.test(h) && /<h2>Result<\/h2>/.test(h) && /<b>gain<\/b>/.test(h), h.slice(0, 300));
  K.eq("its table, its formulas, its lists and ticks", (await look("table td")).map(c => c.t).join("|") === "R1|4.7k|C1|10n" && m.map(x => x.a).join("|") === "A_v = 40|P = VI" && (await look("li.todo.done")).length === 1 && /measure<ul><li>twice/.test(h), h.slice(0, 900));
  K.eq("$5 and $6 are prices", /costs \$5 or \$6\./.test(h));
  await sleep(900); const id = fx.pages[1].id, st = await call(cdp, async id => (await MarginCore.getNote(id)).html, id);
  K.eq("stored: the table, and of a formula only its source", /<table class="mdt">/.test(st) && /data-tex="A_v = 40" contenteditable="false"><\/span>/.test(st) && !/katex/.test(st), st.slice(0, 300));
  const out = await call(cdp, async id => MarginCore.noteToMarkdown(await MarginCore.getNote(id)), id); K.eq("\"Save as text\" gives the table back", /\| R1 \| 4\.7k \|/.test(out) && /\$A_v = 40\$/.test(out) && /2\. measure/.test(out), out);
  K.eq("search and the page list see words, not run-together cells", / R1 4\.7k C1 10n /.test(await call(cdp, async id => " " + MarginCore.plainText((await MarginCore.getNote(id)).html) + " ", id)));
  for (const type of ["rawKeyDown", "keyUp"]) await cdp.send("Input.dispatchKeyEvent", { type, key: "z", code: "KeyZ", windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(500); K.eq("one Undo takes the whole paste back", !/Result/.test(await page()), (await page()).slice(0, 200));
  for (const type of ["rawKeyDown", "keyUp"]) await cdp.send("Input.dispatchKeyEvent", { type, key: "y", code: "KeyY", windowsVirtualKeyCode: 89, modifiers: 2 }); await sleep(600);
  K.eq("Redo brings it again, the formulas drawn", (await look("table td")).length === 4 && await ev(cdp, `document.querySelectorAll("#body span.math .katex-html").length === 2`), (await page()).slice(0, 300));
}

K.head("ordinary words stay ordinary:");
{
  await blank("<p>alpha omega</p>"); await caret("#body > p", 6); await paste("#body", "", "beta "); K.eq("a word goes into the sentence", (await ev(cdp, `document.getElementById("body").innerText.trim()`)) === "alpha beta omega", await page());
  await blank("<p>alpha omega</p>"); await caret("#body > p", 6); await paste("#body", "<span>beta </span>", "beta "); K.eq("... also when it was copied from a web page", (await ev(cdp, `document.getElementById("body").innerText.replace(/\\s+/g, " ").trim()`)) === "alpha beta omega", await page());
  await blank(); await paste("#body", "", "# read the file\nimport os\nx = os.listdir()\nprint(x)"); K.eq("a program with a # in it is not a heading", !/<h1/.test(await page()) && /# read the file/.test(await page()), await page());
  await blank("<p>alpha omega</p>"); await caret("#body > p", 6); await paste("#body", "", "| a | b |\n|---|---|\n| 1 | 2 |"); const h = await page(); K.eq("a table pasted into a sentence stands between its two halves", /^<p>alpha ?(&nbsp;)?<\/p><table[\s\S]*<\/table><p>omega<\/p>$/.test(h), h);
  await blank(); await paste("#body", '<b style="font-weight:normal;" id="docs-internal-guid-1"><p dir="ltr"><span style="font-weight:400">plain and </span><span style="font-weight:700">bold</span></p><p dir="ltr"><span style="font-style:italic">slanted</span></p></b>', "x"); const g = await page(); K.eq("a Google Doc: only what is bold there is bold here", /plain and <b>bold<\/b>/.test(g) && /<i>slanted<\/i>/.test(g) && !/<b><p|<b>plain/.test(g), g);
}

K.head("a drawing of Claude is a picture:");
{
  const svg = '<svg viewBox="0 0 300 120"><title>Loop &mdash; gain</title><rect x="10" y="10" width="80" height="40" fill="none" stroke="black"/><text x="20" y="35">TIA &amp; R&nbsp;f</text><script>top.__ran = 3</script></svg>';
  await blank(); await paste("#body", "", "Here it is:\n\n```svg The loop\n" + svg + "\n```\n\nand more **words**", 900);
  const f = await call(cdp, function(){ const g = document.querySelector("#body figure.imgblock"), i = g && g.querySelector("img"); return g ? { id: g.getAttribute("data-img"), w: i && i.naturalWidth, cap: g.getAttribute("data-cap"), miss: g.classList.contains("missing"), shown: Math.round(i.getBoundingClientRect().width) } : null; });
  K.eq("it is shown, with its caption", f && f.w >= 300 && !f.miss && f.shown > 100 && f.cap === "The loop", f || (await page()).slice(0, 300));
  const a = f && await call(cdp, async id => { const a = await MarginCore.getAsset(id); return { k: a.kind, t: a.blob && a.blob.type, n: a.noteId, s: await a.blob.text() }; }, f.id); K.eq("kept as a record of its own, on this page, and nothing in it can run", !!a && a.k === "image" && /svg/.test(a.t) && a.n === fx.pages[1].id && !/script/.test(a.s), a);
  /* copied with the button on a block of code: the bare drawing, no fence around it */
  await blank(); await paste("#body", "", "\\begin{circuitikz}\n\\draw (0,0) to[R=$R_1$] (3,0) to[C=$C_1$] (3,-2) node[ground]{};\n\\end{circuitikz}", 900);
  const g = await call(cdp, async function(){ const g = document.querySelector("#body figure.imgblock"), i = g && g.querySelector("img"); return g ? { w: i.naturalWidth, h: i.naturalHeight, miss: g.classList.contains("missing"), src: (await (await MarginCore.getAsset(g.getAttribute("data-img"))).blob.text()).includes("<desc>tikz") } : document.getElementById("body").innerHTML.slice(0, 300); });
  K.eq("a circuit in TikZ, pasted as bare code, is a drawing and remembers what it was made from", !!g && g.w > 200 && g.h > 100 && !g.miss && g.src, g);
}

K.head("the table looks the same wherever the page is shown:");
{
  await blank("<p>before</p><p><br></p>"); await paste("#body", "", "| Part | Value |\n|---|---:|\n| R1 | 4.7k |\n| a long cell that needs more than one line because there are many words in it, really many, and still more of them than fit | 1 |"); await sleep(1000);
  const size = q => call(cdp, function(q){ const t = document.querySelector(q); if (!t) return null; const z = parseFloat(document.getElementById("paper").style.getPropertyValue("--z")) || 1, r = t.getBoundingClientRect(); return [Math.round(r.width / z), Math.round(r.height / z)]; }, q);
  const live = await size("#body table.mdt"); await openNote(cdp, fx, 2, { immerse: false }); const above = await size("#prevPeekBody table.mdt"); await openNote(cdp, fx, 0, { immerse: false }); const below = await size("#nextPeekBody table.mdt");
  K.eq("in hand, above and below: one size", !!live && JSON.stringify(live) === JSON.stringify(above) && JSON.stringify(live) === JSON.stringify(below) && live[1] % 28 === 0, { live, above, below });
}

K.head("writing in a table:");
{
  await openNote(cdp, fx, 3, { immerse: false }); await blank(); await paste("#body", "", "| a | b |\n|---|---|\n| 1 | 2 |"); await caret("#body td", null);
  const tab = async () => { await cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 }); await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 }); };
  await tab(); await cdp.send("Input.insertText", { text: "X" }); await tab(); await cdp.send("Input.insertText", { text: "Y" }); const c = (await look("table td")).map(x => x.t).join("|"); K.eq("Tab goes to the next cell, and at the end makes a row", c === "1|2X|Y|", c); await sleep(1500);      /* until it is saved: the app asks before it is left unsaved */
}

K.head("the menu of the held finger, \"Paste from the keyboard\":");
{
  const { origin } = new URL(await ev(cdp, "location.href")); await cdp.send("Browser.grantPermissions", { origin, permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] }).catch(() => null);
  await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await openNote(cdp, fx, 3, { immerse: false }); await blank("<p>before</p>");
  const web = await ev(cdp, `(async () => { const h = '<h2>Budget</h2><p>It is ' + katex.renderToString("i_n = \\\\sqrt{2qI}", { throwOnError: false }) + ', see <a href="https://example.com/x">here</a>.</p><table><tr><th>a</th><th>b</th></tr><tr><td>1</td><td>2</td></tr></table>';
    try { await Promise.race([new Promise((_, no) => setTimeout(() => no("the clipboard does not answer"), 4000)), navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([h], { type: "text/html" }), "text/plain": new Blob(["Budget"], { type: "text/plain" }) })])]); return "ok"; } catch (e) { return String(e); } })()`);
  const at = await call(cdp, function(){ const p = document.getElementById("paper").getBoundingClientRect(), b = document.getElementById("body").getBoundingClientRect(); return { x: b.left + b.width * .4, y: Math.max(p.top, b.top) + 160 }; });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: at.x, y: at.y }] }); await sleep(1100);
  /* a real long press gives no tap when the finger lifts; here it would press the menu that has just come up under it */
  for (let i = 1; i <= 6; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: at.x - i * 9, y: at.y }] }); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(200);
  const hit = await call(cdp, function(){ const b = Array.from(document.querySelectorAll("#holdMenu .holditem")).find(x => x.textContent.trim() === "Paste" && !x.disabled); if (b) b.click(); return !!b; }); await sleep(900);
  const h = await page(), note = await ev(cdp, `document.getElementById("notice").hidden ? "" : document.getElementById("noticeText").textContent`);
  K.eq("the menu is there", web === "ok" && hit, { web, hit }); K.eq("table, link and formula come in the same way", /<table class="mdt">/.test(h) && /href="https:\/\/example\.com\/x"/.test(h) && /data-tex="i_n = \\sqrt\{2qI\}"/.test(h) && (h.match(/class="math/g) || []).length === 1, note || h.replace(/<span class="katex-html[\s\S]*?<\/span><\/span>/g, "").slice(0, 700));
}

K.head("on a working sheet:");
{
  await ev(cdp, `(window.__ran = 0, document.getElementById("pracBtn").click(), true)`); await waitFor(cdp, `!document.getElementById("pracSheet").hidden && !!document.getElementById("pracText")`, "sheet"); await sleep(900);
  await caret("#pracText", null); await paste("#pracText", '<h2>Rough</h2><table><tr><td>1</td><td>2</td></tr><tr><td>3</td><td>4</td></tr></table><img src="x" onerror="window.__ran = 5">', "x", 700);
  const h = await ev(cdp, `document.getElementById("pracText").innerHTML`); K.eq("the same there, and nothing runs", /<table class="mdt">/.test(h) && /<h2>Rough<\/h2>/.test(h) && !/<img src="x"/.test(h) && (await ev(cdp, "window.__ran")) === 0, h.slice(0, 300));
}
await close(); K.done();
