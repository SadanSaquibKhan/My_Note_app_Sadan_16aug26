/* b209: the page is one size, the zoom is a kept share of the fit, a pinch
   moves a picture and lays the page out once, and the handwriting can be fixed
   to the paper.

   The behaviour is tested in a real browser (zoom-browser.mjs,
   scrollfeel-browser.mjs — `node tests/browser-run.mjs`); these pin the pieces
   and run the arithmetic, for a machine with no browser to hand. */
import fs from "fs";
const html = fs.readFileSync(process.argv[2], "utf8");
let bad = 0;
const eq = (l, c) => { console.log((c ? "  ok   " : "  FAIL ") + l); if (!c) bad++; };
const has = re => re.test(html);
const fn = name => { const m = html.match(new RegExp("\\n  function " + name + "\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}\\n")); return m ? m[0] : ""; };

console.log("the page is one width at every zoom:");
/* It was max-width — "794 or the screen, whichever is less", in its own zoomed
   units — so past 100% it got NARROWER as it got nearer: 635 units at 125%, 397
   at 200%. The typing re-wrapped; the handwriting, in page units, did not. */
eq("a width, not a ceiling", has(/\.sheet\{width:var\(--page-w\); max-width:none;/) && !has(/\n  \.sheet\{max-width:var\(--page-w\)/));
eq("the bands either side are the same sheet", has(/position:relative; width:var\(--page-w\); max-width:none; margin:0 auto;/));
eq("the side margin is a fixed length, not a share of the screen", has(/--page-pad:35\.73px/) && !has(/\.sheet\{[^}]*clamp\(14px,4\.5%,44px\)[^}]*zoom/));
/* b212: a sheet page is a page: the same 794 units across, at the sheet's own scale */
eq("a sheet's page is the same width as any page", !has(/\.sheet\.prac\{width:auto\}/) && has(/function sheetFitZoom\(\)\{/));
eq("print is left as it was", has(/@media print\{ \.sheet\{width:auto; max-width:var\(--page-w\);/));
eq("the join runs on across a page wider than the screen", /min-width:var\(--page-w\);/.test(html));

console.log("\nthe zoom is a share of the fit, and the share is what is kept:");
/* Only the real scale was held. The fit changes whenever the writing area does,
   so the same number quietly became a different share: 91%, then 43%, then the
   floor, one reopening after another. */
const az = fn("applyZoom");
eq("applyZoom records the share", /if \(!how\.refit \|\| !\(state\.zr > 0\)\) state\.zr = z \/ b;/.test(az));
eq("a change of writing area puts the page back to that share", /applyZoom\(want, \{ refit: true, keep: keep \}\);/.test(fn("refitZoom")) &&
   /clampZoom\(\(state\.zr > 0 \? state\.zr : 1\) \* baseScale\(\)\)/.test(fn("refitZoom")));
eq("driven by the writing area actually changing width", /if \(wide && w > 0 && typeof refitZoom === "function"\) refitZoom\(\);/.test(html));
eq("not while a page turn or a remembered place is still setting the scroll", /placeRestoring/.test(fn("refitZoom")) && /swapping\(\)/.test(fn("refitZoom")));
eq("nor under a nib that is already down", /document\.body\.classList\.contains\("drawing"\)/.test(fn("refitZoom")));
eq("what is remembered per page is the share, under a new key", has(/C\.setMeta\("zr:" \+ state\.noteId, state\.zr\)/) && has(/C\.getMeta\("zr:" \+ id, null\)/));
eq("the worn-down records are never read again", !has(/getMeta\("zoom:" \+ id/));
eq("and it stays on this device", has(/if \(k === "zr" \|\| String\(k\)\.indexOf\("zr:"\) === 0\) return true;/));
eq("the handwriting is redrawn in the same turn, not a task later", /redrawAll\(\)/.test(az) && !/setTimeout\(redrawAll, 0\)/.test(az));
eq("the pop by the fingers reads the same number as the button", has(/\$\("zoomPopNow"\)\.textContent = zoomPct\(state\.zoom \|\| 1\) \+ "%";/));

console.log("\na zoom step is corrected once, not twice:");
/* watchPad holds the page still when the band above changes height. A zoom
   changes that height too — and had already been allowed for — so the scroll
   was moved a second time by the whole difference: six hundred pixels a step,
   enough to carry a join across the screen and turn the page. */
eq("the band's watcher is told the new height", /padSeen\(\);/.test(fn("zoomRelease")) && has(/function padSeen\(\)\{/) &&
   /padWatch\.last = prevPad\(\)/.test(fn("padSeen")));
eq("at a pinch's layout as well", /padSeen\(\)/.test(fn("pinchCommit")));
eq("a remembered place is scaled to the zoom it is restored at", has(/var pk = \(place\.zoom > 0 && state\.zoom > 0\) \? state\.zoom \/ place\.zoom : 1;/));

console.log("\nwhere you are is a point on the page, on both axes:");
eq("read off before, put back after", /zoomHold\(sc, zOld, how\)/.test(az) && /zoomRelease\(sc, z, hold\)/.test(az));
eq("sideways only when there is somewhere to go", /var room = sc\.scrollWidth - sc\.clientWidth;/.test(fn("zoomRelease")));
eq("the sheet's left edge is taken in the content, so the scroll is not counted twice",
   /var here = sheetLeftIn\(sc\);/.test(fn("zoomRelease")) && !/sheetLeftIn\(sc\) - sc\.scrollLeft/.test(fn("zoomRelease") + fn("pinchCommit")));

console.log("\na pinch moves a picture, then the page is laid out once:");
const tg = fn("touchGesture");
eq("no zoom is applied per finger movement any more", !/applyZoom\(/.test(tg));
eq("the old 5% quantising is gone", !/Math\.round\(z \* 20\) \/ 20/.test(html));
eq("two fingers travelling together still scroll", /S\.scroller\.scrollTop  -= \(cy - gest\.base\.cy\);/.test(tg));
eq("a pinch begins past a hand's tremor", /Math\.abs\(d \/ gest\.base\.d - 1\) > 0\.045/.test(tg));
eq("the picture is one transform on the scroller and the ink layer", /P\.sc\.style\.transform = t; P\.S\.canvas\.style\.transform = t;/.test(fn("pinchFrame")));
eq("nothing is redrawn through that transform", has(/if \(name === "note" && typeof pinchLive === "object" && pinchLive && pinchLive\.frozen\) return;/));
eq("no page turns while it lasts", /pinchLive\.on\) return;/.test(fn("pageHandover")));
eq("the finger left down carries on from where the page is now", /pan\.top = S\.scroller\.scrollTop; pan\.left = S\.scroller\.scrollLeft;/.test(tg));
eq("and a finger that lifts after a pinch throws nothing", /pan\.on = false; pan\.id = null;/.test(tg));
eq("Ctrl+wheel and a touchpad pinch use the same engine", has(/function wheelZoom\(e\)\{/) && /wheelZoom\(e\)/.test(html) && /\{ passive: false \}/.test(html));

/* ---- the plan, run: the transform IS the result ---- */
console.log("\nthe plan, run:");
{
  const src = fn("pinchPlan");
  const mk = (P, fit = 1.2594) => new Function("pinchLive", "clampZoom", "baseScale", "pageW", src + "; return pinchPlan;")(P, z => Math.max(0.3, Math.min(4, z)), () => fit, () => 794);
  /* a page wider than the screen (150% of a 1000-wide fit), scrolled to the middle */
  const z0 = 1.5 * 1.2594, W = 1000, H = 800;
  const P = { z0, W, H, st0: 4000, sl0: 250, here0: 0, sh0: 12000, m0x: 420, m0y: 400, pad0: 2400, zStart: z0, dRef: 200, d: 300 };
  const plan = mk(P);
  const at = (pl, X, Y) => [pl.s * X + pl.tx, pl.s * Y + pl.ty];
  let pl = plan(420, 400, 1.5);
  const f = at(pl, P.m0x, P.m0y);
  eq("the point under the fingers stays under them", Math.abs(f[0] - 420) < 1e-6 && Math.abs(f[1] - 400) < 1e-6);
  /* and that is where the laid-out page will have it: content x scales about the sheet's left edge */
  const cx1 = (P.sl0 + P.m0x - P.here0) * pl.s, cy1 = (P.st0 + P.m0y) * pl.s;
  eq("the transform shows exactly what the layout will", Math.abs((cx1 - pl.sl) - 420) < 1e-6 && Math.abs((cy1 - pl.st) - 400) < 1e-6);
  pl = plan(500, 300, 1.2);
  const g = at(pl, P.m0x, P.m0y);
  eq("moving the fingers carries the page with them", Math.abs(g[0] - 500) < 1e-6 && Math.abs(g[1] - 300) < 1e-6);
  /* narrower than the screen: centred, and no sideways scroll */
  const P2 = { z0: 1.2594, W, H, st0: 3000, sl0: 0, here0: 0, sh0: 9000, m0x: 420, m0y: 400, pad0: 2400, zStart: 1.2594, dRef: 300, d: 200 };
  pl = mk(P2)(420, 400, 0.7);
  eq("a page narrower than the screen is planned in the middle of it", pl.sl === 0 && Math.abs(pl.tx - (W - 794 * pl.z) / 2) < 1e-6);
  eq("the zoom is clamped, and the scale follows the clamp", mk(P2)(420, 400, 0.01).z === 0.3 && Math.abs(mk(P2)(420, 400, 0.01).s - 0.3 / 1.2594) < 1e-9);
  /* letting go */
  P2.d = 304; P2.dRef = 300;
  eq("a pinch that ends where it began ends at the size it began", mk(P2)(420, 400, 0.985, true).z === P2.zStart);
  const P3 = Object.assign({}, P2, { z0: 1.2594 * 1.02, zStart: 1.2594 * 0.8, dRef: 200, d: 260 });
  eq("let go within a whisker of 100%, it is 100%", Math.abs(mk(P3)(420, 400, 1, true).z - 1.2594) < 1e-9);
  const P4 = Object.assign({}, P2, { z0: 1.2594 * 1.4, zStart: 1.2594, dRef: 200, d: 280 });
  eq("anywhere else it is left where the fingers put it", Math.abs(mk(P4)(420, 400, 1, true).z - 1.2594 * 1.4) < 1e-9);
}

console.log("\nthe handwriting can be fixed to the paper:");
/* Page x = 0 is the margin an unzoomed sheet would have in the writing area AS
   IT IS NOW, so one stroke is a different distance from the paper's edge in a
   different writing area: 99 units in at one width, 163 units outside the paper
   at another. */
eq("one function says where page x = 0 is", has(/function inkInset\(scroller\)\{/) && /return sheetInsetAtOne\(scroller\);/.test(fn("inkInset")));
eq("pinned, it is one number everywhere", /typeof ink\.pin === "number" && isFinite\(ink\.pin\)\) return ink\.pin;/.test(fn("inkInset")));
eq("the live page, the bands and the lasso all ask it", /inkInset\(scroller\) \* z/.test(fn("sheetDrift")) && has(/var offX = paper \? inkInset\(paper\) : 0;/) &&
   /S\.offX\(\)/.test(fn("elPageBox")) && /S\.offX\(\)/.test(fn("pageToClient")));
eq("it is its own record, not a setting that Reset all would sweep away", /C\.setMeta\("inkPin", ink\.pin\);/.test(fn("setInkPin")) && !/inkPin:/.test(html.slice(html.indexOf("var cfg = {"), html.indexOf("var CFG_KEYS"))));
eq("it travels to the other device, and is re-read when anything arrives", !/inkPin/.test(fn("localMetaKey")) && (html.match(/loadInkPin\(\)/g) || []).length >= 4);
eq("it is given the place the pen last wrote, on this device", /ink\.insetSeen/.test(html) && has(/if \(S\.name === "note" && isPenType\(e\) && typeof inkSeenNow === "function"\) inkSeenNow\(sc\);/));
eq("which stays on this device", /if \(k === "inkInsetSeen"\) return true;/.test(html));
eq("unpinned, nothing draws differently from before", /return sheetInsetAtOne\(scroller\);\s*\n  \}/.test(fn("inkInset")));
/* It was stretched over the whole pane, a different box as soon as the outline is
   open beside the page (b209). MG-02, 27 dec26: over the scroller to the nearest
   whole SCREEN pixel, with exactly that many pixels in the picture. At the tablet's
   2.25 a box in whole CSS pixels was one screen pixel off its own picture, and
   the browser smeared every line to make it fit. */
eq("the ink layer sits exactly over its scroller", /var l = Math\.round\(r\.left \* dpr\), t = Math\.round\(r\.top \* dpr\);/.test(html) &&
   /cv\.style\.left = cl \+ "px"; cv\.style\.top = ct \+ "px";/.test(html));
eq("and its picture has exactly the pixels it covers", /var w = Math\.max\(1, Math\.round\(r\.right \* dpr\) - l\)/.test(html) &&
   /cv\.style\.width = \(w \/ dpr\) \+ "px"; cv\.style\.height = \(h \/ dpr\) \+ "px";/.test(html));

console.log("\n(also b209) the help text in Settings is in Settings:");
/* The floating message's style was written for the class .hint, which every
   line of help text in Settings also carries: all twenty-eight were lifted out
   of the dialog and stacked in one pill at the foot of the screen, and the
   pill's own words came out grey on black. Found while adding one more. */
eq("the floating style belongs to the one floating message", has(/\n  #hint\{\s*\n\s*position:fixed;/));
eq("and no longer to everything with the class", !has(/\n  \.hint\{\s*\n\s*position:fixed;/));
eq("help text keeps its own plain rule", has(/\.hint\{margin:8px 0 0; font-size:12\.5px; line-height:1\.5; color:var\(--ink-2\)\}/));
process.exitCode = bad ? 1 : 0;
