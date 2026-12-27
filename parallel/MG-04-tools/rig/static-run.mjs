// node static-run.mjs <repo folder> <out.json>  -- runs the non-browser tests one by one
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const [repoArg, out] = process.argv.slice(2);
if (!repoArg || !out) { console.error("usage: node static-run.mjs <repo> <out.json>"); process.exit(2); }
const repo = path.resolve(repoArg), dir = path.join(repo, "tests");
const work = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function why(name, src) {
  if (name.startsWith("_")) return "helper (leading _)";
  if (name === "browser-run.mjs") return "browser runner";
  if (name.endsWith("-browser.mjs")) return "browser suite";
  if (name === "chipseam-matrix.mjs") return "launches a browser";
  if (name === "synclive.mjs") return "talks to the live sync server";
  if (name === "bump.py" || name === "anchor.py") return "build tool";
  if (/9222|puppeteer|\bCDP\b|_browser\.mjs|(spawn|exec\w*)\([^)]*chrom/i.test(src)) return "starts/drives Chrome";
  if (/fetch\(\s*["'`]https?:\/\/(?!127\.0\.0\.1|localhost)/.test(src)) return "contacts the internet";
  return null;
}
const excluded = [], files = {};
for (const name of fs.readdirSync(dir).sort()) {
  if (!/\.(m?js|py)$/.test(name)) continue;
  const reason = why(name, fs.readFileSync(path.join(dir, name), "utf8"));
  if (reason) { excluded.push({ name, reason }); continue; }
  if (name.endsWith(".py")) continue;
  const r = spawnSync(process.execPath, [path.join("tests", name), "index.html"], {
    cwd: repo, encoding: "utf8", timeout: 90000, killSignal: "SIGKILL", maxBuffer: 64 << 20,
    // peek.mjs looks for linkedom under %LOCALAPPDATA%/margin-testdeps
    env: { ...process.env, LOCALAPPDATA: work, NODE_PATH: path.join(work, "node_modules") },
  });
  const lines = ((r.stdout || "") + "\n" + (r.stderr || "")).split(/\r?\n/);
  const t = lines.map(l => l.trimStart());
  const failLines = t.filter(l => l.startsWith("FAIL"));
  files[name] = {
    exit: r.status, timedOut: r.error?.code === "ETIMEDOUT",
    ok: t.filter(l => l.startsWith("ok")).length, fail: failLines.length, failLines,
    last: lines.filter(l => l.trim()).pop() || "",
    skipped: t.some(l => l.startsWith("SKIP")),
  };
}
fs.writeFileSync(out, JSON.stringify({ repo, files, excluded }, null, 1));
const v = Object.values(files);
console.log(`files ${v.length}  ok ${v.reduce((a, f) => a + f.ok, 0)}  FAIL ${v.reduce((a, f) => a + f.fail, 0)}`);
for (const [n, f] of Object.entries(files))
  if (f.fail || f.exit !== 0 || f.skipped) console.log(`  ${n}: exit ${f.exit} ok ${f.ok} FAIL ${f.fail}${f.skipped ? " SKIPPED" : ""} | ${f.last.slice(0, 160)}`);
console.log("excluded:");
for (const e of excluded) console.log(`  ${e.name}: ${e.reason}`);
