/* Runs the real-browser suites: starts a static server on this folder, starts a
   headless Chrome with the DevTools port open, runs each suite, stops both.

     node tests/browser-run.mjs                 every suite listed below
     node tests/browser-run.mjs lightturn       only suites whose name contains "lightturn"

   Chrome is found from the CHROME environment variable, or the usual places on
   Windows, macOS and Linux. Nothing needs installing. */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
/* the pen (MG-02), on a line of their own: two chats adding suites to one list at
   the same time can then be merged without a word */
const PEN = ["penline-browser.mjs", "pentidy-browser.mjs", "pencut-browser.mjs", "penlasso-browser.mjs"];
const LOOK = ["look-browser.mjs", "settings-browser.mjs", "pens-browser.mjs", "lists-browser.mjs", "reading-browser.mjs", "piece-browser.mjs", "files-browser.mjs", "toclaude-browser.mjs"];            /* the interface (MG-05), a line of its own for the same reason */
const CLAUDE = ["fromclaude-browser.mjs", "claudelive-browser.mjs"];     /* pages from Claude (MG-07) */
const root = normalize(join(here, ".."));
const PORT = Number(process.env.MARGIN_PORT || 8770), DBG = 9222;
/* sync, backup, never losing a note (MG-04) */
const SYNC = ["twodevices-browser.mjs", "syncfiles-browser.mjs", "badmoments-browser.mjs", "update-browser.mjs", "backup-browser.mjs"];
const SOUND = ["recfollow-browser.mjs", "recplayer-browser.mjs"];        /* the recording and its player (MG-03) */
const CHANGES = ["changes-browser.mjs", "speaking-browser.mjs"];         /* what he wants changed: the icon (b227); every word he says into it (b231) */
const PLACES = ["pictures-browser.mjs", "places-browser.mjs", "keyboard-browser.mjs"];         /* pictures under the finger; every page where it was left (b228) */
const CHIP = ["chipdrag-browser.mjs"];                                   /* the two page chips, one scroll bar over all pages (b229) */
const B230 = ["sidebutton-browser.mjs", "home-browser.mjs"];             /* the pen's side button as Chrome on Android passes it on; Home (b230) */
const SEEN = ["turnlook-browser.mjs", "crossing-browser.mjs", "pinned-browser.mjs", "monkey-browser.mjs"];    /* what is written is always seen, once, where it was written: also by a hand that does things at random (b232) */
const B233 = ["typehere-browser.mjs", "pullnew-browser.mjs"];              /* words where he taps; the end of the last page; the names of the buttons (b233) */
const B234 = ["barsize-browser.mjs"];                                       /* the open notebooks behind one button; both bars pulled to size; one lasso (b234) */
const B235 = ["penkinds-browser.mjs"];                                      /* seven kinds of pen, four kinds of line, own colours, the same pens on both bars (b235) */
const B236 = ["tape-browser.mjs", "undoall-browser.mjs"];                                          /* tape that hides until it is tapped; a pointer that writes nothing; Undo to the beginning, Redo to the end (b236) */
const B237 = ["corner-browser.mjs"];                                        /* the corner stays under the nib; two fingers always zoom (b237) */
const B238 = ["paper-browser.mjs"];                                         /* a notebook's own paper; more room in between (b238) */
const B239 = ["undohold-browser.mjs"];                                      /* one press on Undo is one step; a palm is not a tap of two fingers (b239) */
const B240 = ["picmove-browser.mjs", "quiet-browser.mjs"];          /* pictures in the hand (his changes 14, 15, 17) */
const B241 = ["pdfpages-browser.mjs"];                                      /* a PDF as pages or as an icon; pages that come and go are steps for Undo (b241) */
const B242 = ["barlook-browser.mjs"];                                       /* size and see-through of the bars and the side tabs; nothing at the foot of the page (b242) */
const B246 = ["nibpal-browser.mjs"];                                        /* two taps of the pen: a window at the nib (b246) */
const B245 = ["shelf-browser.mjs"];                                         /* favourites, several notebooks at once, what is new (b245) */
const B244 = ["tray-browser.mjs"];                                          /* a recording passes from one device to the other in small pieces (b244) */
const SUITES = ["lightturn-browser.mjs", "inksafe-browser.mjs", "bandink-browser.mjs", "openpage-browser.mjs", "sheetink-browser.mjs", "sheetrun-browser.mjs", "joins-browser.mjs", "recsafe-browser.mjs", "penhold-browser.mjs", "zoom-browser.mjs", "scrollfeel-browser.mjs"];
const want = process.argv.slice(2).filter(a => !a.startsWith("--"));
const suites = SUITES.concat(PEN, LOOK, CLAUDE, SYNC, SOUND, CHANGES, PLACES, CHIP, B230, SEEN, B233, B234, B235, B236, B237, B238, B239, B240, B241, B242, B244, B245, B246).filter(s => existsSync(join(here, s)) && (!want.length || want.some(w => s.includes(w))));

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json",
                ".webmanifest": "application/manifest+json", ".png": "image/png", ".css": "text/css", ".txt": "text/plain" };
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent((req.url || "/").split("?")[0]); if (p === "/") p = "/index.html";
    const file = normalize(join(root, p));
    if (!file.startsWith(root)){ res.writeHead(403); res.end(); return; }
    await stat(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    res.end(await readFile(file));
  } catch (e) { res.writeHead(404); res.end("not found"); }
});
function findChrome(){
  const c = [process.env.CHROME,
    "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "Google/Chrome/Application/chrome.exe"),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(Boolean);
  return c.find(p => existsSync(p));
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

const chromePath = findChrome();
if (!chromePath){ console.error("No Chrome found. Set CHROME to its full path."); process.exit(2); }
if (!suites.length){ console.error("No suite matches."); process.exit(2); }
await new Promise(r => server.listen(PORT, "127.0.0.1", r));
const profile = mkdtempSync(join(tmpdir(), "margin-chrome-"));
const chrome = spawn(chromePath, ["--headless=new", "--remote-debugging-port=" + DBG, "--user-data-dir=" + profile,
  "--no-first-run", "--no-default-browser-check", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
  /* a pretend microphone, so the recording suites can make real recordings */
  "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required", "about:blank"], { stdio: "ignore" });
let up = false;
for (let i = 0; i < 60 && !up; i++){ try { await fetch(`http://127.0.0.1:${DBG}/json/version`); up = true; } catch (e) { await sleep(250); } }
let bad = 0;
if (!up){ console.error("Chrome did not open its DevTools port."); bad = 1; }
else for (const s of suites){
  console.log("\n================ " + s + " ================");
  /* not spawnSync: this process is also the web server the suite loads the app
     from, and a blocked event loop serves nothing */
  const code = await new Promise(res => {
    const c = spawn(process.execPath, [join(here, s), "--port=" + PORT].concat(process.argv.slice(2).filter(a => a.startsWith("--"))), { stdio: "inherit" });
    const t = setTimeout(() => { try { c.kill(); } catch (e) {} res(124); }, 600000);
    c.on("exit", st => { clearTimeout(t); res(st == null ? 1 : st); });
  });
  if (code !== 0) bad++;
}
try { chrome.kill(); } catch (e) {}
server.close();
await sleep(300);
try { rmSync(profile, { recursive: true, force: true }); } catch (e) {}
console.log(bad ? "\nBROWSER SUITES: " + bad + " failed" : "\nBROWSER SUITES: all passed");
process.exit(bad ? 1 : 0);
