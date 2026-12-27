/* Puts the shared block (src/words.js) into its two homes: index.html and claude-link/worker.js.
   node parallel/MG-07/build.mjs          writes them
   Only what stands between the two markers is replaced. */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const at = p => new URL("../../" + p, import.meta.url), here = p => new URL("src/" + p, import.meta.url);
const B = "/* MG-07 words: begin */", E = "/* MG-07 words: end */";
export function put(text, block, B1 = B, E1 = E){
  const a = text.indexOf(B1), b = text.indexOf(E1); if (a < 0 || b < a) return null;
  const lineStart = text.lastIndexOf("\n", a) + 1;
  return text.slice(0, lineStart) + block.replace(/\n$/, "") + text.slice(b + E1.length);
}
const words = readFileSync(here("words.js"), "utf8");
for (const f of ["claude-link/worker.js", "index.html"]){
  if (!existsSync(at(f))) continue;
  const t = readFileSync(at(f), "utf8"), n = put(t, words);
  if (n == null) console.log(f + ": no markers yet"); else if (n !== t){ writeFileSync(at(f), n); console.log(f + ": put in"); } else console.log(f + ": already the same");
}
