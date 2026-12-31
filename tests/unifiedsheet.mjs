/* b187 — rough working and short notes become one sheet with two names.

   They were already the same underneath: a real page in a drawer. But a short
   note opened by navigating away from the page you were summarising, which took
   the very thing you were writing about off the screen, while rough working
   opened over it in a sheet. Two mechanisms for one idea.

   One sheet now. The kind decides two things and nothing else (b212): the colour
   of its paper, and which pages it lists. Both come up from the bottom: a short
   note that came down from the top lay over the tabs and every tool.

   Both list EVERY page of their kind in the notebook, ordered by the pages they
   are about — so a short note written on P2 about pages 2 to 4 and another
   written on P5 about 5 to 8 are one run, and scrolling back from the second
   reaches the first; and one page's rough working is followed by the next
   page's. (Behaviour: sheetrun-browser.mjs.) */

import fs from "fs";
const html = fs.readFileSync(process.argv[2] || "index.html", "utf8");
let bad = 0;
const eq = (l, c) => { console.log((c ? "  ok   " : "  FAIL ") + l); if (!c) bad++; };

console.log("one sheet, and the kind decides the rest:");
eq("the sheet knows which kind it is holding", /prac\.kind = kind; prac\.nbId = nbId;/.test(html));
eq("both kinds come up from the bottom", /setAttribute\("data-dock", "bottom"\)/.test(html) && !/\.pracsheet\[data-dock="top"\]/.test(html));
eq("and leave downward",
   /\.pracsheet\.off\{transform:translateY\(110%\)/.test(html));
eq("each kind writes on its own paper",
   /\.pracsheet\[data-kind="summary"\] \.paper\.prac\{--field:var\(--ground-short\)\}/.test(html) &&
   /\.paper\.prac\{--field:var\(--ground-work\)\}/.test(html));
eq("the two names at its top say which it is, and change it", /id="pracKindWork"/.test(html) && /id="pracKindSum"/.test(html));

console.log("which pages a sheet lists is the whole difference:");
eq("there is one resolver for it: each kind's whole run in the notebook",
   /function sheetRun\(kind, nbId\)\{\s*\n\s*return kind === "summary" \? C\.summaryRun\(nbId\) : C\.workingRun\(nbId\);/.test(html));
/* the real function, run on a made-up notebook */
{
  const src = (html.match(/  function coverSpans\(run, order\)\{[\s\S]*?\n  \}/) || [""])[0];
  const coverSpans = new Function(src + "; return coverSpans;")();
  const c = (...ids) => ({ covers: ids.map(id => ({ noteId: id })) }), order = ["p1","p2","p3","p4","p5","p6","p7","p8","p9"];
  const got = coverSpans([c("p3"), c("p6"), c("p6"), c("gone"), c("p9", "p2")], order).map(s => s && [s.from, s.to, s.open]);
  eq("a short note stands for the pages up to where the next one was started: 3 to 5, then 6 on",
     JSON.stringify(coverSpans([c("p3"), c("p6")], order).map(s => [s.from, s.to, s.open])) === "[[2,4,false],[5,5,true]]");
  eq("two started on the same page stand for the same pages; one whose pages are gone, for none",
     JSON.stringify(got) === "[[2,4,false],[5,5,true],[5,5,true],null,[1,1,false]]");
  eq("the last one stands for every page it names", JSON.stringify(coverSpans([c("p5", "p8")], order).map(s => [s.from, s.to, s.open])) === "[[4,7,true]]");
}
eq("a working page whose own page is gone goes to the end, not nowhere",
   /function workingRun\(notebookId\)[\s\S]{0,1200}if \(ra == null\) ra = Infinity;/.test(html));

console.log("the run is ordered by what each note covers:");
eq("there is a run", /function summaryRun\(notebookId\)\{/.test(html));
const run = (html.match(/function summaryRun\(notebookId\)\{[\s\S]*?\n  \}/) || [""])[0];
eq("ordered by the first page each one covers", /firstCovered/.test(run));
/* Reading the order out of a title only holds while every page is auto-named.
   Rename one page and the sheets sort by a number that means nothing. */
eq("using the notebook's real page order, not anything in a title",
   /notesBySection\(ordinaryPages\(here, secs\), secs\)/.test(run) && !/splitSecPage/.test(run));
eq("a note covering nothing still here goes last, not first",
   /if \(fa == null\) return 1;/.test(run) && /if \(fb == null\) return -1;/.test(run));

/* Reference: the ordering the run has to produce. */
const rank = { p2: 1, p5: 4 };
const notes = [
  { id: "late",  covers: [{ noteId: "p5" }] },
  { id: "early", covers: [{ noteId: "p2" }] },
  { id: "orphan", covers: [{ noteId: "gone" }], createdAt: 1 }
];
const first = x => {
  let best = null;
  (x.covers || []).forEach(c => {
    if (rank[c.noteId] == null) return;
    if (best == null || rank[c.noteId] < best) best = rank[c.noteId];
  });
  return best;
};
notes.sort((a, b) => {
  const fa = first(a), fb = first(b);
  if (fa == null && fb == null) return (a.createdAt||0) - (b.createdAt||0);
  if (fa == null) return 1;
  if (fb == null) return -1;
  return fa - fb;
});
eq("earlier pages first, orphan last", notes.map(n => n.id).join(",") === "early,late,orphan");

console.log("opening one does not take you off the page you are summarising:");
eq("Sum up opens the sheet rather than navigating",
   /function openSummaryAt\(noteId\)\{ return openSheet\("summary", noteId\); \}/.test(html));
eq("and opens the run at the note that covers this page", /function sheetBest\(\)\{/.test(html) && /if \(at < 0\) at = sheetBest\(\);/.test(html));
eq("a second one is never started just by asking to see them", /if \(list\.length\) return openSummaryAt\(null\);/.test(html));

console.log("every way in says which kind it wants:");
/* prac.kind is remembered between opens so turning pages inside a sheet stays
   in that sheet — which meant a button that did not say inherited whatever was
   last open, and Practice after reading a short note opened another short note. */
eq("the Practice button asks for working", /openPractice\(null, "working"\)\.then/.test(html));
eq("the badge asks for working", /else openPractice\(null, "working"\);/.test(html));
eq("opening by id works the kind out from the record itself",
   /openSheet\(rec\.worksFor \? "working" : "summary", id\)/.test(html));

console.log("adding a page adds the right kind of page:");
eq("there is one way to add one", /function addSheetPage\(\)\{/.test(html));
const add = (html.match(/function addSheetPage\(\)\{[\s\S]*?\n  \}/) || [""])[0];
eq("a short note gets another short note", /C\.createSummaryFor\(parent\.worksFor \|\| parent\.id, null\)/.test(add));
eq("a working sheet gets another working page", /C\.addPracticePage\(parent\.id\)/.test(add));
eq("and it lands on the page it just made",
   /return openSheet\(kind, made && made\.id\);/.test(add));

console.log("the markers differ by colour, because they behave the same:");
eq("a marker carries its kind", /el\.setAttribute\("data-kind", kind \|\| "working"\);/.test(html));
eq("and is coloured by it",
   /span\.pracpin\[data-kind="working"\]\{color:/.test(html) &&
   /span\.pracpin\[data-kind="summary"\]\{color:/.test(html));

console.log("a short note is not named like a working sheet:");
/* S2P3w1 says exactly what a working sheet is for. For a note written about
   pages 2 to 4 it was a lie — it read S1P5w2. */
eq("it is named as a short note", /"Short note " \+ \(i \+ 1\)/.test(html));
{
  const fn = (html.match(/\n  function sheetAbout\(rec\)\{[\s\S]*?\n  \}/) || [""])[0];
  const order = [{ id: "a" }, { id: "b", bookmark: "Ray_optics" }, { id: "c" }, { id: "d" }];
  let about = null;
  if (fn) about = new Function("prac", "sheetMap", "C", "spanWords", "mainPage", fn + "\nreturn sheetAbout;")(
    { pages: [{ id: "s1" }] }, () => ({ order, spans: [{ from: 1, to: 2, at: [1, 2] }] }), {}, (f, t) => f.id + "-" + t.id, () => null)({ id: "s1" });
  eq("and says which pages it is about",
     !!about && about.words === "for b-c" && about.home.id === "b" && about.has("c") && !about.has("d") && about.topics.join() === "Ray optics" &&
     /about\.words \? "" : "  \\u00B7  " \+ about\.words/.test(html));
}
eq("the way there is the header itself, and the sheet stays open",
   /el\.classList\.add\(on \? "here" : "goback"\);/.test(html) && /pushBackTrail\(\);\s*\n\s*mainTo\(about\.home\.id\);/.test(html));

process.exitCode = bad ? 1 : 0;
