"""MG-02, part 9: what was pasted can be moved at once, whatever tool was in hand. Every replacement must match exactly once."""
import sys
F = "/home/claude/my_note_app_sadan_16aug26/index.html"
s = open(F, encoding="utf-8").read()
def once(old, new, n=1):
    global s
    c = s.count(old)
    if c != n: print("NOT FOUND x%d (want %d): %r" % (c, n, old[:110])); sys.exit(1)
    s = s.replace(old, new)
once("""    $("lassoBar").hidden = true;
    if ($("lassoMore")) $("lassoMore").hidden = true;
    hideLassoStyle();
    redrawAll();
  }
""", """    $("lassoBar").hidden = true;
    if ($("lassoMore")) $("lassoMore").hidden = true;
    hideLassoStyle();
    /* it was only lent, for something pasted (lendLasso): the pen comes back */
    var back = lasso.back; lasso.back = null;
    if (back && ink.tool === "lasso"){ ink.tool = back; restoreTool(back); paintInkTools(); }
    redrawAll();
  }
""")
once("""    if (lassoHas()) lassoSnapBox();
    $("lassoBar").hidden = !lassoHas();
    if ($("lassoMore")) $("lassoMore").hidden = true;
""", """    if (lassoHas()){ lassoSnapBox(); lendLasso(); }
    $("lassoBar").hidden = !lassoHas();
    if ($("lassoMore")) $("lassoMore").hidden = true;
""")
once("""      if (t === "eraser") eraserReturn = penLast;
""", """      if (t === "eraser") eraserReturn = penLast;
      if (t === "lasso") lasso.back = null;      /* chosen, not lent */
""")
once("""      var p = S.toPage(e);
      if (ink.tool === "lasso"){
        if (lassoHas() && lasso.poly){
""", """      var p = S.toPage(e);
      /* pasted something, and now the pen comes down beside it: that is writing */
      if (ink.tool === "lasso" && lasso.back &&
          !(lassoHas() && lasso.poly && (lassoHitHandle(p.x, p.y) || lassoInCatch(p.x, p.y)))) lassoClear();
      if (ink.tool === "lasso"){
        if (lassoHas() && lasso.poly){
""")
once("""  /* the strokes of one lasso picture that the other does not have, by id */""", """  /* What has just been pasted is caught, "still selected" — but with the pen in
     hand it could not be moved: the pen wrote over it. So the lasso is lent to
     the pen until the paste is put down: a tap or a stroke anywhere else, and the
     pen is back. */
  function lendLasso(){
    if (ink.tool === "lasso") return;
    rememberCurrentTool();
    lasso.back = toolMem[ink.tool] ? ink.tool : penLast;
    ink.tool = "lasso";
    paintInkTools();
  }

  /* the strokes of one lasso picture that the other does not have, by id */""")
once("""      hint("Nothing in that box.");
""", """      hint(inkClip.length || elClip.length ? "Nothing in that box. To paste here, hold a finger on the page." : "Nothing in that box.");
""")
open(F, "w", encoding="utf-8").write(s)
print("part 9 written")
