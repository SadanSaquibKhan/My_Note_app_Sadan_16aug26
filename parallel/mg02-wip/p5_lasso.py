"""MG-02, part 5: the lasso. Every replacement must match exactly once."""
import sys
F = "/home/claude/my_note_app_sadan_16aug26/index.html"
s = open(F, encoding="utf-8").read()
def once(old, new, n=1):
    global s
    c = s.count(old)
    if c != n: print("NOT FOUND x%d (want %d): %r" % (c, n, old[:110])); sys.exit(1)
    s = s.replace(old, new)

once("""    if (op.t === "lasso") return lassoReplayStrokes(strokes, op.after && op.after.strokes);
""", """    if (op.t === "lasso") return lassoReplayStrokes(strokes, op.after && op.after.strokes, op.before && op.before.strokes);
""")
once("""    if (op.t === "lasso") return lassoReplayStrokes(strokes, op.before && op.before.strokes);
""", """    if (op.t === "lasso") return lassoReplayStrokes(strokes, op.before && op.before.strokes, op.after && op.after.strokes);
""")
once("""  /* a lasso move/scale/recolour replaces the caught strokes in place, by id */
  function lassoReplayStrokes(strokes, copies){
    if (!copies || !copies.length) return strokes;
    var by = {};
    copies.forEach(function(s){ if (s && s.id) by[s.id] = JSON.parse(JSON.stringify(s)); });
""", """  /* a lasso move/scale/recolour replaces the caught strokes in place, by id.
     Each is found by the id it has on the page now (from), which is not the one
     it is going back to: a changed stroke has an id of its own (lassoRename). */
  function lassoReplayStrokes(strokes, copies, from){
    if (!copies || !copies.length) return strokes;
    var by = {}, pairs = from && from.length === copies.length;
    copies.forEach(function(s, i){
      if (s && s.id) by[(pairs && from[i] ? from[i] : s).id] = JSON.parse(JSON.stringify(s));
    });
""")
once("""      if (op.t === "swap"){ S.markGone(opIds(op, "to")); S.markBack(opIds(op)); }
      S.strokes = C.revertOp(S.strokes, op);
""", """      if (op.t === "swap"){ S.markGone(opIds(op, "to")); S.markBack(opIds(op)); }
      if (op.t === "lasso"){ S.markGone(shotIds(op.after, op.before)); S.markBack(shotIds(op.before, op.after)); }
      S.strokes = C.revertOp(S.strokes, op);
""")
once("""      if (op.t === "swap"){ S.markGone(opIds(op)); S.markBack(opIds(op, "to")); }
      S.strokes = C.applyOp(S.strokes, op);
""", """      if (op.t === "swap"){ S.markGone(opIds(op)); S.markBack(opIds(op, "to")); }
      if (op.t === "lasso"){ S.markGone(shotIds(op.before, op.after)); S.markBack(shotIds(op.after, op.before)); }
      S.strokes = C.applyOp(S.strokes, op);
""")
once("""  /* after an undo or a redo the box may be round strokes that are gone */""", """  /* the strokes of one lasso picture that the other does not have, by id */
  function shotIds(shot, other){
    var has = {};
    ((other && other.strokes) || []).forEach(function(s){ has[s.id] = 1; });
    return ((shot && shot.strokes) || []).map(function(s){ return s.id; }).filter(function(id){ return !has[id]; });
  }
  /* A stroke that has been moved, resized or recoloured goes on as a NEW stroke in
     the old one's place, and the old one is marked as erased. The sync joins two
     copies of a page stroke by stroke, by id, and takes one id to be one stroke
     that never changes: a word moved on the tablet stayed where it was on the
     laptop, and each device kept its own version for ever. */
  function lassoRename(S, before){
    var was = {}, now = {};
    (before.strokes || []).forEach(function(s){ was[s.id] = JSON.stringify(s); });
    S.strokes = S.strokes.map(function(s){
      if (!was[s.id] || was[s.id] === JSON.stringify(s)) return s;
      var c = changedStroke(s, { id: C.newId("s") });
      now[s.id] = c;
      return c;
    });
    var ids = Object.keys(now);
    if (!ids.length) return false;
    S.markGone(ids);
    lasso.picked = lasso.picked.map(function(s){ return now[s.id] || s; });
    return true;
  }
  /* a copy with something different about it. Never the stroke itself: earlier
     steps of Undo still hold it, and it has to be what it was then. */
  function changedStroke(s, what){
    var c = {};
    Object.keys(s).forEach(function(k){ c[k] = s[k]; });
    Object.keys(what).forEach(function(k){ c[k] = what[k]; });
    if (c.pts === s.pts && c.width === s.width && outlines && outlines.get(s)) outlines.set(c, outlines.get(s));
    return c;
  }
  /* a stroke that is being dragged keeps its outline, moved along with it */
  function carryOutline(from, to, dx, dy){
    var c = outlines && outlines.get(from);
    if (!c || !to || typeof DOMMatrix !== "function") return;
    var p = new Path2D(), n = {};
    p.addPath(c.path, new DOMMatrix([1, 0, 0, 1, dx, dy]));
    Object.keys(c).forEach(function(k){ n[k] = c[k]; });
    n.pts = to.pts; n.path = p;
    outlines.set(to, n);
  }

  /* after an undo or a redo the box may be round strokes that are gone */""")
once("""    try {
      if (JSON.stringify(before) === JSON.stringify(after)) return;
    } catch (e) {}
    S.undo.push(tagOp({
      t: "lasso",
""", """    try {
      if (JSON.stringify(before) === JSON.stringify(after)) return;
    } catch (e) {}
    if (lassoRename(S, before)) after = lassoCapture();
    S.undo.push(tagOp({
      t: "lasso",
""")
once("""      var moved = C.translateStrokes(lasso.picked, dx, dy);
      S.strokes = S.strokes.map(function(s){
        if (!ids[s.id]) return s;
        return moved.shift();
      });
""", """      var moved = C.translateStrokes(lasso.picked, dx, dy);
      S.strokes = S.strokes.map(function(s){
        if (!ids[s.id]) return s;
        carryOutline(s, moved[0], dx, dy);
        return moved.shift();
      });
""")
once("""    var ids = {}; lasso.picked.forEach(function(s){ ids[s.id] = 1; });
    S.strokes.forEach(function(s){ if (ids[s.id]) s.colour = c; });
""", """    var ids = {}; lasso.picked.forEach(function(s){ ids[s.id] = 1; });
    S.strokes = S.strokes.map(function(s){ return ids[s.id] ? changedStroke(s, { colour: c }) : s; });
    lasso.picked = S.strokes.filter(function(s){ return ids[s.id]; });
""")
once("""    S.strokes.forEach(function(s){
      if (ids[s.id]) s.width = Math.max(0.6, Math.min(20, s.width * f));
    });
""", """    S.strokes = S.strokes.map(function(s){
      return ids[s.id] ? changedStroke(s, { width: Math.max(0.6, Math.min(20, s.width * f)) }) : s;
    });
    lasso.picked = S.strokes.filter(function(s){ return ids[s.id]; });
""")
# copying the working into the note: every stroke, not only the first, is one step of Undo
once("""    var moved = C.translateStrokes(lasso.picked, 60 - b.minX, dropY - b.minY);
    noteSurface.strokes = noteSurface.strokes.concat(moved);
    noteSurface.undo.push(tagOp({ t:"add", s: moved[0] })); clearTextRedo();
""", """    var moved = C.translateStrokes(lasso.picked, 60 - b.minX, dropY - b.minY);
    moved.forEach(function(s){ s.id = C.newId("s"); });      /* copies, not the same strokes twice */
    noteSurface.strokes = noteSurface.strokes.concat(moved);
    /* all of them: with only the first in the step, Undo took back one stroke */
    noteSurface.undo.push(tagOp({ t:"add", ss: moved.map(function(s){ return { s: s }; }) }));
    noteSurface.redo = []; clearTextRedo();
""")
# a pasted picture or typed block can be undone as well
once("""    var addedEls = [];
    var host = (S.name === "practice") ? $("pracText") : $("body");
    (elClip || []).forEach(function(rec){""", """    var addedEls = [];
    var host = (S.name === "practice") ? $("pracText") : $("body");
    /* as when they are deleted: noted before and after, or Undo passes over them */
    var intoBody = !!(elClip && elClip.length) && S.name !== "practice" && typeof snapText === "function";
    if (intoBody) snapText();
    (elClip || []).forEach(function(rec){""")
once("""    if (addedEls.length) markDirty();
    S.redraw(); S.queueSave(); paintInkTools();
    lasso.surface = S;
""", """    if (intoBody) snapText();
    if (addedEls.length) markDirty();
    S.redraw(); S.queueSave(); paintInkTools();
    lasso.surface = S;
""")
once("""    if (lasso.poly){
      var b = C.polyBounds(lasso.poly);
      if (b){ mid = { x: b.maxX + 24, y: b.minY }; }
    }
""", """    if (lasso.poly && lasso.surface === S && lassoHas()){
      var b = C.polyBounds(lasso.poly);
      if (b){ mid = { x: b.maxX + 24, y: b.minY }; }
    }
""")
open(F, "w", encoding="utf-8").write(s)
print("part 5 written")
