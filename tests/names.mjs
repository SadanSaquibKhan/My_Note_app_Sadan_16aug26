/* One name, one thing (b240).

   Nearly everything lives in one big function. A second `var x` or `function x` with a name that is there already does not complain: it silently
   takes the first one's place, thousands of lines away. In b240 a new `typedAt` (a time) had taken the place of the old `typedAt` (the line he
   had tapped to type on), and typing at a tapped place would have been broken. Since b244 the sync client is looked at too, function by function
   (three names of the tray were taken there). Run: node tests/names.mjs index.html */
import fs from "fs"; import path from "node:path";
const page = process.argv[2] || new URL("../index.html", import.meta.url), near = process.argv[2] ? path.join(path.dirname(process.argv[2]), "sync-client.js") : new URL("../sync-client.js", import.meta.url);
const flat = s => { let t = s, u; do { u = t; t = t.replace(/\{[^{}]*\}|\([^()]*\)|\[[^\[\]]*\]|"[^"]*"/g, "0"); } while (t !== u); return t; };
/* applyBars: the later one is meant to take over (since long before b232). This check found a second one the day it was written: handsBusy (see followBusy). */
const known = new Set(["applyBars"]); let bad = 0;
/* the names given at this indent; with `per`, each function one step further out is a world of its own */
function look(what, text, indent, per) {
  const pad = " ".repeat(indent), out = " ".repeat(Math.max(0, indent - 2)), twice = []; let seen = {}, where = "";
  const close = () => { for (const [k, v] of Object.entries(seen)) if (v.length > 1 && !known.has(k)) twice.push(k + " (" + where + "lines " + v.join(", ") + ")"); seen = {}; };
  text.split("\n").forEach((l, i) => {
    const o = per && l.match(new RegExp("^" + out + "function ([\\w$]+)\\s*\\(")); if (o) { close(); where = "in " + o[1] + ", "; return; }
    const f = l.match(new RegExp("^" + pad + "function ([\\w$]+)\\s*\\(")); if (f) (seen[f[1]] = seen[f[1]] || []).push(i + 1);
    const v = l.match(new RegExp("^" + pad + "var (.+)$")); if (v) for (const m of flat(v[1]).matchAll(/(?:^|,\s*)([A-Za-z_$][\w$]*)\s*(?==|,|;|$)/g)) (seen[m[1]] = seen[m[1]] || []).push(i + 1);
  });
  close(); if (twice.length) bad++;
  console.log((twice.length ? "  FAIL " : "  ok   ") + what + ": no name is given twice" + (twice.length ? ": " + twice.join("; ") : ""));
}
look("the app", fs.readFileSync(page, "utf8"), 2);
if (fs.existsSync(near)) { const t = fs.readFileSync(near, "utf8"); look("the sync client", t, 2); look("the sync client, in its functions", t, 4, true); }
console.log(bad ? bad + " failed" : "all names are single");
process.exitCode = bad ? 1 : 0;
