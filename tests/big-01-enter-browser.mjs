/* Enter in the small windows keeps what he typed (big-01).

   New folder, new notebook, new section, Tags and Maths are forms with one text field and no submit button: the browser then answers Enter
   (the keyboard's "Go", Enter on Windows) by closing the window, and nothing was saved, without a word. Enter must do what Save / Insert does.
   Run: node tests/browser-run.mjs big-01 */
import { openTab, openNote, makeFixture, call, ev, sleep, waitFor, kit } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 876, height: 1300 }), cdp = tab.cdp;
const open = async (button, dlg, field) => { await ev(cdp, `document.getElementById(${JSON.stringify(button)}).click()`);
  await waitFor(cdp, `document.getElementById(${JSON.stringify(dlg)}).open && document.activeElement && document.activeElement.id === ${JSON.stringify(field)}`, dlg + " open"); await sleep(200); };
const type = async text => { await cdp.send("Input.insertText", { text }); await sleep(100);
  const k = { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 };
  await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", ...k, text: "\r" }); await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...k }); await sleep(900); };
const shut = dlg => ev(cdp, `!document.getElementById(${JSON.stringify(dlg)}).open`);
try {
  const fx = await makeFixture(cdp, { pages: 2, lines: 4 });
  await openNote(cdp, fx, 0, { immerse: false });
  const count = () => call(cdp, async (nbId, noteId) => { const C = MarginCore, nbs = await C.allNotebooks();
    return { folderNames: (await C.allGroups()).map(g => g.name), notebooks: nbs.map(n => n.name), sections: (await C.sectionsIn(nbId)).map(s => s.name),
             tags: (await C.getNote(noteId)).tags || [], maths: Array.from(document.querySelectorAll("#body span.math")).map(m => m.getAttribute("data-tex")) }; }, fx.nbId, fx.pages[0].id);

  T.head("Tags:");
  await open("tagBtn", "tagDlg", "tagInput").catch(async () => { await ev(cdp, `document.getElementById("tagInput").focus()`); });
  await ev(cdp, `document.getElementById("tagInput").focus()`); await type("exam");
  let c = await count();
  T.eq("Enter saves the tag", c.tags.includes("exam"), c.tags);
  T.eq("and the window is shut", await shut("tagDlg"));

  T.head("Maths:");
  await ev(cdp, `(function(){ const p = document.querySelector("#body p"), r = document.createRange(); document.getElementById("body").focus(); r.selectNodeContents(p); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); })()`);
  await open("mathBtn", "mathDlg", "mathTex"); await type("a^2");
  c = await count();
  T.eq("Enter inserts the sum", c.maths.includes("a^2"), c.maths);

  T.head("New section:");
  await open("addSectionBtn", "secDlg", "secName");
  await ev(cdp, `document.getElementById("secName").select()`); await type("Lectures big01");
  c = await count();
  T.eq("Enter makes the section", c.sections.filter(n => n === "Lectures big01").length === 1, c.sections);

  T.head("New folder:");
  await open("addGroup", "gpDlg", "gpName"); await type("Folder big01");
  c = await count();
  T.eq("Enter makes the folder, once", c.folderNames.filter(n => n === "Folder big01").length === 1, c.folderNames);

  T.head("New notebook:");
  await open("addNotebook", "nbDlg", "nbName");
  await ev(cdp, `document.getElementById("nbName").select()`); await type("Notebook big01");
  c = await count();
  T.eq("Enter makes the notebook, once", c.notebooks.filter(n => n === "Notebook big01").length === 1, c.notebooks);

  T.head("an empty name:");
  await open("addGroup", "gpDlg", "gpName");
  const k = { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 };
  await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", ...k, text: "\r" }); await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...k }); await sleep(600);
  T.eq("Enter with nothing typed leaves the window open, as Save does", !(await shut("gpDlg")));
  await ev(cdp, `document.getElementById("gpCancel").click()`);
  T.eq("Cancel still shuts it", await shut("gpDlg"));
} catch (e) { T.eq("the test runs through", false, String(e && e.stack || e).slice(0, 500)); }
await tab.close?.(); T.done();
