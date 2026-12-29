/* The preview band's ink stops inferring the zoom from a browser quirk (b203).

   Reported: scrolling toward the next page, the handwriting on it is shifted,
   and snaps into place once that page is fully visible. Words were measured and
   found to line up exactly; so the mismatch is between the preview's ink canvas
   and everything around it. */
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
let pass = 0, fail = 0;
function eq(name, cond){ if (cond){ pass++; console.log("ok  " + name); }
                         else { fail++; console.log("FAIL " + name); } }

console.log("nothing about the zoom is inferred any more:");
/* The band is CSS-zoomed by --z, so its canvas must be sized in the band's own
   unzoomed units. Those used to come from clientWidth, and the sideways
   correction divided by clientWidth/rect.width to convert on-screen pixels into
   them — which works only while the browser reports clientWidth unzoomed and
   getBoundingClientRect zoomed. That is the browser's business, not ours, and
   Chrome has changed exactly this about CSS zoom before. */
eq("the zoom is the one we set ourselves",
   /var z = \(typeof state === "object" && state && state\.zoom\) \|\| 1;/.test(html));
eq("guarded, so a nonsense zoom cannot divide by zero", /if \(!\(z > 0\)\) z = 1;/.test(html));
eq("the size comes from the rendered rectangle, divided by that zoom",
   /var w = hr0\.width \/ z, h = hr0\.height \/ z;/.test(html));
/* b207 went further and took the sideways correction off measurement
   altogether: page x=0 is a fixed inset from the scroller, not this canvas's
   own distance from it divided by the zoom. Dividing a measurement by z was
   right only where the sheet happened to be sitting at that inset — which is
   exactly 100%, and nowhere else. See joinorigin.mjs. */
eq("and the sideways correction no longer measures anything at all",
   /* b209: through inkInset, the one place both canvases ask */
   /var offX = paper \? inkInset\(paper\) : 0;/.test(html));
eq("clientWidth is no longer part of the peek canvas's arithmetic",
   !/var w = host\.clientWidth, h = host\.clientHeight;/.test(html));
eq("and neither is the ratio it was used for",
   !/\* \(w \/ hr\.width\) : 0;/.test(html));

console.log("\nwhat it must still do:");
/* MG-02, 27 dec26. The picture used to have as many dots as the page has at 100%,
   and the CSS zoom around the band stretched or squeezed it: in the right place,
   but soft at every other zoom, so a neighbour's handwriting sharpened the moment
   its page became the live one. Now it has the dots the band covers on the
   screen, so the drawing carries the zoom and the box is that size divided by the
   zoom the CSS puts back. clientWidth still has no part in it.
   b232: and it reaches as far beyond the page as its handwriting does (more.l, .r, .u, .d, in page units): a canvas that ended at the
   page's edge is why a stroke lying over the join was there while its page was in hand and gone when the other one took over. */
const peek = html.slice(html.indexOf("function paintPeekInk("), html.indexOf("function paintPrevPeek("));
eq("the backing store is in the screen's own pixels, at the zoom on the screen",
   /var fw = Math\.max\(1, Math\.round\(\(hr0\.width \+ \(more\.l \+ more\.r\) \* z\) \* dpr\)\), fh = Math\.max\(1, Math\.round\(\(hr0\.height \+ \(more\.u \+ more\.d\) \* z\) \* dpr\)\);/.test(peek) &&
   /cv\.width = Math\.max\(1, Math\.round\(fw \* k\)\);/.test(peek));
eq("the box is that many pixels, in the units the band's CSS zoom will multiply",
   /px = dpr \* z[,;]/.test(peek) && /cv\.style\.width = \(fw \/ px\) \+ "px"; cv\.style\.height = \(fh \/ px\) \+ "px";/.test(peek));
eq("the canvas is still cleared before it is redrawn", /ctx\.clearRect\(0, 0, cv\.width, cv\.height\);/.test(peek));
eq("and the transform is dpr times the zoom, page x = 0 where the live page has it",
   /ctx\.setTransform\(px \* k, 0, 0, px \* k, \(\(more\.l - offX\) \* px - fx\) \* k, \(more\.u \* px - fy\) \* k\);/.test(peek));

/* ---- the arithmetic, both ways, on the numbers actually measured ---- */
console.log("\nthe two derivations, on real measurements:");
const z = 0.75, dpr = 1;
const rect = { width: 21, height: 1143 };
const clientUnzoomed = { w: 28, h: 1524 };      /* what this browser reports */
const fromRect = { w: rect.width / z, h: rect.height / z };
eq("where clientWidth is unzoomed, the two agree exactly",
   Math.round(fromRect.w) === clientUnzoomed.w && Math.round(fromRect.h) === clientUnzoomed.h);
/* A browser that zooms clientWidth too would have sized the canvas at the
   zoomed figure and then had it zoomed again — every stroke at the wrong scale,
   shifted against the words, and correct the moment the page went live. */
const clientZoomed = { w: rect.width, h: rect.height };
eq("where it is zoomed, the old way sized the canvas wrongly",
   clientZoomed.w !== Math.round(fromRect.w));
eq("and the new way is right either way", Math.round(fromRect.w) === 28);

console.log("\n" + pass + " passed, " + fail + " failed");
process.exitCode = fail ? 1 : 0;
