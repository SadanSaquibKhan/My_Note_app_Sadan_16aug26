  /* ================= MG-05: the interface layer, begin =================
     The writing screen: two slim rows where seven stood. One for the app and the
     page, one for the pen, which turns into the typing tools while you type and
     back when the pen comes near; both faces are the same height, so the page
     never moves.
     Nothing here does what a button did not already do: every new control presses
     the old one, and the old one keeps its id, its words and its wiring. The bars
     are moved by this script at start-up, not in the markup, so the file stays easy
     to merge. If anything in here fails, the old look is what is left.
     It touches no stored note. Where the pen's tools stand is remembered on this
     device only (localStorage), because a tablet and a laptop want different places. */
  var m5 = { on: false, type: false, pos: {}, popOf: null, popWas: null, menuOf: null, held: 0 };
  var M5_KEY = "margin-m5";
  /* id, icon, the few words that say what it is, and (if it can do more) what the pen is told when it rests on it */
  var M5_NAMES = {
    chromeHome: ["house", "Home"], chromeNew: ["plus", "Open another notebook"], backBtn: ["arrow-left", "Back"], navBack: ["arrow-left", "Back to where I was"], navFwd: ["arrow-right", "Forward again"],
    gUndo: ["undo-2", "Undo", "Undo. Hold: keep going"], gRedo: ["redo-2", "Redo", "Redo. Hold: keep going"], recBtn: ["mic", "Record"], pracBtn: ["notebook-pen", "Working sheet"],
    sumBtn: ["sticky-note", "Short notes"], switchBtn: ["search", "Go to any page"], syncChip: ["refresh-cw", "Sync now"],
    starBtn: ["star", "Star"], markBtn: ["bookmark", "Bookmark"], pinBtn: ["pin", "Pin to top"], outlineBtn: ["list-tree", "Outline"],
    jumpTop: ["arrow-up-to-line", "Top of the page"], jumpBottom: ["arrow-down-to-line", "End of the page"], replayBtn: ["history", "Watch it redraw"],
    srcBadge: ["link", "Linked pages"], lockBtn: ["lock", "Lock the zoom"], immerseBtn: ["eye-off", "Only the page"], fullScrBtn: ["maximize", "Full screen"],
    themeBtn: ["moon", "Dark paper"], topTabsBtn: ["panel-top", "Notebook tabs"], captureBtn: ["square-pen", "Quick note"],
    dataBtn: ["archive", "Backup and data"], setBtn: ["settings", "Settings"], helpBtn: ["circle-question-mark", "Keyboard help"],
    tool_pen: ["pen", "Pen", "Pen. Tap again: colour, thickness"], tool_pencil: ["pencil", "Pencil", "Pencil. Tap again: colour, thickness"], tool_marker: ["highlighter", "Marker", "Marker. Tap again: colour, thickness"],
    tool_eraser: ["eraser", "Eraser", "Eraser. Tap again: kind, size"], tool_lasso: ["lasso", "Lasso", "Lasso. Tap again: box or free"],
    rulerBtn: ["ruler", "Ruler"], fmtBold: ["bold", "Bold"], fmtItalic: ["italic", "Italic"], fmtUnder: ["underline", "Underline"], fmtStrike: ["strikethrough", "Strike through"],
    fmtSup: ["superscript", "Raised"], fmtSub: ["subscript", "Lowered"], fmtUl: ["list", "Bullets"], fmtOl: ["list-ordered", "Numbers"], fmtTodo: ["square-check-big", "Tick box"],
    fmtH1: ["heading-1", "Title"], fmtH2: ["heading-2", "Heading"], fmtH3: ["heading-3", "Small heading"], fmtBody: ["pilcrow", "Plain text"], fmtClear: ["remove-formatting", "Clear the styling"],
    imgBtn: ["image", "Picture"], camBtn: ["camera", "Camera"], fileBtn: ["paperclip", "File"], pdfPagesBtn: ["file-plus", "PDF as pages"], mathBtn: ["sigma", "Formula"],
    calloutBtn: ["message-square-quote", "Callout"], codeBtn: ["code", "Code"], linkBtn: ["link", "Link"], quoteBtn: ["quote", "Quote"], ruleBtn: ["minus", "Line across"],
    foldBtn: ["chevron-down", "Folding part"], tagBtn: ["tag", "Tags"], findBtn: ["text-search", "Find on this page"], mdBtn: ["file-text", "Save as text"], pngBtn: ["image", "Writing as a picture"], printBtn: ["printer", "Print or PDF"],
    edgeList: ["file-text", "Pages", "Pages. Hold: stay open"], edgeSec: ["layers", "Sections", "Sections. Hold: stay open"], edgeRail: ["notebook", "Notebooks", "Notebooks. Hold: stay open"]
  };
  /* what stands in the two rows; the rest is one tap further, behind the dots or a second tap */
  var M5_ROW = ["noteTitle", "gUndo", "gRedo", "recBtn", "pracBtn", "sumBtn", "switchBtn", "syncChip", "saveState",
                "tool_pen", "tool_pencil", "tool_marker", "tool_eraser", "tool_lasso", "inkColours", "inkWidths",
                "fmtBold", "fmtItalic", "fmtUnder", "fmtUl", "fmtOl", "fmtTodo", "findBtn"];

  function m5El(tag, cls, txt){ var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }
  function m5Ico(el, name){ if (el){ el.setAttribute("data-i", name); el.style.setProperty("--ico", "var(--i-" + name + ")"); } return el; }
  function m5Btn(name, label, fn, cls){                     /* a label that ends in dots opens a menu */
    var b = m5El("button", (cls || "m5btn") + " m5on");
    b.type = "button"; if (/\u2026$/.test(label)){ label = label.slice(0, -1); b.setAttribute("aria-haspopup", "menu"); }
    b.title = label; b.setAttribute("aria-label", label); m5Ico(b, name);
    b.addEventListener("mousedown", function(e){ e.preventDefault(); });          /* the caret stays where it was */
    b.addEventListener("click", function(e){ e.preventDefault(); fn(b); });
    return b;
  }
  function m5Keep(){ try { localStorage.setItem(M5_KEY, JSON.stringify(m5.pos)); } catch (e) {} }

  /* ---- a menu: rows that press the buttons they stand for ---- */
  function m5Close(){ if (m5.menu) m5.menu.hidden = true; m5.menuOf = null; }
  function m5Open(from, fill){
    if (m5.menuOf === from && !m5.menu.hidden) return m5Close();
    closeFavPop();
    m5.menu.textContent = ""; fill(m5.menu); m5.menu.hidden = false; m5.menu.scrollTop = 0; m5.menuOf = from; m5Place(m5.menu, from);
  }
  function m5Place(m, from){
    var r = from.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight, w = m.offsetWidth, h = m.offsetHeight;
    var side = document.body.classList.contains("m5up") && from.closest("#inkTools");
    var x = side ? (r.left > vw / 2 ? r.left - w - 8 : r.right + 8) : r.left + r.width / 2 - w / 2;
    var y = side ? r.top : r.bottom + 7;
    if (!side && y + h > vh - 8 && r.top - 7 - h > 8) y = r.top - 7 - h;
    m.style.left = Math.max(8, Math.min(x, vw - w - 8)) + "px";
    m.style.top = Math.max(8, Math.min(y, vh - h - 8)) + "px";
  }
  function m5Is(el){ return el.getAttribute("aria-pressed") === "true" || el.classList.contains("on"); }
  function m5Item(id, words){
    var el = $(id), n = M5_NAMES[id];
    if (!el || el.hidden) return null;                       /* put away in Settings: it stays away */
    var b = m5El("button", "m5item" + (m5Is(el) ? " on" : ""), words || n[1]);
    b.type = "button"; b.disabled = !!el.disabled; b.setAttribute("data-for", id); b.style.setProperty("--ico", "var(--i-" + (id === "themeBtn" && document.body.classList.contains("dark") ? "sun" : n[0]) + ")");
    b.addEventListener("click", function(){ m5Close(); el.click(); });
    return b;
  }
  function m5Items(m, head, ids){
    var rows = ids.map(function(i){ return typeof i === "string" ? m5Item(i) : i; }).filter(Boolean);
    if (!rows.length) return;
    if (head) m.appendChild(m5El("h4", "", head));
    var g = m5El("div", "m5two"); rows.forEach(function(r){ g.appendChild(r); }); m.appendChild(g);
  }
  function m5Seg(list, now, fn){
    var s = m5El("div", "m5seg");
    list.forEach(function(p){
      var b = m5El("button", "", p[1]); b.type = "button"; b.setAttribute("aria-pressed", p[0] === now ? "true" : "false");
      b.addEventListener("click", function(){ fn(p[0]); }); s.appendChild(b);
    });
    return s;
  }
  function m5More(m){
    var page = !document.body.classList.contains("m5nopage");
    if (page){
      m5Items(m, "This page", ["starBtn", "markBtn", "pinBtn", "outlineBtn", "findBtn", "replayBtn", "jumpTop", "jumpBottom", m5Item("srcBadge", $("srcBadge").textContent)]);
      m.appendChild(m5El("h4", "", "Zoom"));
      var z = m5El("div", "m5seg"), num;
      [["zoomOut", "\u2212"], ["zoomLabel", ""], ["zoomIn", "+"]].forEach(function(p){
        var b = m5El("button", p[1] ? "" : "m5now", p[1] || $(p[0]).textContent); b.type = "button"; b.setAttribute("aria-label", $(p[0]).title || $(p[0]).getAttribute("aria-label"));
        if (!p[1]) num = b;
        b.addEventListener("click", function(){ $(p[0]).click(); setTimeout(function(){ num.textContent = $("zoomLabel").textContent; }, 60); }); z.appendChild(b);
      });
      m.appendChild(z);
      m.appendChild(m5El("h4", "", "What draws"));
      m.appendChild(m5Seg([["auto", "Pen only"], ["write", "Everything"], ["type", "Nothing"]], ink.mode, function(k){ m5Close(); $("mode_" + k).click(); }));
    }
    var home = null;
    if (m5.pos.on){ home = m5El("button", "m5item", "Pen tools back in the row"); home.type = "button"; home.style.setProperty("--ico", "var(--i-panel-top)"); home.addEventListener("click", function(){ m5Close(); m5Dock(); }); }
    m5Items(m, "Screen", [home].concat(page ? ["immerseBtn"] : [], ["fullScrBtn", "themeBtn", "topTabsBtn"], page ? ["lockBtn"] : []).concat(
      Array.prototype.map.call(page ? $("barRail").children : [], function(c){          /* a bar put away in Settings: its way back */
        if (/^(Typing|Pen)/.test(c.textContent)) return null;
        var b = m5El("button", "m5item", c.title); b.type = "button"; b.style.setProperty("--ico", "var(--i-panel-top)");
        b.addEventListener("click", function(){ m5Close(); c.click(); }); return b;
      })));
    m5Items(m, "Margin", ["navBack", "navFwd", "captureBtn", "switchBtn", "syncChip", "dataBtn", "setBtn", "helpBtn"]);
    var f = m5El("p", "m5foot", "Margin " + ($("buildTag") ? $("buildTag").textContent : "") + " \u00B7 " + $("saveWord").textContent); m.appendChild(f);
  }
  function m5Insert(m){ m5Items(m, "Put on the page", ["imgBtn", "camBtn", "fileBtn", "pdfPagesBtn", "mathBtn", "linkBtn", "calloutBtn", "quoteBtn", "codeBtn", "ruleBtn", "foldBtn", "tagBtn"]); }
  function m5Style(m){ m5Items(m, "Size of the words", ["fmtH1", "fmtH2", "fmtH3", "fmtBody"]); }
  function m5TypeMore(m){ m5Items(m, "Words", ["fmtStrike", "fmtSup", "fmtSub", "fmtClear"]); m5Items(m, "Save or print", ["mdBtn", "pngBtn", "printBtn"]); }
  function m5Colours(m){
    [["Colour of the words", "fmtColours"], ["Highlight", "fmtHighlights"]].forEach(function(p){
      m.appendChild(m5El("h4", "", p[0]));
      var d = m5El("div", "m5dots");
      Array.prototype.forEach.call($(p[1]).children, function(c){
        var b = m5El("button", "m5sw" + (c.classList.contains("none") ? " none" : "")); b.type = "button"; b.title = c.getAttribute("aria-label"); b.appendChild(m5El("i"));
        b.style.setProperty("--c", c.style.background); b.addEventListener("click", function(){ m5Close(); c.click(); }); d.appendChild(b);
      });
      m.appendChild(d);
    });
  }

  /* ---- the favourite pens, drawn as pens: the nib in its colour, a line in its thickness ---- */
  function m5PenSvg(p){
    var c = inkHex(p.colour), k = p.tool, w = Math.max(1.3, Math.min(7.5, p.width * (k === "marker" ? 1.5 : 1.35))).toFixed(1);
    var head = k === "marker"
      ? '<path d="M15.5 28v-7l9-4.5V28z" fill="' + c + '"/><path d="M13.5 27h13v4h-13z" fill="var(--m5-metal)"/>'
      : k === "pencil"
      ? '<path d="M20 15.5l5.5 12.5h-11z" fill="#e3c396"/><path d="M20 15.5l2.3 5.2h-4.6z" fill="' + c + '"/><path d="M14.5 28h11v3h-11z" fill="var(--m5-metal)"/>'
      : '<path d="M20 15.5c1 4 4.5 7 4.5 12.5h-9c0-5.5 3.5-8.5 4.5-12.5z" fill="' + c + '"/><path d="M15 27.5h10v3.5H15z" fill="var(--m5-metal)"/>';
    return '<svg viewBox="0 0 40 46" aria-hidden="true"><path d="M10 9c3.5-5 6.5-5 10 0s6.5 5 10 0" fill="none" stroke="' + c + '" stroke-width="' + w +
      '" stroke-linecap="round" opacity="' + (k === "marker" ? .5 : k === "pencil" ? .8 : 1) + '"/>' + head +
      '<path d="M' + (k === "marker" ? "13 31h14v20H13z" : "14.5 31h11v20h-11z") + '" fill="' + (k === "pencil" ? c : "var(--m5-body)") + '"/></svg>';
  }
  function m5PenName(p){
    var w = C.INK_WIDTHS.indexOf(p.width), t = p.tool.charAt(0).toUpperCase() + p.tool.slice(1);
    return t + ", " + (p.colour === "ink" ? "black" : /^#/.test(p.colour) ? "own colour" : p.colour) + (w < 0 ? "" : ", " + C.INK_WIDTH_LABELS[w].toLowerCase());
  }
  function m5Favs(){
    if (!m5.favs) return;
    m5.favs.textContent = "";
    presets.forEach(function(p, i){
      var b = m5El("button", "m5fav"); b.type = "button"; b.title = m5PenName(p) + ". Hold: keep the pen in hand here"; b.innerHTML = m5PenSvg(p);
      b.addEventListener("click", function(){
        if (Date.now() - m5.held < 700) return;
        if (b.getAttribute("aria-pressed") === "true"){ if (m5.popWas !== b) openFavPop(b, ink.tool); return; }
        $("penPresets").children[i].click();
      });
      b.addEventListener("contextmenu", function(e){ e.preventDefault(); m5.held = Date.now(); m5Store(i); });
      m5.favs.appendChild(b);
    });
    m5Marks();
  }
  function m5Store(i){ $("penPresets").children[i].dispatchEvent(new MouseEvent("contextmenu", { cancelable: true })); }
  /* what is in hand, said on the bar; every repaint of the tools ends here */
  function m5Marks(){
    var dark = document.body.classList.contains("dark");
    if (m5.dark !== dark){ m5.dark = dark; return buildPresets(); }              /* the same pens in the other light */
    document.body.style.setProperty("--m5-inkc", inkHex(ink.colour));
    if (m5.favs) presets.forEach(function(p, i){
      var b = m5.favs.children[i];
      if (b) b.setAttribute("aria-pressed", ink.tool === p.tool && ink.colour === p.colour && Number(ink.width) === Number(p.width) ? "true" : "false");
    });
    var n = (M5_NAMES["tool_" + ink.tool] || M5_NAMES.tool_pen)[0];
    m5Ico(m5.pen, n); m5Ico(m5.dot, n);
  }

  /* ---- a second tap on the tool in hand: its settings, under the button ---- */
  function m5Dress(btn, tool){
    var m = $("favPop"), row = m.querySelector(".swatchrow");
    m5.popOf = btn; m5Close();
    if (tool === "lasso"){
      m.textContent = "";
      m.appendChild(m5Seg([["rect", "Drag a box"], ["free", "Draw around"]], ink.lassoShape === "rect" ? "rect" : "free", function(k){
        if (k !== (ink.lassoShape === "rect" ? "rect" : "free")) $("lassoShapeBtn").click(); openFavPop(btn, "lasso"); }));
      m.appendChild(m5Seg([["partial", "Catch what it touches"], ["full", "Only what is inside"]], cfg.lassoContain === "full" ? "full" : "partial", function(k){
        cfg.lassoContain = k; saveCfg(); if ($("setLassoContain")) $("setLassoContain").value = k; openFavPop(btn, "lasso"); }));
    } else if (tool !== "eraser" && row){
      var own = m5El("label", "m5sw m5own"), i = m5El("i"), box = document.createElement("input"), raw = /^#/.test(ink.colour);
      own.title = "A colour of your own"; box.type = "color"; box.value = $("customColour").value; own.appendChild(i); own.appendChild(box); row.appendChild(own);
      if (raw){ i.style.background = ink.colour; own.setAttribute("aria-pressed", "true"); }
      box.addEventListener("input", function(){ $("customColour").value = box.value; $("customColour").dispatchEvent(new Event("input")); i.style.background = box.value; });
      var rule = m5El("label", "check"), rb = document.createElement("input"); rb.type = "checkbox"; rb.checked = !!ink.ruler; rb.addEventListener("change", function(){ $("rulerBtn").click(); });
      rule.appendChild(rb); rule.appendChild(document.createTextNode(" Straight lines only (ruler)")); m.appendChild(rule);
      m.appendChild(m5El("h4", "", "Who draws"));
      m.appendChild(m5Seg([["pen", "Pen"], ["penmouse", "Pen, mouse"], ["any", "Finger too"]], ink.input, function(k){
        $("inkInput").value = k; $("inkInput").dispatchEvent(new Event("change")); openFavPop(btn, ink.tool); }));
      m.appendChild(m5El("h4", "", "Keep this pen as favourite"));
      m.appendChild(m5Seg(presets.map(function(p, n){ return [n, String(n + 1)]; }), -1, function(n){ m5Store(n); closeFavPop(); }));
    }
    m5Place(m, btn);
  }

  /* ---- where the tools stand: in the row, or a pill you carry about ----
     With everything put away ("only the page") they have a place of their own, and
     start as one dot in the top right corner, where the least is written: the page is what
     was asked for. */
  function m5Hid(){ return document.body.dataset.immerse === "1"; }
  function m5Spot(){ var p = m5.pos; return p.on || !m5Hid() ? p : (p.alone = p.alone || { x: .9, y: 0, fold: 1 }); }
  function m5Free(){ return !!m5.pos.on || m5Hid(); }
  /* the page's box has changed: the handwriting and the two page chips follow it */
  function m5Settle(){ setTimeout(function(){ redrawAll(); if (typeof paintNavChips === "function") paintNavChips(); }, 40); }
  function m5At(x, y){               /* the top left corner, kept as a share of the room there is */
    var bar = $("inkTools"), p = m5Spot();
    p.x = Math.max(0, Math.min(1, (x - 6) / Math.max(1, window.innerWidth - bar.offsetWidth - 12)));
    p.y = Math.max(0, Math.min(1, (y - 6) / Math.max(1, window.innerHeight - bar.offsetHeight - 12)));
    m5Paint();
  }
  function m5Paint(){
    var b = document.body.classList, p = m5Spot(), bar = $("inkTools"), free = m5Free();
    b.toggle("m5float", !!m5.pos.on);
    b.toggle("m5up", free && !!p.up);
    b.toggle("m5small", free && !!p.fold);
    b.toggle("m5fold", !free && !!p.fold);
    if (!free){ bar.style.left = bar.style.top = ""; return; }
    if (!bar.offsetWidth) return;
    bar.style.left = Math.round(6 + (typeof p.x === "number" ? p.x : .5) * Math.max(0, window.innerWidth - bar.offsetWidth - 12)) + "px";
    bar.style.top = Math.round(6 + (typeof p.y === "number" ? p.y : .01) * Math.max(0, window.innerHeight - bar.offsetHeight - 12)) + "px";
  }
  function m5Fold(on){
    var p = m5Spot(), back = false, bar = $("inkTools"), was = bar.getBoundingClientRect();
    p.fold = on ? 1 : 0;
    if (!on) [BARS[1], BARS[2]].forEach(function(k){ barMin[k.key] = false; if (cfg[k.key] === false){ cfg[k.key] = true; back = true; } });
    if (back){ saveCfg(); if (typeof syncBarChecks === "function") syncBarChecks(); }
    if (!on) applyBars();
    m5Face(m5.type); m5Paint();
    if (was.width && m5Free())                                  /* the pill and the dot stand in the same place */
      m5At(was.left + was.right > window.innerWidth ? was.right - bar.offsetWidth : was.left, was.top);
    m5Keep(); m5Settle();
  }
  function m5Dock(){ m5.pos = { fold: 0, told: m5.pos.told, alone: m5.pos.alone }; m5Keep(); m5Paint(); m5Settle(); }
  /* set down on top of another floating bar: above it, below it, or beside it, so that both can be reached */
  function m5Clear(){
    var bar = $("inkTools"), w = bar.offsetWidth, h = bar.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    ["favBar", "favDot", "jumpBar", "jumpDot", "edgeStack"].forEach(function(id){
      var r = $(id) && !$(id).hidden ? $(id).getBoundingClientRect() : null, p = bar.getBoundingClientRect();
      if (!r || !r.width || p.right < r.left || p.left > r.right || p.bottom < r.top || p.top > r.bottom) return;
      if (r.bottom + 8 + h <= vh - 6) m5At(p.left, r.bottom + 8);
      else if (r.top - 8 - h >= 6) m5At(p.left, r.top - 8 - h);
      else m5At(r.left > vw / 2 ? r.left - 8 - w : r.right + 8, p.top);
    });
  }
  function m5Carry(h, tap){
    var d = null;
    h.addEventListener("pointerdown", function(e){ e.preventDefault(); e.stopPropagation(); d = { x: e.clientX, y: e.clientY, go: false }; try { h.setPointerCapture(e.pointerId); } catch (err) {} });
    h.addEventListener("pointermove", function(e){
      if (!d) return;
      if (!d.go && Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) < 12) return;
      d.go = true; closeFavPop(); m5Close();
      if (!m5Hid()) m5.pos.on = 1;
      var p = m5Spot(), bar = $("inkTools"), dot = h === m5.dot;
      p.up = (e.clientX < 64 || e.clientX > window.innerWidth - 64) ? 1 : 0;
      m5Paint();
      m5At(e.clientX - (dot || p.up ? bar.offsetWidth / 2 : 26), e.clientY - (dot || !p.up ? bar.offsetHeight / 2 : 26));
    });
    function end(e){
      var was = d; d = null;
      if (!was) return;
      if (!was.go) return tap && tap();
      /* carried back to the top of the screen: it is a row again */
      if (e.clientY < 90 && !m5Hid() && !m5.pos.up) return m5Dock();
      m5Clear(); m5Keep(); m5Paint(); m5Settle();
    }
    h.addEventListener("pointerup", end); h.addEventListener("pointercancel", end);
  }

  /* ---- which face the second row shows ---- */
  function m5Face(type){
    if (type && !m5.type) m5.since = Date.now();
    m5.type = !!type;
    document.body.classList.toggle("m5type", (m5.type || barFolded(BARS[2])) && !barFolded(BARS[1]));
  }
  function m5Keys(){
    if (ink.mode === "write") setMode("auto");
    setTypingEnabled(true); m5Face(true);
    var t = activeTextHost(), s = window.getSelection();
    if (!s || !s.rangeCount || !t.contains(s.anchorNode)){ var r = document.createRange(); r.selectNodeContents(t); r.collapse(false); if (s){ s.removeAllRanges(); s.addRange(r); } }
    t.focus({ preventScroll: true });
  }
  function m5Pen(){ if (ink.mode === "type") setMode("auto"); setTypingEnabled(false); m5Face(false); }
  /* many notebooks open: the row slides, and the one you are in is always in sight */
  function m5Tab(){
    requestAnimationFrame(function(){
      var s = $("chromeStrip"), t = s && s.querySelector('[aria-current="true"]');
      if (!t || !s.clientWidth) return;
      var x = t.offsetLeft - s.offsetLeft;
      if (x < s.scrollLeft || x + t.offsetWidth > s.scrollLeft + s.clientWidth) s.scrollLeft = Math.max(0, x - 4);
    });
  }
  /* one tap for the lists, whichever way they are */
  function m5Lists(){
    if (document.body.dataset.immerse === "1") setImmerse(false);
    if (!panelsHidden()) return setFocus(true);
    setFocus(false); ink.focusOverride = true;
    cfg.listMin = cfg.secMin = false; cfg.railMin = window.innerWidth < 1100;
    saveCfg(); applyPanes(); paintEdge();
  }

  function m5Start(){
    var top = m5El("div", "m5top"), tools = m5El("div", "m5tools"), first = $("chromeTabs"), live = $("docLive"), ib = $("inkTools"), fb = $("fmtBar");
    var head = document.querySelector("header.top"), bar = live.querySelector(".docbar"), shell = document.querySelector("main.shell");
    try { m5.pos = JSON.parse(localStorage.getItem(M5_KEY)) || {}; } catch (e) { m5.pos = {}; }
    tools.id = "m5Tools"; m5.top = top; m5.tools = tools;
    first.parentNode.insertBefore(top, first);
    m5.lists = m5Btn("panel-left", "Lists", m5Lists); m5.lists.classList.add("m5side");
    m5.pen = m5Btn("pen", "Pen tools", function(){ m5Fold(false); }, "m5btn m5pen");
    m5.ins = m5Btn("paperclip", "Insert\u2026", function(b){ m5Open(b, m5Insert); }, "m5btn m5page");
    m5.more = m5Btn("ellipsis", "More\u2026", function(b){ m5Open(b, m5More); });
    [m5.lists, first, bar, m5.ins, head, m5.pen, m5.more].forEach(function(x){ top.appendChild(x); });
    shell.parentNode.insertBefore(tools, shell);
    tools.appendChild(fb); tools.appendChild(ib);

    Object.keys(M5_NAMES).forEach(function(id){
      var e = $(id), n = M5_NAMES[id];
      m5Ico(e, n[0]); e.title = n[2] || n[1]; e.removeAttribute("data-help"); if (!e.textContent.trim() || /^[^a-z]*$/i.test(e.textContent)) e.setAttribute("aria-label", n[1]);
    });
    M5_ROW.forEach(function(id){
      for (var e = $(id); e && e !== top && e !== bar && e !== head && e !== ib && e !== fb; e = e.parentElement) e.classList.add("m5on");
    });

    /* the pen's face */
    m5.grip = m5Btn("grip-vertical", "Move the tools", function(){}, "m5grip");
    m5.dot = m5Btn("pen", "Pen tools", function(){}, "m5btn m5dot");
    m5.favs = m5El("span", "m5favs m5on");
    var seg = $("tool_pen").parentElement;
    ib.insertBefore(m5.dot, ib.firstChild); ib.insertBefore(m5.grip, ib.firstChild);
    [m5El("i", "m5sep m5on"), m5.favs, m5El("i", "m5sep m5on")].reduce(function(at, x){ ib.insertBefore(x, at.nextSibling); return x; }, seg);
    [m5Btn("keyboard", "Type", m5Keys), m5Btn("chevron-up", "Fold away", function(){ m5Fold(true); })].forEach(function(x){ ib.appendChild(x); });
    m5Carry(m5.grip, function(){ if (m5Free()) m5Fold(true); else hint("Drag it to carry the tools anywhere. Drag it to the top to put them back."); });
    m5Carry(m5.dot, function(){ m5Fold(false); });
    /* the typing face */
    var ul = $("fmtUl").parentElement;
    fb.insertBefore(m5Btn("type", "Text size\u2026", function(b){ m5Open(b, m5Style); }), $("fmtBold").parentElement);
    fb.insertBefore(m5Btn("pen", "Pen", m5Pen), fb.firstChild);
    fb.insertBefore(m5Btn("palette", "Colour\u2026", function(b){ m5Open(b, m5Colours); }), ul);
    fb.insertBefore(m5El("i", "m5sep m5on"), ul);
    fb.insertBefore(m5El("i", "m5sep m5on"), $("findBtn"));
    [m5Btn("ellipsis", "More\u2026", function(b){ m5Open(b, m5TypeMore); }), m5El("span", "m5grow m5on"), m5Btn("chevron-up", "Fold away", function(){ m5Fold(true); })].forEach(function(x){ fb.appendChild(x); });

    /* menus: closed by the next touch anywhere else, by Escape, and by a page turn */
    m5.menu = m5El("div", "m5menu"); m5.menu.id = "m5Menu"; m5.menu.hidden = true; document.body.appendChild(m5.menu);
    m5.menu.addEventListener("mousedown", function(e){ if (!/^(INPUT|SELECT)$/.test(e.target.tagName)) e.preventDefault(); });
    window.addEventListener("pointerdown", function(e){
      m5.popWas = $("favPop").hidden ? null : m5.popOf;
      if (m5.menu.hidden || (e.target.closest && e.target.closest(".m5menu"))) return;
      if (!(m5.menuOf && m5.menuOf.contains(e.target))) m5Close();
    }, true);
    window.addEventListener("keydown", function(e){
      if (e.key !== "Escape" || (m5.menu.hidden && $("favPop").hidden)) return;
      m5Close(); closeFavPop(); e.stopPropagation(); e.preventDefault();                 /* Escape shuts the menu, not the page */
    }, true);
    window.addEventListener("hashchange", function(){ m5Close(); closeFavPop(); if (ink.mode !== "type" && !(document.activeElement && document.activeElement.isContentEditable)) m5Face(false); });
    window.addEventListener("resize", function(){ m5Close(); m5Paint(); m5Tab(); });
    document.addEventListener("focusin", function(e){ if (e.target.id === "body" || e.target.id === "pracText") m5Face(true); });

    /* the second tap */
    ib.addEventListener("click", function(e){
      var b = e.target.closest("button"), t = b && /^tool_/.test(b.id) ? b.id.slice(5) : "";
      m5.again = t && ink.tool === t && m5.popWas !== b ? b : null; m5.popWas = null;
    }, true);
    ib.addEventListener("click", function(){ if (m5.again){ var b = m5.again; m5.again = null; openFavPop(b, b.id.slice(5)); } });

    /* no page in front of you: no page buttons */
    function see(){
      var off = live.hidden || document.body.dataset.view === "home";
      document.body.classList.toggle("m5nopage", off);
      if (off) bar.setAttribute("data-m5off", ""); else bar.removeAttribute("data-m5off");
      if (!off) m5Paint();
      m5Tab();
    }
    var eye = new MutationObserver(see);
    eye.observe(live, { attributes: true, attributeFilter: ["hidden"] }); eye.observe(document.body, { attributes: true, attributeFilter: ["data-view"] });

    /* the few places in the app this has to hear about */
    var pop = openFavPop, pens = buildPresets, paint = paintInkTools, typing = setTypingEnabled, mode = setMode, imm = setImmerse, bars = applyBars, says = hint, tabs = setChromeTabs, seen = penDetected, strip = paintChromeTabs;
    openFavPop = function(b, t){ pop(b, t); if (b && b.closest && b.closest("#inkTools")) m5Dress(b, t); };
    buildPresets = function(){ pens(); m5Favs(); };
    paintInkTools = function(){ paint(); m5Marks(); };
    setTypingEnabled = function(on){ typing(on); if (!on) m5Face(false); };
    setMode = function(k){ mode(k); m5Face(k === "type" || (k !== "write" && m5.type)); };
    setImmerse = function(on){ imm(on); document.body.classList.remove("m5tabs"); m5Close(); m5Paint(); m5Settle(); };
    paintChromeTabs = function(){ strip(); m5Tab(); };
    /* The pen over the page means writing. The app asks that only when the pen ARRIVES, so
       a pen that had never quite left (it is given 1.6 seconds) stayed in the typing tools. */
    penDetected = function(e){ if (m5.type && ink.penNear && Date.now() - m5.since > 1200) ink.penNear = false; seen(e); };
    /* only the page: the shortcuts bar can still call the notebook tabs, for this once */
    setChromeTabs = function(on){
      if (!m5Hid()) return tabs(on);
      if (!cfg.chromeTabs) tabs(true);
      var out = document.body.classList.toggle("m5tabs"); if ($("jumpTabs")) $("jumpTabs").setAttribute("aria-pressed", out ? "true" : "false");
      m5Settle();
    };
    applyBars = function(){ bars(); m5Face(m5.type); };
    /* the lists fold every time the pen comes near; it is said once, not every time */
    hint = function(msg){
      if (/^Panels folded/.test(msg)){ if (m5.pos.told) return; m5.pos.told = 1; m5Keep(); msg = "The lists have folded away. The lists button at the top brings them back."; }
      says(msg);
    };
    document.body.classList.add("m5"); m5.on = true;
    see(); m5Favs(); m5Paint();
  }
  try { m5Start(); } catch (e) { document.body.classList.remove("m5"); console.error("MG-05: the old look stays", e); }
  /* ================= MG-05: the interface layer, end ================= */

