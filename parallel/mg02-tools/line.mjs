/* writes the same words with a synthetic pen (240 reports a second, several to a frame) and measures what comes out */
import { rig, sleep } from "./rig.mjs"; import { write, truth } from "../../tests/_penhand.mjs"; import { writeFileSync } from "node:fs";
const root = process.argv[2], tag = process.argv[3], opt = Object.assign({ w: 779, h: 1244, dpr: 2.25 }, JSON.parse(process.argv[4] || "{}")); const heavy = Number(opt.heavy ?? 700);
const R = await rig(root, opt); const { ev, call } = R.kit; const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)], p95 = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length * .95)];
const lines = ["the quick brown fox jumps", "aegoskz mwtrn 0123456789", "V = I R  k = 2.5  SNR"];
try {
  const cdp = await R.tab();
  const fx = await call(cdp, async function(heavy){ const C = MarginCore; const nb = await C.createNotebook("__line", "slate"); const n = (await C.notesIn(nb.id))[0]; const a = await C.getPageInk(n.id, { create: true }); const strokes = [];
    for (let k = 0; k < heavy; k++){ const s = C.newStroke("pen", "ink", 2.2); const x0 = 40 + (k % 40) * 18, y0 = 420 + Math.floor(k / 40) * 34; for (let i = 0; i < 14; i++) s.pts.push(Math.round((x0 + i + Math.sin(i + k) * 4) * 10) / 10, Math.round((y0 + Math.cos(i * .9 + k) * 7) * 10) / 10, .3 + .2 * Math.sin(i)); strokes.push(s); }
    await C.saveAsset(a.id, { strokes }); await C.setMeta("dark", false); return { nb: nb.id, n: n.id }; }, heavy);
  await R.open(cdp, fx.nb, fx.n, { immerse: true, settle: 1300 });
  const errs = []; await cdp.send("Runtime.evaluate", { expression: "window.__err=[]; window.addEventListener('error', e => __err.push(String(e.message)))" });
  for (const zoom of opt.zooms || [1, .71]){
    await ev(cdp, `document.getElementById("zoomLabel").click()`); await sleep(200);
    if (zoom !== 1){ for (let i = 0; i < 2; i++){ const z = await ev(cdp, `parseFloat(document.getElementById("zoomLabel").textContent)`); if (z <= zoom * 100 + 6) break; await ev(cdp, `document.getElementById("zoomOut").click()`); await sleep(150); } }
    await sleep(500);
    const g = await call(cdp, function(){ const p = document.getElementById("paper"), z = parseFloat(p.style.getPropertyValue("--z")) || 1, sh = p.querySelector(".sheet").getBoundingClientRect(), pr = p.getBoundingClientRect(); const D = window.MarginDiag; const inset = D && D.inkInset ? D.inkInset() : 0; return { z, ox: sh.left - inset * z, oy: sh.top, top: pr.top, h: pr.height, label: document.getElementById("zoomLabel").textContent }; });
    const y0 = zoom === 1 ? 40 : 210;
    const all = []; lines.forEach((t, k) => write(t, { x: 45, y: y0 + 40 + k * 44, xh: 13, hz: 240, seed: 3 + k, wobble: .03 }).forEach(s => all.push(s)));
    const T = []; lines.forEach((t, k) => truth(t, { x: 45, y: y0 + 40 + k * 44, xh: 13, hz: 240, seed: 3 + k, wobble: .03 }).forEach(s => T.push(s)));
    const before = await ev(cdp, `MarginCore.getPageInk(${JSON.stringify(fx.n)}).then(a => a.strokes.length)`);
    const res = await call(cdp, async function(all, g){
      const sc = document.getElementById("paper"); const out = { down: [], move: [], up: [], late: [] }; const E = (type, q, co) => new PointerEvent(type, { pointerId: 7, pointerType: "pen", isPrimary: true, bubbles: true, cancelable: true, buttons: type === "pointerup" ? 0 : 1, button: type === "pointermove" ? -1 : 0, pressure: type === "pointerup" ? 0 : q.p, clientX: g.ox + q.x * g.z, clientY: g.oy + q.y * g.z, coalescedEvents: co || [] });
      const at = q => document.elementFromPoint(g.ox + q.x * g.z, g.oy + q.y * g.z) || sc; const frame = () => new Promise(r => requestAnimationFrame(r)); const T = (k, f) => { const t = performance.now(); f(); out[k].push(performance.now() - t); };
      const h = all[0][0]; at(h).dispatchEvent(E("pointerover", { ...h, p: 0 })); await new Promise(r => setTimeout(r, 700));
      let n = 0; for (const s of all){ T("down", () => at(s[0]).dispatchEvent(E("pointerdown", s[0]))); let i = 1; while (i < s.length){ const end = s[i].t + 8.3, co = []; while (i < s.length && s[i].t <= end) co.push(s[i++]); const last = co[co.length - 1]; T("move", () => sc.dispatchEvent(E("pointermove", last, co.map(q => E("pointermove", q))))); if (n++ % 4 === 0) await frame(); } T("up", () => sc.dispatchEvent(E("pointerup", s[s.length - 1]))); await frame(); }
      return out; }, all, g);
    await sleep(1600);
    const png = await cdp.send("Page.captureScreenshot", { format: "png" }); writeFileSync(`${process.env.OUT || "/tmp"}/line_${tag}_${zoom === 1 ? 100 : 71}.png`, Buffer.from(png.data, "base64"));
    const strokes = (await ev(cdp, `MarginCore.getPageInk(${JSON.stringify(fx.n)}).then(a => a.strokes)`)).slice(before);
    const ten = await ev(cdp, `(() => { try { return 0.1; } catch (e) { return .1; } })()`);
    const curve = p => { const n = p.length/3, o = [[p[0],p[1]]]; for (let i = 0; i < n-1; i++){ const a = i>0?i-1:i, d = i+2<n?i+2:i+1; const [x0,y0,x1,y1,x2,y2,x3,y3] = [a,i,i+1,d].flatMap(k => [p[k*3],p[k*3+1]]); for (let k = 1; k <= 8; k++){ const t = k/8, m = 1-t; o.push([m*m*m*x1+3*m*m*t*(x1+(x2-x0)*ten)+3*m*t*t*(x2-(x3-x1)*ten)+t*t*t*x2, m*m*m*y1+3*m*m*t*(y1+(y2-y0)*ten)+3*m*t*t*(y2-(y3-y1)*ten)+t*t*t*y2]); } } return o; };
    const sg = (q,a,b) => { const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy; let t=l?((q[0]-a[0])*dx+(q[1]-a[1])*dy)/l:0; t=Math.max(0,Math.min(1,t)); return Math.hypot(q[0]-a[0]-t*dx,q[1]-a[1]-t*dy); };
    const D = []; let pts = 0; strokes.forEach((s, k) => { pts += s.pts.length/3; if (!T[k] || T[k].length < 4 || s.pts.length < 6) return; const C = curve(s.pts); for (const [A, B] of [[C, T[k]], [T[k], C]]) for (let i = 0; i < A.length; i += Math.max(1, Math.floor(A.length/80))){ let b = 1e9; for (let j = 1; j < B.length; j++) b = Math.min(b, sg(A[i], B[j-1], B[j])); D.push(b); } });
    console.log(`${tag} ${g.label}  strokes ${strokes.length}/${all.length}  distance from the pen, units: mean ${(D.reduce((a,b)=>a+b,0)/D.length).toFixed(3)} worst 5% ${p95(D).toFixed(3)} max ${Math.max(...D).toFixed(2)}  points a stroke ${(pts/strokes.length).toFixed(1)}  | ms: down ${med(res.down).toFixed(2)} move ${med(res.move).toFixed(2)} (95% ${p95(res.move).toFixed(2)}) lift ${med(res.up).toFixed(2)} (95% ${p95(res.up).toFixed(2)})`);
  }
  console.log(tag, "errors:", JSON.stringify(await ev(cdp, "window.__err")));
} finally { await R.stop(); }
