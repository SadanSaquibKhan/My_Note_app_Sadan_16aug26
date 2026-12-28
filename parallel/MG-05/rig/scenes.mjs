/* every screen, either build, both ways up, light and dark.
   node scenes.mjs <port> <tag> [filter] [--land] [--dark] */
import { tab, demo, sleep, penStroke, line } from "./lib.mjs";
const args = process.argv.slice(2), port = Number(args[0] || 8792), tag = args[1] || "now";
const filt = args.slice(2).filter(a => !a.startsWith("--"));
const land = args.includes("--land"), dark = args.includes("--dark");
const W = land ? 1244 : 779, H = land ? 779 : 1244, sfx = (land ? "_l" : "_p") + (dark ? "d" : "");
const T = await tab(port, { w: W, h: H });
const D = await demo(T);
const want = n => !filt.length || filt.some(f => n === f || (f.endsWith("*") && n.startsWith(f.slice(0, -1))));
const page = id => `#/nb/${D.nb}/note/${id}`;
async function open(hash){ await T.go(hash); if (dark) await T.ev(`document.body.classList.contains("dark") || (document.getElementById("themeBtn").click(), 1)`); else await T.ev(`!document.body.classList.contains("dark") || (document.getElementById("themeBtn").click(), 1)`); await sleep(350); }
const penAt = async (x, y) => { for (let i = 0; i < 5; i++){ await T.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x + i * 2, y: y + i, pointerType: "pen" }); await sleep(30); } await sleep(700); };
async function shot(n){ await T.shot(`${tag}_${n}${sfx}`); }
/* put the lists back the way a new day starts: all three open */
await T.go("#/"); await T.ev(`(function(){ if (window.__noop) return; })()`);
const S = {
  home: async () => { await open("#/"); await shot("home"); },
  nb: async () => { await open("#/nb/" + D.nb); await shot("nb"); },
  lists: async () => { await open(page(D.a1)); await sleep(500); await shot("lists"); },
  pen: async () => { await open(page(D.a1)); await penAt(W * .8, H * .7); await sleep(500); await shot("pen"); },
  typed: async () => { await open(page(D.a4)); await penAt(W * .8, H * .7); await T.ev(`document.getElementById("mode_type").click()`); await sleep(500); await shot("typed"); await T.ev(`document.getElementById("mode_auto").click()`); },
  photo: async () => { await open(page(D.a3)); await sleep(500); await penAt(W * .8, H * .7); await shot("photo"); },
  immerse: async () => { await open(page(D.a1)); await T.ev(`document.getElementById("immerseBtn").click()`); await sleep(500); await shot("immerse"); },
  setS: async () => { await open(page(D.a1)); await T.ev(`document.getElementById("setBtn").click()`); await sleep(500); await shot("setS"); },
  setA: async () => { await open(page(D.a1)); await T.ev(`document.getElementById("setBtn").click()`); await sleep(300); await T.ev(`document.getElementById("setAll").click()`); await sleep(400); await shot("setA"); await T.ev(`document.getElementById("setSimple").click()`); },
  data: async () => { await open(page(D.a1)); await T.ev(`document.getElementById("dataBtn").click()`); await sleep(500); await shot("data"); },
  jump: async () => { await open(page(D.a1)); await T.ev(`document.getElementById("switchBtn").click()`); await sleep(500); await shot("jump"); },
  sheet: async () => { await open(page(D.a1)); await penAt(W * .8, H * .7); await T.ev(`document.getElementById("pracBtn").click()`); await sleep(1100); await shot("sheet"); },
  short: async () => { await open(page(D.a2)); await penAt(W * .8, H * .7); await T.ev(`document.getElementById("sumBtn").click()`); await sleep(1100); await shot("short"); },
  star: async () => { await open("#/starred"); await shot("star"); },
  trash: async () => { await open("#/trash"); await shot("trash"); },
  nbdlg: async () => { await open("#/"); await T.ev(`document.getElementById("addNotebook").click()`); await sleep(400); await shot("nbdlg"); },
};
for (const n of Object.keys(S)) if (want(n)){ try { await S[n](); } catch (e) { console.log("scene", n, String(e).slice(0, 200)); } }
if (T.errors.length) console.log("errors:", T.errors.slice(0, 6));
await T.close();
