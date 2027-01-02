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
const SYNC = ["twodevices-browser.mjs", "syncfiles-browser.mjs", "badmoments-browser.mjs", "update-browser.mjs", "swupdate-browser.mjs", "typeon-browser.mjs", "backup-browser.mjs", "askless-browser.mjs"];
const SOUND = ["recfollow-browser.mjs", "recplayer-browser.mjs"];        /* the recording and its player (MG-03) */
const CHANGES = ["changes-browser.mjs", "speaking-browser.mjs"];         /* what he wants changed: the icon (b227); every word he says into it (b231) */
const PLACES = ["pictures-browser.mjs", "places-browser.mjs", "keyboard-browser.mjs"];         /* pictures under the finger; every page where it was left (b228) */
const CHIP = ["chipdrag-browser.mjs"];                                   /* the two page chips, one scroll bar over all pages (b229) */
const B230 = ["sidebutton-browser.mjs", "home-browser.mjs"];             /* the pen's side button as Chrome on Android passes it on; Home (b230) */
const SEEN = ["turnlook-browser.mjs", "crossing-browser.mjs", "pinned-browser.mjs", "newplace-browser.mjs", "monkey-browser.mjs"];    /* what is written is always seen, once, where it was written: also by a hand that does things at random (b232) */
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
const B246 = ["nibpal-browser.mjs", "onepaste-browser.mjs", "push-browser.mjs", "samehand-browser.mjs"];                                        /* two taps of the pen: a window at the nib (b246) */
const B251 = ["sidestrip-browser.mjs", "museum-browser.mjs"];                /* the bars beside the page, not over it; the storage of old builds, opened by this one (b251) */
const B252 = ["onefont-browser.mjs", "share-browser.mjs"];                   /* the same letters and lines on every device; a notebook for somebody else, and one that comes back (b252) */
const B253 = ["recshort-browser.mjs", "picsharp-browser.mjs"];               /* a recording made shorter, sent, forgotten; pictures kept sharp (b253) */
const B254 = ["pdfkeep-browser.mjs"];                                       /* the PDF itself is kept with the pages made from it (b254) */
const B255 = ["firstlook-browser.mjs"];                                     /* the first ten minutes of a stranger, on a phone, a tablet and a laptop */
const B256 = ["secondcopy-browser.mjs"];                                    /* the question about a second copy, the folder, the line at the foot of Home */
const B257 = ["pdflens-browser.mjs", "pdfsize-browser.mjs"];                /* a PDF's page: sharp at any size, and as tall as its sheet */
const B259 = ["anybrowser-browser.mjs"];                                    /* an older browser, one that is too old, an app that does not start; the app among one's apps */
const B260 = ["pdfout-browser.mjs"];                                        /* "Save as a PDF": handwriting as lines, the PDF's own pages out of the kept file */
const B261 = ["doors-browser.mjs"];                                         /* what a page from somebody else may not do */
const B262 = ["pdfwords-browser.mjs", "smallfaults-browser.mjs", "soak-browser.mjs"];       /* words out of a PDF; small faults that were wrong every time; a long lecture: nothing grows */
const B264 = ["sheetsound-browser.mjs", "lassolayer-browser.mjs", "big-18-blink-browser.mjs"];  /* a recording and what was written on the sheets */
const B265 = ["example-browser.mjs", "foundlists-browser.mjs", "sheetsign-browser.mjs", "phone-browser.mjs", "sheetedge-browser.mjs"];      /* a notebook to look around in; lists that are always seen; the sign of a working sheet; a phone */
const B266 = ["pdflinks-browser.mjs"];                                      /* a link in a PDF: first where it leads, then there */
const B245 = ["shelf-browser.mjs"];                                         /* favourites, several notebooks at once, what is new (b245) */
const BADFILES = ["badfiles-browser.mjs"];                                  /* files from outside: a broken backup, a PDF of 500 pages, a picture too large or of a kind nobody can show */
const DISASTER = ["disaster-browser.mjs"];                                  /* the server is empty, a tablet is lost, the backup is needed: the way back, tried out */
const PEOPLE = ["people-browser.mjs", "leaving-browser.mjs"];                                       /* several people, each with a closed place: the window, the link, what a member sees */
const B244 = ["tray-browser.mjs"];                                          /* a recording passes from one device to the other in small pieces (b244) */
const NIGHT_B = ["nightjoin-browser.mjs", "joint-browser.mjs", "large-browser.mjs", "install-browser.mjs", "hand-browser.mjs", "movepages-browser.mjs", "welcome-browser.mjs", "smallrepairs-browser.mjs", "print-browser.mjs", "smallrepairs2-browser.mjs", "footer-browser.mjs"];   /* the night of 30 Dec 2026, lane B: a very large library; the app as an app; without a pen */
const BADRUN = ["badrun-browser.mjs", "badrun-mic-browser.mjs"];                                      /* two windows, the microphone, an update, a week offline: bad moments while the app runs */
const BIG = ["big-01-coverband-browser.mjs", "big-01-enter-browser.mjs", "big-04-typed-browser.mjs", "big-05-kept-browser.mjs", "big-06-undo-browser.mjs", "big-06-wake-browser.mjs", "big-07-pictures-browser.mjs", "big-07-recpause-browser.mjs", "big-08-carryfail-browser.mjs", "big-08-movepages-browser.mjs", "big-08-recfull-browser.mjs", "big-09-notice-browser.mjs", "big-10-nibtap-browser.mjs", "big-10-ownpens-browser.mjs", "big-10-readundo-browser.mjs", "big-11-addition-browser.mjs", "big-11-changes-browser.mjs", "big-12-offline-browser.mjs", "big-14-ink-browser.mjs", "big-14-words-browser.mjs", "big-16-undo-browser.mjs", "big-19-nothingruns-browser.mjs", "big-20-files-browser.mjs", "big-22-names-browser.mjs", "big-22-quick-browser.mjs", "big-23-firststart-browser.mjs", "big-dsave-browser.mjs"];   /* the big reading of 30 Dec 2026: every one of them fails on b246 */
const NIGHT16 = ["faults-browser.mjs"];                                    /* the app's own faults, and "Report a problem" (night of 30 Dec) */
const BAD = ["badsave-browser.mjs"];                                          /* bad moments of saving: a full device, a connection gone, the app shut in the middle of a word, 5,000 strokes */
const SUITES = ["lightturn-browser.mjs", "inksafe-browser.mjs", "bandink-browser.mjs", "openpage-browser.mjs", "sheetink-browser.mjs", "sheetrun-browser.mjs", "joins-browser.mjs", "recsafe-browser.mjs", "penhold-browser.mjs", "zoom-browser.mjs", "scrollfeel-browser.mjs"];
const want = process.argv.slice(2).filter(a => !a.startsWith("--"));
const suites = SUITES.concat(PEN, LOOK, CLAUDE, SYNC, SOUND, CHANGES, PLACES, CHIP, B230, SEEN, B233, B234, B235, B236, B237, B238, B239, B240, B241, B242, B244, B245, B246, B251, B252, B253, B254, B255, B256, B257, B259, B260, B261, B262, B264, B265, B266, NIGHT_B, BADFILES, BADRUN, NIGHT16, BAD, BIG, PEOPLE, DISASTER).filter(s => existsSync(join(here, s)) && (!want.length || want.some(w => s.includes(w))));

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
