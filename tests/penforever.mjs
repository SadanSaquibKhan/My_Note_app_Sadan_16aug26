/* Old handwriting looks as it did when it was written, in every later build (b253; "think of everything that we may regret in future", 31 Dec 2026).

   A stroke is stored as points, never as a shape: what stands on the page is worked out anew each time. So a better pen, a rounder curve or another blue would change every page anybody has ever
   written, over the words and lines it was fitted to. Here fifteen strokes, one for each kind of pen and line there is, are drawn by the app's own code onto a sheet that only writes down what it is told.
   The numbers are compared with those of b253.

   RED? Then old pages would look different. That is almost never what is wanted. A new way of drawing is for NEW strokes: give those a field of their own (say `e: 2`), and leave everything that a
   stroke without the field goes through as it is. Only where a real fault is repaired: run with --write, and say in the log line of the build that old handwriting changes, and how much (it is printed).
   Run: node tests/penforever.mjs [index.html] [--write] */
import fs from "node:fs"; import { fileURLToPath } from "node:url"; import { write } from "./_penhand.mjs";
const at = process.argv.slice(2).find(a => !a.startsWith("--")), html = fs.readFileSync(at || new URL("../index.html", import.meta.url), "utf8"), kept = fileURLToPath(new URL("./penforever.json", import.meta.url));
let pass = 0, fail = 0; const eq = (name, ok, got) => { if (ok) pass++; else fail++; console.log((ok ? "  ok   " : "  FAIL ") + name + (ok || got === undefined ? "" : "   <- " + JSON.stringify(got).slice(0, 400))); };
const block = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b); if (i < 0 || j < i) throw new Error("not in the file: " + a); return html.slice(i, j); }, fn = name => { const m = html.match(new RegExp("\\n  function " + name + "\\([\\s\\S]*?\\n  \\}")) || html.match(new RegExp("\\n  function " + name + "\\(.*\\}\\n")); if (!m) throw new Error("not in the file: " + name); return m[0]; }, val = re => { const m = html.match(re); if (!m) throw new Error("not in the file: " + re); return m[0]; };
/* a sheet that writes down what it is told */
class Path2D { constructor(){ this.l = []; } moveTo(x, y){ this.l.push(x, y); } lineTo(x, y){ this.l.push(x, y); } closePath(){ this.l.push(-1); } addPath(p){ this.l.push(...p.l); } }
const sheet = () => { const l = [], keep = [], c = { globalAlpha: 1, fillStyle: "", strokeStyle: "", lineWidth: 1, lineCap: "butt", lineJoin: "miter", _px: 2, dash: [] }, say = (k, ...v) => l.push([k, ...v]);
  return Object.assign(c, { l, save(){ keep.push({ a: c.globalAlpha, d: c.dash }); }, restore(){ const k = keep.pop(); c.globalAlpha = k.a; c.dash = k.d; }, getTransform: () => ({ a: 2, b: 0 }), setLineDash(d){ c.dash = d; }, beginPath(){ c.p = []; }, moveTo(...v){ c.p.push(...v); }, lineTo(...v){ c.p.push(...v); }, bezierCurveTo(...v){ c.p.push(...v); },
    fill(p){ say("fill", c.fillStyle, c.globalAlpha, ...p.l); }, stroke(){ say("line", c.strokeStyle, c.globalAlpha, c.lineWidth, c.lineCap, c.lineJoin, ...c.dash, ...c.p); } }); };
const src = `var dark = false, document = { body: { classList: { contains: function(){ return dark; } } } }, outlines = null, cfg = CFG, tapeOpen = {};
  ${block("/* MG-02 pen geometry: begin */", "/* MG-02 pen geometry: end */")}
  ${val(/\n  var INK_HEX = \{[\s\S]*?\n  \};/)} ${val(/\n  var pressureA = .*|\n  var pressureB = .*/)} ${val(/\n  var CAL_AT = .*/)}
  ${["inkHex", "curveStrength", "strokePath", "brushAt", "oddPath", "tapeLook", "isDot", "drawStroke", "fillStroke"].map(fn).join("\n")}
  ${fn("penWidth")} ${fn("pressureRange")} var C = { penWidth: penWidth, pressureRange: pressureRange };
  return { draw: drawStroke, hex: INK_HEX, setDark: function(v){ dark = v; } };`;
const cfg = {}; let pen; try { pen = new Function("Path2D", "CFG", src)(Path2D, cfg); } catch (e) { console.log("  FAIL the pen can be taken out of the file   <- " + e.message); process.exit(1); }
/* the strokes: a written word, a curve, a dot, pressed lightly and hard */
const word = write("ab", { x: 100, y: 200, size: 40, seed: 3 }), one = Array.isArray(word) ? word[0] : word.strokes[0], hand = one.flatMap(q => Array.isArray(q) ? q.slice(0, 3) : [q.x, q.y, q.p]).map(v => Math.round(v * 100) / 100), curve = []; for (let i = 0; i <= 24; i++) curve.push(Math.round((300 + i * 9) * 100) / 100, Math.round((300 + 40 * Math.sin(i / 4)) * 100) / 100, Math.round((.15 + .8 * i / 24) * 100) / 100);
const S = (name, o) => [name, Object.assign({ id: "s_1", tool: "pen", colour: "ink", width: 1.35, pts: curve }, o)];
const strokes = [S("pen, handwriting", { pts: hand }), S("pen, light to hard"), S("a wide pen", { width: 6.5 }), S("a hairline", { width: .55, colour: "blue" }), S("a full stop", { pts: [200, 200, .1, 200.3, 200.2, .2] }), S("broad nib", { nib: "cal", width: 2.2 }), S("brush", { nib: "brush", width: 2.2, colour: "red" }), S("runs out", { dash: "taper", width: 2.2 }), S("dashes", { dash: "dash", width: 2.2, colour: "green" }), S("dots", { dash: "dot", width: 2.2, colour: "amber" }), S("see-through pen", { see: .4, colour: "violet" }), S("pencil", { tool: "pencil", width: 2.2 }), S("highlighter", { tool: "marker", width: 3.6, colour: "#ffd400" }), S("highlighter, round", { tool: "marker", nib: "round", see: .5, dash: "dash", width: 3.6 }), S("tape", { tool: "marker", nib: "tape", width: 6.5, colour: "#88aaff" })];
const look = () => { const o = { colours: pen.hex }; for (const [name, s] of strokes){ const c = sheet(); pen.draw(c, s, true); o[name] = c.l.map(l => l.map(v => typeof v === "number" ? Math.round(v * 20) / 20 : v)); } return o; };
const now = look(); if (process.argv.includes("--write") || !fs.existsSync(kept)) { fs.writeFileSync(kept, JSON.stringify(now).replace(/\],"/g, '],\n"') + "\n"); console.log("written: " + kept); }
const was = JSON.parse(fs.readFileSync(kept, "utf8"));
eq("the colours by name are what they were, light and dark", JSON.stringify(now.colours) === JSON.stringify(was.colours), now.colours);
/* a hair's breadth (0.05 of a unit) may come from another way of rounding */
const far = (a, b) => { if (!a || !b || a.length !== b.length) return "another number of parts"; let m = 0; for (let i = 0; i < a.length; i++){ if (a[i].length !== b[i].length) return "another number of points (" + b[i].length + ", now " + a[i].length + ")"; for (let k = 0; k < a[i].length; k++){ if (typeof a[i][k] !== typeof b[i][k] || (typeof a[i][k] === "string" && a[i][k] !== b[i][k])) return b[i][k] + " is now " + a[i][k]; if (typeof a[i][k] === "number") m = Math.max(m, Math.abs(a[i][k] - b[i][k])); } } return m; };
for (const [name] of strokes){ const d = far(now[name], was[name]); eq(name + ": drawn as it always was", typeof d === "number" && d <= .051, d); }
eq("(and they are strokes, not nothing: " + strokes.reduce((n, [k]) => n + now[k].reduce((a, l) => a + l.length, 0), 0) + " numbers)", strokes.every(([k]) => now[k].length && now[k][0].length > 12));
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
