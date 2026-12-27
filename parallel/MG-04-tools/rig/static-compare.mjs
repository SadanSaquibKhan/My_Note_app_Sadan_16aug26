// node static-compare.mjs old.json new.json
import fs from "node:fs";
const [a, b] = process.argv.slice(2).map(p => JSON.parse(fs.readFileSync(p, "utf8")).files);
let n = 0;
for (const name of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
  const o = a[name], w = b[name];
  if (o && w && o.ok === w.ok && o.fail === w.fail && o.exit === w.exit) continue;
  n++;
  const s = f => f ? `ok ${f.ok} FAIL ${f.fail} exit ${f.exit}` : "(absent)";
  console.log(`${name}: ${s(o)} -> ${s(w)}`);
  const left = [...(o?.failLines || [])];
  for (const l of w?.failLines || []) {
    const i = left.indexOf(l);
    if (i >= 0) left.splice(i, 1); else console.log("    new: " + l);
  }
}
console.log(n ? `${n} file(s) differ` : "no differences");
