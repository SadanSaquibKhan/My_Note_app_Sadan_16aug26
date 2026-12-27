// Run: node test.mjs   (writes into ./out)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "out");
fs.mkdirSync(out, { recursive: true });
const api = new Function(fs.readFileSync(path.join(here, "pdfwriter.js"), "utf8") +
  "\nreturn {pdfStart, pdfAddPage, pdfFinish};")();

// corners: top-left red, top-right green, bottom-left blue, bottom-right yellow
execFileSync("python3", ["-I", "-c", `
import sys
from PIL import Image, ImageDraw
for name,w,h,mode in [('a',1588,3000,'RGB'),('b',1588,2000,'RGB'),('g',1588,3000,'L')]:
    im=Image.new('RGB',(w,h),'white'); d=ImageDraw.Draw(im)
    for box,c in [((0,0,199,199),(255,0,0)),((w-200,0,w-1,199),(0,255,0)),((0,h-200,199,h-1),(0,0,255)),((w-200,h-200,w-1,h-1),(255,255,0))]:
        d.rectangle(box,fill=c)
    im.convert(mode).save(sys.argv[1]+'/'+name+'.jpg',quality=90)
`, out]);
const jpg = (n) => new Uint8Array(fs.readFileSync(path.join(out, n + ".jpg")));

const run = (str, x, y, size, w) => ({ str, x, y, size, w });
const pages = [
  { w: 794, h: 1500, jpeg: jpg("a"), jw: 1588, jh: 3000, title: "S2P1 (a) \\ b)(", text: [
    run("words of one run", 40, 120, 16, 210), run("needle", 500, 700, 24, 90),
    run("café naïve Åström", 40, 160, 16, 150), run("αβγ Δ Ω √ → ≤ ∫ α", 40, 200, 16, 180) ] },
  { w: 794, h: 1000, jpeg: jpg("b"), title: "हिन्दी Ω 😀", text: [
    run("हिन्दी में लिखा क्षत्रिय", 40, 120, 20, 220), run("smile 😀 𝔸 done", 40, 180, 20, 160),
    run("(paren) back\\slash", 40, 240, 16, 150),
    run("नमस्ते दुनिया, कैसे हैं आप", 40, 300, 20, 240), run("\u{1F468}\u200D\u{1F469}\u200D\u{1F467} ok\u2764\uFE0F क\u094D\u200Dष", 40, 360, 20, 200), run("needle", 100, 900, 16, 60) ] },
  { w: 794, h: 1500, jpeg: jpg("g"), title: "", text: [] },
];
const d = api.pdfStart({ title: "NB1 – नोट (x)\\", date: new Date() });
for (const p of pages) api.pdfAddPage(d, p);
fs.writeFileSync(path.join(out, "three.pdf"), Buffer.concat(api.pdfFinish(d)));

const a = jpg("a");
global.gc && gc();
const before = process.memoryUsage().rss, t0 = performance.now();
const big = api.pdfStart({ title: "big", date: new Date() });
for (let i = 0; i < 300; i++) {
  const text = [];
  for (let j = 0; j < 40; j++) text.push(run("line " + j + " of page " + i + " αβ हिन्दी", 40, 100 + j * 30, 16, 300));
  api.pdfAddPage(big, { w: 794, h: 1500, jpeg: a.slice(), title: "P" + (i + 1), text }); // a fresh copy, as the app would have
}
const chunks = api.pdfFinish(big);
const t1 = performance.now(), rss = process.memoryUsage().rss;
fs.writeFileSync(path.join(out, "big.pdf"), Buffer.concat(chunks));
console.log(`300 pages: ${(t1 - t0).toFixed(0)} ms, ${(big.len / 1e6).toFixed(1)} MB, RSS grew ${((rss - before) / 1e6).toFixed(0)} MB`);

fs.writeFileSync(path.join(out, "expect.json"), JSON.stringify(pages.map((p) => ({ w: p.w, h: p.h, title: p.title, text: p.text }))));
console.log(execFileSync("python3", [path.join(here, "check.py"), out], { encoding: "utf8" }));
