/* b208: a page reached by scrolling is mounted from memory, and what you wrote
   reaches storage on the page you wrote it on.

   The behaviour itself is tested in a real browser (lightturn-browser.mjs,
   inksafe-browser.mjs — `node tests/browser-run.mjs`). These pin the pieces to
   the source so a machine with no browser to hand still notices one going
   missing. */
import fs from "fs";
const html = fs.readFileSync(process.argv[2], "utf8");
let bad = 0;
const eq = (l, c) => { console.log((c ? "  ok   " : "  FAIL ") + l); if (!c) bad++; };
const has = re => re.test(html);
const fn = name => { const m = html.match(new RegExp("\\n  function " + name + "\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}\\n")); return m ? m[0] : ""; };

console.log("a turn made by scrolling does not load a page:");
/* Every join used to run the whole of render(): eleven reads of storage, three
   of them the entire notes store, a walk over every asset, every list
   repainted, every picture and the handwriting read again. Measured with five
   hundred pages in the library: 186-403ms with the screen mid-swap at each
   join, and the handwriting up to 2,797px off its page meanwhile. */
eq("scrolling into a page tries the light way first", has(/if \(replace && lightOpen\(n\)\) return;/));
eq("only for a page whose handwriting is already in hand", /warmInkNow\(/.test(fn("pageHandover")) && /lightOk\(/.test(fn("pageHandover")));
eq("the mount is synchronous: nothing is awaited between leaving and arriving", !/\.then\(/.test(fn("lightMount").split("afterTurnSoon")[0]));
eq("and gives way to a newer request exactly as a full render does", /if \(mine !== renderSeq\) return;/.test(fn("lightOpen") + fn("lightMount")));
eq("if anything goes wrong in it, the ordinary load takes over",
   /catch \(e\) \{ ok = false;/.test(fn("lightMount")) && /if \(!ok\)\{[\s\S]{0,260}render\(\);\s*\n\s*return;/.test(fn("lightMount")));
eq("it can be switched off", has(/fastTurn: true,/) && /cfg\.fastTurn === false/.test(fn("lightOk")));
eq("the lists catch up afterwards, when hands are off the page", has(/function afterTurnSoon\(\)\{/) && has(/function runAfterTurn\(\)\{/) && /handsBusy\(\)/.test(fn("afterTurnSoon") + fn("runAfterTurn")));
eq("and it is counted, so a test can see which kind of turn happened", has(/diag\.lightTurns\+\+/) && has(/diag\.fullTurns\+\+/));

console.log("\nthe pages either side are kept in hand:");
eq("their handwriting", has(/var warm = \{ ink: \{\}, img: \{\} \};/) && has(/function warmInkLoad\(id\)\{/));
eq("their pictures, by address, so a join does not blink them", has(/function imgKeep\(id, a\)\{/) && /keep: lightOn/.test(html));
eq("only a few pages' worth", /function warmTrim\(list, at\)\{/.test(html));
eq("and all of it is dropped when another window, a sync or an import changes what is stored",
   (html.match(/warmDropAll\(\)/g) || []).length >= 4);
eq("a band draws its handwriting from what is in hand, at once", /warmInkNow\(noteId\)/.test(fn("paintPeekInk")) || /warmInkNow\(/.test(fn("paintPeekInk")));

console.log("\nthe page under the nib is the page written on:");
/* Strokes drawn on a neighbour's band were stored on the page above, past its
   foot: which is handwriting that "appears and disappears as the page number
   changes". */
eq("pen-down on a band turns to that page first — and where it cannot, no stroke is begun (b210)", has(/typeof turnToBandUnder === "function" && turnToBandUnder\(e\) < 0\)\{/));
eq("before the stroke begins", html.indexOf("turnToBandUnder(e) < 0") > 0 && html.indexOf("turnToBandUnder(e) < 0") < html.indexOf("S.begin(e);", html.indexOf("turnToBandUnder(e) < 0")));
/* b210: after anything arrived from another window or device the neighbour's
   handwriting was no longer in hand, and the turn was silently refused — the
   word went onto the page in hand, past its foot, again. */
eq("which page is under the nib is asked of the screen, not of the element that was hit (b210)", has(/function pageUnder\(y\)\{/) && !has(/t\.closest\("#nextPeekPage"\) \? 1/));
eq("the turn does not wait for the neighbour's handwriting to be in hand (b210)", has(/warmInkNow\(rec\.id\) \|\| \(typeof lightForce !== "undefined" && lightForce\)/) && !has(/!lightOk\(target\) \|\| !warmInkNow\(target\.id\)/));
eq("what is kept in hand comes straight back after it is emptied (b210)", has(/function warmDropAll\(\)\{[\s\S]{0,400}warmBackSoon\(\);/));
eq("and is read back only after this window's own writes have landed (b210)", has(/whenInkWritten\(\)\.then\(function\(\)\{[\s\S]{0,200}warmNeighbourInk\(\)/) && has(/inkWriteBegin\(\);[\s\S]{0,400}wr\.then\(done, done\);/));

console.log("\nwhat you wrote reaches storage, on its own page:");
eq("a save names the page its strokes were drawn on", has(/var nid = owner \|\| state\.noteId;/) && /S\.owner/.test(html));
eq("a page whose handwriting is still arriving is not saved in that state", /if \(S\.loading\)/.test(html));
eq("strokes drawn while it arrives are kept and joined on", /early/.test(fn("loadNoteInk")));
eq("the handwriting's save no longer reports the WORDS as saved",
   !/S\.flush\(\)\.then\(markSaved\)/.test(html));
eq("flush captures the words now, whatever else is in the air", /var patch = \{[\s\S]{0,200}html: serializeBody\(\)/.test(fn("flush")) &&
   fn("flush").indexOf("var patch = {") < fn("flush").indexOf("if (state.saving)"));
eq("a capture that arrives mid-write waits its turn, one per page", /\(state\.saveNext = state\.saveNext \|\| \{\}\)\[id\] =/.test(fn("flush")) && has(/function nextWaitingSave\(\)\{/));
eq("saved is only claimed if nothing was typed since the copy was taken", /if \(\(state\.dirtySeq \|\| 0\) === seq\) markSaved\(\);/.test(fn("writeNote")));
eq("and every edit moves that counter", /state\.dirtySeq/.test(fn("markDirty")));

console.log("\nthe library is not re-read under your hands:");
eq("a save updates its own row in the lists already in memory", has(/function patchListRecord\(saved\)\{/));
eq("the re-read waits for quiet, and never longer than twenty seconds", /Date\.now\(\) - listsSoon\.since < 20000/.test(fn("refreshListsSoon")));
eq("which recordings touch a page is worked out once, not per page turn", /audioIndex\(\)/.test(html) && has(/dropAudioIndex/));

/* ---- the one-per-page queue, run ---- */
console.log("\nthe waiting-save queue, run:");
{
  const src = fn("nextWaitingSave");
  const state = { saveNext: null };
  const next = new Function("state", src + "; return nextWaitingSave;")(state);
  eq("nothing waiting is nothing", next() === null);
  state.saveNext = {}; state.saveNext.A = { id: "A", seq: 1 }; state.saveNext.B = { id: "B", seq: 2 }; state.saveNext.A = { id: "A", seq: 3 };
  const got = [next(), next(), next()];
  eq("two pages waiting are both written, newest copy of each", got[0] && got[1] && got[2] === null &&
     got.filter(Boolean).map(g => g.id).sort().join() === "A,B" && got.filter(Boolean).find(g => g.id === "A").seq === 3);
}
process.exitCode = bad ? 1 : 0;
