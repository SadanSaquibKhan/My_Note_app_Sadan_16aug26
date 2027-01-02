/* A link in a PDF can be followed, and one sees first where it leads (F9 (d), b266).
   A page with an address, a mail address, two lines of contents (one by name, one by page), a program in the place of an address, and an address of three hundred letters; one page turned by a quarter.
   Run: node tests/browser-run.mjs pdflinks      SHOT=<folder> keeps pictures */
import { writeFileSync } from "node:fs"; import { openTab, call, ev, sleep, kit, waitFor } from "./_browser.mjs";
const T = kit(), t = await openTab({ width: 876, height: 1351, dpr: 1 }), c = t.cdp, SHOT = process.env.SHOT || "";
const snap = async n => { if (SHOT) writeFileSync(`${SHOT}/pdflinks_${n}.png`, Buffer.from((await c.send("Page.captureScreenshot", { format: "png" })).data, "base64")); };
const LONG = "https://files." + "very-long-name.".repeat(5) + "example.net/" + "a".repeat(200);
/* l: [x, y from the top, words]; a: [x0, top, x1, bottom, where it leads] on a sheet of 595 x 842. Page i is object 3 + 2i. */
const ROWS = [[60, 100, "A paper on chopping, see example.org"], [60, 200, "Write to the author"], [60, 300, "3. Results"], [60, 400, "2. The circuit"], [60, 500, "A program"], [60, 600, "www.bank.example"]];
const uri = u => `/A << /S /URI /URI (${u}) >>`, LINKS = [[60, 88, 300, 104, uri("https://www.example.org/paper?id=7")], [60, 188, 200, 204, uri("mailto:author@example.org")], [60, 288, 200, 304, "/Dest /third"], [60, 388, 200, 404, "/Dest [5 0 R /Fit]"],
  [60, 488, 200, 504, "/A << /S /JavaScript /JS (app.alert\\(1\\)) >>"], [60, 588, 200, 604, uri(LONG)]];
const makePdf = sheets => { const o = [], n = sheets.length; o.push("<< /Type /Catalog /Pages 2 0 R /Dests << /third [7 0 R /XYZ 0 800 0] >> >>"); o.push(`<< /Type /Pages /Kids [${sheets.map((_, i) => `${3 + i * 2} 0 R`).join(" ")}] /Count ${n} >>`);
  sheets.forEach((s, i) => { const q = s.l.map(([x, y, w]) => `BT /F1 12 Tf ${x} ${842 - y} Td (${w}) Tj ET`).join("\n") + "\n2 w 20 20 555 802 re S";
    o.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ${s.turn ? "/Rotate " + s.turn : ""} /Contents ${4 + i * 2} 0 R /Resources << /Font << /F1 ${3 + n * 2} 0 R >> >> /Annots [${(s.a || []).map(a => `<< /Type /Annot /Subtype /Link /Rect [${a[0]} ${842 - a[3]} ${a[2]} ${842 - a[1]}] /Border [0 0 0] ${a[4]} >>`).join(" ")}] >>`);
    o.push(`<< /Length ${q.length} >>\nstream\n${q}\nendstream`); });
  o.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"); let s = "%PDF-1.4\n"; const at = []; o.forEach((b, i) => { at.push(s.length); s += `${i + 1} 0 obj\n${b}\nendobj\n`; }); const x = s.length;
  return s + `xref\n0 ${o.length + 1}\n0000000000 65535 f \n` + at.map(n => String(n).padStart(10, "0") + " 00000 n \n").join("") + `trailer << /Size ${o.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`; };
const until = (e, ms = 9000) => waitFor(c, e, e.slice(0, 80), ms).then(() => true, () => false);
const spot = (x, y) => call(c, function(x, y){ const p = document.getElementById("paper"), im = document.querySelector("#body figure.pdfpage img"); let r = im.getBoundingClientRect(); const b = p.getBoundingClientRect(); p.scrollTop += r.top + y * r.height - (b.top + b.height / 2); r = im.getBoundingClientRect(); return { x: r.left + x * r.width, y: r.top + y * r.height }; }, x, y);
const touch = async (q, ms = 50) => { await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: q.x, y: q.y, id: 1 }] }); await sleep(ms); await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };
/* a tap at x, y of the sheet; gives what stands on the small button afterwards, "" without one */
const tap = async (x, y, wait = 1200) => { const q = await spot(x / 595, y / 842); await sleep(450); await touch(q); await waitFor(c, `!document.getElementById("hearHere").hidden`, "button", wait).catch(() => {}); return ev(c, `(b => b.hidden ? "" : b.textContent)(document.getElementById("hearHere"))`); };
const press = async () => { const q = await ev(c, `(() => { const r = document.getElementById("hearHere").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`); await touch(q); await sleep(500); };
const opened = () => ev(c, `window.__opened.splice(0)`), here = () => ev(c, `document.getElementById("body").dataset.noteId`);
try {
  await call(c, async function(b){ window.__opened = []; window.open = (...a) => { window.__opened.push(a); return null; }; const nb = await MarginCore.createNotebook("Links", "slate"), n = await MarginCore.createNote(nb.id, "S1P1", null); window.__nb = nb.id; location.hash = "#/nb/" + nb.id + "/note/" + n.id; await new Promise(r => setTimeout(r, 1200));
    const d = new DataTransfer(); d.items.add(new File([b], "paper.pdf", { type: "application/pdf" })); const i = document.getElementById("ffFile"); i.files = d.files; i.dispatchEvent(new Event("change")); return true; }, makePdf([{ l: ROWS, a: LINKS }, { l: [[60, 100, "The circuit"]] }, { l: [[60, 100, "Results"]] }, { l: ROWS, a: LINKS, turn: 90 }]));
  await until(`[...document.querySelectorAll("#ffDlg[open] .ffrow")].some(r => /As pages to write on/.test(r.textContent))`, 60000); await ev(c, `[...document.querySelectorAll("#ffDlg[open] .ffrow")].find(r => /As pages to write on/.test(r.textContent)).click(), true`); await until(`/pages are there/.test(document.getElementById("hint").textContent)`, 90000);
  const pages = await call(c, async () => MarginCore.sortPages(await MarginCore.notesIn(window.__nb)).filter(n => /pdfpage/.test(n.html)).map(n => n.id));
  const open = async i => { await ev(c, `(location.hash = "#/nb/" + window.__nb + "/note/${pages[i]}", true)`); await until(`document.getElementById("body").dataset.noteId === "${pages[i]}" && !!document.querySelector("#body figure.pdfpage img") && document.querySelector("#body figure.pdfpage img").naturalWidth > 9`); await sleep(700); };
  T.eq("four pages came out of the PDF", pages.length === 4, pages.length);

  T.head("an address:"); await open(0); const was = await call(c, async id => (await MarginCore.getNote(id)).html, pages[0]);
  let b = await tap(150, 96, 9000); T.eq("a tap shows where it leads", b === "example.org/paper?id=7", b); await snap("address"); T.eq("and opens nothing", (await opened()).length === 0);
  await sleep(200); const typing = () => ev(c, `document.activeElement === document.getElementById("body")`); T.eq("no keyboard, no cursor: the tap was for the link", !(await typing()));
  await press(); let o = await opened(); T.eq("a tap on the button opens it, in a window of its own that cannot reach back", o.length === 1 && o[0][0] === "https://www.example.org/paper?id=7" && o[0][1] === "_blank" && /noopener/.test(o[0][2]), o); T.eq("and the button is gone", await ev(c, `document.getElementById("hearHere").hidden`));
  b = await tap(150, 109); T.eq("beside it by less than half a finger counts too", /^example\.org/.test(b), b); b = await tap(150, 150); T.eq("where no link is, nothing comes", b === "", b);
  await ev(c, `(document.activeElement.blur(), window.__in = 0, document.getElementById("body").addEventListener("focus", () => window.__in++), true)`); b = await tap(150, 96); await sleep(300); T.eq("the second time the cursor does not even come for a moment", /^example/.test(b) && (await ev(c, `window.__in`)) === 0, [b, await ev(c, `window.__in`)]);
  b = await tap(100, 196); T.eq("a mail address", b === "Write to author@example.org", b);
  b = await tap(100, 496); T.eq("a program in the place of an address: nothing", b === "", b);
  b = await tap(100, 596); T.eq("a very long one: short, and the end of the name can be read", b.length <= 46 && /^\u2026.*\.example\.net/.test(b), b); T.eq("the button stays on the screen, beside open lists too", await ev(c, `(r => r.left >= 0 && r.right <= innerWidth)(document.getElementById("hearHere").getBoundingClientRect())`));
  let q = await spot(150 / 595, 96 / 842); await sleep(450); await c.send("Input.dispatchMouseEvent", { type: "mousePressed", x: q.x, y: q.y, button: "left", clickCount: 1 }); await c.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: q.x, y: q.y, button: "left", clickCount: 1 }); await sleep(500);
  T.eq("a click of the mouse does the same", await ev(c, `document.getElementById("hearHere").textContent + document.getElementById("hearHere").hidden`) === "example.org/paper?id=7false"); await opened();
  await ev(c, `(document.getElementById("paper").scrollTop += 60, true)`); await sleep(300); T.eq("scrolled on: the button goes", await ev(c, `document.getElementById("hearHere").hidden`));
  T.eq("the page itself is as it was", (await call(c, async id => (await MarginCore.getNote(id)).html, pages[0])) === was);
  q = await spot(150 / 595, 96 / 842); await sleep(450); await c.send("Input.dispatchMouseEvent", { type: "mousePressed", x: q.x, y: q.y, button: "left", clickCount: 1, pointerType: "pen", force: .5 }); await c.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: q.x, y: q.y, button: "left", clickCount: 1, pointerType: "pen" }); await sleep(700);
  T.eq("the pen writes there, it follows no link", await ev(c, `document.getElementById("hearHere").hidden`)); await ev(c, `(document.getElementById("undoBtn") || { click(){} }).click(), true`); await sleep(900);

  T.head("inside the PDF:"); b = await tap(100, 296); T.eq("a line of the contents, by its name: the page", b === "Page 3", b); await press(); T.eq("one tap, and that page is in hand", await until(`document.getElementById("body").dataset.noteId === "${pages[2]}"`), await here());
  await open(0); b = await tap(100, 396); T.eq("another, by its page", b === "Page 2", b); await press(); T.eq("and that one", await until(`document.getElementById("body").dataset.noteId === "${pages[1]}"`), await here());
  await call(c, async id => { await MarginCore.deleteNote(id); }, pages[1]); await open(0); b = await tap(100, 296); await press(); T.eq("a page between them thrown away: the right one all the same", await until(`document.getElementById("body").dataset.noteId === "${pages[2]}"`), await here());
  await open(0); b = await tap(100, 396); await press(); T.eq("a page that is not here any more: it says so, and how to see it", await until(`/Page 2 of this PDF is not in this notebook/.test(document.getElementById("notice").innerText)`), await here()); await ev(c, `document.getElementById("noticeOk") && document.getElementById("noticeOk").click(), true`);

  T.head("other pages:"); await open(3); { const x = 1 - 96 / 842, y = 150 / 595; const p = await spot(x, y); await sleep(450); await touch(p); await waitFor(c, `!document.getElementById("hearHere").hidden`, "button", 2000).catch(() => {}); b = await ev(c, `(b => b.hidden ? "" : b.textContent)(document.getElementById("hearHere"))`); } T.eq("turned by a quarter: the link lies where its words are", b === "example.org/paper?id=7", b); await snap("turned");
} catch (e) { T.eq("the suite ran to its end", false, e && e.stack || e); } finally { await t.close(); }
T.done();
