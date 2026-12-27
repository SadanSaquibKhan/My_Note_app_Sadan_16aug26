"""MG-02, part 4: the eraser's ring, the part eraser's own size, and who may end a stroke. Every replacement must match exactly once."""
import sys
F = "/home/claude/my_note_app_sadan_16aug26/index.html"
s = open(F, encoding="utf-8").read()
def once(old, new, n=1):
    global s
    c = s.count(old)
    if c != n: print("NOT FOUND x%d (want %d): %r" % (c, n, old[:110])); sys.exit(1)
    s = s.replace(old, new)

# ---- the ring
once("""  body.drawing:not(.erasing) .hovernib{display:none}
""", """  body.drawing:not(.erasing) .hovernib{display:none}
  /* the mouse gets the ring too, but only while it is the eraser */
  body.ringmouse.erasing .hovernib{display:block}
  /* see-through, with a light edge on either side: what the ring is about to
     take has to be visible inside it, on white paper and on dark */
  body.erasing .hovernib{box-shadow:0 0 0 1px rgba(255,255,255,.7), inset 0 0 0 1px rgba(255,255,255,.7)}
""")
once("""    nb.style.background = erasing ? "var(--warnbg)" : inkHex(ink.colour);
    nb.style.borderStyle = erasing ? "dashed" : "solid";
    nb.style.borderWidth = erasing ? "2px" : "1.5px";
""", """    nb.style.background = erasing ? "transparent" : inkHex(ink.colour);
    nb.style.borderStyle = (erasing && ink.eraseMode !== "area") ? "dashed" : "solid";
    nb.style.borderWidth = (erasing && ink.eraseMode !== "area") ? "2px" : "1.5px";
""")
once("""      ? Math.max(14, eraseRadius("note") * 2 * (state.zoom || 1))
""", """      ? Math.max(6, eraseRadius("note") * 2 * (state.zoom || 1))
""")
once("""    return (ink.eraseMode === "area" ? base * 1.8 : base) / z;
  }""", """    /* the part eraser takes exactly what its ring covers, so it needs no
       allowance for a near miss, and it has a size of its own */
    return (ink.eraseMode === "area" ? cutSizeNow() : base) / z;
  }""")
once("""        if (cfg.hoverDot){
          var nb = $("hoverNib");
          /* moved, not re-placed: setting left and top made the browser lay the
             page out again before the pen's own position could be read */
          if (nb.style.left !== "0px"){ nb.style.left = "0px"; nb.style.top = "0px"; }
          nb.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)";
        }
      }
      if (!isPenType(e)) moveHold(e);
      if (S.drawing && S.drawing.stroke) restAtEnd(S, e);
""", """      }
      ringAt(e);
      if (!isPenType(e)) moveHold(e);
""")
once("""      if (!S.drawing) return;
      if (!mayDraw(e)) return;
      e.preventDefault();
      S.extend(e);
    }, true);
""", """      if (!S.drawing) return;
      if (!mayDraw(e)) return;
      e.preventDefault();
      S.extend(e);
      if (S.drawing && S.drawing.stroke) restAtEnd(S, e);
    }, true);
""")
once("""      document.body.classList.add("drawing");
      S.begin(e);
""", """      document.body.classList.add("drawing");
      ringAt(e);
      S.begin(e);
      if (S.drawing) S.drawing.by = inHand(e);
""")
once("""      /* lifting the nib is not a button event: the eraser stays if it is on */
      if (!S.drawing) return;
""", """      /* lifting the nib is not a button event: the eraser stays if it is on */
      if (!S.drawing) return;
      /* A hand resting on the glass that moves away, or that the tablet decides
         to ignore, also sends a lift. That used to end whatever the PEN was
         writing at that moment, and the rest of the letter was lost. */
      if (S.drawing.by && S.drawing.by !== inHand(e)) return;
""")
once("""    /* a hovering S Pen announces itself before it touches down */
    sc.addEventListener("pointerover", function(e){
      if (isPenType(e)){ penDetected(e); applyPenButton(e); }
    }, true);
""", """    /* a hovering S Pen announces itself before it touches down */
    sc.addEventListener("pointerover", function(e){
      if (isPenType(e)){ penDetected(e); applyPenButton(e); }
    }, true);
    sc.addEventListener("pointerleave", function(e){
      if (!isPenType(e)) document.body.classList.remove("ringmouse");
    });
""")
once("""  /* ---- the eraser that takes part of a stroke ----""", """  /* what is doing the drawing. The pen keeps its name when its side button makes
     Chrome call it an eraser (isPenType). */
  function inHand(e){ return isPenType(e) ? "pen" : (e.pointerType || "mouse"); }

  /* ---- the dot and the ring ----
     A dot under a hovering pen (a setting); a ring of the eraser's true size under
     a pen or a mouse that is erasing (always). Moved with a transform: setting
     left and top made the browser lay the page out again before the pen's own
     position could be read, at every move. */
  function ringAt(e){
    var nb = $("hoverNib"), pen = isPenType(e), erasing = ink.tool === "eraser";
    if (!nb || (!pen && !erasing)) return;
    var on = erasing ? mayDraw(e) : cfg.hoverDot !== false;
    if (!pen) document.body.classList.toggle("ringmouse", on);
    nb.style.visibility = (on || !pen) ? "" : "hidden";
    if (!on) return;
    if (nb.style.left !== "0px"){ nb.style.left = "0px"; nb.style.top = "0px"; }
    nb.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)";
  }
  /* The part eraser's size: from the middle of its ring to the edge, in pixels on
     the glass. The whole-stroke eraser's 22 is made for catching a word in
     passing; trimming the tail of a letter needs something the size of a letter. */
  var CUT_MIN = 3, CUT_MAX = 40;
  function cutSizeNow(){
    var v = Number(cfg.cutSize);
    if (!(v > 0)) v = 10;
    return Math.max(CUT_MIN, Math.min(CUT_MAX, Math.round(v)));
  }

  /* ---- the eraser that takes part of a stroke ----""")
once("""    S.strokes.forEach(function(s, i){
      var b = boundsOf(s), w = s.tool === "marker" ? s.width * 0.7 : C.penWidth(s.width, pressOf(s)) / 2, k = r + w;
      if (!b || b.maxX < Math.min(a.x, x) - k || b.minX > Math.max(a.x, x) + k ||
          b.maxY < Math.min(a.y, y) - k || b.minY > Math.max(a.y, y) + k){ next.push(s); return; }
      var parts = Pen.cut(s.pts, a.x, a.y, x, y, k, g);
""", """    S.strokes.forEach(function(s){
      /* the line is as wide as it is drawn: the ring takes what it touches */
      var b = boundsOf(s), k = r + (s.tool === "marker" ? s.width * 2 : C.penWidth(s.width, 1) / 2);
      if (!b || b.maxX < Math.min(a.x, x) - k || b.minX > Math.max(a.x, x) + k ||
          b.maxY < Math.min(a.y, y) - k || b.minY > Math.max(a.y, y) + k){ next.push(s); return; }
      if (s.tool !== "marker") k = r + C.penWidth(s.width, pressOf(s)) / 2;
      var parts = Pen.cut(s.pts, a.x, a.y, x, y, k, g);
""")
once("""      hit.forEach(function(h){ gone[h.s.id] = 1; S.drawing.removed.push(h); });
      S.markGone(Object.keys(gone));
      S.strokes = S.strokes.filter(function(s){ return !gone[s.id]; });
      S.redraw();
    };
""", """      hit.forEach(function(h){ gone[h.s.id] = 1; S.drawing.removed.push(h); });
      S.markGone(Object.keys(gone));
      S.strokes = S.strokes.filter(function(s){ return !gone[s.id]; });
      S.queueRedraw();                           /* once a frame, however fast the rub */
    };
""")

# ---- its size, beside the eraser
once("""      var modes = [["all", "Whole strokes"],
                   ["marker", "Only highlighter"],
                   ["area", "Wipe an area"]];
""", """      var modes = [["all", "Whole strokes"],
                   ["area", "Part of a stroke"],
                   ["marker", "Only highlighter"]];
""")
once("""      function paintErSize(){
        var v = eraserSizeNow();
""", """      function paintErSize(){
        if (ink.eraseMode === "area"){
          /* the part eraser: shown, and counted, as wide as its ring */
          var c = cutSizeNow();
          dot.style.width = dot.style.height = Math.min(38, c * 2) + "px";
          num.textContent = c * 2 + " px across";
          minus.disabled = c <= CUT_MIN; plus.disabled = c >= CUT_MAX;
          if ($("setCut")) $("setCut").value = c;
          if ($("cutOut")) $("cutOut").textContent = c * 2 + " px across";
          return;
        }
        var v = eraserSizeNow();
""")
once("""      function bumpEr(d){
        cfg.eraserSize = Math.max(ER_MIN, Math.min(ER_MAX, eraserSizeNow() + d));
        saveCfg(); paintErSize();
      }
""", """      function bumpEr(d){
        if (ink.eraseMode === "area") cfg.cutSize = Math.max(CUT_MIN, Math.min(CUT_MAX, cutSizeNow() + d / 2));
        else cfg.eraserSize = Math.max(ER_MIN, Math.min(ER_MAX, eraserSizeNow() + d));
        saveCfg(); paintErSize(); paintNib();
      }
""")
once("""          <option value="all">Erase anything</option>
          <option value="marker">Marker only</option>
          <option value="area">Area erase</option>
""", """          <option value="all">Whole strokes</option>
          <option value="area">Part of a stroke</option>
          <option value="marker">Only highlighter</option>
""")
once("""    ink.eraseMode = this.value;
    C.setMeta("eraseMode", this.value);   /* remembered between sessions */
  });""", """    ink.eraseMode = this.value;
    C.setMeta("eraseMode", this.value);   /* remembered between sessions */
    paintNib();
  });""")
once("""          <p class="hint">If the eraser seems to miss your writing, make it
          bigger. &ldquo;Wipe an area&rdquo; in the ink bar uses roughly double this.</p>
        </div>
""", """          <p class="hint">For the eraser that takes whole strokes. If it seems to
          miss your writing, make it bigger.</p>
        </div>
        <div class="field" data-adv="1">
          <label for="setCut">Eraser size, part of a stroke <b id="cutOut"></b></label>
          <input type="range" id="setCut" min="3" max="40" step="1">
          <p class="hint">It takes exactly what its ring covers and leaves the rest
          of the stroke. Choose it by tapping the eraser twice, or in the ink bar.</p>
        </div>
""")
once("""    $("setEraser").value = cfg.eraserSize;
""", """    $("setCut").value = cutSizeNow(); $("cutOut").textContent = cutSizeNow() * 2 + " px across";
    $("setEraser").value = cfg.eraserSize;
""")
once("""      saveCfg(); paintNib();
""", """      saveCfg(); paintNib();
    });
    $("setCut").addEventListener("input", function(){
      cfg.cutSize = Number(this.value);
      $("cutOut").textContent = cutSizeNow() * 2 + " px across";
      saveCfg(); paintNib();
""")
once("""    eraserSize: 22,    /* how wide the eraser bites, in page units */
""", """    eraserSize: 22,    /* how wide the eraser bites, in page units */
    cutSize: 10,       /* the same for the eraser that takes part of a stroke */
""")
open(F, "w", encoding="utf-8").write(s)
print("part 4 written")
