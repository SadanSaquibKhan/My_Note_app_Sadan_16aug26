/* One browser suite in a Chrome, port and profile of its own, so that several working copies do not disturb each other (as tests/all.mjs does it),
   but with the environment passed on (SEED, STEPS, MARGIN_W ...):   SEED=101 STEPS=60 node tests/_big-18-rig.mjs monkey-browser.mjs */
import { spawn } from "node:child_process"; import { createServer } from "node:http"; import { createServer as tcp } from "node:net";
import { readFile } from "node:fs/promises"; import { mkdtempSync, rmSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { dirname, join, extname, normalize } from "node:path"; import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), root = normalize(join(here, "..")), sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".css": "text/css" };
const s = createServer(async (q, a) => { try { let p = decodeURIComponent((q.url || "/").split("?")[0]); if (p === "/") p = "/index.html"; const f = normalize(join(root, p)); if (!f.startsWith(root)) throw 0; const b = await readFile(f); a.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream", "cache-control": "no-store" }); a.end(b); } catch (e) { a.writeHead(404); a.end("not found"); } });
await new Promise(r => s.listen(0, "127.0.0.1", r)); const port = s.address().port;
const dbg = await new Promise(y => { const t = tcp(); t.listen(0, "127.0.0.1", () => { const p = t.address().port; t.close(() => y(p)); }); });
const profile = mkdtempSync(join(tmpdir(), "margin-b18-"));
const c = spawn(process.env.CHROME || "/usr/bin/google-chrome", ["--headless=new", "--remote-debugging-port=" + dbg, "--user-data-dir=" + profile, "--no-first-run", "--no-default-browser-check", "--disable-gpu", "--no-sandbox", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
for (let k = 0; k < 120; k++){ try { await fetch(`http://127.0.0.1:${dbg}/json/version`); break; } catch (e) { await sleep(250); } }
const rc = await new Promise(y => { const k = spawn(process.execPath, [join(here, process.argv[2]), "--port=" + port], { stdio: "inherit", env: { ...process.env, MARGIN_CDP: "http://127.0.0.1:" + dbg, MARGIN_PORT: "" + port } }); const t = setTimeout(() => { console.log("RIG: time is up"); try { k.kill(); } catch (e) {} }, +(process.env.LIMIT || 540) * 1000); k.on("exit", r => { clearTimeout(t); y(r == null ? 124 : r); }); });
try { c.kill("SIGKILL"); } catch (e) {} s.close(); if (s.closeAllConnections) s.closeAllConnections(); await sleep(400); try { rmSync(profile, { recursive: true, force: true, maxRetries: 3 }); } catch (e) {}
process.exit(rc);
