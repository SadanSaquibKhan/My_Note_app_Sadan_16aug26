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
eq("never while something is being recorded", /rec\.mr\) return false/.test(safe) && has(/function notYetIn\(\)\{[^\n]*recOnlyHere\(\)/));
eq("or written, saved or played", /if \(notYetIn\(\)\) return false/.test(safe) && has(/function notYetIn\(\)\{ return !!\(state\.dirty \|\| state\.saving \|\| /) && /Sk\.dirty \|\| Sk\.drawing \|\| Sk\.loading/.test(safe) && /play\.audio\.paused/.test(safe));
eq("only once you have left the app or stopped touching it", /visibilityState !== "visible" \|\| \(Date\.now\(\) - lastTouchAt\) > 20000/.test(safe));
eq("the reload waits for that instead of firing at once", has(/if \(!reloadIsSafe\(\)\)\{ setTimeout\(waitToReload, 1500\); return; \}/));
eq("and the Reload button will not throw a recording away either", has(/The recording goes on\. The new version comes by itself after you have stopped it\./));

console.log("\na recording is kept on disk as it goes (behaviour: recsafe-browser.mjs):");
eq("the recorder hands over a piece every few seconds", has(/rec\.mr\.start\(REC_SLICE_MS\);/));
eq("each piece is written at once, to a database of its own", has(/indexedDB\.open\("margin-rec", 1\)/) && has(/owed\.list\.push\(\{ sid: rec\.sid, seq: rec\.seq\+\+, blob: e\.data/) && has(/recStore\.put\("parts", o\.list\[0\]\)/));
eq("and a piece that was refused is offered again before the next one (badrun-browser.mjs)", has(/recStore\.put\("parts", o\.list\[0\]\)\.then\(function\(\)\{ o\.list\.shift\(\); return step\(\); \}/));
eq("Stop clears the pieces only after the recording is saved", has(/C\.createAudio\(noteId, w\.blob, startedAt, dur, pages, \{ pauses: pauses \}\); \}\) : Promise\.reject\(\)\)\.then\(function\((?:made)?\)\{[\s\S]{0,260}recStore\.drop\(sid\)/));
eq("a save that fails says so, keeps the recording and tries again", has(/This device is full, and the recording is not saved yet\. Do not close Nibleaf/) && has(/setTimeout\(put, 6000\)/));
eq("a cut-off recording is looked for at start-up", has(/setTimeout\(function\(\)\{ if \(typeof recoverRecordings === "function"\) recoverRecordings\(\); \}, 2500\);/));
eq("pieces still arriving belong to a recording being made, and are left alone", has(/if \(Date\.now\(\) - lastAt < 15000\)\{ again = true; return; \}/));
eq("the screen lock is asked for again after the system took it back", has(/w\.addEventListener\("release", function\(\)\{ if \(wakeRef === w\) wakeRef = null; \}\)/));

console.log("\na working sheet's handwriting is not written out while it is still being read (behaviour: sheetink-browser.mjs):");
eq("the ink goes out only when it is this sheet's own and has arrived", has(/if \(S && S\.dirty && !S\.loading && S\.owner === id\)\{\s*clearTimeout\(S\.saveTimer\); S\.dirty = false;\s*what\.strokes = S\.strokes(\.slice\(\))?;/));
eq("a failed read no longer opens the sheet with an empty list", !has(/a failed fetch must not leave the sheet permanently unwritable/));
eq("a short note opens from its marker and its tab", has(/if \(!rec \|\| rec\.deletedAt \|\| \(!rec\.worksFor && !C\.isSummaryPage\(rec\)\)\)/) && has(/\(n\.worksFor \|\| C\.isSummaryPage\(n\)\)/));

console.log("\nthe bars are icons, and still the same buttons:");
for (const id of ["syncChip","fullScrBtn","topTabsBtn","themeBtn","captureBtn","switchBtn","setBtn","dataBtn","starBtn","markBtn","pracBtn","sumBtn","drawBtn","lockBtn","focusBtn","outlineBtn","recBtn","immerseBtn","simpleBarBtn","pinBtn"])
  eq(id + " keeps its id and has a picture", has(new RegExp('id="' + id + '"')) && has(new RegExp("#" + id + "\\{--ico:url\\(")));
eq("each bar is one row that slides sideways", has(/\.docbar\{ flex-wrap:nowrap; overflow-x:auto/) && has(/\.topright\{ flex-wrap:nowrap;/));
eq("the hint waits while the nib stays above the same button, however it wanders", has(/if \(host && penHelp\.el === host\) return;/));
eq("the grouped buttons show which one is on, and can be read in dark mode", has(/\.segmented button\[aria-pressed="true"\], \.segmented button\.on\{ background:var\(--ink\); color:var\(--panel\)/) && has(/\.segmented button\{ background:transparent; color:var\(--ink\)/));
eq("recording still shows its words", has(/#recBtn\.on, \.docbar #recBtn\.on\{\s*font-size:10\.5px/));

console.log(bad ? "\n" + bad + " FAILED" : "\nall passed");
process.exit(bad ? 1 : 0);
