/* own web server + own headless Chrome on own ports; runs until killed.
   node rig.mjs <root folder> <httpPort> <cdpPort> */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, normalize } from "node:path";
const [root0, httpPort, cdpPort] = process.argv.slice(2);
const root = normalize(root0);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".webm": "audio/webm", ".wav": "audio/wav" };
const server = createServer(async (req, res) => { try {
  let p = decodeURIComponent((req.url || "/").split("?")[0]); if (p === "/") p = "/index.html";
  const file = normalize(join(root, p)); if (!file.startsWith(root)){ res.writeHead(403); res.end(); return; }
  await stat(file); res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-store" }); res.end(await readFile(file));
} catch (e) { res.writeHead(404); res.end("not found"); } });
await new Promise(r => server.listen(Number(httpPort), "127.0.0.1", r));
const profile = mkdtempSync(join(tmpdir(), "margin-rig-"));
const chrome = spawn(process.env.CHROME || "/usr/bin/google-chrome", ["--headless=new", "--remote-debugging-port=" + cdpPort, "--user-data-dir=" + profile, "--no-first-run", "--no-default-browser-check", "--disable-gpu", "--no-sandbox", "--hide-scrollbars", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required", "about:blank"], { stdio: "ignore" });
for (let i = 0; i < 80; i++){ try { await fetch(`http://127.0.0.1:${cdpPort}/json/version`); console.log("rig up http " + httpPort + " cdp " + cdpPort + " pid " + process.pid); break; } catch (e) { await new Promise(r => setTimeout(r, 250)); } }
const stop = () => { try { chrome.kill(); } catch (e) {} server.close(); try { rmSync(profile, { recursive: true, force: true }); } catch (e) {} process.exit(0); };
process.on("SIGTERM", stop); process.on("SIGINT", stop);
