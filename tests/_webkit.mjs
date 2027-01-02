/* Safari's engine on Linux, for tests/webkit.mjs (b259).

   Safari itself runs on Apple's machines only. What draws the pages in it, WebKit, is there for Linux too, with a test driver:
     apt-get install webkit2gtk-driver xvfb gstreamer1.0-plugins-good gstreamer1.0-libav python3-gi gir1.2-webkit2-4.1 gir1.2-gtk-3.0
   It speaks the language of WebDriver, not Chrome's, so these few lines stand in for _browser.mjs. What is not the same as on an iPad: the letters,
   the sound, Apple's pencil, the fingers' own scrolling, and the rule that Safari empties a website's store after seven days without a visit. */
import { spawn, spawnSync } from "node:child_process"; import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { dirname, join } from "node:path"; import { fileURLToPath } from "node:url"; import { createServer as tcp } from "node:net";
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const DRIVER = ["/usr/bin/WebKitWebDriver", "/usr/local/bin/WebKitWebDriver"].find(existsSync), MINI = ["/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser", "/usr/lib/aarch64-linux-gnu/webkit2gtk-4.1/MiniBrowser", "/usr/lib/x86_64-linux-gnu/webkitgtk-6.0/MiniBrowser"].find(existsSync), XVFB = ["/usr/bin/Xvfb"].find(existsSync);
const free = () => new Promise((yes, no) => { const t = tcp(); t.on("error", no); t.listen(0, "127.0.0.1", () => { const p = t.address().port; t.close(() => yes(p)); }); });
/* in the page: a pen, a finger, with the hold on its first element that a real pointer has */
export const PEN = `window.__pen || (window.__pen = (function(){ var cap = {}, E = Element.prototype, set = E.setPointerCapture, rel = E.releasePointerCapture, has = E.hasPointerCapture;
  E.setPointerCapture = function(id){ if (id > 900) cap[id] = this; else set.call(this, id); }; E.releasePointerCapture = function(id){ if (id > 900) delete cap[id]; else rel.call(this, id); }; E.hasPointerCapture = function(id){ return id > 900 ? cap[id] === this : has.call(this, id); };
  function fire(type, x, y, o){ var id = o.id || 901, el = cap[id] || document.elementFromPoint(x, y) || document.body, up = type === "pointerup", hover = o.hover;
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, view: window, clientX: x, clientY: y, screenX: x, screenY: y, pointerId: id, pointerType: o.kind || "pen", isPrimary: true, pressure: up || hover ? 0 : o.press || .5, width: 1, height: 1, button: type === "pointermove" ? -1 : 0, buttons: up || hover ? 0 : 1 })); return el; }
  function wait(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
  return { stroke: async function(p, o){ o = o || {}; var h = Object.assign({ hover: true }, o); fire("pointerover", p[0][0], p[0][1], h); fire("pointermove", p[0][0], p[0][1], h); var el = fire("pointerdown", p[0][0], p[0][1], o); await wait(10);
    for (var i = 1; i < p.length; i++){ fire("pointermove", p[i][0], p[i][1], o); await wait(o.ms || 8); } var l = p[p.length - 1]; if (o.rest) await wait(o.rest); fire("pointerup", l[0], l[1], o); delete cap[o.id || 901]; await wait(40); return el.id || String(el.className) || el.tagName; } }; })()), 1`;
/* an ordinary window, which keeps pictures and files; shut: a private one, as in Safari's private mode, which keeps words only */
export async function start({ width = 900, height = 1300, shut = false, dir } = {}){
  const home = dir || mkdtempSync(join(tmpdir(), "margin-wk-")), py = shut ? "" : ["/usr/bin/python3", "/usr/bin/python3.12", "/usr/bin/python3.13"].find(p => existsSync(p) && spawnSync(p, ["-c", "import gi"]).status === 0), run = join(home, "window.sh");
  mkdirSync(home, { recursive: true }); if (py) { writeFileSync(run, `#!/bin/sh\nexec ${py} "${join(dirname(fileURLToPath(import.meta.url)), "_webkit-browser.py")}"\n`); chmodSync(run, 0o755); } else if (!shut) console.log("  (without python3-gi only a private window: pictures, PDF and sound are not kept in it)");
  const app = py ? { binary: run, args: [] } : { binary: MINI, args: ["--automation"] };
  const port = await free(), no = ":" + (90 + Math.floor(Math.random() * 800)), kids = [spawn(XVFB, [no, "-screen", "0", "2000x2000x24"], { stdio: "ignore" })]; await sleep(900);
  const env = { ...process.env, DISPLAY: no, GDK_BACKEND: "x11", LIBGL_ALWAYS_SOFTWARE: "1", MARGIN_WK_DIR: home, WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: "1", no_proxy: "127.0.0.1,localhost", NO_PROXY: "127.0.0.1,localhost" }; for (const k of ["http_proxy", "https_proxy", "HTTP_PROXY", "HTTPS_PROXY", "all_proxy", "ALL_PROXY"]) delete env[k];
  kids.push(spawn(DRIVER, ["--port=" + port, "--host=127.0.0.1"], { stdio: "ignore", env })); const B = "http://127.0.0.1:" + port;
  const rq = async (m, p, b) => { const r = await fetch(B + p, { method: m, body: b ? JSON.stringify(b) : undefined, headers: { "content-type": "application/json" } }), j = await r.json(); if (j.value && j.value.error) throw new Error(p.replace(/session\/[^/]*/, "") + " " + j.value.error + ": " + j.value.message); return j.value; };
  for (let i = 0; i < 40; i++){ try { await rq("GET", "/status"); break; } catch (e) { await sleep(200); } }
  const s = await rq("POST", "/session", { capabilities: { alwaysMatch: { "webkitgtk:browserOptions": app } } }), S = "/session/" + s.sessionId;
  await rq("POST", S + "/timeouts", { script: 90000, pageLoad: 60000 }); await rq("POST", S + "/window/rect", { width, height });
  /* a computer that lacks an instruction the painter was built for: every page dies at once ("session deleted because of page crash", 2 Jan 2027). Then the slow painter, for the rest of the run. */
  if (!process.env.GALLIUM_DRIVER) try { await rq("POST", S + "/url", { url: "data:text/html,<p>a" }); await sleep(700); await rq("GET", S + "/title"); }
  catch (e) { console.log("  (the fast painter of this computer crashes: the slow one is taken)"); kids.forEach(k => { try { k.kill("SIGKILL"); } catch (x) {} }); process.env.GALLIUM_DRIVER = "softpipe"; return start({ width, height, shut, dir: home }); }
  const t = talk(rq, S, s, { files: !!py, home,
    stop: async () => { await Promise.race([rq("DELETE", S).catch(() => {}), sleep(1500)]); for (const k of kids.reverse()) try { k.kill("SIGTERM"); } catch (e) {} await sleep(300); if (!dir) try { rmSync(home, { recursive: true, force: true }); } catch (e) {} } });
  return t;
}
/* what can be said to a browser, the same for every one that speaks WebDriver (_real.mjs: Firefox, Edge, Safari, an iPad) */
export function talk(rq, S, s, more){
  const t = { version: s.capabilities.browserVersion, rq: (m, p, b) => rq(m, S + p, b),
    ev: async x => { const v = await rq("POST", S + "/execute/async", { args: [], script: "var done = arguments[arguments.length - 1]; Promise.resolve().then(function(){ return (0, eval)(" + JSON.stringify(x) + "); }).then(function(v){ done({ v: v === undefined ? null : v }); }, function(e){ done({ e: String(e) + ' ' + String(e && e.stack || '').slice(0, 400) }); });" }); if (v.e) throw new Error(v.e); return v.v; },
    call: (f, ...a) => t.ev(`(${f.toString()})(${a.map(x => JSON.stringify(x)).join(",")})`),
    go: async url => { await rq("POST", S + "/url", { url }); await t.wait(`document.readyState === "complete" && typeof MarginCore === "object" && window.MarginBrowser && MarginBrowser.isUp`, "the app"); await sleep(700); await t.ev(PEN); },
    /* Opened anew at the same place, as somebody does it. Going to another address of the app in the same tab is another matter: Safari lays the old page aside with its last saving
       half done, and the new one waits for the storage until that page is thrown away (seen here on 1 Jan 2027; nothing in the app leads there, and an installed app has no tabs). */
    again: async hash => { await t.ev(`location.hash = ${JSON.stringify(hash)}, 1`); await sleep(1100); await rq("POST", S + "/refresh", {}); await sleep(300); await t.wait(`document.readyState === "complete" && typeof MarginCore === "object" && window.MarginBrowser && MarginBrowser.isUp`, "the app"); await sleep(700); await t.ev(PEN); },
    wait: async (x, what, ms = 25000) => { const u = Date.now() + ms; let l; while (Date.now() < u){ try { l = await t.ev(x); if (l) return l; } catch (e) { l = String(e).slice(0, 200); } await sleep(80); } throw new Error("waited in vain for " + what + " (" + JSON.stringify(l) + ")"); },
    pen: (p, o) => t.ev(`__pen.stroke(${JSON.stringify(p)}, ${JSON.stringify(o || {})})`),
    click: async (x, y, n = 1) => { const a = [{ type: "pointerMove", duration: 0, x: Math.round(x), y: Math.round(y) }]; for (let i = 0; i < n; i++) a.push({ type: "pointerDown", button: 0 }, { type: "pause", duration: 30 }, { type: "pointerUp", button: 0 }, { type: "pause", duration: 60 }); await rq("POST", S + "/actions", { actions: [{ type: "pointer", id: "mouse", parameters: { pointerType: "mouse" }, actions: a }] }); },
    drag: async (a, b) => rq("POST", S + "/actions", { actions: [{ type: "pointer", id: "mouse", parameters: { pointerType: "mouse" }, actions: [{ type: "pointerMove", duration: 0, x: a[0], y: a[1] }, { type: "pointerDown", button: 0 }, { type: "pointerMove", duration: 250, x: b[0], y: b[1] }, { type: "pointerUp", button: 0 }] }] }),
    wheel: async (x, y, dy) => rq("POST", S + "/actions", { actions: [{ type: "wheel", id: "wheel", actions: [{ type: "scroll", x, y, deltaX: 0, deltaY: dy, duration: 120 }] }] }).then(() => rq("DELETE", S + "/actions")),          /* let go, or the next turn of the wheel does nothing */
    keys: async (text, held = []) => { const a = held.map(k => ({ type: "keyDown", value: k })); for (const c of text) a.push({ type: "keyDown", value: c }, { type: "keyUp", value: c }); held.forEach(k => a.push({ type: "keyUp", value: k })); await rq("POST", S + "/actions", { actions: [{ type: "key", id: "keys", actions: a }] }); await sleep(60); },
    png: async () => Buffer.from(await rq("GET", S + "/screenshot"), "base64"), shot: async f => writeFileSync(f, await t.png()), ...more };
  return t;
}
export const CTRL = "\uE009", ENTER = "\uE007", BACK = "\uE003", META = "\uE03D", SHIFT = "\uE008", ESC = "\uE00C", DOWN = "\uE015", END = "\uE010", HOME = "\uE011";
