/* Nobody writes for long without a second copy (F3 of the plan, 1 Jan 2027): the question is asked in time, in plain words and with the best answer first; it does not nag somebody who has one;
   and one quiet line at the foot of Home says where the second copy is. The browser's own private folder stands in for a folder of the tablet.
   Run: node tests/browser-run.mjs secondcopy      SHOT=<folder> keeps pictures */
import fs from "node:fs"; import { fileURLToPath } from "node:url"; import { openDevice } from "./_twodev.mjs"; import { startSyncServer } from "./_syncserver.mjs"; import { kit, sleep } from "./_browser.mjs";
const T = kit(), DAY = 864e5, SHOT = process.env.SHOT || ""; let A, B, srv;
const until = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await sleep(120); } };
const snap = async (d, n) => { if (SHOT) fs.writeFileSync(`${SHOT}/copy_${n}.png`, Buffer.from((await d.cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64")); };
/* the strip over the page: "" if it is not there, else its words and its buttons */
const bar = d => d.call(function () { const b = document.getElementById("backupBar"); return b.hidden ? null : { words: document.getElementById("backupText").textContent, buttons: [...b.querySelectorAll("button")].filter(x => !x.hidden).map(x => x.textContent), red: b.classList.contains("warn") }; });
const day = async (d, n, hash = "") => { await d.setSkew(n * DAY); await d.boot(hash); await sleep(2600); return bar(d); }, foot = d => d.ev(`(function(){ const b = document.getElementById("homeSafe"); return b.hidden ? "" : b.textContent; })()`);
const press = (d, id) => d.ev(`document.getElementById("${id}").click()`), book = d => d.call(async function () { const C = MarginCore, nb = await C.createNotebook("Biology", "teal"), n = (await C.notesIn(nb.id))[0]; await C.saveNote(n.id, { html: "<p>the cell</p>" }); return "#/nb/" + nb.id + "/note/" + n.id; });
const folder = d => d.ev(`window.showDirectoryPicker = () => navigator.storage.getDirectory().then(x => x.getDirectoryHandle("My notes", { create: true })); 1`);
const files = d => d.call(async function () { const o = []; try { const x = await (await navigator.storage.getDirectory()).getDirectoryHandle("My notes"); for await (const [n, h] of x.entries()) if (/\.json$/.test(n)) o.push(n + " " + (await h.getFile()).lastModified); } catch (e) {} return o; });
try {
  T.head("somebody new, without a server:"); A = await openDevice("new"); await A.boot("#/"); await sleep(900); T.eq("an empty app says nothing about copies", !(await bar(A)) && !(await foot(A)), [await bar(A), await foot(A)]);
  const p = await book(A); T.eq("on the first day nobody is asked", !(await day(A, 0, "#/"))); T.eq("but the foot of Home says that there is no second copy", /only on this device.*no second copy/.test(await foot(A)), await foot(A)); await snap(A, "foot-none");
  let b = await day(A, 2, p); await snap(A, "asked"); T.eq("when the notes are older than a day he is asked, in words that say why", b && /only on this device/.test(b.words) && /backup/.test(b.words) && !b.red, b);
  T.eq("the best answer stands first: by itself, every day", b && b.buttons.join("|") === "Every day by itself|Save a file now|Later", b && b.buttons);
  await folder(A); await press(A, "backupDaily"); T.eq("one tap and a folder: the copy lies in it, and the strip is gone", await until(async () => (await files(A)).length >= 2 && !(await bar(A))), [await files(A), await bar(A)]);
  T.eq("he is told where it is, and that it goes on by itself", /Written into .My notes.*every day by itself/.test(await A.ev(`document.getElementById("hint").textContent`)), await A.ev(`document.getElementById("hint").textContent`));
  await A.ev(`location.hash = "#/"`); await sleep(900); T.eq("the foot of Home says it too", /in the folder .My notes.*just now/i.test(await foot(A)), await foot(A)); await snap(A, "foot-folder");
  T.eq("the next days he is not asked: the folder is written by itself a minute after the start", !(await day(A, 3.2, p)) && !(await day(A, 5, p)));

  T.head("the browser wants his yes again:"); const no = await A.cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `FileSystemHandle.prototype.queryPermission = async () => window.__yes ? "granted" : "prompt"; FileSystemHandle.prototype.requestPermission = async () => { window.__yes = 1; return "granted"; };` });
  await A.call(() => new Promise((r, j) => { const q = indexedDB.open("margin-safety", 1); q.onerror = () => j(q.error); q.onsuccess = () => { const t = q.result.transaction(["kv"], "readwrite"); t.objectStore("kv").put({ k: "folderErr", v: 1 }); t.oncomplete = () => { q.result.close(); r(1); }; }; }));
  b = await day(A, 7, p); await snap(A, "yes"); T.eq("one button for it, right there", b && /My notes.*needs your yes again/.test(b.words) && b.buttons.join("|") === "Allow it again|Later", b);
  const was = (await files(A)).sort().join(); await press(A, "backupDaily"); T.eq("one tap: written again, and the strip is gone", await until(async () => !(await bar(A)) && (await files(A)).sort().join() !== was), [await bar(A), was, await files(A)]); await A.cdp.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: no.identifier }); await A.close(); A = null;

  T.head("somebody who always says Later:"); B = await openDevice("later"); await B.boot("#/"); const q = await book(B), asked = []; for (let n = 2; n <= 13; n++) { const x = await day(B, n, q); asked.push(x ? n : 0); if (x) await press(B, "backupLater"); await sleep(150); }
  T.eq("three days in a row, then every third day", asked.filter(Boolean).join() === "2,3,4,5,8,11", asked); b = await day(B, 15, q); T.eq("red only when it is serious: more than a week without a copy", b && b.red, b);
  await B.ev(`HTMLAnchorElement.prototype.click = function(){ window.__name = this.download; }; document.getElementById("backupNow").click()`); await until(() => B.ev("!!window.__name")); await sleep(400); await B.ev(`location.hash = "#/"`); await sleep(900); T.eq("a file saved: the foot of Home knows it", /a file, saved just now/i.test(await foot(B)), await foot(B));
  b = await day(B, 16.5, q); T.eq("and the counting begins anew: the next day he is asked again", b && /1 day since your last backup/.test(b.words) && !b.red, b);

  T.head("somebody whose notes also lie on the server:"); srv = await startSyncServer({ workerPath: fileURLToPath(new URL("../sync-server/worker.js", import.meta.url)) }); await B.setSkew(0); await B.call(async function (u) { await MarginCore.setMeta("syncUrl", u); await MarginCore.setMeta("syncKey", "test-key"); await MarginCore.setMeta("backupSnooze", 0); await MarginCore.setMeta("lastBackup", Date.now() - 3 * 864e5); }, srv.url);
  await B.boot(q); T.eq("(setup) everything is copied", await until(async () => await B.ev(`document.getElementById("syncChip").getAttribute("data-state")`) === "ok", 20000)); await B.boot(q); await sleep(2600); T.eq("a file three days old is no reason to ask", !(await bar(B)), await bar(B));
  await B.ev(`location.hash = "#/"`); await sleep(900); T.eq("the foot of Home names both", /on the server, .*a file, saved 3( days|d) ago/i.test(await foot(B)), await foot(B)); await snap(B, "foot-server");
  await B.ev(`MarginCore.setMeta("lastBackup", Date.now() - 8 * 864e5)`); await B.boot(q); await sleep(2600); b = await bar(B); T.eq("once a week it asks for a file of one's own", b && /8 days since your last backup/.test(b.words), b);
  await press(B, "backupLater"); await B.ev(`location.hash = "#/"`); await sleep(700); await B.ev(`document.getElementById("homeSafe").click()`); await sleep(700); T.eq("a tap on the line opens the page about copies", await B.ev(`document.getElementById("setDlg").open && /Save notes/.test(document.getElementById("setDlg").innerText)`)); await snap(B, "settings");
  T.eq("no errors", !B.errors.length, B.errors.slice(0, 3));
} catch (e) { T.eq("the suite ran to its end", false, e.stack || String(e)); }
finally { try { if (A) await A.close(); if (B) await B.close(); if (srv) await srv.close(); } catch {} T.done(); process.exit(process.exitCode || 0); }
