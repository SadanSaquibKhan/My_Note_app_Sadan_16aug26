    /* ---- reading a drawn shape ----
       Asked only when the nib has come to rest at the end of a stroke, so the
       question is not "might this be a shape" but "which one was meant". Every
       candidate is fitted to the whole drawing and the drawing is measured
       against each: the average distance from it, and the worst places, as a
       share of its size. The nearest wins if it is near enough; otherwise the
       drawing is left exactly as it was made. (Counting corners first, as the
       old reader did, went wrong on a tilted square, a rounded corner, or an
       end that overshot its start.) */
    var DEG = Math.PI / 180;
    function far(a, b){ var x = a[0] - b[0], y = a[1] - b[1]; return Math.sqrt(x * x + y * y); }
    function toSeg(p, a, b){
      var dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
      var t = l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0;
      t = t < 0 ? 0 : (t > 1 ? 1 : t);
      return far(p, [a[0] + t * dx, a[1] + t * dy]);
    }
    function evenly(P, n, closed){
      var Q = closed ? P.concat([P[0]]) : P, i, all = 0, out = [], step, at = 0, k = 1;
      for (i = 1; i < Q.length; i++) all += far(Q[i-1], Q[i]);
      if (!(all > 0)) return [P[0]];
      step = all / (closed ? n : n - 1);
      out.push([Q[0][0], Q[0][1]]);
      var a = Q[0], left = step;
      while (k < Q.length && out.length < n){
        var d = far(a, Q[k]);
        if (d >= left && d > 0){
          a = [a[0] + (Q[k][0] - a[0]) * left / d, a[1] + (Q[k][1] - a[1]) * left / d];
          out.push(a); left = step;
        } else { left -= d; a = Q[k]; k++; }
      }
      while (out.length < n) out.push([Q[Q.length-1][0], Q[Q.length-1][1]]);
      return out;
    }
    /* how far the drawing D is from the path of corners V, and V from D */
    function misfit(D, V, closed){
      var n = V.length, i, j, sum = 0, all = [], m = closed ? n : n - 1;
      for (i = 0; i < D.length; i++){
        var best = Infinity;
        for (j = 0; j < m; j++) best = Math.min(best, toSeg(D[i], V[j], V[(j + 1) % n]));
        all.push(best); sum += best;
      }
      var W = evenly(V, 60, closed), back = 0;
      for (i = 0; i < W.length; i++){
        var b2 = Infinity;
        for (j = 1; j < D.length; j++) b2 = Math.min(b2, toSeg(W[i], D[j-1], D[j]));
        if (closed) b2 = Math.min(b2, toSeg(W[i], D[D.length-1], D[0]));
        back += b2;
      }
      all.sort(function(a, b){ return a - b; });
      return { mean: Math.max(sum / D.length, back / W.length), far: all[Math.floor(all.length * 0.95)] };
    }
    /* the k corners that matter most: the flattest one goes, again and again */
    function corners(P, k, closed){
      var V = P.slice(), i;
      function weight(i){
        var n = V.length, a = V[(i + n - 1) % n], b = V[i], c = V[(i + 1) % n];
        return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]));
      }
      while (V.length > k){
        var low = Infinity, at = -1;
        for (i = closed ? 0 : 1; i < V.length - (closed ? 0 : 1); i++){
          var w = weight(i);
          if (w < low){ low = w; at = i; }
        }
        if (at < 0) break;
        V.splice(at, 1);
      }
      return V;
    }
    /* Each side straightened by all the points along it (not just its two ends,
       which are the least reliable: that is where a hand rounds off or
       overshoots), and the corners put where the straightened sides meet. */
    function straighten(P, V){
      var n = V.length, at = [], i, j, S = [];
      for (i = 0; i < n; i++) at.push(P.indexOf(V[i]));
      for (i = 0; i < n; i++){
        var a = at[i], b = at[(i + 1) % n], len = (b - a + P.length) % P.length;
        var skip = Math.max(1, Math.round(len * 0.16)), mx = 0, my = 0, c = 0, xx = 0, xy = 0, yy = 0, pts = [];
        for (j = skip; j <= len - skip; j++){ var q = P[(a + j) % P.length]; pts.push(q); mx += q[0]; my += q[1]; c++; }
        if (c < 2){ S.push(null); continue; }
        mx /= c; my /= c;
        pts.forEach(function(q){ xx += (q[0] - mx) * (q[0] - mx); xy += (q[0] - mx) * (q[1] - my); yy += (q[1] - my) * (q[1] - my); });
        var t = 0.5 * Math.atan2(2 * xy, xx - yy);
        S.push({ x: mx, y: my, a: t });
      }
      return V.map(function(v, i){
        var s = S[(i + n - 1) % n], t = S[i];
        if (!s || !t) return v;
        var d = Math.sin(t.a - s.a);
        if (Math.abs(d) < 0.17) return v;
        var u = ((t.x - s.x) * Math.sin(t.a) - (t.y - s.y) * Math.cos(t.a)) / d;
        var w = [s.x + u * Math.cos(s.a), s.y + u * Math.sin(s.a)];
        return far(w, v) < 0.3 * Math.min(far(v, V[(i + 1) % n]), far(v, V[(i + n - 1) % n])) + 6 ? w : v;
      });
    }
    function inner(V, i){                          /* the angle at a corner, in degrees */
      var n = V.length, a = V[(i + n - 1) % n], b = V[i], c = V[(i + 1) % n];
      var u = Math.atan2(a[1] - b[1], a[0] - b[0]) - Math.atan2(c[1] - b[1], c[0] - b[0]);
      u = Math.abs(u) / DEG;
      return u > 180 ? 360 - u : u;
    }
    /* the ellipse with the drawing's own area and spread */
    function ellipseOf(P){
      var A = 0, cx = 0, cy = 0, xx = 0, yy = 0, xy = 0, n = P.length, i, ox = P[0][0], oy = P[0][1];
      for (i = 0; i < n; i++){
        var x0 = P[i][0] - ox, y0 = P[i][1] - oy, x1 = P[(i + 1) % n][0] - ox, y1 = P[(i + 1) % n][1] - oy;
        var c = x0 * y1 - x1 * y0;
        A += c / 2; cx += (x0 + x1) * c / 6; cy += (y0 + y1) * c / 6;
        xx += (x0 * x0 + x0 * x1 + x1 * x1) * c / 12; yy += (y0 * y0 + y0 * y1 + y1 * y1) * c / 12;
        xy += (x0 * y1 + 2 * x0 * y0 + 2 * x1 * y1 + x1 * y0) * c / 24;
      }
      if (Math.abs(A) < 1) return null;
      cx /= A; cy /= A; xx = xx / A - cx * cx; yy = yy / A - cy * cy; xy = xy / A - cx * cy;
      var half = (xx + yy) / 2, diff = Math.sqrt((xx - yy) * (xx - yy) / 4 + xy * xy);
      if (half - diff <= 0) return null;
      return { x: cx + ox, y: cy + oy, a: 2 * Math.sqrt(half + diff), b: 2 * Math.sqrt(half - diff),
               t: 0.5 * Math.atan2(2 * xy, xx - yy) };
    }
    function ring(e, n){
      var out = [], c = Math.cos(e.t), s = Math.sin(e.t), i;
      for (i = 0; i < n; i++){
        var u = Math.cos(i / n * 2 * Math.PI) * e.a, v = Math.sin(i / n * 2 * Math.PI) * e.b;
        out.push([e.x + u * c - v * s, e.y + u * s + v * c]);
      }
      return out;
    }
    function starOf(x, y, r, t){                    /* t: where one point aims */
      var out = [], i;
      for (i = 0; i < 10; i++){
        var q = i % 2 ? r * 0.381966 : r, a = t + i * 36 * DEG;
        out.push([x + Math.cos(a) * q, y + Math.sin(a) * q]);
      }
      return out;
    }
    /* five points round a middle: do they sit like the points of a star? */
    function starFrom(T, order){
      var x = 0, y = 0, i, r = 0, lo = Infinity, hi = 0, c = 0, s = 0;
      T.forEach(function(p){ x += p[0] / 5; y += p[1] / 5; });
      for (i = 0; i < 5; i++){
        var d = far(T[i], [x, y]); r += d / 5; lo = Math.min(lo, d); hi = Math.max(hi, d);
        /* each point turned back to where the first should be: they must agree */
        var a = Math.atan2(T[i][1] - y, T[i][0] - x) - i * order * 72 * DEG;
        c += Math.cos(a) / 5; s += Math.sin(a) / 5;
      }
      if (hi > lo * 1.9 || Math.sqrt(c * c + s * s) < 0.94) return null;
      var t = Math.atan2(s, c), off = ((t / DEG + 90) % 72 + 72) % 72;    /* upright: one point up */
      if (off > 36) off -= 72;
      if (Math.abs(off) < 9) t -= off * DEG;
      return starOf(x, y, r, t);
    }
    function level(a, within){                      /* an angle brought to upright or flat */
      var q = Math.round(a / (90 * DEG)) * 90 * DEG;
      return Math.abs(a - q) < within * DEG ? q : a;
    }

    function readShape(pts){
      var n = pts.length / 3, P = [], i, j;
      for (i = 0; i < n; i++) P.push([pts[i*3], pts[i*3+1]]);
      if (n < 2) return null;
      var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      P.forEach(function(p){ x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      var size = Math.max(x1 - x0, y1 - y0), wide = Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0));
      if (!(size > 6)) return null;
      /* the nib at rest leaves a knot of points at the end: one is enough */
      var last = P[P.length - 1], knot = Math.max(2, wide * 0.015);
      while (P.length > 3 && far(P[P.length - 2], last) < knot) P.splice(P.length - 2, 1);

      var D = evenly(P, 96, false);
      /* ---- an arrow: one long straight run, and a barb each side of one end.
         Asked before the ends are trimmed: its last barb is an end. ---- */
      var arrow = arrowOf(D, wide) || arrowOf(unhook(D, true, false), wide) || arrowOf(unhook(D, false, true), wide);
      if (arrow) return arrow;
      var U = unhook(D, true, true);

      /* ---- a line: as long as the way there, give or take a wobble ---- */
      var first = U[0], way = 0, off = 0, span;
      last = U[U.length-1]; span = far(first, last);
      for (i = 0; i < U.length; i++){
        if (i) way += far(U[i-1], U[i]);
        off = Math.max(off, toSeg(U[i], first, last));
      }
      if (span > 0.93 * way && off < Math.max(2.2, span * 0.075)) return { kind: "line", V: [first, last], closed: false };

      /* The rest are judged both with and without their ends trimmed: what looks
         like a hook may be the first bit of a side, begun just before a corner. */
      var one = roundOne(D, size, wide), two = (U.length < D.length) ? roundOne(U, size, wide) : null;
      return (two && (!one || two.s < one.s * 0.8)) ? two : one;
    }
    function roundOne(D, size, wide){
      var i, way = 0, first = D[0], last = D[D.length-1];
      for (i = 1; i < D.length; i++) way += far(D[i-1], D[i]);
      /* ---- a star drawn without lifting: five long strokes and four sharp
         points between them, all bent the same way ---- */
      var pent = pentOf(D, wide);
      if (pent) return pent;
      /* ---- the closed ones: the end has to come back to about where it began,
         or run past it, and then the overlap is left out ---- */
      var shut = far(first, last), C, cut = lap(D, wide);
      if (!cut){
        if (shut > 0.24 * wide || way < 2 * size) return null;
        cut = D;
      }
      C = evenly(cut, 120, true);
      var turn = 0, bent = 0;                       /* how far round, all told, and how much bending that took */
      var K = evenly(cut, 30, true);
      for (i = 0; i < 30; i++){
        var a = K[i], b = K[(i + 1) % 30], c = K[(i + 2) % 30];
        var tw = Math.atan2((b[0]-a[0])*(c[1]-b[1]) - (b[1]-a[1])*(c[0]-b[0]), (b[0]-a[0])*(c[0]-b[0]) + (b[1]-a[1])*(c[1]-b[1]));
        turn += tw; bent += Math.abs(tw);
      }
      turn = Math.abs(turn) / DEG;
      var best = null;
      function offer(kind, V, ease){
        if (!V) return;
        var m = misfit(C, V, true), s = (m.mean + 0.35 * m.far) / wide * ease;
        if (!best || s < best.s) best = { kind: kind, V: V, closed: true, s: s };
      }
      if (turn < 250 || turn > 470) return null;
      var ten = corners(C, 10, true), lean = 0;
      for (i = 0; i < 10; i++) lean += (i % 2 ? -1 : 1) * inner(ten, i);
      if (Math.abs(lean) > 60){ /* points and dents take turns: a star's outline */
        var m0 = [0, 0]; ten.forEach(function(p){ m0[0] += p[0] / 10; m0[1] += p[1] / 10; });
        var ev = 0, od = 0; ten.forEach(function(p, k){ if (k % 2) od += far(p, m0); else ev += far(p, m0); });
        var tips = ten.filter(function(p, k){ return (k % 2 === 1) === (od > ev); });
        var ratio = Math.min(od, ev) / Math.max(od, ev);
        if (ratio > 0.2 && ratio < 0.74){
          var st = starFrom(tips, 1) || starFrom(tips, -1);
          if (st) offer("star", st, 0.8);
        }
      }
      /* everything below bends one way all along; an eight or a bow does not */
      if (turn < 0.62 * bent / DEG) return (best && best.s <= 0.062) ? best : null;
      var e = ellipseOf(C);
      if (e){
        if (e.b > 0.84 * e.a){ var r = Math.sqrt(e.a * e.b); offer("circle", ring({ x: e.x, y: e.y, a: r, b: r, t: 0 }, 72), 1); }
        else if (e.b > 0.12 * e.a) offer("ellipse", ring({ x: e.x, y: e.y, a: e.a, b: e.b, t: level(e.t, 7) }, 72), 1);
      }
      var tri = straighten(C, corners(C, 3, true));
      if (inner(tri, 0) > 16 && inner(tri, 1) > 16 && inner(tri, 2) > 16) offer("triangle", squareUp(tri), 1.04);
      var four = corners(C, 4, true), quad = straighten(C, four), square = 0;
      for (i = 0; i < 4; i++) square = Math.max(square, Math.abs(inner(quad, i) - 90));
      if (square < 27){ var box = boxOf(quad); offer(box.kind, box.V, 1); }
      if (square > 11 && square < 62){
        var dia = diamondOf(quad);
        if (dia) offer("rhombus", dia, 1.06);
      }
      return (best && best.s <= 0.062) ? best : null;
    }
    /* the little hook a nib leaves as it lands or lifts is not part of the shape */
    function unhook(D, start, end){
      function trim(E){
        var n = E.length, w = Math.max(2, Math.round(n * 0.1)), run = Math.max(4, Math.round(n * 0.09)), at = 0, most = 48, j;
        for (j = 1; j <= w && j + run < n; j++){
          var a = Math.atan2(E[j][1] - E[0][1], E[j][0] - E[0][0]), b = Math.atan2(E[j+run][1] - E[j][1], E[j+run][0] - E[j][0]);
          var t = Math.abs(a - b) / DEG; if (t > 180) t = 360 - t;
          if (t > most){ most = t; at = j; }
        }
        return at ? E.slice(at) : E;
      }
      if (start) D = trim(D);
      if (end) D = trim(D.slice().reverse()).reverse();
      return D;
    }
    function pentOf(D, wide){
      /* begun part-way along a stroke: all five points are inside the drawing */
      if (far(D[0], D[D.length-1]) < 0.3 * wide){
        var C = evenly(lap(D, wide) || D, 120, true), five = straighten(C, corners(C, 5, true));
        var a5 = starFrom(five, 2) || starFrom(five, 3), m5;
        if (a5){
          m5 = misfit(C, [0, 4, 8, 2, 6].map(function(k){ return a5[k]; }), true);
          if (m5.mean < 0.05 * wide) return { kind: "star", V: a5, closed: true, s: m5.mean / wide * 0.5 };
        }
      }
      /* begun at a point: that one is where the first and last strokes meet */
      var V = corners(D, 6, false), i, side = 0;
      if (V.length < 6) return null;
      for (i = 1; i < 5; i++){
        var a = V[i-1], b = V[i], c = V[i+1];
        var x = (b[0]-a[0])*(c[1]-b[1]) - (b[1]-a[1])*(c[0]-b[0]), g = inner([a, b, c], 1);
        if (g < 12 || g > 68 || (side && (x > 0) !== (side > 0))) return null;
        side = x;
      }
      var p = V[1], q = V[4], ux = V[0][0] - p[0], uy = V[0][1] - p[1], vx = V[5][0] - q[0], vy = V[5][1] - q[1];
      var d = ux * vy - uy * vx;
      if (Math.abs(d) < 1e-6) return null;
      var t = ((q[0] - p[0]) * vy - (q[1] - p[1]) * vx) / d, T = [p[0] + ux * t, p[1] + uy * t];
      if (far(T, V[0]) > 0.45 * wide || far(T, V[5]) > 0.45 * wide) return null;
      var st = starFrom([T, V[1], V[2], V[3], V[4]], 2) || starFrom([T, V[1], V[2], V[3], V[4]], 3);
      if (!st) return null;
      var m = misfit(D, [0, 4, 8, 2, 6].map(function(k){ return st[k]; }), true);
      return m.mean < 0.05 * wide ? { kind: "star", V: st, closed: true, s: m.mean / wide * 0.5 } : null;
    }
    /* the drawing without the part that runs on past its own beginning, or null
       if it never comes back there */
    function lap(D, wide){
      var n = D.length, i, j, best = Infinity, a = 0, b = n - 1;
      for (i = 0; i < n * 0.16; i++) for (j = Math.floor(n * 0.7); j < n; j++){
        var d = far(D[i], D[j]) + (i + (n - 1 - j)) * wide * 0.0016;
        if (d < best){ best = d; a = i; b = j; }
      }
      return best < 0.13 * wide ? D.slice(a, b + 1) : null;
    }
    /* a triangle with a side nearly flat or upright gets it exactly so */
    function squareUp(T){
      var x = 0, y = 0, lean = null, i;
      T.forEach(function(p){ x += p[0] / 3; y += p[1] / 3; });
      for (i = 0; i < 3; i++){
        var q = T[(i + 1) % 3], a = Math.atan2(q[1] - T[i][1], q[0] - T[i][0]), d = level(a, 6) - a;
        if (d && (lean === null || Math.abs(d) < Math.abs(lean))) lean = d;
      }
      if (!lean) return T;
      var c = Math.cos(lean), s = Math.sin(lean);
      return T.map(function(p){ return [x + (p[0]-x)*c - (p[1]-y)*s, y + (p[0]-x)*s + (p[1]-y)*c]; });
    }
    function boxOf(Q){
      var x = 0, y = 0, c = 0, s = 0, i, L = [];
      Q.forEach(function(p){ x += p[0] / 4; y += p[1] / 4; });
      for (i = 0; i < 4; i++){
        var q = Q[(i + 1) % 4], a = Math.atan2(q[1] - Q[i][1], q[0] - Q[i][0]) - i * 90 * DEG, l = far(Q[i], q);
        var turned = a + (cross4(Q) < 0 ? i * 180 * DEG : 0);
        L.push(l); c += Math.cos(turned) * l; s += Math.sin(turned) * l;
      }
      var t = level(Math.atan2(s, c), 7), w = (L[0] + L[2]) / 2, h = (L[1] + L[3]) / 2, kind = "rect";
      if (Math.max(w, h) < 1.14 * Math.min(w, h)){ w = h = (w + h) / 2; kind = "square"; }
      var g = cross4(Q) < 0 ? -1 : 1, C = Math.cos(t), S = Math.sin(t);
      return { kind: kind, V: [[-w, -h*g], [w, -h*g], [w, h*g], [-w, h*g]].map(function(p){
        return [x + (p[0]*C - p[1]*S) / 2, y + (p[0]*S + p[1]*C) / 2]; }) };
    }
    function cross4(Q){ return (Q[1][0]-Q[0][0])*(Q[2][1]-Q[1][1]) - (Q[1][1]-Q[0][1])*(Q[2][0]-Q[1][0]); }
    function diamondOf(Q){
      var L = [0, 1, 2, 3].map(function(i){ return far(Q[i], Q[(i + 1) % 4]); });
      if (Math.max.apply(null, L) > 1.45 * Math.min.apply(null, L)) return null;
      var x = 0, y = 0; Q.forEach(function(p){ x += p[0] / 4; y += p[1] / 4; });
      var u = far(Q[0], Q[2]) / 2, v = far(Q[1], Q[3]) / 2;
      var a = Math.atan2(Q[2][1] - Q[0][1], Q[2][0] - Q[0][0]), b = Math.atan2(Q[3][1] - Q[1][1], Q[3][0] - Q[1][0]);
      var g = Math.sin(b - a) > 0 ? 1 : -1, t = level((a * 1 + (b - g * 90 * DEG - Math.round((b - g * 90 * DEG - a) / (2 * Math.PI)) * 2 * Math.PI)) / 2, 7);
      return [[-u, 0], [0, -v*g], [u, 0], [0, v*g]].map(function(p){
        return [x + p[0]*Math.cos(t) - p[1]*Math.sin(t), y + p[0]*Math.sin(t) + p[1]*Math.cos(t)]; });
    }
    /* shaft, then the head; or the head first and then the shaft */
    function arrowOf(D, wide){
      function one(E){
        var tail = E[0], n = E.length, i, tip = 0, top = 0;
        /* the shaft runs straight from the tail to the first place it doubles back */
        for (i = 1; i < n; i++){ var d = far(tail, E[i]); if (d > top){ top = d; tip = i; } else if (d < top - 0.045 * wide) break; }
        if (tip < n * 0.3 || tip > n * 0.88 || top < 0.62 * wide) return null;
        var T = E[tip], ux = (T[0] - tail[0]) / top, uy = (T[1] - tail[1]) / top, bow = 0, way = 0;
        for (i = 1; i <= tip; i++){ bow = Math.max(bow, toSeg(E[i], tail, T)); way += far(E[i-1], E[i]); }
        if (bow > 0.075 * top || way > 1.1 * top) return null;
        var l = 0, r = 0, lb = 0, rb = 0, ahead = 0, back = 0, backs = 0;
        for (i = tip; i < n; i++){
          var x = E[i][0] - T[0], y = E[i][1] - T[1], along = x * ux + y * uy, side = x * uy - y * ux;
          ahead = Math.max(ahead, along); back = Math.max(back, -along);
          if (side > l){ l = side; lb = -along; }
          if (-side > r){ r = -side; rb = -along; }
        }
        for (i = tip + 1; i < n; i++) backs += far(E[i-1], E[i]);
        /* a barb on each side, both pointing back, much shorter than the shaft */
        if (l < 0.045 * top || r < 0.045 * top || ahead > 0.12 * top || back > 0.62 * top) return null;
        if (lb < 0.02 * top || rb < 0.02 * top || Math.max(l, r) > 4.5 * Math.min(l, r)) return null;
        if (Math.max(l, r) > 0.5 * top || backs > 2.6 * top) return null;
        var barb = Math.max(0.09 * top, Math.min(0.42 * top, (Math.sqrt(l * l + lb * lb) + Math.sqrt(r * r + rb * rb)) / 2));
        return { kind: "arrow", V: [tail, T], closed: false, barb: barb / top };
      }
      return one(D) || one(D.slice().reverse());
    }

    /* the clean shape as a stroke's points. A corner has points close to it on
       both sides, spreading out along the side, so that the curve every build
       draws through them stays straight along a side and sharp at a corner. */
    function shapePts(sh, press){
      var V = sh.V, out = [], i;
      function put(p){ out.push(Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100, press); }
      function side(a, b){
        var L = far(a, b), at = [], d = 1.2, k;
        while (d < L / 2){ at.push(d); d *= 1.9; }
        var all = at.concat(at.slice().reverse().map(function(q){ return L - q; }));
        for (k = 0; k < all.length; k++) if (!k || all[k] - all[k-1] > 0.5)
          put([a[0] + (b[0] - a[0]) * all[k] / L, a[1] + (b[1] - a[1]) * all[k] / L]);
      }
      if (sh.kind === "circle" || sh.kind === "ellipse"){
        V.forEach(put); put(V[0]);
        return out;
      }
      if (sh.kind === "arrow"){
        var a = Math.atan2(V[1][1] - V[0][1], V[1][0] - V[0][0]), l = sh.barb * far(V[0], V[1]);
        var b1 = [V[1][0] - Math.cos(a - 0.5) * l, V[1][1] - Math.sin(a - 0.5) * l];
        var b2 = [V[1][0] - Math.cos(a + 0.5) * l, V[1][1] - Math.sin(a + 0.5) * l];
        V = [V[0], V[1], b1, V[1], b2];
      }
      for (i = 0; i < V.length; i++){
        put(V[i]);
        if (i + 1 < V.length) side(V[i], V[i+1]);
        else if (sh.closed){ side(V[i], V[0]); put(V[0]); }
      }
      return out;
    }
    function flat(V){                               /* a line within 3 degrees of flat or upright */
      var a = Math.atan2(V[1][1] - V[0][1], V[1][0] - V[0][0]), t = level(a, 3), l = far(V[0], V[1]);
      return t === a ? V : [V[0], [V[0][0] + Math.cos(t) * l, V[0][1] + Math.sin(t) * l]];
    }
    /* What was meant, or null. press: what to draw it with. */
    function tidy(pts, press){
      var sh = readShape(pts);
      if (!sh) return null;
      if (!sh.closed) sh.V = flat(sh.V);
      sh.pen = [pts[pts.length-3], pts[pts.length-2]];
      sh.press = press || 0.5;
      sh.from = sh.V.map(function(p){ return p.slice(); });
      /* pulling the pen away makes a closed shape bigger: it grows from the
         place on it that is farthest from the pen, which stays where it is */
      var top = 0; sh.hold = sh.V[0];
      sh.V.forEach(function(p){ var d = far(p, sh.pen); if (d > top){ top = d; sh.hold = p.slice(); } });
      sh.pts = shapePts(sh, sh.press);
      return sh;
    }
    /* the pen, still down, has moved by dx, dy since the shape came clean */
    function stretch(sh, dx, dy){
      if (!sh.closed){
        sh.V = flat([sh.from[0], [sh.from[1][0] + dx, sh.from[1][1] + dy]]);
        if (far(sh.V[0], sh.V[1]) < 8) return sh;
      } else {
        var h = sh.hold, ax = sh.pen[0] - h[0], ay = sh.pen[1] - h[1], l = ax * ax + ay * ay;
        var f = l > 1 ? ((ax + dx) * ax + (ay + dy) * ay) / l : 1;
        var big = Math.sqrt(l), least = 8 / Math.max(8, big);
        f = Math.max(least, f);
        sh.V = sh.from.map(function(p){ return [h[0] + (p[0] - h[0]) * f, h[1] + (p[1] - h[1]) * f]; });
      }
      sh.pts = shapePts(sh, sh.press);
      return sh;
    }
