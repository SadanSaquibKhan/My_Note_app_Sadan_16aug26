"""MG-02, part 3: dots, a tap of the marker, neighbour pages' ink on whole screen pixels. Every replacement must match exactly once."""
import sys
F = "/home/claude/my_note_app_sadan_16aug26/index.html"
s = open(F, encoding="utf-8").read()
def once(old, new, n=1):
    global s
    c = s.count(old)
    if c != n: print("NOT FOUND x%d (want %d): %r" % (c, n, old[:110])); sys.exit(1)
    s = s.replace(old, new)

# ---- a dot is a dot
once("""    var least = 0.45 / q, w = s.width;
    var m = Pen.middle(""", """    var least = 0.45 / q, w = s.width;
    if (isDot(s.pts, w)) least = Math.max(least, w * 0.32);
    var m = Pen.middle(""")
once("""  function drawStroke(ctx, s, once){
""", """  /* A full stop, the dot of an i: a tap has hardly any press and no length, so by
     the rule for lines it came out as a speck. The nib leaves a dot of its own
     size, whatever the press. */
  function isDot(p, w){
    if (p.length > 180) return false;
    var x0 = p[0], x1 = x0, y0 = p[1], y1 = y0, most = Math.max(1.2, w * 0.6);
    for (var i = 3; i + 1 < p.length; i += 3){
      if (p[i] < x0) x0 = p[i]; else if (p[i] > x1) x1 = p[i];
      if (p[i+1] < y0) y0 = p[i+1]; else if (p[i+1] > y1) y1 = p[i+1];
      if (x1 - x0 > most || y1 - y0 > most) return false;
    }
    return true;
  }
  function drawStroke(ctx, s, once){
""")
once("""      var g = curveStrength() / 6, n = p.length / 3;
      for (var i = 0; i < n - 1; i++){""", """      var g = curveStrength() / 6, n = p.length / 3;
      if (n === 1){ ctx.moveTo(p[0] - s.width * 2, p[1]); ctx.lineTo(p[0] + s.width * 2, p[1]); }
      for (var i = 0; i < n - 1; i++){""")

# ---- the neighbour's ink: as many dots as it covers on the screen, on whole ones
once("""      var w = hr0.width / z, h = hr0.height / z;
      if (!w || !h) return null;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
""", """      var w = hr0.width / z, h = hr0.height / z;
      if (!w || !h) return null;
      /* MG-02: as many dots in the picture as the band covers on the screen, laid
         on whole screen pixels (the reason is told at S.ctx). It used to have as
         many as the page has at 100%, whatever the zoom, so a neighbour's writing
         was soft and sharpened the moment its page became the live one. A very
         long page close up would need more memory than it is worth: past PEEK_DOTS
         it is a little soft instead. */
      var fw = Math.max(1, Math.round(hr0.width * dpr)), fh = Math.max(1, Math.round(hr0.height * dpr));
      var k = Math.min(1, Math.sqrt(PEEK_DOTS / (fw * fh))), px = dpr * z;
      var fx = Math.round(hr0.left * dpr) - hr0.left * dpr, fy = Math.round(hr0.top * dpr) - hr0.top * dpr;
      cv.width = Math.max(1, Math.round(fw * k)); cv.height = Math.max(1, Math.round(fh * k));
      cv._w = Math.round(w * dpr); cv._h = Math.round(h * dpr); cv._z = z;
      cv.style.left = (fx / px) + "px"; cv.style.top = (fy / px) + "px";
      cv.style.width = (fw / px) + "px"; cv.style.height = (fh / px) + "px";
""")
once("""        ctx.setTransform(dpr, 0, 0, dpr, -offX * dpr, 0);
      }
      return ctx;
""", """        ctx.setTransform(px * k, 0, 0, px * k, (-offX * px - fx) * k, -fy * k);
        ctx._px = px * k;
      }
      return ctx;
""")
once("""  /* re-draw both neighbours' handwriting against their current size */
  function repaintPeekInk(){""", """  /* MG-02: after a zoom has settled, the neighbours' handwriting is drawn again at
     the new size (until then the browser stretches the old picture of it) */
  var PEEK_DOTS = 12e6, peekSharpT = 0;
  function peekSharpSoon(){
    clearTimeout(peekSharpT);
    peekSharpT = setTimeout(function(){
      if (typeof pinchLive === "object" && pinchLive && pinchLive.on) return peekSharpSoon();
      if (state.view === "note" && !(noteSurface.drawing && noteSurface.drawing.stroke)) repaintPeekInkIfStale(false);
    }, 160);
  }

  /* re-draw both neighbours' handwriting against their current size */
  function repaintPeekInk(){""")
once("""      if (moved || Math.abs(Math.round(r.width / z * dpr) - cv.width) > 1 ||
          Math.abs(Math.round(r.height / z * dpr) - cv.height) > 1){""", """      if (moved || Math.abs((cv._z || z) - z) > 0.002 ||
          Math.abs(Math.round(r.width / z * dpr) - (cv._w || 0)) > 1 ||
          Math.abs(Math.round(r.height / z * dpr) - (cv._h || 0)) > 1){""")
once("""    if (typeof redrawAll === "function"){
      try { redrawAll(); } catch (e) {}
    }
  }
  function paintZoomLabel(){""", """    if (typeof redrawAll === "function"){
      try { redrawAll(); } catch (e) {}
    }
    peekSharpSoon();
  }
  function paintZoomLabel(){""")
once("""    if (typeof saveNoteZoom === "function") saveNoteZoom();
    if (typeof redrawAll === "function") redrawAll();
    /* a join that the pinch has left""", """    if (typeof saveNoteZoom === "function") saveNoteZoom();
    if (typeof redrawAll === "function") redrawAll();
    peekSharpSoon();
    /* a join that the pinch has left""")
open(F, "w", encoding="utf-8").write(s)
print("part 3 written")
