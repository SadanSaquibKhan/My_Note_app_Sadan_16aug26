/* b44: three-column panels, sec0, barrel hold that does not flash off,
   scroll does not steal pictures, rough working uses the same ruling. */
import fs from "fs";
const html = fs.readFileSync(process.argv[2], "utf8");

let bad = 0;
const eq = (l, c) => { console.log((c ? "  ok   " : "  FAIL ") + l); if (!c) bad++; };
const has = re => re.test(html);

console.log("three columns when the side panel is on:");
eq("notebooks / sections / pages panes exist",
   has(/id="railPane"/) && has(/id="secPane"/) && has(/id="listPane"/));
eq("each column has a collapse button", has(/id="railTog"/) && has(/id="secTog"/));
eq("collapsed column is a 42px strip", has(/body\.railmin \.rail\{flex:0 0 42px/));
eq("default: notebooks collapsed, sections open",
   has(/railMin: true/) && has(/secMin: false/));

/* b210: run the real functions rather than matching their wording */
function fnSrc(name){
  const m = html.match(new RegExp("\\n  function " + name + "\\([^\\n]*\\}(?=\\n)|\\n  function " + name + "\\([\\s\\S]*?\\n  \\}"));
  if (!m) eq("could extract " + name, false);
  return m ? m[0] : "";
}
function between(re, what){
  const m = html.match(re);
  if (!m) eq("could extract " + what, false);
  return m ? m[0] : "";
}

console.log("sec0 and auto names:");
/* The default section is now called Sec1 (it was sec0). What must hold: a
   notebook with none gets one, and no page is left unfiled. */
{
  const made = [], notes = [{ id: "n1", sectionId: null }];
  const sync = v => ({ then: f => { const r = f ? f(v) : v; return r && r.then ? r : sync(r); } });
  new Function("sectionsIn", "createSection", "notesIn", "drawerSectionIds", "isDrawerPage", "touch", "modifyAll", "Promise",
    fnSrc("ensureDefaultSection") + "\nreturn ensureDefaultSection;")(
    () => sync([]),
    (nb, name, colour, extra) => { const s = { id: "s1", name, isDefault: !!(extra && extra.isDefault) }; made.push(s); return sync(s); },
    () => sync(notes), () => ({}), () => false, x => x, jobs => { jobs.forEach(j => j[2](notes.find(n => n.id === j[1]))); return sync(); },
    { resolve: sync, all: () => sync([]) })("nb");
  eq("ensureDefaultSection makes a default section", made.length === 1 && made[0].isDefault && made[0].name === "Sec1");
  eq("unfiled pages are moved into the default section", notes[0].sectionId === "s1");
}
eq("sec0 cannot be deleted", has(/The first section cannot be deleted/));
{
  const suggest = list => {
    let out;
    new Function("sectionsIn", "ordinarySections",
      fnSrc("sectionNumber") + fnSrc("suggestSectionName") + "\nreturn suggestSectionName;")(
      () => ({ then: f => { out = f(list); } }), l => l)("nb");
    return out;
  };
  eq("with only the default section, the next one offered is Sec2",
     suggest([{ name: "Sec1", isDefault: true }]) === "Sec2" && suggest([{ name: "sec0", isDefault: true }]) === "Sec2");
  eq("after Sec1 and Sec2 comes Sec3", suggest([{ name: "Sec1", isDefault: true }, { name: "Sec2" }]) === "Sec3");
}

/* extract nextSeriesName and prove sec1 → sec2 */
const split = html.match(/function splitSeries\(name\)\{[\s\S]*?\n  \}/);
const series = html.match(/function seriesName\(stem, num, pad\)\{[\s\S]*?\n  \}/);
const next = html.match(/function nextSeriesName\(names, fallback\)\{[\s\S]*?\n  \}/);
if (split && series && next){
  const rest = html.slice(html.indexOf(next[0]) + next[0].length);
  const restFn = rest.match(/^[\s\S]*?\n    return /);
  /* nextSeriesName continues past one closing brace — pull until the next function */
  const nextFull = html.match(/function nextSeriesName\(names, fallback\)\{[\s\S]*?\n    return [^\n]+;\n  \}/);
  if (nextFull){
    const mk = new Function(split[0] + "\n" + series[0] + "\n" + nextFull[0] +
      "\nreturn { nextSeriesName };");
    const N = mk();
    console.log("auto-name of sections:");
    eq("empty list → sec1", N.nextSeriesName([], "sec1") === "sec1");
    eq("sec0 only → sec1", N.nextSeriesName(["sec0"], "sec1") === "sec1");
    eq("sec0+sec1 → sec2", N.nextSeriesName(["sec0","sec1"], "sec1") === "sec2");
  } else {
    eq("could extract nextSeriesName", false);
  }
}

/* Simulate the latch: a Samsung-style one-shot button=2 then buttons=0
   must leave the eraser ON. A real held bit (3+ downs) then clear turns it OFF. */
{
  const src = html.match(/function eraserButtonDown\(e\)\{[\s\S]*?\n  \}/);
  if (!src) { eq("could extract eraserButtonDown", false); }
  else {
    const F = new Function(src[0] + "; return eraserButtonDown;");
    const down = F();
    const latch = { n: 0, on: false };
    function feed(e){
      const d = down(e);
      if (d){ latch.n += 1; latch.on = true; }
      else if (latch.on && latch.n >= 3){ latch.n = 0; latch.on = false; }
    }
    console.log("S Pen sequences, simulated:");
    latch.n = 0; latch.on = false;
    feed({ pointerType:"pen", buttons:2, button:2 });
    feed({ pointerType:"pen", buttons:0, button:-1 });
    feed({ pointerType:"pen", buttons:0, button:-1 });
    eq("Samsung one-shot press stays ON", latch.on === true);

    latch.n = 0; latch.on = false;
    feed({ pointerType:"pen", buttons:4, button:1 });
    feed({ pointerType:"pen", buttons:4, button:-1 });
    feed({ pointerType:"pen", buttons:4, button:-1 });
    feed({ pointerType:"pen", buttons:1, button:-1 });
    eq("sustained middle-button then clear turns OFF", latch.on === false);

    /* b125 split "is the button down" from "is this end erasing". A lasting
       erase state (the renamed pointer, or bit 32) must NOT answer the
       every-event question, or each nib-down reads as another press — that was
       the "press it then touch the screen and it changes back" bug. Entering
       that state is the press, counted once. penbutton.mjs owns this area now
       and simulates it properly in both directions. */
    latch.n = 0; latch.on = false;
    feed({ pointerType:"eraser", buttons:1, button:0 });
    eq("a nib-down that merely calls itself an eraser is not a press",
       latch.on === false);

    latch.n = 0; latch.on = false;
    feed({ pointerType:"mouse", buttons:2, button:2 });
    eq("button 2 on a non-pen still counts as down", down({ pointerType:"mouse", buttons:2, button:2 }) === true);
  }
}

console.log("S Pen button: ten doors, no flash-off:");
eq("1 bits 2/4 are the button; 32 is erase mode, handled as a state",
   has(/if \(b & 2\)/) && has(/if \(b & 4\)/) &&
   has(/function penInEraseMode\(e\)\{/) && has(/& 32\)/));
eq("2 pointerType eraser", has(/e\.pointerType === "eraser"/));
eq("3 coalesced events scanned", has(/e\.getCoalescedEvents/));
eq("4 pointerrawupdate listened", has(/"pointerrawupdate"/));
eq("5 auxclick", has(/window\.addEventListener\("auxclick"/));
eq("6 mouseup releases if it really reports the button", has(/document\.addEventListener\("mouseup"/));
eq("7 keydown ContextMenu / Unidentified", has(/k === "ContextMenu"/));
/* Doors 8 and 9: run the real handlers and count the presses they make */
{
  const handler = (re, what) => between(re, what).replace(/^[^,]*?, function/, "(function").replace(/\}(, true)?\);$/, "})");
  const run = (code, env) => {
    let n = 0; const e = { button: 2, preventDefault(){} };
    const all = Object.assign({ lastPointerKind: "pen", cfg: {}, penDown: 0, lastContactEnd: 0, penHold: {},
      looksLikeLongPress: () => false, barrelPressToggle: () => { n++; }, holdEraseFired(){},
      $: () => ({ hidden: true }) }, env);
    new Function(...Object.keys(all), "return " + code)(...Object.values(all))(e);
    return n;
  };
  /* one handler for the page and for a working sheet */
  const menu = "(" + fnSrc("ownMenu") + ")";
  eq("8 the page and the working sheet both listen for the menu",
     has(/\$\("paper"\)\.addEventListener\("contextmenu", ownMenu\);/) && has(/\$\("pracPaper"\)\.addEventListener\("contextmenu", ownMenu\);/));
  eq("8 contextmenu from the pen button still counts as a press", run(menu, {}) === 1);
  eq("8 ...but not the one Android raises just after a lift", run(menu, { lastContactEnd: Date.now() }) === 0);
  const down = handler(/document\.addEventListener\("mousedown", function\(e\)\{\n    if \(e\.button !== 2\)[\s\S]*?\}, true\);/, "mousedown");
  eq("9 mousedown button 2 still counts as a press", run(down, {}) === 1);
  eq("9 ...and a real mouse right-click does not", run(down, { lastPointerKind: "mouse" }) === 0);
}
/* Door 10. The old bug: the eraser flashed on and straight off again, because
   the button bit going back to zero was read as "release". Since b211 there are
   two ways (RULES.md, "The S Pen side button"): held, the eraser lasts as long
   as the button and a touch keeps what it began as; "press on, press off"
   counts the press and ignores the release. */
{
  const block = between(/var barrel = \{ armed[\s\S]*?(?=\n  \/\* Listened for on the document)/, "barrel block");
  const gate = between(/function eraserOn\(why, quiet\)\{[\s\S]*?var eraserPressAt = 0;[\s\S]*?\n    return true;\n  \}/, "eraser gate");
  const rig = mode => {
    let now = 10000, timers = [];
    const ink = { tool: "pen", surfaces: {} };
    const env = { Date: { now: () => now }, cfg: { penBtnMode: mode }, ink, btn: {}, btnSpring: {}, springErase: {}, eraserReturn: null,
      penSeen: {}, penDown: 0, pb: {}, penTouch: { id: null }, penReport: () => {}, paintPenReport: () => {}, paintInkTools: () => {}, hint: () => {},
      setTimeout: f => { timers.push(f); return timers.length; }, clearTimeout: i => { if (i) timers[i - 1] = null; } };
    const apply = new Function(...Object.keys(env),
      fnSrc("eraserButtonDown") + fnSrc("penInEraseMode") + fnSrc("isPenType") + fnSrc("airButton") + "\n" + gate + "\n" + block + "\nreturn applyPenButton;")(...Object.values(env));
    return { ink, feed(type, buttons, button, pressure){
      apply({ type, pointerType: "pen", buttons, button, pressure }); now += 1000;
      const due = timers; timers = []; due.forEach(f => f && f());
    } };
  };
  const held = rig();
  held.feed("pointerdown", 3, 0, 0.5);
  eq("10 held: landing with the button down erases", held.ink.tool === "eraser");
  held.feed("pointermove", 1, -1, 0.5);
  eq("10 held: the button let go halfway through a rub leaves the eraser under the nib", held.ink.tool === "eraser");
  held.feed("pointerup", 0, 0, 0);
  eq("10 held: the lift itself changes nothing", held.ink.tool === "eraser");
  held.feed("pointermove", 0, -1, 0);
  eq("10 held: seen in the air without the button, the pen is back", held.ink.tool === "pen");

  const toggle = rig("toggle");
  toggle.feed("pointerdown", 3, 0, 0.5);
  eq("10 press on, press off: a press with the nib down turns the eraser on", toggle.ink.tool === "eraser");
  toggle.feed("pointermove", 1, -1, 0.5);
  toggle.feed("pointerup", 0, 0, 0);
  toggle.feed("pointermove", 0, -1, 0);
  eq("10 press on, press off: a single bit-then-zero does NOT release", toggle.ink.tool === "eraser");
}
eq("lifting the nib does NOT turn the latch off",
   has(/if \(btnSpring\.holdMode\) btnEraseOff\(\);/));

console.log("scroll does not pick up a picture:");
eq("unselected picture allows vertical pan",
   has(/#body figure\.imgblock, #pracText figure\.imgblock\{touch-action:pan-y\}/));
eq("selected picture takes the pointer",
   has(/#body figure\.imgblock\.on, #pracText figure\.imgblock\.on\{touch-action:none/));
eq("a finger on an unselected picture waits",
   has(/if \(e\.pointerType === "touch" && !fig\.classList\.contains\("on"\)\)/));
eq("a vertical move cancels the pick",
   has(/if \(Math\.abs\(pdy\) >= Math\.abs\(pdx\)\)\{ imgPend = null; return; \}/));
eq("only a tap with no move selects",
   has(/if \(Math\.abs\(e\.clientX - pend\.x\) \+ Math\.abs\(e\.clientY - pend\.y\) < 10\)/));

console.log("rough working is a real page:");
{
  const classes = { paper: new Set(["tpl-lined"]), pracPaper: new Set(["tpl-lined"]) };
  const $ = id => classes[id] && { classList: { add: c => classes[id].add(c), remove: c => classes[id].delete(c), contains: c => classes[id].has(c) } };
  new Function("$", "C", fnSrc("applyTemplate") + "\nreturn applyTemplate;")($, { TEMPLATES: ["blank", "lined", "grid"] })("grid");
  eq("it uses the same ruling as the note",
     [...classes.pracPaper].join() === "tpl-grid" && [...classes.paper].join() === "tpl-grid" &&
     has(/id="pracPaper">\s*<div class="pracrun"[^>]*>\s*<div class="sheet prac"/) && has(/\.tpl-grid \.sheet\b/));
}
eq("pictures can be pasted onto it",
   has(/\$\("pracText"\)\.addEventListener\("paste"/));
eq("insertImageFile writes into whichever host is active",
   has(/function activeTextHost\(\)/));
eq("hydrateImages looks in both hosts",
   has(/#body figure\.imgblock, #pracText figure\.imgblock/));

console.log("first scroll into a neighbour is pre-sized:");
/* The height is now the sheet plus what you added on purpose (pageExtra); it
   no longer follows ink depth. The old bug: a page grew under you on arrival. */
{
  const disk = {};
  const api = new Function("C", "state", "pageFloorPx", "growForInk", "hint",
    "var pageExtra = {}, pageTall = {};" + fnSrc("pageHeightOf") + fnSrc("savePageExtra") + fnSrc("addPageHalf") +
    "\nreturn { pageHeightOf, addPageHalf };")(
    { setMeta: (k, v) => { disk[k] = JSON.parse(JSON.stringify(v)); } }, { noteId: "p1" }, () => 1500, () => {}, () => {});
  api.addPageHalf();
  eq("added page height is remembered to disk", !!disk.pageExtra && disk.pageExtra.p1 === 750);
  eq("it is loaded on boot", has(/C\.getMeta\("pageExtra"[\s\S]{0,120}pageExtra = ex;/));
  const open = between(/if \(typeof pageHeightOf === "function"\)\{\s*\n\s*\$\("body"\)\.style\.minHeight[^\n]*\n\s*\}/, "open height");
  const body = { style: {} };
  new Function("pageHeightOf", "state", "$", "roomBelow", open)(api.pageHeightOf, { note: { id: "p1" } }, () => body, () => {});
  eq("a page opens already at that height", body.style.minHeight === "2250px");
}
eq("neighbours are still warmed", has(/function warmNeighbourInk\(\)/));

process.exitCode = bad ? 1 : 0;
