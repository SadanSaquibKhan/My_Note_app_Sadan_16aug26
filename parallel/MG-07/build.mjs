/* Puts the parts of MG-07 (src/) into their homes. Only what stands between two markers is replaced.
     src/words.js, src/tikz.js -> index.html and claude-link/worker.js (the same two blocks in both)
     src/app.css, src/app.js -> index.html
   node parallel/MG-07/build.mjs */
import { readFileSync, writeFileSync } from "node:fs";
const at = p => new URL("../../" + p, import.meta.url), src = p => readFileSync(new URL("src/" + p, import.meta.url), "utf8").replace(/\n$/, "");
/* the nth pair of markers; each marker is a comment that begins with these words */
function put(text, block, name, nth = 0){
  let from = 0, a = -1; for (let i = 0; i <= nth; i++){ a = text.indexOf("/* " + name + ": begin", from); from = a + 5; }
  const b = text.indexOf("/* " + name + ": end", a); if (a < 0 || b < 0) throw new Error("no markers for " + name);
  return text.slice(0, text.lastIndexOf("\n", a) + 1) + block + text.slice(text.indexOf("*/", b) + 2);
}
const write = (f, t) => { const old = readFileSync(at(f), "utf8"); if (old !== t){ writeFileSync(at(f), t); console.log(f + ": put in"); } else console.log(f + ": already the same"); };
write("claude-link/worker.js", put(put(readFileSync(at("claude-link/worker.js"), "utf8"), src("words.js"), "MG-07 words"), src("tikz.js"), "MG-01 drawings"));
let h = readFileSync(at("index.html"), "utf8");
h = put(h, src("app.css"), "MG-07 from Claude", 0); h = put(h, src("words.js"), "MG-07 words"); h = put(h, src("tikz.js"), "MG-01 drawings"); h = put(h, src("app.js"), "MG-07 from Claude", 1);
write("index.html", h);
