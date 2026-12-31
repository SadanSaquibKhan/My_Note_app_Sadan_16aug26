/* The races of chip, lasso, eraser and page join that were diagnosed in b123. This file was a proof that they were there, where a
   FAIL meant "cured". It is now the other way round: each line says what cured it, and FAIL means that the old fault can happen again.
   The simulations that ran copies of the old code, and not the app, are gone.
   Run: node tests/pass3sim.mjs index.html */
import fs from "fs";
const html = fs.readFileSync(process.argv[2] || new URL("../index.html", import.meta.url), "utf8");
let bad = 0, n = 0;
const eq = (label, cond) => { n++; if (!cond) bad++; console.log((cond ? "  ok   " : "  FAIL ") + label); };
const has = re => re.test(html);
const fn = name => (html.match(new RegExp("\\n  function " + name + "\\([\\s\\S]*?\\n  \\}")) || [""])[0];

/* [1] and [2], the chip that opened pages on a 130 ms timer while it was dragged, and its arithmetic at the join: the chip was
   rebuilt (b229), `chips.mjs` and `chipdrag-browser.mjs` try the new one. Only what is left of the race is asked here. */
console.log("a page that is still loading cannot land on the one asked for after it:");
eq("every render takes a number, and drops what it read if a newer one was asked for",
   /var mine = \+\+renderSeq;/.test(fn("render")) && /\.then\(function\(res\)\{\s*if \(mine !== renderSeq\) return;/.test(fn("render")));
eq("a change of address hands the leaving page to storage before the next is drawn",
   has(/addEventListener\("hashchange", function\(\)\{[^}]*?flush\(\);[\s\S]{0,80}?render\(\);\s*\}\);/));
eq("the old timer of the chip is gone", !/CHIP_SEEK_MS|function chipSeek/.test(html));

console.log("[3] lasso:");
eq("typed words count where they stand, not by the whole width of their paragraph", /lassoWordsIn\(el, poly, S\)/.test(fn("lassoFinish")));
eq("the box that was drawn is kept when the frame is squared off", /lasso\.drawn = poly\.slice\(\);/.test(fn("lassoFinish")));
eq("the floating bar keeps off the four corner handles", /function padHits\(l, t\)/.test(fn("placeLassoPop")));
eq("a lift that never became a new box leaves the catch alone",
   has(/if \(d\.maybeReplace\)\{(?:\s*\/\*(?:(?!\*\/)[\s\S])*\*\/)?\s*return;\s*\}/));

console.log("[4] eraser doors:");
{
  let presses = 0;
  const key = (html.match(/document\.addEventListener\("keydown", function\(e\)\{\s*\n    if \(cfg\.penButtonErase === false\)[\s\S]*?\n  \}, true\);/) || [""])[0];
  const run = name => {
    presses = 0;
    if (key) new Function("cfg", "lastPointerKind", "ink", "barrelPressToggle",
      "return " + key.replace(/^document\.addEventListener\("keydown", /, "(").replace(/, true\);$/, ")"))({}, "pen", {}, () => { presses++; })({ key: name });
    return presses;
  };
  eq("a key the tablet cannot name is not the pen's button (the menu key is)", run("Unidentified") === 0 && run("ContextMenu") === 1);
}
{
  const src = fn("eraserButtonDown");
  const down = src ? new Function(src + "\nreturn eraserButtonDown;")() : () => true;
  eq("a nib that only calls itself an eraser is not a press of the button",
     down({ pointerType: "eraser", buttons: 1, type: "pointerdown", button: 0 }) === false && down({ pointerType: "pen", buttons: 2 }) === true);
}
eq("one press counts once: one clock, in eraserPress",
   /if \(t - eraserPressAt < PRESS_ONE_MS\) return false;/.test(fn("eraserPress")) && !/lastPenToggle|barrel\.lastToggle </.test(html));
eq("the other toggle goes through the same gate", /return eraserPress\(why\);/.test(fn("togglePenEraser")));
eq("a double tap turns the eraser through the one memory of the pen to come back to",
   has(/tapErase\.last = 0;(?:\s*\/\*(?:(?!\*\/)[\s\S])*\*\/)?\s*eraserToggle\("a double tap"\);/));
eq("the pen crossing from one part of the page to another does not end a hold",
   has(/addEventListener\("pointerleave", function\(e\)\{[\s\S]{0,120}?if \(e\.relatedTarget\) return;[\s\S]{0,120}?if \(penNibOnGlass\(e\) \|\| penDown\) return;[\s\S]{0,60}?springEraseOff\(\);/));

console.log("[5] the join under a finger:");
eq("a flick goes on after the page has changed", /startGlide\(c\.S, c\.vx \* [\d.]+, c\.vy \* [\d.]+, true\);/.test(html));
eq("the finger is told where the new page stands (pan.top)", /if \(typeof pan === "object" && pan && pan\.on && p\)\{\s*pan\.top = p\.scrollTop;/.test(fn("finishHandover")) && /\n        rebasePan\(\);\s*padWatch\.last = pad;/.test(fn("finishHandover")));
eq("no band is measured again and again after a backward turn", !/if \(pend\.dir < 0\)\{[\s\S]{0,180}pageBottom/.test(html));
/* "a chip dragged while the page turns by go()" went with that go(); the contextmenu of a held nib is tried in `b44.mjs`. */
console.log("\n" + n + " checks, " + bad + " failed");
process.exitCode = bad ? 1 : 0;
