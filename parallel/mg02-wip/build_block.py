"""puts the tested pieces together as the one block that goes into index.html"""
import re
pen = open("pen.js").read(); out = open("part_outline.js").read(); tidy = open("part_tidy.js").read(); cut = open("../cut/cut.js").read()
head, rest = pen.split("    return { settle: settle };")
# the nib's size may not change faster than it travels, or it would bulge back past its own start
out = out.replace("""        put(x2, y2, h2);
      }
      return { x: X, y: Y, h: H };""", """        put(x2, y2, h2);
      }
      /* the nib may not swell faster than it travels: a jump in the press would
         bulge back over the start of the stroke */
      for (i = 1; i < X.length; i++) H[i] = Math.min(H[i], H[i-1] + 0.8 * step(i));
      for (i = X.length - 2; i >= 0; i--) H[i] = Math.min(H[i], H[i+1] + 0.8 * step(i + 1));
      function step(j){ return Math.sqrt((X[j] - X[j-1]) * (X[j] - X[j-1]) + (Y[j] - Y[j-1]) * (Y[j] - Y[j-1])); }
      return { x: X, y: Y, h: H };""")
press = '''    /* ---- how hard, how thick ----
       The page draws a press p as a width of a + b*p*p. Followed to the letter
       that is a sixteen-fold swing between the lightest touch and the hardest: a
       light upstroke came out a third of a screen pixel wide, which a screen can
       only show as a grey ghost of a line, and the next downstroke came out fat.
       A pen on paper varies by a half, perhaps by two.

       So the swing is narrowed as the ink is laid down, around the press this
       hand usually writes with (mid): a stroke of ordinary press is exactly as
       thick as it always was, a light one is no longer lost and a heavy one no
       longer a blot. keep is how much of the swing survives. What is stored is
       still a press between 0 and 1, so every build draws it the same. */
    function evenPress(p, mid, a, b, keep){
      if (!(b > 0)) return p;
      var w0 = a + b * mid * mid, f = Math.pow((a + b * p * p) / w0, keep);
      f = f < 0.5 ? 0.5 : (f > 2.1 ? 2.1 : f);
      var q = (w0 * f - a) / b;
      return q <= 0.0004 ? 0.02 : Math.min(1, Math.sqrt(q));
    }
'''
c = cut[cut.index("var cutStroke = (function () {"):cut.index("if (typeof module")].rstrip()
c = c.replace('  "use strict";\n\n', "")
ctext = """    /* ---- the eraser that rubs out PART of a stroke ----
       The line on the page is not its points, nor the straight lines between
       them: it is a curve THROUGH them, and each stretch of it takes its bend
       from the points on both sides. So two things matter. The cut is looked for
       on the curve. And a stretch beside a cut has lost a neighbour, so it would
       bend another way when drawn again; mend() puts points of the OLD curve back
       in until the new drawing lies on top of the old one.
         pts     the stroke; a -> b where the round eraser went; r its radius
                 (the line is taken as its middle line: to rub what is SEEN, pass
                 the eraser's radius plus half the pen's width); g the bend
         returns null: not touched; []: nothing left; or what is left, in order */
""" + "\n".join(("    " + l) if l else l for l in c.split("\n"))
block = head.rstrip() + "\n\n" + press + "\n" + out.rstrip() + "\n\n" + ctext + "\n\n" + tidy.rstrip() + """

    return { settle: settle, evenPress: evenPress, middle: middle, outline: outline,
             cut: cutStroke, tidy: tidy, stretch: stretch };
  })();
  /* MG-02 pen geometry: end */
"""
open("block.js", "w").write(block)
print(len(block.split("\n")), "lines")
