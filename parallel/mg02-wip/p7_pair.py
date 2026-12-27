"""MG-02, part 7: words and handwriting pasted or deleted together are one step of Undo. Every replacement must match exactly once."""
import sys
F = "/home/claude/my_note_app_sadan_16aug26/index.html"
s = open(F, encoding="utf-8").read()
def once(old, new, n=1):
    global s
    c = s.count(old)
    if c != n: print("NOT FOUND x%d (want %d): %r" % (c, n, old[:110])); sys.exit(1)
    s = s.replace(old, new)

once("""    var S = ink.surfaces[ink.active] || noteSurface;
    var added = [];
    if (inkClip.length){
""", """    var S = ink.surfaces[ink.active] || noteSurface;
    /* pasted words are noted before and after, as when they are deleted, or Undo
       passes over them */
    var intoBody = !!(elClip && elClip.length) && S.name !== "practice" && typeof snapText === "function";
    if (intoBody) snapText();
    var added = [];
    if (inkClip.length){
""")
once("""    /* as when they are deleted: noted before and after, or Undo passes over them */
    var intoBody = !!(elClip && elClip.length) && S.name !== "practice" && typeof snapText === "function";
    if (intoBody) snapText();
""", "")
once("""    if (intoBody) snapText();
    if (addedEls.length) markDirty();
""", """    if (intoBody){ snapText(); if (added.length) oneStep(S); }
    if (addedEls.length) markDirty();
""")
once("""      if (hitBody && typeof snapText === "function") snapText();
      markDirty();
""", """      if (hitBody && typeof snapText === "function"){ snapText(); if (lasso.picked.length) oneStep(S); }
      markDirty();
""")
once("""    } else {
      textUndo();
      revealCaret();
    }
    paintGlobalUndo();
""", """    } else {
      textUndo();
      revealCaret();
      /* the handwriting that came or went with those words (oneStep) */
      if (i.S && i.S.undo.length && i.S.undo[i.S.undo.length - 1].pair === t) i.S.doUndo();
    }
    paintGlobalUndo();
""")
once("""      i.S.doRedo();
      revealOp(top);
    } else {
""", """      i.S.doRedo();
      redoPair(top);
      revealOp(top);
    } else {
""")
once("""  /* after an undo or a redo the box may be round strokes that are gone */
  function lassoStillThere(S){
    if (lasso.surface !== S || !lasso.picked || !lasso.picked.length) return;
    var on = {}, was = lasso.picked.length;
    S.strokes.forEach(function(s){ on[s.id] = s; });
    lasso.picked = lasso.picked.map(function(s){ return on[s.id]; }).filter(Boolean);
    if (lasso.picked.length === was) return;
    if (!lassoHas()) lassoClear(); else { lassoSnapBox(); placeLassoPop(); }
  }
""", """  /* after an undo or a redo the box may be round things that are gone */
  function lassoStillThere(S){
    if (lasso.surface !== S || !lassoHas()) return;
    var on = {}, was = lasso.picked.length + lasso.pickedEls.length;
    S.strokes.forEach(function(s){ on[s.id] = s; });
    lasso.picked = lasso.picked.map(function(s){ return on[s.id]; }).filter(Boolean);
    lasso.pickedEls = lasso.pickedEls.filter(function(el){ return el && el.isConnected; });
    if (lasso.picked.length + lasso.pickedEls.length === was) return;
    if (!lassoHas()) lassoClear(); else { lassoSnapBox(); placeLassoPop(); }
  }

  /* ---- one tap, one Undo ----
     Handwriting and typed words have a history each. Pasting or deleting a box
     that holds both made two steps, and Undo seemed to do half of its job. The
     handwriting's step carries the number of the words' step made with it, and
     Undo and Redo then do both. */
  function oneStep(S){
    var past = textHistNow().past, t = past[past.length - 1], i = S.undo[S.undo.length - 1];
    if (t && i && t.seq === i.seq + 1) i.pair = t.seq;
  }
  function redoPair(op){
    if (!op || op.pair == null) return;
    var h = textHistNow(), f = h.future[h.future.length - 1];
    if (!f || f.seq !== op.pair) return;
    textRedo();
    if (h.past.length) op.pair = h.past[h.past.length - 1].seq;
  }
""")
open(F, "w", encoding="utf-8").write(s)
print("part 7 written")
