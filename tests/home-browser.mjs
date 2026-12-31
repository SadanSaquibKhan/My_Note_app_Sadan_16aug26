/* Home: the folders once, nothing of a page floating over them, and a search that lets him finish the word (b230).

   His third and fourth change, spoken into the icon on 28 Dec 2026: the shortcuts bar floats over the notebooks on Home; the
   folders stand on the left and on the right, and "when the right view is there the left one should minimise by itself".
   Seen on the way, on a tablet held upright: after two letters of a search the field was gone and the keyboard with it; the
   lists "Bookmarks", "Weak topics" and "All rough working" opened an empty screen.
   Run: node tests/browser-run.mjs home */
import { openTab, makeFixture, openNote, penStroke, line, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: 876, height: 1300, dpr: 1, bars: true });
const cdp = tab.cdp;
const box = sel => call(cdp, function(sel){ const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return getComputedStyle(e).display === "none" || !r.width || !r.height ? null : { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; }, sel);
const home = async () => { await ev(cdp, `location.hash = "#/"`); await sleep(900); };
const type = async t => { for (const ch of t){ await cdp.send("Input.insertText", { text: ch }); await sleep(70); } };
const tap = sel => call(cdp, function(sel){ const e = document.querySelector(sel); if (!e) return false; e.click(); return true; }, sel);
const FLOAT = ["#favBar", "#favDot", "#jumpBar", "#jumpDot", "#secChip", "#bookChip", "#endKit", "#dockRail", "#sstrip", "#edgeStack", "#edgeTab"];
const wide = (await ev(cdp, "innerWidth")) >= 1000;
try {
  const fx = await makeFixture(cdp, { pages: 3, lines: 12 });
  await call(cdp, async function(){ const C = MarginCore, g = await C.createGroup("Research work", "teal"), nb = await C.createNotebook("Inside the folder", "teal"); await C.updateNotebook(nb.id, { groupId: g.id }); });
  await openNote(cdp, fx, 1, { immerse: false });
  /* a working sheet, opened and put away: it leaves a tab at the foot of the page */
  await tap("#pracBtn"); await sleep(1000); const pr = await box("#pracPaper"); if (pr){ await penStroke(cdp, line(pr.l + 60, pr.t + 60, pr.l + 160, pr.t + 62, 8)); await sleep(300); } await tap("#pracClose"); await sleep(800);
  const before = {}; for (const f of FLOAT) before[f] = await box(f);
  T.head("on a page:");
  T.eq("(setup) the shortcuts bar and the page numbers float over it", !!before["#jumpBar"] && !!before["#secChip"] && !!before["#bookChip"], before);

  T.head("on Home:");
  await home();
  const left = []; for (const f of FLOAT) if (await box(f)) left.push(f);
  T.eq("nothing of a page floats over the notebooks", left.length === 0, left);
  const rail = await box("#railPane"), board = await box("#homeBoard");
  T.eq("the folders stand there once: the list on the left has folded away", !rail && board && board.l === 0, { rail, board });
  T.eq("and the board has the whole width", board && board.w >= (await ev(cdp, "innerWidth")) - 2, board);
  const own = []; for (const f of ["#homeFind", "#homeAddGroup", "#homeAddNb", "#weakRow", "#pracAllRow", "#marksRow", "#starredRow", "#trashRow"]) if (!(await box(f))) own.push(f);
  T.eq("what stood only in that list is on the board: the search, and the five lists", own.length === 0, own);
  const b1 = await box(".m5side");
  T.eq("the button at the top left is there", !!b1);
  await tap(".m5side"); await sleep(400);
  const r2 = await box("#railPane"), d2 = await box("#homeBoard");
  T.eq("it brings the list back, beside the board", r2 && d2 && r2.w > 150 && d2.l >= r2.w - 2 && !(await box("#homeFind")) && !!(await box("#searchBox")), { r2, d2 });
  await sleep(600); await cdp.send("Page.reload"); await sleep(2500); const s0 = await ev(cdp, "document.body.dataset.view"); await home();
  T.eq("that is remembered", !!(await box("#railPane")) && await ev(cdp, `document.body.dataset.view === "home"`), [s0, await ev(cdp, "document.body.className"), await ev(cdp, "document.body.dataset.view")]);
  await tap("#railTog"); await sleep(400);
  T.eq("the arrow in the list folds it away again", !(await box("#railPane")) && !!(await box("#homeFind")));

  T.head("a folder opened on Home:");
  const title = () => ev(cdp, `document.getElementById("homeTitle").textContent`);
  const openFolder = () => call(cdp, function(){ const c = [...document.querySelectorAll("#homeFolders .homecard")].find(c => /Research work/.test(c.textContent)); if (c) c.click(); return !!c; });
  await home(); await openFolder(); await sleep(400);
  T.eq("(setup) it is open", (await title()) === "Research work");
  await tap("#homeAddNb"); await sleep(500);
  T.eq("a new notebook is to go into it", await call(cdp, function(){ const g = document.getElementById("nbGroup"); return g.selectedOptions[0] && /Research work/.test(g.selectedOptions[0].textContent); }));
  await call(cdp, function(){ document.getElementById("nbDlg").close(); }); await tap("#homeAddGroup"); await sleep(400);
  T.eq("and a new folder too", await call(cdp, function(){ const g = document.getElementById("gpParent"); return g.selectedOptions[0] && /Research work/.test(g.selectedOptions[0].textContent); }));
  await call(cdp, function(){ document.getElementById("gpDlg").close(); }); await sleep(200);
  await tap("#chromeHome"); await sleep(500);
  T.eq("the house leads out of it", (await title()) === "Folders");
  T.head("the bar without notebook tabs (his way):");
  await call(cdp, function(){ document.getElementById("topTabsBtn").click(); }); await sleep(400);
  const bar = async () => { const r = {}; for (const f of ["#backBtn", ".m5side", "#syncChip", "#cgBtn"]) r[f] = await box(f); return r; };
  const w = await ev(cdp, "innerWidth"), b0 = await bar();
  T.eq("no arrow at the top of Home, where it would lead nowhere", !b0["#backBtn"] && !!b0[".m5side"], b0);
  T.eq("the icon for changes stands at the right, with the state of the sync", b0["#cgBtn"] && b0["#cgBtn"].l > w - 140 && b0["#syncChip"] && b0["#syncChip"].l > w - 260, b0);
  await openFolder(); await sleep(400); const b2 = await bar();
  T.eq("in a folder it is there, first of all", b2["#backBtn"] && b2["#backBtn"].l < b2[".m5side"].l, b2);
  await tap("#backBtn"); await sleep(400);
  T.eq("and leads one folder up", (await title()) === "Folders" && !(await box("#backBtn")));
  await call(cdp, function(){ document.getElementById("topTabsBtn").click(); }); await sleep(400);

  T.head("the five lists open on a screen of any shape:");
  for (const [id, name] of [["weakRow", "Weak topics"], ["pracAllRow", "All rough working"], ["marksRow", "Bookmarks"], ["starredRow", "Starred"], ["trashRow", "Recently deleted"]]){
    await home(); await tap("#" + id); await sleep(700); const l = await box("#listPane");
    T.eq(name, l && l.w > 200 && l.h > 200 && await ev(cdp, `document.getElementById("listTitle").textContent.trim() === ${JSON.stringify(name)}`), [l, await ev(cdp, `document.getElementById("listTitle").textContent`)]);
    if (id === "marksRow") T.eq("  without a field that finds nothing there", !(await box("#filter")));
  }

  T.head("a search, typed letter by letter:");
  await home(); await call(cdp, function(){ (document.getElementById("homeFind") || document.getElementById("searchBox")).focus(); });
  await type("bro"); await sleep(900);
  const at = () => call(cdp, function(){ const a = document.activeElement, r = a.getBoundingClientRect(); return { view: document.body.dataset.view, id: a.id, value: a.value || "", seen: r.width > 0, rows: document.querySelectorAll("#noteList button.row").length }; });
  const s1 = await at();
  T.eq("after three letters the results are there, and he is still in a field that can be seen", s1.view === "search" && s1.seen && s1.value === "bro" && s1.rows >= 3, s1);
  await type("wn fox 2.7"); await sleep(800);
  const s2 = await at();
  T.eq("the rest of the word arrives too", s2.value === "brown fox 2.7" && s2.rows === 1, s2);
  for (let k = 0; k < 13; k++) await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Backspace", code: "Backspace", windowsVirtualKeyCode: 8 }); await sleep(700);
  const s3 = await at();
  T.eq("rubbed out to type another: " + (wide ? "as before, Home" : "he stays where he is"), wide ? s3.view === "home" || s3.view === "search" : s3.view === "search" && s3.seen, s3);
  if (s3.view === "search"){ await type("quick"); await sleep(700); const s4 = await at(); T.eq("and the other word is searched for", s4.value === "quick" && s4.rows >= 3, s4);
    await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 }); await sleep(900);
    T.eq("Enter opens the first one", await ev(cdp, `document.body.dataset.view === "note"`)); }
  await home();
  T.eq("Home again: the field is empty", await ev(cdp, `document.getElementById("homeFind").value === "" && document.getElementById("searchBox").value === ""`));

  T.head("back on a page:");
  await openNote(cdp, fx, 1, { immerse: false }); await sleep(600);
  /* the favourites bar stands above the three arrows and goes with them: 12 px between the first page after the start and later ones. It does so on b246 as well; there the
     strip about the backup lay over the page in every test and hid it. */
  const after = {}; for (const f of FLOAT) after[f] = await box(f);
  T.eq("everything floats where it did", FLOAT.every(f => !before[f] === !after[f] && (!before[f] || (Math.abs(before[f].l - after[f].l) < 3 && (/Chip/.test(f) || Math.abs(before[f].t - after[f].t) < (f === "#favBar" ? 14 : 3))))), FLOAT.filter(f => JSON.stringify(before[f]) !== JSON.stringify(after[f])).map(f => [f, before[f], after[f]]));
  await home(); await openNote(cdp, fx, 2, { immerse: false }); await sleep(400);
  T.eq("also on the way from Home to another page", !!(await box("#jumpBar")) && !!(await box("#secChip")));
  if (before["#dockRail"]) T.eq("and the tab of the sheet put away is there again", !!after["#dockRail"]);
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
