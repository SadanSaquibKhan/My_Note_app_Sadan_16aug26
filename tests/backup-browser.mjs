/* The backup as the user does it: the buttons of the Data window, in a real browser
   (MG-04). The storage side is proved in backupall.mjs; here it is the file that is
   really written, picked and opened, the report in words, the safety copy, and the
   daily backup into a folder (the browser's own private folder stands in for one).
   Run: node tests/browser-run.mjs backup-browser */
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { openDevice } from "./_twodev.mjs"; import { kit, sleep } from "./_browser.mjs";
const T = kit(), dir = fs.mkdtempSync(path.join(os.tmpdir(), "margin-backup-")); let A, B;
const until = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await sleep(120); } };
const said = d => d.ev(`document.getElementById("notice").hidden ? "" : document.getElementById("noticeText").textContent`);
/* catch the file the app offers for download */
const save = async (d, button, name) => { await d.ev(`(function(){ window.__file = null; const o = URL.createObjectURL; URL.createObjectURL = function(b){ if (b instanceof Blob && /json/.test(b.type)) window.__file = b; return o.call(URL, b); }; HTMLAnchorElement.prototype.click = function(){ window.__name = this.download; }; document.getElementById("dataBtn").click(); document.getElementById("${button}").click(); })()`);
  await until(() => d.ev("!!window.__file")); const text = await d.ev(`window.__file.text()`); const f = path.join(dir, name); fs.writeFileSync(f, text); await d.ev(`document.getElementById("dataDlg").close()`); return { f, text }; };
const open = async (d, f) => { await d.ev(`document.getElementById("dataBtn").click()`); const { root } = await d.cdp.send("DOM.getDocument"); const { nodeId } = await d.cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#importFile" }); await d.cdp.send("DOM.setFileInputFiles", { nodeId, files: [f] }); };
const count = d => d.call(async function () { const o = {}; for (const s of ["notebooks", "notes", "sections", "assets"]) { let n = 0; await MarginCore.eachRecord(s, () => n++); o[s] = n; } return JSON.stringify(o); });
try {
  A = await openDevice("tablet"); B = await openDevice("laptop");
  { T.head("the red question \u201cSave one now?\u201d:"); const red = async () => { await B.reload(); await sleep(2500); return B.ev(`!document.getElementById("backupBar").hidden`); };
    T.eq("not over an empty app that was opened for the first time", !(await red()));
    const id = await B.call(async function () { const nb = await MarginCore.createNotebook("First", "slate"); return (await MarginCore.notesIn(nb.id))[0].id; }); T.eq("nor in the first hours of writing", !(await red()));
    const old = d => B.call(async function (id, d) { await new Promise(async function (yes) { const n = await MarginCore.getNote(id), q = indexedDB.open((await indexedDB.databases()).map(x => x.name).find(x => /margin/i.test(x) && !/sync|safe/i.test(x))); q.onsuccess = function () { const t = q.result.transaction("notes", "readwrite"); n.createdAt = Date.now() - d * 864e5; t.objectStore("notes").put(n); t.oncomplete = function () { q.result.close(); yes(); }; }; }); return true; }, id, d);
    await old(3); T.eq("but as soon as a page is older than the time between two backups", await red());
    await B.call(async function () { for (const b of await MarginCore.allNotebooks()) await MarginCore.deleteNotebook(b.id); await MarginCore.emptyTrash(); }); await B.reload(); }
  const p = await A.call(async function () { const C = MarginCore, nb = await C.createNotebook("Optics", "blue"), n = (await C.notesIn(nb.id))[0], n2 = await C.createNote(nb.id, "S1P2", null); await C.setMeta("syncKey", "SECRETSECRET"); await C.saveNote(n2.id, { html: "<p>second page</p>" });
    const cv = document.createElement("canvas"); cv.width = 200; cv.height = 100; cv.getContext("2d").fillRect(5, 5, 90, 90); const i = await C.createImage(n.id, await new Promise(r => cv.toBlob(r, "image/png")), 200, 100); const a = await C.createAudio(n.id, new Blob([new Uint8Array(300000)], { type: "audio/webm;codecs=opus" }), Date.now(), 9, []);
    await C.saveNote(n.id, { html: '<p>first page</p><figure class="imgblock" contenteditable="false" data-img="' + i.id + '" data-pct="50"></figure>' }); await C.setMeta("inkPin", 61); return { nb: nb.id, n: n.id, n2: n2.id, aud: a.id, pic: i.id }; });
  await A.addStrokes(p.n, ["one", "two"]);
  T.head("Save everything including recordings, opened in an empty browser:");
  const full = await save(A, "exportFullBtn", "full.json"); T.eq("the password is not in the file", !full.text.includes("SECRETSECRET"));
  await open(B, full.f); await until(async () => (await count(B)) === (await count(A))); await sleep(500);
  T.eq("everything is there", (await count(B)) === (await count(A)), [await count(A), await count(B)]);
  T.eq("the recording has its sound, the picture its bytes", await B.call(async function (a, i) { const x = await MarginCore.getAsset(a), y = await MarginCore.getAsset(i); return x.blob.size === 300000 && /opus/.test(x.blob.type) && y.blob.size > 100; }, p.aud, p.pic));
  T.eq("handwriting stays where it was on the paper: the switch came along", await B.ev(`MarginCore.getMeta("inkPin", null)`) === 61);
  T.eq("the report says what happened, in words", /From the file: \d+ new items/.test(await said(B)), await said(B));
  await B.open(p.nb, p.n); T.eq("the page opens, with its picture", (await B.bodyText()).includes("first page") && await until(() => B.call(function () { const i = document.querySelector("#body figure img"); return !!(i && i.naturalWidth); })));

  T.head("a second file into a browser that has changed meanwhile:");
  await B.call(async function (id) { const C = MarginCore, n = await C.getNote(id); await C.saveNote(id, { html: n.html + "<p>laptop's line</p>" }); }, p.n2); await A.call(async function (id) { const C = MarginCore, n = await C.getNote(id); await C.saveNote(id, { html: n.html + "<p>tablet's line</p>" }); }, p.n2); await A.addStrokes(p.n, ["three"]);
  const second = await save(A, "exportBtn", "notes.json"); await open(B, second.f);
  T.eq("the report counts both copies and the joined handwriting", await until(async () => /1 page kept as both copies/.test(await said(B)) && /handwriting of 1 page/.test(await said(B))), await said(B));
  T.eq("nothing of the laptop's was touched", (await B.note(p.n2)).html.includes("laptop's line") && !(await B.note(p.n2)).html.includes("tablet's line") && (await B.find("tablet's line")).length === 1);
  T.eq("a safety copy was made before the file was opened", await B.call(function () { return new Promise(r => { const q = indexedDB.open("margin-safety", 1); q.onsuccess = () => { const g = q.result.transaction(["copies"]).objectStore("copies").getAll(); g.onsuccess = () => r(g.result.some(c => /before opening notes\.json/.test(c.why) && c.pages >= 2 && c.data.size > 100)); }; q.onerror = () => r(false); }); }));
  await B.ev(`document.getElementById("dataBtn").click()`); await sleep(500);
  const back = await B.call(async function () { window.__file = null; const o = URL.createObjectURL; URL.createObjectURL = function (b) { if (b instanceof Blob) window.__file = b; return o.call(URL, b); }; HTMLAnchorElement.prototype.click = function () { window.__name = this.download; }; document.querySelector("#safeList button").click(); for (let i = 0; i < 60 && !window.__file; i++) await new Promise(r => setTimeout(r, 50)); const t = await window.__file.text(); return { ok: JSON.parse(t).app === "margin" && t.includes("laptop's line"), name: window.__name }; });
  T.eq("and it can be saved as an ordinary backup file", back.ok && /^margin-safety-copy_/.test(back.name), back);
  T.eq("a file that is not a backup is refused in words", await (async () => { const f = path.join(dir, "x.json"); fs.writeFileSync(f, "{ not json"); await open(B, f); return until(async () => /not readable|cannot be read|isn't a Nibleaf/.test(await said(B))); })(), await said(B));

  T.head("a backup every day by itself, into a folder:");
  await B.ev(`(function(){ window.showDirectoryPicker = () => navigator.storage.getDirectory().then(d => d.getDirectoryHandle("Backups", { create: true })); if (!document.getElementById("dataDlg").open) document.getElementById("dataBtn").click(); document.getElementById("folderBtn").click(); })()`);
  const list = () => B.call(async function () { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle("Backups", { create: true }); const o = {}; for await (const [n, h] of d.entries()) try { const f = await h.getFile(); o[n] = f.size; } catch (e) {} return o; });      /* Chrome writes beside the file and renames at the end: what was in the list may be gone a moment later */
  await until(async () => Object.keys(await list()).filter(n => /\.json$/.test(n)).length >= 2); const l = await list();
  T.eq("a small daily file and one with the pictures", Object.keys(l).some(n => /^Margin_daily_\d_\w{3}\.json$/.test(n)) && Object.keys(l).some(n => /^Margin_with_pictures_[AB]\.json$/.test(n)), l);
  T.eq("the window says so", await until(async () => /On: into .Backups/.test(await B.ev(`document.getElementById("folderStat").textContent`))), await B.ev(`document.getElementById("folderStat").textContent`));
  const good = await B.call(async function () { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle("Backups"); for await (const [n, h] of d.entries()) { const j = JSON.parse(await (await h.getFile()).text()); if (j.app !== "margin" || !j.notes.length || JSON.stringify(j).includes("SECRETSECRET")) return n; } return true; });
  T.eq("both are whole backup files, without the password", good === true, good);
  T.head("the folder is gone (09-6):");
  await B.ev(`(function(){ window.showDirectoryPicker = () => navigator.storage.getDirectory().then(d => d.getDirectoryHandle("Gone", { create: true }).then(h => d.removeEntry("Gone").then(() => h))); document.getElementById("notice").hidden = true; document.getElementById("folderBtn").click(); return 1; })()`);
  T.eq("he is told why, and the window keeps saying it", await until(async () => /did not work \(the folder is not there any more\)/.test(await B.ev(`document.getElementById("folderStat").textContent`))) && /could not be written: the folder is not there any more/.test(await B.ev(`document.getElementById("noticeText").textContent`)), await B.ev(`document.getElementById("folderStat").textContent + " | " + document.getElementById("noticeText").textContent`));
  await B.ev(`(function(){ window.showDirectoryPicker = () => navigator.storage.getDirectory().then(d => d.getDirectoryHandle("Backups", { create: true })); document.getElementById("folderBtn").click(); return 1; })()`);
  T.eq("another folder can be chosen, and it goes on", !!(await until(async () => /On: into .Backups/.test(await B.ev(`document.getElementById("folderStat").textContent`)))), await B.ev(`document.getElementById("folderStat").textContent`));
  T.eq("no errors in either window", !(A.errors.length + B.errors.length), A.errors.concat(B.errors).slice(0, 3));
} catch (e) { T.eq("the suite ran to its end", false, e.stack || String(e)); }
finally { try { if (A) await A.close(); if (B) await B.close(); } catch {} fs.rmSync(dir, { recursive: true, force: true }); T.done(); process.exit(process.exitCode || 0); }
