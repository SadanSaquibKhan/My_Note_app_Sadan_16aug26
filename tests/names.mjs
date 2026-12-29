/* One name, one thing (b240).

   Nearly everything lives in one big function. A second `var x` or `function x` with a name that is there already does not complain: it silently
   takes the first one's place, thousands of lines away. In b240 a new `typedAt` (a time) had taken the place of the old `typedAt` (the line he
   had tapped to type on), and typing at a tapped place would have been broken. Run: node tests/names.mjs index.html */
import fs from "fs";
const lines = fs.readFileSync(process.argv[2] || new URL("../index.html", import.meta.url), "utf8").split("\n"), seen = {};
const flat = s => { let t = s, u; do { u = t; t = t.replace(/\{[^{}]*\}|\([^()]*\)|\[[^\[\]]*\]|"[^"]*"/g, "0"); } while (t !== u); return t; };
lines.forEach((l, i) => {
  const f = l.match(/^  function ([\w$]+)\s*\(/); if (f) (seen[f[1]] = seen[f[1]] || []).push(i + 1);
  const v = l.match(/^  var (.+)$/); if (v) for (const m of flat(v[1]).matchAll(/(?:^|,\s*)([A-Za-z_$][\w$]*)\s*(?==|,|;|$)/g)) (seen[m[1]] = seen[m[1]] || []).push(i + 1);
});
/* applyBars: the later one is meant to take over (since long before b232). This check found a second one the day it was written: handsBusy (see followBusy). */
const known = new Set(["applyBars"]), twice = Object.entries(seen).filter(([k, v]) => v.length > 1 && !known.has(k));
console.log((twice.length ? "  FAIL " : "  ok   ") + "no name is given twice" + (twice.length ? ": " + twice.map(([k, v]) => k + " (lines " + v.join(", ") + ")").join("; ") : ""));
console.log(twice.length ? "1 failed" : "all names are single");
process.exitCode = twice.length ? 1 : 0;
