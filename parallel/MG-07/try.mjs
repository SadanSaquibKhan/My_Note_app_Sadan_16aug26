import { inkPng } from "./inkpng.mjs"; import { write } from "../../tests/_penhand.mjs"; import fs from "node:fs";
const lines = ["shot noise is random light", "gain of the first stage", "use a large resistor here", "check this with the lamp off", "the answer was forty two"]; const strokes = [];
lines.forEach((t, i) => write(t, { x: 60, y: 120 + i * 55, xh: 15, seed: 7 + i, joined: true, wobble: .05 }).forEach(s => strokes.push({ width: 2.2, pts: s.flatMap(q => [q.x, q.y, .5]) })));
const n = strokes.reduce((a, s) => a + s.pts.length / 3, 0); let many = []; for (let k = 0; k < 4; k++) many = many.concat(strokes.map(s => ({ width: s.width, pts: s.pts.map((v, i) => i % 3 === 1 ? v + k * 250 : v) })));
await inkPng(strokes); const c0 = process.cpuUsage(); const t0 = performance.now(); const b = await inkPng(many); const c = process.cpuUsage(c0);
fs.writeFileSync("page.png", b); console.log("a full page:", many.length, "strokes,", n * 4, "points ->", b.length, "bytes, CPU", ((c.user + c.system) / 1000).toFixed(1), "ms, wall", (performance.now() - t0).toFixed(1), "ms (another job is running on this machine)");
