/* one look at anything: node steps.mjs <port> <tag> <step> [<step> …] [--land] [--dark]
   steps: a1|a2|a3|a4|home (open), pen (hover), tap:<css>, hold:<css>, ptap:<css> (pen), drag:<css>:x,y, key:<k>, js:<code>, say:<expr>, wait:<ms>, shot:<name> */
import { tab, demo } from "./lib.mjs";
const a = process.argv.slice(2), port = +a[0], tag = a[1], land = a.includes("--land"), dark = a.includes("--dark");
const W = land ? 1244 : 779, H = land ? 779 : 1244, sleep = ms => new Promise(r => setTimeout(r, ms));
const T = await tab(port, { w: W, h: H }), D = await demo(T);
const at = async css => T.ev(`(function(){ var e = document.querySelector(${JSON.stringify(css)}); if (!e) return null; var r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
const mouse = (type, x, y, more) => T.cdp.send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" ? "none" : "left", clickCount: 1, ...more });
async function press(css, ms, pen){ const p = await at(css); if (!p) { console.log("not there:", css); return; } const o = pen ? { pointerType: "pen" } : {};
  await mouse("mouseMoved", p[0], p[1], o); await mouse("mousePressed", p[0], p[1], { ...o, buttons: 1 }); await sleep(ms); await mouse("mouseReleased", p[0], p[1], o); await sleep(260); }
await T.ev(`localStorage.removeItem("margin-m5")`); await T.go("#/");
for (const s of a.slice(2)){
  if (s.startsWith("--")) continue;
  const i = s.indexOf(":"), k = i < 0 ? s : s.slice(0, i), v = i < 0 ? "" : s.slice(i + 1);
  if (/^a[1-4]$/.test(k)){ await T.go("#/nb/" + D.nb + "/note/" + D[k]).catch(() => {}); await sleep(700); }
  else if (k === "home") { await press("#chromeHome", 40); await sleep(500); }
  else if (k === "pen") { for (let j = 0; j < 5; j++){ await mouse("mouseMoved", W * .8 + j * 2, H * .7 + j, { pointerType: "pen" }); await sleep(30); } await sleep(900); }
  else if (k === "tap") await press(v, 40); else if (k === "ptap") await press(v, 40, true); else if (k === "hold") await press(v, 900);
  else if (k === "drag") { const c = v.lastIndexOf(":"), p = await at(v.slice(0, c)), q = v.slice(c + 1).split(",").map(Number); await mouse("mousePressed", p[0], p[1], { buttons: 1 }); for (let j = 1; j <= 12; j++){ await mouse("mouseMoved", p[0] + (q[0] - p[0]) * j / 12, p[1] + (q[1] - p[1]) * j / 12, { buttons: 1, button: "left" }); await sleep(16); } await mouse("mouseReleased", q[0], q[1]); await sleep(300); }
  else if (k === "key") { await T.cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: v }); await T.cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: v }); await sleep(200); }
  else if (k === "js") { await T.ev(`(function(){ ${v}; return 1; })()`); await sleep(300); }
  else if (k === "say") console.log(v.slice(0, 60), "=>", await T.ev(v));
  else if (k === "wait") await sleep(+v); else if (k === "shot") { if (dark) await T.ev(`document.body.classList.contains("dark") || (document.getElementById("themeBtn").click(), 1)`); await sleep(200); await T.shot(tag + "_" + v + (land ? "_l" : "_p") + (dark ? "_d" : "")); }
  else console.log("?", s);
}
if (T.errors.length) console.log("errors:", T.errors.slice(0, 5));
await T.close(); process.exit(0);
