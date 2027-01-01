/* The looks of the app that are fastened to the screen: safeHtml knows every one of them (F5, b261).
   A page that comes from somebody else may use our own class names, and one of these would lay it over every button. So the list in safeHtml (SAFE_OVER) is compared with the style sheet: a new look with
   `position: fixed` or `sticky` has to be added there.
   Run: node tests/doors.mjs [index.html] */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), file = process.argv[2] || path.join(here, "../index.html"), src = fs.readFileSync(file, "utf8");
let bad = 0; const eq = (w, ok, x) => { if (ok) console.log("  ok   " + w); else { bad++; console.log("  FAIL " + w + "   <- " + String(x).slice(0, 400)); } };
const css = [...src.matchAll(/^<style[^>]*>\n?([\s\S]*?)^<\/style>/gm)].map(m => m[1]).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
const found = new Set(), rules = [];
(function walk(t){ for (let i = 0; i < t.length; ){ const j = t.indexOf("{", i); if (j < 0) return; const sel = t.slice(i, j).trim(); let d = 1, k = j + 1; for (; k < t.length && d; k++) d += t[k] === "{" ? 1 : t[k] === "}" ? -1 : 0;
  const body = t.slice(j + 1, k - 1); if (/^@(?!font)/.test(sel)) walk(body); else if (/position\s*:\s*(?:fixed|sticky|-webkit-sticky)/.test(body)) rules.push(sel); i = k; } })(css);
for (const sel of rules) for (const one of sel.split(",")){ const last = one.trim().split(/[\s>+~]+/).pop().replace(/:not\([^)]*\)|::?[\w-]+(?:\([^)]*\))?|\[[^\]]*\]/g, ""); if (/#/.test(last)) continue; const c = (last.match(/\.[\w-]+/g) || []).map(x => x.slice(1)); if (c.length) found.add(c.join(".")); }
const list = new Set((/var SAFE_OVER = "([^"]+)"/.exec(src) || [0, ""])[1].split(" ").filter(Boolean));
eq("the style sheet was read", rules.length > 30, rules.length);
eq("every look that is fastened to the screen is known to safeHtml", [...found].every(f => f.split(".").some(c => list.has(c))), [...found].filter(f => !f.split(".").some(c => list.has(c))));
eq("the list holds no name that is gone", [...list].every(c => [...found].some(f => f.split(".").includes(c))), [...list].filter(c => ![...found].some(f => f.split(".").includes(c))));
eq("the strict rule stands at the very end, after every script of ours", src.lastIndexOf("Content-Security-Policy") > src.lastIndexOf("<script>") && src.lastIndexOf("<script") === src.lastIndexOf("<script>"));
console.log(bad ? `\n${bad} failed` : "\nall passed"); process.exit(bad ? 1 : 0);
