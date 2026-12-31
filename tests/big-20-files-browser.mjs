/* Big reading 20: files that are broken, locked, very long, of a wrong ending, or several at once.
   Nothing disappears without a word, and there is a way on. All files are made here.
   Run: node tests/all.mjs big-20-files */
import { openTab, makeFixture, openNote, call, ev, sleep, kit, waitFor, APP } from "./_browser.mjs";
import { deflateRawSync } from "node:zlib";
const T = kit(), tab = await openTab({ width: 779, height: 1244, dpr: 1 }), cdp = tab.cdp;
const CRC = (() => { const t = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }); return b => { let c = ~0; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; }; })();
const zip = (files, o = {}) => { const out = [], dir = []; let at = 0;
  for (const [name, data, broken] of files){ const raw = Buffer.from(data), z = deflateRawSync(raw), nm = Buffer.from(name), h = Buffer.alloc(30); if (broken) z.fill(255); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(o.locked ? 1 : 0, 6); h.writeUInt16LE(8, 8); h.writeUInt32LE(CRC(raw), 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(nm.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(o.locked ? 1 : 0, 8); c.writeUInt16LE(8, 10); c.writeUInt32LE(CRC(raw), 16); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(at, 42);
    out.push(h, nm, z); dir.push(c, nm); at += 30 + nm.length + z.length; }
  const d = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16); return Buffer.concat([...out, d, e]); };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAoAAAAFCAIAAADzBuo/AAAAEklEQVR4nGP4z8CAB+GTG8HSALfKY52fTcuYAAAAAElFTkSuQmCC", "base64");
const OLE = Buffer.concat([Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), Buffer.alloc(3000, 7)]);
const XLSX = zip([["[Content_Types].xml", "<Types/>"], ["xl/workbook.xml", "<workbook><sheets/></workbook>"], ["xl/worksheets/sheet1.xml", "<worksheet><row><c>5</c></row></worksheet>"]]);
const DOC = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Words out of Word.</w:t></w:r></w:p></w:body></w:document>';

/* [name, bytes, type, size it says it has]: a large one only says that it is large, and tells how much of it was asked for */
const give = async files => { await call(cdp, function(list){
    document.getElementById("notice").hidden = true; [...document.querySelectorAll("dialog[open]")].forEach(d => d.close()); document.querySelectorAll(".hint,#hint").forEach(h => { h.textContent = ""; }); window.__all = 0;
    const mk = f => { const b = atob(f[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); const x = new File([u], f[0], { type: f[2] || "" });
      if (f[3]){ Object.defineProperty(x, "size", { value: f[3] }); const ab = x.arrayBuffer.bind(x); x.arrayBuffer = () => { window.__all++; return ab(); }; } return x; };
    const l = list.map(mk), e = new Event("drop", { bubbles: true, cancelable: true }); Object.defineProperty(e, "dataTransfer", { value: { types: ["Files"], files: l } }); document.body.dispatchEvent(e);
  }, files.map(f => [f[0], Buffer.from(f[1]).toString("base64"), f[2], f[3]])); await sleep(1800); };
const seen = () => call(cdp, function(){ const d = document.getElementById("ffDlg"), n = document.getElementById("notice"); return { open: d.open, head: (d.querySelector("h3") || {}).textContent || "", sum: (d.querySelector(".ffsum") || {}).textContent || "", warn: [...d.querySelectorAll(".ffwarn")].map(x => x.textContent).join(" | "), rows: [...d.querySelectorAll(".ffrow b")].map(x => x.textContent), strip: (d.querySelector(".ffstrip") || {}).textContent || "", said: n.hidden ? "" : document.getElementById("noticeText").textContent, chips: [...document.querySelectorAll("#body .filechip")].map(x => x.textContent), all: window.__all, text: document.body.innerText + " " + document.getElementById("hint").textContent }; });
const shut = () => ev(cdp, `document.getElementById("ffDlg").open && document.getElementById("ffDlg").close(); 1`);
const slim = w => { const { text, ...r } = w; return r; };
let fx, w;
try {
  fx = await makeFixture(cdp, { pages: 2, lines: 1 }); await openNote(cdp, fx, 0, { immerse: false }); await sleep(500);

  T.head("several files at once:");
  await give([["good.md", "# Good one\n\nWords."], ["broken.docx", "not a zip at all"]]); w = await seen();
  T.eq("one is broken: the other one still comes, and the broken one is named with the reason", w.open && w.head === "Good one" && /broken\.docx \(it is cut off/.test(w.warn), slim(w)); await shut();
  await give([["good.md", "# Good one\n\nWords."], ["song.mp3", Buffer.from([0, 1, 2, 3]), "audio/mpeg"]]); w = await seen();
  T.eq("one cannot be a page: it is named, not dropped without a word", w.open && /song\.mp3 \(this kind cannot be shown/.test(w.warn), slim(w)); await shut();

  T.head("a .zip:");
  await give([["all.zip", zip([["a.md", "# Whole\n\nWords."], ["b.md", "# Damaged\n\n" + "words ".repeat(50), true], ["c.xlsx", XLSX]])]]); w = await seen();
  T.eq("a damaged file in it does not stop the others; what stays out is named", w.open && w.head === "Whole" && /b\.md \(it is damaged\)/.test(w.warn) && /c\.xlsx/.test(w.warn), slim(w)); await shut();
  await give([["many.zip", zip(Array.from({ length: 43 }, (_, i) => [`p${String(i + 1).padStart(2, "0")}.md`, `# Part ${i + 1}\n\nWords.`]))]]); w = await seen();
  T.eq("more than 40 documents: it says which ones are missing", w.open && /p41\.md, p42\.md, p43\.md/.test(w.warn), slim(w)); await shut();

  T.head("nothing came from another app:");
  await cdp.send("Page.navigate", { url: APP + "?shared=1" }); await waitFor(cdp, `document.readyState === "complete" && typeof MarginCore === "object"`, "the app"); await sleep(4000); w = await seen();
  T.eq("it says so, and what to do", /Nothing arrived from the other app/.test(w.said), w.said);
  await openNote(cdp, fx, 0, { immerse: false }); await sleep(500);

  T.head("the content counts, not the ending:");
  await give([["table.xlsx", XLSX, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]]); w = await seen();
  T.eq("an Excel file is no page of raw code: it stands on the page as an icon", !w.open && w.chips.includes("table.xlsx") && /cannot be shown as a page/.test(w.text), slim(w)); await shut();
  await give([["report.zip", zip([["[Content_Types].xml", "<x/>"], ["word/document.xml", DOC]])]]); w = await seen();
  T.eq("a Word file called .zip is read as Word", w.open && /Words out of Word/.test(w.strip), slim(w)); await shut();
  await give([["photo.txt", PNG, "text/plain"]]); w = await seen(); T.eq("a picture called .txt is a picture", w.open && /1 picture/.test(w.sum) && !/IHDR/.test(w.strip), slim(w)); await shut();
  await give([["data.md", Buffer.from([1, 0, 2, 0, 200, 0, 9, 0])]]); w = await seen(); T.eq("no words at all in a .md: an icon, not a page of odd letters", !w.open && w.chips.includes("data.md"), slim(w)); await shut();

  T.head("locked:");
  await give([["secret.docx", OLE]]); w = await seen(); T.eq("a Word file with a password: the reason, and it stands on the page as an icon", !w.open && w.chips.includes("secret.docx") && /locked with a password/.test(w.text), slim(w)); await shut();
  await give([["secret.zip", zip([["a.md", "# A"]], { locked: true })]]); w = await seen(); T.eq("a .zip with a password: the same", !w.open && w.chips.includes("secret.zip") && /locked with a password/.test(w.text), slim(w)); await shut();

  T.head("300 MB (it only says so):");
  await give([["huge.md", "# Huge\n\nWords.", "", 300e6]]); w = await seen(); T.eq("words: not read into memory, an icon and the reason", w.all === 0 && !w.open && w.chips.includes("huge.md") && /too large to become pages \(300 MB\)/.test(w.text), slim(w)); await shut();
  await give([["huge.csv", "t,v\n1,2\n3,4\n", "", 300e6]]); w = await seen(); T.eq("a table: only its beginning is read, and it says so", w.all === 0 && w.open && /1 table/.test(w.sum) && /Only the beginning/.test(w.warn), slim(w)); await shut();
  await give([["empty.md", ""]]); w = await seen(); T.eq("an empty file: one sentence", !w.open && /is empty: there is nothing in it/.test(w.said), slim(w));
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 700)); }
await tab.close(); T.done();
