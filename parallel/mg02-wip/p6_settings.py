"""MG-02, part 6: pens that remember, and the words in Settings. Every replacement must match exactly once."""
import sys
F = "/home/claude/my_note_app_sadan_16aug26/index.html"
s = open(F, encoding="utf-8").read()
def once(old, new, n=1):
    global s
    c = s.count(old)
    if c != n: print("NOT FOUND x%d (want %d): %r" % (c, n, old[:110])); sys.exit(1)
    s = s.replace(old, new)

# ---- a colour or a thickness picked while erasing: write again, with the pen you had
once("""        ink.colour = c;
        if (ink.tool === "eraser") ink.tool = "pen";
        rememberCurrentTool();
        paintInkTools();
""", """        penAgain();
        ink.colour = c;
        rememberCurrentTool();
        paintInkTools();
""")
once("""        ink.width = w;
        if (ink.tool === "eraser") ink.tool = "pen";
        rememberCurrentTool();
        paintInkTools();
""", """        penAgain();
        ink.width = w;
        rememberCurrentTool();
        paintInkTools();
""")
once("""        ink.colour = c;
        if (ink.tool === "eraser") ink.tool = "pen";
        rememberCurrentTool(); paintInkTools();
""", """        penAgain();
        ink.colour = c;
        rememberCurrentTool(); paintInkTools();
""")
once("""        ink.width = w;
        if (ink.tool === "eraser") ink.tool = "pen";
        rememberCurrentTool(); paintInkTools();
""", """        penAgain();
        ink.width = w;
        rememberCurrentTool(); paintInkTools();
""")
once("""    ink.colour = this.value;                   /* a raw hex is a valid token */
    if (ink.tool === "eraser") ink.tool = "pen";
    rememberCurrentTool();
""", """    penAgain();
    ink.colour = this.value;                   /* a raw hex is a valid token */
    rememberCurrentTool();
""")
# ---- the eraser picked from the bar also knows which pen to come back to
once("""      rememberCurrentTool();
      ink.tool = t;
      if (t !== "lasso" && t !== "eraser") restoreTool(t);
""", """      rememberCurrentTool();
      if (t === "eraser") eraserReturn = penLast;
      ink.tool = t;
      if (t !== "lasso" && t !== "eraser") restoreTool(t);
""")
# ---- the custom colour box shows the colour in use
once("""    if (typeof paintEvenWidth === "function") paintEvenWidth();
    $("lockBtn").setAttribute("aria-pressed", ink.lock ? "true" : "false");
""", """    if (typeof paintEvenWidth === "function") paintEvenWidth();
    if (toolMem && toolMem[ink.tool]) penLast = ink.tool;
    var own = $("customColour"), hex = inkHex(ink.colour);
    if (own && /^#[0-9a-f]{6}$/i.test(hex) && own.value !== hex.toLowerCase()) own.value = hex;
    $("lockBtn").setAttribute("aria-pressed", ink.lock ? "true" : "false");
""")
# ---- a favourite pen has its own thickness
once("""          rememberCurrentTool();
          ink.tool = it.pen.tool;
          ink.colour = it.pen.colour;
""", """          rememberCurrentTool();
          ink.tool = it.pen.tool;
          /* the thickness this pen was last given; it used to take whatever the
             last tool had, so a pen after the highlighter wrote like one */
          restoreTool(it.pen.tool);
          ink.width = (toolMem.fav && toolMem.fav[it.pen.key]) || ink.width;
          ink.colour = it.pen.colour;
""")
# ---- the four stored pens
once("""      b.addEventListener("click", function(){
        ink.tool = p.tool; ink.colour = p.colour; ink.width = p.width;
        paintInkTools();
      });
      b.addEventListener("contextmenu", function(e){
        e.preventDefault();
        presets[i] = { tool: ink.tool === "eraser" || ink.tool === "lasso" ? "pen" : ink.tool,
                       colour: ink.colour, width: ink.width };
        C.setMeta("presets", presets); buildPresets();
      });
""", """      b.addEventListener("click", function(){
        rememberCurrentTool();
        ink.tool = p.tool; ink.colour = p.colour; ink.width = p.width;
        if (ink.mode === "type") setMode("auto");
        lassoClear();
        rememberCurrentTool();                 /* or the next change of tool forgets it */
        paintInkTools();
      });
      b.addEventListener("contextmenu", function(e){
        e.preventDefault();
        var mine = { tool: toolMem[ink.tool] ? ink.tool : penLast, colour: ink.colour, width: ink.width };
        presets[i] = mine; buildPresets();
        hint("Stored in place " + (i + 1) + ".");
        /* the other three as they are in storage now: another device may have
           changed one since this page was opened */
        C.getMeta("presets", null).then(function(was){
          if (Array.isArray(was) && was.length === presets.length) presets = was;
          presets[i] = mine;
          C.setMeta("presets", presets); buildPresets();
        });
      });
""")
# ---- what is remembered, and where
once("""  function rememberCurrentTool(){
    if (toolMem[ink.tool]){ toolMem[ink.tool] = { colour: ink.colour, width: ink.width }; C.setMeta("toolMem", toolMem); }
  }
""", """  /* the pen, pencil or highlighter you last wrote with: where the eraser, the
     lasso and a tap on a colour lead back to */
  var penLast = "pen";
  function rememberCurrentTool(){
    if (!toolMem[ink.tool] || ink.tool === "fav") return;
    toolMem[ink.tool] = { colour: ink.colour, width: ink.width };
    penLast = ink.tool;
    /* each coloured pen on the favourites bar keeps a thickness of its own */
    FAV_PENS.forEach(function(p){
      if (p.tool === ink.tool && p.colour === ink.colour) (toolMem.fav = toolMem.fav || {})[p.key] = ink.width;
    });
    C.setMeta("toolMem", toolMem);
    try { localStorage.setItem("margin.pens", JSON.stringify({ mem: toolMem, last: penLast })); } catch (e) {}
  }
  /* This device's own pens come first. The shared record travels with the sync,
     and whichever device touched a pen last used to change the pens of the other
     one the next time it was started. */
  function loadPens(shared){
    var own = null;
    try { own = JSON.parse(localStorage.getItem("margin.pens") || "null"); } catch (e) {}
    var m = (own && own.mem) || shared;
    if (m && m.pen && m.pencil && m.marker) toolMem = m;
    /* the pen or the pencil, whichever it was; never straight into highlighting */
    if (own && own.last === "pencil" && ink.tool === "pen") ink.tool = "pencil";
    restoreTool(ink.tool); paintInkTools();
  }
  function penAgain(){
    if (ink.tool !== "eraser" && !(ink.tool === "lasso" && !lassoHas())) return;
    if (ink.tool === "lasso") lassoClear();
    ink.tool = penLast; restoreTool(penLast);
  }
""")
once("""    C.getMeta("toolMem", null).then(function(m){ if (m) { toolMem = m; restoreTool(ink.tool); paintInkTools(); } });
""", """    C.getMeta("toolMem", null).then(loadPens);
""")

# ---- the words in Settings
once("""          <p class="hint">Steadies the wobble in a stroke. Higher is neater but
          rounder; 0 leaves your writing exactly as drawn. Applies to new
          strokes only, so nothing already written is changed.</p>
""", """          <p class="hint">Takes out what is finer than the nib: the tremble of the
          hand and the steps of the screen. Up to 20 small letters keep their
          shape; 50 is neater and a little rounder. New strokes only: nothing
          already written is changed.</p>
""")
once("""          <p class="hint">The line trails the nib slightly, so a tremor never
          reaches the page at all. Unlike the two above, this works while you
          write rather than tidying up afterwards, and it keeps corners sharp.
          High values feel like writing through treacle &mdash; 20 to 40 is
          usually enough.</p>
          <p class="hint"><b>Which to use.</b> Try <b>Steady my hand</b> first;
          it is the one that changes how writing feels. <b>Curve</b> tidies
          what is already on the page. <b>Smoothing</b> is the strongest and
          the most likely to round off small letters.</p>
        </div>
""", """          <p class="hint">At 0 the line is right under the nib. Higher, it trails
          the nib, so a strong tremor never reaches the page; the price is a
          line that lags and small letters that lose their corners.</p>
          <label class="check"><input type="checkbox" id="setPenAhead"> Draw a little ahead of the nib</label>
          <p class="hint">Shows the line where the pen is about to be, so that it
          seems to lag less. It is only shown, never stored. Switch it off if
          the tip of the line ever seems to flicker.</p>
          <p class="hint"><b>Which to use.</b> Leave them as they are, unless
          something bothers you. A wobbly line: <b>Smoothing</b>, 5 at a time. A
          strong tremor: <b>Steady my hand</b>. Joins that look pointed:
          <b>Curve</b>.</p>
        </div>
""")
once("""          <p class="hint">Straightens lines and turns rough circles, boxes and
          triangles into clean ones. &ldquo;Always&rdquo; is the Samsung Notes
          way; it can catch a stray letter, and undo puts it straight back.</p>
""", """          <p class="hint">Draw a line, an arrow, a circle, an ellipse, a box, a
          triangle or a star without lifting, then rest the nib for half a second:
          it turns clean. Keep holding and move the pen to resize it. One Undo
          gives you your own drawing back. Resting at the <b>start</b> of a touch
          is still the eraser, and anything smaller than a line and a half of
          writing is left alone.</p>
""")
once("""    $("setStabilise").value = cfg.stabilise;
""", """    $("setStabilise").value = cfg.stabilise;
    $("setPenAhead").checked = cfg.penAhead !== false;
""")
once("""    bindCheck("setHover", "hoverDot");
""", """    bindCheck("setHover", "hoverDot");
    bindCheck("setPenAhead", "penAhead");
""")
once("""    eraser:  "Rubs out whole strokes you drag across. The ring under the nib shows its reach.",
""", """    eraser:  "Rubs out what its ring touches: whole strokes, or only the part under the ring. Tap it again to choose, and to change its size.",
""")
open(F, "w", encoding="utf-8").write(s)
print("part 6 written")
