/* A page with 5,000 strokes: what the pen's own work asks of the strokes it has nothing to do with (the big reading, 30 Dec 2026).
   Counted, not timed, with the app's own functions taken out of index.html:
     a shape tidied under the nib copied the list of strokes once for each stroke (12.5 million places);
     the eraser for whole strokes asked every point of every stroke at every report of the pen;
     the pages of a notebook were put in order with every name read again at every comparison, 14 times in one frame of scrolling.
   And that the outcome is the same as when everything is asked. */
import fs from "fs";
const html = fs.readFileSync(process.argv[2] || "index.html", "utf8");
let bad = 0;
const eq = (l, c, d) => { console.log((c ? "  ok   " : "  FAIL ") + l + (c || d === undefined ? "" : "   <- " + JSON.stringify(d))); if (!c) bad++; };
/* a piece of the app, from its first words to the brace that closes it */
function piece(from){
  const a = html.indexOf(from); if (a < 0) throw new Error("not found: " + from);
  let i = html.indexOf("{", a), n = 0, q = "";
  for (; i < html.length; i++){
    const c = html[i], two = html.substr(i, 2);
    if (q){ if (c === "\\") i++; else if (c === q) q = ""; continue; }
    if (two === "/*"){ i = html.indexOf("*/", i) + 1; continue; }
    if (two === "//"){ i = html.indexOf("\n", i); continue; }
    if (c === '"' || c === "'"){ q = c; continue; }
    if (c === "{") n++; else if (c === "}" && !--n) return html.slice(a, i + 1);
  }
  throw new Error("no end: " + from);
}
let seed = 17; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const N = 5000, stroke = (k, n = 20) => { const x = 60 + (k % 50) * 14, y = 60 + Math.floor(k / 50) * 11, p = []; for (let i = 0; i < n; i++) p.push(x + i * .5 + rnd(), y + rnd() * 6, .5); return { id: "s" + k, tool: k % 9 ? "pen" : "marker", width: k % 9 ? 1.35 : 6.5, pts: p }; };
const page = () => Array.from({ length: N }, (_, k) => stroke(k, k % 31 ? 20 : 1));

const core = new Function(["applyOp", "lassoReplayStrokes", "distToSeg", "strokeHit", "inkBounds"].map(n => piece("  function " + n + "(")).join("\n") +
  "\nreturn { applyOp, distToSeg, strokeHit, inkBounds };")();

console.log("a shape takes the place of a drawing (swap):");
{
  const list = page(), op = { t: "swap", ss: [{ s: list[2500], to: [stroke(90001)] }] }, was = Array.prototype.concat; let copied = 0;
  Array.prototype.concat = function(){ const r = was.apply(this, arguments); copied += r.length; return r; };
  let out; try { out = core.applyOp(list, op); } finally { Array.prototype.concat = was; }
  eq("the list is copied about once, not once for each stroke", copied <= 3 * N, copied);
  eq("the new one lies in the old one's place", out.length === N && out[2500].id === "s90001" && out[2499] === list[2499] && out[2501] === list[2501]);
  let same = true;
  for (let r = 0; r < 200; r++){
    const l = Array.from({ length: Math.floor(rnd() * 30) }, (_, k) => stroke(k, 2)), ss = l.filter(() => rnd() < .3).map((s, i) => ({ i, s, to: rnd() < .1 ? undefined : Array.from({ length: Math.floor(rnd() * 4) }, (_, k) => stroke(1000 + i * 10 + k, 2)) }));
    const want = []; l.forEach(s => { const x = ss.find(x => x.s === s); want.push(...(x ? x.to || [] : [s])); });
    const got = core.applyOp(l, { t: "swap", ss }); if (got.length !== want.length || got.some((s, i) => s !== want[i])) same = false;
  }
  eq("200 lists at random, none, one or several in the place of one: as it should be", same);
}

const frames = `var asked = { hits: 0, frames: 0 }, C = Object.assign({}, core, { strokeHit: function(s, x, y, r){ asked.hits++; return core.strokeHit(s, x, y, r); }, inkBounds: function(l){ asked.frames++; return core.inkBounds(l); } });
  var boundsCache = new WeakMap();\n` + piece("  function boundsOf(") + "\n";

console.log("the eraser for whole strokes:");
{
  const S = { name: "practice", strokes: page(), drawing: { removed: [] }, markGone(){}, queueRedraw(){} };
  const app = new Function("core", "S", "ink", "eraseRadius", "eraseTakes", "takeGuests", "cutAt", frames + piece("    S.eraseAt = function(") + ";\nreturn { asked, boundsOf };")(core, S, { eraseMode: "stroke" }, () => 22, () => true, () => {}, () => {});
  S.strokes.forEach(app.boundsOf);                          /* the page has been drawn: that is where the frames come from */
  app.asked.hits = 0; for (let i = 0; i < 40; i++) S.eraseAt(300 + i * 2, 4000);
  eq("40 reports beside the writing: no stroke is looked at point by point", app.asked.hits === 0, app.asked.hits);
  app.asked.hits = 0; S.eraseAt(300, 500); eq("in the middle of it: only those close by", app.asked.hits > 0 && app.asked.hits < N / 20, app.asked.hits);
  let same = true, gone = 0;
  for (let r = 0; r < 300; r++){
    const x = rnd() * 900, y = rnd() * 1250, want = S.strokes.filter(s => !core.strokeHit(s, x, y, 22)); gone += S.strokes.length - want.length; S.eraseAt(x, y);
    if (S.strokes.length !== want.length || S.strokes.some((s, i) => s !== want[i])) same = false;
    if (S.strokes.length < 1500) S.strokes = page();
  }
  eq("300 places at random: exactly those go that the old way took", same && gone > 1000, gone);
}

console.log("the pages of a long notebook in their order:");
{
  let read = 0; const list = Array.from({ length: 300 }, (_, k) => ({ id: "n" + k, title: "S" + (1 + k % 4) + "P" + (300 - k) + (k % 7 ? "" : "w" + k % 3), createdAt: 1000 + k * 7 % 300 }));
  list[17].title = "Loop filter"; list[40].title = "p9"; list[41].title = "p10"; list[42].conflictOf = "n12"; list[42].title = "from the tablet"; list[43].title = ""; list[44].title = null;
  const make = body => new Function("count", piece("  function splitSeries(").replace("{", "{ count();") + "\n" + body + "\nreturn sortPages;")(() => { read++; });
  const now = piece("  function sortPages("), sort = make(now), out = sort(list);
  eq("each name is read once or twice, not at every comparison", read <= 600, read);
  /* the order before this change: the same rules, with the names read at every comparison */
  const old = make(now.replace(/keys\.get\((a|b)\)/g, "keyFor($1)")); let same = true;
  for (let r = 0; r < 100; r++){ const l = list.slice().sort(() => rnd() - .5), x = sort(l), y = old(l); if (x.length !== 300 || x.some((n, i) => n !== y[i])) same = false; }
  eq("100 times shuffled: the same order as before", same);
  const names = out.map(n => n.title); eq("P9 before P10, a page without a number last, a copy beside its original", names.indexOf("p9") + 1 === names.indexOf("p10") && out.indexOf(list[42]) === out.indexOf(list[12]) + 1 && out.indexOf(list[17]) > 295, [names.indexOf("p9"), names.indexOf("p10"), out.indexOf(list[17])]);
}
console.log("\n" + (bad ? bad + " failed" : "all passed")); process.exitCode = bad ? 1 : 0;
