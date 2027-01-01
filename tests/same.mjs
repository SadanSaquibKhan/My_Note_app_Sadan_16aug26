/* The programs of others that sw.js takes over from one build to the next (SAME) are the same under the same name for ever (b260).
   Is one of them to be newer: give it a new file name, in index.html, in sw.js and here. Under the old name every device would keep the old one.
   Run: node tests/same.mjs */
import { createHash } from "node:crypto"; import { readFileSync } from "node:fs"; import { dirname, join } from "node:path"; import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), ".."), KNOWN = {
  "pdf.min.js": "5b5799e6f8c680663207ac5b42ee14eed2a406fa7af48f50c154f0c0b1566946",
  "pdf.worker.min.js": "feabdf309770ed24bba31a5467836cdc8cf639c705af27d52b585b041bb8527b",
  "pdf-lib.min.js": "0f9a5cad07941f0826586c94e089d89b918c46e5c17cf2d5a3c6f666e3bc694f"
};
let bad = 0; const eq = (l, c, d) => { if (!c) bad++; console.log((c ? "  ok   " : "  FAIL ") + l + (c || d === undefined ? "" : "   <- " + JSON.stringify(d))); };
const sw = readFileSync(join(root, "sw.js"), "utf8"), list = JSON.parse(/const SAME = (\[[^\]]*\])/.exec(sw)[1]).map(x => x.replace("./", "")), page = readFileSync(join(root, "index.html"), "utf8");
eq("the list in sw.js is the list here", list.slice().sort().join() === Object.keys(KNOWN).sort().join(), list);
for (const f of list) { const h = createHash("sha256").update(readFileSync(join(root, f))).digest("hex"); eq(f + " is what it always was (if it has to change: a new name)", h === KNOWN[f], h); eq(f + " is asked for by this name", page.includes(f)); }
console.log(bad ? "\n" + bad + " failed" : "\nall as it was"); process.exit(bad ? 1 : 0);
