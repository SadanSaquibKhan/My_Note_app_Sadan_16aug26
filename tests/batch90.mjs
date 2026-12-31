/* Regression for b61–b90 ships. */
import fs from "fs";
const html = fs.readFileSync(process.argv[2], "utf8");
let bad = 0;
const eq = (l, c) => { console.log((c ? "  ok   " : "  FAIL ") + l); if (!c) bad++; };
const has = re => re.test(html);

eq("deselect then innerHTML", has(/deselectImage\(\);\s*\n      \$\("body"\)\.innerHTML/));
eq("lasso count names pictures", has(/pictures/));
eq("Esc drops lasso", has(/lassoHas\(\)\)\{\s*\n      lassoClear/) || has(/if \(typeof lassoHas === "function" && lassoHas\(\)\)/));
/* a touch that draws next to nothing is not a catch: it is let go without a word and nothing is taken hold of */
{
  const fn = (html.match(/\n  function lassoFinish\(S, poly\)\{[\s\S]*?\n  \}/) || [""])[0];
  const taken = poly => {
    let cleared = 0, looked = false;
    const S = { name: "sheet", get strokes(){ looked = true; return []; } };
    const C = { polyBounds: p => ({ minX: Math.min(...p.map(q => q[0])), maxX: Math.max(...p.map(q => q[0])),
                                    minY: Math.min(...p.map(q => q[1])), maxY: Math.max(...p.map(q => q[1])) }), strokeInPoly: () => false };
    try {
      new Function("lasso", "lassoHas", "lassoClear", "C", "lassoFull", fn + "\nreturn lassoFinish;")({}, () => false, () => { cleared++; }, C, () => false)(S, poly);
    } catch (e) {}                                  /* a catch that goes on needs the whole app */
    return { cleared, looked };
  };
  const dot = taken([[100,100],[104,100],[104,105],[100,105]]), box = taken([[100,100],[160,100],[160,150],[100,150]]);
  eq("tiny lasso dropped", !!fn && dot.cleared === 1 && !dot.looked && box.looked);
}
eq("Find Enter", has(/stepFind\(e\.shiftKey \? -1 : 1\)/));
eq("lock settings", has(/id="setLockList"/) && has(/id="setLockSec"/));
eq("convert to text copies words", has(/Typed words copied out/));
eq("peek maths rendered", has(/renderMath\(\$\("prevPeekBody"\)\)/));
eq("paste disabled when empty", has(/lassoPaste\"\)\.disabled/));
eq("collapse write applies at once", has(/ink\.hideLists = cfg\.collapseOnWrite/));
eq("big delete asks", has(/Delete " \+ n \+ " things/));
eq("empty title restored", has(/\$\("noteTitle"\)\.value = state\.note\.title/));
/* Find marks words inside the text nodes of whichever is being written on (page or sheet), never by rewriting its markup */
{
  const fn = (html.match(/\n  function runFindMarks\(\)\{[\s\S]*?\n  \}/) || [""])[0];
  eq("find walks text nodes", /var host = activeTextHost\(\);\s*var walker = document\.createTreeWalker\(host, NodeFilter\.SHOW_TEXT/.test(fn) && !/innerHTML/.test(fn));
}
eq("star hint", has(/Starred\. It appears in Starred/));
eq("Esc ends crop", has(/crop\.on && typeof endCrop/));
eq("print hides edgestack", has(/\.edgestack, \.edgetab, \.hovernib/));
eq("elClip persisted", has(/C\.setMeta\("elClip"/));
/* "page tag names section" was taken out: the page tag is gone, the two scroll chips (RULES.md) took its place. */
eq("Delete key lasso", has(/e\.key === "Delete" \|\| e\.key === "Backspace"/));
eq("lasso Ctrl+C", has(/\$\("lassoCopy"\)\.click\(\)/));
eq("hold Box for contain", has(/lassoShapeHold/));
eq("lasso follows scroll", has(/placeLassoPop\(\)/));
eq("hint is null-safe", has(/if \(!h\) return;/));

process.exitCode = bad ? 1 : 0;
if (bad) console.log(bad + " failed");
else console.log("batch 61–90 ok");
