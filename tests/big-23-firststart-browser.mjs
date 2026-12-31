/* The first five minutes of somebody who has never seen Margin (big reading, helper 23).
   An empty app: nothing asks for a backup of nothing; a name and Enter make the notebook, once; its page is open and the pen writes on it;
   Enter in the other small windows with one text box (folder, section, tags, formula) keeps what was typed as well.
   Needs a Chrome of its own, without notebooks from another suite: node tests/all.mjs big-23 */
import { openTab, call, ev, sleep, waitFor, penStroke, line, kit } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: +process.env.MARGIN_W || 876, height: +process.env.MARGIN_H || 1351 }), cdp = tab.cdp;
const enter = async (n = 1) => { for (let i = 0; i < n; i++) await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r", autoRepeat: i > 0 });
  await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 }); await sleep(1200); };
const write = async t => { await ev(cdp, `document.activeElement.select && document.activeElement.select()`); await cdp.send("Input.insertText", { text: t }); await sleep(150); };
const press = async id => { await ev(cdp, `document.getElementById(${JSON.stringify(id)}).click()`); await sleep(500); };
const books = () => call(cdp, async function(){ return (await MarginCore.allNotebooks()).map(b => b.name); });
try {
  T.head("an app with nothing in it:");
  T.eq("(there is no notebook yet)", (await books()).length === 0, await books());
  /* the kit gives every tab a backup ten days old (lane A); somebody who has just come has none */
  await ev(cdp, `MarginCore.setMeta("lastBackup", 0).then(() => { document.getElementById("backupBar").hidden = true; return 1; })`); await cdp.send("Page.reload");
  await sleep(3200); T.eq("nobody asks for a backup of nothing", await ev(cdp, `document.getElementById("backupBar").hidden`));

  T.head("the first notebook, with the keyboard:");
  await press("homeAddNb"); await write("Biology"); await enter(3); await sleep(1200);
  T.eq("a name and Enter make it, and only once", JSON.stringify(await books()) === '["Biology"]', await books());
  T.eq("its first page is open", /\/note\//.test(await ev(cdp, "location.hash")) && !!(await ev(cdp, `document.getElementById("body").dataset.noteId`)), await ev(cdp, "location.hash"));
  if (/\/note\//.test(await ev(cdp, "location.hash"))){
    await sleep(900); await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 600, y: 420, pointerType: "pen" }); await sleep(1200);
    await penStroke(cdp, line(560, 420, 700, 440)); await sleep(1800);
    const n = await call(cdp, async function(){ const a = await MarginCore.getPageInk(document.getElementById("body").dataset.noteId); return a && a.strokes ? a.strokes.length : 0; });
    T.eq("and the pen writes on it at once", n === 1, n);
  }

  T.head("Enter in the other small windows:");
  await press("addSectionBtn"); await write("Cells"); await enter();
  const secs = () => call(cdp, async function(){ const b = (await MarginCore.allNotebooks())[0]; return b ? (await MarginCore.sectionsIn(b.id)).map(s => s.name) : []; });
  T.eq("a section", (await secs()).includes("Cells"), await secs());
  await press("chromeHome"); await press("homeAddGroup"); await write("Studies"); await enter();
  const dirs = () => call(cdp, async function(){ return (await MarginCore.allGroups()).map(g => g.name); });
  T.eq("a folder", (await dirs()).includes("Studies"), await dirs());
  /* on a page of its own, so that this part says something about an older build too */
  const at = await call(cdp, async function(){ const nb = await MarginCore.createNotebook("__first", "slate"), n = (await MarginCore.notesIn(nb.id))[0]; location.hash = "#/nb/" + nb.id + "/note/" + n.id; return n.id; });
  await waitFor(cdp, `document.getElementById("body").dataset.noteId === ${JSON.stringify(at)}`, "the page"); await sleep(600);
  await press("tagBtn"); await write("exam"); await enter();
  const tags = await call(cdp, async function(id){ return (await MarginCore.getNote(id)).tags || []; }, at); T.eq("tags", tags.includes("exam"), tags);
  await press("mathBtn"); await write("E = mc^2"); await enter();
  const m = await ev(cdp, `[...document.querySelectorAll("#body span.math")].map(e => e.getAttribute("data-tex"))`); T.eq("a formula", m.length === 1 && m[0] === "E = mc^2", m);
  await press("mathBtn"); await enter(); T.eq("Enter in an empty formula puts nothing on the page", await ev(cdp, `document.querySelectorAll("#body span.math").length`) === 1 && await ev(cdp, `document.getElementById("mathDlg").open`)); await press("mathCancel");
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
