/* Real browsers on real systems, for tests/webkit.mjs (b267): MARGIN_REAL=firefox | chrome | edge | safari | ipad | iphone

   Nobody who builds this app has a Mac, an iPad or a Windows computer at hand. The test machines at GitHub have all of them, and each browser brings its own WebDriver along
   (.github/workflows/real-systems.yml). What they say is the same language that Safari's engine speaks in _webkit.mjs, so the same walk goes through all of them.
   What this cannot show: a real pen on glass, a real hand beside it, a real microphone. */
import { spawn } from "node:child_process"; import { existsSync } from "node:fs"; import { join } from "node:path"; import { createServer as tcp } from "node:net";
import { sleep, talk } from "./_webkit.mjs"; export * from "./_webkit.mjs";
const E = process.env, WIN = process.platform === "win32", exe = n => n + (WIN ? ".exe" : ""), at = (dir, n) => { const p = dir && join(dir, exe(n)); return p && existsSync(p) ? p : n; }, CHROMIUM = ["--headless=new", "--window-size=900,1390", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--no-first-run"];
const apple = more => ({ bin: "/usr/bin/safaridriver", args: p => ["-p", String(p)], caps: { browserName: "safari", "webkit:WebRTC": { DisableInsecureMediaCapture: true }, ...more } });
export const KINDS = {
  firefox: { bin: at(E.GECKOWEBDRIVER, "geckodriver"), args: p => ["--port", String(p)], env: { MOZ_HEADLESS_WIDTH: "1600", MOZ_HEADLESS_HEIGHT: "1500" }, caps: { browserName: "firefox", "moz:firefoxOptions": { args: ["-headless"], prefs: { "media.navigator.streams.fake": true, "media.navigator.permission.disabled": true } } } },
  chrome: { bin: at(E.CHROMEWEBDRIVER, "chromedriver"), args: p => ["--port=" + p], caps: { browserName: "chrome", "goog:chromeOptions": { args: CHROMIUM } } },
  edge: { bin: at(E.EDGEWEBDRIVER, "msedgedriver"), args: p => ["--port=" + p], caps: { browserName: "MicrosoftEdge", "ms:edgeOptions": { args: CHROMIUM } } },
  safari: apple({}), ipad: apple({ platformName: "iOS", "safari:useSimulator": true, "safari:deviceType": "iPad" }), iphone: apple({ platformName: "iOS", "safari:useSimulator": true, "safari:deviceType": "iPhone" })
};
const K = KINDS[E.MARGIN_REAL], free = () => new Promise((yes, no) => { const t = tcp(); t.on("error", no); t.listen(0, "127.0.0.1", () => { const p = t.address().port; t.close(() => yes(p)); }); });
export const DRIVER = K && K.bin, MINI = DRIVER, XVFB = DRIVER;
export async function start({ width = 900, height = 1300 } = {}){
  const port = await free(), kid = spawn(K.bin, K.args(port), { stdio: E.MARGIN_REAL_LOUD ? "inherit" : "ignore", env: { ...E, ...K.env } }), B = "http://127.0.0.1:" + port; kid.on("error", e => console.log("the driver does not start: " + e.message));
  const rq = async (m, p, b) => { const r = await fetch(B + p, { method: m, body: m === "POST" ? JSON.stringify(b || {}) : undefined, headers: { "content-type": "application/json" } }), j = await r.json(); if (j.value && j.value.error) throw new Error(p.replace(/session\/[^/]*/, "") + " " + j.value.error + ": " + String(j.value.message).slice(0, 400)); return j.value; };
  for (let i = 0; i < 100; i++) try { await rq("GET", "/status"); break; } catch (e) { await sleep(200); }
  let s; for (let i = 0; !s; i++) try { s = await rq("POST", "/session", { capabilities: { alwaysMatch: K.caps } }); } catch (e) { if (i > 4) throw e; console.log("  (once more: " + e.message.slice(0, 160) + ")"); await sleep(15000); }       /* the first start of Safari on a fresh iPad takes its time */
  const S = "/session/" + s.sessionId;
  await rq("POST", S + "/timeouts", { script: 90000, pageLoad: 90000 }); if (!/^ip/.test(E.MARGIN_REAL)) await rq("POST", S + "/window/rect", { x: 0, y: 0, width, height: height + 90 }).catch(e => console.log("  (the window keeps its size: " + e.message.slice(0, 120) + ")"));
  const t = talk(rq, S, s, { files: true, stop: async () => { await Promise.race([rq("DELETE", S).catch(() => {}), sleep(4000)]); try { kid.kill(); } catch (e) {} await sleep(300); } }), wheel = t.wheel;
  t.wheel = (x, y, dy) => wheel(x, y, dy).catch(() => t.ev(`(document.getElementById("paper").scrollTop += ${dy}, 1)`));       /* Apple's driver knows no wheel */
  return t;
}
