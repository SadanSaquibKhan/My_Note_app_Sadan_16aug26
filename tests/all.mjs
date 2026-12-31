/* Every test with one command, cheap to read: one line for each suite, and in full only what is new.

     node tests/all.mjs                    everything: the plain checks, then the browser suites (his tablet, upright)
     node tests/all.mjs plain              only the checks without a browser (half a minute)
     node tests/all.mjs browser            only the browser suites (about 45 minutes with two at a time)
     node tests/all.mjs shelf nibpal       only suites whose name contains one of these words
     node tests/all.mjs core               the dozen browser suites that watch over what he meets every day (about 15 minutes): after a merge, before a release of two lanes
     node tests/all.mjs server             the sync server: its own suites, and Cloudflare's own engine (installs miniflare once, outside the repo)

     --side           his tablet on its side (1400 x 827) instead of upright (876 x 1351)
     --size=WxHxD     any other screen, e.g. --size=390x844x3
     --streams=2      how many browsers at once (usual: 2 on a small machine, up to 4 on a large one; more than half as many as there are cores gives false failures)
     --fresh          forget what was already run
     --baseline       on UNTOUCHED code only: write down what fails on this kind of computer (Windows has other letters than Linux, so some measures differ), as known-win32.txt
     --list           only show what would run


   It works on a copy of the files as they are when it starts: you can go on building while it runs.
   What has passed for exactly this state of the code is kept in a folder outside the repo and not run again: after a break, call it again and it
   goes on. A browser suite that fails is run once more alone at the end, because a busy machine makes false failures.
   `tests/known.txt` holds the lines that have failed for a long time because the test is out of date; they are counted, not shown. `known-<platform>.txt` beside it the same
   for one kind of computer. Several of these commands may run at the same time, in several working copies: each browser takes ports that are free. */
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http"; import { createServer as tcp } from "node:net";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { cpus, tmpdir } from "node:os";
import { dirname, extname, join, normalize, relative } from "node:path";
import { fileURLToPath } from "node:url";

const src = normalize(join(dirname(fileURLToPath(import.meta.url)), "..")), args = process.argv.slice(2);
const opt = (n, d) => { const a = args.find(x => x === "--" + n || x.startsWith("--" + n + "=")); return a ? (a.includes("=") ? a.split("=")[1] : true) : d; };
const words = args.filter(a => !a.startsWith("--")), has = w => words.includes(w), CORE = ["bandink", "openpage", "joins", "lightturn", "chipdrag", "typehere", "undoall", "sheetrun", "picmove", "settings", "twodevices", "monkey"],
  picked = words.filter(w => !["plain", "browser", "server", "core"].includes(w)).concat(has("core") ? CORE : []);
const base = join(tmpdir(), "margin-tests"), root = opt("list", false) ? src : join(base, "run-" + process.pid), here = join(root, "tests");
if (root !== src) {
  mkdirSync(root, { recursive: true }); cpSync(src, root, { recursive: true, filter: f => !/(^|[\\/])(\.git|node_modules)([\\/]|$)/.test(relative(src, f)) });
  process.on("exit", () => { try { rmSync(root, { recursive: true, force: true, maxRetries: 3 }); } catch (e) {} }); for (const k of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(k, () => process.exit(130));
}
const [W, H, D] = String(opt("size", opt("side", false) ? "1400x827x2" : "876x1351x2")).split("x");
const read = f => { try { return readFileSync(f); } catch (e) { return ""; } }, sha = (...x) => { const h = createHash("sha1"); x.forEach(b => h.update(b)); return h.digest("hex").slice(0, 10); };
const code = sha(...["index.html", "sync-client.js", "sw.js", "news.json", "sync-server/worker.js", "claude-link/worker.js"].map(f => read(join(root, f))));
const out = join(base, code), old = join(base, "old-b210"), mini = join(base, "mini");
if (opt("fresh", false)) rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms)), t0 = Date.now(), since = t => Math.round((Date.now() - t) / 1000) + " s";

/* the lines that are known to fail */
const own = join(src, "tests", "known-" + process.platform + ".txt"), bare = opt("baseline", false);
const known = new Set([join(here, "known.txt"), bare ? "" : own].flatMap(f => f ? read(f).toString().split(/\r?\n/) : []).filter(l => l && !l.startsWith("#")).map(l => l.trim()));
if (bare && spawnSync("git", ["-C", src, "diff", "--quiet", "origin/main", "--", "index.html", "sync-client.js", "sw.js", "sync-server", "claude-link", "news.json"]).status !== 0) {
  console.log("--baseline is for untouched code: the app here is not the one on origin/main."); process.exit(2); }
const fails = (name, text, rc) => { const l = text.split(/\r?\n/).filter(x => /^\s*(FAIL|not ok|✗)/.test(x)).map(x => name + ": " + x.trim()); if (!l.length && rc) l.push(name + ": exit " + rc); return l; };
const isNew = l => { l = l.replace(" (again, alone): ", ": "); return !known.has(l) && !known.has(l.replace(/\s+(<-|::).*$/, "")); };       /* without what the test found this time */

/* an old build beside this one: some suites try both (update, badmoments, realserver) */
function oldApp(){
  if (existsSync(join(old, "index.html"))) return old;
  const git = (...a) => spawnSync("git", ["-C", src, ...a], { maxBuffer: 1 << 28 });
  let ref = "origin/claude/b210-all-in-one";
  if (git("cat-file", "-e", ref + ":index.html").status !== 0) { git("fetch", "-q", "--depth", "1", "origin", "claude/b210-all-in-one"); ref = "FETCH_HEAD"; }
  const names = git("ls-tree", "-r", "--name-only", ref).stdout.toString().split("\n").filter(n => n && !/^(tests|parallel)\//.test(n) && !/\.(md|txt|bat)$/.test(n));
  for (const n of names) { const b = git("show", ref + ":" + n); if (b.status === 0) { mkdirSync(dirname(join(old, n)), { recursive: true }); writeFileSync(join(old, n), b.stdout); } }
  return existsSync(join(old, "index.html")) ? old : "";
}

function run(cmd, a, env, ms){
  return new Promise(res => {
    let text = ""; const c = spawn(cmd, a, { cwd: root, env: { ...process.env, ...env } }), t = setTimeout(() => { text += "\nFAIL the suite ran to its end (stopped after " + ms / 1000 + " s)\n"; try { c.kill("SIGKILL"); } catch (e) {} }, ms);
    c.stdout.on("data", d => text += d); c.stderr.on("data", d => text += d);
    c.on("error", e => { text += "\nFAIL " + e.message + "\n"; }); c.on("close", rc => { clearTimeout(t); res({ rc: rc == null ? 124 : rc, text }); });
  });
}
const seen = (kind, f) => join(out, kind + "__" + f + "__" + sha(read(join(here, f)), read(join(here, "_browser.mjs")), read(join(here, "_syncserver.mjs")), read(join(here, "_twodev.mjs"))) + ".log");
const result = file => { const t = read(file).toString(), m = /\n# rc=(\d+)\s*$/.exec(t); return m ? { rc: +m[1], text: t } : null; };
const news = [], count = { suites: 0, checks: 0, kept: 0, known: 0 };
function tell(name, r, file, kept, took){
  const f = fails(name, r.text, r.rc), n = f.filter(isNew), m = /(\d+) passed/.exec(r.text) || [];
  count.suites++; count.checks += +(m[1] || 0); count.known += f.length - n.length; if (kept) count.kept++;
  if (!kept || n.length) console.log((n.length ? "FAILED " + n.length : "ok") + "  " + name + (m[1] ? "  " + m[1] + " checks" : "") + (took ? "  " + took : "") + (n.length ? "  -> " + file : ""));
  return n;
}

/* 1. the plain checks */
async function plain(){
  const not = /^(_|all\.mjs|browser-run\.mjs|synclive\.mjs|chipseam-matrix\.mjs|realvoice\.mjs|realserver\.mjs)/;
  const list = readdirSync(here).filter(f => /\.(js|mjs)$/.test(f) && !/-browser\.mjs$/.test(f) && !not.test(f) && (!picked.length || picked.some(p => f.includes(p)))).sort();
  if (!list.length) return; if (opt("list", false)) return console.log(list.join("\n"));
  console.log("Plain checks: " + list.length + " files"); const q = list.slice(), quiet = [], late = [];
  await Promise.all(Array.from({ length: Math.min(4, Math.max(1, cpus().length)) }, async () => { for (let f; (f = q.shift());) {
    const file = seen("plain", f), was = result(file); let r = was;
    if (!r) { r = await run(process.execPath, [join("tests", f), "index.html"], { MARGIN_REPO: src }, 180000); writeFileSync(file, r.text + "\n# rc=" + r.rc + "\n"); }
    let l = fails(f, r.text, r.rc), n = l.filter(isNew); if (n.length) { late.push(f); continue; }
    count.known += l.length - n.length; count.suites++; if (was) count.kept++; quiet.push(f);
  } }));
  /* what failed is run once more, alone: some look at the clock, and a busy machine is slow */
  for (const f of late) {
    const file = seen("plain", f), r = await run(process.execPath, [join("tests", f), "index.html"], { MARGIN_REPO: src }, 180000), l = fails(f, r.text, r.rc), n = l.filter(isNew);
    writeFileSync(file, r.text + "\n# rc=" + r.rc + "\n"); count.known += l.length - n.length; count.suites++;
    if (n.length) { news.push(...n); console.log("FAILED " + n.length + "  " + f + "  -> " + file); } else quiet.push(f);
  }
  console.log("  " + quiet.length + " as they should be, " + (list.length - quiet.length) + " to look at");
}

/* 2. the browser suites, each in a Chrome of its own with a server of its own */
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".css": "text/css", ".txt": "text/plain" };
const chrome = [process.env.CHROME, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "Google/Chrome/Application/chrome.exe"), "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(Boolean).find(p => existsSync(p));
const serve = port => new Promise((yes, no) => { const s = createServer(async (q, a) => {
  try { let p = decodeURIComponent((q.url || "/").split("?")[0]); if (p === "/") p = "/index.html"; const f = normalize(join(root, p)); if (!f.startsWith(root)) throw 0;
    const b = await readFile(f); a.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream", "cache-control": "no-store" }); a.end(b); } catch (e) { a.writeHead(404); a.end("not found"); }
}); s.on("error", no); s.listen(port, "127.0.0.1", () => yes(s)); });
const freePort = () => new Promise((yes, no) => { const t = tcp(); t.on("error", no); t.listen(0, "127.0.0.1", () => { const p = t.address().port; t.close(() => yes(p)); }); });
async function one(f, i, oldDir){
  const s = await serve(0), port = s.address().port, dbg = await freePort(), profile = mkdtempSync(join(tmpdir(), "margin-chrome-"));
  const c = spawn(chrome, ["--headless=new", "--remote-debugging-port=" + dbg, "--user-data-dir=" + profile, "--no-first-run", "--no-default-browser-check", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
    "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required", "about:blank"], { stdio: "ignore" });
  let up = false; for (let k = 0; k < 80 && !up; k++) { try { await fetch(`http://127.0.0.1:${dbg}/json/version`); up = true; } catch (e) { await sleep(250); } }
  const r = up ? await run(process.execPath, [join("tests", f), "--port=" + port], { MARGIN_CDP: "http://127.0.0.1:" + dbg, MARGIN_PORT: "" + port, MARGIN_W: W, MARGIN_H: H, MARGIN_DPR: D, MARGIN_OLDDIR: oldDir }, 600000)
    : { rc: 1, text: "FAIL Chrome did not open its door" };
  try { c.kill("SIGKILL"); } catch (e) {} s.close(); if (s.closeAllConnections) s.closeAllConnections(); await sleep(400); try { rmSync(profile, { recursive: true, force: true, maxRetries: 3 }); } catch (e) {}
  return r;
}
async function browser(){
  const list = [...new Set(read(join(here, "browser-run.mjs")).toString().match(/[a-z0-9-]+-browser\.mjs/g))].filter(f => f !== "x-browser.mjs" && existsSync(join(here, f)) && (!picked.length || picked.some(p => f.includes(p))));
  if (!list.length) return; if (opt("list", false)) return console.log(list.join("\n"));
  if (!chrome) { console.log("No Chrome found. Set CHROME to its full path."); process.exitCode = 2; return; }
  const kind = "browser-" + [W, H, D].join("x"), oldDir = oldApp(), again = [], n = Math.max(1, +opt("streams", Math.min(4, Math.max(2, Math.floor(cpus().length / 4))))), q = list.slice();
  console.log("Browser suites: " + list.length + ", " + W + " x " + H + ", " + n + " at a time");
  await Promise.all(Array.from({ length: n }, async (_, i) => { for (let f; (f = q.shift());) {
    const file = seen(kind, f), was = result(file), t = Date.now(); if (was && !fails(f, was.text, was.rc).some(isNew)) { tell(f, was, file, true); continue; }
    const r = await one(f, i, oldDir); writeFileSync(file, r.text + "\n# rc=" + r.rc + "\n"); if (tell(f, r, file, false, since(t)).length) again.push(f);
  } }));
  for (const f of again) { const file = seen(kind, f), t = Date.now(), r = await one(f, 0, oldDir); writeFileSync(file, r.text + "\n# rc=" + r.rc + "\n"); count.suites--; const l = tell(f + " (again, alone)", r, file, false, since(t)); news.push(...l); }
}

/* 3. the sync server on its own */
async function server(){
  const oldDir = oldApp();
  if (!existsSync(join(mini, "node_modules", "miniflare"))) { mkdirSync(mini, { recursive: true }); if (!existsSync(join(mini, "package.json"))) writeFileSync(join(mini, "package.json"), "{\"private\":true}");
    console.log("Installing miniflare (once)"); spawnSync(process.platform === "win32" ? "npm.cmd" : "npm", ["install", "--no-audit", "--no-fund", "miniflare@4"], { cwd: mini, stdio: "ignore", shell: process.platform === "win32" }); }
  for (const f of ["server2.mjs", "syncsim.mjs", "syncfaults.mjs", "claudelink.mjs", "people.mjs", "whose.mjs", "quietservers.mjs", "realserver.mjs"].filter(f => existsSync(join(here, f)))) {
    const r = await run(process.execPath, ["--no-warnings", join("tests", f)], { MINIFLARE: mini, OLDWORKER: oldDir && join(oldDir, "sync-server", "worker.js") }, 300000), file = seen("server", f); writeFileSync(file, r.text + "\n# rc=" + r.rc + "\n");
    news.push(...tell(f, r, file, false)); if (/^skipped/m.test(r.text)) console.log("  " + /^skipped.*/m.exec(r.text)[0]);
  }
}

const every = !has("plain") && !has("browser") && !has("server");
if (has("plain") || every) await plain();
if (has("server")) await server();
if (has("browser") || every) await browser();
if (bare) {
  const had = read(own).toString().split(/\r?\n/).filter(l => l && !l.startsWith("#")), all = [...new Set([...had, ...news.map(l => l.replace(/ \(again, alone\)/, "").replace(/\s+(<-|::).*$/, ""))])].sort();
  if (all.length) writeFileSync(own, "# Fails on untouched code on this kind of computer (" + process.platform + "), not on Linux: other letters, other measures. Written by `node tests/all.mjs --baseline`.\n# Never add a line by hand to silence something new.\n" + all.join("\n") + "\n");
  console.log("\n" + all.length + " lines belong to this kind of computer" + (all.length ? ", written to " + own : "") + ".");
}
if (!opt("list", false)) {
  console.log("\n" + (news.length ? "LOOK AT THESE (" + news.length + "):\n" + news.slice(0, 40).map(l => "  " + l.slice(0, 260)).join("\n") : "Nothing new has failed.") +
    "\n" + count.suites + " files, " + count.checks + " browser and server checks, " + count.kept + " kept from before, " + count.known + " old failures that are known, " + since(t0) + ". Logs: " + out);
  process.exitCode = process.exitCode || (news.length ? 1 : 0);
}
