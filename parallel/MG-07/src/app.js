  /* MG-07 from Claude: begin ================================================
     What is pasted keeps its shape. An answer of Claude (or ChatGPT, or a Google
     Doc) used to fall apart on the way in: the cells of a table ran together, every
     formula came out twice as loose letters, links lost their address, and the text
     behind a Copy button, which is Markdown, stayed full of ## and **.
     Two ways in, one result, the page's own markup:
       with formatting   tidyWords() takes the copied piece of a web page apart
       as plain text     C.Md.toHtml(), if the text is Markdown (C.Md.looks)
     Stored notes are not touched; what is pasted is ordinary page content. */
  var CLIP = { b:"b", strong:"b", i:"i", em:"i", u:"u", ins:"u", s:"s", strike:"s", del:"s", sub:"sub", sup:"sup", code:"code", kbd:"code", samp:"code" };
  var CLIP_SKIP = { script:1, style:1, meta:1, link:1, title:1, head:1, noscript:1, template:1, button:1, select:1, textarea:1, svg:1, iframe:1, object:1, audio:1, video:1, "mjx-assistive-mml":1 };
  var CLIP_BLOCK = "p,div,h1,h2,h3,h4,h5,h6,ul,ol,li,pre,blockquote,hr,table,figure,section,article,details,dl,dd,dt";

  /* A piece of a web page -> { html, shape }. shape: it holds something that plain
     text could not carry. The copied page is read as a document of its own, so nothing
     in it can run, and nothing is loaded. figure(src, caption) keeps a picture. */
  function tidyWords(html, figure){
    var doc = new DOMParser().parseFromString(String(html || ""), "text/html"), E = C.Md.esc, shape = false;
    function cls(el){ return " " + (el.getAttribute("class") || "") + " "; }
    function sty(el){ return (el.getAttribute("style") || "").replace(/\s+/g, "").toLowerCase(); }
    function formula(el){
      var c = cls(el), t = el.tagName.toLowerCase(), tex = null, note;
      if (t === "span" && c.indexOf(" math ") >= 0 && el.hasAttribute("data-tex")) tex = el.getAttribute("data-tex");       /* our own */
      else if (el.hasAttribute("data-math")) tex = el.getAttribute("data-math");                                            /* Gemini */
      else if (/ katex(-display)? /.test(c) || t === "math" || t === "mjx-container"){
        note = el.querySelector('annotation[encoding="application/x-tex"]'); if (!note) return null; tex = note.textContent;
      }
      if (tex == null || !String(tex).trim()) return null;
      var block = / (block|katex-display|math-block|math-display) /.test(c) || !!(el.closest && el.closest(".katex-display,.math-block,.math-display")) ||
                  el.getAttribute("display") === "true" || el.getAttribute("display") === "block";
      shape = true;
      return '<span class="math' + (block ? " block" : "") + '" data-tex="' + E(String(tex).trim()) + '" contenteditable="false"></span>';
    }
    function kids(el, pre){ var s = "", k; for (k = el.firstChild; k; k = k.nextSibling) s += walk(k, pre); return s; }
    /* words only: what stands in a heading, a cell, a line */
    function line(el){
      return kids(el, false).replace(/<\/(p|div|h[1-3]|li|blockquote|pre|ul|ol|table)>\s*(?=\S)/g, "<br>").replace(/<\/?(p|div|h[1-3]|li|ul|ol|blockquote|pre|table|tbody|thead|tr|td|th)( [^>]*)?>/g, "")
        .replace(/(<br>\s*)+$/, "").trim();
    }
    function isBlocky(el){ return !!(el.querySelector && el.querySelector(CLIP_BLOCK)); }
    function table(el){
      var rows = [], all = el.rows ? Array.prototype.slice.call(el.rows) : [];
      if (el.querySelector("table") || (all.length < 2 && !(all[0] && all[0].cells.length > 1))) return kids(el, false);     /* a table that only arranges a page */
      all.forEach(function(r, ri){
        var s = "";
        Array.prototype.forEach.call(r.cells, function(c){
          var a = (c.getAttribute("align") || "") + sty(c), th = c.tagName === "TH" || (ri === 0 && !!r.parentNode && r.parentNode.tagName === "THEAD"), t = th ? "th" : "td";
          s += "<" + t + (/right/.test(a) ? ' class="ar"' : (/center/.test(a) ? ' class="ac"' : "")) + ">" + (line(c) || "<br>") + "</" + t + ">";
          for (var x = 1; x < Math.min(12, c.colSpan || 1); x++) s += "<" + t + "><br></" + t + ">";
        });
        if (s) rows.push({ s: "<tr>" + s + "</tr>", head: /^<th/.test(s) && !rows.length });
      });
      if (!rows.length) return "";
      shape = true;
      var head = rows[0].head ? "<thead>" + rows.shift().s + "</thead>" : "";
      return '<table class="mdt">' + head + "<tbody>" + rows.map(function(r){ return r.s; }).join("") + "</tbody></table>";
    }
    function walk(n, pre){
      if (n.nodeType === 3){ var tx = n.nodeValue; return E(pre ? tx : tx.replace(/[ \t\r\n\f]+/g, " ")).replace(/&quot;/g, '"'); }
      if (n.nodeType !== 1) return "";
      var t = n.tagName.toLowerCase(), c = cls(n), st = sty(n), s, f = formula(n);
      if (f != null) return f;
      if (CLIP_SKIP[t] === 1 || c.indexOf(" katex-html ") >= 0 || n.hasAttribute("hidden")) return "";
      if (t === "br") return "<br>";
      if (t === "hr"){ shape = true; return "<hr>"; }
      if (/^h[1-6]$/.test(t)){ s = line(n); if (!s) return ""; shape = true; t = "h" + Math.min(3, Number(t.charAt(1))); return "<" + t + ">" + s + "</" + t + ">"; }
      if (t === "table") return table(n);
      if (t === "pre" || (/white-space:pre(;|$)/.test(st) && /monospace|consolas|menlo|courier/.test(st) && n.children.length)){
        s = n.tagName === "PRE" ? n.textContent : Array.prototype.map.call(n.childNodes, function(x){ return x.textContent; }).join("\n");
        s = s.replace(/^\n|\s+$/g, ""); if (!s.trim()) return "";
        if (n.tagName !== "PRE" && s.indexOf("\n") < 0) return E(s);                                                        /* one line out of an editor is a word, not a program */
        shape = true; return "<pre>" + E(s).replace(/&quot;/g, '"') + "</pre>";
      }
      if (t === "ul" || t === "ol"){
        s = ""; var todo = false;
        Array.prototype.forEach.call(n.children, function(li){
          if (li.tagName === "UL" || li.tagName === "OL"){ s += walk(li, false); return; }
          var box = li.querySelector && li.querySelector("input[type=checkbox]"), own = / todo /.test(cls(li)), done = own ? / done /.test(cls(li)) : !!(box && box.hasAttribute("checked"));
          if (box && box.closest("li") !== li) box = null;
          var w = kids(li, false).trim().replace(/^<(p|div)>([\s\S]*?)<\/\1>/, "$2").replace(/<\/(p|div)>\s*<\1>/g, "<br>").replace(/<\/?(p|div)>/g, "").trim();
          if (box || own) todo = true;
          if (w) s += "<li" + (box || own ? ' class="todo' + (done ? " done" : "") + '"' : "") + ">" + w + "</li>";
        });
        if (!s) return "";
        shape = true; var from = parseInt(n.getAttribute("start"), 10);
        return "<" + t + (todo ? ' class="todolist"' : "") + (t === "ol" && from > 1 ? ' start="' + from + '"' : "") + ">" + s + "</" + t + ">";
      }
      if (t === "blockquote"){ s = blocky(n); if (!s) return ""; shape = true; return "<blockquote>" + s.replace(/^<(p|div)>([\s\S]*)<\/\1>$/, function(m, x, y){ return y.indexOf("<" + x) < 0 ? y : m; }) + "</blockquote>"; }
      if (t === "a"){
        s = kids(n, pre); var href = n.getAttribute("href") || "", to = n.getAttribute("data-to") || "";
        if (!s.trim()) return s;
        if (/^n[tb]:/.test(to) && /^#\//.test(href)){ shape = true; return '<a class="ilink" data-to="' + E(to) + '" href="' + E(href) + '">' + s + "</a>"; }
        if (/^(https?:|mailto:)/i.test(href) && !isBlocky(n)){ shape = true; return '<a class="ilink ext" href="' + E(href) + '" target="_blank" rel="noopener">' + s + "</a>"; }
        return s;
      }
      if (t === "img"){
        var src = n.getAttribute("src") || "", al = n.getAttribute("alt") || "";
        if (/^data:image\//i.test(src) && figure){ shape = true; return figure(src, al); }
        return "";
      }
      if (t === "figure" && n.hasAttribute("data-img")) return "";                                                          /* a picture of the app's own page: only its name is here */
      if (CLIP[t]){
        s = kids(n, pre);
        /* Google Docs wraps the whole piece in a <b> that is not bold */
        if (!s.trim() || /font-weight:(normal|400)/.test(st)) return s;
        shape = true; return "<" + CLIP[t] + ">" + s + "</" + CLIP[t] + ">";
      }
      if (t === "span" || t === "font" || t === "mark"){
        s = kids(n, pre); if (!s.trim()) return s;
        if (/font-weight:(bold|[6-9]00)/.test(st)){ s = "<b>" + s + "</b>"; shape = true; }
        if (/font-style:italic/.test(st)){ s = "<i>" + s + "</i>"; shape = true; }
        if (/text-decoration[^;]*underline/.test(st) && !(n.closest && n.closest("a"))){ s = "<u>" + s + "</u>"; shape = true; }
        if (/vertical-align:super/.test(st)){ s = "<sup>" + s + "</sup>"; shape = true; } else if (/vertical-align:sub/.test(st)){ s = "<sub>" + s + "</sub>"; shape = true; }
        return s;
      }
      if (t === "p" || t === "div" || t === "section" || t === "article" || t === "dt" || t === "dd" || t === "summary"){
        if (isBlocky(n)) return blocky(n);
        s = kids(n, pre).trim(); if (!s || /^(<br>\s*)+$/.test(s)) return "";
        if (/^<i data-pic="\d+"><\/i>$/.test(s)) return s;                                                                   /* a picture stands by itself */
        t = t === "div" ? "div" : "p"; return "<" + t + ">" + s + "</" + t + ">";
      }
      return kids(n, pre);
    }
    /* blocks and loose words side by side: the loose words become a line of their own */
    function blocky(el){
      var out = "", run = "";
      function flush(){ var r = run.trim(); run = ""; if (r && !/^(<br>\s*)+$/.test(r)) out += "<p>" + r + "</p>"; }
      for (var k = el.firstChild; k; k = k.nextSibling){
        var s = walk(k, false), blk = /^\s*<(p|div|h[1-3]|ul|ol|pre|blockquote|hr|table|figure|details)[ >]/.test(s) || /^\s*(<span class="math block"|<i data-pic=)/.test(s);
        if (blk){ flush(); out += /^\s*<span/.test(s) ? "<p>" + s.trim() + "</p>" : s; } else run += s;
      }
      flush(); return out;
    }
    var out = blocky(doc.body);
    /* one plain paragraph is only words: they go in where the caret is */
    var one = /^<(p|div)>((?:(?!<\/?(?:p|div)[ >])[\s\S])*)<\/\1>$/.exec(out);
    return { html: one ? one[2] : out, shape: shape };
  }

  /* Puts markup into the page where the caret is. Words go into the sentence; a table,
     a heading or a list goes between two paragraphs, never inside one. */
  function insertWords(host, html){
    var box = document.createElement("div"); box.innerHTML = html;
    var sel = window.getSelection(), r = null, node, top, last, kidsOf = Array.prototype.slice.call(box.childNodes);
    if (!kidsOf.length) return [];
    if (sel && sel.rangeCount && host.contains(sel.anchorNode)){ r = sel.getRangeAt(0); if (!r.collapsed) r.deleteContents(); }
    var blocks = kidsOf.some(function(k){ return k.nodeType === 1 && /^(P|DIV|H[1-6]|UL|OL|PRE|BLOCKQUOTE|HR|TABLE|FIGURE|DETAILS)$/.test(k.tagName); });
    node = r ? r.startContainer : null;
    var el = node && (node.nodeType === 1 ? node : node.parentElement), tight = el && el !== host && el.closest("td,th,pre,summary,h1,h2,h3,.cotitle");
    if (tight && host.contains(tight) && blocks){                  /* there is no room for blocks in here: their words, line by line */
      var words = tight.tagName === "PRE" ? box.innerText || box.textContent : kidsOf.map(function(k){ return (k.textContent || "").trim(); }).filter(Boolean).join(" ");
      kidsOf = [document.createTextNode(words)]; blocks = false;
    }
    var frag = document.createDocumentFragment(); kidsOf.forEach(function(k){ frag.appendChild(k); });
    last = kidsOf[kidsOf.length - 1];
    if (!r) host.appendChild(frag);
    else if (!blocks) r.insertNode(frag);
    else {
      top = node; while (top && top !== host && top.parentNode !== host) top = top.parentNode;
      if (!top || top === host){ r.insertNode(frag); }
      else if (/^(P|DIV)$/.test(top.tagName) && !top.className || top.nodeType === 3){
        /* cut the paragraph in two at the caret and lay the piece between the halves */
        var tail = document.createRange(); tail.setStart(r.startContainer, r.startOffset); tail.setEndAfter(top.nodeType === 3 ? top : (top.lastChild || top));
        if (top.nodeType === 3) tail.setEnd(top, top.length);
        var rest = tail.extractContents(), hasRest = (rest.textContent || "").trim() || (rest.querySelector && rest.querySelector("img,figure,span.math,.filechip,.pracpin"));
        var after = top.nextSibling; host.insertBefore(frag, after);
        if (hasRest && last !== kidsOf[0] && last.nodeType === 1 && last.tagName === "P" && !last.textContent && !last.querySelector("figure,span.math")){ last.remove(); kidsOf.pop(); last = kidsOf[kidsOf.length - 1]; }
        if (hasRest){ var p2; if (top.nodeType === 3) p2 = rest; else { p2 = top.cloneNode(false); p2.removeAttribute("id"); p2.appendChild(rest); } host.insertBefore(p2, after); }
        if (top.nodeType === 1 && !(top.textContent || "").trim() && !top.querySelector("img,figure,span.math,.filechip,.pracpin,.anchor")) top.remove();
        else if (top.nodeType === 1 && !top.firstChild) top.appendChild(document.createElement("br"));
      } else host.insertBefore(frag, top.nextSibling);
    }
    /* below a table or a picture there must be a line to go on writing in */
    if (blocks && last && last.nodeType === 1 && /^(TABLE|FIGURE|PRE|BLOCKQUOTE|HR|DETAILS)$/.test(last.tagName) && last.parentNode && !last.nextElementSibling){
      var line = document.createElement("p"); line.appendChild(document.createElement("br")); last.parentNode.insertBefore(line, last.nextSibling); last = line; kidsOf.push(line);
    }
    /* the caret behind what came in */
    if (sel && last && last.parentNode){
      var c = document.createRange();
      if (last.nodeType === 1 && blocks && /^(P|DIV|LI|H[1-3])$/.test(last.tagName)){ c.selectNodeContents(last); c.collapse(!last.textContent.trim()); }
      else { c.setStartAfter(last); c.collapse(true); }
      sel.removeAllRanges(); sel.addRange(c);
    }
    return kidsOf;
  }

  /* What the clipboard holds, onto the page (host: the page or a sheet). */
  function pasteWords(host, html, text){
    var pics = [], id = activeNoteId();
    function keep(src, cap){
      var p = { cap: cap || "" };
      if (/^data:(?!image\/svg)/i.test(src)) p.blob = C.dataToBlob(src.replace(/\s+/g, ""));
      else { var d = C.Md.svg(src); if (d.error) return ""; p.blob = new Blob([d.s], { type: "image/svg+xml" }); p.w = d.w; p.h = d.h; }
      if (!p.blob || !id) return "";
      pics.push(p); return '<i data-pic="' + (pics.length - 1) + '"></i>';
    }
    var rich = html ? tidyWords(html, keep) : null, out = null;
    if (rich && rich.shape) out = rich.html;
    else if (C.Md.looks(text)){ pics = []; out = C.Md.toHtml(text, { figure: keep }); }
    else if (rich && !String(text || "").trim()) out = rich.html;
    if (host.id !== "pracText" && typeof snapText === "function") snapText();
    if (out == null){
      host.focus(); document.execCommand("insertText", false, text || "");
      saveHost(host); return Promise.resolve();
    }
    return Promise.all(pics.map(function(p){
      return (p.w ? Promise.resolve(p) : new Promise(function(res){
        var u = URL.createObjectURL(p.blob), im = new Image();
        im.onload = function(){ p.w = im.naturalWidth; p.h = im.naturalHeight; URL.revokeObjectURL(u); res(p); };
        im.onerror = function(){ URL.revokeObjectURL(u); res(null); };
        im.src = u;
      })).then(function(x){ return x ? C.createImage(id, x.blob, x.w, x.h).then(function(a){ x.id = a.id; }) : null; });
    })).then(function(){
      out = out.replace(/<i data-pic="(\d+)"><\/i>/g, function(m, k){ var p = pics[+k]; return p && p.id ? C.Md.picture(p.id, p.w, p.h, p.cap) : ""; });
      backOnPage(host, id);
      var put = insertWords(host, out);
      renderMath(host);
      return (pics.length ? hydrateImages() : Promise.resolve()).then(function(){
        if (put.length && host.id !== "pracText" && typeof snapText === "function") snapText();
        if (typeof paintChecklist === "function" && host.id !== "pracText") paintChecklist();
        return saveHost(host);
      });
    }).catch(function(e){ say("Could not paste that: " + (e && e.message ? e.message : e)); });
  }
  /* a web link on the page opens, in a tab of its own; the page stays where it is */
  onEditHost("click", function(e){
    var a = e.target.closest ? e.target.closest("a.ilink.ext") : null, href = a && a.getAttribute("href");
    if (!href || !/^(https?:|mailto:)/i.test(href)) return;
    var s = window.getSelection(); if (s && !s.isCollapsed) return;           /* he is marking words, not following them */
    e.preventDefault(); window.open(href, "_blank", "noopener");
  });
  /* Tab goes from cell to cell, and makes a new row at the end, as in any table */
  onEditHost("keydown", function(e){
    if (e.key !== "Tab") return;
    var s = window.getSelection(), n = s && s.anchorNode, el = n && (n.nodeType === 1 ? n : n.parentElement), cell = el && el.closest && el.closest("table.mdt td, table.mdt th");
    if (!cell) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var t = cell.closest("table"), all = Array.prototype.slice.call(t.querySelectorAll("th,td")), i = all.indexOf(cell) + (e.shiftKey ? -1 : 1);
    if (i < 0) return;
    if (i >= all.length){
      var tr = cell.parentNode.cloneNode(true); Array.prototype.forEach.call(tr.children, function(c){ c.innerHTML = "<br>"; });
      (t.tBodies[t.tBodies.length - 1] || t).appendChild(tr); all = Array.prototype.slice.call(t.querySelectorAll("th,td"));
    }
    var r = document.createRange(); r.selectNodeContents(all[i]); r.collapse(false); s.removeAllRanges(); s.addRange(r);
    if (activeTextHost().id === "pracText") flushPractice(); else markDirty();
  }, true);
  /* MG-07 from Claude: end ================================================ */
