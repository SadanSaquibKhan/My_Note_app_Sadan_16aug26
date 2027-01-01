/* Every browser suite is known to the big run, or stands here with the reason why not.
   On 2 January 2027 four new ones were missing in the list of browser-run.mjs: they had only been run by hand, and the next one would have believed that they run every time.
   Run: node tests/listed.mjs */
import { readFileSync, readdirSync } from "node:fs"; import { dirname, join } from "node:path"; import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), run = readFileSync(join(here, "browser-run.mjs"), "utf8");
const LEFT = { "bardot-browser.mjs": "by hand, with a browser on port 9222", "peekink-browser.mjs": "by hand, with a browser on port 9222", "setscroll-browser.mjs": "by hand, with a browser on port 9222", "chiprate-browser.mjs": "a measuring tool", "chipseam-browser.mjs": "a measuring tool (chipseam-matrix.mjs)",
  "big-16-everything-browser.mjs": "at random, for an evening: SEED=1,2 STEPS=25", "big-18-frames-browser.mjs": "at random, findings only", "big-18-blink-browser.mjs": "18-1 of parallel/OPEN.md, still open: the neighbour's handwriting blinks when something arrives" };
let bad = 0; const eq = (w, ok, x) => { console.log((ok ? "  ok   " : "  FAIL ") + w + (ok ? "" : "   <- " + x)); if (!ok) bad++; }, all = readdirSync(here).filter(f => /-browser\.mjs$/.test(f));
const names = [...run.matchAll(/"([\w-]+-browser\.mjs)"/g)].map(m => m[1]), lists = [...run.matchAll(/^const ([A-Z][A-Z0-9_]*) = \["[\w-]+-browser\.mjs"/gm)].map(m => m[1]), sum = /^const suites = (.*)$/m.exec(run)[1];
eq("each of the " + all.length + " browser suites is in the list, or has a reason", all.every(f => names.includes(f) || LEFT[f]), all.filter(f => !names.includes(f) && !LEFT[f]).join(", "));
eq("and each small list is part of the long one", lists.every(l => new RegExp("\\b" + l + "\\b").test(sum)), lists.filter(l => !new RegExp("\\b" + l + "\\b").test(sum)).join(", "));
eq("no name in the list without its file", names.every(f => all.includes(f)), names.filter(f => !all.includes(f)).join(", ")); eq("no reason for one that is listed or gone", Object.keys(LEFT).every(f => all.includes(f) && !names.includes(f)), Object.keys(LEFT).filter(f => !all.includes(f) || names.includes(f)).join(", "));
process.exit(bad ? 1 : 0);
