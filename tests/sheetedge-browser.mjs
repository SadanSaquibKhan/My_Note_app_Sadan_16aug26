/* Beside the paper of a sheet nothing is written (2 Jan 2027), as beside a page since b232. Lying down a working sheet has the desk on both sides. What was written there was kept left of the sheet, to be seen only
   like that: held upright it was gone. Run: node tests/browser-run.mjs sheetedge */
import { openTab, makeFixture, openNote, ev, call, sleep, penStroke, line, kit } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 1400, height: 827, dpr: 1 }), c = tab.cdp;
const count = id => call(c, async id => { const l = await MarginCore.practicesFor(id); let n = 0; for (const x of l) n += ((await MarginCore.workInk(x.id)).strokes || []).length; return n; }, id);
const box = () => call(c, () => { const p = document.getElementById("pracPaper").getBoundingClientRect(), s = document.getElementById("pracLive").getBoundingClientRect(); return { l: p.left, r: p.right, t: p.top, b: p.bottom, sl: s.left, sr: s.right }; });
const write = async (x0, x1, y) => { await penStroke(c, line(x0, y, x1, y + 8, 10)); await sleep(900); };
try {
  await c.send("Emulation.setDeviceMetricsOverride", { width: 1400, height: 827, deviceScaleFactor: 1, mobile: false });
  const fx = await makeFixture(c, { pages: 2, lines: 5 }); await openNote(c, fx, 0, { immerse: false, settle: 900 }); await ev(c, `document.getElementById("pracBtn").click(); 1`); await sleep(1600);
  const b = await box(), y = b.t + 70; T.eq("(lying down there is desk on both sides of the sheet)", b.sl - b.l > 80 && b.r - b.sr > 80, b);
  await write(b.sl + 60, b.sl + 220, y); const on = await count(fx.pages[0].id); T.eq("on the paper the pen writes", on === 1, on);
  await ev(c, `window.__said = []; (window.__saw = new MutationObserver(l => l.forEach(m => __said.push(m.target.textContent)))).observe(document.body, { childList: true, subtree: true, characterData: true }); 1`);
  await write(b.sl - 200, b.sl - 60, y + 40); await write(b.sr + 50, b.sr + 180, y + 40); const off = await count(fx.pages[0].id); T.eq("left and right of it nothing is written", off === 1, off);
  T.eq("  and a line says why", await ev(c, `[...document.querySelectorAll("*")].some(e => !e.children.length && /beside the page/.test(e.textContent)) || __said.some(t => /beside the page/.test(t))`));
  await write(b.sl + 8, b.sl - 70, y + 80); T.eq("begun on the paper, a stroke may run over its edge", await count(fx.pages[0].id) === 2, await count(fx.pages[0].id));
  await ev(c, `document.getElementById("tool_eraser").click(); 1`); await sleep(200); await penStroke(c, line(b.sl - 90, y + 4, b.sl + 200, y + 4, 24)); await sleep(900); T.eq("the eraser may come from beside it", await count(fx.pages[0].id) === 1, await count(fx.pages[0].id));
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 400)); } finally { await tab.close(); T.done(); }
