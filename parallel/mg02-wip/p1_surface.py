"""MG-02, part 1: the pen block, the surface, how strokes are drawn. Every replacement must match exactly once."""
import sys
F = "/home/claude/my_note_app_sadan_16aug26/index.html"
s = open(F, encoding="utf-8").read()
def once(old, new, n=1):
    global s
    c = s.count(old)
    if c != n: print("NOT FOUND x%d (want %d): %r" % (c, n, old[:110])); sys.exit(1)
    s = s.replace(old, new)

# ---- style: the layer of the stroke being written; the nib's ring is for hovering and erasing
once("""  body.erasing .hovernib{z-index:61}
""", """  body.erasing .hovernib{z-index:61}
  /* a dot drawn over the tip while you write hides the very ink you are
     looking at, and trails it; only the eraser needs its ring on the glass */
  body.drawing:not(.erasing) .hovernib{display:none}
""")

# ---- the geometry block
block = open("/home/claude/work/mg02/pen/block.js", encoding="utf-8").read()
once("""  /* ---- a drawing surface over a scrolling page ---- */
  /* ---- the page slides sideways as it zooms, the ink does not ----""", block + """
  /* ---- a drawing surface over a scrolling page ---- */
  /* ---- the page slides sideways as it zooms, the ink does not ----""")

# ---- where the layer sits: whole screen pixels
a = s.index("    S.ctx = function(){\n      var cv = S.canvas, r = S.scroller.getBoundingClientRect();")
b = s.index("    /* everything, whatever the transform: a rectangle worked out in page units")
s = s[:a] + """    /* One dot of ink, one dot of screen.
       The tablet has 2.25 screen pixels to a CSS pixel, so the writing area is
       778.67 wide and starts at 107.78 — never on a whole number. The layer was
       given the nearest whole CSS size instead, one screen pixel off its own
       picture, and the browser quietly stretched every line to fit: sharp at the
       left edge, half a pixel smeared by the middle of the page. So the layer is
       laid on whole SCREEN pixels, with exactly that many in its picture, and
       the fraction left over goes into the drawing instead. */
    S.ctx = function(cv){
      cv = cv || S.canvas;
      var r = S.scroller.getBoundingClientRect();
      var dpr = window.devicePixelRatio || 1;
      var l = Math.round(r.left * dpr), t = Math.round(r.top * dpr);
      var w = Math.max(1, Math.round(r.right * dpr) - l), h = Math.max(1, Math.round(r.bottom * dpr) - t);
      if (cv.width !== w || cv.height !== h){ cv.width = w; cv.height = h; cv._blank = true; }
      /* placed over the scroller it draws for, not over the whole pane: with the
         outline open beside the page those are two different boxes */
      var host = cv.parentNode.getBoundingClientRect();
      var cl = l / dpr - host.left, ct = t / dpr - host.top;
      if (!(Math.abs(cv._l - cl) < 0.01 && Math.abs(cv._t - ct) < 0.01 && cv._w === w && cv._h === h && cv._d === dpr)){
        cv._l = cl; cv._t = ct; cv._w = w; cv._h = h; cv._d = dpr;
        cv.style.inset = "auto";
        cv.style.left = cl + "px"; cv.style.top = ct + "px";
        cv.style.width = (w / dpr) + "px"; cv.style.height = (h / dpr) + "px";
      }
      var ctx = cv.getContext("2d");
      if (!ctx) return null;
      var z = zoom() || 1;
      ctx.setTransform(dpr * z, 0, 0, dpr * z,
                       S.offX() * dpr,
                       (pad() - S.scroller.scrollTop) * dpr);
      ctx.translate((r.left * dpr - l) / (dpr * z), (r.top * dpr - t) / (dpr * z));
      ctx._px = dpr * z;                 /* screen pixels to a page unit */
      return ctx;
    };
""" + s[b:]
once("      ctx.clearRect(0, 0, S.canvas.width, S.canvas.height);\n      ctx.restore();\n    };\n", """      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
    };

    /* ---- the stroke being written has a layer of its own ----
       It used to go straight onto the page's ink, piece by piece, as straight
       joins; and when the pen lifted, the whole page was drawn again so that the
       stroke could take its final shape. The line changed under your hand at
       every lift, and the more there was on the page, the longer the pen had to
       wait before the next stroke.
       Now it is drawn whole, in its final shape, at every move, on a clear layer
       above the rest. Lifting adds that one stroke to the page and clears the
       layer. Nothing else on the page is touched. */
    S.live = function(ahead){
      var d = S.drawing, st = d && d.stroke;
      if (!st){ S.liveOff(); return; }
      if (!S.over){
        S.over = document.createElement("canvas");
        S.over.className = "inklayer"; S.over.id = name + "Live";
        S.over.setAttribute("aria-hidden", "true");
        S.canvas.parentNode.insertBefore(S.over, S.canvas.nextSibling);
      }
      var ctx = S.ctx(S.over);
      if (!ctx) return;
      S.wipe(ctx);
      S.over._on = true;
      drawStroke(ctx, { tool: st.tool, colour: st.colour, width: st.width,
                        pts: d.shape ? d.shape.pts : penLine(d, ahead) }, true);
    };
    S.liveOff = function(){
      if (!S.over || !S.over._on) return;
      S.over._on = false;
      var ctx = S.over.getContext("2d");
      if (ctx) S.wipe(ctx);
    };
    /* where the page is on the screen, read once for all the reports that
       arrive together (the pen sends several to a frame, and reading it again
       for each made the browser lay the page out again for each) */
    S.where = function(){
      var r = S.scroller.getBoundingClientRect();
      return { x: r.left + S.offX(), y: r.top - S.scroller.scrollTop + pad(), z: zoom() || 1 };
    };
""")
once("""      S.wipe(ctx);
      visibleStrokes(S).forEach(function(s){ drawStroke(ctx, s); });
""", """      S.wipe(ctx);
      S.canvas._blank = false;
      var now = S.drawing && S.drawing.stroke;     /* that one is on its own layer */
      visibleStrokes(S).forEach(function(s){ if (s !== now) drawStroke(ctx, s); });
      if (now || (S.over && S.over._on)) S.live();
""")
# ---- a save never lands in the middle of a stroke
once("""      S.saveTimer = setTimeout(S.flush, 600);
      markDirty();
    };
""", """      S.saveTimer = setTimeout(S.flushWhenUp, 600);
      markDirty();
    };
    /* Saving reads and writes the whole page, and used to land wherever its
       clock ran out — often in the middle of the next word, where the line then
       stood still for a moment. It waits for the nib to be off the glass; not
       for ever, in case a lift was never reported. */
    S.flushWhenUp = function(){
      if (S.drawing && (S.waited = (S.waited || 0) + 1) < 40){
        clearTimeout(S.saveTimer);
        S.saveTimer = setTimeout(S.flushWhenUp, 200);
        return;
      }
      S.waited = 0;
      return S.flush();
    };
""")
once("""      S.dirty = false;
      /* Whose strokes these are is settled HERE""", """      S.dirty = false;
      if (S.drawing && S.drawing.cuts) S.drawing.cuts.saved = true;
      /* Whose strokes these are is settled HERE""")

# ---- begin
once("""      if (typeof notePressure === "function" && e.pointerType === "pen") notePressure(e.pressure || 0);
      S.drawing = { stroke: st };
      S.strokes.push(st);
    };
""", """      if (typeof notePressure === "function" && e.pointerType === "pen") notePressure(e.pressure || 0);
      S.drawing = { stroke: st };
      S.strokes.push(st);
      S.live();                                  /* ink the moment the nib lands */
    };
""")
# ---- extend: the pen's part
a = s.index("      autoScroll(S, e.clientY);\n      var st = S.drawing.stroke;\n      var ctx = S.ctx();")
b = s.index("    S.end = function(){\n      var d = S.drawing;")
s = s[:a] + """      /* The page used to creep upwards WHILE a stroke was being written near the
         foot of the screen, twelve pixels every sixty milliseconds: the paper
         was pulled from under the nib and the letter came out stretched. It
         creeps once the pen is up (creepAfter). */
      var d = S.drawing, st = d.stroke, at = S.where();
      d.y = e.clientY;
      if (d.shape){ pullShape(S, d, (e.clientX - at.x) / at.z, (e.clientY - at.y) / at.z, at.z); return; }
      /* "Steady my hand", for those who switch it on: the line trails the nib a
         little and the tremor never reaches the page. Off, the line is under the
         nib, and only what is finer than the nib is settled (Pen.settle). */
      var k = stabiliseK();
      evs.forEach(function(ev){
        var qx = (ev.clientX - at.x) / at.z, qy = (ev.clientY - at.y) / at.z, x = qx, y = qy;
        var n = st.pts.length, px = st.pts[n - 3], py = st.pts[n - 2];
        noteGrain(d, ev, at.z);
        if (k < 1){ x = px + (qx - px) * k; y = py + (qy - py) * k; }
        d.raw = { x: qx, y: qy, p: livePress(d, ev, qx, qy) };
        /* a nib resting on the glass reports the same place hundreds of times;
           the first report after landing always counts, so that a tap (one
           point) is still told from a very short stroke */
        if (n > 3 && (x - px) * (x - px) + (y - py) * (y - py) < 0.02) return;
        if (cfg.pressure === "off" || !d.even) st.pts.push(x, y, strokePressure(ev));
        else st.pts.push(x, y, d.raw.p);
      });
      S.live(aheadOf(S, e, at));
    };

""" + s[b:]
open(F, "w", encoding="utf-8").write(s)
print("part 1a written")
