/* Drawings in TikZ (b223): the block "MG-01 drawings" in index.html and in claude-link/worker.js.
   Guards: the two copies are the same; what a student and Claude write is drawn; things stand where they
   should; what is not known is said by name, never drawn as something else; nothing in it can run.
   Run: node tests/tikz.mjs index.html */
import { readFileSync } from "node:fs";
const at = p => new URL("../" + p, import.meta.url), app = readFileSync(at("index.html"), "utf8"), link = readFileSync(at("claude-link/worker.js"), "utf8");
let pass = 0, fail = 0; const eq = (name, ok, got) => { if (ok) pass++; else fail++; console.log((ok ? "  ok   " : "  FAIL ") + name + (ok || got === undefined ? "" : "   <- " + (typeof got === "string" ? got : JSON.stringify(got)).slice(0, 500))); };
const block = (t, n) => { const a = t.indexOf("/* " + n + ": begin */"), b = t.indexOf("/* " + n + ": end */"); return a < 0 || b < 0 ? "" : t.slice(a, b); };
eq("the block stands in the app and in the link, letter for letter the same", block(app, "MG-01 drawings").length > 1000 && block(app, "MG-01 drawings") === block(link, "MG-01 drawings"));
const { Tikz, Md } = new Function(block(app, "MG-07 words") + "\n" + block(app, "MG-01 drawings") + "\nreturn { Tikz: Tikz, Md: Md };")(), draw = t => Tikz.svg("%tikz\n" + t), ok = t => { const r = draw(t); return !r.error && r.w > 10 && r.h > 10 && !/NaN|undefined|Infinity/.test(r.s) && !r.left.length; }, why = t => draw(t).error || draw(t).left;
const R = String.raw;
/* whether it is flawless XML: every tag closes */
const xml = s => { const up = []; for (const m of s.matchAll(/<(\/?)([a-zA-Z]+)((?:"[^"]*"|[^"<>])*?)(\/?)>/g)){ if (m[1]){ if (up.pop() !== m[2]) return false; } else if (!m[4]) up.push(m[2]); } return !up.length && !/<[^a-zA-Z\/]|&(?!amp;|lt;|gt;|quot;)/.test(s); };

console.log("what notes are full of:");
const GOOD = {
  "lines, arrows, words on them": R`\draw[->] (0,0) -- (10,0) node[right]{time}; \draw[blue,thick] (0,0) -- (4,2.8) -- (9,0) node[midway,above right]{large}; \draw[<->,dashed] (0,-.4) -- node[below]{$T_1$} (4,-.4);`,
  "a block diagram with styles and places": R`\begin{tikzpicture}[node distance=1.4cm, b/.style={draw, rounded corners, minimum height=9mm, fill=blue!8}, >=stealth] \node[b] (s) {Sensor}; \node[b, right=of s] (i) {Integrator $\frac{1}{sRC}$}; \draw[->] (s) -- node[above]{$v_s$} (i); \draw[->] (i.south) -- ++(0,-1) -| node[near start, below]{feedback} (s.south); \end{tikzpicture}`,
  "a flow chart": R`\tikzset{box/.style={draw, text width=3.2cm, align=center}, ask/.style={draw, diamond, aspect=2}} \node[box] (b) {Read the value of the sensor}; \node[ask, below=0.8cm of b] (c) {$x > x_0$?}; \draw[->] (b) -- (c) node[midway,right]{yes};`,
  "states with bent edges and a loop": R`\begin{tikzpicture}[->, node distance=3cm, every node/.style={circle, draw}] \node (A) {idle}; \node (B) [right of=A] {run}; \path (A) edge[bend left] node[draw=none, above]{go} (B) (B) edge[bend left] (A) (A) edge[loop left] node[draw=none,left]{wait} (A); \end{tikzpicture}`,
  "geometry: marks, middle, foot of a height, angle": R`\coordinate (A) at (0,0); \coordinate (B) at (5,0); \coordinate (C) at (3,3); \draw[fill=teal!10] (A) -- (B) -- (C) -- cycle; \draw[dashed] (C) -- ($(A)!(C)!(B)$); \node at ($(A)!0.5!(B)$) [below] {$c$}; \pic["$\alpha$", draw, angle radius=8mm] {angle=B--A--C}; \foreach \p/\w in {A/left, B/right, C/above} \fill (\p) circle (2pt) node[\w] {$\p$};`,
  "a circuit": R`\begin{circuitikz} \draw (0,0) to[V, l=$V_{in}$] (0,3) to[R, l=$R_1$, i=$i$] (3,3) to[C, l=$C$, *-*] (3,0) -- (0,0); \draw (3,3) to[short,-o] (4,3) node[right]{$V_{out}$}; \draw (3,0) node[ground]{}; \end{circuitikz}`,
  "an amplifier with its feedback": R`\begin{circuitikz} \node[op amp] (A) at (4,0) {}; \draw (A.+) -- ++(-0.5,0) node[ground]{}; \draw (A.-) to[short,-*] ++(-0.6,0) coordinate (n) -- ++(0,1.6) coordinate (t) to[R, l=$R_f$] (t -| A.out) -- (A.out); \draw (n) to[pD, l_=PD] ++(-2.6,0); \end{circuitikz}`,
  "transistors, hung up in the same path": R`\begin{circuitikz} \draw (0,0) node[npn](Q){$Q_1$} (Q.E) node[ground]{} (Q.C) to[R,l=$R_C$] ++(0,2) node[vcc]{$V_{CC}$} (Q.B) to[R=$R_B$,-o] ++(-2.4,0) node[left]{$V_{in}$}; \draw (4,0) node[nmos](M){$M_1$} (M.S) node[ground]{} (M.D) to[european resistor=$Z$] ++(0,2); \end{circuitikz}`,
  "gates": R`\begin{circuitikz} \node[and port] (a) at (0,0) {}; \node[not port] (n) at (3,0) {}; \draw (a.out) -- (n.in); \draw (a.in 1) -- ++(-.4,0) node[left]{$A$}; \draw (n.out) node[right]{$\overline{AB+C}$}; \end{circuitikz}`,
  "a diagram with logarithmic axes": R`\begin{tikzpicture}\begin{semilogxaxis}[xlabel={frequency / Hz}, ylabel={gain / dB}, grid=both, xmin=1, xmax=1e6, ymin=-60, ymax=10, legend pos=south west] \addplot[blue, thick, domain=1:1e6, samples=200] {-10*log10(1+(x/1e3)^2)}; \addlegendentry{first order} \end{semilogxaxis}\end{tikzpicture}`,
  "a sine with its own ticks": R`\begin{axis}[axis lines=middle, xlabel=$t$, domain=0:6.28, samples=100, xtick={1.57,3.14}, xticklabels={$\frac{\pi}{2}$,$\pi$}] \addplot[blue,thick]{sin(deg(x))} node[pos=0.25,above]{$\sin t$}; \draw[<->] (axis cs:1.57,0) -- (axis cs:1.57,1); \legend{$\sin t$} \end{axis}`,
  "measured points, a table, bars": R`\begin{axis}[ybar, symbolic x coords={a, b}, xtick=data, nodes near coords] \addplot coordinates {(a,41) (b,33)}; \end{axis} \begin{axis}[at={(12cm,0)}] \addplot table { x y ` + "\n1 2\n3 4\n" + R`}; \addplot[only marks] coordinates {(1,2) (3,4)}; \end{axis}`,
  "an area under a curve": R`\begin{axis}[domain=-3:3,ytick=\empty] \addplot[name path=f]{exp(-x^2/2)}; \path[name path=ax] (axis cs:-3,0) -- (axis cs:3,0); \addplot[blue!25] fill between[of=f and ax, soft clip={domain=-1:1}]; \end{axis}`,
  "curves, arcs, waves, braces, hatching": R`\draw (0,0) .. controls (1,2) and (3,2) .. (4,0) to[out=0,in=180] (7,1.5); \draw (1,0) arc (0:120:1) arc[start angle=0,end angle=90,radius=1]; \draw[decorate,decoration={brace,amplitude=6pt}] (0,1) -- (5,1) node[midway,above=8pt]{$L$}; \draw[->,decorate,decoration={snake,amplitude=.6mm}] (6,2) -- (7,0); \fill[pattern=north east lines] (0,0) rectangle (1,1); \draw[step=.5,gray!30] (0,0) grid (2,2);`,
  "loops with reckoned names": R`\foreach \k in {0,...,5} { \pgfmathsetmacro{\t}{\k*0.5+1} \draw[gray] (\t,0) -- (\t,1); } \draw \foreach \k [count=\i] in {0,2,...,6} { -- (\k,\i) }; \draw[domain=0:6.28,smooth,variable=\x] plot ({\x},{sin(\x r)}); \def\r{1.5} \draw (0,0) circle (\r) (30:\r) -- (210:\r);`,
  "a box around some of the parts, behind them": R`\node[draw] (a) {TIA}; \node[draw,right=of a] (b) {LPF}; \begin{scope}[on background layer] \node[draw=blue,dashed,fill=blue!5,fit=(a)(b),label={[blue]above:front end}] {}; \end{scope}`,
  "a whole LaTeX file": "\\documentclass[tikz]{standalone}\n\\usepackage{circuitikz} % parts\n\\begin{document}\n\\begin{tikzpicture}[scale=1.5]\n\\draw (0,0) -- (1,1); % a line\n\\end{tikzpicture}\n\\end{document}",
};
for (const [n, t] of Object.entries(GOOD)) eq(n, ok(t) && xml(draw(t).s), why(t));

console.log("things stand where they should:");
const nums = s => (s.match(/-?\d+(\.\d+)?/g) || []).map(Number), paths = t => [...draw(t).s.matchAll(/<path d="([^"]+)"/g)].map(m => nums(m[1]));
let p = paths(R`\draw (0,0) -- (2,1);`)[0]; eq("a centimetre is 40 dots, up is up", p.join() === "0,0,80,-40", p);
p = paths(R`\node[draw,minimum width=2cm,minimum height=1cm] (a) at (0,0) {}; \node[draw,minimum size=1cm,circle] (b) at (4,0) {}; \draw (a) -- (b);`); eq("a line ends at the edge of a box and of a circle", Math.abs(p[2][0] - 40) < .2 && Math.abs(p[2][2] - 140) < .2, p[2]);
p = paths(R`\node[draw,minimum size=1cm] (a) {}; \node[draw,minimum size=1cm,right=2cm of a] (b) {}; \draw (b.west) -- (b.north east);`)[2]; eq("2 cm lie between a box and the one beside it", Math.abs(p[0] - 100) < .2 && Math.abs(p[2] - 140) < .2 && Math.abs(p[3] + 20) < .2, p);
p = paths(R`\draw[scale=2,shift={(1,0)},rotate=90] (0,0) -- (1,0);`)[0]; eq("scaled, moved, turned, in this order", p.join() === "80,0,80,-80", p);
p = paths(R`\draw (1,0) arc (0:90:1);`)[0]; eq("an arc ends where it should", Math.abs(p[p.length - 2]) < .2 && Math.abs(p[p.length - 1] + 40) < .2, p.slice(-2));
let s = draw(R`\begin{circuitikz}\draw (0,0) to[V] (0,2);\end{circuitikz}`).s, plus = nums(/d="(M[^"]*L[^"]*M[^"]*L[^"]*M[^"]*)" fill="none"/.exec(s.slice(s.indexOf("<circle")))[1]); eq("plus of a source stands where the line begins, as in circuitikz", plus[1] > -40, plus);
s = draw(R`\begin{axis}[xmin=0,xmax=10,ymin=0,ymax=10] \addplot[only marks] coordinates {(5,5)}; \end{axis}`).s; const fr = nums(/<rect x="([^>]*)fill="none"/.exec(s)[0]), pt = nums(/<circle cx="[^>]*>/.exec(s)[0]); eq("the point (5, 5) is in the middle of its axes", Math.abs(pt[0] - fr[0] - fr[2] / 2) < .2 && Math.abs(pt[1] - fr[1] - fr[3] / 2) < .2, [fr, pt]);
s = draw(R`\begin{axis}[domain=-1:1] \addplot{1/x}; \end{axis}`); eq("a curve that runs away does not flatten the rest", !s.error && s.s.includes(">10</text>") && !/>[^<]*\d{3,}[^<]*<\/text>/.test(s.s.replace(/<desc>[\s\S]*?<\/desc>/, "")), s.error || s.s.slice(-900));
s = draw(R`\node {$x_1^2 + \sqrt{ab}\,\mu\mathrm{A}$, 5\,\% \& \textbf{bold} $\frac{a+b}{c}$};`).s.replace(/<desc>[\s\S]*?<\/desc>/, "").replace(/<[^>]*>/g, ""); eq("words: signs, below and above, fractions", /x12\+√\(ab\)/.test(s.replace(/\s/g, "")) && /μ/.test(s) && /%/.test(s) && /&amp;/.test(s) && /\(a\+b\)\/c/.test(s.replace(/\s/g, "")), s);

console.log("what it does not know, it says:");
const no = (n, t, re) => eq(n, re.test(draw(t).error || ""), draw(t).error || "it drew something");
no("a command", R`\matrix { \node {a}; \\ };`, /\\matrix is not known/); no("a place that is not there", R`\draw (0,0) -- (X.north);`, /\(X\.north\) is not known/); no("a missing ;", R`\draw (0,0) -- (1,1)`, /does not end with ;/); no("three dimensions", R`\begin{axis}\addplot3[surf]{x*y};\end{axis}`, /three dimensions/);
no("a file with numbers", R`\begin{axis}\addplot table {data.csv};\end{axis}`, /from a file \(data\.csv\)/); no("a loop without an end", R`\foreach \x in {1,2,...,1e9} \draw (\x,0) -- (0,0);`, /does not end|too long/); no("a colour", R`\draw[draw=blurple] (0,0) -- (1,1);`, /colour blurple/); no("nothing at all", "", /nothing to draw/);
eq("an option without effect is told", draw(R`\draw[blurple] (0,0) -- (1,1);`).left.join() === "blurple", draw(R`\draw[blurple] (0,0) -- (1,1);`).left);
s = draw(R`\node[draw,fill=red!20] {<script>alert(1)</script> "x" & y};`); eq("words that look like a program are only words", !s.error && !/<script|<foreignObject|\son\w+=/i.test(s.s) && xml(s.s), s.error || s.s.slice(0, 300));

console.log("on a page:");
const pics = []; let h = Md.toHtml("a\n\n```tikz The loop\n\\draw (0,0) -- (1,1);\n```\n\n```latex\n\\begin{tikzpicture}\\draw (0,0) -- (2,2);\\end{tikzpicture}\n```\n\n```latex\nx = 1\n```", { figure: (src, cap) => { const d = Md.svg(src); if (d.error) return null; pics.push([cap, d]); return Md.picture("i" + pics.length, d.w, d.h, cap); } });
eq("```tikz with its caption, and ```latex if a drawing stands in it", pics.length === 2 && pics[0][0] === "The loop" && (h.match(/<figure/g) || []).length === 2 && /<pre>x = 1<\/pre>/.test(h), h); eq("the drawing carries what it was made from", /<desc>tikz\n\\draw \(0,0\) -- \(1,1\);<\/desc>/.test(pics[0][1].s));
h = Md.toHtml("```tikz\n\\nonsense;\n```", { figure: src => Md.svg(src).error ? null : "x" }); eq("one with a fault stays readable as code", h.includes("<pre>\\nonsense;</pre>"), h);
const t0 = Date.now(); for (let i = 0; i < 20; i++) Object.values(GOOD).forEach(draw); eq("quick: far under a hundredth of a second each", (Date.now() - t0) / 20 / Object.keys(GOOD).length < 6, (Date.now() - t0) / 20 / Object.keys(GOOD).length);
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
