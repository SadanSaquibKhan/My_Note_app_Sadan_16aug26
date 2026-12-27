    /* ---- one stroke, one shape ----
       A stroke used to be drawn as a row of short pieces, each with a single
       width and round ends. Where the press changed, the width went up in steps
       — beads on a string — and where a see-through pencil's pieces met, the
       ends overlapped and showed as dots. Here the whole stroke is one outline,
       filled once: the width runs evenly from each point to the next, there are
       no joins, and its edge is as clean as the edge of a printed letter.

       The middle line is the one the page has always used: a curve through every
       point, bent by g (the "Curve between points" setting over 6). So writing
       already on the page keeps its shape exactly and only loses its beads. */
    function middle(pts, half, g, tol){
      var n = pts.length / 3, X = [], Y = [], H = [], i, k;
      function put(x, y, h){
        var m = X.length;
        if (m && Math.abs(X[m-1] - x) < 1e-3 && Math.abs(Y[m-1] - y) < 1e-3){
          if (h > H[m-1]) H[m-1] = h;           /* a press without a movement */
          return;
        }
        X.push(x); Y.push(y); H.push(h);
      }
      put(pts[0], pts[1], half(pts[2]));
      for (i = 0; i < n - 1; i++){
        var a = (i > 0 ? i - 1 : i) * 3, b = i * 3, c = b + 3, d = (i + 2 < n ? i + 2 : i + 1) * 3;
        var x1 = pts[b], y1 = pts[b+1], x2 = pts[c], y2 = pts[c+1];
        var h1 = half(pts[b+2]), h2 = half(pts[c+2]);
        var ux = (x2 - pts[a]) * g, uy = (y2 - pts[a+1]) * g;       /* how it leaves */
        var vx = (pts[d] - x1) * g, vy = (pts[d+1] - y1) * g;       /* how it arrives */
        /* how far this piece bends away from its chord decides its steps */
        var dx = (x2 - x1) / 3, dy = (y2 - y1) / 3;
        var e = Math.max(Math.abs(ux - dx) + Math.abs(uy - dy), Math.abs(vx - dx) + Math.abs(vy - dy));
        var steps = Math.min(24, Math.max(1, Math.ceil(Math.sqrt(e * 0.6 / tol))));
        for (k = 1; k < steps; k++){
          var t = k / steps, q = 1 - t;
          var A = q * q * q + 3 * q * q * t, B = 3 * q * t * t + t * t * t;
          var U = 3 * q * q * t, V = 3 * q * t * t;
          put(A * x1 + B * x2 + U * ux - V * vx, A * y1 + B * y2 + U * uy - V * vy, h1 + (h2 - h1) * t);
        }
        put(x2, y2, h2);
      }
      return { x: X, y: Y, h: H };
    }

    /* The outline of a round nib of changing size run along that middle line, as
       one closed list of points to be filled with the ordinary (non-zero) rule.
       Up the left side, round the end, back down the right side, round the
       start. At a sharp turn the outside is rounded like the nib and the inside
       goes by way of the middle line, so a hairpin or a loop tighter than the
       pen is wide can never open a hole. */
    function outline(m, tol){
      var X = m.x, Y = m.y, H = m.h, n = X.length, i, out = [];
      function arc(cx, cy, r, from, turn){
        /* the points strictly between the two ends of an arc */
        var step = 2 * Math.acos(Math.max(0.3, 1 - tol / Math.max(r, tol)));
        var k = Math.ceil(Math.abs(turn) / step), j, list = [];
        for (j = 1; j < k; j++){
          var a = from + turn * j / k;
          list.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        return list;
      }
      if (n === 1){
        out = arc(X[0], Y[0], H[0], 0, Math.PI * 2);
        out.push(X[0] + H[0], Y[0]);
        return out;
      }
      var L = [], R = [];                         /* two sides, both in writing order */
      var px = 0, py = 0, pl = 0;                 /* the direction and length just travelled */
      for (i = 0; i < n - 1; i++){
        var dx = X[i+1] - X[i], dy = Y[i+1] - Y[i], len = Math.sqrt(dx * dx + dy * dy), h = H[i];
        dx /= len; dy /= len;
        if (i === 0){
          L.push(X[0] + dy * h, Y[0] - dx * h); R.push(X[0] - dy * h, Y[0] + dx * h);
        } else {
          var cross = px * dy - py * dx, dot = px * dx + py * dy;
          var tan = Math.abs(cross) / (1 + dot + 1e-9);         /* of half the turn */
          if (dot > 0.9 && h * tan < 0.45 * Math.min(pl, len)){
            /* a gentle bend: one point each side, on the bisector */
            var bx = px + dx, by = py + dy, f = h * 2 / (bx * bx + by * by);
            L.push(X[i] + by * f, Y[i] - bx * f); R.push(X[i] - by * f, Y[i] + bx * f);
          } else {
            var from = Math.atan2(-px, py), turn = Math.atan2(cross, dot);
            var a1 = [X[i] + py * h, Y[i] - px * h], a2 = [X[i] + dy * h, Y[i] - dx * h];
            var b1 = [X[i] - py * h, Y[i] + px * h], b2 = [X[i] - dy * h, Y[i] + dx * h];
            if (turn >= 0){                        /* the left side is the outside */
              L = L.concat(a1, arc(X[i], Y[i], h, from, turn), a2);
              R.push(b1[0], b1[1], X[i], Y[i], b2[0], b2[1]);
            } else {
              L.push(a1[0], a1[1], X[i], Y[i], a2[0], a2[1]);
              R = R.concat(b1, arc(X[i], Y[i], h, from + Math.PI, turn), b2);
            }
          }
        }
        px = dx; py = dy; pl = len;
      }
      var e = n - 1, he = H[e];
      L.push(X[e] + py * he, Y[e] - px * he); R.push(X[e] - py * he, Y[e] + px * he);
      out = L.concat(arc(X[e], Y[e], he, Math.atan2(-px, py), Math.PI));
      for (i = R.length - 2; i >= 0; i -= 2) out.push(R[i], R[i+1]);
      /* and round the start, backwards */
      var sx = X[1] - X[0], sy = Y[1] - Y[0];
      return out.concat(arc(X[0], Y[0], H[0], Math.atan2(sx, -sy), Math.PI));
    }
