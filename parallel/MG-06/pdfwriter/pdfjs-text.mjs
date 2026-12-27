// prints the text pdf.js reads from each page, as JSON (used by check.py)
import fs from "node:fs";
const m = await import("/opt/node-tools/node_modules/pdfjs-dist/legacy/build/pdf.mjs");
const doc = await m.getDocument({ data: new Uint8Array(fs.readFileSync(process.argv[2])), verbosity: 0 }).promise;
const out = [];
for (let i = 1; i <= doc.numPages; i++) {
  const t = await (await doc.getPage(i)).getTextContent({ disableNormalization: true });
  out.push(t.items.map((x) => x.str + (x.hasEOL ? "\n" : "")).join(""));
}
console.log(JSON.stringify(out));
