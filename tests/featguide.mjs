import fs from "fs";
const html = fs.readFileSync(process.argv[2], "utf8");

let bad = 0;
const eq = (l, c) => { console.log((c ? "  ok   " : "  FAIL ") + l); if (!c) bad++; };

/* catalog extract */
const cat = html.match(/var FEATURE_GUIDE = (\[[\s\S]*?\n  \]);/);
eq("FEATURE_GUIDE catalog is in the file", !!cat);

const paint = html.match(/function paintFeatGuide\(\)\{[\s\S]*?\n  \}/);
eq("paintFeatGuide exists", !!paint);

const open = html.match(/function openFeatGuide\(\)\{[\s\S]*?\n  \}/);
eq("openFeatGuide exists", !!open);

eq("Settings button is in the markup", /id="featGuideBtn"/.test(html));
eq("feature dialog is in the markup", /id="featDlg"/.test(html));
eq("dialog body is in the markup", /id="featBody"/.test(html));
eq("dialog close buttons exist", /id="featX"/.test(html) && /id="featClose"/.test(html));
eq("What can I do here? button is wired", /featGuideBtn"\)\.addEventListener\("click", openFeatGuide/.test(html));
eq("applyFeatHelp runs at boot", /wireSettings\(\); applyFeatHelp\(\);/.test(html));

/* b210: the wait used to restart whenever the nib wandered 14px, which a hovering
   pen always does, so the hint rarely came; it now runs while the nib stays over
   the same control. Shorter for the pen, a little longer for a mouse. b233: 380 and 600 ms, asked for again ("very concisely", on the tablet too). */
eq("hover delay is a short hold (380ms for the pen)", /setTimeout\(hintNow, e\.pointerType === "pen" \? 380 : 600\);/.test(html));
eq("hover uses the feature-guide index as fallback", /HELP_BY_ID\[el\.id\]/.test(html));
eq("hover ignores a touching nib (buttons !== 0, but for the side button in the air) and a finger", /if \(e\.pointerType === "touch"\) return;\s*var air = airButton\(e\);\s*if \(e\.buttons && !air\)\{ hidePenHelp\(\); return; \}/.test(html));

let guide = [];
if (cat) {
  try { guide = Function("return " + cat[1])(); }
  catch (e) { eq("FEATURE_GUIDE parses", false); console.log("    " + e.message); }
}
eq("FEATURE_GUIDE parses", Array.isArray(guide) && guide.length > 0);
eq("at least 6 groups", guide.length >= 6);

const groups = guide.map(g => g.group);
["Begin here", "Writing with the pen", "Changing what is there",
 "Pictures, PDFs and files", "Studying", "Pages and notebooks", "Your notes are safe"
].forEach(name => eq("group: " + name, groups.includes(name)));

const items = guide.flatMap(g => g.items || []);
/* 31 Dec 2026: every row has its small picture, and it exists */
const drawn = Object.keys(Function("return " + /var GUIDE_DRAW = (\{[\s\S]*?\n  \});/.exec(html)[1])());
eq("every row has a small picture that exists", items.every(it => it.icon && (it.icon[0] === "~" ? drawn.includes(it.icon.slice(1)) : html.includes("--i-" + it.icon + ":url("))));
eq("it speaks of what came since b210", ["nib", "Move pages", "Paper", "Record", "Room beside it", "Finger too", "Only read"].every(w => JSON.stringify(guide).includes(w)));
eq("and no longer of modes that nobody can choose", !/Auto|Immerse|Write mode/.test(JSON.stringify(guide)));
eq("at least 30 feature rows", items.length >= 30);

const ids = [];
items.forEach(it => {
  if (!it.name || !it.brief || !it.more) {
    eq("row has name + brief + more: " + (it && it.name), false);
  }
  if (it.brief && it.brief.length > 140) {
    eq("brief stays short: " + it.name + " (" + it.brief.length + ")", false);
  }
  if (it.more && it.more.length > 420) {
    eq("more stays concise: " + it.name + " (" + it.more.length + ")", false);
  }
  if (it.id) ids.push(it.id);
});
eq("every row has name, brief, more", items.every(it => it.name && it.brief && it.more));
eq("briefs stay under 140 chars", items.every(it => !it.brief || it.brief.length <= 140));
eq("details stay under 420 chars", items.every(it => !it.more || it.more.length <= 420));

ids.forEach(id => {
  const re = new RegExp('id="' + id + '"');
  eq("catalog id exists in markup: " + id, re.test(html));
});

const names = items.map(it => it.name.toLowerCase());
eq("covers lasso", names.some(n => n.includes("lasso")));
eq("covers hover", /Hold the pen just above a button/.test(html));
eq("covers side button", items.some(it => /button on the side of the pen/.test(it.more)));
eq("covers favourites", items.some(it => /favourite/i.test(it.brief + it.more)));
eq("covers shortcuts bar", items.some(it => /shortcuts bar/.test(it.brief + it.more)));
eq("covers undo", names.some(n => n.includes("undo")));
eq("covers crop", items.some(it => /crop/.test(it.more)));

eq("tap a row toggles .on", /classList\.contains\("on"\)/.test(paint ? paint[0] : ""));
eq("only one row open at a time", /querySelectorAll\("\.featrow"\)/.test(html));

if (bad) console.log("\n" + bad + " failed");
else console.log("\nok  feature guide + hover");
process.exitCode = bad ? 1 : 0;
