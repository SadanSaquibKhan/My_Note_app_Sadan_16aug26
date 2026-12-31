import { openTab, makeFixture, openNote, call, ev, sleep, penStroke, line, kit } from "./_browser.mjs"; import { writeFileSync } from "node:fs";
const tab = await openTab({ width: 876, height: 1300 }), cdp = tab.cdp;
try { const fx = await makeFixture(cdp, { pages: 4, lines: 20 }); await openNote(cdp, fx, 1, { immerse: false, settle: 1200 });
 if (process.env.Z) { await ev(cdp, `document.getElementById("zoomOut") ? [1,2,3].forEach(()=>document.getElementById("zoomOut").click()) : 0`); await sleep(800); }
 const w = await call(cdp, () => { const p = document.querySelector("#body p:nth-of-type(3)").getBoundingClientRect(); return { l: p.left, t: p.top, r: p.right, b: p.bottom }; });
 await penStroke(cdp, line(w.l, w.b, w.l + 200, w.b, 20)); await sleep(700);
 await ev(cdp, `window.print = function(){ window.__p = 1; }; 0`);
 await call(cdp, () => document.getElementById("printBtn").click()); await sleep(2500);
 const r = await cdp.send("Page.printToPDF", { printBackground: true, preferCSSPageSize: true, paperWidth: +(process.env.PW||8.27), paperHeight: +(process.env.PH||11.69) }); writeFileSync("/tmp/print.pdf", Buffer.from(r.data, "base64")); console.log("ok", r.data.length);
} finally { await tab.close(); }
