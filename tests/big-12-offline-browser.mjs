/* The same as big-12-offline.mjs, in a real Chrome with the real app: its own small server says 503, or takes the question and
   never answers. Starts and stops its own Chrome.   Run: node tests/big-12-offline-browser.mjs [folder of the app] */
import http from "node:http"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { spawn } from "node:child_process"; import { fileURLToPath } from "node:url";
const PORT = 8912, DBG = 9412; process.env.MARGIN_CDP = "http://127.0.0.1:" + DBG;
const { Cdp, ev, waitFor, sleep } = await import("./_browser.mjs");
const root = path.resolve(process.argv[2] && fs.existsSync(path.join(process.argv[2], "sw.js")) ? process.argv[2] : path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));
const TYPE = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png" };
let mode = "good", bad = 0; const eq = (l, c, d) => { if (!c) bad++; console.log((c ? "  ok   " : "  FAIL ") + l + (c || d === undefined ? "" : "   <- " + JSON.stringify(d))); };
const srv = http.createServer((q, r) => { if (mode === "silent") return; if (mode === "503") { r.writeHead(503, { "content-type": "text/html" }); return r.end("<h1>Unicorn</h1>"); }
  let f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (f === path.join(root, "/")) f = path.join(root, "index.html");      /* the address of the app alone, as on GitHub: the service worker keeps that one too */
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end("no"); }
  r.writeHead(200, { "content-type": TYPE[path.extname(f)] || "application/octet-stream", "cache-control": "no-cache" }); fs.createReadStream(f).pipe(r); });
await new Promise(r => srv.listen(PORT, "127.0.0.1", r));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), "big12-")), chrome = spawn(process.env.CHROME || "/usr/bin/google-chrome", ["--headless=new", "--no-sandbox", "--no-first-run", "--remote-debugging-port=" + DBG, "--user-data-dir=" + prof, "about:blank"], { stdio: "ignore" });
try {
  let t; for (let i = 0; i < 100 && !t; i++) { try { t = await (await fetch(process.env.MARGIN_CDP + "/json/new?about:blank", { method: "PUT" })).json(); } catch (e) { await sleep(200); } }
  const c = await Cdp.attach(t.webSocketDebuggerUrl); await c.send("Page.enable"); await c.send("Runtime.enable");
  const APP = `http://127.0.0.1:${PORT}/index.html`, up = `typeof MarginCore === "object" && typeof SyncCore === "object" && !!MarginCore.deviceId()`;
  const open = async (label, ms) => { const t0 = Date.now(); c.send("Page.navigate", { url: APP }).catch(() => {}); await sleep(300);
    let ok = false; while (!ok && Date.now() - t0 < ms) { ok = await Promise.race([ev(c, `document.readyState === "complete" && performance.timeOrigin > ${t0 - 50} && ` + up).catch(() => false), sleep(1500).then(() => false)]); if (!ok) await sleep(100); } eq(label + (ok ? " (" + Math.round((Date.now() - t0) / 100) / 10 + " s)" : ""), ok); };
  await open("the app opens the first time", 40000);
  /* asked again and again with a limit for each: the app loads itself anew when the worker takes over, and a question that was under way then is never answered */
  const till = async (q, label, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await Promise.race([ev(c, q).catch(() => false), sleep(1500).then(() => false)])) return; await sleep(200); } throw new Error("waited in vain for " + label); };
  await till(`!!(navigator.serviceWorker && navigator.serviceWorker.controller)`, "the service worker", 40000);
  await till(`caches.keys().then(k => caches.open(k.filter(x => x !== "margin-shared")[0])).then(b => b.keys()).then(k => k.length >= 7)`, "the copy on the device", 40000);
  mode = "503"; await open("GitHub says 503: Nibleaf opens", 20000);
  mode = "silent"; await open("the network takes the question and never answers: Nibleaf opens", 25000);
  srv.closeAllConnections(); srv.close(); await open("no network at all: Nibleaf opens", 20000);
} catch (e) { eq("it ran to its end", false, String(e)); }
chrome.kill("SIGTERM"); await sleep(500); srv.close(() => {}); try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) {}
console.log(bad ? "\n" + bad + " failed" : "\nall ok"); process.exit(bad ? 1 : 0);
