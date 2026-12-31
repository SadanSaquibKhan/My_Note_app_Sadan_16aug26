/* Where the lanes of the night to 31 Dec 2026 meet, on the glass (the scenes without a screen are in joint.mjs).
   pens     his own pens are changed on the laptop and arrive on the tablet; the next change on the tablet must not write its old list over them
   typing   a backup file is being taken in; he has closed Settings meanwhile and writes on: his words and his stroke stay
   Run: node tests/all.mjs joint   (ONLY=pens|typing for one head) */
import { fileURLToPath } from "node:url"; import { writeFileSync, mkdtempSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
import { sleep, kit, line } from "./_browser.mjs"; import { openDevice } from "./_twodev.mjs"; import { startSyncServer } from "./_syncserver.mjs";
const T = kit(), only = process.env.ONLY || "", want = k => !only || only === k, dir = mkdtempSync(join(tmpdir(), "joint-")); let A, B, srv;
try {
  A = await openDevice("tablet");
  const p = await A.call(async () => { const C = MarginCore, nb = await C.createNotebook("Physics", "blue"), n = (await C.notesIn(nb.id))[0]; await C.saveNote(n.id, { html: "<p>first line</p><p>second line</p>" }); return { nb: nb.id, n: n.id }; });
  if (want("typing")){
    T.head("he writes while a backup file is still coming in:");
    const text = await A.call(async () => (await MarginCore.exportFile({ bytes: "all" })).text()), f = join(dir, "margin-notes.json"); writeFileSync(f, text);
    await A.reload(); await A.open(p.nb, p.n); await A.ev(`(function(){ const was = MarginCore.importFile; window.__in = 0; MarginCore.importFile = function(){ const a = arguments; window.__in = 1; return new Promise(r => { window.__go = r; }).then(() => was.apply(null, a)); }; })()`);
    const { root } = await A.cdp.send("DOM.getDocument", { depth: 0 }), { nodeId } = await A.cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#importFile" }); await A.cdp.send("DOM.setFileInputFiles", { nodeId, files: [f] });
    await A.wait("window.__in === 1", "the file is being read"); await A.caret("second line"); await A.type(" and TYPEDNOW", 5);
    const b = await A.call(() => { const r = document.getElementById("paper").getBoundingClientRect(); return { x: r.left + 200, y: r.top + r.height * .6 }; }); await A.pen(line(b.x, b.y, b.x + 160, b.y + 30, 6));
    /* he does not stop for it: what is typed while the report is being put on the screen is on its way to storage for up to five seconds */
    await A.caret("TYPEDNOW"); await A.ev("window.__go()"); let long = ""; for (let i = 0; i < 60 && !(await A.ev(`/file|already/i.test(document.getElementById("noticeText").textContent)`)); i++){ await A.type(" w" + i, 0); long += " w" + i; }
    await A.wait(`/file|already/i.test(document.getElementById("noticeText").textContent)`, "the report"); await sleep(2500);
    T.eq("his words are on the page", /TYPEDNOW/.test(await A.bodyText()), await A.bodyText()); T.eq("and in storage, once", (await A.note(p.n)).html.split("TYPEDNOW").length === 2, (await A.note(p.n)).html);
    const all = (await A.note(p.n)).html.replace(/&nbsp;|\u00a0/g, " "); T.eq("what he typed while it finished is there to the last word", long && all.includes("TYPEDNOW" + long), [long, all]);
    const k = await A.ink(p.n); T.eq("the stroke too", !!k && k.n === 1, k);
  }
  if (want("pens")){
    T.head("his own pens, changed on the other device:");
    srv = await startSyncServer({ workerPath: fileURLToPath(new URL("../sync-server/worker.js", import.meta.url)) }); await A.syncOn(srv.url); B = await openDevice("laptop"); await B.syncOn(srv.url);
    for (let i = 0; i < 2; i++){ await A.sync(); await B.sync(); }
    const pens = d => d.call(async () => (await MarginCore.getMeta("presets", null) || []).map(x => x.name || x.label || ""));
    await A.call(async () => { const l = await MarginCore.getMeta("presets", null) || []; return MarginCore.setMeta("presets", l.concat({ name: "Tablet pen", tool: "pen", colour: "blue", width: 2 })); }); await A.sync(); await A.reload(); await A.sync(); await B.sync(); await B.reload(); await sleep(500);
    await B.call(async () => { const l = await MarginCore.getMeta("presets", null); return MarginCore.setMeta("presets", l.concat({ name: "Laptop pen", tool: "pen", colour: "red", width: 3 })); }); await B.sync(); await A.sync(); await sleep(1500);
    T.eq("it has arrived in the tablet's storage", (await pens(A)).includes("Laptop pen"), await pens(A));
    const shown = await A.ev(`document.getElementById("penPresets").children.length`), have = (await pens(A)).length; T.eq("and the tablet has it in hand, without being opened anew: its next change of a pen writes the whole list", shown === have, [shown, have]);
  }
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { T.done(); try { for (const d of [A, B]) if (d) await d.close(); } catch {} rmSync(dir, { recursive: true, force: true }); process.exit(process.exitCode || 0); }
