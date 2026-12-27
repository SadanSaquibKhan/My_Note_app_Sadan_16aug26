"""MG-02, part 2: lifting the pen, resting the nib, the eraser, undo. Every replacement must match exactly once."""
import sys
F = "/home/claude/my_note_app_sadan_16aug26/index.html"
s = open(F, encoding="utf-8").read()
def once(old, new, n=1):
    global s
    c = s.count(old)
    if c != n: print("NOT FOUND x%d (want %d): %r" % (c, n, old[:110])); sys.exit(1)
    s = s.replace(old, new)

once("""      S.drawing = { stroke: st };
      S.strokes.push(st);
      S.live();                                  /* ink the moment the nib lands */""", """      S.drawing = { stroke: st };
      livePress(S.drawing, e, p.x, p.y);
      S.strokes.push(st);
      S.live();                                  /* ink the moment the nib lands */""")
once("""      if (!d) return;
      S.drawing = null;
      lassoBarBusy(false);""", """      if (!d) return;
      S.drawing = null;
      clearTimeout(d.restT);
      S.liveOff();                               /* what stays is drawn below, before anything is shown */
      lassoBarBusy(false);""")
once("""        if (d.removed.length){ S.undo.push(tagOp({ t:"del", ss:d.removed })); S.redo = []; clearTextRedo(); S.queueSave(); }
""", """        if (d.removed.length){ S.undo.push(tagOp({ t:"del", ss:d.removed })); S.redo = []; clearTextRedo(); S.queueSave(); }
        if (d.cuts) endCuts(S, d.cuts);
""")
a = s.index("      /* The stabilised line trails the nib, so on lifting it would stop short\n")
b = s.index("    S.eraseAt = function(x, y){")
s = s[:a] + """      /* the last place the nib was, if the line stopped short of it */
      if (d.raw && (Math.abs(d.raw.x - st.pts[st.pts.length - 3]) > 0.05 ||
                    Math.abs(d.raw.y - st.pts[st.pts.length - 2]) > 0.05)){
        st.pts.push(d.raw.x, d.raw.y, d.raw.p);
      }
      lastStrokeEnd = Date.now();
      if (S.name === "note") setTimeout(growForInk, 0);
      if (d.even && cfg.pressure !== "off") st.flat = true;     /* this device reports no press */
      var drawn = st.pts.slice();
      /* What is kept is the line you saw. It used to be thinned to within 0.6 of
         a unit after the lift — more than a screen pixel each side — which is
         why small letters came out a little angular and changed as the pen left
         them. Now it keeps every point the eye could tell is missing. */
      st.pts = penKept(d);
      if (typeof paintPressure === "function") paintPressure();
      rulerSnap(st);
      learnPress(d);
      dropBoundsOf([st]);          /* a scroll mid-stroke measured it half written */
      S.undo.push(tagOp({ t:"add", s:st })); S.redo = []; clearTextRedo();
      /* "always" tidies every stroke that looks like a shape as the pen lifts;
         "hold" has already done it, under the nib, if you rested there */
      var shape = d.shape || (shapeMode() === "always" ? shapeOf(d, drawn) : null);
      var shown = shape ? putShape(S, st, shape) : st;
      /* one stroke more on the page, and nothing else drawn again */
      var ctx = S.ctx();
      if (ctx && !S.canvas._blank) drawStroke(ctx, shown); else S.redraw();
      S.queueSave(); paintInkTools();
      creepAfter(S, d.y);
    };

""" + s[b:]
once("""    S.eraseAt = function(x, y){
      var hit = [];
      var r = eraseRadius(S.name);
""", """    S.eraseAt = function(x, y){
      var hit = [];
      var r = eraseRadius(S.name);
      /* "part of a stroke": what is under the ring goes, the rest stays */
      if (ink.eraseMode === "area"){ cutAt(S, x, y, r); return; }
""")
# ---- undo and redo
once("""      if (op.t === "add" && op.s) S.markGone([op.s.id]);
      S.strokes = C.revertOp(S.strokes, op);
      if (op.t === "lasso" && typeof lassoReplayEls === "function")
        lassoReplayEls(op.before);
""", """      if (op.t === "add") S.markGone(opIds(op));
      if (op.t === "swap"){ S.markGone(opIds(op, "to")); S.markBack(opIds(op)); }
      S.strokes = C.revertOp(S.strokes, op);
      if (op.t === "lasso" && typeof lassoReplayEls === "function")
        lassoReplayEls(op.before);
      lassoStillThere(S);
""")
once("""      if (op.t === "add" && op.s) S.markBack([op.s.id]);
      S.strokes = C.applyOp(S.strokes, op);
      if (op.t === "lasso" && typeof lassoReplayEls === "function")
        lassoReplayEls(op.after);
""", """      if (op.t === "add") S.markBack(opIds(op));
      if (op.t === "swap"){ S.markGone(opIds(op)); S.markBack(opIds(op, "to")); }
      S.strokes = C.applyOp(S.strokes, op);
      if (op.t === "lasso" && typeof lassoReplayEls === "function")
        lassoReplayEls(op.after);
      lassoStillThere(S);
""")
once("""    if (op.t === "add") return strokes.concat([op.s]);
    if (op.t === "del"){
      var gone = {};""", """    /* one stroke (op.s), or several at once (op.ss) — a paste adds several, and
       this only ever looked at op.s, so undoing a paste did nothing at all */
    if (op.t === "add") return strokes.concat(op.ss ? op.ss.map(function(x){ return x.s; }) : [op.s]);
    /* each stroke in op.ss gives way to the strokes in its .to, in its place */
    if (op.t === "swap"){
      var by = {};
      op.ss.forEach(function(x){ by[x.s.id] = x.to || []; });
      return strokes.reduce(function(out, s){ return out.concat(by[s.id] || [s]); }, []);
    }
    if (op.t === "del"){
      var gone = {};""")
once("""    if (op.t === "add") return strokes.filter(function(s){ return s.id !== op.s.id; });
    if (op.t === "del" || op.t === "clear"){
      var out = strokes.slice();
      var back = (op.t === "clear") ? op.ss : op.ss;
""", """    if (op.t === "add"){
      var added = {};
      (op.ss || [op]).forEach(function(x){ if (x && x.s) added[x.s.id] = 1; });
      return strokes.filter(function(s){ return !added[s.id]; });
    }
    if (op.t === "del" || op.t === "clear" || op.t === "swap"){
      var put = {};
      if (op.t === "swap") op.ss.forEach(function(x){ (x.to || []).forEach(function(s){ put[s.id] = 1; }); });
      var out = strokes.filter(function(s){ return !put[s.id]; });
      var back = op.ss;
""")
# ---- drawing a stroke
a = s.index("  function drawStroke(ctx, s){\n    ctx.save();")
b = s.index("  function drawLasso(ctx, poly, selected){")
s = s[:a] + """  /* The outline of a stroke, kept for as long as the stroke is unchanged: a page
     is drawn again at every step of a scroll, and working the outlines out again
     each time was most of that. Kept beside the stroke, never on it, so nothing
     of this can reach storage. px: screen pixels to a page unit. */
  var outlines = (typeof WeakMap === "function") ? new WeakMap() : null;
  function strokePath(s, px, once){
    var q = Math.pow(2, Math.round(Math.log(px) / Math.LN2 * 4) / 4);     /* near enough is the same */
    var g = curveStrength() / 6, r = C.pressureRange();
    var c = (!once && outlines) ? outlines.get(s) : null;
    if (c && c.pts === s.pts && c.n === s.pts.length && c.w === s.width && c.q === q &&
        c.g === g && c.a === r.a && c.b === r.b) return c.path;
    /* Never thinner on the screen than about one of its pixels: less than that
       can only be shown as a paler line, and a pale line is what "faint" is. */
    var least = 0.45 / q, w = s.width;
    var m = Pen.middle(s.pts, function(p){ return Math.max(least, C.penWidth(w, p) / 2); }, g, 0.08 / q);
    var o = Pen.outline(m, 0.08 / q), path = new Path2D(), i;
    path.moveTo(o[0], o[1]);
    for (i = 2; i < o.length; i += 2) path.lineTo(o[i], o[i+1]);
    path.closePath();
    if (!once && outlines) outlines.set(s, { pts: s.pts, n: s.pts.length, w: w, q: q, g: g, a: r.a, b: r.b, path: path });
    return path;
  }
  function drawStroke(ctx, s, once){
    var p = s && s.pts;
    if (!p || p.length < 3) return;
    var px = ctx._px, col = inkHex(s.colour);
    if (!px){ var t = ctx.getTransform(); px = Math.sqrt(t.a * t.a + t.b * t.b) || 1; }
    ctx.save();
    if (s.tool === "marker"){
      /* a felt tip has one width: one line along the same curve the pen follows */
      ctx.globalAlpha *= 0.32; ctx.lineCap = "butt"; ctx.lineJoin = "round";
      ctx.lineWidth = s.width * 4; ctx.strokeStyle = col;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]);
      var g = curveStrength() / 6, n = p.length / 3;
      for (var i = 0; i < n - 1; i++){
        var a = (i > 0 ? i - 1 : i) * 3, b = i * 3, c = b + 3, d = (i + 2 < n ? i + 2 : i + 1) * 3;
        ctx.bezierCurveTo(p[b] + (p[c] - p[a]) * g, p[b+1] + (p[c+1] - p[a+1]) * g,
                          p[c] - (p[d] - p[b]) * g, p[c+1] - (p[d+1] - p[b+1]) * g, p[c], p[c+1]);
      }
      ctx.stroke();
    } else {
      if (s.tool === "pencil") ctx.globalAlpha *= 0.55;
      ctx.fillStyle = col;
      ctx.fill(strokePath(s, px, once));
    }
    ctx.restore();
  }

  /* MG-02 the pen at work: begin */
  /* ================= the pen at work (MG-02) =================
     What sits between the pen's reports and the geometry above. d is the stroke
     in hand (S.drawing); everything here reads and writes only that. */

  /* ---- the press ----
     mid is the press this hand usually writes with on this device: a running
     middle, kept on the device (localStorage, not the notes), so that ordinary
     writing keeps the thickness it has always had (Pen.evenPress). */
  var penMid = 0;
  function penMidNow(){
    if (!penMid){
      try { penMid = Number(localStorage.getItem("margin.penMid")) || 0; } catch (e) {}
      if (!(penMid > 0.04 && penMid < 0.96)){
        /* never written here with this build: ask the writing already on the page */
        var seen = [];
        noteSurface.strokes.forEach(function(s){
          if (s.shaped || s.flat || s.tool !== "pen" || !s.pts) return;
          for (var i = 2; i < s.pts.length; i += 3) if (s.pts[i] !== 0.5) seen.push(s.pts[i]);
        });
        seen.sort(function(a, b){ return a - b; });
        penMid = seen.length > 60 ? Math.max(0.12, Math.min(0.75, seen[seen.length >> 1])) : 0.35;
      }
    }
    return penMid;
  }
  function learnPress(d){
    if (d.even || !(d.pn >= 6)) return;
    penMid = penMidNow() + (d.ps / d.pn - penMidNow()) * 0.04;
    try { localStorage.setItem("margin.penMid", penMid.toFixed(3)); } catch (e) {}
  }
  /* A mouse, and some pens sent through a second screen, report the same press
     for ever. Then the speed of the hand stands in for it, a little: slow is
     somewhat heavier. It is worked out as you write, so the line does not change
     its thickness when you lift (it used to). */
  function livePress(d, ev, x, y){
    var raw = (typeof ev.pressure === "number" && ev.pressure > 0) ? ev.pressure : 0.5;
    if (d.p0 == null){ d.p0 = raw; d.even = true; d.ps = 0; d.pn = 0; d.v = 0; }
    else if (Math.abs(raw - d.p0) > 0.001) d.even = false;
    d.ps += raw; d.pn++;
    if (cfg.pressure === "off") return 0.5;
    var was = d.at, now = ev.timeStamp || 0;
    d.at = { x: x, y: y, t: now };
    if (!d.even) return strokePressure(ev);
    if (was && now > was.t){
      var v = Math.sqrt((x - was.x) * (x - was.x) + (y - was.y) * (y - was.y)) / (now - was.t);
      d.v += (Math.min(v, 1) - d.v) * 0.25;
    }
    return 0.5 - 0.14 * Math.min(1, d.v / 0.4);
  }

  /* ---- how coarse this pen's reports are ----
     The tablet's own pen reports fractions of a pixel. A pen that comes through
     a second screen may only report whole ones, and a slanted line is then a
     flight of stairs. Seen from the reports themselves, never asked. */
  function noteGrain(d, ev, z){
    var dpr = window.devicePixelRatio || 1;
    function whole(v){ return Math.abs(v - Math.round(v)) < 0.004; }
    if (d.g == null) d.g = 1;
    if (d.g === 1 && !(whole(ev.clientX) && whole(ev.clientY))) d.g = 2;
    if (d.g === 2 && !(whole(ev.clientX * dpr) && whole(ev.clientY * dpr))) d.g = 0;
    d.z = z;
  }
  /* "Handwriting smoothing" is how far along the line a point may look for its
     neighbours. Zoomed in, the same hand covers less of the page, so it is
     reckoned on the glass, not on the page. */
  function penReach(d){
    var z = Math.max(0.7, d.z || 1), r = 1.2 + 0.03 * Math.max(0, Math.min(50, Number(cfg.smooth) || 0));
    if (d.g) r = Math.max(r, 3.5 / (d.g === 2 ? (window.devicePixelRatio || 1) : 1));
    return r / z;
  }
  function penLine(d, ahead){
    var p = d.stroke.pts, n = p.length;
    if (ink.ruler && n >= 6) return [p[0], p[1], p[2], p[n-3], p[n-2], p[n-1]];
    if (ahead && ahead.length) p = p.concat(ahead);
    return Pen.settle(p, penReach(d), 2.5 / Math.max(0.7, d.z || 1));
  }
  /* what is stored: no point the eye would miss, to a hundredth of a unit */
  function penKept(d){
    var px = (window.devicePixelRatio || 1) * (d.z || 1);
    return C.roundPts(C.simplify(penLine(d), Math.max(0.03, Math.min(0.12, 0.26 / px)), 0.04), 2);
  }

  /* ---- a little ahead of the nib ----
     By the time a report has been drawn and shown, the pen has moved on. The
     browser can say where it will be; that piece is drawn too, on the stroke's
     own layer, and is gone at the next report. Never stored. Only straight on
     and only as far as the pen came since the last frame, because a guess round
     a corner is a line you did not write. */
  function aheadOf(S, e, at){
    var d = S.drawing, out = [], i, j;
    if (cfg.penAhead === false || !e.getPredictedEvents || !d.raw || ink.ruler) return null;
    var p = d.stroke.pts, n = p.length;
    if (n < 15) return null;
    var hx = 0, hy = 0, hl = 0;
    for (j = n - 6; j >= 0; j -= 3){
      hx = d.raw.x - p[j]; hy = d.raw.y - p[j+1]; hl = Math.sqrt(hx * hx + hy * hy);
      if (hl > 2 / at.z) break;
    }
    if (hl < 1.2 / at.z) return null;
    var list = e.getPredictedEvents() || [], came = d.came || 0;
    d.came = d.last ? Math.sqrt((d.raw.x - d.last.x) * (d.raw.x - d.last.x) + (d.raw.y - d.last.y) * (d.raw.y - d.last.y)) : 0;
    d.last = d.raw;
    came = Math.min(Math.max(came, d.came), 9 / at.z);
    for (i = 0; i < list.length && i < 3; i++){
      var gx = (list[i].clientX - at.x) / at.z - d.raw.x, gy = (list[i].clientY - at.y) / at.z - d.raw.y;
      var gl = Math.sqrt(gx * gx + gy * gy);
      if (gl < 0.1 || gx * hx + gy * hy < 0.88 * gl * hl || gl > came) break;
      out.push(d.raw.x + gx, d.raw.y + gy, d.raw.p);
    }
    return out;
  }

  /* ---- resting the nib at the end of a stroke tidies it ----
     Resting it at the START is the eraser (armPenHold) and stays so: there has
     to be a drawing, and one of some size, before a rest can mean this. Twice
     the height of a capital letter is the least, so that pausing for thought at
     the end of an o, an l or a minus sign never turns it into geometry. */
  var TIDY_REST_MS = 500, TIDY_LEAST = 42;
  function restAtEnd(S, e){
    var d = S.drawing;
    if (!d || !d.stroke || d.shape) return;
    /* a nib resting on glass still trembles by a pixel or two, and says so
       hundreds of times a second; only real travel starts the clock again */
    if (d.rest && Math.abs(e.clientX - d.rest.x) <= 4 && Math.abs(e.clientY - d.rest.y) <= 4) return;
    d.rest = { x: e.clientX, y: e.clientY };
    clearTimeout(d.restT);
    if (shapeMode() === "off" || ink.ruler) return;
    d.restT = setTimeout(function(){
      if (S.drawing !== d) return;
      var sh = shapeOf(d, d.stroke.pts);
      if (!sh) return;
      d.shape = sh; d.held = d.raw || { x: d.stroke.pts[0], y: d.stroke.pts[1] };
      S.live();
    }, TIDY_REST_MS);
  }
  function shapeOf(d, pts){
    var b = C.inkBounds([{ pts: pts }]);
    if (!b || Math.max(b.maxX - b.minX, b.maxY - b.minY) < TIDY_LEAST) return null;
    var press = 0, n = 0;
    for (var i = 2; i < pts.length; i += 3){ press += pts[i]; n++; }
    var sh = Pen.tidy(pts, Math.round(press / n * 100) / 100);
    /* a highlighter is only ever meant to run straight */
    return (sh && d.stroke.tool === "marker" && sh.kind !== "line") ? null : sh;
  }
  /* still holding: the shape follows the pen, once it has really moved */
  function pullShape(S, d, x, y, z){
    var dx = x - d.held.x, dy = y - d.held.y, l = Math.sqrt(dx * dx + dy * dy), slack = 6 / z;
    if (!d.pulled && l < slack) return;
    d.pulled = true;
    var f = l > slack ? (l - slack) / l : 0;
    Pen.stretch(d.shape, dx * f, dy * f);
    S.live();
  }
  /* The drawing gives way to the clean shape as a step of its own, so that one
     Undo gives the drawing back and a second one takes that away too. The shape
     is a stroke with its own name: a copy of the page on another device can then
     never mix the two up. */
  function putShape(S, st, shape){
    var c = {};
    Object.keys(st).forEach(function(k){ c[k] = st[k]; });
    c.id = C.newId("s"); c.pts = shape.pts; c.shaped = shape.kind;
    swapStrokes(S, [{ i: S.strokes.indexOf(st), s: st, to: [c] }]);
    return c;
  }
  /* one undo step in which strokes give way to others */
  function swapStrokes(S, ss){
    var op = { t: "swap", ss: ss };
    S.markGone(opIds(op));
    S.strokes = C.applyOp(S.strokes, op);
    S.undo.push(tagOp(op)); S.redo = []; clearTextRedo();
  }
  function opIds(op, which){
    var ids = [];
    if (which === "to") (op.ss || []).forEach(function(x){ (x.to || []).forEach(function(s){ ids.push(s.id); }); });
    else (op.ss || [op]).forEach(function(x){ if (x && x.s) ids.push(x.s.id); });
    return ids;
  }

  /* ---- the eraser that takes part of a stroke ----
     A stroke is never altered: the pieces left over are new strokes, with their
     own names, the old one's time (so playback and replay still find them) and
     its colour and width; the old one is marked as erased. That is what the sync
     already understands — strokes added and strokes erased — so a page cut on one
     device and written on by another keeps both. One rub, from the nib landing to
     it lifting, is one step for Undo, which puts the very same strokes back. */
  function cutAt(S, x, y, r){
    var d = S.drawing, a = d.cutFrom || { x: x, y: y }, g = curveStrength() / 6, cut = false;
    d.cutFrom = { x: x, y: y };
    var next = [];
    S.strokes.forEach(function(s, i){
      var b = boundsOf(s), w = s.tool === "marker" ? s.width * 0.7 : C.penWidth(s.width, pressOf(s)) / 2, k = r + w;
      if (!b || b.maxX < Math.min(a.x, x) - k || b.minX > Math.max(a.x, x) + k ||
          b.maxY < Math.min(a.y, y) - k || b.minY > Math.max(a.y, y) + k){ next.push(s); return; }
      var parts = Pen.cut(s.pts, a.x, a.y, x, y, k, g);
      if (!parts){ next.push(s); return; }
      cut = true;
      var made = parts.map(function(p){
        var c = {};
        Object.keys(s).forEach(function(key){ if (key !== "shaped") c[key] = s[key]; });
        c.id = C.newId("s"); c.pts = C.roundPts(p, 2);
        return c;
      });
      var all = d.cuts || (d.cuts = { by: {}, list: [], before: S.strokes, saved: false });
      var root = all.by[s.id];
      if (!root){
        root = { i: all.before.indexOf(s), s: s, to: [] };
        all.list.push(root); root.to = made;
        S.markGone([s.id]);
      } else {
        root.to = root.to.reduce(function(o, q){ return o.concat(q === s ? made : [q]); }, []);
        /* a piece made in this same rub: only worth remembering as erased if a
           save has already carried it off */
        if (all.saved) S.markGone([s.id]);
      }
      made.forEach(function(c){ all.by[c.id] = root; next.push(c); });
    });
    if (!cut) return;
    S.strokes = next;
    S.queueRedraw();
  }
  function pressOf(s){
    var n = 0, t = 0, i;
    for (i = 2; i < s.pts.length; i += 3){ t += s.pts[i]; n++; }
    return n ? t / n : 0.5;
  }
  function endCuts(S, all){
    all.list.sort(function(a, b){ return a.i - b.i; });
    S.undo.push(tagOp({ t: "swap", ss: all.list })); S.redo = []; clearTextRedo();
    S.queueSave();
  }

  /* ---- the page creeps up once the pen is off it ----
     Writing on the last lines of the screen, the page used to move up under the
     nib. Now it waits until you have paused, and then brings the line you just
     wrote clear of the bottom edge. */
  var creep = 0;
  function creepAfter(S, y){
    clearTimeout(creep);
    if (!cfg.autoScroll || y == null) return;
    creep = setTimeout(function step(){
      if (S.drawing) return;
      var was = S.scroller.scrollTop;
      autoScroll(S, y);
      var by = S.scroller.scrollTop - was;
      if (by > 0){ y -= by; creep = setTimeout(step, 64); }
    }, 700);
  }

  /* after an undo or a redo the box may be round strokes that are gone */
  function lassoStillThere(S){
    if (lasso.surface !== S || !lasso.picked || !lasso.picked.length) return;
    var on = {}, was = lasso.picked.length;
    S.strokes.forEach(function(s){ on[s.id] = s; });
    lasso.picked = lasso.picked.map(function(s){ return on[s.id]; }).filter(Boolean);
    if (lasso.picked.length === was) return;
    if (!lassoHas()) lassoClear(); else { lassoSnapBox(); placeLassoPop(); }
  }
  /* MG-02 the pen at work: end */

""" + s[b:]
# the old piece-by-piece drawing: nothing calls it any more
a = s.index("  function strokeSegment(ctx, s, i){\n"); b = s.index("  /* The outline of a stroke, kept for as long as the stroke is unchanged")
s = s[:a] + s[b:]
# ---- the clock for a rest at the end
a = s.index("      /* \"Held still at the end of the stroke\" used to restart its timer on\n")
b = s.index("      if (touchGesture(S, e, \"move\")) return;\n")
s = s[:a] + "      if (S.drawing && S.drawing.stroke) restAtEnd(S, e);\n" + s[b:]
# ---- the nib's ring moves without the page being laid out again
once("""          nb.style.left = e.clientX + "px"; nb.style.top = e.clientY + "px";
""", """          /* moved, not re-placed: setting left and top made the browser lay the
             page out again before the pen's own position could be read */
          if (nb.style.left !== "0px"){ nb.style.left = "0px"; nb.style.top = "0px"; }
          nb.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)";
""")
# ---- the press
once("""    if (cfg.pressure === "off") return 0.5;
    return (e && typeof e.pressure === "number" && e.pressure > 0) ? e.pressure : 0.5;
  }""", """    if (cfg.pressure === "off") return 0.5;
    var p = (e && typeof e.pressure === "number" && e.pressure > 0) ? e.pressure : 0.5;
    var r = C.pressureRange();
    return Pen.evenPress(p, penMidNow(), r.a, r.b, cfg.pressure === "light" ? 0.35 : (cfg.pressure === "firm" ? 0.85 : 0.5));
  }""")
# ---- settings that go with it
once("""    stabilise: 30,     /* how far the drawn line trails the nib */
""", """    stabilise: 0,      /* how far the drawn line trails the nib */
    penAhead: true,    /* draw a little ahead of the nib, so it does not seem to lag */
    penRev: 1,         /* which of the pen's changed defaults this config has had */
""")
once("""      var moved = migrateCfg(saved);
""", """      var moved = migrateCfg(saved);
      moved = migratePen(saved) || moved;
""")
once("""  function loadCfg(){
""", """  /* "Steady my hand" was 30 for everybody, and the line trailed the nib and cut
     its corners because of it. Anyone still on exactly that number never chose
     it; it goes to 0, once. Any other number was a choice and stays. */
  function migratePen(saved){
    if (!saved || saved.penRev) return false;
    if (Number(saved.stabilise) === 30) cfg.stabilise = 0;
    cfg.penRev = 1;
    return true;
  }
  function loadCfg(){
""")
open(F, "w", encoding="utf-8").write(s)
print("part 2 written")
