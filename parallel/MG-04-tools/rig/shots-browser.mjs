import fs from "node:fs"; import { startSyncServer } from "./_syncserver.mjs"; import { openDevice } from "./_twodev.mjs"; import { sleep } from "./_browser.mjs";
const srv = await startSyncServer({ workerPath: new URL("../sync-server/worker.js", import.meta.url).pathname, r2: true }); let A, B; const out = "/home/claude/work/shots/"; fs.mkdirSync(out, { recursive: true });
const shot = async (d, n) => { const r = await d.cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 80 }); fs.writeFileSync(out + n + ".jpg", Buffer.from(r.data, "base64")); };
try {
  A = await openDevice("tablet", { width: 779, height: 1244, dpr: 1.5 }); B = await openDevice("laptop", { width: 1366, height: 768, touch: false });
  await A.syncOn(srv.url); await B.syncOn(srv.url); await A.sync(); await B.sync();
  const p = await A.call(async function () { const C = MarginCore, nb = await C.createNotebook("Optics", "blue"), n = (await C.notesIn(nb.id))[0]; await C.saveNote(n.id, { title: "S1P1", html: "<h2>Thin lenses</h2><p>A thin lens has a focal length f.</p><p>1/f = 1/v - 1/u</p><p>The power of a lens is measured in dioptres.</p><p>Next week: mirrors and prisms</p>" }); return { nb: nb.id, n: n.id }; });
  await A.sync(); await B.sync(); await A.open(p.nb, p.n); await B.open(p.nb, p.n); await A.sync(); await sleep(600); await shot(A, "1-saved-on-both");
  await A.offline(true); await B.offline(true); await A.ev(`window.dispatchEvent(new Event("offline"))`);
  const set = (d, a, b) => d.call(async function (id, a, b) { const n = await MarginCore.getNote(id); await MarginCore.saveNote(id, { html: n.html.replace(a, b) }); }, p.n, a, b);
  await set(A, "measured in dioptres", "measured in metres"); await sleep(50); await set(B, "measured in dioptres", "measured in millimetres");
  await sleep(2600); await shot(A, "2-waiting"); await A.offline(false); await B.offline(false); for (let i = 0; i < 3; i++) { await A.sync(); await B.sync(); } await sleep(900); await shot(A, "3-other-version"); await shot(B, "3b-laptop");
  await A.ev(`document.querySelector("#verBar button").click()`); await sleep(500); await shot(A, "4-version-window"); await A.ev(`document.getElementById("verDlg").close()`);
  await A.ev(`document.getElementById("dataBtn").click()`); await sleep(900); await shot(A, "5-data"); await A.ev(`document.querySelector("#dataDlg .dlg-body").scrollTop = 520`); await sleep(300); await shot(A, "5b-data"); await A.ev(`document.getElementById("dataDlg").close()`);
  await A.ev(`document.getElementById("setBtn").click(); Array.from(document.querySelectorAll("#setDlg button")).filter(b => b.textContent === "All")[0].click()`); await sleep(300);
  await A.ev(`(function(){ var g = document.querySelector('.setgroup[data-group="backup"]'); g.open = true; document.getElementById("syncUrl").scrollIntoView({ block: "start" }); })()`); await sleep(500); await shot(A, "6-settings");
} catch (e) { console.log(e.stack); } finally { if (A) await A.close(); if (B) await B.close(); await srv.close(); process.exit(0); }
