/* my own photographing rig: its own ports and its own Chrome profile, so it
   never meets the test suites (which own 8770 and 9222) */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const REPO = resolve(fileURLToPath(new URL("../../..", import.meta.url)));
/* the old build to compare with: git worktree add ../prev 90f3851  (b210) */
const PREV = resolve(process.env.MARGIN_PREV || join(REPO, "..", "prev"));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".css": "text/css", ".txt": "text/plain" };
function serve(root, port){
  createServer(async (req, res) => {
    try { let p = decodeURIComponent((req.url || "/").split("?")[0]); if (p === "/") p = "/index.html";
      const file = normalize(join(root, p)); if (!file.startsWith(root)){ res.writeHead(403); res.end(); return; }
      await stat(file); res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-store" }); res.end(await readFile(file));
    } catch (e) { res.writeHead(404); res.end("not found"); }
  }).listen(port, "127.0.0.1");
}
serve(REPO, 8791);
serve(PREV, 8792);
const profile = mkdtempSync(join(tmpdir(), "margin-rig-"));
spawn(process.env.CHROME || "/usr/bin/google-chrome", ["--headless=new", "--remote-debugging-port=9333", "--user-data-dir=" + profile, "--no-first-run", "--no-default-browser-check", "--disable-gpu", "--no-sandbox", "--hide-scrollbars", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required", "about:blank"], { stdio: "ignore" });
console.log("rig up", profile);
setInterval(() => {}, 1e6);
