/* On a phone (2 Jan 2027): nothing that can be tapped may stand outside the screen. The row of a sheet ran out of it, and with it the cross that puts the sheet away; on Home "New notebook" was cut through.
   And the first card of somebody new stands alone, at every size. Run: node tests/browser-run.mjs phone */
import { openTab, ev, call, sleep, waitFor, makeFixture, openNote, kit, APP } from "./_browser.mjs";
const T = kit();
const outside = (c, sel) => call(c, function(sel){ return [...document.querySelectorAll(sel)].filter(e => e.offsetWidth && getComputedStyle(e).visibility !== "hidden").map(e => { const r = e.getBoundingClientRect(); return [e.id || e.textContent.trim().slice(0, 16), Math.round(r.left), Math.round(r.right)]; }).filter(x => x[1] < 0 || x[2] > innerWidth); }, sel);
for (const [W, H] of [[390, 800], [360, 740]]){
  T.head(W + " wide:");
  const tab = await openTab({ width: W, height: H }), c = tab.cdp; await c.send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: true }); await sleep(300);
  try {
    const fx = await makeFixture(c, { pages: 2, lines: 5 }); await call(c, async function(nb){ const C = MarginCore; for (const n of ["Chemistry", "English", "A notebook with a long name in it"]) await C.createNotebook(n); }, fx.nbId);
    await ev(c, `document.getElementById("chromeHome").click(); 1`); await sleep(900);
    T.eq("Home: every button of its rows is on the screen", !(await outside(c, ".lhbar button, .homebar button, .homeboard .railfoot .row, .homecard")).length, await outside(c, ".lhbar button, .homebar button, .homeboard .railfoot .row, .homecard"));
    const row = await call(c, () => { const b = [...document.querySelectorAll(".lhbar button")].filter(e => e.offsetWidth), t = b.map(e => Math.round(e.getBoundingClientRect().top)); return { n: b.length, one: Math.max(...t) - Math.min(...t) < 12, add: !!document.getElementById("homeAddNb").offsetWidth }; });
    T.eq("  the notebooks' row is one row, and a new notebook can be made from it", row.one && row.add, row);
    await ev(c, `document.querySelector(".lhbar button").click(); 1`); await sleep(400);
    T.eq("  to open a file stands behind its three dots", await ev(c, `[...document.querySelectorAll(".m5item, .m5menu button")].some(b => b.offsetWidth && b.textContent.trim() === "Open a file")`)); await ev(c, `document.body.click(); 1`);
    await openNote(c, fx, 0, { immerse: false, settle: 800 }); await ev(c, `document.getElementById("sumBtn").click(); 1`); await sleep(1500);
    const head = await outside(c, "#pracHead button"), has = await call(c, () => ["pracKindWork", "pracKindSum", "pracAdd", "snap_full", "pracMore", "pracClose"].filter(i => !document.getElementById(i).offsetWidth));
    T.eq("a short note opens: every button of its row is on the screen", !head.length && !has.length, [head, has]);
    const x = await call(c, () => { const r = document.getElementById("pracClose").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x[0], y: x[1] }] }); await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(900);
    T.eq("  and a tap on the cross puts it away", await ev(c, `document.getElementById("pracSheet").hidden || document.getElementById("pracSheet").getBoundingClientRect().height < 4 || document.getElementById("pracSheet").getBoundingClientRect().top >= innerHeight - 2`));
    await ev(c, `document.getElementById("chromeHome").click(); 1`); await sleep(500); await call(c, function(){ const b = document.getElementById("homeFind"); b.focus(); b.value = "fox"; b.dispatchEvent(new Event("input", { bubbles: true })); }); await sleep(1100);
    const f = await call(c, () => { const l = [...document.querySelectorAll("#searchBar label")]; return { out: l.filter(e => e.getBoundingClientRect().right > innerWidth).length, twice: l.filter(e => e.getBoundingClientRect().height > 30).length, n: l.length }; });
    T.eq("search: its choices on the screen, none broken into two lines", f.n === 4 && !f.out && !f.twice, f);
  } catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 400)); } finally { await tab.close(); }
}
T.head("somebody new, with nothing in the app:");
for (const [W, H] of [[390, 800], [876, 1351], [1280, 800]]){
  const tab = await openTab({ width: W, height: H }), c = tab.cdp; await c.send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  try {
    await c.send("Page.navigate", { url: "about:blank" }); await sleep(300); await c.send("Storage.clearDataForOrigin", { origin: new URL(APP).origin, storageTypes: "indexeddb,local_storage" });
    await c.send("Page.navigate", { url: APP + "?t=" + Date.now() }); await waitFor(c, `typeof MarginCore === "object" && !!document.querySelector(".welcome")`, "the first card"); await sleep(900);
    const s = await call(c, () => { const w = document.querySelector(".welcome").getBoundingClientRect(); return { kids: [...document.getElementById("homeBoard").children].filter(e => e.offsetHeight).map(e => e.id), off: Math.round(Math.abs(w.left + w.right - innerWidth) / 2), btn: [...document.querySelectorAll(".welcome button")].map(b => b.textContent) }; });
    T.eq(W + " wide: only the card, in the middle", s.kids.join() === "homeBooks" && s.off <= 4 && s.btn.includes("Make my first notebook") && s.btn.includes("Look at an example"), s);
    if (W === 876){
      const t = await call(c, async function(){ const C = MarginCore, nb = await C.createNotebook("Gone"); await C.deleteNotebook(nb.id); document.getElementById("chromeHome").click(); await new Promise(r => setTimeout(r, 900)); return [!!document.querySelector(".welcome"), !!document.getElementById("trashRow").offsetWidth, document.getElementById("trashCount").textContent]; });
      T.eq("  with something in the trash the way to it is there", t[0] && t[1] && t[2] !== "0", t);
      await ev(c, `document.querySelector(".welcome .btn.primary").click(); 1`); await sleep(500); T.eq("  the first notebook is offered a name one can read", /^Notebook 1$/.test(await ev(c, `(document.querySelector("dialog[open] input[type=text]") || {}).value || ""`)), await ev(c, `(document.querySelector("dialog[open] input[type=text]") || {}).value || ""`));
    }
  } catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 400)); } finally { await tab.close(); }
}
T.done();
