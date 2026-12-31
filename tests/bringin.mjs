/* A picture put onto a page or a working sheet: it behaves like any other picture there, and belongs to that page.

   This file was the plan for a snapshot command, "Bring the page in here" (a picture of the page, with "Source changed" and
   "Refresh from source"). That command is not in the app, so its checks were taken out; `piece-browser.mjs` covers what took its
   place ("A piece of the page" in RULES.md). */

import fs from "fs";

const html = fs.readFileSync(process.argv[2] || "index.html", "utf8");
let bad = 0;
const eq = (label, condition) => {
  console.log((condition ? "  ok   " : "  FAIL ") + label);
  if (!condition) bad++;
};
const fn = name => (html.match(new RegExp("\\n  function " + name + "\\([\\s\\S]*?\\n  \\}")) || [""])[0];

console.log("the inserted picture behaves like every other selected picture:");
eq("the ordinary hydrate path sees it on the page and on a sheet", /#body figure\.imgblock, #pracText figure\.imgblock/.test(fn("hydrateImages")));
eq("finger pan still yields to a selected imgblock", /closest\("figure\.imgblock"\)/.test(fn("fingerPanDown")));
eq("typing handover still refuses an imgblock touch", /closest\("figure\.imgblock"\)/.test(fn("handOverToTyping")));
eq("caret placement still refuses an imgblock touch", /closest\("figure\.imgblock"\)/.test(fn("typeAt")));

console.log("ownership of the picture's record:");
eq("a picture put on a sheet belongs to that sheet's own note",
   /id = activeNoteId\(\);/.test(fn("insertImageFile")) && /C\.createImage\(id, /.test(fn("insertImageFile")));
eq("crop and turn keep the untouched bytes to go back to", /orig: asset\.orig \|\| asset\.blob/.test(fn("applyCrop")));
{
  let made = null;
  if (fn("cloneAsset")) made = new Function("newId", "_device", fn("cloneAsset") + "\nreturn cloneAsset;")(p => p + "_new", "tab")(
    { id: "img_1", kind: "image", noteId: "a", blob: "BYTES", orig: "FIRST", somethingLater: 7 }, "b");
  eq("a copied page's picture keeps blob, orig and every other field, under its own id",
     !!made && made.id === "img_new" && made.noteId === "b" && made.blob === "BYTES" && made.orig === "FIRST" && made.somethingLater === 7 &&
     /cloneAsset\(a, null\)/.test(fn("duplicateNote")) && /cloneAsset\(a, kc\.id\)/.test(fn("duplicateNote")));
}

process.exitCode = bad ? 1 : 0;
