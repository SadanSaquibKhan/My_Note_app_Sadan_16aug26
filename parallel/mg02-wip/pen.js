  /* MG-02 pen geometry: begin */
  /* ================= the pen's geometry (MG-02) =================
     Everything here is plain arithmetic on a stroke's points, in page units,
     with no page, no screen and no storage in it, so that tests can take this
     block out of the file and run it by itself.

     A stroke is [x, y, pressure, x, y, pressure, ...]. None of these functions
     changes the list it is given: what is stored stays what was stored. */
  var Pen = (function(){

    /* ---- the pen's reports, settled ----
       The pen says where it is a few hundred times a second, and each report is
       a hair off. Two older cures both changed the writing itself: the
       stabiliser let the line trail the nib, which cut every corner short and
       shrank small loops, and the thinning that followed threw away points up
       to 0.6 units off the line — more than a screen pixel each side, on a
       letter fifteen units tall.

       Here a point is only ever moved onto the smooth curve that its own near
       neighbours describe: those within R along the line, a unit or so, which
       is finer than the nib. A loop, a hook or a corner is much bigger than that
       and comes through as it was; a wobble finer than the nib does not. It
       follows distance, not time, so slow and fast writing are treated alike.
       The ends never move. */
    function settle(pts, R, RP){
      var n = pts.length / 3, out = pts.slice(), i, j, k;
      if (n < 4) return out;
      RP = RP || 0;
      var s = new Array(n); s[0] = 0;
      for (i = 1; i < n; i++){
        var ex = pts[i*3] - pts[i*3-3], ey = pts[i*3+1] - pts[i*3-2];
        s[i] = s[i-1] + Math.sqrt(ex * ex + ey * ey);
      }
      var all = s[n-1];
      for (i = 0; i < n; i++){
        var room = Math.min(s[i], all - s[i]);
        var r = Math.min(R, room);
        if (r > 0.05){
          /* least squares: x and y as a quadratic of the distance from here */
          var a0 = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0, x0 = 0, x1 = 0, x2 = 0, y0 = 0, y1 = 0, y2 = 0, m = 0;
          for (k = 0; k < 2; k++){
            for (j = k ? i + 1 : i; j >= 0 && j < n; j += k ? 1 : -1){
              var u = (s[j] - s[i]) / r;
              if (u > 1.0001 || u < -1.0001) break;
              var w = 1.02 - u * u, wu = w * u, wuu = wu * u, X = pts[j*3], Y = pts[j*3+1];
              a0 += w; a1 += wu; a2 += wuu; a3 += wuu * u; a4 += wuu * u * u;
              x0 += w * X; x1 += wu * X; x2 += wuu * X;
              y0 += w * Y; y1 += wu * Y; y2 += wuu * Y;
              m++;
            }
          }
          if (m >= 5){
            var c0 = a2 * a4 - a3 * a3, c1 = a1 * a4 - a2 * a3, c2 = a1 * a3 - a2 * a2;
            var det = a0 * c0 - a1 * c1 + a2 * c2;
            if (det > 1e-7){
              out[i*3]   = (x0 * c0 - x1 * c1 + x2 * c2) / det;
              out[i*3+1] = (y0 * c0 - y1 * c1 + y2 * c2) / det;
            }
          }
        }
        if (RP > 0){
          /* the press, averaged over a slightly longer stretch: a hand does not
             change its press within a fraction of a letter, the sensor does */
          var pw = 0, ps = 0;
          for (k = 0; k < 2; k++){
            for (j = k ? i + 1 : i; j >= 0 && j < n; j += k ? 1 : -1){
              var v = (s[j] - s[i]) / RP;
              if (v > 1 || v < -1) break;
              var q = 1.02 - v * v;
              pw += q; ps += q * pts[j*3+2];
            }
          }
          if (pw > 0) out[i*3+2] = ps / pw;
        }
      }
      return out;
    }

    return { settle: settle };
  })();
  /* MG-02 pen geometry: end */
