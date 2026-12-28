  /* MG-01 drawings: begin */
  /* ================= TikZ, as far as study notes need it (b223) =================
     A drawing in SVG is a thousand words long for Claude, the same in TikZ a hundred, and
     Claude and every LaTeX user write it by heart. This turns the part of it that notes
     need into SVG: \draw \fill \path \node \coordinate \foreach, scopes and styles, nodes
     with their anchors, curves, circuits (circuitikz), diagrams with axes (pgfplots).
       Tikz.svg(text) -> { s: the drawing, w, h: its size on the page } or { error }
     What it does not know it says by name; it never draws something else in silence.
     No page, no screen, nothing is run: numbers are reckoned by the little calculator below.
     The same block stands in index.html and in claude-link/worker.js (build.mjs puts it there). */
  var Tikz = (function(){
    var U = 40, PT = U / 28.45, FS = 14.5, D = Math.PI / 180;                /* dots for a centimetre, for a point; size of the letters */
    function Stop(t){ this.message = t; }
    function stop(t){ throw new Stop(t); }

    /* ---- the calculator: + - * / ^, brackets, functions; angles in degrees as in TikZ, "r" makes radians ---- */
    var FN = { sin: function(a){ return Math.sin(a * D); }, cos: function(a){ return Math.cos(a * D); }, tan: function(a){ return Math.tan(a * D); }, asin: function(a){ return Math.asin(a) / D; }, acos: function(a){ return Math.acos(a) / D; }, atan: function(a){ return Math.atan(a) / D; },
      atan2: function(a, b){ return Math.atan2(a, b) / D; }, exp: Math.exp, ln: Math.log, log: Math.log, log10: function(a){ return Math.log(a) / Math.LN10; }, log2: function(a){ return Math.log(a) / Math.LN2; }, sqrt: Math.sqrt, abs: Math.abs, pow: Math.pow, min: Math.min, max: Math.max,
      floor: Math.floor, ceil: Math.ceil, round: Math.round, int: function(a){ return a < 0 ? Math.ceil(a) : Math.floor(a); }, sign: function(a){ return a > 0 ? 1 : a < 0 ? -1 : 0; }, mod: function(a, b){ return a % b; }, Mod: function(a, b){ return ((a % b) + b) % b; }, div: function(a, b){ return Math.floor(a / b); },
      deg: function(a){ return a / D; }, rad: function(a){ return a * D; }, sinh: function(a){ return (Math.exp(a) - Math.exp(-a)) / 2; }, cosh: function(a){ return (Math.exp(a) + Math.exp(-a)) / 2; }, tanh: function(a){ var x = Math.exp(2 * a); return a > 20 ? 1 : (x - 1) / (x + 1); },
      ifthenelse: function(a, b, c){ return a ? b : c; }, not: function(a){ return a ? 0 : 1; }, veclen: function(a, b){ return Math.sqrt(a * a + b * b); }, factorial: function(a){ var r = 1; while (a > 1) r *= a--; return r; }, rnd: function(){ return .5; }, rand: function(){ return 0; } };
    var LEN = { cm: 1, mm: .1, pt: 1 / 28.45, "in": 2.54, em: 10 / 28.45, ex: 4.3 / 28.45, bp: 1 / 28.35, px: 1 / 37.8 };
    /* text -> a function of its variables; .unit says that a length (cm, pt ...) stands in it */
    function calc(src, plot){
      var s = String(src).replace(/\\left|\\right|\\,|\\;/g, "").replace(/\\cdot|\\times/g, "*").replace(/\\pi\b/g, "pi").replace(/[{}]/g, function(c){ return c === "{" ? "(" : ")"; }).replace(/\\([a-zA-Z]+)/g, "$1").replace(/\u2212/g, "-"), i = 0, unit = false;
      function sp(){ while (/\s/.test(s.charAt(i))) i++; }
      function eat(t){ sp(); if (s.substr(i, t.length) === t){ i += t.length; return true; } return false; }
      function tern(){ var a = or(); if (eat("?")){ var b = tern(); if (!eat(":")) bad(); var c = tern(); return function(v){ return a(v) ? b(v) : c(v); }; } return a; }
      function or(){ var a = cmp(); for (;;){ if (eat("||")) a = two(a, cmp(), function(x, y){ return x || y ? 1 : 0; }); else if (eat("&&")) a = two(a, cmp(), function(x, y){ return x && y ? 1 : 0; }); else return a; } }
      function two(a, b, f){ return function(v){ return f(a(v), b(v)); }; }
      function cmp(){ var a = add(); for (;;){ if (eat("<=")) a = two(a, add(), function(x, y){ return x <= y ? 1 : 0; }); else if (eat(">=")) a = two(a, add(), function(x, y){ return x >= y ? 1 : 0; }); else if (eat("==")) a = two(a, add(), function(x, y){ return x === y ? 1 : 0; }); else if (eat("!=")) a = two(a, add(), function(x, y){ return x !== y ? 1 : 0; }); else if (eat("<")) a = two(a, add(), function(x, y){ return x < y ? 1 : 0; }); else if (eat(">")) a = two(a, add(), function(x, y){ return x > y ? 1 : 0; }); else return a; } }
      function add(){ var a = mul(); for (;;){ if (eat("+")) a = two(a, mul(), function(x, y){ return x + y; }); else if (eat("-")) a = two(a, mul(), function(x, y){ return x - y; }); else return a; } }
      function mul(){ var a = neg(); for (;;){ if (eat("*")) a = two(a, neg(), function(x, y){ return x * y; }); else if (eat("/")) a = two(a, neg(), function(x, y){ return x / y; }); else { sp(); if (/[a-zA-Z(]/.test(s.charAt(i)) && !/^r\b/.test(s.slice(i))) a = two(a, pow(), function(x, y){ return x * y; }); else return a; } } }
      function neg(){ if (eat("-")){ var a = neg(); return function(v){ return -a(v); }; } if (eat("+")) return neg(); return pow(); }
      function pow(){ var a = atom(); if (eat("^") || eat("**")){ var b = neg(); a = two(a, b, function(x, y){ return Math.pow(x, y); }); } sp(); if (/^r\b/.test(s.slice(i))){ i++; var q = a; a = function(v){ return q(v) / D; }; } return a; }
      function atom(){
        sp(); var m;
        if (eat("(")){ var a = tern(); if (!eat(")")) bad(); return a; }
        if ((m = /^(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/i.exec(s.slice(i)))){ i += m[0].length; var n = parseFloat(m[0]), u = /^\s*(cm|mm|pt|in|em|ex|bp|px)\b/.exec(s.slice(i)); if (u){ i += u[0].length; unit = true; n *= LEN[u[1]]; } return function(){ return n; }; }
        if ((m = /^[a-zA-Z]\w*/.exec(s.slice(i)))){
          var w = m[0]; i += w.length;
          if (w === "pi") return function(){ return Math.PI; }; if (w === "e" && !eat("(")) return function(){ return Math.E; };
          if (FN[w]){
            var args = [], f = FN[w], p = w; if (plot && /^(sin|cos|tan)$/.test(w) && plot.rad) f = Math[p];
            if (eat("(")){ if (!eat(")")){ do args.push(tern()); while (eat(",")); if (!eat(")")) bad(); } } else args.push(pow());
            return function(v){ return f.apply(null, args.map(function(a){ return a(v); })); };
          }
          return function(v){ if (v && Object.prototype.hasOwnProperty.call(v, w)) return v[w]; stop("\"" + w + "\" in \"" + String(src).trim().slice(0, 40) + "\" is not a number"); };
        }
        bad();
      }
      function bad(){ stop("\"" + String(src).trim().slice(0, 50) + "\" cannot be reckoned"); }
      sp(); if (i >= s.length) bad();
      var r = tern(); sp(); if (i < s.length) bad();
      r.unit = unit; return r;
    }
    function num(t, v){ return calc(t)(v || {}); }

    /* ---- reading: brackets, options ---- */
    var PAIR = { "{": "}", "[": "]", "(": ")" };
    function close(s, i){                                                    /* s[i] opens a bracket: where it closes */
      var up = [PAIR[s.charAt(i)]]; for (var j = i + 1; j < s.length; j++){
        var c = s.charAt(j); if (c === "\\"){ j++; continue; }
        if (c === "$" && up[up.length - 1] === "}"){ var k = s.indexOf("$", j + 1); if (k > 0 && k < s.length) j = k; continue; }
        if (c === up[up.length - 1]){ up.pop(); if (!up.length) return j; } else if (PAIR[c] && !(up[up.length - 1] === "}" && c !== "{")) up.push(PAIR[c]);
      }
      stop("a bracket is not closed near \"" + s.substr(i, 40).replace(/\s+/g, " ") + "\"");
    }
    function split(s, sep){                                                  /* at commas that stand in no bracket and no formula */
      var out = [], a = 0, i = 0; for (; i < s.length; i++){ var c = s.charAt(i); if (c === "\\"){ i++; continue; } if (PAIR[c]) i = close(s, i); else if (c === "$"){ i = s.indexOf("$", i + 1); if (i < 0) break; } else if (c === sep){ out.push(s.slice(a, i)); a = i + 1; } }
      out.push(s.slice(a)); return out;
    }
    function bare(s){ s = s.trim(); while (s.charAt(0) === "{" && close(s, 0) === s.length - 1) s = s.slice(1, -1).trim(); return s; }
    function options(s){
      return split(s, ",").map(function(o){ o = o.trim(); if (!o) return null; var p = split(o, "="); return p.length < 2 ? [o.replace(/\s+/g, " "), null] : [p[0].trim().replace(/\s+/g, " "), bare(p.slice(1).join("="))]; }).filter(Boolean);
    }

    /* ---- colours ---- */
    var COL = { black: "1a1d1b", white: "ffffff", red: "dc2626", green: "15803d", blue: "1d4ed8", cyan: "0891b2", magenta: "c026d3", yellow: "facc15", gray: "808080", grey: "808080", darkgray: "404040", lightgray: "bfbfbf", brown: "92400e", lime: "84cc16", olive: "808000", orange: "ea580c", pink: "f9a8d4", purple: "a21caf", teal: "0f766e", violet: "6d28d9",
      Red: "dc2626", Blue: "1d4ed8", Green: "15803d", Orange: "ea580c", Purple: "7e22ce", NavyBlue: "1e3a8a", ForestGreen: "166534", Maroon: "7f1d1d", MidnightBlue: "1e3a5f", RoyalBlue: "2563eb", SkyBlue: "38bdf8", Goldenrod: "ca8a04", Salmon: "fa8072", Gray: "6b7280" };
    function mix(a, b, p){ var r = ""; for (var i = 0; i < 6; i += 2) r += ("0" + Math.round(parseInt(a.substr(i, 2), 16) * p + parseInt(b.substr(i, 2), 16) * (1 - p)).toString(16)).slice(-2); return r; }
    function colour(t, own){                                                 /* blue!30!white -> "#..."; null if it is no colour */
      var p = String(t).trim().split("!"), get = function(n){ n = n.trim(); return (own && own[n]) || (Object.prototype.hasOwnProperty.call(COL, n) ? COL[n] : null); }, c = get(p[0]);
      if (!c) return null;
      for (var i = 1; i < p.length; i += 2){ var q = parseFloat(p[i]); if (!isFinite(q)) return null; var d = p[i + 1] == null ? "ffffff" : get(p[i + 1]); if (!d) return null; c = mix(c, d, Math.max(0, Math.min(1, q / 100))); }
      return "#" + c;
    }

    /* ---- words: TeX -> lines of pieces { s, up, k, i, b } ---- */
    var SIGN = { alpha: "\u03b1", beta: "\u03b2", gamma: "\u03b3", delta: "\u03b4", epsilon: "\u03b5", varepsilon: "\u03b5", zeta: "\u03b6", eta: "\u03b7", theta: "\u03b8", vartheta: "\u03d1", iota: "\u03b9", kappa: "\u03ba", lambda: "\u03bb", mu: "\u03bc", nu: "\u03bd", xi: "\u03be", pi: "\u03c0", rho: "\u03c1", sigma: "\u03c3", tau: "\u03c4", phi: "\u03c6", varphi: "\u03c6", chi: "\u03c7", psi: "\u03c8", omega: "\u03c9",
      Gamma: "\u0393", Delta: "\u0394", Theta: "\u0398", Lambda: "\u039b", Xi: "\u039e", Pi: "\u03a0", Sigma: "\u03a3", Phi: "\u03a6", Psi: "\u03a8", Omega: "\u03a9", times: "\u00d7", cdot: "\u00b7", pm: "\u00b1", mp: "\u2213", div: "\u00f7", infty: "\u221e", partial: "\u2202", nabla: "\u2207", approx: "\u2248", sim: "\u223c", simeq: "\u2243", equiv: "\u2261", neq: "\u2260", ne: "\u2260", leq: "\u2264", le: "\u2264", geq: "\u2265", ge: "\u2265", ll: "\u226a", gg: "\u226b", propto: "\u221d",
      to: "\u2192", rightarrow: "\u2192", leftarrow: "\u2190", leftrightarrow: "\u2194", Rightarrow: "\u21d2", Leftrightarrow: "\u21d4", uparrow: "\u2191", downarrow: "\u2193", mapsto: "\u21a6", sum: "\u2211", prod: "\u220f", int: "\u222b", oint: "\u222e", angle: "\u2220", perp: "\u22a5", parallel: "\u2225", circ: "\u2218", bullet: "\u2022", star: "\u22c6", ast: "*", ldots: "\u2026", dots: "\u2026", cdots: "\u22ef", vdots: "\u22ee", hbar: "\u210f", ell: "\u2113", Re: "\u211c", Im: "\u2111", deg: "\u00b0", degree: "\u00b0", celsius: "\u00b0C",
      "in": "\u2208", notin: "\u2209", subset: "\u2282", subseteq: "\u2286", cup: "\u222a", cap: "\u2229", emptyset: "\u2205", forall: "\u2200", exists: "\u2203", neg: "\u00ac", land: "\u2227", wedge: "\u2227", lor: "\u2228", vee: "\u2228", oplus: "\u2295", otimes: "\u2297", langle: "\u27e8", rangle: "\u27e9", mid: "|", vert: "|", Vert: "\u2016", prime: "\u2032", dagger: "\u2020", checkmark: "\u2713", quad: "  ", qquad: "    ", colon: ":", backslash: "\\", textdegree: "\u00b0", textmu: "\u00b5", textohm: "\u2126", S: "\u00a7", copyright: "\u00a9", LaTeX: "LaTeX", TeX: "TeX" };
    var OVER = { bar: "\u0304", hat: "\u0302", tilde: "\u0303", vec: "\u20d7", dot: "\u0307", ddot: "\u0308", widehat: "\u0302", widetilde: "\u0303" };
    var UNIT = { kilo: "k", mega: "M", giga: "G", milli: "m", micro: "\u00b5", nano: "n", pico: "p", femto: "f", centi: "c", ohm: "\u03a9", volt: "V", ampere: "A", farad: "F", henry: "H", hertz: "Hz", watt: "W", second: "s", meter: "m", metre: "m", gram: "g", newton: "N", pascal: "Pa", joule: "J", kelvin: "K", celsius: "\u00b0C", degree: "\u00b0", degreeCelsius: "\u00b0C", percent: "%", decibel: "dB", siemens: "S", tesla: "T", coulomb: "C", per: "/", squared: "\u00b2", cubed: "\u00b3", minute: "min", hour: "h", liter: "L", litre: "L", bit: "bit", byte: "B", mole: "mol" };
    var BIG = { tiny: .55, scriptsize: .72, footnotesize: .82, small: .91, normalsize: 1, large: 1.18, Large: 1.4, LARGE: 1.68, huge: 2, Huge: 2.4 };
    function tex(src, f){
      var over = false, lines = [[]], s = String(src).replace(/\s+/g, " ").replace(/``|''/g, "\"").replace(/---/g, "\u2014");
      function put(t, o){ if (!t) return; var L = lines[lines.length - 1], z = L[L.length - 1]; if (z && z.up === o.up && z.k === o.k && z.i === o.i && z.b === o.b && z.m === o.m && z.o === over) z.s += t; else L.push({ s: t, up: o.up, k: o.k, i: o.i, b: o.b, m: o.m, o: over }); }
      function arg(i){ while (s.charAt(i) === " ") i++; if (s.charAt(i) === "{"){ var j = close(s, i); return [s.slice(i + 1, j), j + 1]; } if (s.charAt(i) === "\\"){ var m = /^\\([a-zA-Z]+|.)/.exec(s.slice(i)); return [m[0], i + m[0].length]; } return [s.charAt(i), i + 1]; }
      function go(t, o, math){
        var keep = s, was = over; if (o.o) over = true; s = t; o = { up: o.up, k: o.k, i: o.i, b: o.b, m: o.m };
        for (var i = 0; i < s.length;){
          var c = s.charAt(i), a, m;
          if (c === "$"){ if (s.charAt(i + 1) === "$") i++; math = !math; i++; continue; }
          if (c === "{"){ var j = close(s, i); go(s.slice(i + 1, j), o, math); i = j + 1; continue; }
          if (c === "}"){ i++; continue; }
          if (math && (c === "_" || c === "^")){ a = arg(i + 1); go(a[0] === "\\circ" ? "\\deg" : a[0], { up: o.up + (c === "_" ? -.22 : .36) * o.k, k: o.k * .72, i: o.i, b: o.b }, true); i = a[1]; continue; }
          if (c === "~"){ put("\u00a0", o); i++; continue; }
          if (c === "\\"){
            m = /^\\([a-zA-Z]+)\*?/.exec(s.slice(i));
            if (!m){ var d = s.charAt(i + 1); i += 2; if (d === "\\"){ if (s.charAt(i) === "["){ i = close(s, i) + 1; } lines.push([]); while (s.charAt(i) === " ") i++; } else if (d === "," || d === ";" || d === ":" || d === " ") put(d === "," ? "\u2009" : " ", o); else if (d === "(" || d === ")") math = d === "("; else if (d !== "!") put(d, o); continue; }
            var w = m[1]; i += m[0].length; if (!math && s.charAt(i) === " ") i++;
            if (w === "newline"){ lines.push([]); continue; }
            if (BIG[w]){ o.k = BIG[w]; continue; } if (w === "bfseries" || w === "bf" || w === "boldmath"){ o.b = true; continue; } if (w === "itshape" || w === "it" || w === "em"){ o.i = true; continue; }
            if (/^(rmfamily|sffamily|normalfont|displaystyle|textstyle|centering|raggedright|limits|nolimits|left|right|big|Big|bigg|Bigg|bigl|bigr|sf|rm|selectfont|protect|strut|noindent)$/.test(w)) { if (/^(left|right)$/.test(w) && s.charAt(i) === ".") i++; continue; }
            if (w === "ttfamily" || w === "tt"){ o.m = true; continue; }
            if (w === "color" || w === "textcolor" || w === "fontsize" || w === "vspace" || w === "hspace" || w === "rule" || w === "raisebox"){ a = arg(i); i = a[1]; if (w === "fontsize" || w === "rule"){ a = arg(i); i = a[1]; } continue; }
            if (/^(text|textrm|textsf|textnormal|mathrm|operatorname|mathsf|mbox|hbox|ensuremath|underline|textup|mathcal|mathbb|boxed|phantom)$/.test(w)){ a = arg(i); i = a[1]; if (w !== "phantom") go(a[0], { up: o.up, k: o.k, i: false, b: o.b, m: o.m, up1: 1 }, /^(mathrm|operatorname|mathsf|ensuremath|mathcal|mathbb|boxed)$/.test(w) ? (w === "ensuremath" || w === "boxed" ? true : "rm") : false); continue; }
            if (/^(textbf|mathbf|bm|boldsymbol|pmb)$/.test(w)){ a = arg(i); i = a[1]; go(a[0], { up: o.up, k: o.k, i: o.i, b: true, m: o.m }, w === "textbf" ? false : true); continue; }
            if (/^(textit|emph|mathit)$/.test(w)){ a = arg(i); i = a[1]; go(a[0], { up: o.up, k: o.k, i: true, b: o.b }, w === "mathit"); continue; }
            if (w === "overline"){ a = arg(i); i = a[1]; go(a[0], { up: o.up, k: o.k, i: o.i, b: o.b, m: o.m, o: true }, math); continue; }
            if (w === "texttt"){ a = arg(i); i = a[1]; go(a[0], { up: o.up, k: o.k, i: false, b: o.b, m: true }, false); continue; }
            if (/^[dt]?frac$/.test(w)){ var x = arg(i), y = arg(x[1]); i = y[1]; var br = function(q){ return /[-+\s]|\\(?:pm|cdot|times|,)|[A-Za-z0-9}][A-Z]/.test(q.trim().replace(/[_^](\{[^{}]*\}|.)/g, "")) ? "(" + q + ")" : q; }; go((/[-+]/.test(x[0].replace(/[_^](\{[^{}]*\}|.)/g, "").trim().slice(1)) ? br(x[0]) : x[0]) + "/" + br(y[0]), o, true); continue; }
            if (w === "sqrt"){ if (s.charAt(i) === "["){ var e = close(s, i); go("^{" + s.slice(i + 1, e) + "}", o, true); i = e + 1; } a = arg(i); i = a[1]; put("\u221a", { up: o.up, k: o.k, i: false, b: o.b }); go(a[0].trim().replace(/[_^](\{[^{}]*\}|.)/g, "").length > 1 ? "(" + a[0] + ")" : a[0], o, true); continue; }
            if (OVER[w]){ a = arg(i); i = a[1]; var n0 = lines[lines.length - 1].length; go(a[0], o, true); var L = lines[lines.length - 1], z = L[Math.max(0, Math.min(n0, L.length - 1))]; if (a[0].length < 3 && z && L.length) L[L.length - 1].s += OVER[w]; else if (z) z.s = z.s.charAt(0) + OVER[w] + z.s.slice(1); continue; }
            if (/^(SI|qty|unit|si|num|ang)$/.test(w)){ if (s.charAt(i) === "[") i = close(s, i) + 1; a = arg(i); i = a[1]; var t1 = a[0]; if (w === "SI" || w === "qty"){ a = arg(i); i = a[1]; t1 += "\u2009" + a[0]; } if (w === "ang") t1 += "\u00b0"; put(t1.replace(/\\([a-zA-Z]+)\s*/g, function(q, u){ return UNIT[u] != null ? UNIT[u] : SIGN[u] || u; }).replace(/[{}]/g, ""), { up: o.up, k: o.k, i: false, b: o.b }); continue; }
            if (Object.prototype.hasOwnProperty.call(SIGN, w)){ put(SIGN[w], { up: o.up, k: o.k, i: math && /^[a-z]/.test(w) && SIGN[w] >= "\u03b1" && SIGN[w] <= "\u03d5", b: o.b }); continue; }
            if (FN[w] || /^(lim|sup|inf|arg|det|dim|Pr|max|min|log|ln|sin|cos|tan|cot|sec|csc|arctan|arcsin|arccos)$/.test(w)){ put(w, { up: o.up, k: o.k, i: false, b: o.b }); if (/[A-Za-z]/.test(s.charAt(i + (s.charAt(i) === " " ? 1 : 0)))) put("\u2009", o); continue; }
            stop("\\" + w + " is not known in the words of a drawing"); }
          if (math){
            if (c === " "){ i++; continue; }
            if (c === "'"){ put("\u2032", o); i++; continue; } if (c === "&"){ i++; continue; }
            if (/[=<>]/.test(c)){ put("\u2009" + c + "\u2009", { up: o.up, k: o.k, i: false, b: o.b }); i++; continue; }
            if (c === "-"){ put("\u2212", { up: o.up, k: o.k, i: false, b: o.b }); i++; continue; }
            put(c, { up: o.up, k: o.k, i: math !== "rm" && /[A-Za-z]/.test(c), b: o.b, m: o.m }); i++; continue;
          }
          if (c === "-" && s.charAt(i + 1) === "-"){ put("\u2013", o); i += 2; continue; }
          put(c, o); i++;
        }
        s = keep; over = was;
      }
      go(s, { up: 0, k: 1, i: !!(f && f.i), b: !!(f && f.b), m: !!(f && f.m) }, false);
      lines.forEach(function(L){ if (L.length){ L[0].s = L[0].s.replace(/^ +/, ""); L[L.length - 1].s = L[L.length - 1].s.replace(/ +$/, ""); } });
      return lines.map(function(L){ return L.filter(function(p){ return p.s; }); });
    }
    function wide(t){ var n = 0; for (var i = 0; i < t.length; i++){ var c = t.charAt(i), o = t.charCodeAt(i); n += (o >= 0x300 && o < 0x370) || o === 0x20d7 ? 0 : /[iljI.,;:'|!\u2009]/.test(c) ? .26 : /[tfr()\[\]\/ \-"\u00b7]/.test(c) ? .34 : /[mwMW@%\u2192\u2211\u222b\u2026]/.test(c) ? .84 : /[A-Z\u0391-\u03a9+=<>\u2212\u00d7\u00b1\u2248\u2264\u2265]/.test(c) ? .66 : .55; } return n; }
    function measure(lines, fs){ return { w: lines.reduce(function(a, L){ return Math.max(a, L.reduce(function(b, p){ return b + wide(p.s) * p.k * (p.b ? 1.06 : 1) * fs; }, 0)); }, 0), h: lines.reduce(function(a, L){ return a + 1.22 * fs * L.reduce(function(b, p){ return Math.max(b, p.up === 0 ? p.k : 0); }, L.length ? .3 : .6); }, 0) }; }
    /* words longer than the box go to the next line */
    function wrap(src, w, fs, f){
      var out = []; String(src).split(/\\\\(?:\[[^\]]*\])?/).forEach(function(par){
        var line = ""; split(par.trim().replace(/\s+/g, " "), " ").forEach(function(q){ var t = line ? line + " " + q : q; if (line && measure(tex(t, f), fs).w > w){ out.push(line); line = q; } else line = t; }); out.push(line); });
      return out.join("\\\\");
    }

    /* ==================== a drawing ==================== */
    function svg(src){
      var left = {}, out = [], box = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }, nodes = {}, styles = {}, own = {}, macros = {}, steps = 0, ctk = { european: false };
      function see(x, y, r){ r = r || 0; if (!isFinite(x) || !isFinite(y)) stop("a place in the drawing cannot be reckoned"); if (x - r < box.x0) box.x0 = x - r; if (x + r > box.x1) box.x1 = x + r; if (y - r < box.y0) box.y0 = y - r; if (y + r > box.y1) box.y1 = y + r; }
      function f1(v){ v = Math.round(v * 10) / 10; return String(v === 0 ? 0 : v); }
      function xml(t){ return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

      /* what a style is made of; every scope and every command begins with a copy */
      function base(){ return { col: "#1a1d1b", draw: null, fill: null, txt: null, lw: .4, dash: "", cap: "", join: "", a0: "", a1: "", tip: "stealth", round: 0, op: 1, fop: null, dop: null, fs: 1, bold: false, ital: false, mono: false, ux: [1, 0], uy: [0, 1], m: [1, 0, 0, 1, 0, 0], nd: 1, ndy: 1, node: {}, on: {} }; }
      function copy(o){ var r = {}; for (var k in o) r[k] = o[k]; r.m = o.m.slice(); r.on = {}; for (k in o.on) r.on[k] = o.on[k]; return r; }
      function mul(a, b){ return [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]; }
      function at(st, x, y){ return { x: (st.m[0] * x + st.m[2] * y + st.m[4]) * U, y: -(st.m[1] * x + st.m[3] * y + st.m[5]) * U }; }
      function vec(st, x, y){ return { x: (st.m[0] * x + st.m[2] * y) * U, y: -(st.m[1] * x + st.m[3] * y) * U }; }
      function size(st){ return Math.sqrt(Math.abs(st.m[0] * st.m[3] - st.m[1] * st.m[2])); }
      function cm(t){ return num(t); }                                         /* a length: cm if no unit is given */
      function tipOf(t){ t = t.replace(/[{}\s]/g, "").replace(/\[[^\]]*\]/g, ""); if (!t) return ""; if (/^\|/.test(t)) return /[<>]|tealth|atex/.test(t.slice(1)) ? "bar+" : "bar"; if (/^(\*|Circle|circ)$/i.test(t)) return "dot"; if (/^o$/.test(t)) return "ring"; if (/[<>]|tealth|atex|to$|To|riangle|Kite|Straight|Computer/i.test(t)) return "arrow"; return null; }

      var LW = { "ultra thin": .1, "very thin": .2, thin: .4, semithick: .6, thick: .8, "very thick": 1.2, "ultra thick": 1.6 };
      var DASH = { solid: "", dashed: "7 5", dotted: "1.6 4", "densely dashed": "5 3", "densely dotted": "1.6 2.6", "loosely dashed": "7 9", "loosely dotted": "1.6 7", "dash dot": "8 4 1.6 4", dashdotted: "8 4 1.6 4", "dash dot dot": "8 4 1.6 4 1.6 4" };
      var SIDE = { above: [0, 1], below: [0, -1], left: [-1, 0], right: [1, 0], "above left": [-1, 1], "above right": [1, 1], "below left": [-1, -1], "below right": [1, -1], "left above": [-1, 1], "right above": [1, 1] };
      var POS = { midway: .5, "near start": .25, "near end": .75, "very near start": .125, "very near end": .875, "at start": 0, "at end": 1 };
      /* node: what stands here belongs to a node, its shape and its place */
      function apply(st, list, node){
        for (var i = 0; i < list.length; i++){
          var k = list[i][0], v = list[i][1], c, m;
          if (++steps > 60000) stop("the drawing is too long");
          if (/\/\.(append )?style( args)?$/.test(k)){ var nm = k.replace(/\/\..*$/, "").trim(); if (/^every (node|picture|path|to|edge)/.test(nm)){ st.on[nm] = (st.on[nm] || []).concat(options(v || "")); if (nm === "every path" || nm === "every picture") apply(st, options(v || ""), node); } else styles[nm] = /append/.test(k) && styles[nm] ? styles[nm] + "," + v : v || ""; continue; }
          if (/\/\.(code|initial|default|is|pic|cd|search|tip|unknown|try|estore|get|store)/.test(k)) continue;
          if (Object.prototype.hasOwnProperty.call(styles, k)){ apply(st, options(styles[k].replace(/#1/g, v == null ? "" : v)), node); continue; }
          if (LW[k] != null){ st.lw = LW[k]; continue; } if (DASH[k] != null){ st.dash = DASH[k]; continue; }
          if (k === "line width"){ st.lw = cm(v) * 28.45; if (!calc(v).unit) st.lw = num(v); continue; }
          if (k === "dash pattern"){ st.dash = (v.match(/(\d*\.?\d+)\s*(pt|mm|cm)?/g) || []).map(function(q){ return f1(cm(/[a-z]/.test(q) ? q : q + "pt") * U); }).join(" "); continue; }
          if (k === "draw"){ st.draw = v == null ? "col" : v === "none" ? null : colour(v, own) || stop("the colour " + v + " is not known"); continue; }
          if (k === "fill"){ st.fill = v == null ? "col" : v === "none" ? null : colour(v, own) || stop("the colour " + v + " is not known"); continue; }
          if (k === "text"){ st.txt = colour(v, own) || stop("the colour " + v + " is not known"); continue; }
          if (k === "color" || k === "colour"){ st.col = colour(v, own) || stop("the colour " + v + " is not known"); st.txt = null; if (node && node.edge) st.draw = "col"; continue; }
          if (k === "pattern"){ st.hatch = v; st.fill = st.fill || "col"; continue; } if (k === "pattern color"){ st.hcol = colour(v, own); continue; }
          if (k === "top color" || k === "ball color" || k === "left color" || k === "inner color"){ c = colour(v, own); if (c) st.fill = c; continue; }
          if (/^(bottom|right|middle|outer) color$|^shad/.test(k)) continue;
          if (v == null && (c = colour(k, own))){ st.col = c; st.txt = null; continue; }
          if (k === "opacity"){ st.op = num(v); continue; } if (k === "fill opacity"){ st.fop = num(v); continue; } if (k === "draw opacity"){ st.dop = num(v); continue; }
          if (k === "rounded corners"){ st.round = v == null ? 5.5 : cm(/[a-z]/.test(v) ? v : v + "pt") * U; continue; } if (k === "sharp corners"){ st.round = 0; continue; }
          if (k === "line cap"){ st.cap = v === "rect" ? "square" : v; continue; } if (k === "line join"){ st.join = v; continue; }
          if (k === ">" || k === "arrows" || k === "tips"){ if (k === "arrows" && /-/.test(v)) apply(st, [[v, null]]); continue; }
          if (v == null && /-/.test(k) && !/[a-z] -|- [a-z]/i.test(k) && (m = /^((?:\{[^}]*\}|[^-{}])*)-((?:\{[^}]*\}|[^-{}])*)$/.exec(k))){ var a = tipOf(m[1]), b = tipOf(m[2]); if (a !== null && b !== null){ st.a0 = a; st.a1 = b; continue; } }
          if (k === "font" || k === "node font"){ readFont(st, v); continue; }
          /* where things are */
          if (k === "scale"){ c = num(v); st.m = mul(st.m, [c, 0, 0, c, 0, 0]); if (node) node.scale = (node.scale || 1) * c; continue; } if (k === "xscale"){ if (node) node.xs = num(v); else st.m = mul(st.m, [num(v), 0, 0, 1, 0, 0]); continue; } if (k === "yscale"){ if (node) node.ys = num(v); else st.m = mul(st.m, [1, 0, 0, num(v), 0, 0]); continue; }
          if (k === "rotate"){ c = num(v); if (node) node.rot = c; else { c *= D; st.m = mul(st.m, [Math.cos(c), Math.sin(c), -Math.sin(c), Math.cos(c), 0, 0]); } continue; }
          if (k === "shift"){ var p = xy(st, bare(v).replace(/^\(|\)$/g, "")); if (node) node.sh = p; else st.m = mul(st.m, [1, 0, 0, 1, p[0], p[1]]); continue; }
          if (k === "xshift" || k === "yshift"){ c = calc(v).unit ? cm(v) : num(v) / 28.45; if (node){ node.sh = node.sh || [0, 0]; node.sh = [node.sh[0] + (k === "xshift" ? c : 0), node.sh[1] + (k === "yshift" ? c : 0)]; } else st.m = mul(st.m, [1, 0, 0, 1, k === "xshift" ? c : 0, k === "yshift" ? c : 0]); continue; }
          if (k === "x" || k === "y"){ var q = /^\(/.test(v) ? xy(st, v.replace(/^\(|\)$/g, "")) : k === "x" ? [cm(v), 0] : [0, cm(v)]; if (k === "x") st.ux = q; else st.uy = q; continue; }
          if (k === "node distance"){ m = String(v).split(/\s+and\s+/); st.ndy = cm(m[0]); st.nd = cm(m[1] || m[0]); continue; }
          if (/^(domain|samples|variable|smooth|only marks|mark)$/.test(k) && !node){ st.plot = (st.plot || []).concat([[k, v]]); continue; }
          if (k === "decorate"){ st.deco = st.deco || "none"; continue; } if (k === "decoration" || k === "decorations"){ st.deco = v; continue; } if (k === "on background layer"){ st.behind = true; continue; }
          if (k === "rotate around" && !node){ m = /^\s*([^:]+):\s*\((.*)\)\s*$/.exec(v); if (m){ c = num(m[1]) * D; var rc = point(st, m[2]), rm = st.m, rdet = rm[0] * rm[3] - rm[1] * rm[2], ru = rc.x / U - rm[4], rv = -rc.y / U - rm[5], rx = (ru * rm[3] - rv * rm[2]) / rdet, ry = (rv * rm[0] - ru * rm[1]) / rdet; st.m = mul(mul(mul(st.m, [1, 0, 0, 1, rx, ry]), [Math.cos(c), Math.sin(c), -Math.sin(c), Math.cos(c), 0, 0]), [1, 0, 0, 1, -rx, -ry]); } continue; }
          if (k === "american" || k === "european" || k === "american resistors" || k === "european resistors"){ ctk.european = /^eur/.test(k); continue; }
          if (!node){ if (!/^(transform shape|remember picture|overlay|line around|execute|baseline|font|trim|show|every|name|>|<|help lines|step|xstep|ystep|radius|on grid|auto|inner|outer|minimum|text|align|anchor|shape|circle|rectangle|above|below|left|right|label|pos|midway|sloped|draw|spy|scope|circuit|voltage|current|resistors?|inductors?|global scale|local bounding box|smooth cycle|tension|samples at|use as bounding box|clip|name path)/.test(k) && !/[\/.]/.test(k)) left[k] = 1; continue; }
          /* a node */
          if (/^(circle|rectangle|ellipse|diamond|coordinate|rounded rectangle|regular polygon|triangle|isosceles triangle|trapezium|cylinder|cloud|star)$/.test(k) && v == null){ if (k === "star") stop("the shape \"star\" is not known here"); if (k === "triangle") node.sides = 3; node.shape = k === "triangle" ? "regular polygon" : k === "cloud" ? "ellipse" : k; if (k === "rounded rectangle"){ node.shape = "rectangle"; st.round = 12; } continue; }
          if (k === "shape"){ apply(st, [[v, null]], node); continue; }
          if (k === "minimum width" || k === "minimum height" || k === "minimum size"){ c = cm(v) * U; if (k !== "minimum height") node.mw = c; if (k !== "minimum width") node.mh = c; continue; }
          if (k === "inner sep" || k === "inner xsep" || k === "inner ysep"){ c = (calc(v).unit ? cm(v) : num(v) / 28.45) * U; if (k !== "inner ysep") node.ix = c; if (k !== "inner xsep") node.iy = c; continue; }
          if (k === "regular polygon sides"){ node.sides = num(v); continue; } if (k === "shape border rotate"){ node.brot = num(v); continue; } if (k === "noinv input up"){ node.noinv = true; continue; } if (k === "fit"){ node.fit = v; continue; }
          if (k === "align"){ node.align = v; continue; } if (k === "text width"){ node.tw = cm(v) * U; continue; } if (k === "text centered"){ node.align = "center"; continue; }
          if (k === "anchor"){ node.anchor = v; continue; } if (k === "name"){ node.name = v; continue; } if (k === "at"){ node.at = v; continue; } if (k === "pos"){ node.pos = num(v); continue; }
          if (POS[k] != null){ node.pos = POS[k]; continue; } if (k === "sloped"){ node.sloped = true; continue; } if (k === "auto"){ node.auto = v || "left"; continue; } if (k === "swap" || k === "'"){ node.auto = node.auto === "right" ? "left" : "right"; continue; }
          if ((m = /^((?:above|below)?\s*(?:left|right|above|below)?)( of)?$/.exec(k)) && SIDE[m[1].trim()]){ node.side = SIDE[m[1].trim()]; var w = v == null ? "" : v, o = /^(.*?)\s*(?:\bof)\s+(.+)$/.exec(" " + w); if (m[2]){ node.of = w; node.old = true; } else if (o){ node.of = o[2].trim(); node.dist = o[1].trim(); } else node.dist = w; continue; }
          if (k === "label" || k === "pin"){ (node.labels = node.labels || []).push([v, k]); continue; }
          if (part(k)){ node.part = k; continue; }
          if (!/^(outer|on grid|transform|every|remember|overlay|aspect|text (depth|height)|allow|font|execute|behind|trapezium|cylinder|rounded|baseline|local bounding box|pin|label|below|above|shape aspect|star|cloud|matrix|column|row|nodes|name path|domain|samples|circuit|bend|loop|out|in|looseness|relative|min distance|distance|pos)\b/.test(k) && !/[\/.]/.test(k)) left[k] = 1;
        }
        return st;
      }
      function readFont(st, v){ v = String(v || ""); var m, re = /\\([a-zA-Z]+)/g; while ((m = re.exec(v))){ var w = m[1]; if (BIG[w]) st.fs = BIG[w]; else if (/^(bfseries|bf)$/.test(w)) st.bold = true; else if (/^(itshape|it)$/.test(w)) st.ital = true; else if (/^(ttfamily|tt)$/.test(w)) st.mono = true; } }

      /* ---- places ---- */
      function xy(st, t){                                                      /* "1, 2cm" or "30:2" -> in cm of the present frame */
        var p = split(t, ":"), a, b;
        if (p.length === 2){ var r = split(p[1].replace(/\s+and\s+/, ";"), ";"); a = num(p[0]) * D; b = r.map(function(q){ var z = calc(q); return z.unit ? z({}) : z({}) * Math.sqrt(st.ux[0] * st.ux[0] + st.ux[1] * st.ux[1]); }); return [b[0] * Math.cos(a), (b[1] == null ? b[0] : b[1]) * Math.sin(a)]; }
        p = split(t, ","); if (p.length < 2) return null;
        a = calc(bare(p[0])); b = calc(bare(p[1])); var ax = a({}), by = b({}), z = p[2] != null ? num(bare(p[2])) * -.385 : 0;
        return [(a.unit ? ax : ax * st.ux[0]) + (b.unit ? 0 : by * st.uy[0]) + z, (b.unit ? by : by * st.uy[1]) + (a.unit ? 0 : ax * st.ux[1]) + z];
      }
      function anchorOf(n, a){
        if (n.pins && Object.prototype.hasOwnProperty.call(n.pins, a)) return n.pins[a];
        var hw = n.w / 2, hh = n.h / 2, m, s = n.shape === "circle" || n.shape === "ellipse" ? Math.SQRT1_2 : n.shape === "diamond" ? .5 : 1; a = a.trim();
        var T = { center: [0, 0], mid: [0, 0], base: [0, 0], text: [0, 0], north: [0, -hh], south: [0, hh], east: [hw, 0], west: [-hw, 0], "north east": [hw * s, -hh * s], "north west": [-hw * s, -hh * s], "south east": [hw * s, hh * s], "south west": [-hw * s, hh * s], "mid east": [hw, 0], "mid west": [-hw, 0], "base east": [hw, 0], "base west": [-hw, 0], top: [0, -hh], bottom: [0, hh], left: [-hw, 0], right: [hw, 0] };
        if (T[a]) return turn(n, T[a]);
        if (/^-?[\d.]+$/.test(a)){ var r = Number(a) * D; return border(n, { x: n.x + Math.cos(r) * 1000, y: n.y - Math.sin(r) * 1000 }); }
        stop("the anchor \"" + a + "\" is not known here");
      }
      function turn(n, d){ if (!n.rot) return { x: n.x + d[0], y: n.y + d[1] }; var c = Math.cos(-n.rot * D), s = Math.sin(-n.rot * D); return { x: n.x + d[0] * c - d[1] * s, y: n.y + d[0] * s + d[1] * c }; }
      /* where a line towards p leaves the node */
      function border(n, p){
        var dx = p.x - n.x, dy = p.y - n.y, l = Math.sqrt(dx * dx + dy * dy); if (!l || n.shape === "coordinate" || n.free) return { x: n.x, y: n.y };
        var hw = n.w / 2, hh = n.h / 2, k = n.shape === "circle" || n.shape === "ellipse" ? 1 / Math.sqrt(dx * dx / (hw * hw) + dy * dy / (hh * hh)) : n.shape === "diamond" ? 1 / (Math.abs(dx) / hw + Math.abs(dy) / hh) : Math.min(dx ? hw / Math.abs(dx) : 1e9, dy ? hh / Math.abs(dy) : 1e9);
        return { x: n.x + dx * k, y: n.y + dy * k };
      }
      function named(t){ t = t.trim(); if (nodes[t]) return nodes[t]; return null; }
      /* the inside of ( ... ) -> { x, y, n: the node if it is one as a whole } in dots */
      function point(st, t, axis){
        t = t.trim(); var m, a, b;
        if (t.charAt(0) === "$"){ return sum(st, t.replace(/^\$|\$$/g, ""), axis); }
        if ((m = /^(\{[^{}]*\}|[^{}]+?)\s*(\|-|-\|)\s*(.+)$/.exec(t))){ a = inner(st, m[1], axis); b = inner(st, m[3], axis); return m[2] === "|-" ? { x: a.x, y: b.y } : { x: b.x, y: a.y }; }
        if ((m = /^\s*(axis cs|rel axis cs|canvas cs|xyz cs|axis description cs)\s*:\s*(.*)$/.exec(t))){ if (!axis && /axis/.test(m[1])) stop("(axis cs: ...) stands outside an axis"); if (/^(rel axis|axis desc)/.test(m[1])){ a = split(m[2], ","); return axis.rel(num(a[0]), num(a[1])); } if (/^axis/.test(m[1])) t = m[2]; else t = m[2].replace(/[xy]\s*=/g, ""); }
        var n = named(t); if (n) return { x: n.x, y: n.y, n: n };
        if (axis && split(t, ",").length === 2){ a = split(t, ","); return axis.at(axis.val(a[0], 0), axis.val(a[1], 1)); }
        a = /[,:]/.test(t) ? xy(st, t) : null; if (a) return at(st, a[0], a[1]);
        m = /^(.*)\.([^.]+)$/.exec(t); if (m && (n = named(m[1]))) return anchorOf(n, m[2]);
        stop("the place (" + t.slice(0, 40) + ") is not known");
      }
      function inner(st, t, axis){ t = t.trim(); if (t.charAt(0) === "{") t = bare(t); if (t.charAt(0) === "(" && close(t, 0) === t.length - 1) t = t.slice(1, -1); return point(st, t, axis); }
      /* ($(A)!0.5!(B)$), ($(A)+(1,0)$), ($2*(A)-(B)$) */
      function sum(st, t, axis){
        var i = 0, o = at(st, 0, 0), r = null; function sp(){ while (/\s/.test(t.charAt(i))) i++; }
        function one(){ sp(); var k = 1, m = /^([^(!]*?)\*\s*(?=\()/.exec(t.slice(i)); if (m){ k = num(m[1]); i += m[0].length; } if (t.charAt(i) !== "(") stop("($" + t.slice(0, 40) + "$) cannot be read"); var j = close(t, i), s = t.slice(i + 1, j), a = point(st, s, axis), z = !named(s) && /^[^()]*[,:][^()]*$/.test(s) && !axis ? xy(st, s) : null; i = j + 1; if (k !== 1) a = { x: o.x + (a.x - o.x) * k, y: o.y + (a.y - o.y) * k }; a.z = z && k === 1 ? z : null; return a; }
        function term(){ var a = one(); sp(); while (t.charAt(i) === "!"){ i++; sp(); if (t.charAt(i) === "("){ var pr = one(); sp(); if (t.charAt(i) !== "!") stop("($" + t.slice(0, 40) + "$) cannot be read"); i++; var pe = one(), px = pe.x - a.x, py = pe.y - a.y, pk = ((pr.x - a.x) * px + (pr.y - a.y) * py) / (px * px + py * py || 1); a = { x: a.x + px * pk, y: a.y + py * pk }; sp(); continue; } var e = t.indexOf("!", i); if (e < 0) stop("($" + t.slice(0, 40) + "$) cannot be read"); var f = t.slice(i, e), turnBy = 0, m; i = e + 1; sp(); if ((m = /^(-?[\d.]+)\s*:/.exec(t.slice(i)))){ turnBy = Number(m[1]); i += m[0].length; } var b = one(), c = calc(f), k = c({}), dx = b.x - a.x, dy = b.y - a.y, l = Math.sqrt(dx * dx + dy * dy); if (c.unit) k = l ? k * U / l : 0; if (turnBy){ var q = -turnBy * D, x = dx * Math.cos(q) - dy * Math.sin(q); dy = dx * Math.sin(q) + dy * Math.cos(q); dx = x; } a = { x: a.x + dx * k, y: a.y + dy * k }; sp(); } return a; }
        r = term(); sp(); while (i < t.length){ var c = t.charAt(i); if (c !== "+" && c !== "-") stop("($" + t.slice(0, 40) + "$) cannot be read"); i++; var b = term(), v = b.z ? vec(st, b.z[0], b.z[1]) : { x: b.x - o.x, y: b.y - o.y }; r = { x: r.x + (c === "+" ? v.x : -v.x), y: r.y + (c === "+" ? v.y : -v.y) }; sp(); }
        return { x: r.x, y: r.y };
      }

      /* ---- putting things on the paper ---- */
      function paint(st, what){ return what === "col" ? st.col : what; }
      function stroke(st, w){ var c = paint(st, st.draw) || "none"; return 'stroke="' + c + '"' + (c === "none" ? "" : ' stroke-width="' + f1(w || .75 + st.lw * 1.55) + '"' + (st.dash ? ' stroke-dasharray="' + st.dash + '"' : "") + (st.dop != null || st.op < 1 ? ' stroke-opacity="' + (st.dop != null ? st.dop : st.op) + '"' : "") + (st.cap ? ' stroke-linecap="' + st.cap + '"' : "") + ' stroke-linejoin="' + (st.join || "round") + '"'); }
      var hatches = 0;
      function hatch(st){                                                     /* lines or dots instead of a full colour */
        var c = st.hcol || paint(st, st.fill === "col" ? st.col : st.fill), k = st.hatch, id = "h" + (++hatches), d = /north east/.test(k) ? "M-1 1L1 -1M0 7L7 0M6 8L8 6" : /north west/.test(k) ? "M-1 6L1 8M0 0L7 7M6 -1L8 1" : /crosshatch|bricks/.test(k) && !/dots/.test(k) ? "M0 7L7 0M0 0L7 7" : /horizontal/.test(k) ? "M0 3.5H7" : /vertical/.test(k) ? "M3.5 0V7" : /grid/.test(k) ? "M0 3.5H7M3.5 0V7" : "";
        out.push('<pattern id="' + id + '" width="7" height="7" patternUnits="userSpaceOnUse">' + (d ? '<path d="' + d + '" stroke="' + c + '" stroke-width="1" fill="none"/>' : '<circle cx="3.5" cy="3.5" r="1" fill="' + c + '"/>') + "</pattern>"); return "url(#" + id + ")";
      }
      function fillOf(st){ var c = st.fill && st.hatch ? hatch(st) : paint(st, st.fill) || "none"; return 'fill="' + c + '"' + (c !== "none" && (st.fop != null || st.op < 1) ? ' fill-opacity="' + (st.fop != null ? st.fop : st.op) + '"' : ""); }
      function shape(st, d, raw){ var fl = fillOf(st); out.push("<path d=\"" + d + "\" " + fl + " " + stroke(st) + (raw || "") + "/>"); }
      /* segs: ["M", x, y] ["L", x, y] ["C", x1, y1, x2, y2, x, y] ["Z"] */
      function line(segs, round){
        var d = ""; for (var i = 0; i < segs.length; i++){
          var s = segs[i], n = segs[i + 1], p = segs[i - 1];
          if (round && s[0] === "L" && n && n[0] === "L" && p && p[0] !== "Z"){ var a = p.slice(-2), b = [s[1], s[2]], c = [n[1], n[2]], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lb = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(round, la / 2, lb / 2); if (r > .5){ d += "L" + f1(b[0] + (a[0] - b[0]) * r / la) + " " + f1(b[1] + (a[1] - b[1]) * r / la) + "Q" + f1(b[0]) + " " + f1(b[1]) + " " + f1(b[0] + (c[0] - b[0]) * r / lb) + " " + f1(b[1] + (c[1] - b[1]) * r / lb); continue; } }
          d += s[0] + s.slice(1).map(f1).join(" ");
        }
        return d;
      }
      function tip(st, kind, p, a, w){                                        /* the end of a line at p, coming from the direction a */
        if (!kind) return; var c = paint(st, st.draw) || st.col, L = 6.5 + w * 1.9, B = 2.4 + w * 1.05, ca = Math.cos(a), sa = Math.sin(a), q = function(x, y){ return f1(p.x + x * ca - y * sa) + " " + f1(p.y + x * sa + y * ca); };
        if (kind.slice(0, 3) === "bar"){ out.push('<path d="M' + q(0, -5) + "L" + q(0, 5) + '" fill="none" stroke="' + c + '" stroke-width="' + f1(w) + '"/>'); if (kind === "bar") return; }
        if (kind === "dot" || kind === "ring"){ out.push('<circle cx="' + f1(p.x) + '" cy="' + f1(p.y) + '" r="' + f1(2 + w) + '" fill="' + (kind === "dot" ? c : "#fff") + '" stroke="' + c + '" stroke-width="' + f1(w) + '"/>'); return; }
        out.push('<path d="M' + q(0, 0) + "L" + q(-L, -B) + "L" + q(-L * .72, 0) + "L" + q(-L, B) + 'Z" fill="' + c + '"' + (st.op < 1 ? ' fill-opacity="' + st.op + '"' : "") + "/>");
      }
      function seeAll(segs, r){ segs.forEach(function(s){ for (var i = 1; i + 1 < s.length; i += 2) see(s[i], s[i + 1], r); }); }
      function ends(sub){                                                     /* the first and last direction of a run of segments */
        var a = sub[0], b = sub[1], z = sub[sub.length - 1], y = sub[sub.length - 2]; if (!b) return null; if (z[0] === "Z") return null;
        var p0 = { x: a[1], y: a[2] }, q0 = { x: b[1], y: b[2] }, p1 = { x: z[z.length - 2], y: z[z.length - 1] }, q1 = z[0] === "C" ? { x: z[3], y: z[4] } : { x: y[y.length - 2], y: y[y.length - 1] };
        if (b[0] === "C" && Math.hypot(q0.x - p0.x, q0.y - p0.y) < .01) q0 = { x: b[5], y: b[6] }; if (z[0] === "C" && Math.hypot(q1.x - p1.x, q1.y - p1.y) < .01) q1 = { x: z[1], y: z[2] };
        return { p0: p0, a0: Math.atan2(p0.y - q0.y, p0.x - q0.x), p1: p1, a1: Math.atan2(p1.y - q1.y, p1.x - q1.x) };
      }
      function decorated(st, segs){
        var p = [], r = [], m, v = st.deco, q = function(re, d){ var z = re.exec(v); return z ? (calc(z[1]).unit ? cm(z[1]) : num(z[1]) / 28.45) * U : d; }, amp = q(/amplitude\s*=\s*([^,}]+)/, /brace/.test(v) ? 7 : 4), len = q(/segment length\s*=\s*([^,}]+)/, 14), kind = /brace/.test(v) ? "brace" : /snake|coil|bumps/.test(v) ? "snake" : /zigzag|saw|random/.test(v) ? "zigzag" : "", turn1 = /mirror/.test(v) ? -1 : 1, up = q(/raise\s*=\s*([^,}]+)/, 0);
        if (!kind) return segs; segs.forEach(function(s){ if (s[0] === "M") r.push([[s[1], s[2]]]); else if (s[0] === "L") r[r.length - 1].push([s[1], s[2]]); else if (s[0] === "C") { var a = r[r.length - 1], b = a[a.length - 1]; for (var t = 1; t <= 12; t++){ var u = t / 12, w = 1 - u; a.push([w * w * w * b[0] + 3 * w * w * u * s[1] + 3 * w * u * u * s[3] + u * u * u * s[5], w * w * w * b[1] + 3 * w * w * u * s[2] + 3 * w * u * u * s[4] + u * u * u * s[6]]); } } });
        r.forEach(function(L){ if (L.length < 2) return; var A = L[0], Z = L[L.length - 1];
          if (kind === "brace"){ var dx = Z[0] - A[0], dy = Z[1] - A[1], l = Math.hypot(dx, dy) || 1, ca = dx / l, sa = dy / l, h = Math.min(amp, l / 4), P = function(x, y){ y = (y + up) * turn1; return [A[0] + x * ca + y * sa, A[1] + x * sa - y * ca]; }, C = function(a, b, c){ p.push(["C"].concat(P(a[0], a[1]), P(b[0], b[1]), P(c[0], c[1]))); }; p.push(["M"].concat(P(0, 0))); C([0, h * .7], [h * .4, h * .8], [h, h * .8]); p.push(["L"].concat(P(l / 2 - h, h * .8))); C([l / 2 - h * .4, h * .8], [l / 2, h * .9], [l / 2, h * 1.5]); C([l / 2, h * .9], [l / 2 + h * .4, h * .8], [l / 2 + h, h * .8]); p.push(["L"].concat(P(l - h, h * .8))); C([l - h * .4, h * .8], [l, h * .7], [l, 0]); return; }
          var tot = 0, i, D1 = [0]; for (i = 1; i < L.length; i++) D1.push(tot += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); var tail = Math.min(12, tot * .2), n = Math.max(2, Math.round((tot - tail) / 2)), k = 1, wave = Math.max(1, Math.round((tot - tail) / len)); p.push(["M", A[0], A[1]]);
          for (i = 1; i <= n; i++){ var d = (tot - tail) * i / n; while (k < L.length - 1 && D1[k] < d) k++; var f = (d - D1[k - 1]) / ((D1[k] - D1[k - 1]) || 1), x = L[k - 1][0] + (L[k][0] - L[k - 1][0]) * f, y = L[k - 1][1] + (L[k][1] - L[k - 1][1]) * f, ln = D1[k] - D1[k - 1] || 1, nx = (L[k][1] - L[k - 1][1]) / ln, ny = -(L[k][0] - L[k - 1][0]) / ln, ph = d / (tot - tail) * wave, h2 = kind === "snake" ? Math.sin(ph * 2 * Math.PI) : 1 - 4 * Math.abs(((ph + .25) % 1) - .5); p.push(["L", x + nx * h2 * amp, y + ny * h2 * amp]); }
          p.push(["L", Z[0], Z[1]]); });
        return p;
      }
      function finish(st, segs){
        if (st.deco) segs = decorated(st, segs);
        if (segs.length < 2) return; var w = .75 + st.lw * 1.55, subs = [], cur = null; if (!st.draw && !st.fill) return seeAll(segs, 0);
        segs.forEach(function(s){ if (s[0] === "M"){ cur = [s]; subs.push(cur); } else if (cur) cur.push(s); }); subs = subs.filter(function(s){ return s.length > 1; }); if (!subs.length) return;
        var last = st.draw ? ends(subs[subs.length - 1]) : null, first = st.draw ? ends(subs[0]) : null, back = function(k){ return k === "arrow" || k === "bar+" ? (6.5 + w * 1.9) * .7 : 0; }, tips = [];
        /* the line ends inside its arrow head */
        if (last && st.a1){ var z = subs[subs.length - 1], e = z[z.length - 1], n = e.length; tips.push([st.a1, { x: e[n - 2], y: e[n - 1] }, last.a1]); if (back(st.a1)){ z[z.length - 1] = e = e.slice(); e[n - 2] -= Math.cos(last.a1) * back(st.a1); e[n - 1] -= Math.sin(last.a1) * back(st.a1); } }
        if (first && st.a0){ var s0 = subs[0][0]; tips.push([st.a0, { x: s0[1], y: s0[2] }, first.a0]); if (back(st.a0)) subs[0][0] = ["M", s0[1] - Math.cos(first.a0) * back(st.a0), s0[2] - Math.sin(first.a0) * back(st.a0)]; }
        shape(st, subs.map(function(s){ return line(s, st.round); }).join("")); subs.forEach(function(s){ seeAll(s, st.draw ? w / 2 : 0); });
        tips.forEach(function(t){ tip(st, t[0], t[1], t[2], w); see(t[1].x, t[1].y, 4); });
      }
      function say(st, lines, x, y, fs, align, rot, wd){                       /* words with their middle at x, y */
        var m = measure(lines, fs); if (!m.w) return m; var c = st.txt || (st.fill && !st.draw && st.fill === "col" ? "#fff" : st.col), top = y - m.h / 2, t = "", an = align === "left" ? "start" : align === "right" ? "end" : "middle", X = align === "left" ? x - (wd || m.w) / 2 : align === "right" ? x + (wd || m.w) / 2 : x;
        lines.forEach(function(L){
          var k = L.reduce(function(b, p){ return Math.max(b, p.up === 0 ? p.k : 0); }, L.length ? .3 : .6), h = 1.22 * fs * k, by = top + h * .5 + fs * k * .35, up = 0; top += h; if (!L.length) return;
          var plainOne = L.length === 1 && !L[0].up && !L[0].o;
          t += '<text x="' + f1(X) + '" y="' + f1(by) + '" font-size="' + f1(fs * (plainOne ? L[0].k : 1)) + '" text-anchor="' + an + '" fill="' + c + '"' + (plainOne ? face(L[0]) : "") + (st.op < 1 ? ' opacity="' + st.op + '"' : "") + ">" + (plainOne ? xml(L[0].s) : L.map(function(p){ var dy = (up - p.up) * fs; up = p.up; return "<tspan" + (Math.abs(dy) > .05 ? ' dy="' + f1(dy) + '"' : "") + (p.k !== 1 ? ' font-size="' + f1(fs * p.k) + '"' : "") + face(p) + ">" + xml(p.s) + "</tspan>"; }).join("")) + "</text>";
        });
        out.push(rot ? '<g transform="rotate(' + f1(-rot) + " " + f1(x) + " " + f1(y) + ')">' + t + "</g>" : t);
        var hw = (wd || m.w) / 2, hh = m.h / 2; if (rot){ var ca = Math.abs(Math.cos(rot * D)), sa = Math.abs(Math.sin(rot * D)), q = hw * ca + hh * sa; hh = hw * sa + hh * ca; hw = q; } see(x - hw, y - hh); see(x + hw, y + hh); return m;
      }
      function face(p){ return (p.i ? ' font-style="italic" font-family="serif"' : "") + (p.b ? ' font-weight="700"' : "") + (p.m ? ' font-family="monospace"' : "") + (p.o ? ' text-decoration="overline"' : ""); }

      /* ---- a node: opts, name, text, the point it hangs on ---- */
      function putNode(st0, opts, name, text, p, slope, axis){
        var st = copy(st0), node = { shape: "rectangle" }; st.draw = null; st.fill = null; st.a0 = st.a1 = ""; st.dash = ""; st.round = 0; st.lw = st0.lw; st.txt = null; st.m = st0.m.slice();
        apply(st, st0.on["every node"] || [], node); apply(st, opts, node); if (name) node.name = name;
        if (node.at) p = inner(st0, node.at, axis); if (!p) p = at(st0, 0, 0); if (node.sh){ var v = vec(st0, node.sh[0], node.sh[1]); p = { x: p.x + v.x, y: p.y + v.y, n: p.n }; }
        var k = node.scale || 1, fs = FS * st.fs * k, f = { b: st.bold, i: st.ital, m: st.mono }, n = { x: p.x, y: p.y, shape: node.shape, rot: node.rot || 0, name: node.name };
        if (node.shape === "coordinate"){ n.w = n.h = 0; if (node.name) nodes[node.name] = n; return n; }
        if (node.part) return drawPart(st, node, n, text, fs, f);
        var words = String(text || "").trim(); if (node.tw) words = wrap(words, node.tw, fs, f); var L = tex(words, f), m = measure(L, fs), empty = !words;
        var ix = node.ix != null ? node.ix * k : 5, iy = node.iy != null ? node.iy * k : 4, tw = node.tw ? node.tw : m.w, w = Math.max((node.mw || 0) * k, tw + 2 * ix), h = Math.max((node.mh || 0) * k, (empty ? 0 : m.h) + 2 * iy);
        if (node.shape === "circle"){ w = h = Math.max(w > h && (node.mw || 0) * k >= w ? w : 0, (node.mw || 0) * k, (node.mh || 0) * k, Math.sqrt(tw * tw + (empty ? 0 : m.h * m.h * .7)) + 2 * Math.max(ix, iy) * (empty ? 1 : .8)); } else if (node.shape === "ellipse"){ w = Math.max((node.mw || 0) * k, tw * 1.32 + 2 * ix); h = Math.max((node.mh || 0) * k, m.h * 1.35 + 2 * iy); } else if (node.shape === "diamond"){ w = Math.max((node.mw || 0) * k, tw * 1.55 + m.h + 2 * ix); h = Math.max((node.mh || 0) * k, m.h * 1.9 + tw * .3 + 2 * iy); }
        else if (node.shape === "regular polygon"){ var sd = node.sides || 5, R1 = Math.max(w, h, Math.hypot(tw, m.h) + 2 * ix) / 2 / Math.cos(Math.PI / sd) * (sd === 3 ? 1.05 : 1); if (node.mw) R1 = Math.max(node.mw * k / 2, Math.hypot(tw, empty ? 0 : m.h) / 2 / Math.cos(Math.PI / sd)); w = h = 2 * R1; } else if (node.shape === "isosceles triangle"){ var a8 = Math.max(node.mh ? node.mh * k : 0, tw * 1.5 + m.h + ix), b8 = Math.max(node.mw ? node.mw * k : 0, m.h * 2 + tw * .7 + iy); w = a8; h = b8; if ((node.brot || 0) % 180){ w = b8; h = a8; } } else if (node.shape === "trapezium") w += h * .7; else if (node.shape === "cylinder"){ h += 12; }
        if (node.fit){ var fb = null; node.fit.replace(/\(([^)]*)\)/g, function(q, t){ var z = point(st0, t, axis), zw = z.n ? z.n.w / 2 : 0, zh = z.n ? z.n.h / 2 : 0; fb = fb || [1e9, 1e9, -1e9, -1e9]; fb = [Math.min(fb[0], z.x - zw), Math.min(fb[1], z.y - zh), Math.max(fb[2], z.x + zw), Math.max(fb[3], z.y + zh)]; return q; }); if (fb){ ix = node.ix != null ? node.ix : 9; iy = node.iy != null ? node.iy : 9; w = fb[2] - fb[0] + 2 * ix; h = fb[3] - fb[1] + 2 * iy; n.x = p.x = (fb[0] + fb[2]) / 2; n.y = p.y = (fb[1] + fb[3]) / 2; } }
        n.w = w; n.h = h; var hw = w / 2, hh = h / 2, away = 0;
        /* beside another node, or beside its point */
        if (node.auto && slope != null && !node.side && !node.anchor){ var g = slope + (node.auto === "left" ? -Math.PI / 2 : Math.PI / 2); node.side = [Math.cos(g), -Math.sin(g)]; node.free = true; }
        if (node.side){
          var s = node.side, dg = s[0] && s[1] && !node.free ? Math.SQRT1_2 : 1, of = node.of ? named(node.of) || stop("the node " + node.of + " is not there yet") : null, dd = node.dist ? String(node.dist).split(/\s+and\s+/) : null, dy = dd ? (calc(dd[0]).unit ? cm(dd[0]) : num(dd[0]) * (of ? 1 : 1 / 28.45)) * U : of ? st.ndy * U : 0, dx = dd && dd[1] ? cm(dd[1]) * U : dd ? dy : of ? st.nd * U : 0;
          if (dd && dd[1]) dg = 1;
          if (of && node.old){ n.x = of.x + s[0] * (dd ? dx : st.nd * U); n.y = of.y - s[1] * (dd ? dy : st.ndy * U); }
          else if (of){ n.x = of.x + (s[0] ? s[0] * (of.w / 2 + dx * dg + hw) : 0); n.y = of.y - (s[1] ? s[1] * (of.h / 2 + dy * dg + hh) : 0); }
          else { var bx = p.n ? p.n.w / 2 : 0, b1 = p.n ? p.n.h / 2 : 0; if (node.free){ away = 1; n.x = p.x + s[0] * (hw - ix * .4); n.y = p.y - s[1] * (hh - iy * .2); } else { n.x = p.x + s[0] * (hw + dx * dg + (p.n ? bx : 0)); n.y = p.y - s[1] * (hh + dy * dg + (p.n ? b1 : 0)); } }
        } else if (node.anchor && node.anchor !== "center"){ var q = anchorOf({ x: 0, y: 0, w: w, h: h, shape: node.shape, rot: n.rot }, node.anchor); n.x = p.x - q.x; n.y = p.y - q.y; }
        if (node.sloped && slope != null){ var sl = -slope / D; if (sl > 90) sl -= 180; if (sl <= -90) sl += 180; n.rot = sl; if (node.side && !node.of){ var u = slope; if (Math.cos(u) < 0) u += Math.PI; var up = node.side[1] || 1; n.x = p.x + Math.sin(u) * hh * up; n.y = p.y - Math.cos(u) * hh * up; } }
        /* its shape */
        if (st.draw || st.fill){
          var d; if (node.shape === "circle" || node.shape === "ellipse") d = "M" + f1(n.x - hw) + " " + f1(n.y) + "a" + f1(hw) + " " + f1(hh) + " 0 1 0 " + f1(w) + " 0a" + f1(hw) + " " + f1(hh) + " 0 1 0 " + f1(-w) + " 0Z";
          else if (node.shape === "regular polygon"){ var sn = node.sides || 5, r0 = (node.brot || 0) * D; d = ""; for (var v8 = 0; v8 < sn; v8++){ var g8 = Math.PI / 2 + r0 + (sn % 2 ? 0 : Math.PI / sn) + v8 * 2 * Math.PI / sn; d += (v8 ? "L" : "M") + f1(n.x + Math.cos(g8) * hw) + " " + f1(n.y - Math.sin(g8) * hw); } d += "Z"; }
          else if (node.shape === "isosceles triangle"){ var t8 = ((((node.brot || 0) % 360) + 360) % 360), T8 = t8 === 90 ? [[0, -1], [1, 1], [-1, 1]] : t8 === 180 ? [[-1, 0], [1, -1], [1, 1]] : t8 === 270 ? [[0, 1], [1, -1], [-1, -1]] : [[1, 0], [-1, 1], [-1, -1]]; d = T8.map(function(q, i){ return (i ? "L" : "M") + f1(n.x + q[0] * hw) + " " + f1(n.y + q[1] * hh); }).join("") + "Z"; }
          else if (node.shape === "trapezium") d = "M" + f1(n.x - hw + h * .35) + " " + f1(n.y - hh) + "L" + f1(n.x + hw - h * .35) + " " + f1(n.y - hh) + "L" + f1(n.x + hw) + " " + f1(n.y + hh) + "L" + f1(n.x - hw) + " " + f1(n.y + hh) + "Z";
          else if (node.shape === "cylinder") d = "M" + f1(n.x - hw) + " " + f1(n.y - hh + 6) + "v" + f1(h - 12) + "a" + f1(hw) + " 6 0 0 0 " + f1(w) + " 0v" + f1(12 - h) + "a" + f1(hw) + " 6 0 0 0 " + f1(-w) + " 0a" + f1(hw) + " 6 0 0 0 " + f1(w) + " 0";
          else if (node.shape === "diamond") d = "M" + f1(n.x - hw) + " " + f1(n.y) + "L" + f1(n.x) + " " + f1(n.y - hh) + "L" + f1(n.x + hw) + " " + f1(n.y) + "L" + f1(n.x) + " " + f1(n.y + hh) + "Z";
          else { var r = Math.min(st.round, hw, hh); d = r ? "M" + f1(n.x - hw + r) + " " + f1(n.y - hh) + "h" + f1(w - 2 * r) + "a" + f1(r) + " " + f1(r) + " 0 0 1 " + f1(r) + " " + f1(r) + "v" + f1(h - 2 * r) + "a" + f1(r) + " " + f1(r) + " 0 0 1 " + f1(-r) + " " + f1(r) + "h" + f1(2 * r - w) + "a" + f1(r) + " " + f1(r) + " 0 0 1 " + f1(-r) + " " + f1(-r) + "v" + f1(2 * r - h) + "a" + f1(r) + " " + f1(r) + " 0 0 1 " + f1(r) + " " + f1(-r) + "Z" : "M" + f1(n.x - hw) + " " + f1(n.y - hh) + "h" + f1(w) + "v" + f1(h) + "h" + f1(-w) + "Z"; }
          shape(st, d, n.rot ? ' transform="rotate(' + f1(-n.rot) + " " + f1(n.x) + " " + f1(n.y) + ')"' : ""); see(n.x - hw, n.y - hh, 1); see(n.x + hw, n.y + hh, 1);
        } else if (!empty && slope != null && !node.side && !node.anchor && !node.sloped) out.push('<rect x="' + f1(n.x - m.w / 2 - 2) + '" y="' + f1(n.y - m.h / 2) + '" width="' + f1(m.w + 4) + '" height="' + f1(m.h) + '" fill="#fff" fill-opacity=".85"/>');   /* on a line: the line does not run through the words */
        if (!empty) say(st, L, n.x, n.y, fs, node.align && node.align !== "center" && (node.tw || L.length > 1) ? (/right/.test(node.align) ? "right" : /left|just/.test(node.align) ? "left" : "") : node.tw && !node.align ? "left" : "", n.rot, node.tw || 0); else see(n.x, n.y);
        if (node.name) nodes[node.name] = n;
        (node.labels || []).forEach(function(l){ var t = l[0], o = [], side = "above", mm; if (t.charAt(0) === "["){ var e = close(t, 0); o = options(t.slice(1, e)); t = t.slice(e + 1); } if ((mm = /^\s*(above left|above right|below left|below right|above|below|left|right|center|-?[\d.]+)\s*:\s*([\s\S]*)$/.exec(t))){ side = mm[1]; t = mm[2]; } var ls = copy(st0); ls.fs = st.fs; if (side === "center") putNode(ls, o, "", bare(t), { x: n.x, y: n.y }); else if (/^-?[\d.]/.test(side)){ var a = Number(side) * D, bp = border(n, { x: n.x + Math.cos(a) * 1000, y: n.y - Math.sin(a) * 1000 }); putNode(ls, o.concat([[Math.abs(Math.cos(a)) > .92 ? (Math.cos(a) > 0 ? "right" : "left") : (Math.sin(a) > 0 ? "above" : "below") + (Math.abs(Math.cos(a)) < .38 ? "" : Math.cos(a) > 0 ? " right" : " left"), null]]), "", bare(t), bp); } else putNode(ls, o.concat([[side, null]]), "", bare(t), { x: n.x, y: n.y, n: n }); });
        return n;
      }

      /* ---- circuits: two-legged parts on a line (to[R=$R_1$]) and parts that are nodes (op amp, npn ...) ---- */
      var LEG = { R: "R", resistor: "R", "american resistor": "R", "european resistor": "box", generic: "box", vR: "vR", "variable resistor": "vR", pR: "pR", potentiometer: "pR", phR: "phR", photoresistor: "phR", thR: "vR", thermistor: "vR", C: "C", capacitor: "C", eC: "eC", ecapacitor: "eC", pC: "eC", "polar capacitor": "eC", vC: "vC", "variable capacitor": "vC",
        L: "L", inductor: "L", "american inductor": "L", "cute inductor": "L", "european inductor": "L", vL: "L", D: "D", "D*": "D*", "Do": "D", diode: "D", "empty diode": "D", "full diode": "D*", led: "led", leD: "led", "leD*": "led", "empty led": "led", "full led": "led", pD: "pD", "pD*": "pD", photodiode: "pD", "empty photodiode": "pD", "full photodiode": "pD", zD: "zD", "zD*": "zD", "zener diode": "zD", "Zener diode": "zD", sD: "sD", "Schottky diode": "sD",
        V: "V", vsource: "V", "voltage source": "V", "american voltage source": "V", vsourceam: "V", "european voltage source": "V", sV: "sV", vsourcesin: "sV", "sinusoidal voltage source": "sV", "sinusoidal current source": "sV", sI: "sV", "square voltage source": "qV", sqV: "qV", I: "I", isource: "I", "current source": "I", "american current source": "I", isourceam: "I", "european current source": "I", cV: "cV", "controlled voltage source": "cV", "american controlled voltage source": "cV", cvsource: "cV", cI: "cI", "controlled current source": "cI", "american controlled current source": "cI", cisource: "cI",
        battery: "bat", battery1: "bat1", battery2: "bat1", short: "short", open: "open", switch: "sw", "closing switch": "sw", "opening switch": "sw", nos: "sw", spst: "sw", ncs: "swc", "push button": "sw", ammeter: "A", voltmeter: "Vm", ohmmeter: "Om", smeter: "A", rmeter: "A", lamp: "lamp", bulb: "lamp", fuse: "fuse", afuse: "fuse", crystal: "PZ", piezoelectric: "PZ", PZ: "PZ", cute: null };
      var HALF = { R: 17, vR: 17, pR: 17, phR: 17, box: 17, fuse: 15, C: 3, eC: 3, vC: 3, L: 20, D: 8, "D*": 8, led: 8, pD: 8, zD: 8, sD: 8, V: 13, sV: 13, qV: 13, I: 13, cV: 15, cI: 15, bat: 9, bat1: 3, sw: 13, swc: 13, A: 13, Vm: 13, Om: 13, lamp: 11, PZ: 7, short: 0, open: 0 };
      var TALL = { R: 7, vR: 12, pR: 13, phR: 16, box: 7, fuse: 6, C: 11, eC: 11, vC: 12, L: 8, D: 8, "D*": 8, led: 17, pD: 17, zD: 9, sD: 9, V: 13, sV: 13, qV: 13, I: 13, cV: 15, cI: 15, bat: 11, bat1: 11, sw: 9, swc: 9, A: 13, Vm: 13, Om: 13, lamp: 11, PZ: 11, short: 0, open: 0 };
      function mapD(q, d){ return d.replace(/(-?[\d.]+)[ ,](-?[\d.]+)/g, function(m, x, y){ var p = q(Number(x), Number(y)); return f1(p.x) + " " + f1(p.y); }); }
      function bipole(st, kind, a, b, opts){
        var dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, ca = dx / l, sa = dy / l, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, g = 1, has = {}, labels = [], mirror = 1, dir = 1, o0 = "", o1 = "", hidden = kind === "open";
        opts.forEach(function(o){ var k = o[0], v = o[1], m; if (k === "mirror") mirror = -1; else if (k === "invert") dir = -1; else if ((m = /^([*o]?)-([*o]?)$/.exec(k))){ o0 = m[1]; o1 = m[2]; } else if (LEG[k] && v != null) labels.push(["l", 1, v]); else if ((m = /^(l|a|v|i|label|f)([<>^_]*)$/.exec(k)) && v != null) labels.push([m[1] === "label" ? "l" : m[1] === "f" ? "i" : m[1], /_/.test(m[2]) ? -1 : 1, v, /</.test(m[2]) ? -1 : 1, /[\^_]/.test(m[2]), />$|<$/.test(m[2])]); else if (k === "name" || k === "n") has.name = v; });
        var h = HALF[kind], q = function(x, y){ x *= dir * g; y *= mirror * g; return { x: mx + x * ca + y * sa, y: my + x * sa - y * ca }; }, s = copy(st); if (l < 2 * h + 6) g = l / (2 * h + 6);
        s.draw = s.draw || "col"; s.fill = null; s.dash = ""; s.round = 0; s.a0 = s.a1 = ""; var P = function(d, fill, w){ var z = copy(s); z.fill = fill || null; if (w) z.lw = w; shape(z, mapD(q, d)); }, C = function(x, y, r, fill){ var p = q(x, y); out.push('<circle cx="' + f1(p.x) + '" cy="' + f1(p.y) + '" r="' + f1(r * g) + '" fill="' + (fill || "none") + '" ' + stroke(s) + "/>"); }, T = function(t, x, y, k){ var p = q(x, y), z = copy(st); z.fill = null; say(z, tex(t, {}), p.x, p.y, FS * (k || .9)); };
        var end = function(x, y, X, Y){ var p = q(X, Y), r = q(x, y); tip(s, "arrow", p, Math.atan2(p.y - r.y, p.x - r.x), .6); };
        if (!hidden){ var i0 = q(-h, 0), i1 = q(h, 0), near = dir > 0 ? [i0, i1] : [i1, i0]; if (h) shape(s, "M" + f1(a.x) + " " + f1(a.y) + "L" + f1(near[0].x) + " " + f1(near[0].y) + "M" + f1(near[1].x) + " " + f1(near[1].y) + "L" + f1(b.x) + " " + f1(b.y)); else shape(s, "M" + f1(a.x) + " " + f1(a.y) + "L" + f1(b.x) + " " + f1(b.y)); }
        if (kind === "R" && ctk.european) kind = "box";
        var PLUS = "M-10 0L-4 0M-7 -3L-7 3M7 -3L7 3";                    /* plus stands where the line begins, as circuitikz has it */
        var zig = "M-17 0L-14.2 7L-8.5 -7L-2.8 7L2.8 -7L8.5 7L14.2 -7L17 0", arrowIn = function(k){ [[-9, 0], [-2, 0]].forEach(function(z){ var x = z[0]; if (k > 0){ P("M" + (x + 4) + " 9L" + (x + 11) + " 17"); end(x + 4, 9, x + 11, 17); } else { P("M" + (x + 3) + " 18L" + (x + 9) + " 10"); end(x + 3, 18, x + 9, 10); } }); };
        if (kind === "R") P(zig); else if (kind === "vR"){ if (ctk.european) P("M-17 -6L17 -6L17 6L-17 6Z"); else P(zig); P("M-11 -11L11 11"); end(-11, -11, 11, 11); } else if (kind === "pR"){ if (ctk.european) P("M-17 -6L17 -6L17 6L-17 6Z"); else P(zig); P("M0 20L0 9"); end(0, 20, 0, 8); } else if (kind === "box") P("M-17 -6L17 -6L17 6L-17 6Z", "#fff"); else if (kind === "phR"){ P("M-17 -6L17 -6L17 6L-17 6Z", "#fff"); arrowIn(-1); }
        else if (kind === "fuse") P("M-15 -5L15 -5L15 5L-15 5ZM-15 0L15 0"); else if (kind === "C") P("M-3 -11L-3 11M3 -11L3 11", null, 1); else if (kind === "eC"){ P("M-3 -11L-3 11M7 -11C2 -5 2 5 7 11", null, 1); T("$+$", -10, 8, .7); } else if (kind === "vC"){ P("M-3 -11L-3 11M3 -11L3 11", null, 1); P("M-11 -11L11 11"); end(-11, -11, 11, 11); }
        else if (kind === "L") P("M-20 0C-20 12 -10 12 -10 0C-10 12 0 12 0 0C0 12 10 12 10 0C10 12 20 12 20 0"); else if (/^(D|D\*|led|pD|zD|sD)$/.test(kind)){ P("M-8 -8L8 0L-8 8Z", kind === "D*" ? "col" : "#fff"); P(kind === "zD" ? "M4 -11L8 -8L8 8L12 11" : kind === "sD" ? "M11 -5L11 -8L8 -8L8 8L5 8L5 5" : "M8 -8L8 8"); if (kind === "led") arrowIn(1); if (kind === "pD") arrowIn(-1); }
        else if (/^(V|sV|qV|I|A|Vm|Om|lamp)$/.test(kind)){ C(0, 0, kind === "lamp" ? 11 : 13, "#fff"); if (kind === "V"){ P(PLUS); } else if (kind === "I"){ P("M-8 0L4 0"); end(-8, 0, 8.5, 0); } else if (kind === "lamp") P("M-7.8 -7.8L7.8 7.8M-7.8 7.8L7.8 -7.8"); else if (kind === "sV"){ var c0 = { x: mx, y: my }; out.push('<path d="M' + f1(c0.x - 8 * g) + " " + f1(c0.y) + "c" + f1(2.7 * g) + " " + f1(-9 * g) + " " + f1(5.3 * g) + " " + f1(-9 * g) + " " + f1(8 * g) + " 0s" + f1(5.3 * g) + " " + f1(9 * g) + " " + f1(8 * g) + ' 0" fill="none" ' + stroke(s) + "/>"); } else if (kind === "qV"){ out.push('<path d="M' + f1(mx - 8 * g) + " " + f1(my) + "v" + f1(-5 * g) + "h" + f1(8 * g) + "v" + f1(10 * g) + "h" + f1(8 * g) + "v" + f1(-5 * g) + '" fill="none" ' + stroke(s) + "/>"); } else T(kind === "A" ? "A" : kind === "Vm" ? "V" : "$\\Omega$", 0, 0); }
        else if (kind === "cV" || kind === "cI"){ P("M-15 0L0 -15L15 0L0 15Z", "#fff"); if (kind === "cV") P(PLUS); else { P("M-9 0L4 0"); end(-9, 0, 9, 0); } }
        else if (kind === "bat1") P("M-3 -11L-3 11M3 -6L3 6", null, 1); else if (kind === "bat") P("M-9 -11L-9 11M-3 -6L-3 6M3 -11L3 11M9 -6L9 6", null, 1); else if (kind === "sw"){ P("M-13 0L11 9"); C(-13, 0, 1.8, "#fff"); C(13, 0, 1.8, "#fff"); } else if (kind === "swc"){ P("M-13 0L13 0"); C(-13, 0, 1.8, "#fff"); C(13, 0, 1.8, "#fff"); }
        else if (kind === "PZ") P("M-7 -10L-7 10M7 -10L7 10M-3.5 -11L3.5 -11L3.5 11L-3.5 11Z");
        see(mx, my, TALL[kind] * g + 2); see(a.x, a.y, 2); see(b.x, b.y, 2);
        [[o0, a], [o1, b]].forEach(function(z){ if (z[0]) out.push('<circle cx="' + f1(z[1].x) + '" cy="' + f1(z[1].y) + '" r="' + (z[0] === "*" ? 2.7 : 3.2) + '" fill="' + (z[0] === "*" ? paint(s, s.draw) : "#fff") + '" ' + stroke(s) + "/>"); });
        var beside = function(t, side, x, y, off, z){ var L = tex(t, {}), fs = FS * st.fs, m = measure(L, fs), nx = sa * side, ny = -ca * side, d = off + Math.abs(nx) * m.w / 2 + Math.abs(ny) * m.h / 2; say(z, L, x + nx * d, y + ny * d, fs); };
        labels.forEach(function(L){
          var z = copy(st); z.fill = null; var side = L[1], t = bare(L[2]).replace(/^(.*)<(.*)>$/, function(m, x, u){ return x + "\\," + u.replace(/\\(\w+)/g, function(n, w){ return UNIT[w] != null ? UNIT[w] : n; }); });
          if (L[0] === "l") beside(t, side, mx, my, TALL[kind] * g + 4, z);
          else if (L[0] === "a") beside(t, L[4] ? side : -1, mx, my, TALL[kind] * g + 4, z);
          else if (L[0] === "v"){ side = L[4] ? side : -1; if (kind === "open" ? !L[4] : false) side = 1; var off = kind === "open" ? 0 : TALL[kind] * g + 4, e = Math.max(h * g + 5, 15); if (kind === "open"){ var w = Math.min(l / 2 - 8, 40); say(z, tex("$" + (L[3] > 0 ? "+" : "-") + "$", {}), mx - ca * w, my - sa * w, FS); say(z, tex("$" + (L[3] > 0 ? "-" : "+") + "$", {}), mx + ca * w, my + sa * w, FS); say(z, tex(t, {}), mx, my, FS * st.fs); } else { beside(t, side, mx, my, off, z); beside("$" + (L[3] > 0 ? "+" : "-") + "$", side, mx - ca * e, my - sa * e, 3, z); beside("$" + (L[3] > 0 ? "-" : "+") + "$", side, mx + ca * e, my + sa * e, 3, z); } }
          else if (L[0] === "i"){ var p = kind === "short" ? .5 : (l / 2 + h * g + (l / 2 - h * g) * .55) / l, x = a.x + dx * p, y = a.y + dy * p, r = L[3] > 0 ? 1 : -1; tip(s, "arrow", { x: x + ca * r * 4, y: y + sa * r * 4 }, Math.atan2(sa * r, ca * r), .7); beside(t, side, x, y, 6, z); }
        });
        if (has.name) nodes[has.name] = { x: mx, y: my, w: 2 * h * g, h: 2 * TALL[kind] * g, shape: "rectangle", rot: 0 };
      }
      var PART = { "op amp": 1, "en amp": 1, "fd op amp": 1, npn: 1, pnp: 1, nmos: 1, pmos: 1, nigfete: 1, pigfete: 1, njfet: 1, ground: 1, rground: 1, sground: 1, tlground: 1, cground: 1, nground: 1, vcc: 1, vdd: 1, vee: 1, vss: 1, circ: 1, ocirc: 1, adder: 1, mixer: 1, "plain amp": 1, buffer: 1 };
      function part(k){ return PART[k] || /^(american |european |ieeestd )?(and|or|nand|nor|xor|xnor|not|buffer) port$/.test(k); }
      function drawPart(st, node, n, text, fs, f){
        if (node.anchor && !node.tried){ node.tried = true; var b0 = { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1 }, l0 = out.length, nm = node.name; node.name = ""; var tr = drawPart(st, node, { x: n.x, y: n.y, rot: n.rot }, "", fs, f), pa = tr.pins[node.anchor] || (node.anchor === "center" ? null : anchorOf(tr, node.anchor)); out.length = l0; box = b0; node.name = nm; if (pa){ n.x += n.x - pa.x; n.y += n.y - pa.y; } }
        var k = node.part, g = node.scale || 1, xs = node.xs || 1, ys = node.ys || 1, s = copy(st), r = -(node.rot || 0) * D, cr = Math.cos(r), sr = Math.sin(r); s.draw = "col"; s.fill = null; s.lw = st.lw; s.round = 0; s.dash = "";
        var cx = n.x, cy = n.y, q = function(x, y){ x *= g * xs; y *= g * ys; return { x: cx + x * cr - y * sr, y: cy + x * sr + y * cr }; }, P = function(d, fill, w){ var z = copy(s); z.fill = fill || null; if (w) z.lw = w; shape(z, mapD(q, d)); (d.match(/-?[\d.]+[ ,]-?[\d.]+/g) || []).forEach(function(p){ p = p.split(/[ ,]/); p = q(Number(p[0]), Number(p[1])); see(p.x, p.y, 1); }); }, C = function(x, y, rr, fill){ var p = q(x, y); out.push('<circle cx="' + f1(p.x) + '" cy="' + f1(p.y) + '" r="' + f1(rr * g) + '" fill="' + (fill || "none") + '" ' + stroke(s) + "/>"); see(p.x, p.y, rr * g + 1); }, T = function(t, x, y, kk){ var p = q(x, y), z = copy(st); z.fill = null; say(z, tex(t, f), p.x, p.y, fs * (kk || 1)); }, end = function(x, y, X, Y){ var p = q(X, Y), o = q(x, y); tip(s, "arrow", p, Math.atan2(p.y - o.y, p.x - o.x), .6); };
        var pins = {}, w = 40, h = 40, m = /^(?:american |european |ieeestd )?(and|or|nand|nor|xor|xnor|not|buffer) port$/.exec(k);
        if (k === "op amp" || k === "en amp" || k === "fd op amp" || k === "plain amp" || k === "buffer"){
          pins = { "+": [-47.6, 19.6], "-": [-47.6, -19.6], out: [47.6, 0], up: [0, -20], down: [0, 20], "in": [-47.6, 0], left: [-30, 0], right: [34, 0] }; var up = node.noinv ? -1 : 1; if (up < 0){ pins["+"] = [-47.6, -19.6]; pins["-"] = [-47.6, 19.6]; }
          P("M-30 -36L34 0L-30 36Z", "#fff"); if (k === "plain amp" || k === "buffer") P("M-47.6 0L-30 0M34 0L47.6 0"); else { P("M-47.6 -19.6L-30 -19.6M-47.6 19.6L-30 19.6M34 0L47.6 0"); P("M-26 " + (-19.6 * up) + "L-19 " + (-19.6 * up) + "M-26 " + 19.6 * up + "L-19 " + 19.6 * up + "M-22.5 " + (19.6 * up - 3.5) + "L-22.5 " + (19.6 * up + 3.5)); } if (String(text || "").trim()) T(text, -4, 0); w = 64; h = 72;
        } else if (k === "npn" || k === "pnp"){
          pins = k === "npn" ? { B: [-33.6, 0], C: [0, -30.8], E: [0, 30.8] } : { B: [-33.6, 0], E: [0, -30.8], C: [0, 30.8] }; pins.base = pins.B; pins.collector = pins.C; pins.emitter = pins.E; P("M-33.6 0L-14 0M-14 -7L0 -16L0 -30.8M-14 7L0 16L0 30.8"); P("M-14 -13L-14 13", null, 1.2); if (k === "npn") end(-14, 7, -1, 15.4); else end(0, -16, -11, -9); if (String(text || "").trim()) T(text, 14, 0);
        } else if (/^(nmos|pmos|nigfete|pigfete|njfet)$/.test(k)){
          var N = k.charAt(0) === "n"; pins = N ? { G: [-39.2, 0], D: [0, -30.8], S: [0, 30.8] } : { G: [-39.2, 0], S: [0, -30.8], D: [0, 30.8] }; pins.B = pins.bulk = [0, 0]; pins.gate = pins.G; pins.drain = pins.D; pins.source = pins.S; P("M-39.2 0L-17 0M-11 -10L0 -10L0 -30.8M-11 10L0 10L0 30.8"); P("M-17 -11L-17 11M-11 -14L-11 14", null, 1); if (N) end(-11, 10, -1, 10); else end(0, -10, -10, -10); if (String(text || "").trim()) T(text, 14, 0);
        } else if (/ground$/.test(k)){ if (k === "rground") P("M0 0L0 10M-11 10L11 10", null, .8); else if (k === "sground") P("M0 0L0 9M-10 9L10 9L0 20Z"); else P("M0 0L0 10M-12 10L12 10M-8 14.5L8 14.5M-4 19L4 19"); w = h = 0; if (String(text || "").trim()) T(text, 0, 30);
        } else if (/^v(cc|dd|ee|ss)$/.test(k)){ var uu = /cc|dd/.test(k) ? -1 : 1; P("M0 0L0 " + 12 * uu + "M-5 " + 7 * uu + "L0 " + 12 * uu + "L5 " + 7 * uu); w = h = 0; if (String(text || "").trim()) T(text, 0, 22 * uu);
        } else if (k === "circ" || k === "ocirc"){ C(0, 0, k === "circ" ? 2.7 : 3.2, k === "circ" ? s.col : "#fff"); w = h = 5; }
        else if (k === "adder" || k === "mixer"){ C(0, 0, 14, "#fff"); if (k === "adder") P("M-7 0L7 0M0 -7L0 7"); else P("M-6 -6L6 6M-6 6L6 -6"); w = h = 28; n.shape = "circle"; }
        else if (m){
          var t = m[1], inv = /^n/.test(t) || t === "xnor", one = t === "not" || t === "buffer", e = 18; pins = one ? { "in": [-40, 0], "in 1": [-40, 0], out: [40, 0] } : { "in 1": [-40, -11], "in 2": [-40, 11], out: [40, 0] };
          if (one) P("M-16 -16L16 0L-16 16Z", "#fff"), e = 16; else if (/and/.test(t)) P("M-20 -18L0 -18C24 -18 24 18 0 18L-20 18Z", "#fff"); else { P("M-20 -18C-12 -6 -12 6 -20 18C0 18 12 12 18 0C12 -12 0 -18 -20 -18Z", "#fff"); if (/^x/.test(t)) P("M-26 -18C-18 -6 -18 6 -26 18"); }
          if (inv){ C(e + 3.4, 0, 3.4, "#fff"); e += 6.8; } P("M" + e + " 0L40 0" + (one ? "M-40 0L-16 0" : /and/.test(t) ? "M-40 -11L-20 -11M-40 11L-20 11" : "M-40 -11L-16 -11M-40 11L-16 11")); if (String(text || "").trim()) T(text, 0, -28); w = 40; h = 36;
        }
        n.w = w * g; n.h = h * g; n.pins = {}; n.free = !w;
        Object.keys(pins).forEach(function(z){ n.pins[z] = q(pins[z][0], pins[z][1]); see(n.pins[z].x, n.pins[z].y, 1); });
        if (node.name) nodes[node.name] = n; return n;
      }
      /* ---- a path ---- */
      function run(st0, cmd, kind, axis){
        var st = copy(st0), i = 0, segs = [], cur = null, base0 = null, pen = false, last = null, wait = [], later = [], op = "", home = null, m;
        if (/draw/.test(kind)) st.draw = "col"; if (/fill/.test(kind)) st.fill = "col"; if (kind === "shade" || kind === "shadedraw") st.fill = "col"; apply(st, st0.on["every path"] || []);
        function sp(){ while (i < cmd.length && /\s/.test(cmd.charAt(i))) i++; }
        function draws(f){ var l0 = out.length; f(); later = later.concat(out.splice(l0)); }          /* on the paper after the line, known at once: (Q.C) may stand in the same path */
        function take(re){ sp(); var r = re.exec(cmd.slice(i)); if (r && r.index === 0){ i += r[0].length; return r; } return null; }
        function group(){ sp(); var j = close(cmd, i), t = cmd.slice(i + 1, j); i = j + 1; return t; }
        function opts(){ sp(); return cmd.charAt(i) === "[" ? options(group()) : []; }
        function here(){ return cur || at(st, 0, 0); }
        function coord(){                                                     /* a place, also + and ++ ; null if none stands here */
          var rel = take(/^\+\+?(?=\s*\()/); sp(); if (cmd.charAt(i) !== "(") return null; var t = group(), p;
          if (rel){ var b = base0 || here(), v = xy(st, t); if (!v) stop("(" + t + ") after + is not a distance"); if (axis){ p = axis.off(b, axis.val(split(t, ",")[0], 0), axis.val(split(t, ",")[1], 1)); } else { v = vec(st, v[0], v[1]); p = { x: b.x + v.x, y: b.y + v.y }; } if (rel[0] === "++") base0 = p; return p; }
          p = point(st, t, axis); base0 = p; return p;
        }
        function go(p){ if (p.n && p.n.shape === "coordinate") p.n = null; cur = p; pen = false; if (!home) home = p; }
        function begin(a){ if (!pen){ segs.push(["M", a.x, a.y]); home = a; } }
        function toLine(p){ if (p.n && p.n.shape === "coordinate") p.n = null; var c = here(), a = c.n ? border(c.n, p) : c, b = p.n ? border(p.n, c) : p; begin(a); segs.push(["L", b.x, b.y]); last = { a: a, b: b }; cur = p; pen = !p.n; }
        function toCorner(p, up){ if (p.n && p.n.shape === "coordinate") p.n = null; var c = here(), k = up ? { x: c.x, y: p.y } : { x: p.x, y: c.y }, a = c.n ? border(c.n, Math.hypot(k.x - c.x, k.y - c.y) > 1 ? k : p) : c, b = p.n ? border(p.n, Math.hypot(k.x - p.x, k.y - p.y) > 1 ? k : c) : p; k = up ? { x: a.x, y: b.y } : { x: b.x, y: a.y }; begin(a); segs.push(["L", k.x, k.y], ["L", b.x, b.y]); last = { a: a, k: k, b: b }; cur = p; pen = !p.n; }
        function toCurve(p, c1, c2, a, b){ a = a || (cur.n ? border(cur.n, c1) : cur); b = b || (p.n ? border(p.n, c2) : p); begin(a); segs.push(["C", c1.x, c1.y, c2.x, c2.y, b.x, b.y]); last = { a: a, c1: c1, c2: c2, b: b }; cur = p; pen = !p.n; }
        function spot(t){ var l = last; if (!l) return { x: here().x, y: here().y, s: 0 }; if (l.k){ var f = t < .5 ? [l.a, l.k, t * 2] : [l.k, l.b, t * 2 - 1]; return { x: f[0].x + (f[1].x - f[0].x) * f[2], y: f[0].y + (f[1].y - f[0].y) * f[2], s: Math.atan2(f[1].y - f[0].y, f[1].x - f[0].x) }; }
          if (l.c1){ var u = 1 - t, x = u * u * u * l.a.x + 3 * u * u * t * l.c1.x + 3 * u * t * t * l.c2.x + t * t * t * l.b.x, y = u * u * u * l.a.y + 3 * u * u * t * l.c1.y + 3 * u * t * t * l.c2.y + t * t * t * l.b.y, dx = u * u * (l.c1.x - l.a.x) + 2 * u * t * (l.c2.x - l.c1.x) + t * t * (l.b.x - l.c2.x), dy = u * u * (l.c1.y - l.a.y) + 2 * u * t * (l.c2.y - l.c1.y) + t * t * (l.b.y - l.c2.y); return { x: x, y: y, s: Math.atan2(dy, dx) }; }
          return { x: l.a.x + (l.b.x - l.a.x) * t, y: l.a.y + (l.b.y - l.a.y) * t, s: Math.atan2(l.b.y - l.a.y, l.b.x - l.a.x) }; }
        function readNode(coordOnly){ var o = [], name = "", where = null, text = "", t; for (;;){ sp(); var c = cmd.charAt(i); if (c === "[") o = o.concat(options(group())); else if (c === "(") name = group().trim(); else if (take(/^at\b/)){ sp(); where = "(" + group() + ")"; } else if (!coordOnly && c === "{"){ text = group(); break; } else break; } if (where) o.push(["at", where]); if (coordOnly) o.unshift(["coordinate", null]); return { o: o, name: name, text: text }; }
        function posIn(o, s){ var p = null; o.forEach(function(x){ if (POS[x[0]] != null) p = POS[x[0]]; else if (x[0] === "pos") p = num(x[1]); else if (s && styles[x[0]] != null && p == null) p = posIn(options(styles[x[0]]), s); }); return p; }
        function place(n, onLine){ var t = posIn(n.o, true); if (t == null && onLine) t = .5; var s = t == null || !last ? null : spot(t), z = copy(st); z.fs = st0.fs; var p = s ? { x: s.x, y: s.y } : { x: here().x, y: here().y }; draws(function(){ putNode(z, n.o, n.name, n.text, p, s ? s.s : null, axis); }); }
        function arrive(){ var w = wait; wait = []; w.forEach(function(n){ place(n, true); }); }
        function wayTo(p, o){                                                  /* to[...] and edge[...]: straight, bent, or a part of a circuit */
          var bend = null, oa = null, ia = null, loose = 1, part2 = null, loop = null; o.forEach(function(x){ var k = x[0], v = x[1]; if (k === "bend left") bend = v == null ? 30 : num(v); else if (k === "bend right") bend = -(v == null ? 30 : num(v)); else if (k === "bend angle") bend = num(v); else if (k === "out") oa = num(v); else if (k === "in") ia = num(v); else if (k === "looseness") loose = num(v); else if (/^loop( (above|below|left|right))?$/.test(k)) loop = (k.split(" ")[1] || "above"); else if (Object.prototype.hasOwnProperty.call(LEG, k) && LEG[k]) part2 = LEG[k]; else if (k === "relative" || k === "min distance" || k === "distance") return; });
          if (part2){ var c = here(), a = c.n ? border(c.n, p) : c, b = p.n ? border(p.n, c) : p; draws(function(){ bipole(copy(st), part2, a, b, o); }); last = { a: a, b: b }; cur = p; pen = false; if (!home) home = a; return; }
          if (loop){ var L = { above: [115, 65], below: [295, 245], left: [205, 155], right: [25, -25] }[loop], nn = here().n || { x: here().x, y: here().y, w: 1, h: 1, shape: "coordinate" }, e = function(g){ return border(nn, { x: nn.x + Math.cos(g * D) * 1e3, y: nn.y - Math.sin(g * D) * 1e3 }); }, A = e(L[0]), B = e(L[1]), d = 34; pen = false; toCurve({ x: nn.x, y: nn.y, n: nn }, { x: A.x + Math.cos(L[0] * D) * d, y: A.y - Math.sin(L[0] * D) * d }, { x: B.x + Math.cos(L[1] * D) * d, y: B.y - Math.sin(L[1] * D) * d }, A, B); return; }
          if (bend == null && oa == null && ia == null) return toLine(p);
          var q = here(), th = Math.atan2(q.y - p.y, p.x - q.x) / D; if (bend != null){ oa = th + bend; ia = th + 180 - bend; } if (oa == null) oa = th; if (ia == null) ia = th + 180;
          var far = function(g, z){ return { x: z.x + Math.cos(g * D) * 1e3, y: z.y - Math.sin(g * D) * 1e3 }; }, a1 = q.n ? border(q.n, far(oa, q)) : q, b1 = p.n ? border(p.n, far(ia, p)) : p, r = Math.hypot(b1.x - a1.x, b1.y - a1.y) * .3915 * loose;
          toCurve(p, { x: a1.x + Math.cos(oa * D) * r, y: a1.y - Math.sin(oa * D) * r }, { x: b1.x + Math.cos(ia * D) * r, y: b1.y - Math.sin(ia * D) * r }, a1, b1);
        }
        function round4(c, rx, ry){ var k = .5523, P = function(x, y){ var v = vec(st, x * rx, y * ry); return [c.x + v.x, c.y + v.y]; }, a = P(1, 0); segs.push(["M", a[0], a[1]], ["C"].concat(P(1, k), P(k, 1), P(0, 1)), ["C"].concat(P(-k, 1), P(-1, k), P(-1, 0)), ["C"].concat(P(-1, -k), P(-k, -1), P(0, -1)), ["C"].concat(P(k, -1), P(1, -k), P(1, 0)), ["Z"]); pen = false; }
        function len(t, y){ var c = calc(t), v = c({}); if (c.unit) return v; return v * (y ? Math.hypot(st.uy[0], st.uy[1]) : Math.hypot(st.ux[0], st.ux[1])); }
        for (;;){
          sp(); if (i >= cmd.length) break; if (++steps > 60000) stop("the drawing is too long"); var c = cmd.charAt(i);
          if (c === "["){ apply(st, options(group())); continue; }
          if (c === "(" || (c === "+" && /^\+\+?\s*\(/.test(cmd.slice(i)))){
            var p = coord(); if (!op) go(p); else { if (op === "--") toLine(p); else if (op === "-|") toCorner(p, false); else if (op === "|-") toCorner(p, true); op = ""; arrive(); } continue;
          }
          if (take(/^cycle\b/)){ if (op === "-|" || op === "|-") toCorner(home, op === "|-"); if (segs.length) segs.push(["Z"]); if (home) cur = home; last = last && { a: last.b, b: home }; pen = false; op = ""; arrive(); continue; }
          if ((m = take(/^(--|-\||\|-)/))){ op = m[1]; continue; }
          if (take(/^\.\.\s*controls\b/)){ var c1 = coord(), c2 = take(/^and\b/) ? coord() : c1; if (!take(/^\.\./)) stop("a curve (.. controls ..) is not complete"); sp(); var e1 = take(/^cycle\b/) ? home : coord(); if (!e1) stop("a curve has no end"); toCurve(e1, c1, c2); arrive(); continue; }
          if (take(/^to\b/)){ var o = opts(), pre = []; while ((m = take(/^node\b/))) wait.push(readNode()); var tp = take(/^cycle\b/) ? home : coord(); if (!tp) stop("\"to\" leads nowhere"); wayTo(tp, o); arrive(); continue; }
          if (take(/^pic\b/)){
            var po = opts(), pt = take(/^\{/) ? (i--, group()) : "", pm = /^\s*(right angle|angle)\s*=\s*([^-]+)--([^-]+)--(.+)$/.exec(pt); if (!pm) stop("\"pic " + pt.slice(0, 20) + "\" is not known here"); var pA = point(st, pm[2], axis), pB = point(st, pm[3], axis), pC = point(st, pm[4], axis), pr = pm[1] === "angle" ? 20 : 11, ecc = null, pl = "", ps = copy(st); ps.draw = null; ps.fill = null; po.forEach(function(x){ if (/^".*"$/.test(x[0])) pl = x[0].slice(1, -1); else if (x[0] === "angle radius") pr = cm(x[1]) * U; else if (x[0] === "angle eccentricity") ecc = num(x[1]); else if (x[0] !== "angle") apply(ps, [x]); }); if (/draw/.test(kind)) ps.draw = "col";
            var g1 = Math.atan2(pB.y - pA.y, pA.x - pB.x), g2 = Math.atan2(pB.y - pC.y, pC.x - pB.x); while (g2 < g1) g2 += 2 * Math.PI; var PQ = function(g, r){ return [pB.x + Math.cos(g) * r, pB.y - Math.sin(g) * r]; }, ps1 = [];
            if (pm[1] === "angle"){ if (ps.fill) ps1.push(["M", pB.x, pB.y], ["L"].concat(PQ(g1, pr))); else ps1.push(["M"].concat(PQ(g1, pr))); var pn = Math.max(4, Math.ceil((g2 - g1) * 12)); for (var pj = 1; pj <= pn; pj++) ps1.push(["L"].concat(PQ(g1 + (g2 - g1) * pj / pn, pr))); if (ps.fill) ps1.push(["Z"]); } else { var p7 = PQ(g1, pr), p8 = PQ(g2, pr); ps1.push(["M"].concat(p7), ["L", p7[0] + p8[0] - pB.x, p7[1] + p8[1] - pB.y], ["L"].concat(p8)); }
            finish(ps, ps1); if (pl){ var pp = PQ((g1 + g2) / 2, pr * (ecc || 1) + (ecc ? 0 : 11)); ps.fill = null; say(ps, tex(pl, {}), pp[0], pp[1], FS * st.fs); } continue;
          }
          if (take(/^edge\b/)){
            var eo = opts(), es = copy(st), keep = [segs, cur, pen, last, home, wait, st, base0], ns = []; es.draw = "col"; es.fill = null; apply(es, st0.on["every edge"] || [], { edge: true }); apply(es, eo, { edge: true }); while ((m = take(/^node\b/))) ns.push(readNode());
            var ep = coord(); if (!ep) stop("\"edge\" leads nowhere"); segs = []; pen = false; last = null; wait = ns; st = es; if (ep.n && cur && cur.n === ep.n && !eo.some(function(x){ return /^loop/.test(x[0]); })) eo.push(["loop above", null]); wayTo(ep, eo); arrive(); finish(es, segs); var kk = last; segs = keep[0]; cur = keep[1]; pen = keep[2]; last = keep[3]; home = keep[4]; wait = keep[5]; st = keep[6]; base0 = keep[7]; continue;
          }
          if (take(/^node\b/)){ if (take(/^foreach\b/)) stop("\"node foreach\" is not known here"); var nd = readNode(); if (op) wait.push(nd); else place(nd, false); continue; }
          if (take(/^coordinate\b/)){ var cd = readNode(true); if (op) wait.push(cd); else place(cd, false); continue; }
          if (take(/^rectangle\b/)){ var a9 = here(), b9 = coord(); if (!b9) stop("\"rectangle\" has no second corner"); var M = st.m, det = M[0] * M[3] - M[1] * M[2], ddx = (b9.x - a9.x) / U, ddy = -(b9.y - a9.y) / U, lx = (ddx * M[3] - ddy * M[2]) / det, v1 = axis ? { x: b9.x - a9.x, y: 0 } : vec(st, lx, 0), p1 = { x: a9.x + v1.x, y: a9.y + v1.y }, p3 = { x: b9.x - v1.x, y: b9.y - v1.y }, mid = { x: (a9.x + p1.x) / 2, y: (a9.y + p1.y) / 2 };
            if (st.round) segs.push(["M", mid.x, mid.y], ["L", p1.x, p1.y], ["L", b9.x, b9.y], ["L", p3.x, p3.y], ["L", a9.x, a9.y], ["L", mid.x, mid.y], ["Z"]); else segs.push(["M", a9.x, a9.y], ["L", p1.x, p1.y], ["L", b9.x, b9.y], ["L", p3.x, p3.y], ["Z"]); last = { a: a9, b: b9 }; cur = b9; pen = false; op = ""; continue; }
          if ((m = take(/^(circle|ellipse)\b/))){ sp(); var rx = null, ry = null; if (cmd.charAt(i) === "["){ options(group()).forEach(function(x){ if (x[0] === "radius"){ rx = len(x[1]); ry = len(x[1], 1); } else if (x[0] === "x radius") rx = len(x[1]); else if (x[0] === "y radius") ry = len(x[1], 1); else apply(st, [x]); }); sp(); } if (cmd.charAt(i) === "("){ var rr = group().split(/\s+and\s+/); rx = len(rr[0]); ry = rr[1] ? len(rr[1], 1) : calc(rr[0]).unit || !axis ? rx : rx; } if (rx == null) rx = ry; if (ry == null) ry = rx; if (rx == null) stop("a circle without a radius"); if (axis && !calc(String(rx)).unit){ var z0 = vec(st, rx, 0); } round4(here(), rx, ry); last = { a: here(), b: here() }; continue; }
          if (take(/^arc\b/)){ sp(); var a0, a1, ax, ay; if (cmd.charAt(i) === "["){ var dl = null; options(group()).forEach(function(x){ if (x[0] === "start angle") a0 = num(x[1]); else if (x[0] === "end angle") a1 = num(x[1]); else if (x[0] === "delta angle") dl = num(x[1]); else if (x[0] === "radius") ax = ay = len(x[1]); else if (x[0] === "x radius") ax = len(x[1]); else if (x[0] === "y radius") ay = len(x[1], 1); }); if (a1 == null) a1 = a0 + dl; if (a0 == null) a0 = a1 - dl; } else { var ar = split(group(), ":"), r2 = (ar[2] || "").split(/\s+and\s+/); a0 = num(ar[0]); a1 = num(ar[1]); ax = len(r2[0]); ay = r2[1] ? len(r2[1], 1) : ax; }
            var n9 = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 45)), sw = (a1 - a0) / n9, kp = 4 / 3 * Math.tan(sw * D / 4), s9 = here(), Q = function(g, tx){ var x = ax * (Math.cos(g * D) - Math.cos(a0 * D)) + tx * -ax * Math.sin(g * D), y = ay * (Math.sin(g * D) - Math.sin(a0 * D)) + tx * ay * Math.cos(g * D), v = vec(st, x, y); return { x: s9.x + v.x, y: s9.y + v.y }; }; if (s9.n) s9 = { x: s9.x, y: s9.y };
            for (var j9 = 0; j9 < n9; j9++){ var g0 = a0 + j9 * sw; cur = Q(g0, 0); if (!j9 && !pen){ segs.push(["M", cur.x, cur.y]); home = cur; pen = true; } toCurve(Q(g0 + sw, 0), Q(g0, kp), Q(g0 + sw, -kp), cur); } last = { a: Q(a0, 0), b: Q(a1, 0), c1: Q(a0, 4 / 3 * Math.tan((a1 - a0) * D / 4)), c2: Q(a1, -4 / 3 * Math.tan((a1 - a0) * D / 4)) }; base0 = cur; op = ""; arrive(); continue; }
          if (take(/^grid\b/)){ var sx = 1, sy = 1; opts().forEach(function(x){ if (x[0] === "step"){ sx = sy = len(x[1]); } else if (x[0] === "xstep") sx = len(x[1]); else if (x[0] === "ystep") sy = len(x[1], 1); else apply(st, [x]); }); st.draw = st.draw || "col"; var ga = here(), gb = coord(), o0 = at(st, 0, 0), stx = Math.abs(vec(st, sx, 0).x), sty = Math.abs(vec(st, 0, sy).y); if (!gb || !(stx > 1) || !(sty > 1)) stop("a grid needs two corners and a step"); var X0 = Math.min(ga.x, gb.x), X1 = Math.max(ga.x, gb.x), Y0 = Math.min(ga.y, gb.y), Y1 = Math.max(ga.y, gb.y), e9 = .01; for (var gx = Math.ceil((X0 - o0.x) / stx - e9) * stx + o0.x; gx <= X1 + e9; gx += stx) segs.push(["M", gx, Y0], ["L", gx, Y1]); for (var gy = Math.ceil((Y0 - o0.y) / sty - e9) * sty + o0.y; gy <= Y1 + e9; gy += sty) segs.push(["M", X0, gy], ["L", X1, gy]); cur = gb; pen = false; op = ""; continue; }
          if ((m = take(/^(sin|cos)\b/))){ var q0 = here(), q1 = coord(), w1 = m[1] === "sin" ? [.326, .512, .638, 1] : [.362, 0, .674, .488], dX = q1.x - q0.x, dY = q1.y - q0.y; toCurve(q1, { x: q0.x + dX * w1[0], y: q0.y + dY * w1[1] }, { x: q0.x + dX * w1[2], y: q0.y + dY * w1[3] }); arrive(); continue; }
          if (take(/^parabola\b/)){ opts(); var pb = take(/^bend\b/) ? coord() : null, s1 = here(), pe = coord(), half = function(v, z, back){ var x1 = v.x + (z.x - v.x) / 2, A1 = { x: v.x + (x1 - v.x) * 2 / 3, y: v.y }, A2 = { x: z.x + (x1 - z.x) * 2 / 3, y: z.y + (v.y - z.y) * 2 / 3 }; if (back) toCurve(v, A2, A1); else toCurve(z, A1, A2); }; if (pb) half(pb, s1, true); half(pb || s1, pe); continue; }
          if (take(/^plot\b/)){ plot(); continue; }
          if (c === "{"){ var gr = group(); cmd = cmd.slice(0, i) + " " + gr + " " + cmd.slice(i); continue; }
          if (/^(foreach|svg|let|decorate|topaths|child|graph|\\foreach)\b/.test(cmd.slice(i)) || c === "\\") { m = /^\\?[a-zA-Z]+/.exec(cmd.slice(i)); stop("\"" + (m ? m[0] : c) + "\" in a path is not known here"); }
          if (c === ";" || c === ",") { i++; continue; }
          stop("\"" + cmd.substr(i, 24).replace(/\s+/g, " ") + "\" in a path cannot be read");
        }
        function plot(){
          var o = opts(), dom = [-5, 5], n = 25, v = "x", smooth = false, mark = null, only = false, join = op === "--", pts = []; (st.plot || []).concat(o).forEach(function(x){ if (x[0] === "domain"){ var d = split(x[1], ":"); dom = [num(d[0]), num(d[1])]; } else if (x[0] === "samples") n = Math.min(600, num(x[1])); else if (x[0] === "variable") v = x[1].replace(/\\/g, ""); else if (x[0] === "smooth") smooth = true; else if (x[0] === "mark") mark = x[1]; else if (x[0] === "only marks") only = true; else if (x[0] !== "samples at" && x[0] !== "mark size" && x[0] !== "mark options") apply(st, [x]); }); op = "";
          if (take(/^coordinates\b/)){ var t = group(), k = 0; for (;;){ while (k < t.length && t.charAt(k) !== "(") k++; if (k >= t.length) break; var j = close(t, k); pts.push(point(st, t.slice(k + 1, j), axis)); k = j + 1; } }
          else { sp(); if (take(/^(file|function|gnuplot)\b/)) stop("this kind of plot is not known here"); var f = group(), polar = split(f, ":"), two = split(f, polar.length === 2 ? ":" : ","), fx = calc(bare(two[0])), fy = calc(bare(two[1])); n = Math.max(n, mark ? 2 : 90); for (var j2 = 0; j2 < n; j2++){ var e = {}; e[v] = dom[0] + (dom[1] - dom[0]) * j2 / (n - 1); var X = fx(e), Y = fy(e); if (polar.length === 2){ var R = Y; Y = R * Math.sin(X * D); X = R * Math.cos(X * D); } if (!isFinite(X) || !isFinite(Y) || Math.abs(Y) > 1e4){ pts.push(null); continue; } pts.push(axis ? axis.at(X, Y) : at(st, X * st.ux[0] + Y * st.uy[0], X * st.ux[1] + Y * st.uy[1])); } }
          if (!only) curveThrough(pts, smooth && pts.length < 60, segs, join && pen); var lastP = pts.filter(Boolean).pop(); if (lastP){ last = { a: pts.filter(Boolean)[0], b: lastP }; cur = lastP; pen = true; if (!home) home = pts.filter(Boolean)[0]; base0 = cur; } if (mark && mark !== "none") pts.forEach(function(p){ if (p) draws(function(){ dot(copy(st), p, mark); }); });
        }
        finish(st, segs);
        out = out.concat(later);
        return st;
      }
      function dot(st, p, kind, r){ r = r || 2.8; var c = paint(st, st.draw || "col"), x = f1(p.x), y = f1(p.y); see(p.x, p.y, r + 1); if (kind === "square" || kind === "square*") out.push('<rect x="' + f1(p.x - r) + '" y="' + f1(p.y - r) + '" width="' + 2 * r + '" height="' + 2 * r + '" fill="' + (kind === "square" ? "#fff" : c) + '" stroke="' + c + '"/>'); else if (kind === "x" || kind === "+" || kind === "star" || kind === "asterisk"){ var q = r * (kind === "x" ? .8 : 1); out.push('<path d="' + (kind === "+" ? "M" + f1(p.x - q) + " " + y + "h" + 2 * q + "M" + x + " " + f1(p.y - q) + "v" + 2 * q : "M" + f1(p.x - q) + " " + f1(p.y - q) + "l" + 2 * q + " " + 2 * q + "m0 " + -2 * q + "l" + -2 * q + " " + 2 * q) + '" stroke="' + c + '" stroke-width="1.5" fill="none"/>'); } else if (/triangle/.test(kind)) out.push('<path d="M' + x + " " + f1(p.y - r * 1.2) + "l" + f1(r * 1.1) + " " + f1(r * 1.9) + "h" + f1(-r * 2.2) + 'z" fill="' + (/\*/.test(kind) ? c : "#fff") + '" stroke="' + c + '"/>'); else out.push('<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + (kind === "o" ? "#fff" : c) + '" stroke="' + c + '"/>'); }
      function curveThrough(pts, smooth, segs, joined){
        var run1 = []; pts.concat(null).forEach(function(p){
          if (p){ run1.push(p); return; } var r = run1; run1 = []; if (r.length < 1) return; segs.push([joined ? "L" : "M", r[0].x, r[0].y]); joined = false;
          for (var i = 1; i < r.length; i++){ if (!smooth) segs.push(["L", r[i].x, r[i].y]); else { var a = r[i - 2] || r[i - 1], b = r[i - 1], c = r[i], d = r[i + 1] || c, t = .55 / 3; segs.push(["C", b.x + (c.x - a.x) * t, b.y + (c.y - a.y) * t, c.x - (d.x - b.x) * t, c.y - (d.y - b.y) * t, c.x, c.y]); } } });
      }

      /* ---- diagrams with axes (pgfplots) ---- */
      function nice(a, b, n){ var r = (b - a) / n, p = Math.pow(10, Math.floor(Math.log(r) / Math.LN10 + 1e-9)), q = r / p, s = (q <= 1 ? 1 : q <= 2 ? 2 : q <= 2.5 ? 2.5 : q <= 5 ? 5 : 10) * p, l = []; for (var v = Math.ceil(a / s - 1e-9) * s; v <= b + s * 1e-9; v += s) l.push(Math.abs(v) < s * 1e-9 ? 0 : v); return l; }
      function short(v){ return String(Number(v.toPrecision(6))).replace("-", "\u2212"); }
      var INK = ["#1d4ed8", "#c2410c", "#0f766e", "#7c3aed", "#b45309", "#1a1d1b"], axes = 0;
      function axis(name, list, body, st0){
        var o = { log: [/semilogx|loglog/.test(name), /semilogy|loglog/.test(name)], min: [null, null], max: [null, null], W: 330, H: 205, label: ["", ""], tick: [null, null], tlab: [null, null], grid: "", lines: "box", pos: "north east", dom: null, n: 0, sym: null, bar: false, bw: null, near: false, each: [], title: "", equal: false, hide: false, rad: false, dist: [null, null] }, at0 = at(st0, 0, 0), st1 = copy(st0), plots = [], cmds = [], names = [];
        function long(v){ var m = /^([\d.]*)\s*\\(?:text|line|column)width$/.exec(v.trim()); return (m ? 16 * (m[1] ? Number(m[1]) : 1) : cm(v)) * U; }
        function setting(l){ l.forEach(function(x){
          var k = x[0], v = x[1], m, d = k.charAt(0) === "y" ? 1 : 0; if (Object.prototype.hasOwnProperty.call(styles, k)) return setting(options(styles[k]));
          if (k === "xmode" || k === "ymode") o.log[d] = v === "log"; else if (k === "xmin" || k === "ymin") o.min[d] = num(v); else if (k === "xmax" || k === "ymax") o.max[d] = num(v); else if (k === "xlabel" || k === "ylabel") o.label[d] = v; else if (k === "title") o.title = v; else if (k === "width") o.W = Math.max(90, long(v) - 62); else if (k === "height") o.H = Math.max(60, long(v) - 52);
          else if (k === "grid") o.grid = v || "major"; else if (/^[xy]majorgrids$/.test(k)) o.grid = v === "false" ? "" : "major"; else if (k === "axis lines" || k === "axis x line" || k === "axis y line"){ v = (v || "").replace("*", ""); if (/middle|center/.test(v)) o.lines = "middle"; else if (/left|bottom/.test(v) && o.lines !== "middle") o.lines = "left"; else if (v === "none") o.hide = true; } else if (k === "hide axis") o.hide = true; else if (k === "legend pos") o.pos = v; else if (k === "legend style" && (m = /at\s*=\s*\{?\(([^)]*)\)/.exec(v))){ o.at = split(m[1], ",").map(function(q){ return num(q); }); o.an = (/anchor\s*=\s*([\w ]+)/.exec(v) || [])[1] || "north east"; }
          else if (k === "domain"){ m = split(v, ":"); o.dom = [num(m[0]), num(m[1])]; } else if (k === "samples") o.n = Math.min(600, num(v)); else if (k === "xtick" || k === "ytick") o.tick[d] = v; else if (/^[xy]ticklabels$/.test(k)) o.tlab[d] = split(v, ",").map(bare); else if (/^[xy]tick distance$/.test(k)) o.dist[d] = num(v); else if (/^extra [xy] ticks$/.test(k)) (o.extra = o.extra || {})[/ y /.test(k) ? 1 : 0] = v; else if (/^extra [xy] tick labels$/.test(k)) (o.exlab = o.exlab || {})[/ y /.test(k) ? 1 : 0] = split(v, ",").map(bare); else if (k === "symbolic x coords") o.sym = split(v, ",").map(bare); else if (k === "ybar" || k === "ybar stacked") o.bar = true; else if (k === "xbar") stop("bars that lie (xbar) are not known here"); else if (k === "bar width") o.bw = (calc(v).unit ? cm(v) : num(v) / 28.45) * U; else if (k === "nodes near coords") o.near = true;
          else if (/^every axis plot/.test(k)) o.each = o.each.concat(options(v || "")); else if (k === "axis equal" || k === "axis equal image") o.equal = true; else if (k === "trig format plots") o.rad = v === "rad"; else if (k === "at"){ var p = inner(st0, v); at0 = { x: p.x, y: p.y }; } else if (k === "view" || k === "colormap" || k === "zlabel" || k === "polar") stop("diagrams in three dimensions (" + k + ") are not known here"); else if (/\/\.style$/.test(k)) styles[k.replace("/.style", "")] = v; else if (/^[xy]shift$/.test(k)){ if (d) at0.y -= cm(v) * U; else at0.x += cm(v) * U; } }); }
        setting(list);
        function val(t, d){ t = bare(t); if (!d && o.sym){ var i = o.sym.indexOf(t); if (i >= 0) return i; } return num(t); }
        function readPlot(t, plus){
          var i = 0, s = copy(base()), p = { pts: [], mark: null, only: false, smooth: false }, dom = o.dom || [-5, 5], n = o.n, v = "x"; s.lw = .8; s.draw = "col"; s.col = INK[plots.length % INK.length]; if (plus && o.bar) p.bar = true;
          function sp(){ while (/\s/.test(t.charAt(i))) i++; } sp(); if (t.charAt(i) === "+"){ i++; sp(); if (!o.bar) p.mark = "*"; } if (t.charAt(i) === "3") stop("diagrams in three dimensions (\\addplot3) are not known here");
          var l = o.each.slice(); if (t.charAt(i) === "["){ var j = close(t, i); l = l.concat(options(t.slice(i + 1, j))); i = j + 1; }
          l.forEach(function(x){ var k = x[0], m; if (k === "domain"){ m = split(x[1], ":"); dom = [num(m[0]), num(m[1])]; p.dom = true; } else if (k === "samples") n = Math.min(600, num(x[1])); else if (k === "mark") p.mark = x[1] === "none" ? null : x[1]; else if (k === "no marks" || k === "no markers") p.mark = null; else if (k === "only marks"){ p.only = true; p.mark = p.mark || "*"; } else if (k === "smooth") p.smooth = true; else if (k === "ybar") p.bar = true; else if (k === "const plot") p.step = true; else if (k === "variable") v = x[1].replace(/\\/g, ""); else if (k === "forget plot") p.quiet = true; else if (k === "name path") p.path = x[1]; else if (k === "mark size" || k === "mark options" || k === "samples at" || k === "unbounded coords" || k === "restrict y to domain" || k === "legend image code") return; else if (k === "ycomb") p.comb = true; else apply(s, [x]); });
          if (o.bar && !p.only) p.bar = p.bar !== false; sp(); var tm = /^table\s*/.exec(t.slice(i)), cx = /^coordinates\s*/.exec(t.slice(i));
          if (/^fill between/.test(t.slice(i))){ var fo = t.slice(i + 12).trim(); fo = fo.charAt(0) === "[" ? options(fo.slice(1, close(fo, 0))) : []; p.between = ""; fo.forEach(function(x){ var q; if (x[0] === "of") p.between = x[1].split(/\s+and\s+/).map(function(z){ return z.trim(); }); if (x[0] === "soft clip" && (q = /domain\s*=\s*([^:]+):([^,}]+)/.exec(x[1]))) p.part = [num(q[1]), num(q[2])]; }); if (!p.between) stop("\"fill between\" does not say between what"); if (!s.fill) s.fill = "col"; s.draw = null; p.st = s; p.quiet = true; plots.push(p); return; } if (/^(gnuplot|graphics|file|function)\b/.test(t.slice(i))) stop("this kind of \\addplot is not known here");
          if (cx){ i += cx[0].length; var g = t.slice(i + 1, close(t, i)), k = 0; i = close(t, i) + 1; for (;;){ while (k < g.length && g.charAt(k) !== "(") k++; if (k >= g.length) break; var e = close(g, k), q = split(g.slice(k + 1, e), ","); p.pts.push([val(q[0], 0), val(q[1], 1)]); k = e + 1; } }
          else if (tm){ i += tm[0].length; var to = {}; if (t.charAt(i) === "["){ var e2 = close(t, i); options(t.slice(i + 1, e2)).forEach(function(x){ to[x[0]] = x[1]; }); i = e2 + 1; sp(); } var g2 = t.slice(i + 1, close(t, i)); i = close(t, i) + 1; if (!/[\n\\]/.test(g2.trim())) stop("a table from a file (" + g2.trim().slice(0, 30) + ") is not here: write the numbers into the drawing"); var rows = g2.split(/\\\\|\n/).map(function(r){ return r.trim(); }).filter(function(r){ return r && r.charAt(0) !== "#"; }).map(function(r){ return r.split(to["col sep"] === "comma" || /,/.test(r) && !/\s\S+\s/.test(r) ? /\s*,\s*/ : /\s+/); }), ix = Number(to["x index"] || 0), iy = Number(to["y index"] || 1); if (rows[0] && rows[0].some(function(c){ return !/^[-+]?[\d.]/.test(c); }) && !(o.sym && o.sym.indexOf(rows[0][0]) >= 0)){ var hd = rows.shift(); if (to.x) ix = Math.max(0, hd.indexOf(to.x)); if (to.y) iy = Math.max(0, hd.indexOf(to.y)); } rows.forEach(function(r){ if (r[iy] != null) p.pts.push([val(r[ix], 0), val(r[iy], 1)]); }); }
          else {
            var f, fx = null; if (t.charAt(i) === "("){ var pr = split(t.slice(i + 1, close(t, i)), ","); i = close(t, i) + 1; fx = calc(bare(pr[0]), { rad: o.rad }); f = calc(bare(pr[1]), { rad: o.rad }); } else if (t.charAt(i) === "{"){ f = calc(t.slice(i + 1, close(t, i)), { rad: o.rad }); i = close(t, i) + 1; } else stop("\"\\addplot " + t.slice(i, i + 30) + "\" cannot be read");
            n = Math.max(n || 0, p.only || p.mark || p.comb ? 2 : 160); if (p.mark && !o.n && !l.some(function(x){ return x[0] === "samples"; })) n = 25; if (o.log[0] && !fx && !p.dom && !o.dom && o.min[0] != null && o.max[0] != null) dom = [o.min[0], o.max[0]]; if (!p.dom && !o.dom && o.min[0] != null && o.max[0] != null && !fx) dom = [o.min[0], o.max[0]];
            p.expr = true; for (var j3 = 0; j3 < n; j3++){ var u = j3 / (n - 1), X = o.log[0] && !fx && dom[0] > 0 ? dom[0] * Math.pow(dom[1] / dom[0], u) : dom[0] + (dom[1] - dom[0]) * u, en = {}; en[v] = X; en.x = en.x == null ? X : en.x; en.t = en.t == null ? X : en.t; var Y = f(en), XX = fx ? fx(en) : X; p.pts.push(isFinite(Y) && isFinite(XX) ? [XX, Y] : null); }
          }
          p.closed = /\\closedcycle/.test(t.slice(i)); p.nodes = t.slice(i).replace(/\\closedcycle/, ""); p.st = s; plots.push(p);
        }
        /* what stands in the axis */
        statements(body, function(w, rest){
          if (w === "addplot") readPlot(rest, false); else if (w === "addlegendentry"){ var l = plots.filter(function(p){ return !p.quiet; }).pop(); rest = rest.trim(); if (rest.charAt(0) === "[") rest = rest.slice(close(rest, 0) + 1); if (l) l.legend = bare(rest); } else if (w === "legend") names = split(bare(rest), ",").map(bare); else if (w === "addlegendimage" || w === "pgfplotsset" || w === "legendentry") return; else { var np = /name path(?: global)?\s*=\s*([\w ]+)/.exec(rest), ps2 = []; if (np){ rest.replace(/\(\s*(?:axis cs\s*:)?([^(),]+),([^(),]+)\)/g, function(q, a, b){ ps2.push([val(a, 0), val(b, 1)]); return q; }); (o.paths = o.paths || {})[np[1].trim()] = ps2; if (w === "path") return; } cmds.push([w, rest]); }
        }, { addlegendentry: 1, legend: 1, addlegendimage: 1 });
        var shown = plots.filter(function(p){ return !p.quiet; }); names.forEach(function(t, i){ if (shown[i] && t) shown[i].legend = t; });
        /* how far it goes */
        var lo = o.min.slice(), hi = o.max.slice(); [0, 1].forEach(function(d){
          var v = [], bars = plots.some(function(p){ return p.bar; }); plots.forEach(function(p){ p.pts.forEach(function(q){ if (q && isFinite(q[d]) && (!o.log[d] || q[d] > 0) && (d === 0 || ((lo[0] == null || q[0] >= lo[0]) && (hi[0] == null || q[0] <= hi[0])))) v.push(q[d]); }); }); v.sort(function(a, b){ return a - b; }); if (!v.length) v = o.log[d] ? [1, 10] : [0, 1];
          var a = v[0], b = v[v.length - 1]; if (d && plots.some(function(p){ return p.expr; }) && v.length > 40 && !o.log[1]){ var q1 = v[v.length * .04 | 0], q2 = v[v.length * .96 | 0]; if (b - a > 12 * (q2 - q1) && q2 > q1){ a = q1 - (q2 - q1) * .15; b = q2 + (q2 - q1) * .15; } }
          if (d && bars && a > 0) a = 0; if (o.sym && !d){ a = 0; b = o.sym.length - 1; }
          if (o.log[d]){ if (lo[d] == null) lo[d] = plots.every(function(p){ return p.expr || p.between; }) && !d ? a : Math.pow(10, Math.floor(Math.log(a) / Math.LN10 + 1e-6)); if (hi[d] == null) hi[d] = plots.every(function(p){ return p.expr || p.between; }) && !d ? b : Math.pow(10, Math.ceil(Math.log(b) / Math.LN10 - 1e-6)); if (hi[d] <= lo[d]) hi[d] = lo[d] * 10; if (!(lo[d] > 0)) stop("a logarithmic axis cannot begin at " + lo[d]); return; }
          if (a === b){ a -= Math.abs(a) || 1; b += Math.abs(b) || 1; } var g = (b - a) * (d ? .06 : bars ? (o.sym ? .6 / Math.max(1, o.sym.length - 1) : .08) : plots.every(function(p){ return p.expr || p.between; }) ? 0 : .04); if (o.lines === "middle"){ a = Math.min(a, 0); b = Math.max(b, 0); }
          if (lo[d] == null) lo[d] = d && a >= 0 && a < b * .02 ? 0 : a - g; if (hi[d] == null) hi[d] = b + g * (d && o.near ? 2 : 1); if (!(hi[d] > lo[d])) stop("the axis goes from " + lo[d] + " to " + hi[d]);
        });
        if (o.equal){ var kx = o.W / (hi[0] - lo[0]), ky = o.H / (hi[1] - lo[1]); if (kx < ky) o.H = o.H * kx / ky; else o.W = o.W * ky / kx; }
        var x0 = at0.x, y0 = at0.y, t1 = function(v, d){ return o.log[d] ? Math.log(v) : v; }, X = function(v){ return x0 + (t1(v, 0) - t1(lo[0], 0)) / (t1(hi[0], 0) - t1(lo[0], 0)) * o.W; }, Y = function(v){ return y0 - (t1(v, 1) - t1(lo[1], 1)) / (t1(hi[1], 1) - t1(lo[1], 1)) * o.H; };
        var ax = { val: val, at: function(a, b){ return { x: X(a), y: Y(b) }; }, rel: function(a, b){ return { x: x0 + a * o.W, y: y0 - b * o.H }; }, off: function(p, a, b){ return { x: p.x + a / (hi[0] - lo[0]) * o.W, y: p.y - b / (hi[1] - lo[1]) * o.H }; } };
        var gray = base(); gray.draw = "#e2e6ea"; gray.lw = .1; var ink = base(); ink.draw = "#4a5560"; ink.lw = .2; ink.txt = "#333b42"; var mid = o.lines === "middle", zx = mid ? Math.max(x0, Math.min(x0 + o.W, lo[0] < 0 || o.log[0] ? X(Math.max(lo[0], o.log[0] ? lo[0] : 0)) : x0)) : x0, zy = mid ? Math.max(y0 - o.H, Math.min(y0, lo[1] < 0 ? Y(0) : y0)) : y0, wide1 = 0;
        see(x0, y0 - o.H, 2); see(x0 + o.W, y0, 2);
        [0, 1].forEach(function(d){
          var T = o.tick[d], ticks, lab = o.tlab[d], ex = 0, given = false; if (T != null && /^\s*(\\empty)?\s*$/.test(T)) ticks = []; else if (T === "data"){ ticks = []; plots.forEach(function(p){ p.pts.forEach(function(q){ if (q && ticks.indexOf(q[d]) < 0) ticks.push(q[d]); }); }); } else if (T != null){ ticks = series(T).map(function(q){ return val(q, d); }); given = true; } else if (o.sym && !d) ticks = o.sym.map(function(q, i){ return i; });
          else if (o.log[d]){ ticks = []; var e0 = Math.ceil(Math.log(lo[d]) / Math.LN10 - 1e-6), e1 = Math.floor(Math.log(hi[d]) / Math.LN10 + 1e-6), es = Math.max(1, Math.ceil((e1 - e0) / 8)); for (var e = e0; e <= e1; e += es) ticks.push(Math.pow(10, e)); if (/both|minor/.test(o.grid)) for (e = e0 - 1; e <= e1; e++) for (var q = 2; q < 10; q++){ var mv = q * Math.pow(10, e); if (mv > lo[d] && mv < hi[d]) out.push('<path d="' + (d ? "M" + f1(x0) + " " + f1(Y(mv)) + "h" + f1(o.W) : "M" + f1(X(mv)) + " " + f1(y0) + "v" + f1(-o.H)) + '" stroke="#eef1f4" stroke-width=".8"/>'); } }
          else if (o.dist[d]){ ticks = []; for (var u = Math.ceil(lo[d] / o.dist[d] - 1e-9) * o.dist[d]; u <= hi[d] + 1e-9; u += o.dist[d]) ticks.push(Math.abs(u) < 1e-12 ? 0 : u); } else ticks = nice(lo[d], hi[d], d ? Math.max(3, Math.min(8, o.H / 38)) : Math.max(3, Math.min(9, o.W / 52)));
          var big = Math.max(Math.abs(lo[d]), Math.abs(hi[d])); if (!o.log[d] && !lab && !given && !(o.sym && !d) && (big >= 1e5 || big < 1e-3)) ex = Math.floor(Math.log(big) / Math.LN10 + 1e-9);
          if (o.hide) return; if (o.extra && o.extra[d]){ var xt = series(o.extra[d]).map(function(q){ return val(q, d); }); lab = ticks.map(function(v, i){ return lab ? lab[i] : o.sym && !d ? o.sym[v] : short(v); }).concat(xt.map(function(v, i){ return o.exlab && o.exlab[d] ? o.exlab[d][i] : short(v); })); ticks = ticks.concat(xt); }
          ticks.forEach(function(v, i){
            if (!(v >= lo[d] - 1e-9 * big && v <= hi[d] + 1e-9 * big)) return; var p = d ? Y(v) : X(v);
            if (o.grid) out.push('<path d="' + (d ? "M" + f1(x0) + " " + f1(p) + "h" + f1(o.W) : "M" + f1(p) + " " + f1(y0) + "v" + f1(-o.H)) + '" stroke="#dfe4e8" stroke-width="1"/>');
            var t = lab ? (lab[i] == null ? "" : lab[i]) : o.sym && !d ? o.sym[v] : o.log[d] && Math.abs(Math.log(v) / Math.LN10 - Math.round(Math.log(v) / Math.LN10)) < 1e-6 ? "$10^{" + Math.round(Math.log(v) / Math.LN10) + "}$" : short(ex ? v / Math.pow(10, ex) : v); if (mid && !lab && v === 0 && (d ? lo[0] < 0 : true)) t = d ? "" : t;
            var L = tex(t, {}), m = measure(L, FS * .86); out.push('<path d="' + (d ? "M" + f1(zx - 4) + " " + f1(p) + "h4" : "M" + f1(p) + " " + f1(zy) + "v4") + '" stroke="#4a5560" stroke-width="1.1"/>');
            if (d){ say(ink, L, zx - 8 - m.w / 2, p, FS * .86); wide1 = Math.max(wide1, m.w); } else say(ink, L, mid && v === 0 && lo[0] < 0 ? p - m.w / 2 - 5 : p, zy + 8 + m.h / 2, FS * .86);
          });
          if (ex) say(ink, tex("$\\cdot 10^{" + ex + "}$", {}), d ? x0 + 4 : x0 + o.W + 24, d ? y0 - o.H - 11 : y0 + 2, FS * .82);
        });
        if (!o.hide){ if (o.lines === "box") out.push('<rect x="' + f1(x0) + '" y="' + f1(y0 - o.H) + '" width="' + f1(o.W) + '" height="' + f1(o.H) + '" fill="none" stroke="#4a5560" stroke-width="1.1"/>'); else { var h = copy(ink); h.a1 = "arrow"; h.lw = .4; finish(h, [["M", mid ? x0 : zx, zy], ["L", x0 + o.W + 14, zy]]); finish(h, [["M", zx, mid ? y0 : zy], ["L", zx, y0 - o.H - 14]]); } }
        var id = "c" + (++axes), was = out.length; plots.forEach(function(p, pi){
          var P = p.pts.map(function(q){ return q && (!o.log[0] || q[0] > 0) && (!o.log[1] || q[1] > 0) ? { x: X(q[0]), y: Math.max(y0 - o.H * 30, Math.min(y0 + o.H * 30, Y(q[1]))) } : null; }), s = p.st, segs = [];
          if (p.between){ var LL = p.between.map(function(z){ var f = plots.filter(function(q){ return q.path === z; })[0]; if (f) return f.pts.filter(Boolean); if (o.paths && o.paths[z]) return o.paths[z]; stop("there is no curve named " + z); }), cut2 = function(l, m2){ var a2 = Math.max(l[0][0], m2[0][0], p.part ? p.part[0] : -1e99), b2 = Math.min(l[l.length - 1][0], m2[m2.length - 1][0], p.part ? p.part[1] : 1e99), at2 = function(x){ for (var i = 1; i < l.length; i++) if (l[i][0] >= x) return l[i - 1][1] + (l[i][1] - l[i - 1][1]) * (x - l[i - 1][0]) / ((l[i][0] - l[i - 1][0]) || 1); return l[l.length - 1][1]; }; return [[a2, at2(a2)]].concat(l.filter(function(q){ return q[0] > a2 && q[0] < b2; }), [[b2, at2(b2)]]); }; if (LL[0].length > 1 && LL[1].length > 1){ var l1 = cut2(LL[0], LL[1]), l2 = cut2(LL[1], LL[0]); segs = l1.concat(l2.reverse()).map(function(q, i){ return [i ? "L" : "M", X(q[0]), Y(q[1])]; }); segs.push(["Z"]); shape(s, line(segs, 0)); } return; }
          if (p.bar){ var nb = plots.filter(function(z){ return z.bar; }), me = nb.indexOf(p), xs = P.filter(Boolean).map(function(q){ return q.x; }).sort(function(a, b){ return a - b; }), gap = 1e9; xs.forEach(function(x, i){ if (i) gap = Math.min(gap, x - xs[i - 1]); }); if (gap > 1e8) gap = 60; var bw = o.bw || Math.min(40, gap * .72 / nb.length), z = Y(lo[1] > 0 ? lo[1] : hi[1] < 0 ? hi[1] : 0); if (!s.fill) s.fill = mix(s.col.slice(1), "ffffff", .55).replace(/^/, "#"); P.forEach(function(q, i){ if (!q) return; var bx = q.x + (me - nb.length / 2) * bw; shape(s, "M" + f1(bx) + " " + f1(z) + "V" + f1(q.y) + "h" + f1(bw) + "V" + f1(z) + "Z"); if (o.near) say(ink, tex(short(p.pts[i][1]), {}), bx + bw / 2, q.y - 9, FS * .8); }); return; }
          if (p.comb) P.forEach(function(q){ if (q) segs.push(["M", q.x, Y(0)], ["L", q.x, q.y]); }); else if (p.step){ P.filter(Boolean).forEach(function(q, i, l){ if (!i) segs.push(["M", q.x, q.y]); else segs.push(["L", q.x, l[i - 1].y], ["L", q.x, q.y]); }); } else if (!p.only) curveThrough(P, p.smooth && P.length < 60, segs);
          if (p.closed){ var F = P.filter(Boolean), zz = Y(o.log[1] ? lo[1] : Math.max(lo[1], Math.min(hi[1], 0))); segs.push(["L", F[F.length - 1].x, zz], ["L", F[0].x, zz], ["Z"]); if (!s.fill) s.fill = "col"; if (s.fill === "col" && s.fop == null && s.op === 1) s.fop = .25; }
          if (segs.length){ var a1 = s.a1, a0 = s.a0; s.a1 = s.a0 = ""; var bx0 = { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1 }; finish(s, segs); box = bx0; s.a1 = a1; s.a0 = a0; }
          if (p.mark) P.forEach(function(q){ if (q) dot(s, q, p.mark); });
        });
        var drawn = out.splice(was); if (drawn.length) out.push('<clipPath id="' + id + '"><rect x="' + f1(x0 - 4) + '" y="' + f1(y0 - o.H - 4) + '" width="' + f1(o.W + 8) + '" height="' + f1(o.H + 8) + '"/></clipPath><g clip-path="url(#' + id + ')">' + drawn.join("") + "</g>");
        plots.forEach(function(p){ var m = /node\s*(\[[\s\S]*?\])?\s*(\([^)]*\))?\s*\{/.exec(p.nodes || ""); if (!m) return; var j = p.nodes.indexOf("{", m.index + m[0].length - 1), F = p.pts.filter(Boolean), oo = m[1] ? options(m[1].slice(1, -1)) : [], t = 1; oo.forEach(function(x){ if (POS[x[0]] != null) t = POS[x[0]]; if (x[0] === "pos") t = num(x[1]); }); var q = F[Math.round((F.length - 1) * t)]; if (q){ var z = copy(p.st); z.fill = null; putNode(z, oo.filter(function(x){ return POS[x[0]] == null && x[0] !== "pos"; }), "", p.nodes.slice(j + 1, close(p.nodes, j)), ax.at(q[0], q[1]), null, ax); } });
        var tx = tex(o.label[0], {}), ty = tex(o.label[1], {}), mx = measure(tx, FS), my = measure(ty, FS);
        if (!o.hide){ if (o.label[0]){ if (mid || o.lines === "left") say(ink, tx, mid ? x0 + o.W + 18 + mx.w / 2 : x0 + o.W / 2, mid ? zy : y0 + 30 + mx.h / 2, FS); else say(ink, tx, x0 + o.W / 2, y0 + 30 + mx.h / 2, FS); } if (o.label[1]){ if (mid) say(ink, ty, zx, y0 - o.H - 20 - my.h / 2, FS); else say(ink, ty, x0 - wide1 - 18 - my.h / 2, y0 - o.H / 2, FS, "", 90); } }
        if (o.title){ var tt = tex(o.title, {}); say(ink, tt, x0 + o.W / 2, y0 - o.H - 12 - measure(tt, FS * 1.08).h / 2, FS * 1.08); }
        cmds.forEach(function(c){ command(c[0], c[1], copy(st1), ax); });
        var L1 = shown.filter(function(p){ return p.legend; }); if (L1.length){
          var fs = FS * .88, R = L1.map(function(p){ var t = tex(p.legend, {}); return { p: p, t: t, m: measure(t, fs) }; }), lw = R.reduce(function(a, r){ return Math.max(a, r.m.w); }, 0) + 42, lh = R.reduce(function(a, r){ return a + r.m.h + 3; }, 7), out1 = /outer/.test(o.pos), lx = o.at ? x0 + o.at[0] * o.W - (/east/.test(o.an) ? lw : /west/.test(o.an) ? 0 : lw / 2) : out1 ? x0 + o.W + 10 : /west/.test(o.pos) ? x0 + 8 : x0 + o.W - lw - 8, ly = o.at ? y0 - o.at[1] * o.H - (/south/.test(o.an) ? lh : /north/.test(o.an) ? 0 : lh / 2) : /south/.test(o.pos) ? y0 - lh - 8 : y0 - o.H + 8;
          out.push('<rect x="' + f1(lx) + '" y="' + f1(ly) + '" width="' + f1(lw) + '" height="' + f1(lh) + '" rx="3" fill="#fff" fill-opacity=".9" stroke="#cbd2d9"/>'); see(lx, ly); see(lx + lw, ly + lh); ly += 4; R.forEach(function(r){ var y = ly + r.m.h / 2 + 1, s = copy(r.p.st); s.a0 = s.a1 = ""; if (r.p.bar) shape(s, "M" + f1(lx + 8) + " " + f1(y - 5) + "h18v10h-18Z"); else { if (!r.p.only) out.push('<path d="M' + f1(lx + 6) + " " + f1(y) + 'h24" fill="none" ' + stroke(s) + "/>"); if (r.p.mark) dot(s, { x: lx + 18, y: y }, r.p.mark); } say(ink, r.t, lx + 36 + r.m.w / 2, y, fs); ly += r.m.h + 3; });
        }
      }

      /* ---- names, loops, one command after the other ---- */
      function expand(s){ for (var k = 0; k < 8; k++){ var t = s.replace(/\\([a-zA-Z]+)/g, function(m, w){ return Object.prototype.hasOwnProperty.call(macros, w) ? macros[w] : m; }); if (t === s) return s; s = t; } return s; }
      function fillIn(s, map){ return s.replace(/\\([a-zA-Z]+)/g, function(m, w){ return Object.prototype.hasOwnProperty.call(map, w) ? map[w] : m; }); }
      function series(t){                                                      /* 1,2,...,5 */
        var l = split(expand(bare(t)), ",").map(function(x){ return x.trim(); }).filter(function(x){ return x !== ""; }), r = [];
        for (var i = 0; i < l.length; i++){
          if (l[i] !== "..." && l[i] !== "\\dots" && l[i] !== "\\ldots"){ r.push(l[i]); continue; }
          var b = l[i + 1], a = r[r.length - 1], c = r[r.length - 2]; if (/^[A-Za-z]$/.test(a) && /^[A-Za-z]$/.test(b || "")){ for (var q = a.charCodeAt(0) + 1; q < b.charCodeAt(0); q++) r.push(String.fromCharCode(q)); continue; }
          var A = num(a), B = num(b), s = c != null && i >= 2 && l[i - 2] !== "..." ? A - num(c) : B > A ? 1 : -1; if (!s || (B - A) / s > 5000) stop("the list {" + t.slice(0, 40) + "} does not end"); for (var v = A + s; s > 0 ? v < B - s * 1e-6 : v > B - s * 1e-6; v += s) r.push(String(Number(v.toFixed(8))));
        }
        return r;
      }
      function loop(s, i){                                                     /* behind \foreach: -> { rounds: [names -> values], body, end } */
        function sp(){ while (/\s/.test(s.charAt(i))) i++; } var names = [], m, o = [], list, body; sp();
        while ((m = /^\\([a-zA-Z]+)\s*(\/)?\s*/.exec(s.slice(i)))){ names.push(m[1]); i += m[0].length; if (!m[2]) break; } if (s.charAt(i) === "["){ var e = close(s, i); o = options(s.slice(i + 1, e)); i = e + 1; sp(); }
        if (!/^in\b/.test(s.slice(i)) || !names.length) stop("a \\foreach cannot be read near \"" + s.substr(i, 30) + "\""); i += 2; sp(); if (s.charAt(i) === "{"){ e = close(s, i); list = s.slice(i + 1, e); i = e + 1; } else { m = /^\\[a-zA-Z]+/.exec(s.slice(i)); if (!m) stop("a \\foreach has no list"); list = expand(m[0]); i += m[0].length; } sp();
        if (s.charAt(i) === "{"){ e = close(s, i); body = s.slice(i + 1, e); i = e + 1; } else if (/^\\foreach\b/.test(s.slice(i))){ var inn = loop(s, i + 8); body = s.slice(i, inn.end); i = inn.end; } else { e = until(s, i); body = s.slice(i, e + 1); i = e + 1; }
        var n = 0; return { body: body, end: i, rounds: series(list).map(function(x){ var v = split(x, "/"), map = {}; names.forEach(function(k, j){ map[k] = bare(v[j] != null ? v[j] : v[v.length - 1]); }); o.forEach(function(q){ var t; if (q[0] === "count" && (t = /\\(\w+)(?:\s+from\s+(-?\d+))?/.exec(q[1]))) map[t[1]] = String(n + (t[2] == null ? 1 : Number(t[2]))); else if (/^evaluate/.test(q[0]) && (t = /\\(\w+)\s+as\s+\\(\w+)(?:\s+using\s+([\s\S]*))?$/.exec(q[1]))) map[t[2]] = String(Number(num(fillIn(expand(t[3] || "\\" + t[1]), map)).toFixed(6))); }); n++; return map; }) };
      }
      function until(s, i){ for (; i < s.length; i++){ var c = s.charAt(i); if (c === "\\"){ i++; continue; } if (c === ";") return i; if (c === "{" || c === "[" || c === "(") i = close(s, i); else if (c === "$"){ var k = s.indexOf("$", i + 1); if (k > 0) i = k; } } stop("a command does not end with ;"); }
      function unroll(s){ var a, n = 0; while ((a = s.search(/\\foreach\b/)) >= 0){ if (++n > 200) stop("too many loops"); var r = loop(s, a + 8); s = s.slice(0, a) + r.rounds.map(function(v){ return fillIn(r.body, v); }).join(" ") + s.slice(r.end); } return s; }
      var TODRAW = { draw: 1, fill: 1, filldraw: 1, path: 1, node: 1, coordinate: 1, shade: 1, shadedraw: 1, addplot: 1, clip: 1, useasboundingbox: 1, pattern: 1, pic: 1 };
      function arg(s, i){ while (/\s/.test(s.charAt(i))) i++; if (s.charAt(i) === "{" || s.charAt(i) === "[" || s.charAt(i) === "("){ var e = close(s, i); return [s.slice(i + 1, e), e + 1]; } var m = /^(\\[a-zA-Z]+|\S)/.exec(s.slice(i)); return m ? [m[0], i + m[0].length] : ["", i]; }
      /* tell(word, rest): what is to be done with a command; braces: these take { } and no ; */
      function statements(s, tell, braces, st, ax){
        var i = 0, m, a, b; for (;;){
          while (i < s.length && /[\s;,]/.test(s.charAt(i))) i++; if (i >= s.length) return; if (++steps > 60000) stop("the drawing is too long");
          var c = s.charAt(i); if (c === "{"){ a = arg(s, i); i = a[1]; if (st) go(a[0], copy(st), ax); else statements(a[0], tell, braces, st, ax); continue; } if (c === "[" && st){ a = arg(s, i); i = a[1]; apply(st, options(expand(a[0]))); continue; }
          m = /^\\([a-zA-Z]+)\*?/.exec(s.slice(i)); if (!m) stop("\"" + s.substr(i, 24).replace(/\s+/g, " ").trim() + "\" does not belong to a command"); var w = m[1]; i += m[0].length;
          if (w === "foreach"){ var L = loop(s, i); i = L.end; L.rounds.forEach(function(v){ var t = fillIn(L.body, v); if (st) go(t, copy(st), ax); else statements(t, tell, braces, st, ax); }); continue; }
          if (w === "def" || /^(re)?newcommand$/.test(w)){ a = arg(s, i); b = arg(s, a[1]); if (s.slice(a[1]).trim().charAt(0) === "[") stop("\\newcommand with arguments is not known here"); macros[a[0].replace(/\\/g, "").trim()] = b[0]; i = b[1]; continue; }
          if (/^pgfmath(set|truncate)(length)?macro$/.test(w)){ a = arg(s, i); b = arg(s, a[1]); var v = num(expand(b[0])); macros[a[0].replace(/\\/g, "").trim()] = String(/trunc/.test(w) ? Math.trunc(v) : Number(v.toFixed(8))); i = b[1]; continue; }
          if (w === "tikzset" || w === "pgfplotsset"){ a = arg(s, i); i = a[1]; if (w === "tikzset") apply(st || base(), options(a[0])); continue; } if (w === "ctikzset"){ a = arg(s, i); i = a[1]; options(a[0]).forEach(function(x){ if (/resistor|european|american/.test(x[0] + x[1])) ctk.european = /european/.test(x[0] + (x[1] || "")); }); continue; }
          if (w === "tikzstyle"){ a = arg(s, i); i = a[1]; m = /^\s*\+?=\s*/.exec(s.slice(i)); i += m ? m[0].length : 0; b = arg(s, i); styles[a[0].trim()] = b[0]; i = b[1]; continue; }
          if (w === "definecolor"){ a = arg(s, i); b = arg(s, a[1]); var d = arg(s, b[1]); i = d[1]; var p = d[0].split(",").map(Number), z = b[0].trim(); own[a[0].trim()] = z === "HTML" ? d[0].trim().toLowerCase() : z === "gray" ? mix("ffffff", "000000", p[0]) : p.map(function(q){ return ("0" + Math.round(z === "RGB" ? q : q * 255).toString(16)).slice(-2); }).join(""); continue; } if (w === "colorlet"){ a = arg(s, i); b = arg(s, a[1]); i = b[1]; own[a[0].trim()] = (colour(b[0], own) || stop("the colour " + b[0] + " is not known")).slice(1); continue; }
          if (/^(usetikzlibrary|usepackage|documentclass|usepgfplotslibrary|caption|label|tikzexternalize|pagestyle|pgfdeclarelayer|pgfsetlayers|bibliography|setlength|hspace|vspace)$/.test(w)){ while (/^\s*[\[{]/.test(s.slice(i))){ a = arg(s, i); i = a[1]; } continue; } if (/^(centering|small|footnotesize|scriptsize|large|normalsize|noindent|par|sffamily|rmfamily|hfill|maketitle|selectfont|bfseries|relax|quad|qquad|medskip|bigskip|smallskip)$/.test(w)) continue;
          if (w === "begin"){ a = arg(s, i); i = a[1]; var nm = a[0].trim(), depth = 1, re = new RegExp("\\\\(begin|end)\\s*\\{" + nm.replace(/[*]/g, "\\*") + "\\}", "g"), e; re.lastIndex = i; while (depth && (e = re.exec(s))) depth += e[1] === "begin" ? 1 : -1; if (depth) stop("\\begin{" + nm + "} is never closed"); var inner1 = s.slice(i, e.index); i = re.lastIndex; tell("begin", inner1, nm); continue; } if (w === "end") stop("an \\end stands alone");
          if (w === "tikz"){ var o9 = []; while (/^\s*\[/.test(s.slice(i))){ a = arg(s, i); i = a[1]; o9 = o9.concat(options(a[0])); } var s9 = copy(st || base()); apply(s9, o9); if (/^\s*\{/.test(s.slice(i))){ a = arg(s, i); i = a[1]; go(a[0], s9, ax); } else { var e9 = until(s, i); go(s.slice(i, e9 + 1), s9, ax); i = e9 + 1; } continue; }
          if (braces && braces[w]){ a = i; while (/^\s*\[/.test(s.slice(i))) i = arg(s, i)[1]; i = arg(s, i)[1]; tell(w, expand(s.slice(a, i))); continue; }
          if (!TODRAW[w]) stop("\\" + w + " is not known here"); var u = until(s, i), r = expand(unroll(expand(s.slice(i, u)))); i = u + 1; if (w === "pattern") w = "fill"; if (w !== "clip" && w !== "useasboundingbox") tell(w, r);
        }
      }
      function command(w, rest, st, ax){ if (w === "node" || w === "coordinate" || w === "pic") return run(st, w + " " + rest, "path", ax); if (w === "addplot") stop("\\addplot stands outside an axis"); return run(st, rest, w, ax); }
      function go(s, st, ax){
        statements(s, function(w, rest, name){
          if (w !== "begin") return command(w, rest, st, ax);
          var o = [], a; if (/^\s*\[/.test(rest)){ a = arg(rest, 0); o = options(expand(a[0])); rest = rest.slice(a[1]); }
          if (/^(semilog[xy]|loglog)?axis$/.test(name)) return axis(name, o, rest, copy(st)); if (/polaraxis|ternaryaxis|groupplot|pgfinterruptpicture|pgfpicture|tikzcd|forest|feynman/.test(name)) stop("the environment \"" + name + "\" is not known here");
          if (/^(tikzpicture|circuitikz|scope|pgfonlayer)$/.test(name)){ var z = copy(st); apply(z, o); var l0 = out.length, back1 = z.behind || (name === "pgfonlayer" && /^\s*\{?\s*background/.test(rest)); if (name === "pgfonlayer") rest = rest.replace(/^\s*\{[^}]*\}/, ""); z.behind = false; go(rest, z, ax); if (back1) out = out.splice(l0).concat(out); return; } return go(rest, copy(st), ax);
        }, null, st, ax);
      }

      var text = String(src).replace(/\r\n?/g, "\n").replace(/^\s*%\s*tikz\b[^\n]*\n?/, ""), clean = text.replace(/(^|[^\\])%[^\n]*/g, "$1"), whole = /\\begin\s*\{document\}([\s\S]*?)(\\end\s*\{document\}|$)/.exec(clean);
      go(whole ? clean.slice(0, whole.index) + whole[1] : clean, base());
      if (!out.length || !(box.x1 > box.x0)) stop("there is nothing to draw in it");
      var pad = 7, X = box.x0 - pad, Y = box.y0 - pad, W = Math.max(24, box.x1 - box.x0 + 2 * pad), H = Math.max(18, box.y1 - box.y0 + 2 * pad); if (W > 5000 || H > 7000) stop("it is " + Math.round(W / U) + " by " + Math.round(H / U) + " cm large");
      return { s: '<svg xmlns="http://www.w3.org/2000/svg" width="' + Math.round(W * 2) + '" height="' + Math.round(H * 2) + '" viewBox="' + [X, Y, W, H].map(f1).join(" ") + '" font-family="Arial, Helvetica, sans-serif"><desc>tikz\n' + xml(text.trim()) + "</desc><rect x=\"" + f1(X) + '" y="' + f1(Y) + '" width="' + f1(W) + '" height="' + f1(H) + '" fill="#fff"/>' + out.join("") + "</svg>", w: Math.round(W), h: Math.round(H), left: Object.keys(left) };
    }
    return {
      is: function(t){ return /^\s*%\s*tikz\b/.test(t) || /\\begin\s*\{(tikzpicture|circuitikz)\}/.test(t); },
      svg: function(t){ try { return svg(t); } catch (e) { if (e instanceof Stop) return { error: e.message }; return { error: "it cannot be read (" + String(e && e.message || e).slice(0, 80) + ")", bug: e }; } }
    };
  })();
  /* MG-01 drawings: end */
