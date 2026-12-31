/* The pages of a sheet are one run, one under the other (b212; first b189).

   A sheet used to hold one page, with a picture of the next below it and a rule
   about when to turn: forward only, blank for a moment, and shut by every turn
   of the main notes. There is no turn any more. Every page is in the sheet; one
   of them is in hand; scrolling is only scrolling.
   (Behaviour, in a real browser: sheetrun-browser.mjs, sheetink-browser.mjs.) */
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
let pass = 0, fail = 0;
function eq(name, cond){ if (cond){ pass++; console.log("ok  " + name); }
                         else { fail++; console.log("FAIL " + name); } }
const fn = name => (html.match(new RegExp("\\n  function " + name + "\\([\\s\\S]*?\\n  \\}")) || [""])[0];

console.log("every page is there, and laid out by the same rules:");
eq("each page of the run has its place in the sheet's own scroller",
   /<div class="paper prac" id="pracPaper">\s*<div class="pracrun" id="pracRun">/.test(html) && /prac\.pages\.forEach\(function\(rec\)\{/.test(fn("buildRun")));
eq("the words you type in carry the class the stills carry, so exchanging them moves nothing",
   /<div class="prevpeek-body" id="pracText"/.test(html) && /body\.className = "prevpeek-body";/.test(fn("stillOf")));
eq("and so does the page around them", /page\.className = "peekpage pracstill";/.test(fn("stillOf")));
eq("same height, by the one rule every page has",
   /pageHeightOf\(rec\.id\)/.test(fn("stillOf")) && /pageHeightOf\(rec\.id\)/.test(fn("sheetTakeUp")));
eq("the page in hand is where it is: its ink is measured from its own top", /return sheetPad\(\)/.test(html) || /S\.name === "practice" \? sheetPad\(\) : 0/.test(html));

console.log("\ntaking a page up puts the last one down first:");
const up = fn("sheetTakeUp"), down = fn("sheetPutDown");
eq("in that order", up.indexOf("sheetPutDown();") > 0 && up.indexOf("sheetPutDown();") < up.indexOf("prac.rec = rec;"));
eq("its words and strokes are captured under its own name", /var done = flushPractice\(\);/.test(down));
eq("strokes written before its handwriting had arrived are joined on, not lost",
   /if \(S\.loading\)\{/.test(down) && /strokes: \(k\.strokes \|\| \[\]\)\.concat\(early\)/.test(down));
eq("a late save has nobody to write to", /S\.owner = null;/.test(down));
eq("its undo is kept for when you come back", /prac\.undoBy\[id\] = \{ undo: S\.undo, redo: S\.redo \};/.test(down));
eq("nothing moves on the screen: what the exchange changed above is put back", /sheetScrollBy\(slot\.el\.getBoundingClientRect\(\)\.top - was\);/.test(up));

console.log("\nwriting to storage:");
eq("one write at a time, in order", /sheetWrites = run\.then/.test(fn("sheetWrite")));
eq("only what has changed", /if \(html !== prac\.base\)\{ what\.html = html; what\.was = bases\[id\]; any = true; \}/.test(fn("flushPractice")) && /if \(!any\) return sheetWrites;/.test(fn("flushPractice")));
eq("a page is never read past a write of its own still on the way", /wait\.p = sheetWrites\.then\(function\(\)\{ return C\.workInk\(id\); \}\)/.test(fn("sheetInkLoad")));
eq("a refused write is offered again, and then kept until it is in, and said out loud (owe)", /return sheetSave\(id, what, tries \+ 1\)/.test(fn("sheetSave")) && /owed\.sheets\[id\] = o && o !== what \? sheetOnTop\(o, what\) : what; owe\(e, 9\);/.test(fn("sheetSave")));
eq("something arriving from elsewhere is taken in, not written over", /if \(typeof sheetStale === "function" && prac && prac\.open\) sheetStale\(\);/.test(html));

console.log("\nthe main notes follow, and only you make them:");
eq("after the sheet has come to rest", /Date\.now\(\) - \(prac\.scrolledAt \|\| 0\) < 160/.test(fn("followNow")));
eq("not when the page showing is already one it is about", /if \(!about\.home \|\| about\.has\(state\.note\.id\)\) return;/.test(fn("followNow")));
eq("not after a scroll the app made itself", /if \(sheetTakeUp\(i\) && Date\.now\(\) > \(prac\.quiet \|\| 0\)\) followSoon\(\);/.test(html));
eq("and it can be switched off", /cfg\.sheetFollow === false\) return;/.test(fn("followNow")) && /sheetFollow: true,/.test(html));
eq("a turn of the main notes leaves the sheet open", /if \(prac\.open\) sheetMainTurned\(\);/.test(html) && !/if \(prac\.open\) closePractice\(\);/.test(html));

console.log("\nthe end of the run offers, it never creates:");
eq("the offer is a button you press", /<button class="ghost pracpeek-add" id="pracPeekAdd">/.test(html));
eq("the same one-way-to-add the header uses", /\$\("pracPeekAdd"\)\.addEventListener\("click", function\(\)\{ addSheetPage\(\); \}\);/.test(html));
eq("it says which run you are at the end of, and for which page it would add one",
   /End of the short notes in this notebook/.test(html) && /"\+ Short note for " \+ here/.test(html));

console.log("\n" + pass + " passed, " + fail + " failed");
process.exitCode = fail ? 1 : 0;
