import { rig, sleep } from "./rig.mjs"; import { writeFileSync } from "node:fs";
const root = process.argv[2], tag = process.argv[3]; const R = await rig(root, { w: 779, h: 1244, dpr: 1.5 }); const { ev, call } = R.kit;
const shot = async (cdp, name, clip) => { const p = await cdp.send("Page.captureScreenshot", Object.assign({ format: "png" }, clip ? { clip: Object.assign({ scale: 1 }, clip) } : {})); writeFileSync(`${process.env.OUT || "/tmp"}/look_${tag}_${name}.png`, Buffer.from(p.data, "base64")); };
try { const cdp = await R.tab();
  const fx = await call(cdp, async function(){ const C = MarginCore; const nb = await C.createNotebook("__look", "slate"); const n = (await C.notesIn(nb.id))[0]; const c = await C.getMeta("cfg", {}) || {}; c.favBar = true; c.favTools = ["pen_ink", "pen_blue", "hl_amber", "eraser", "lasso", "undo"]; c.simpleSet = false; await C.setMeta("cfg", c); return { nb: nb.id, n: n.id }; });
  await R.open(cdp, fx.nb, fx.n, { settle: 1500, immerse: true });
  await ev(cdp, `(function(){ const s = document.getElementById("eraseMode"); s.value = "area"; s.dispatchEvent(new Event("change", { bubbles: true })); const b = document.querySelector('#favBar button[data-fav="eraser"]'); b.click(); b.click(); })()`); await sleep(400);
  const r = await call(cdp, function(){ const a = document.getElementById("favBar").getBoundingClientRect(), b = document.getElementById("favPop").getBoundingClientRect(); return { x: Math.max(0, Math.min(a.left, b.left) - 10), y: Math.max(0, Math.min(a.top, b.top) - 10), width: Math.max(a.right, b.right) - Math.min(a.left, b.left) + 20, height: Math.max(a.bottom, b.bottom) - Math.min(a.top, b.top) + 20 }; });
  await shot(cdp, "menu2", r);
  await ev(cdp, `(function(){ const b = document.getElementById("setBtn") || document.getElementById("settingsBtn"); if (b) b.click(); })()`); await sleep(500);
  const ids = await call(cdp, function(){ const g = Array.from(document.querySelectorAll("details.setgroup")).map(d => d.dataset.group + (d.open ? "+" : "")); const d = document.querySelector('details[data-group="hand"]'); document.querySelectorAll("details.setgroup").forEach(x => x.open = false); if (d) d.open = true; const s = document.getElementById("setSmooth"); if (s) s.scrollIntoView({ block: "start" }); const open = s && s.offsetParent; return { g, open: !!open }; });
  await sleep(300); await shot(cdp, "hand");
  console.log(JSON.stringify(ids));
} finally { await R.stop(); }
