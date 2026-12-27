/* three pages full of handwriting; a finger drags across the join: how long is the app busy, and what is the worst single pause */
import { rig, sleep } from "./rig.mjs"; import { touchDrag } from "../../tests/_browser.mjs";
const root = process.argv[2], tag = process.argv[3], heavy = Number(process.argv[4] || 700); const R = await rig(root, { w: 779, h: 1244, dpr: 2.25 }); const { ev, call } = R.kit;
try { const cdp = await R.tab(); await cdp.send("Performance.enable"); const met = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(m => [m.name, m.value]));
  const fx = await call(cdp, async function(heavy){ const C = MarginCore; const nb = await C.createNotebook("__turn", "slate"); const s1 = (await C.sectionsIn(nb.id))[0]; const first = (await C.notesIn(nb.id))[0]; const ids = [];
    for (let pn = 0; pn < 4; pn++){ const n = pn ? await C.createNote(nb.id, "P" + pn, s1.id) : first; await C.saveNote(n.id, { title: "P" + pn, sectionId: s1.id, html: "<p>page " + pn + "</p>" }); const a = await C.getPageInk(n.id, { create: true }); const strokes = [];
      for (let k = 0; k < heavy; k++){ const s = C.newStroke("pen", "ink", 2.2); const x0 = 40 + (k % 28) * 25, y0 = 60 + Math.floor(k / 28) * 56 * (700 / heavy > 1 ? 1 : 700 / heavy); for (let i = 0; i < 16; i++) s.pts.push(Math.round((x0 + i * .8 + Math.sin(i + k + pn) * 4) * 100) / 100, Math.round((y0 + Math.cos(i * .9 + k) * 7) * 100) / 100, Math.round((.3 + .2 * Math.sin(i)) * 100) / 100); strokes.push(s); }
      await C.saveAsset(a.id, { strokes }); ids.push(n.id); } return { nb: nb.id, ids }; }, heavy);
  await R.open(cdp, fx.nb, fx.ids[0], { immerse: true, settle: 2500 });
  await ev(cdp, `window.__long = []; new PerformanceObserver(l => l.getEntries().forEach(e => __long.push(Math.round(e.duration)))).observe({ type: "longtask" }); 1`);
  const out = [];
  for (let k = 0; k < 3; k++){ await ev(cdp, "__long.length = 0"); const a = await met(); for (let d = 0; d < 3; d++){ await touchDrag(cdp, { x: 390, y0: 1000, y1: 300, steps: 40, stepMs: 12 }); await sleep(500); } await sleep(900); const b = await met();
    out.push(`page ${(await ev(cdp, "document.getElementById('body').dataset.noteId")) === fx.ids[k + 1] ? "turned" : "NOT turned"}: script ${((b.ScriptDuration - a.ScriptDuration) * 1000).toFixed(0)} ms, pauses over 50 ms: [${(await ev(cdp, "__long")).join(" ")}]`); }
  console.log(tag, heavy, "strokes a page |", out.join(" | "), "|", await ev(cdp, "JSON.stringify(window.MarginDiag && { light: MarginDiag.lightTurns, full: MarginDiag.fullTurns, ms: MarginDiag.lightMs || MarginDiag.lastLightMs })"));
} finally { await R.stop(); }
