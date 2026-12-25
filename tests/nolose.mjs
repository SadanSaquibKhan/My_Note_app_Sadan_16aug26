/* b210: three ways a build could put you on the wrong page, or throw away what
   was in memory, pinned to the source so a machine with no browser to hand
   still notices one going missing. The behaviour itself is tested in a real
   browser: bandink-browser.mjs and openpage-browser.mjs. */
import fs from "fs";
const html = fs.readFileSync(process.argv[2], "utf8");
let bad = 0;
const eq = (l, c) => { console.log((c ? "  ok   " : "  FAIL ") + l); if (!c) bad++; };
const has = re => re.test(html);
const fn = name => { const m = html.match(new RegExp("\\n  function " + name + "\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}\\n")); return m ? m[0] : ""; };

console.log("a page that has just been opened is put in its place before anything may turn it:");
/* A cold start on a page whose own zoom differs from the one in use: applying
   the zoom moved the scroll while it was still at 0 — the very top of the band
   above — and the app turned to the page before the one that was opened. */
eq("scrolling turns nothing while a page is being opened", /if \(openingNow\(\)\) return;/.test(fn("pageHandover")));
eq("the wait is a clock as well as a flag, so it cannot be left standing", /Date\.now\(\) < opening\.until/.test(fn("openingNow")) && has(/opening\.until = Date\.now\(\) \+ 1500/));
eq("it is lowered when the page has been put where it opens", /opening\.id = null/.test(fn("restoreScroll")));
eq("and when the opening is overtaken by another", has(/if \(state\.noteId !== openingId \|\| swapping\(\)\)\{\s*if \(typeof opening === "object" && opening && opening\.id === openingId\) opening\.id = null;/));
eq("the page starts at its own top in the frame it first appears in", has(/openingNow\(\) && state\.note && opening\.id === state\.note\.id[\s\S]{0,260}pO\.scrollTop = Math\.max\(0, prevPad\(\) - \(usablePageViewport\(\)\.topInset \|\| 0\)\)/));

console.log("\nthe app does not reload itself under your hands:");
/* A new build taking over used to reload the page at once: mid-sentence, and
   at the cost of a whole recording, which lives in memory until Stop. */
const safe = (html.match(/function reloadIsSafe\(\)\{[\s\S]*?\n    \}\n/) || [""])[0];
eq("never while something is being recorded", /rec\.mr\) return false/.test(safe));
eq("or written, saved or played", /state\.dirty \|\| state\.saving/.test(safe) && /Sk\.dirty \|\| Sk\.drawing \|\| Sk\.loading/.test(safe) && /play\.audio\.paused/.test(safe));
eq("only once you have left the app or stopped touching it", /visibilityState !== "visible" \|\| \(Date\.now\(\) - lastTouchAt\) > 20000/.test(safe));
eq("the reload waits for that instead of firing at once", has(/if \(!reloadIsSafe\(\)\)\{ setTimeout\(waitToReload, 1500\); return; \}/));
eq("and the Reload button will not throw a recording away either", has(/Stop the recording first — reloading now would lose it\./));

console.log(bad ? "\n" + bad + " FAILED" : "\nall passed");
process.exit(bad ? 1 : 0);
