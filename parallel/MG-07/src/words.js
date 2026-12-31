  /* MG-07 words: begin */
  /* ================= words in and out (MG-07) =================
     One reader and one writer for Markdown, the plain-text way of writing
     headings, lists, tables and formulas that Claude and most tools speak.
       Md.toHtml(text)     Markdown -> the page's own markup
       Md.fromHtml(html)   the page's own markup -> Markdown
       Md.looks(text)      is this text Markdown, or only words?
       Md.svg(text)        a drawing, made fit to be shown as a picture
     No page, no screen and no storage in here. The app uses it when something
     is pasted and when a page is saved as text; the small server through which
     Claude reads and adds pages (claude-link/worker.js) carries the very same
     block, so a page comes out the same whichever way it came.
     Change it in parallel/MG-07/src/words.js and run build.mjs there, or change
     both copies: tests/words.mjs checks that they are equal. */
  var Md = (function(){

    function esc(s){
      return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    var ENT = { amp:"&", lt:"<", gt:">", quot:'"', apos:"'", nbsp:"\u00A0" };
    function unesc(s){
      if (s.indexOf("&") < 0) return s;
      return s.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, function(m, e){
        if (e.charAt(0) === "#"){
          var n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
          return n > 0 && n < 1114112 ? String.fromCodePoint(n) : m;
        }
        return Object.prototype.hasOwnProperty.call(ENT, e.toLowerCase()) ? ENT[e.toLowerCase()] : m;
      });
    }

    /* ---------------- Markdown -> page ----------------
       What must not be looked at twice (code, formulas, links, pictures) is
       taken out of a line first and put back at the end; a mark stands in its
       place meanwhile. The marks are letters nobody can type. */
    var A = "\uE000", Z = "\uE001", MARKS = /\uE000(\d+)\uE001/g;
    function put(st, html){ st.kept.push(html); return A + (st.kept.length - 1) + Z; }
    function back(st, s){
      for (var i = 0; i < 12 && s.indexOf(A) >= 0; i++)
        s = s.replace(MARKS, function(m, n){ var v = st.kept[+n]; return typeof v === "string" ? v : ""; });
      return s;
    }

    function maths(tex, block){
      return '<span class="math' + (block ? " block" : "") + '" data-tex="' + esc(String(tex).trim()) + '" contenteditable="false"></span>';
    }
    function link(href, label){
      return '<a class="ilink ext" href="' + esc(href) + '" target="_blank" rel="noopener">' + label + "</a>";
    }
    var TAGS = { br:1, sub:1, sup:1, u:1, b:1, strong:1, i:1, em:1, s:1, del:1, code:1 };

    function inline(s, st){
      /* code */
      s = s.replace(/(^|[^`])(`+)(?!`)([\s\S]*?[^`])\2(?!`)/g, function(m, before, t, c){
        return before + put(st, "<code>" + esc(c.replace(/^ (?=[\s\S]*\S[\s\S]* $)|(\S[\s\S]*) $/g, "$1")) + "</code>");
      });
      /* formulas: \( \), \[ \], $$ $$ and $ $. A dollar sign is only the start of
         a formula if no space follows it, and only its end if none stands before
         it and no figure behind it: $5 and $6 are prices. */
      s = s.replace(/\\\(([\s\S]+?)\\\)/g, function(m, x){ return put(st, maths(x)); });
      s = s.replace(/\\\[([\s\S]+?)\\\]/g, function(m, x){ return put(st, maths(x, true)); });
      s = s.replace(/(^|[^\\$])\$\$(?!\$)([^$]+?)\$\$(?!\$)/g, function(m, p, x){ return p + put(st, maths(x, true)); });
      s = s.replace(/(^|[^\\$\w])\$(?![\s$])((?:\\[\s\S]|[^$\\\n]|\n(?!\s*\n)){0,1500}?(?:\\\S|[^\s$\\]))\$(?![\d$])/g, function(m, p, x){ return p + put(st, maths(x)); });
      /* a sign with a backslash before it is only that sign */
      s = s.replace(/\\([!-\/:-@\[-`{-~])/g, function(m, c){ return put(st, esc(c)); });
      /* pictures and links */
      if (s.indexOf("](") >= 0) s = s.replace(/!\[([^\]\n]{0,999})\]\(\s*<?((?:[^()\s<>]|\([^()\s]*\))+)>?(?:\s+["'][^)\n]*["'])?\s*\)/g, function(m, alt, u){
        return /^https?:/i.test(u) ? put(st, link(u, inline(alt || "picture", st))) : esc2(alt);
      });
      if (s.indexOf("](") >= 0) s = s.replace(/\[((?:[^\[\]\\]|\[[^\[\]]{0,200}\]){1,600})\]\(\s*<?((?:[^()\s<>]|\([^()\s]*\))+)>?(?:\s+["'][^)\n]*["'])?\s*\)/g, function(m, label, u){
        var l = emph(tags(label, st), st);
        if (/^(https?:|mailto:)/i.test(u)) return put(st, link(u, l));
        /* nothing to go to from here (a file beside the text): the address stays, as words. Not a place in the same text, and nothing that runs */
        return l + (u === label || /^(#|data:|\w*script:)/i.test(u) ? "" : put(st, " (" + esc(u) + ")"));
      });
      s = s.replace(/<((?:https?:\/\/|mailto:)[^\s<>]+)>/gi, function(m, u){ return put(st, link(u, esc(u.replace(/^mailto:/i, "")))); });
      s = s.replace(/(^|[\s(\[*_"'])(https?:\/\/[^\s<>"'\uE000\uE001]+)/gi, function(m, p, u){
        var tail = /[.,;:!?*_)\]]+$/.exec(u), t = "";
        if (tail){ t = tail[0]; if (t.charAt(0) === ")" && u.indexOf("(") >= 0) t = t.slice(1); u = u.slice(0, u.length - t.length); }
        return p + put(st, link(u, esc(u))) + t;
      });
      return emph(tags(s, st), st);
    }
    function esc2(s){ return String(s).replace(/&(?!amp;|lt;|gt;|quot;)/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
    /* the few tags people write inside Markdown; everything else is only text */
    function tags(s, st){
      s = s.replace(/<(\/?)([a-z]+)\s*\/?>/gi, function(m, end, t){
        t = t.toLowerCase();
        return TAGS[t] === 1 ? put(st, "<" + (t === "br" ? "" : end) + t + ">") : m;
      });
      return esc2(s);
    }
    function emph(s, st){
      return s
        .replace(/\*\*\*(?=\S)([\s\S]{0,3000}?\S)\*\*\*(?!\*)/g, "<b><i>$1</i></b>")
        .replace(/\*\*(?=\S)([\s\S]{0,3000}?\S)\*\*(?!\*)/g, "<b>$1</b>")
        .replace(/(^|[^\w])__(?=\S)([\s\S]{0,3000}?\S)__(?!\w)/g, "$1<b>$2</b>")
        .replace(/(^|[^\w*])\*(?=[^\s*])((?:[^*\n]|\n(?!\n))*?[^\s*])\*(?![\w*])/g, "$1<i>$2</i>")
        .replace(/(^|[^\w])_(?=[^\s_])([^_]*?[^\s_])_(?!\w)/g, "$1<i>$2</i>")
        .replace(/~~(?=\S)([\s\S]{0,3000}?\S)~~/g, "<s>$1</s>");
    }

    /* one row of a table, cut at its bars: not at a bar inside code, nor at \| */
    function cells(row){
      var s = row.trim(), out = [], cur = "", tick = 0, i;
      if (s.charAt(0) === "|") s = s.slice(1);
      for (i = 0; i < s.length; i++){
        var c = s.charAt(i);
        if (c === "\\" && s.charAt(i + 1) === "|"){ cur += "|"; i++; continue; }
        if (c === "`") tick ^= 1;
        if (c === "|" && !(tick && s.indexOf("`", i) > 0)){ out.push(cur.trim()); cur = ""; tick = 0; continue; }
        cur += c;
      }
      if (cur.trim() || !out.length) out.push(cur.trim());
      return out;
    }
    var RULER = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
    function isTable(L, i){
      if (i + 1 >= L.length || L[i].indexOf("|") < 0 || !RULER.test(L[i + 1]) || L[i + 1].indexOf("-") < 0) return false;
      if (L[i + 1].indexOf("|") < 0) return false;
      return cells(L[i]).length === cells(L[i + 1]).length;
    }
    var ITEM = /^( *)([-*+\u2022]|\d{1,9}[.)])( +|$)(.*)$/;
    var LINE = /^ {0,3}([-*_])( *\1){2,} *$/;
    var DRAW = /^\s*\\begin\{(tikzpicture|circuitikz)\}/, BARE = /^\s*\\(documentclass|usepackage|usetikzlibrary|tikzset|pgfplotsset|definecolor|begin\{(document|tikzpicture|circuitikz)\})/;
    function starts(L, i){
      /* does something other than plain words begin on this line? */
      var s = L[i];
      return /^ {0,3}(#{1,6}\s|>|`{3,}|~{3,}|\$\$|\\\[|<svg[\s>]|\\begin\{(tikzpicture|circuitikz)\})/i.test(s) || LINE.test(s) ||
             /^ {0,3}([-*+\u2022]|1[.)]) +\S/.test(s) || isTable(L, i);
    }

    /* The pieces of a text, one after the other: { p: words } for a plain
       paragraph, { h: markup } for anything else. */
    function pieces(L, st){
      if (st.deep > 14) return [{ p: inline(L.join(" ").slice(0, 20000), st) }];         /* nobody writes that; a machine may */
      st.deep++; var r = pieces1(L, st); st.deep--; return r;
    }
    function pieces1(L, st){
      var out = [], i = 0, n = L.length, m, j, buf;
      while (i < n){
        var ln = L[i];
        if (!ln.trim()){ i++; continue; }

        /* code between ``` and ``` */
        if ((m = /^( {0,3})(`{3,}|~{3,})\s*([^`]*)$/.exec(ln))){
          var end = new RegExp("^ {0,3}\\" + m[2].charAt(0) + "{" + m[2].length + ",} *$"), pad = new RegExp("^ {0," + m[1].length + "}");
          for (buf = [], i++; i < n && !end.test(L[i]); i++) buf.push(L[i].replace(pad, ""));
          i++;
          out.push({ h: fence(back(st, buf.join("\n")), m[3].trim(), st) });
          continue;
        }
        /* a formula on lines of its own */
        if ((m = /^ {0,3}(\$\$|\\\[)([\s\S]*)$/.exec(ln))){
          var close = m[1] === "$$" ? "$$" : "\\]", rest = m[2], at = rest.indexOf(close);
          for (buf = [], j = i; at < 0 && j + 1 < n && L[j + 1].trim() && j - i < 80; ){ buf.push(rest); rest = L[++j]; at = rest.indexOf(close); }
          if (at >= 0 && /^[\s.,;]*$/.test(rest.slice(at + 2))){
            buf.push(rest.slice(0, at));
            if (buf.join("").trim()){ out.push({ h: "<p>" + maths(buf.join("\n"), true) + "</p>" }); i = j + 1; continue; }
          }
        }
        if ((m = /^ {0,3}(#{1,6})\s+(\S.*)$/.exec(ln))){
          var h = "h" + Math.min(3, m[1].length), said = m[2].trim(), z = said.length;
          /* the signs that close a heading have a blank before them: the # of "C#" is a letter of his */
          while (said.charAt(z - 1) === "#") z--;
          if (z < said.length && /\s/.test(said.charAt(z - 1))) said = said.slice(0, z).trim();
          out.push({ h: "<" + h + ">" + inline(said, st) + "</" + h + ">" }); i++; continue;
        }
        if (LINE.test(ln)){ out.push({ h: "<hr>" }); i++; continue; }
        if (isTable(L, i)){
          var head = cells(L[i]), al = cells(L[i + 1]).map(function(c){ return /^:.*:$/.test(c) ? "ac" : (/:$/.test(c) ? "ar" : ""); });
          var wide = head.length, body = [];
          for (j = i + 2; j < n && L[j].trim() && L[j].indexOf("|") >= 0; j++){
            var cs = cells(L[j]); while (cs.length > head.length && !cs[cs.length - 1]) cs.pop();
            body.push(cs); wide = Math.max(wide, cs.length);
          }
          /* a row longer than the head: the table gets as wide as that row, nothing of his is left out (one mad row does not widen a thousand others) */
          if (wide > head.length && wide * body.length > 20000) wide = head.length;
          var row = function(cs, t){
            for (var s = "<tr>", k = 0; k < wide || k < cs.length; k++)
              s += "<" + t + (al[k] ? ' class="' + al[k] + '"' : "") + ">" + (inline(cs[k] || "", st) || "<br>") + "</" + t + ">";
            return s + "</tr>";
          };
          out.push({ h: '<table class="mdt"><thead>' + row(head, "th") + "</thead><tbody>" + body.map(function(r){ return row(r, "td"); }).join("") + "</tbody></table>" });
          i = j; continue;
        }
        if (/^ {0,3}>/.test(ln)){
          for (buf = []; i < n && (/^ {0,3}>/.test(L[i]) || (L[i].trim() && buf.length && buf[buf.length - 1].trim() && !starts(L, i))); i++)
            buf.push(L[i].replace(/^ {0,3}> ?/, ""));
          m = /^\s*\[!(\w+)\]\s*(.*)$/.exec(buf[0]);
          if (m){
            var kind = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase(), warn = /^(Warning|Caution|Mistake|Danger)$/.test(kind);
            buf[0] = m[2];
            out.push({ h: '<div class="callout" data-kind="' + (warn ? "Mistake" : kind) + '"><b class="cotitle">' + kind + '</b><div class="cobody">' + (glue(pieces(buf, st), true) || "<br>") + "</div></div>" });
          } else out.push({ h: "<blockquote>" + (glue(pieces(buf, st), true) || "<br>") + "</blockquote>" });
          continue;
        }
        if (BARE.test(ln)){                                                       /* a drawing in TikZ without a fence around it, perhaps with the head of its file */
          for (buf = [], j = i; j < n && !DRAW.test(L[j]) && (!L[j].trim() || BARE.test(L[j]) || /^\s*%/.test(L[j])); j++) buf.push(L[j]);
          m = j < n && DRAW.exec(L[j]); if (m) for (; j < n; j++){ buf.push(L[j]); if (L[j].indexOf("\\end{" + m[1] + "}") >= 0) break; }
          if (m && j < n){ out.push({ h: figure("%tikz\n" + buf.join("\n"), "", st) }); i = j + 1; if (i < n && /^\s*\\end\{document\}\s*$/.test(L[i])) i++; continue; }
        }
        if (/^ {0,3}<svg[\s>]/i.test(ln)){
          for (buf = [], j = i; j < n; j++){ buf.push(L[j]); if (/<\/svg>\s*$/i.test(L[j])) break; }
          if (j < n){ out.push({ h: figure(back(st, buf.join("\n")), "", st) }); i = j + 1; continue; }
        }
        if ((m = ITEM.exec(ln)) && (m[4].trim() || m[3])){ i = list(L, i, m, out, st); continue; }
        /* a picture that stands alone */
        if ((m = /^\s*\uE000(\d+)\uE001\s*$/.exec(ln)) && st.kept[+m[1]] && st.kept[+m[1]].pic){
          var pc = st.kept[+m[1]]; out.push({ h: figure(pc.pic, pc.alt, st) }); i++; continue;
        }
        /* words. Lines that were cut only because they were long belong together;
           short lines were meant as lines. */
        for (buf = [ln.trim()], j = i + 1; j < n && L[j].trim() && !starts(L, j) && !/^ {0,3}(=+|-+) *$/.test(L[j]); j++) buf.push(L[j].replace(/^\s+/, ""));
        if (j < n && buf.length && (m = /^ {0,3}(=+|-+) *$/.exec(L[j]))){
          out.push({ h: (m[1].charAt(0) === "=" ? "<h1>" : "<h2>") + inline(buf.join(" "), st) + (m[1].charAt(0) === "=" ? "</h1>" : "</h2>") });
          i = j + 1; continue;
        }
        var wrapped = buf.length > 1 && buf.slice(0, -1).every(function(x){ return x.length > 58 && !/ {2}$|\\$/.test(x); });
        var words = buf.map(function(x, k){ return k < buf.length - 1 ? x.replace(/ {2,}$|\\$/, "") : x; }).join(wrapped ? " " : "\n");
        words = pics(words, out, st);
        if (words.trim()) out.push({ p: inline(words, st).replace(/ *\n/g, "<br>") });
        i = j;
      }
      return out;
    }
    /* a picture in the middle of words goes onto a line of its own, before them */
    function pics(s, out, st){
      return s.replace(MARKS, function(m, k){
        var v = st.kept[+k];
        if (v && v.pic){ out.push({ h: figure(v.pic, v.alt, st) }); return ""; }
        return m;
      });
    }
    function glue(ps, tight){
      var s = "", words = false;
      ps.forEach(function(x){
        if (x.p == null){ s += x.h; words = false; return; }
        if (!tight) s += "<p>" + x.p + "</p>";
        else { s += (words ? "<br>" : "") + x.p; words = true; }
      });
      return s;
    }
    function list(L, i, m, out, st){
      var n = L.length, base = m[1].length, num = /\d/.test(m[2]), sign = m[2].slice(-1), items = [], cur = null, first = num ? parseInt(m[2], 10) : 1, blank = false;
      for (; i < n; i++){
        var s = L[i], k = ITEM.exec(s), ind = /^ */.exec(s)[0].length;
        if (!s.trim()){ blank = true; if (cur) cur.L.push(""); continue; }
        if (k && ind < base + 2 && !LINE.test(s)){
          if (/\d/.test(k[2]) !== num || (num && k[2].slice(-1) !== sign) || ind < base) break;     /* another list begins */
          cur = { L: [k[4]], at: ind + k[2].length + Math.max(1, Math.min(4, k[3].length)) }; items.push(cur); blank = false; continue;
        }
        if (ind >= 2 + base || (cur && ind >= cur.at)){ cur.L.push(s.slice(Math.min(ind, cur.at))); blank = false; continue; }
        if (blank || starts(L, i)) break;
        cur.L.push(s.trim());                                                /* the sentence goes on, without the indent */
      }
      var task = !num && items.some(function(x){ return /^\[[ xX]\]\s/.test(x.L[0]); });
      out.push({ h: (num ? "<ol" + (first !== 1 ? ' start="' + first + '"' : "") + ">" : (task ? '<ul class="todolist">' : "<ul>")) +
        items.map(function(x){
          var t = task && /^\[([ xX])\]\s+/.exec(x.L[0]);
          if (t) x.L[0] = x.L[0].slice(t[0].length);
          return "<li" + (task ? ' class="todo' + (t && t[1] !== " " ? " done" : "") + '"' : "") + ">" + (glue(pieces(x.L, st), true) || "<br>") + "</li>";
        }).join("") + (num ? "</ol>" : "</ul>") });
      return i;
    }
    /* the head of a LaTeX file up to its first \begin. Every line can be read in one way only: a head with
       two ways for each remark (24 packages) would be tried for longer than anybody waits */
    var HEAD = /^\s*((\\(documentclass|usepackage|usetikzlibrary|tikzset|pgfplotsset)|%)[^\n]*\n\s*)*(\\(documentclass|usepackage|usetikzlibrary|tikzset|pgfplotsset)[^\n]*)?\\begin\s*\{(tikzpicture|circuitikz|document)\}/;
    function fence(code, info, st){
      var lang = (/^\S*/.exec(info) || [""])[0].toLowerCase(), more = info.slice(lang.length).trim();
      if (lang === "math" || lang === "katex") return "<p>" + maths(code, true) + "</p>";
      if (/^(tikz|circuitikz|pgfplots|tikzpicture)$/.test(lang) || (/^(latex|tex|)$/.test(lang) && HEAD.test(code) && /\\begin\s*\{(tikzpicture|circuitikz)\}/.test(code))) return figure("%tikz\n" + code, more, st);
      if (lang === "svg" && /^\s*(<\?xml[^>]*>\s*)?(<!--((?!-->)[\s\S])*-->\s*)*<svg[\s>]/i.test(code)) return figure(code, more, st);
      return "<pre>" + esc(code) + "</pre>";
    }
    /* A drawing or a picture. Whoever calls says what becomes of it (opt.figure
       keeps the bytes and answers with the page's own picture block); without that
       a drawing stays readable as code. */
    function figure(src, cap, st){
      var h = st.opt.figure ? st.opt.figure(src, cap || "") : null;
      if (h) return h;
      return /^data:/i.test(src) ? "<p>" + esc2(cap || "picture") + "</p>" : "<pre>" + esc(src.replace(/^%tikz\n/, "")) + "</pre>";
    }

    function toHtml(text, opt){
      var st = { kept: [], opt: opt || {}, deep: 0 };
      var s = String(text == null ? "" : text).replace(/\r\n?/g, "\n").replace(/[\uE000\uE001]/g, "")
        .replace(/^[ \t]+/gm, function(m){ return m.replace(/\t/g, "    "); });
      /* pictures written out as letters are long: they are taken out before anything looks at the text */
      if (s.indexOf("](") >= 0) s = s.replace(/!\[([^\]\n]{0,999})\]\(\s*(data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+\/=]+)\s*\)/gi, function(m, alt, d){ return put(st, { pic: d, alt: alt }); });
      var ps = pieces(s.split("\n"), st), h = back(st, glue(ps, false)), last = ps[ps.length - 1];
      /* below a table or a picture there must be a line to go on writing in */
      if (last && last.p == null && /(<\/table>|<\/figure>|<\/pre>|<\/div>|<\/blockquote>|<hr>)$/.test(last.h)) h += "<p><br></p>";
      return h;
    }

    /* Is it Markdown? One clear sign is enough; a dash or a star alone is not, and
       neither is a # in front of a remark in a program. */
    var CODE = /[;{}]\s*$|^\s*(import|from|def|class|for|while|if|elif|else|return|print|var|let|const|function|sudo|echo|pip|npm|cd|end|SELECT)\b.*[(){}=:;]|^\s*[\w.]+ *(=|\+=|<-) *\S/;
    function looks(text){
      var s = String(text || ""), L = s.split(/\r?\n/), i, n = 0, code = 0, full = 0;
      if (/^ {0,3}(```|~~~|\\begin\{(tikzpicture|circuitikz)\})/m.test(s) || (/^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(s) && /<\/svg>\s*$/i.test(s))) return true;
      for (i = 0; i < L.length; i++){
        if (!L[i].trim()) continue;
        full++;
        if (isTable(L, i)) return true;
        if (/^ *([-*+]|\d{1,3}[.)]) +\S/.test(L[i])) n++;
        else if (CODE.test(L[i])) code++;
      }
      if (code >= 2 && code * 4 >= full) return false;
      if (/^ {0,3}#{2,6} \S/m.test(s) || /(^|\n[ \t]*\n) {0,3}# \S[^\n]*(\n[ \t]*\n|\s*$)/.test(s)) return true;
      if (/(^|[^\w*])\*\*[^\s*][^*\n]*\*\*(?!\w)/.test(s)) return true;
      if (/\\\([^\n]+?\\\)|\\\[[\s\S]+?\\\]|\$\$[\s\S]+?\$\$/.test(s)) return true;
      if (s.indexOf("](http") >= 0 && /\[[^\]\n]{1,600}\]\(https?:\/\/[^\s)]+\)/.test(s)) return true;
      return n >= 2;
    }

    /* ---------------- page -> Markdown ---------------- */
    var VOID = { br:1, hr:1, img:1, input:1, wbr:1, col:1 };
    function parse(html){
      var root = { t:"", a:"", k:[] }, up = [root], m, i,
          re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|[^<]+|</g;
      while ((m = re.exec(html))){
        if (m[2]){
          var t = m[2].toLowerCase();
          if (m[1]){ for (i = up.length - 1; i > 0; i--) if (up[i].t === t){ up.length = i; break; } }
          else {
            var nd = { t:t, a:m[3] || "", k:[] };
            up[up.length - 1].k.push(nd);
            if (VOID[t] !== 1 && up.length < 150) up.push(nd);
          }
        } else if (m[0].slice(0, 4) !== "<!--") up[up.length - 1].k.push(unesc(m[0]));
      }
      return root;
    }
    function attr(nd, name){
      var m = new RegExp("(?:^|\\s)" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')", "i").exec(nd.a);
      return m ? unesc(m[1] != null ? m[1] : m[2]) : "";
    }
    function has(nd, c){ return (" " + attr(nd, "class") + " ").indexOf(" " + c + " ") >= 0; }
    function textOf(nd){ return typeof nd === "string" ? nd : (nd.t === "br" ? "\n" : nd.k.map(textOf).join("")); }
    var BLOCK = { p:1, div:1, h1:1, h2:1, h3:1, h4:1, h5:1, h6:1, ul:1, ol:1, li:1, pre:1, blockquote:1, hr:1, table:1, details:1, figure:1,
                  section:1, article:1, summary:1, tr:1, tbody:1, thead:1 };
    function isBlock(nd){
      return typeof nd !== "string" && (BLOCK[nd.t] === 1 || (nd.t === "span" && has(nd, "math") && has(nd, "block")));
    }
    function wrap(s, w){
      var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
      return m[2] ? m[1] + w + m[2] + w + m[3] : s;
    }
    function words(k, o){ return k.map(function(x){ return word(x, o); }).join(""); }
    function word(nd, o){
      if (typeof nd === "string") return nd.replace(/[\s\u00A0]+/g, " ");
      var s;
      switch (nd.t){
        case "br": return "\n";
        case "b": case "strong": return wrap(words(nd.k, o), "**");
        case "i": case "em": return wrap(words(nd.k, o), "*");
        case "s": case "strike": case "del": return wrap(words(nd.k, o), "~~");
        case "u": case "sub": case "sup": s = words(nd.k, o); return s.trim() ? "<" + nd.t + ">" + s + "</" + nd.t + ">" : s;
        case "code": s = textOf(nd); return s.trim() ? (s.indexOf("`") >= 0 ? "`` " + s + " ``" : "`" + s + "`") : s;
        case "a":
          s = words(nd.k, o).trim();
          var to = attr(nd, "data-to"), href = attr(nd, "href");
          if (to) return "[[" + s + (o.ids && to ? " \u2192 " + to.replace(/^n[tb]:/, "") : "") + "]]";
          return /^(https?:|mailto:)/i.test(href) && s ? (s === href ? "<" + s + ">" : "[" + s + "](" + href + ")") : s;
        case "img": case "input": case "script": case "style": case "wbr": return "";
      }
      if (nd.t === "span"){
        if (has(nd, "math")) return (has(nd, "block") ? "$$" + attr(nd, "data-tex") + "$$" : "$" + attr(nd, "data-tex") + "$");
        if (has(nd, "anchor")) return "";
        if (has(nd, "pracpin")){ s = textOf(nd).trim(); return s ? "[working: " + s + "]" : ""; }
      }
      if (has(nd, "filechip")) return "[file: " + textOf(nd).trim() + "]";
      if (has(nd, "audioblock")) return "[recording]";
      return words(nd.k, o);
    }
    function lines(s){ return s.replace(/[ \t]+\n/g, "\n").replace(/\n[ \t]+/g, "\n").replace(/^\n+|\n+$/g, "").trim(); }
    function row(tr, o){
      return tr.k.filter(function(c){ return c.t === "td" || c.t === "th"; }).map(function(c){
        return { s: lines(isMixed(c) ? blocks(c.k, o).join("<br>") : words(c.k, o)).replace(/\n+/g, "<br>").replace(/\|/g, "\\|"),
                 a: has(c, "ar") || /right/i.test(attr(c, "align") + attr(c, "style")) ? "r" : (has(c, "ac") || /center/i.test(attr(c, "align") + attr(c, "style")) ? "c" : ""), h: c.t === "th" };
      });
    }
    function isMixed(nd){ return nd.k.some(isBlock); }
    function rowsOf(nd, out){
      nd.k.forEach(function(x){ if (typeof x === "string") return; if (x.t === "tr") out.push(x); else if (x.t !== "table") rowsOf(x, out); });
      return out;
    }
    function table(nd, o){
      var R = rowsOf(nd, []).map(function(r){ return row(r, o); }).filter(function(r){ return r.length; });
      if (!R.length) return "";
      var w = R.reduce(function(a, r){ return Math.max(a, r.length); }, 0), out = [];
      function put1(r){ var c = []; for (var i = 0; i < w; i++) c.push(r[i] ? r[i].s : ""); out.push("| " + c.join(" | ") + " |"); }
      put1(R[0]);
      var rule = []; for (var i = 0; i < w; i++){ var a = R[R.length > 1 ? 1 : 0][i]; a = a && a.a; rule.push(a === "r" ? "---:" : (a === "c" ? ":---:" : "---")); }
      out.push("| " + rule.join(" | ") + " |");
      R.slice(1).forEach(put1);
      return out.join("\n");
    }
    function indent(s, by, first){ return s.split("\n").map(function(x, i){ return i ? (x ? by + x : x) : first + x; }).join("\n"); }
    function items(nd, o){
      var n = parseInt(attr(nd, "start"), 10) || 1, out = [];
      nd.k.forEach(function(li){
        if (typeof li === "string") return;
        if (li.t === "ul" || li.t === "ol"){ out.push(indent(items(li, o), "  ", "  ")); return; }   /* a list put straight into a list */
        if (li.t !== "li") return;
        var mark = nd.t === "ol" ? (n++) + ". " : "- ", pad = mark.replace(/./g, " ");
        if (has(li, "todo")) mark += has(li, "done") ? "[x] " : "[ ] ";
        out.push(indent(blocks(li.k, o).join("\n").replace(/\n{2,}/g, "\n") || "", pad, mark));
      });
      return out.join("\n");
    }
    function blocks(k, o){
      var out = [], run = [];
      function flush(){
        var s = lines(words(run, o)); run = [];
        if (s) out.push(s.replace(/\n/g, o.breaks || "  \n"));
      }
      k.forEach(function(nd){
        if (!isBlock(nd)){ run.push(nd); return; }
        flush();
        var s = "", t = nd.t, H = /^h([1-6])$/.exec(t);
        if (H){ s = lines(words(nd.k, o)).replace(/\n+/g, " "); if (s) out.push("######".slice(0, +H[1]) + " " + s); }
        else if (t === "hr") out.push("---");
        else if (t === "ul" || t === "ol"){ s = items(nd, o); if (s) out.push(s); }
        else if (t === "pre"){ s = textOf(nd).replace(/\u00A0/g, " ").replace(/^\n|\s+$/g, ""); if (s.trim()) out.push("```\n" + s + "\n```"); }
        else if (t === "table"){ s = table(nd, o); if (s) out.push(s); }
        else if (t === "span"){ s = attr(nd, "data-tex").trim(); if (s) out.push("$$" + s + "$$"); }
        else if (t === "figure"){ s = o.figure ? o.figure(attr(nd, "data-img"), attr(nd, "data-cap") || attr(nd, "data-alt"), nd.a) : "_[picture" + (attr(nd, "data-cap") ? ": " + attr(nd, "data-cap") : "") + "]_"; if (s) out.push(s); }
        else if (t === "div" && has(nd, "inkblock")) out.push(o.ink ? o.ink(attr(nd, "data-ink")) : "_[handwriting]_");
        else if (t === "blockquote"){ s = blocks(nd.k, o).join("\n\n"); if (s) out.push(indent(s, "> ", "> ").replace(/\n(?=\n|$)/g, "\n>")); }
        else if (t === "div" && has(nd, "callout")){
          var name = attr(nd, "data-kind") || "Note", rest = [];
          nd.k.forEach(function(x){ if (typeof x !== "string" && has(x, "cotitle")) name = textOf(x).trim() || name; else rest.push(x); });
          s = blocks(rest, o).join("\n\n");
          out.push(indent("**" + name + "** " + s, "> ", "> ").replace(/\n(?=\n|$)/g, "\n>"));
        }
        else if (t === "details"){
          var sum = "Section", inner = [];
          nd.k.forEach(function(x){ if (x.t === "summary") sum = lines(words(x.k, o)) || sum; else inner.push(x); });
          out.push("\u25B8 **" + sum + "**"); out = out.concat(blocks(inner, o));
        }
        else out = out.concat(blocks(nd.k, o));
      });
      flush();
      return out;
    }
    function fromHtml(html, opt){
      if (!html) return "";
      return blocks(parse(String(html)).k, opt || {}).join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
    }

    /* ---------------- drawings (SVG) ----------------
       A drawing is shown as a picture, and a picture must be flawless XML: one
       "&nbsp;" and nothing is seen. So it is taken apart tag by tag and written anew:
       names of signs become the signs, quotes are put where they are missing, a shape
       that was left open is closed, whatever could run or reach out is left out. It
       gets its size, and a ground of its own, or black lines would vanish on the dark
       paper. Colours that were names of the page it came from (var(--x)) become real.
       Answer: { s: the drawing, w, h, note } or { error: what is wrong with it }.
       note: it leans on the style of another page, so it may not look as it should. */
    var SIGNS = { nbsp:160, mdash:8212, ndash:8211, hellip:8230, times:215, divide:247, deg:176, micro:181, middot:183, plusmn:177, minus:8722, rarr:8594, larr:8592,
      uarr:8593, darr:8595, harr:8596, le:8804, ge:8805, ne:8800, asymp:8776, infin:8734, radic:8730, sum:8721, int:8747, part:8706, nabla:8711, prop:8733, sup1:185, sup2:178, sup3:179,
      frac12:189, frac14:188, alpha:945, beta:946, gamma:947, delta:948, epsilon:949, eta:951, theta:952, kappa:954, lambda:955, mu:956, nu:957, pi:960, rho:961, sigma:963,
      tau:964, phi:966, chi:967, psi:968, omega:969, Gamma:915, Delta:916, Theta:920, Lambda:923, Pi:928, Sigma:931, Phi:934, Psi:936, Omega:937, bull:8226, prime:8242,
      lsquo:8216, rsquo:8217, ldquo:8220, rdquo:8221, copy:169, reg:174, ohm:937 };
    var GONE = { script:1, foreignobject:1, iframe:1, object:1, embed:1, audio:1, video:1, canvas:1, metadata:1, handler:1, listener:1 };   /* with all that is in them */
    var SHAPE = { path:1, rect:1, circle:1, ellipse:1, line:1, polyline:1, polygon:1, image:1, use:1, stop:1 }, WITHIN = /^(title|desc|animate|set$|mpath)/;
    var INK = "#1a1d1b", PALE = "#e9eeea";
    function signs(t){                                   /* only & and what follows it; quotes and < are seen to elsewhere */
      if (t.indexOf("&") < 0) return t;
      return t.replace(/&(#\d+;|#x[0-9a-fA-F]+;|[a-zA-Z][a-zA-Z0-9]*;)?/g, function(x, e){
        if (!e) return "&amp;";
        if (e.charAt(0) === "#" || /^(amp|lt|gt|quot|apos);$/.test(e)) return x;
        e = e.slice(0, -1); return Object.prototype.hasOwnProperty.call(SIGNS, e) ? "&#" + SIGNS[e] + ";" : e;
      });
    }
    /* a colour that only the other page knew: its spare value, or dark for lines and letters and pale for areas */
    function real(v, dark){
      for (var i = 0; i < 4 && v.indexOf("var(") >= 0; i++) v = v.replace(/var\(\s*--[\w-]+\s*(?:,\s*((?:[^()]|\([^()]*\))*))?\)/g, function(m, d){ return d && d.trim() ? d.trim() : (dark ? INK : PALE); });
      return v;
    }
    function svg(src){
      src = String(src || "");
      if (typeof Tikz === "object" && Tikz.is(src)) return Tikz.svg(src);           /* a drawing in TikZ: the block after this one */
      if (/^data:image\/svg/i.test(src)) try {                                 /* the same thing packed as data */
        var c = src.indexOf(","), d = src.slice(c + 1);
        src = /;base64/i.test(src.slice(0, c)) ? decodeURIComponent(atob(d.replace(/\s+/g, "")).replace(/[^]/g, function(x){ return "%" + ("0" + x.charCodeAt(0).toString(16)).slice(-2); })) : decodeURIComponent(d);
      } catch (e) { return { error: "its data cannot be read" }; }
      var s = src.replace(/<!--[\s\S]*?-->/g, "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, function(m, x){ return x.replace(/&/g, "&amp;").replace(/</g, "&lt;"); });
      var re = /<(\/?)([a-zA-Z][\w:.-]*)((?:"[^"]*"|'[^']*'|[^'"<>])*)>|[^<]+|</g, at = /([^\s"'<>\/=]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'<>]+))?/g;
      var out = [], up = [], m, a, root = null, classes = false, styles = false, link = false;
      re.lastIndex = s.search(/<svg[\s>]/i); if (re.lastIndex < 0 || !/<svg[\s>]/i.test(s)) return { error: "there is no <svg> in it" };
      while ((m = re.exec(s))){
        if (!m[2]){
          if (m[0] === "<") return { error: "a < that is not the start of a tag, near \"" + s.substr(m.index, 40) + "\"" };
          out.push(/[&>]/.test(m[0]) ? signs(m[0]).replace(/>/g, "&gt;") : m[0]); continue;
        }
        var name = m[2].replace(/^svg:/, ""), low = name.toLowerCase(), top = up[up.length - 1];
        if (m[1]){
          while (up.length > 1 && up[up.length - 1] !== name && SHAPE[up[up.length - 1]]) out.push("</" + up.pop() + ">");
          if (up.pop() !== name) return { error: "</" + name + "> closes something that is not open" };
          out.push("</" + name + ">"); if (!up.length) break;
          continue;
        }
        var shut = /\/\s*$/.test(m[3]);
        if (GONE[low] === 1 || name.indexOf(":") >= 0){
          if (!shut){ var e = s.slice(re.lastIndex).search(new RegExp("</" + m[2].replace(/[.]/g, "\\.") + "\\s*>", "i")); if (e < 0) return { error: "<" + m[2] + "> is never closed" }; re.lastIndex = s.indexOf(">", re.lastIndex + e) + 1; }
          continue;
        }
        if (top && SHAPE[top] && !WITHIN.test(low)){ out.push("</" + up.pop() + ">"); }
        if (low === "style") styles = true;
        var seen = {}, tag = "<" + name, letters = low === "text" || low === "tspan" || low === "textpath"; at.lastIndex = 0;
        while ((a = at.exec(m[3]))){
          var k = a[1], v = a[2], q;
          if (v == null || seen[k] === 1 || /^on/i.test(k) || k === "xmlns" || (k.indexOf(":") >= 0 && !/^(xlink|xml):/.test(k))) continue;
          q = v.charAt(0); if (q === '"' || q === "'") v = v.slice(1, -1); else if (shut && /\/$/.test(v)) v = v.slice(0, -1);
          if (/^(xlink:)?href$/i.test(k) && !/^\s*(#|data:image\/)/i.test(v)) continue;
          if (/^viewbox$/i.test(k)) k = "viewBox";
          if (k === "attributeName" && /href/i.test(v)) v = "none";
          if (k === "class") classes = true;
          if (v.indexOf("var(") >= 0) v = k === "style" ? v.replace(/([\w-]+)(\s*:\s*)([^;]*)/g, function(x, p, c, y){ return p + c + real(y, letters || !/fill|background/.test(p)); }) : real(v, letters || !/^(fill|stop-color)$/.test(k));
          if (k.slice(0, 6) === "xlink:") link = true;
          seen[k] = 1; if (/[&<"]/.test(v)) v = signs(v).replace(/</g, "&lt;").replace(/"/g, "&quot;");
          if (!root) seen["$" + k] = v; else tag += " " + k + '="' + v + '"';
        }
        if (!root){ root = seen; root.at = out.length; out.push(""); up.push(name); if (shut) return { error: "it is empty" }; continue; }
        out.push(tag + (shut ? "/>" : ">")); if (!shut) up.push(name);
      }
      if (up.length) return { error: up.length > 1 ? "<" + up[up.length - 1] + "> is never closed" : "it is cut off: it does not end with </svg>" };
      var get = function(k){ return root["$" + k] || ""; }, len = function(x){ x = /^\s*([\d.]+)\s*(px)?\s*$/.exec(x); return x ? Number(x[1]) : 0; };
      var vb = get("viewBox").trim().split(/[\s,]+/).map(Number), w = len(get("width")), h = len(get("height"));
      if (vb.length !== 4 || !vb.every(function(x){ return isFinite(x); }) || !(vb[2] > 0 && vb[3] > 0)) vb = null;
      if (vb){ if (!w && !h){ w = vb[2]; h = vb[3]; } else if (!w) w = h * vb[2] / vb[3]; else if (!h) h = w * vb[3] / vb[2]; }
      if (!w || !h){ w = w || 640; h = h || 400; }
      if (!vb) vb = [0, 0, w, h];
      var big = Math.max(1, 480 / w); w = Math.round(w * big); h = Math.max(1, Math.round(h * big));        /* a small one is drawn larger: it stays sharp */
      var css = get("style"), bg = /(?:^|;)\s*background(?:-color)?\s*:\s*([#\w(),.%\s-]+)/i.exec(css), rest = "";
      css = css.replace(/(^|;)\s*(?:(?:min-|max-)?(?:width|height)|position|display|margin[\w-]*|background[\w-]*)\s*:[^;]*/gi, "$1").replace(/^[;\s]+/, "");
      Object.keys(root).forEach(function(k){ if (k.charAt(0) === "$" && !/^\$(width|height|viewBox|style)$/.test(k)) rest += " " + k.slice(1) + '="' + root[k] + '"'; });
      bg = bg && !/^(none|transparent|inherit|initial)\b/i.test(bg[1].trim()) ? bg[1].trim() : "#fff";
      out[root.at] = '<svg xmlns="http://www.w3.org/2000/svg"' + (link ? ' xmlns:xlink="http://www.w3.org/1999/xlink"' : "") + rest + (css ? ' style="' + css + '"' : "") +
        ' width="' + w + '" height="' + h + '" viewBox="' + vb.join(" ") + '"><rect x="' + vb[0] + '" y="' + vb[1] + '" width="' + vb[2] + '" height="' + vb[3] + '" fill="' + bg + '"/>';
      return { s: out.join(""), w: w, h: h, note: classes && !styles ? "it uses classes, but has no <style> that says what they look like" : "" };
    }
    /* the page's picture block, as the app writes it; it is at most as wide as it needs to be */
    function picture(id, w, h, cap){
      return '<figure class="imgblock" contenteditable="false" data-img="' + esc(id) + '" data-pct="' + Math.max(35, Math.min(100, Math.round((w || 722) / 7.22))) + '" data-align="left"' +
        (w && h ? ' data-ar="' + (w / h).toFixed(4) + '"' : "") + (cap ? ' data-cap="' + esc(cap) + '"' : "") + "></figure>";
    }

    return { toHtml: toHtml, fromHtml: fromHtml, looks: looks, esc: esc, svg: svg, picture: picture };
  })();
  /* MG-07 words: end */
