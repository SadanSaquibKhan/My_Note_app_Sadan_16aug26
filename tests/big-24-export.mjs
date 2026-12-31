/* "Export this notebook" and reading that file on another device (exportNotebook, then importBundle). No suite ever ran exportNotebook (helper 24, coverage). */
import fs from "fs";
import { FakeIDB, loadCore } from "./_idb.mjs";
const html = fs.readFileSync(process.argv[2] || "index.html", "utf8");
let pass = 0, bad = 0;
const eq = (label, ok) => { ok ? pass++ : bad++; console.log((ok ? "  ok   " : "  FAIL ") + label); };
const device = async () => { const C = loadCore(html, { idb: new FakeIDB() }); await C.open(); return C; };
const C = await device();
const stroke = x => { const s = C.newStroke("pen", "ink", 2); s.pts = [x, 10, .5, x + 5, 20, .5]; return s; };
const strokesOf = async (D, id) => (await D.assetsFor(id)).filter(a => a.strokes).flatMap(a => (a.strokes || []).map(s => s.pts[0])).join();

const nb = await C.createNotebook("Chemistry हिन्दी", "slate");
const sec = await C.createSection(nb.id, "Acids", "slate");
const page = await C.createNote(nb.id, "pH 🧪", sec.id);
await C.saveNote(page.id, { html: "<p>typed words</p>" });
const ink = await C.getPageInk(page.id, { create: true }); await C.saveAsset(ink.id, { strokes: [stroke(11), stroke(22)] });
const work = await C.addPracticePage(page.id);
const wink = await C.getPageInk(work.id, { create: true }); await C.saveAsset(wink.id, { strokes: [stroke(77)] });
const other = await C.createNotebook("Private diary", "slate");
const secret = await C.createNote(other.id, "not for export", null);
const sink = await C.getPageInk(secret.id, { create: true }); await C.saveAsset(sink.id, { strokes: [stroke(99)] });

const file = await C.exportNotebook(nb.id), text = JSON.stringify(file);
console.log("the file:");
eq("nothing of another notebook is in it", !text.includes(secret.id) && !text.includes("Private diary") && !text.includes(sink.id));
console.log("read on an empty device:");
const D = await device();
await D.importBundle(JSON.parse(text));
const got = await D.getNote(page.id);
eq("the notebook arrives under its name", (await D.getNotebook(nb.id) || {}).name === "Chemistry हिन्दी");
eq("the page arrives with its title and typed words", !!got && got.title === "pH 🧪" && /typed words/.test(got.html));
eq("both pen strokes arrive", await strokesOf(D, page.id) === "11,22");
eq("the working page and its handwriting arrive", !!await D.getNote(work.id) && await strokesOf(D, work.id) === "77");
eq("the section arrives", (await D.sectionsIn(nb.id)).some(s => s.id === sec.id && s.name === "Acids"));
console.log("\n" + pass + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
