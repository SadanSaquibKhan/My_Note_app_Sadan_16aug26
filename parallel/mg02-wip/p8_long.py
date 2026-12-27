"""MG-02, part 8: long strokes, devices without press, the least size on the glass. Every replacement must match exactly once."""
import sys
F = "/home/claude/my_note_app_sadan_16aug26/index.html"
s = open(F, encoding="utf-8").read()
def once(old, new, n=1):
    global s
    c = s.count(old)
    if c != n: print("NOT FOUND x%d (want %d): %r" % (c, n, old[:110])); sys.exit(1)
    s = s.replace(old, new)

# ---- a device without press says exactly 0.5 (or 1) for ever; anything else is a pen
once("""    if (d.p0 == null){ d.p0 = raw; d.even = true; d.ps = 0; d.pn = 0; d.v = 0; }
    else if (Math.abs(raw - d.p0) > 0.001) d.even = false;
""", """    if (d.p0 == null){ d.p0 = raw; d.even = (raw === 0.5 || raw === 1); d.ps = 0; d.pn = 0; d.v = 0; }
    else if (d.even && Math.abs(raw - d.p0) > 0.001){
      /* a pen after all: what it has drawn so far was drawn at that first press */
      d.even = false;
      for (var i = 5; i < d.stroke.pts.length; i += 3) d.stroke.pts[i] = d.stroke.pts[2];
    }
""")
# ---- the least size is a size on the glass: a hand writes as large zoomed in as not
once("""    if (!b || Math.max(b.maxX - b.minX, b.maxY - b.minY) < TIDY_LEAST) return null;
""", """    if (!b || Math.max(b.maxX - b.minX, b.maxY - b.minY) < TIDY_LEAST / (d.z || 1)) return null;
""")
once("""     to be a drawing, and one of some size, before a rest can mean this. Twice
     the height of a capital letter is the least, so that pausing for thought at
     the end of an o, an l or a minus sign never turns it into geometry. */
""", """     to be a drawing, and one of some size, before a rest can mean this. Twice
     the height of a capital letter is the least (42 pixels, 9 mm on the glass at
     any zoom), so that pausing for thought at the end of an o, an l or a minus
     sign never turns it into geometry. */
""")
# ---- outlines are kept over small changes of zoom
once("""    var q = Math.pow(2, Math.round(Math.log(px) / Math.LN2 * 4) / 4);     /* near enough is the same */
""", """    var q = Math.pow(2, Math.round(Math.log(px) / Math.LN2 * 2) / 2);     /* near enough is the same */
""")
# ---- long strokes
once("""      S.wipe(ctx);
      S.over._on = true;
      drawStroke(ctx, { tool: st.tool, colour: st.colour, width: st.width,
                        pts: d.shape ? d.shape.pts : penLine(d, ahead) }, true);
""", """      S.wipe(ctx);
      S.over._on = true;
      if (!d.shape) putBy(d, ctx._px);
      drawStroke(ctx, { tool: st.tool, colour: st.colour, width: st.width, done: d.shape ? null : d.done,
                        pts: d.shape ? d.shape.pts : penLine(d, ahead, d.doneTo) }, true);
""")
once("""      ctx.fillStyle = col;
      ctx.fill(strokePath(s, px, once));
""", """      ctx.fillStyle = col;
      var path = strokePath(s, px, once);
      if (s.done) path.addPath(s.done);            /* one fill for both, so they never show a seam */
      ctx.fill(path);
""")
once("""  function penLine(d, ahead){
    var p = d.stroke.pts, n = p.length;
    if (ink.ruler && n >= 6) return [p[0], p[1], p[2], p[n-3], p[n-2], p[n-1]];
    if (ahead && ahead.length) p = p.concat(ahead);
    return Pen.settle(p, penReach(d), 2.5 / Math.max(0.7, d.z || 1));
  }
""", """  function penLine(d, ahead, from){
    var p = d.stroke.pts, n = p.length;
    if (ink.ruler && n >= 6) return [p[0], p[1], p[2], p[n-3], p[n-2], p[n-1]];
    if (from) return settledPart(d, from, 0, ahead);
    if (ahead && ahead.length) p = p.concat(ahead);
    return Pen.settle(p, penReach(d), 2.5 / Math.max(0.7, d.z || 1));
  }
  /* points from..to of the stroke (to 0: up to the nib), settled exactly as they
     are when the whole of it is: with enough of the line on either side */
  function settledPart(d, from, to, ahead){
    var p = d.stroke.pts, a = Math.max(0, from - 40), b = to ? Math.min(p.length / 3, to + 41) : p.length / 3;
    var q = p.slice(a * 3, b * 3);
    if (ahead && ahead.length) q = q.concat(ahead);
    q = Pen.settle(q, penReach(d), 2.5 / Math.max(0.7, d.z || 1));
    return to ? q.slice((from - a) * 3, (to - a + 1) * 3) : q.slice((from - a) * 3);
  }
  /* A stroke that goes on for long (shading, one long scribble) is not worked out
     from its beginning again at every move: what lies well behind the nib does
     not change any more, so its outline is put by and only the last part is new. */
  function putBy(d, px){
    var st = d.stroke, n = st.pts.length / 3, from = d.doneTo || 0;
    if (n - from < 700 || st.tool === "marker" || ink.ruler) return;
    var to = n - 200;
    if (!d.done) d.done = new Path2D();
    d.done.addPath(strokePath({ width: st.width, pts: settledPart(d, from, to) }, px, true));
    d.doneTo = to;
  }
""")
open(F, "w", encoding="utf-8").write(s)
print("part 8 written")
