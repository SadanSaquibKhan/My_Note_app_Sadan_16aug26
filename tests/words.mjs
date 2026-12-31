/* Markdown in and out (MG-07): the block "MG-07 words", which stands twice, letter for
   letter the same: in index.html (what is pasted, "Save as text") and in
   claude-link/worker.js (what Claude reads and adds). If one is changed, change the
   other: parallel/MG-07/build.mjs puts the master, src/words.js, into both.
   Run: node tests/words.mjs index.html */
import { readFileSync } from "node:fs";
const at = p => new URL("../" + p, import.meta.url), file = process.argv[2] && /\.html$/.test(process.argv[2]) ? process.argv[2] : at("index.html");
const cut = t => { const a = t.indexOf("/* MG-07 words: begin */"), b = t.indexOf("/* MG-07 words: end */"); return a < 0 || b < 0 ? "" : t.slice(a, b); };
const block = cut(readFileSync(file, "utf8")); let pass = 0, fail = 0;
const ok = (name, yes, got) => { yes ? pass++ : fail++; console.log((yes ? "ok  " : "FAIL ") + name + (yes || got === undefined ? "" : "   <- " + (typeof got === "string" ? got : JSON.stringify(got)).slice(0, 500))); };
ok("the block is there", block.length > 5000);
ok("the app and the link have the same one", block === cut(readFileSync(at("claude-link/worker.js"), "utf8")));
const Md = new Function(block + "\nreturn Md;")(), H = (t, o) => Md.toHtml(t, o), is = (name, md, want, o) => { const g = H(md, o); ok(name, want instanceof RegExp ? want.test(g) : g === want, g); };

/* in */
is("a plain line is a paragraph", "one\ntwo", /^<p>one(<br>| |\n)two<\/p>$/);
is("prices are not formulas", "It costs $5 or $6, US$7, $1,000 to $2,000.", "<p>It costs $5 or $6, US$7, $1,000 to $2,000.</p>");
is("formulas, in both ways of writing them", "$E=mc^2$ and \\(a<b\\)", /^<p><span class="math" data-tex="E=mc\^2" contenteditable="false"><\/span> and <span class="math" data-tex="a&lt;b" contenteditable="false"><\/span><\/p>$/);
is("a formula on lines of its own", "$$\nx^2\n$$\n\n\\[ y \\]", /^<p><span class="math block" data-tex="x\^2"[^>]*><\/span><\/p><p><span class="math block" data-tex="y"[^>]*><\/span><\/p>$/);
is("a table, its sides, and a | inside a cell", "| a | b |\n|:--|--:|\n| x \\| y | `c|d` |", /^<table class="mdt"><thead><tr><th>a<\/th><th class="ar">b<\/th><\/tr><\/thead><tbody><tr><td>x \| y<\/td><td class="ar"><code>c\|d<\/code><\/td><\/tr><\/tbody><\/table><p><br><\/p>$/);
is("lists in lists", "1. a\n   - b\n   - c\n2. d", /<ol><li>a<ul><li>b<\/li><li>c<\/li><\/ul><\/li><li>d<\/li><\/ol>/);
is("ticks", "- [ ] a\n- [x] b", '<ul class="todolist"><li class="todo">a</li><li class="todo done">b</li></ul>');
is("in code nothing is Markdown, and nothing is markup", "```c\n# <b> **x** $a$\n```", "<pre># &lt;b&gt; **x** $a$</pre><p><br></p>");
is("html is only words", "<img src=x onerror=alert(1)> <script>x</script>", /^<p>&lt;img src=x onerror=alert\(1\)&gt; &lt;script&gt;x&lt;\/script&gt;<\/p>$/);
{ const g = H("[a](https://x.y/z_(1)) [b](javascript:alert(1)) [c](data:text/html,x) [d](mailto:a@b.c)"); ok("only web and mail addresses become links", (g.match(/href="[^"]*"/g) || []).join() === 'href="https://x.y/z_(1)",href="mailto:a@b.c"', g); }
is("a quotation mark in an address cannot leave it", '[a](https://x.y/"onmouseover="alert(1))', /^(?!.*<a[^>]*\sonmouseover)/);
is("a formula's text cannot leave its place", '$"><img src=x>$', /^(?!.*<img)/);
is("a drawing and its caption go to whoever keeps pictures", "```svg The loop\n<svg viewBox=\"0 0 1 1\"></svg>\n```", /^\[<svg viewBox="0 0 1 1"><\/svg>\|The loop\]/, { figure: (s, c) => `[${s}|${c}]` });
is("smart signs of a remark", "> [!WARNING]\n> hot", /<div class="callout" data-kind="Mistake"><b class="cotitle">Warning<\/b>/);
is("a file of LaTeX with a drawing in it is a drawing, whatever remarks stand in its head", "```latex\n% mine\n\\documentclass{article} % small\n\n  \\usepackage{tikz}  % to draw\n\\usetikzlibrary{arrows} \\begin{document}\n\\begin{tikzpicture}\n\\end{tikzpicture}\n\\end{document}\n```", /^\[%tikz\n% mine/, { figure: s => `[${s}]` });
is("a # at the end of a heading is a letter; closing signs have a blank before them", "## Learning C#\n\n## Closed ##\n\n### F# and C# ###", "<h2>Learning C#</h2><h2>Closed</h2><h3>F# and C#</h3>");
is("a row longer than its head: the table gets as wide as the row, nothing is left out", "| a | b |\n|---|--:|\n| 1 | 2 | three | 4 |\n| 5 |\n| 6 | 7 | |", '<table class="mdt"><thead><tr><th>a</th><th class="ar">b</th><th><br></th><th><br></th></tr></thead><tbody><tr><td>1</td><td class="ar">2</td><td>three</td><td>4</td></tr><tr><td>5</td><td class="ar"><br></td><td><br></td><td><br></td></tr><tr><td>6</td><td class="ar">7</td><td><br></td><td><br></td></tr></tbody></table><p><br></p>');
is("an empty cell too many does not make a table wider", "| a | b |\n|---|---|\n| 1 | 2 | |", /^(?!.*<br><\/t[dh]>)/);
is("a link to a file beside the text keeps its address, as words", "[notes](./a_b_c.pdf), [./d.pdf](./d.pdf), [part](#part)", "<p>notes (./a_b_c.pdf), ./d.pdf, part</p>");

/* is it Markdown? */
for (const [t, w] of [["just words", 0], ["a - b * c", 0], ["Cost: $5 and $6", 0], ["# read the file\nimport os\nx = 1\nprint(x)", 0], ["#define A 1\nint main(){\n  return 0;\n}", 0], ["# Title\n\nwords", 1], ["- a\n- b", 1], ["| a | b |\n|---|---|\n| 1 | 2 |", 1], ["**bold** here", 1], ["\\(x^2\\)", 1], ["see [x](https://a.b)", 1]]) ok((w ? "Markdown: " : "not Markdown: ") + JSON.stringify(t.slice(0, 34)), !!Md.looks(t) === !!w);

/* there and back */
const whole = "# Title\n\nWords with **bold**, *slanted*, `code`, $x_1$ and [a link](https://x.y).\n\n## Part\n\n| a | b |\n|---|---:|\n| 1 | 2 |\n\n1. one\n2. two\n   - in\n\n- [ ] open\n- [x] done\n\n> said\n\n```\nfor i:\n    go\n```\n\n$$\nx^2\n$$";
const h1 = H(whole), m1 = Md.fromHtml(h1); ok("written out and read in again: the same page", H(m1) === h1, m1); ok("... and nothing is lost on the way", ["# Title", "**bold**", "$x_1$", "](https://x.y)", "| 1 | 2 |", "2. two", "- [x] done", "    go"].every(x => m1.includes(x)), m1);
ok("the app's own page comes out as words", /\[picture: Cap\]|Cap/.test(Md.fromHtml('<p>a</p><figure class="imgblock" data-img="img_1" data-cap="Cap"></figure>')) && /a\s+b/.test(Md.fromHtml("<div>a</div><div>b</div>")));

/* drawings */
const D = s => Md.svg(s);
ok("a drawing gets its size, its ground and its name of the language", /^<svg[^>]* xmlns="http:\/\/www\.w3\.org\/2000\/svg"[^>]* width="600" height="300" viewBox="0 0 600 300"><rect[^>]*fill="#fff"\/>/.test(D('<svg viewBox="0 0 600 300"><g/></svg>').s || ""), D('<svg viewBox="0 0 600 300"><g/></svg>'));
ok("signs by name become signs", /&#8594;/.test(D('<svg viewBox="0 0 9 9"><text>a &rarr; b</text></svg>').s) && /a &amp; b/.test(D('<svg viewBox="0 0 9 9"><text>a & b</text></svg>').s));
for (const [n, s] of [["a script", '<svg viewBox="0 0 9 9"><script>x()</script><g/></svg>'], ["a handler", '<svg viewBox="0 0 9 9" onload="x()"><g onclick=\'x()\'/></svg>'], ["a foreign page", '<svg viewBox="0 0 9 9"><foreignObject><body>x()</body></foreignObject></svg>'], ["an address", '<svg viewBox="0 0 9 9"><image href="https://x()"/><a xlink:href="javascript:x()"><g/></a></svg>']]) ok(n + " is left out", D(s).s && !/x\(\)/.test(D(s).s), D(s));
ok("... not even one that is hidden in another", !/<script/i.test(D('<svg viewBox="0 0 9 9"><scr<script></script>ipt>x()</script><g/></svg>').s || ""));
for (const [n, s, re] of [["never closed", '<svg viewBox="0 0 9 9"><g></svg>', /not open|never closed/], ["no drawing", "words", /no <svg>/], ["cut off", '<svg viewBox="0 0 9 9"><g/>', /cut off/], ["a bare <", '<svg viewBox="0 0 9 9"><text>a < b</text></svg>', /start of a tag/]]) ok("a fault is named: " + n, re.test(D(s).error || ""), D(s));
for (const [n, s, re] of [["quotes that are missing", '<svg viewBox="0 0 9 9"><rect x=1 y=2 width=3 height=4 /></svg>', /<rect x="1" y="2" width="3" height="4"\/>/], ["shapes left open", '<svg viewBox="0 0 9 9"><g><rect x="1"><circle r="2"></g></svg>', /<rect x="1"><\/rect><circle r="2"><\/circle><\/g>/], ["the same thing said twice", '<svg viewBox="0 0 9 9"><rect x="1" x="2"/></svg>', /<rect x="1"\/>/], ["words in a CDATA box", '<svg viewBox="0 0 9 9"><style><![CDATA[g>a{fill:red}]]></style></svg>', /<style>g&gt;a\{fill:red\}<\/style>/], ["a spare colour", '<svg viewBox="0 0 9 9"><rect fill="var(--a, #abc)"/></svg>', /fill="#abc"/], ["no spare colour: a line is dark", '<svg viewBox="0 0 9 9"><path stroke="var(--x)" style="stroke:var(--y);fill:none"/></svg>', /stroke="#1a1d1b" style="stroke:#1a1d1b;fill:none"/], ["what only an editor needs", '<svg xmlns:inkscape="x" viewBox="0 0 9 9"><metadata><a:b/></metadata><sodipodi:n c="1"/><g inkscape:label="q"/></svg>', /fill="#fff"\/><g\/><\/svg>$/]]) ok("put right: " + n, re.test(D(s).s || ""), D(s));
{ const one = '<svg viewBox="0 0 9 9"><text>\u03bc \u2192</text><script>x()</script></svg>', same = D(one).s; ok("a drawing packed as data is the same drawing", D("data:image/svg+xml;base64," + Buffer.from(one).toString("base64")).s === same && D("data:image/svg+xml;utf8," + encodeURIComponent(one)).s === same && /\u03bc/.test(same) && !!D("data:image/svg+xml;base64,%%%").error, same); }
ok("a dark drawing keeps its dark ground", /<rect[^>]*fill="#111"\/>/.test(D('<svg viewBox="0 0 9 9" style="background:#111;max-width:100%"><g/></svg>').s), D('<svg viewBox="0 0 9 9" style="background:#111;max-width:100%"><g/></svg>').s);
ok("a drawing that leans on another page is known as one", !!D('<svg viewBox="0 0 9 9"><rect class="box"/></svg>').note && !D('<svg viewBox="0 0 9 9"><style>.box{fill:none}</style><rect class="box"/></svg>').note);

/* odd and huge input must not hang the app or cost the link its ten milliseconds */
for (const [n, t] of [["stars", "*".repeat(40000)], ["brackets", "[".repeat(40000)], ["dollars", "$a ".repeat(15000)], ["pipes", "|".repeat(40000)], ["one mad row", "| a | b |\n|---|---|\n" + "| 1 | 2 |\n".repeat(3000) + "|x".repeat(3000)], ["a heading of blanks", "# a" + " ".repeat(40000) + "b"], ["ticks", "`a".repeat(20000)], ["quotes", "> ".repeat(8000) + "x"], ["stairs", Array.from({ length: 300 }, (_, i) => " ".repeat(i * 2) + "- x").join("\n")], ["one long line", "word ".repeat(40000)], ["pictures", "![".repeat(20000)], ["bold that never ends", "**a ".repeat(10000)], ["links that never end", "[a](".repeat(10000)], ["underlines", "__a ".repeat(10000)], ["formulas that never end", "\\\\(a ".repeat(10000)], ["tables", "|a|b|\n|-|-|\n".repeat(4000)]]){ const t0 = performance.now(); let e = ""; try { Md.toHtml(t); Md.looks(t); } catch (x) { e = String(x); } const ms = performance.now() - t0; ok(n + " in good time", !e && ms < 400, e || Math.round(ms) + " ms"); }
{ const t = "<svg viewBox=\"0 0 9 9\">" + "<g a=\"1\">".repeat(5000) + "</g>".repeat(5000) + "</svg>", t0 = performance.now(); Md.svg(t); Md.svg("<svg " + "a ".repeat(30000) + "></svg>"); Md.fromHtml("<b>".repeat(5000) + "x"); ok("a huge drawing, a broken one, a page full of open tags too", performance.now() - t0 < 800, Math.round(performance.now() - t0) + " ms"); }
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
