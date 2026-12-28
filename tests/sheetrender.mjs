/* A sheet page turns its stored markup into a page you can use (b197).

   The two ways into a sheet — opening it, and turning to another of its pages —
   had drifted apart: one hydrated the pictures, the other hydrated the pictures
   and nothing else, and NEITHER ever rendered the maths. */
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
let pass = 0, fail = 0;
function eq(name, cond){ if (cond){ pass++; console.log("ok  " + name); }
                         else { fail++; console.log("FAIL " + name); } }

console.log("one way to bring a sheet page to life:");
eq("it is written out once", /function hydrateSheet\(\)\{/.test(html));
/* b212: there is one way for a page to come into hand, whether the sheet has
   just been opened, scrolled, or touched with the pen: sheetTakeUp */
eq("and the one way a page comes into hand uses it",
   /function sheetTakeUp\(i\)\{[\s\S]{0,1600}hydrateSheet\(\);/.test(html));
eq("opening a sheet goes through it", /function sheetGoTo\(i, y\)\{\s*\n\s*if \(!sheetTakeUp\(i\)\) return;/.test(html));

console.log("\nwhat it brings to life:");
eq("pictures, this page's only and from the addresses already in use",
   /hydrateImages\(\{ keep: true, only: Array\.prototype\.slice\.call\(el\.querySelectorAll\("figure\.imgblock"\)\) \}\);/.test(html));
/* The click that opens an attachment is attached during hydration, so a chip
   that is never hydrated is a dead label. Turning a page inside a sheet did
   not hydrate them at all. */
eq("attachments", /if \(el\.querySelector\("\.filechip"\) && typeof hydrateFiles === "function"\) hydrateFiles\(\);/.test(html));
/* A formula written in a working sheet stayed as the raw text you typed — on
   the page, and in every reopening of it. */
eq("and the maths, which a sheet had never rendered once",
   /if \(typeof renderMath === "function"\) renderMath\(el\);/.test(html));
eq("aimed at the sheet, not at the note underneath", /var el = \$\("pracText"\);/.test(html));

console.log("\n" + pass + " passed, " + fail + " failed");
process.exitCode = fail ? 1 : 0;
