import { rig, sleep } from "./rig.mjs"; import { write, truth } from "../../tests/_penhand.mjs"; import { writeFileSync } from "node:fs";
const root = process.argv[2], tag = process.argv[3]; const R = await rig(root, { w: 779, h: 1244, dpr: 2.25 }); const { ev, call } = R.kit;
const shot = async (cdp, name, clip) => { const p = await cdp.send("Page.captureScreenshot", Object.assign({ format: "png" }, clip ? { clip: Object.assign({ scale: 1 }, clip) } : {})); writeFileSync(`${process.env.OUT || "/tmp"}/look_${tag}_${name}.png`, Buffer.from(p.data, "base64")); };
try { const cdp = await R.tab();
  const words = []; ["the slope is linear", "V = I R at 25 C", "noise 4kTR"].forEach((t, k) => write(t, { x: 60, y: 130 + k * 56, xh: 16, hz: 60, seed: 4 + k, wobble: .03 }).forEach(s => { const p = []; s.forEach((q, i) => p.push(+q.x.toFixed(2), +q.y.toFixed(2), .5)); words.push(p); }));
  const fx = await call(cdp, async function(words){ const C = MarginCore; const nb = await C.createNotebook("__look", "slate"); const n = (await C.notesIn(nb.id))[0]; await C.saveNote(n.id, { html: "<p> </p>" }); const a = await C.getPageInk(n.id, { create: true }); await C.saveAsset(a.id, { strokes: words.map((p, i) => { const s = C.newStroke("pen", i % 9 > 6 ? "blue" : "ink", 3.2); s.pts = p; return s; }) }); await C.setMeta("backupSnooze", Date.now() + 9e9); return { nb: nb.id, n: n.id }; }, words);
  await R.open(cdp, fx.nb, fx.n, { settle: 1500, immerse: true });
  const o = await call(cdp, function(){ const p = document.getElementById("paper"), z = parseFloat(p.style.getPropertyValue("--z")) || 1, r = p.querySelector(".sheet").getBoundingClientRect(); return { x: r.left - MarginDiag.inkInset() * z, y: r.top, z }; });
  const M = (type, x, y, b) => cdp.send("Input.dispatchMouseEvent", { type, x: o.x + x * o.z, y: o.y + y * o.z, pointerType: "pen", force: b ? .5 : 0, button: b ? "left" : "none", buttons: b, clickCount: b ? 1 : 0 });
  await M("mouseMoved", 300, 60, 0); await sleep(500);
  await ev(cdp, `document.getElementById("tool_eraser").click(); (function(){ const s = document.getElementById("eraseMode"); s.value = "area"; s.dispatchEvent(new Event("change", { bubbles: true })); })()`); await sleep(200);
  await M("mouseMoved", 150, 118, 0); await sleep(150); await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: o.x + 150 * o.z, y: o.y + 118 * o.z, button: "left", buttons: 1, clickCount: 1, pointerType: "pen", force: .5 });
  for (let i = 1; i <= 14; i++){ await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: o.x + (150 + i * 3) * o.z, y: o.y + (118 + i * .4) * o.z, button: "left", buttons: 1, pointerType: "pen", force: .5 }); await sleep(12); }
  await sleep(150); await shot(cdp, "ring", { x: 0, y: o.y, width: 520, height: 300 });
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: o.x + 192 * o.z, y: o.y + 123.6 * o.z, button: "left", buttons: 0, clickCount: 1, pointerType: "pen" }); await sleep(300);
  await ev(cdp, `(function(){ const b = document.querySelector('#favBar button[data-fav="eraser"]'); if (b) b.click(); else document.getElementById("toolsBtn")?.click(); })()`); await sleep(400);
  await shot(cdp, "menu");
  console.log(await ev(cdp, `JSON.stringify({ fav: !!document.querySelector('#favBar button[data-fav="eraser"]'), pop: document.getElementById("favPop")?.hidden, pressed: document.querySelector('#inkTools [aria-pressed="true"]')?.id })`));
} finally { await R.stop(); }
