/* cut.js - the eraser that rubs out PART of a stroke.

   cutStroke(pts, ax, ay, bx, by, r, g)
     pts    [x,y,p, x,y,p, ...] in page units. Never modified.
     a -> b where the round eraser went; a may equal b.
     r      its radius. The line is taken as its centre line: to rub what is
            SEEN, pass eraser radius + half the pen's width.
     g      the curve's tension / 6 (0.1 for 0.6).
   returns null  the eraser did not touch the line
           []    nothing is left
           [pts, pts, ...]  what is left, in the order it was drawn.

   The line on the page is not the points, nor the straight lines between them:
   it is a curve THROUGH them, and each stretch of it takes its bend from the
   points on both sides. So two things matter here. The cut is looked for on the
   curve. And a stretch beside a cut has lost a neighbour, so it would bend
   another way when drawn again; mend() puts points of the OLD curve back in
   until the new drawing lies on top of the old one. */
var cutStroke = (function () {
  "use strict";

  var CRUMB = 1;         // a left-over shorter than this is dropped
  var LOOK = 0.01;       // the finest look for a crossing, in page units
  var TOL_END = 0.03;    // how far the redrawn line may stray right beside a cut
  var TOL_IN = 0.08;     // ... and further along the piece
  var NEAR = 0.02;       // an old point this close to a cut would only make a kink
  var SEARCH = 40;       // points placed by search, then by plain halving
  var MOST = 600;        // never more new points than this in one piece

  // where a new point may help a stretch that strays: [which stretch, how far along]
  var TRY = [[0, 0.5], [0, 0.2], [0, 0.8], [1, 0.12], [1, 0.4], [-1, 0.88], [-1, 0.6]];

  function num(v) { return typeof v === "number" && isFinite(v); }

  return function cutStroke(pts, ax, ay, bx, by, r, g) {
    var len = pts ? pts.length : 0, i, v, w;
    if (len < 2 || !num(ax) || !num(ay) || !num(r) || !(r > 0)) return null;
    if (!num(bx) || !num(by)) { bx = ax; by = ay; }
    if (!num(g)) g = 0.1;

    /* ---- nowhere near it? (most strokes, most of the time) ---- */
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (i = 0; i + 1 < len; i += 3) {
      v = pts[i]; w = pts[i + 1];
      if (v < x0) x0 = v;
      if (v > x1) x1 = v;
      if (w < y0) y0 = w;
      if (w > y1) y1 = w;
    }
    var ex0 = Math.min(ax, bx) - r, ex1 = Math.max(ax, bx) + r;
    var ey0 = Math.min(ay, by) - r, ey1 = Math.max(ay, by) + r;
    var mx = (x1 - x0) * Math.abs(g), my = (y1 - y0) * Math.abs(g); // the curve may bulge past its points
    if (!(x1 + mx >= ex0 && x0 - mx <= ex1 && y1 + my >= ey0 && y0 - my <= ey1)) return null;

    /* ---- our own copy, without anything that is not a number ---- */
    var X = [], Y = [], P = [];
    for (i = 0; i + 1 < len; i += 3) {
      if (!num(pts[i]) || !num(pts[i + 1])) continue;
      X.push(pts[i]); Y.push(pts[i + 1]); P.push(num(pts[i + 2]) ? pts[i + 2] : 0.5);
    }
    var n = X.length;
    if (!n) return null;

    var dx = bx - ax, dy = by - ay, ll = dx * dx + dy * dy;
    // how far outside the eraser's path a place is; below 0 it is rubbed out
    function gap(x, y) {
      var u = x - ax, v = y - ay, t = 0;
      if (ll > 0) {
        t = (u * dx + v * dy) / ll;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
      }
      u -= dx * t; v -= dy * t;
      return Math.sqrt(u * u + v * v) - r;
    }

    if (n === 1 || (x1 - x0 < 1e-9 && y1 - y0 < 1e-9)) return gap(X[0], Y[0]) < 0 ? [] : null;

    /* ---- the old curve: stretch k runs from point k to point k+1 ---- */
    var cur = -1, p1x, p1y, c1x, c1y, c2x, c2y, p2x, p2y, ox, oy, vx, vy;
    function hold(k) {
      if (cur === k) return;
      cur = k;
      var a = k > 0 ? k - 1 : k, d = k + 2 < n ? k + 2 : k + 1;
      p1x = X[k]; p1y = Y[k]; p2x = X[k + 1]; p2y = Y[k + 1];
      c1x = p1x + (p2x - X[a]) * g; c1y = p1y + (p2y - Y[a]) * g;
      c2x = p2x - (X[d] - p1x) * g; c2y = p2y - (Y[d] - p1y) * g;
    }
    function at(t) {                      // -> ox, oy
      var u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      ox = a * p1x + b * c1x + c * c2x + d * p2x;
      oy = a * p1y + b * c1y + c * c2y + d * p2y;
    }
    function slope(t) {                   // -> vx, vy
      var u = 1 - t, a = 3 * u * u, b = 6 * u * t, c = 3 * t * t;
      vx = a * (c1x - p1x) + b * (c2x - c1x) + c * (p2x - c2x);
      vy = a * (c1y - p1y) + b * (c2y - c1y) + c * (p2y - c2y);
    }
    function spot(u) {
      var k = Math.min(Math.floor(u), n - 2), t = u - k;
      hold(k); at(t);
      return { u: u, x: ox, y: oy, p: P[k] + (P[k + 1] - P[k]) * t, old: false };
    }

    /* ---- where the curve goes in and out of the eraser's path ---- */
    var keep = [], from = 0, touched = false, reach = 0;
    function cross(k, t0, f0, t1, f1) {   // the edge is between t0 and t1: close in on it
      var m, t, f;
      for (m = 0; m < 40 && t1 - t0 > 1e-12; m++) {
        t = (t0 + t1) / 2; at(t); f = gap(ox, oy);
        if ((f < 0) === (f0 < 0)) { t0 = t; f0 = f; } else { t1 = t; f1 = f; }
      }
      if (f0 < 0) from = k + t1;          // coming out: the piece starts here, on the outer side
      else { if (from >= 0) keep.push([from, k + t0]); from = -1; touched = true; }
    }
    function look(k, t0, f0, t1, f1) {
      var same = (f0 < 0) === (f1 < 0), span = reach * (t1 - t0), t, f;
      // the curve moves at most `span` between the two, so it cannot get to the edge and back
      if (same && Math.abs(f0) + Math.abs(f1) > span) return;
      if (span < LOOK) { if (!same) cross(k, t0, f0, t1, f1); return; }
      t = (t0 + t1) / 2; at(t); f = gap(ox, oy);
      look(k, t0, f0, t, f);
      look(k, t, f, t1, f1);
    }
    if (gap(X[0], Y[0]) < 0) { from = -1; touched = true; }
    for (i = 0; i + 1 < n; i++) {
      hold(i);
      if (Math.max(p1x, c1x, c2x, p2x) < ex0 || Math.min(p1x, c1x, c2x, p2x) > ex1 ||
          Math.max(p1y, c1y, c2y, p2y) < ey0 || Math.min(p1y, c1y, c2y, p2y) > ey1) continue;
      v = Math.max((c1x - p1x) * (c1x - p1x) + (c1y - p1y) * (c1y - p1y),
                   (c2x - c1x) * (c2x - c1x) + (c2y - c1y) * (c2y - c1y),
                   (p2x - c2x) * (p2x - c2x) + (p2y - c2y) * (p2y - c2y));
      reach = 3 * Math.sqrt(v);
      look(i, 0, gap(p1x, p1y), 1, gap(p2x, p2y));
    }
    if (from >= 0) keep.push([from, n - 1]);
    if (!touched) return null;

    /* ---- is the new drawing of b->c still on top of the old line? ---- */
    var first, last;
    function stray(a, b, c, d) {          // a: the point before, d: the point after (or nothing)
      var k = Math.min(Math.floor(b.u), n - 2);
      if (b.old && c.old && (a ? a.old : k === 0) && (d ? d.old : k === n - 2)) return 0;
      hold(k);
      var ta = b.u - k, tb = c.u - k;
      var lo = Math.max(0, first.u - k), hi = Math.min(1, last.u - k);
      var e = a || b, f = d || c;
      var hx = b.x + (c.x - e.x) * g, hy = b.y + (c.y - e.y) * g;
      var jx = c.x - (f.x - b.x) * g, jy = c.y - (f.y - b.y) * g;
      var m, q, t, u, nx, ny, s, ddx, ddy, d2, vv, best, worst = 0;
      for (m = 1; m < 8; m++) {
        t = m / 8; u = 1 - t;
        nx = u * u * u * b.x + 3 * u * u * t * hx + 3 * u * t * t * jx + t * t * t * c.x;
        ny = u * u * u * b.y + 3 * u * u * t * hy + 3 * u * t * t * jy + t * t * t * c.y;
        s = ta + (tb - ta) * t; best = Infinity;
        for (q = 0; q < 3; q++) {         // slide along the old line to the nearest place
          at(s); ddx = nx - ox; ddy = ny - oy; d2 = ddx * ddx + ddy * ddy;
          if (d2 < best) best = d2;
          slope(s); vv = vx * vx + vy * vy;
          if (vv < 1e-9) break;
          s += (ddx * vx + ddy * vy) / vv;
          s = s < lo ? lo : s > hi ? hi : s;
        }
        if (best > worst) worst = best;
      }
      return Math.sqrt(worst);
    }

    /* ---- put old places back in until it is ---- */
    function mend(W, cutA, cutB) {
      var E = [], added = 0, j, c, q, s, N, worst, at1, best, bestQ, bestN, list;
      function bad(a, b, c, d) {
        var tol = (cutA && b === first) || (cutB && c === last) ? TOL_END : TOL_IN;
        var e = stray(a, b, c, d) / tol;
        return e > 1 ? e : 0;
      }
      first = W[0]; last = W[W.length - 1];
      for (j = 0; j + 1 < W.length; j++) E[j] = bad(W[j - 1], W[j], W[j + 1], W[j + 2]);
      while (added < MOST) {
        worst = 0; at1 = -1;
        for (j = 0; j < E.length; j++) if (E[j] > worst) { worst = E[j]; at1 = j; }
        if (at1 < 0) break;
        best = Infinity; bestQ = at1; bestN = null;
        list = added < SEARCH ? TRY.length : 1;
        for (c = 0; c < list; c++) {
          q = at1 + TRY[c][0];
          if (q < 0 || q + 1 >= W.length) continue;
          N = spot(W[q].u + (W[q + 1].u - W[q].u) * TRY[c][1]);
          s = bad(W[q - 1], W[q], N, W[q + 1]) + bad(W[q], N, W[q + 1], W[q + 2]) - E[q];
          if (q > 0) s += bad(W[q - 2], W[q - 1], W[q], N) - E[q - 1];
          if (q + 2 < W.length) s += bad(N, W[q + 1], W[q + 2], W[q + 3]) - E[q + 1];
          if (s < best) { best = s; bestQ = q; bestN = N; }
        }
        if (!bestN) break;
        q = bestQ;
        W.splice(q + 1, 0, bestN);
        E.splice(q, 1, 0, 0);
        for (j = Math.max(0, q - 1); j <= q + 2 && j + 1 < W.length; j++) {
          E[j] = bad(W[j - 1], W[j], W[j + 1], W[j + 2]);
        }
        added++;
      }
    }

    /* ---- the pieces ---- */
    function crumb(u0, u1) {              // shorter than CRUMB along the curve?
      var sum = 0, a = spot(u0), b, u = u0, next;
      while (u < u1) {
        next = Math.min(u1, Math.floor(u) + 1, u + 0.125);
        if (!(next > u)) break;
        b = spot(next);
        sum += Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y));
        if (sum >= CRUMB) return false;
        a = b; u = next;
      }
      return true;
    }
    var out = [], u0, u1, W, A, B, k0, k1, flat;
    for (i = 0; i < keep.length; i++) {
      u0 = keep[i][0]; u1 = keep[i][1];
      if (crumb(u0, u1)) continue;
      W = []; k0 = Math.ceil(u0); k1 = Math.floor(u1);
      if (u0 > 0) {
        A = spot(u0);
        if (k0 < u1 && Math.abs(X[k0] - A.x) + Math.abs(Y[k0] - A.y) < NEAR) { A.u = k0; k0++; }
        W.push(A);
      }
      B = null;
      if (u1 < n - 1) {
        B = spot(u1);
        if (k1 > u0 && k1 >= k0 && Math.abs(X[k1] - B.x) + Math.abs(Y[k1] - B.y) < NEAR) { B.u = k1; k1--; }
      }
      for (v = k0; v <= k1; v++) W.push({ u: v, x: X[v], y: Y[v], p: P[v], old: true });
      if (B) W.push(B);
      mend(W, u0 > 0, !!B);
      flat = [];
      for (v = 0; v < W.length; v++) flat.push(W[v].x, W[v].y, W[v].p);
      out.push(flat);
    }
    return out;
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = cutStroke;
