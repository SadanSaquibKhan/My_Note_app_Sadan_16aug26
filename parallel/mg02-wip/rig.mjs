/* A debugging rig of its own: its own Chrome (port 9333), its own profile, its
   own web server (8791), so it never meets the browser suites. Real window at a
   real device scale factor (no emulation), which gives the tablet's fractional
   CSS width: 1752 px / 2.25 = 778.67. */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, normalize } from "node:path";
export const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png" };
export async function rig(root, { w = 779, h = 1244, dpr = 2.25, port = 8791, dbg = 9333, emulate = null, args = [] } = {}){
  const server = createServer(async (req, res) => { try { let p = decodeURIComponent((req.url || "/").split("?")[0]); if (p === "/") p = "/index.html";
      const f = normalize(join(root, p)); await stat(f); res.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream", "cache-control": "no-store" }); res.end(await readFile(f)); }
    catch (e) { res.writeHead(404); res.end("no"); } });
  await new Promise(r => server.listen(port, "127.0.0.1", r));
  const profile = mkdtempSync(join(tmpdir(), "mg02-rig-"));
  const chrome = spawn("/usr/bin/google-chrome", ["--headless=new", "--remote-debugging-port=" + dbg, "--user-data-dir=" + profile, "--no-first-run", "--no-default-browser-check",
    "--disable-gpu", "--no-sandbox", "--hide-scrollbars", `--window-size=${w},${h}`, `--force-device-scale-factor=${dpr}`, ...args, "about:blank"], { stdio: "ignore" });
  for (let i = 0; i < 80; i++){ try { await fetch(`http://127.0.0.1:${dbg}/json/version`); break; } catch (e) { await sleep(150); } }
  process.env.MARGIN_CDP = `http://127.0.0.1:${dbg}`; process.env.MARGIN_PORT = String(port);
  const kit = await import("/home/claude/my_note_app_sadan_16aug26/tests/_browser.mjs");
  const APP = `http://127.0.0.1:${port}/index.html`;
  async function tab(){
    const t = await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })).json();
    const cdp = await kit.Cdp.attach(t.webSocketDebuggerUrl);
    await cdp.send("Page.enable"); await cdp.send("Runtime.enable"); await cdp.send("Network.enable");
    await cdp.send("Network.setBypassServiceWorker", { bypass: true });
    if (emulate) await cdp.send("Emulation.setDeviceMetricsOverride", { width: emulate.w, height: emulate.h, deviceScaleFactor: emulate.dpr, mobile: false, screenWidth: emulate.w, screenHeight: emulate.h });
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__frame=0;window.__tf={};(function(){var st=CanvasRenderingContext2D.prototype.setTransform;CanvasRenderingContext2D.prototype.setTransform=function(a,b,c,d,e,f){var id=this.canvas&&this.canvas.id;if(id)window.__tf[id]={a:a,d:d,e:e,f:f};return st.apply(this,arguments);};})();` });
    await cdp.send("Page.navigate", { url: APP + "?boot=" + Date.now() });
    await kit.waitFor(cdp, `document.readyState === "complete" && typeof MarginCore === "object"`, "boot");
    await kit.ev(cdp, `(async()=>{try{if(navigator.serviceWorker){const rs=await navigator.serviceWorker.getRegistrations();await Promise.all(rs.map(r=>r.unregister()));}}catch(e){}return true;})()`);
    return cdp;
  }
  async function open(cdp, nbId, noteId, { immerse = false, settle = 700 } = {}){
    await cdp.send("Page.navigate", { url: `${APP}?t=${Date.now()}#/nb/${nbId}/note/${noteId}` });
    await kit.waitFor(cdp, `typeof MarginCore === "object" && document.getElementById("body") && document.getElementById("body").dataset.noteId === ${JSON.stringify(noteId)}`, "page open");
    await sleep(settle);
    if (immerse){ await kit.ev(cdp, `document.getElementById("immerseBtn").click()`); await sleep(350); }
  }
  const stop = async () => { try { chrome.kill(); } catch (e) {} server.close(); await sleep(200); try { rmSync(profile, { recursive: true, force: true }); } catch (e) {} };
  return { kit, tab, open, stop, APP };
}
