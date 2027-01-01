/* Shared plumbing for the real-browser suites (b208+).

   These drive the actual app in a headless Chrome over the DevTools protocol,
   with touch and pen input, because the faults they guard — a page turn that
   blinks, handwriting saved to the wrong page, a pinch that lurches — cannot be
   seen by reading the source. Nothing here needs installing: Node 22 has
   WebSocket and fetch built in.

   Needs a Chrome listening on :9222 and a static server on the repo folder.
   `node tests/browser-run.mjs` starts both and runs every *-browser suite. */
export const CDP = process.env.MARGIN_CDP || "http://127.0.0.1:9222";
export const arg = (n, d) => { const p = process.argv.find(x => x.startsWith(`--${n}=`)); return p ? p.slice(n.length + 3) : d; };
export const PORT = arg("port", process.env.MARGIN_PORT || "8770");
export const APP = `http://127.0.0.1:${PORT}/index.html`;
export const sleep = ms => new Promise(r => setTimeout(r, ms));

/* MARGIN_FAULTS=1: what the app itself does wrong while a suite runs (an error nobody caught, a promise that failed and nobody asked, an error it wrote
   to the console), each once with how often, printed when the suite ends. The browser says it, so it works on any build. No test fails by it. */
const faults = process.env.MARGIN_FAULTS ? new Map() : null;
const fault = (kind, text, st) => { const f = st && st.callFrames && st.callFrames.find(c => !/^console\./.test(c.functionName)), k = kind + ": " + String(text || "").split("\n").slice(0, 3).join(" | ").replace(/https?:\/\/[^\s)]*\/([\w.-]*)(\?[^\s):]*)?/g, "$1").slice(0, 400) + (f ? "  @ " + f.functionName + " " + (f.lineNumber + 1) + ":" + (f.columnNumber + 1) : ""); faults.set(k, (faults.get(k) || 0) + 1); };
if (faults) process.on("exit", () => { console.log("\nThe app's own faults: " + (faults.size || "none")); for (const [k, n] of faults) console.log("  " + n + " x " + k); });
function hear(m){
  if (m.method === "Runtime.exceptionThrown"){ const d = m.params.exceptionDetails, x = d.exception || {}; fault(d.text, x.description || JSON.stringify(x.value), d.stackTrace); }
  else if (m.method === "Runtime.consoleAPICalled" && /^(error|warning|assert)$/.test(m.params.type)) fault("console." + m.params.type, m.params.args.map(a => a.description || String(a.value)).join(" "), m.params.stackTrace);
}

export class Cdp {
  constructor(ws){ this.ws = ws; this.seq = 0; this.pending = new Map(); }
  static async attach(u){
    const ws = new WebSocket(u);
    await new Promise((res, rej) => { const t = setTimeout(() => rej(new Error("ws timeout")), 8000);
      ws.addEventListener("open", () => { clearTimeout(t); res(); }, { once: true });
      ws.addEventListener("error", e => { clearTimeout(t); rej(e.error || e); }, { once: true }); });
    const c = new Cdp(ws);
    ws.addEventListener("message", e => { const m = JSON.parse(String(e.data)); if (faults && m.method) hear(m);
      if (m.id && c.pending.has(m.id)){ const p = c.pending.get(m.id); c.pending.delete(m.id);
        m.error ? p.reject(new Error(p.method + ": " + m.error.message)) : p.resolve(m.result || {}); }
      /* "Leave this page? Something is not saved yet": asked when a suite goes on to its next page faster than the app has written. Nobody answers here, and the tab stood still for good. */
      else if (m.method === "Page.javascriptDialogOpening" && m.params && m.params.type === "beforeunload") c.send("Page.handleJavaScriptDialog", { accept: true }).catch(() => {});
      /* any other question of the browser itself holds the page for ever too: it is answered with no, and written down (1 Jan 2027) */
      else if (m.method === "Page.javascriptDialogOpening"){ console.log("  (the browser asked: " + (m.params || {}).type + " " + JSON.stringify(String((m.params || {}).message)).slice(0, 200) + ")"); c.send("Page.handleJavaScriptDialog", { accept: false }).catch(() => {}); }
      else if (m.method === "Debugger.paused" && c.looking) c.looking(m.params.callFrames || []); });
    return c;
  }
  send(method, params = {}){ const id = ++this.seq;
    return new Promise((res, rej) => { const clock = method === "Runtime.evaluate" ? setTimeout(() => this.stuck(id, params.expression), 240000) : method === "Page.navigate" ? setTimeout(() => this.again(id, params), 20000) : 0;
      if (clock && clock.unref) clock.unref(); const end = f => x => { clearTimeout(clock); f(x); };
      this.pending.set(id, { resolve: end(res), reject: end(rej), method });
      this.ws.send(JSON.stringify({ id, method, params })); }); }
  /* Chrome itself sometimes begins to open a page that is asked for right behind another one, and never goes on: nothing is sent to the server, no question stands open, the old page answers as if nothing were (seen from outside on
     1 Jan 2027, after big-19 had stood still for ten minutes three times in two days). Stopped and asked for once more, it opens at once. */
  again(id, params){ const p = this.pending.get(id); if (!p) return; console.log("  (Chrome began to open a page and did not go on for twenty seconds: asked for once more)"); this.pending.delete(id); const n = ++this.seq; this.pending.set(n, p);
    this.ws.send(JSON.stringify({ id: ++this.seq, method: "Page.stopLoading", params: {} })); setTimeout(() => this.ws.send(JSON.stringify({ id: n, method: "Page.navigate", params })), 300); }
  /* A page that has not answered for four minutes: a suite stood still like that twice, for ten minutes, and nobody knew where (big-19, 1 Jan 2027). Now it says what was asked and what the page is doing, and goes on with an error. */
  async stuck(id, what){
    const p = this.pending.get(id); if (!p) return; const words = "no answer from the page for four minutes to: " + String(what).replace(/\s+/g, " ").slice(0, 260); console.log("  (" + words + ")");
    const frames = await new Promise(res => { this.looking = res; for (const m of ["Debugger.enable", "Debugger.pause"]) this.ws.send(JSON.stringify({ id: ++this.seq, method: m, params: {} })); setTimeout(() => res(null), 6000); }); this.looking = null;
    console.log(frames ? "  (the page is busy in: " + frames.slice(0, 12).map(f => (f.functionName || "?") + ":" + (f.location.lineNumber + 1)).join(" < ") + ")" : "  (no program of the page is running: it waits for something)");
    for (const m of ["Debugger.resume", "Debugger.disable"]) this.ws.send(JSON.stringify({ id: ++this.seq, method: m, params: {} }));
    if (this.pending.has(id)){ this.pending.delete(id); p.reject(new Error(words)); }
  }
}
export async function ev(cdp, expression){
  const o = await cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture: true });
  if (o.exceptionDetails){ const d = o.exceptionDetails; throw new Error(d.exception?.description || d.text || "eval failed"); }
  return o.result ? o.result.value : undefined;
}
/* run a function in the page with JSON arguments */
export const call = (cdp, fn, ...args) => ev(cdp, `(${fn.toString()})(${args.map(a => JSON.stringify(a)).join(",")})`);
export async function waitFor(cdp, expr, label, timeout = 20000){
  const until = Date.now() + timeout; let last;
  while (Date.now() < until){ try { last = await ev(cdp, expr); } catch (e) { last = String(e); } if (last) return last; await sleep(40); }
  throw new Error("timeout waiting for " + label + " (last=" + JSON.stringify(last) + ")");
}

/* A fresh tab on the working build, as a tablet: touch on, service worker bypassed. */
/* MARGIN_W / MARGIN_H / MARGIN_DPR override a suite's own screen, so the same
   checks can be run at the tablet's size (1244 x 779 at 2.25, either way up). */
/* bars: false puts the floating favourites bar away before the app starts: it is up
   by default since b213, and a suite that writes anywhere on the page would write on
   it. The joins suite looks at the bars themselves and asks for true.
   Since b251 both bars stand in a strip beside the page, which begins 45 points further in for it. float: true for a suite about bars that float over the page. */
export async function openTab({ width = 876, height = 1300, dpr = 1, bars = false, float = false, android = false, red = true, wall = true } = {}){
  if (process.env.MARGIN_W) width = Number(process.env.MARGIN_W);
  if (process.env.MARGIN_H) height = Number(process.env.MARGIN_H);
  if (process.env.MARGIN_DPR) dpr = Number(process.env.MARGIN_DPR);
  const t = await (await fetch(`${CDP}/json/new?about:blank`, { method: "PUT" })).json();
  const cdp = await Cdp.attach(t.webSocketDebuggerUrl);
  await Promise.all([cdp.send("Page.enable"), cdp.send("Runtime.enable")]);
  await cdp.send("Network.enable");
  await cdp.send("Network.setBypassServiceWorker", { bypass: true });
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  if (!wall) await cdp.send("Page.setBypassCSP", { enabled: true });              /* without the browser's own rule against scripts in the markup (b261): does the app's hold alone? */
  await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: dpr, mobile: false, screenWidth: width, screenHeight: height });
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  /* android: the app is told it runs in Chrome on the tablet (what the pen's side button does there, see _chromepen.mjs) */
  if (android) await cdp.send("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36", platform: "Linux armv81" });
  /* remember the last transform each canvas was given, so a test can tell
     where the handwriting was actually drawn */
  await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `
    window.__frame = 0; window.__tf = {};
    (function(){ var st = CanvasRenderingContext2D.prototype.setTransform;
      CanvasRenderingContext2D.prototype.setTransform = function(a, b, c, d, e, f){
        var id = this.canvas && this.canvas.id;
        if (id) window.__tf[id] = { a: a, d: d, e: e, f: f, frame: window.__frame };
        return st.apply(this, arguments); }; })();` });
  if (!bars) await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `try { if (!localStorage.getItem("margin-bars")) localStorage.setItem("margin-bars", '{"favBar":false}'); } catch (e) {}` });
  /* An app in which nobody has written yet begins with bare paper since b255. A suite that asks for the bars gets what every other device has: both of them up, two small
     buttons on a phone. How a really new device looks is the business of firstlook-browser.mjs, which opens windows of its own. */
  if (bars && !float) await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `try { if (!sessionStorage.getItem("__bars")){ sessionStorage.setItem("__bars", "1"); localStorage.removeItem("margin-bars"); }
    if (!localStorage.getItem("margin-bars")){ var small = Math.min(innerWidth, innerHeight) < 600; localStorage.setItem("margin-bars", JSON.stringify({ favBar: true, jumpBar: true, favMin: small, jumpMin: small })); } } catch (e) {}` });
  if (float) await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `try { if (!localStorage.getItem("margin-bars")) localStorage.setItem("margin-bars", '{"favBar":true,"favMin":false,"jumpBar":true,"jumpMin":false,"favSide":false,"jumpSide":false}'); } catch (e) {}` });
  await cdp.send("Page.navigate", { url: APP + "?boot=" + Date.now() });
  await waitFor(cdp, `document.readyState === "complete" && typeof MarginCore === "object"`, "boot");
  /* each tab gets a database of its own name-space by using a new notebook;
     a stale service worker from an earlier run is cleared so the working
     build is what is tested */
  await ev(cdp, `(async () => { try {
      if (navigator.serviceWorker){ const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(r => r.unregister())); }
      if (window.caches){ const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); }
    } catch (e) {} return true; })()`);
  /* The red question about a backup has always stood over the page in these suites, and the places many of them measure begin under it. Since the app no longer
     asks somebody who has just begun (31 Dec 2026), the last backup here is ten days old. red: false for the first minutes of somebody new. */
  /* in an old browser (the suites can be run in one: CHROME=…, b259) the app says once that it is old, and that line pushes the page down: these suites have seen it */
  await ev(cdp, `MarginCore.setMeta("hideOldTip", 1).then(() => true, () => true)`);
  if (red) await ev(cdp, `(async () => { try { if (!await MarginCore.getMeta("lastBackup", 0)) await MarginCore.setMeta("lastBackup", Date.now() - 10 * 864e5);
      const red = document.getElementById("backupBar"); if (red){ document.getElementById("backupText").textContent = "It has been 10 days since your last backup. Save one now?"; red.hidden = false; } } catch (e) {} return true; })()`);
  return { cdp, id: t.id, close: async () => { try { await fetch(`${CDP}/json/close/${t.id}`); } catch (_) {} } };
}

/* A Margin in which nothing is written by hand has a fixed place for its handwriting from the first start (b249), so every library made here has one.
   This takes it away again: a library from before, whose handwriting goes by the width of the window. To be called before the page is opened again. */
export const forgetPlace = cdp => call(cdp, async function(){ try { localStorage.removeItem("margin-autopin"); } catch (e) {}
  const db = await new Promise((r, j) => { const q = indexedDB.open("margin"); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); });
  await new Promise((r, j) => { const t = db.transaction(["meta"], "readwrite"); t.objectStore("meta").delete("inkPin"); t.oncomplete = r; t.onerror = t.onabort = () => j(t.error); }); db.close(); return true; });

/* A notebook of numbered pages. Every paragraph carries data-lm="<page>-<line>"
   so a test can follow one line of one page across a page turn, whichever of
   the three places (live page, band above, band below) it is drawn in. Ink: a
   thick bar across each page at a height that differs per page, a tall bar
   down it, and sixty scribbles so drawing has real work to do. */
export async function makeFixture(cdp, { pages = 6, lines = 44, extra = {} } = {}){
  return await call(cdp, async function(pages, lines, extra){
    const C = MarginCore;
    const nb = await C.createNotebook("__test " + Date.now(), "slate");
    const s1 = (await C.sectionsIn(nb.id))[0];
    const first = (await C.notesIn(nb.id))[0];
    const made = [];
    for (let pn = 1; pn <= pages; pn++){
      const n = (pn === 1) ? first : await C.createNote(nb.id, "S1P" + pn, s1.id);
      let html = "";
      for (let L = 1; L <= lines; L++) html += `<p data-lm="${pn}-${L}">P${pn} L${L} the quick brown fox ${pn}.${L}</p>`;
      await C.saveNote(n.id, { title: "S1P" + pn, sectionId: s1.id, html });
      const a = await C.getPageInk(n.id, { create: true });
      const y = 300 + 40 * pn;
      const h = C.newStroke("pen", "ink", 6); h.pts = [120, y, .7, 250, y, .7, 380, y, .7, 500, y, .7, 620, y, .7];
      const v = C.newStroke("pen", "blue", 6); v.pts = [400, 200, .7, 400, 500, .7, 400, 800, .7, 400, 1100, .7, 400, 1400, .7];
      const strokes = [h, v];
      for (let k = 0; k < 60; k++){
        const s = C.newStroke("pen", "ink", 2); const x0 = 80 + (k % 10) * 62, y0 = 150 + Math.floor(k / 10) * 210; const pts = [];
        for (let i = 0; i < 24; i++) pts.push(x0 + i * 2 + Math.sin(i + k) * 6, y0 + Math.cos(i * 0.7 + k) * 10, .6);
        s.pts = pts; strokes.push(s);
      }
      await C.saveAsset(a.id, { strokes });
      made.push({ id: n.id, n: pn, barY: y });
    }
    if (extra && Object.keys(extra).length){
      const ex = {}; for (const k of Object.keys(extra)) ex[made[Number(k) - 1].id] = extra[k];
      await C.setMeta("pageExtra", ex);
    }
    return { nbId: nb.id, pages: made };
  }, pages, lines, extra);
}
/* Filler notebooks written straight into storage, so costs that grow with the
   size of the whole library show up. Six pages hide them; five hundred do not. */
export async function makeBallast(cdp, { notebooks = 20, pagesPer = 20, strokes = 120, pts = 24 } = {}){
  return await call(cdp, async function(notebooks, pagesPer, strokes, pts){
    const C = MarginCore;
    const tnb = await C.createNotebook("__ballast template", "slate");
    const tnote = (await C.notesIn(tnb.id))[0];
    const tink = await C.getPageInk(tnote.id, { create: true });
    const db = await new Promise((res, rej) => { const r = indexedDB.open("margin"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    let html = ""; for (let L = 1; L <= 40; L++) html += `<p>Ballast line ${L} lorem ipsum dolor sit amet ${L}</p>`;
    let total = 0;
    for (let b = 0; b < notebooks; b++){
      const nb = await C.createNotebook("__ballast " + b, "slate");
      const sec = (await C.sectionsIn(nb.id))[0];
      await new Promise((res, rej) => {
        const tx = db.transaction(["notes", "assets"], "readwrite"); const ns = tx.objectStore("notes"), as = tx.objectStore("assets");
        for (let p = 0; p < pagesPer; p++){
          const id = "nt_bal_" + b + "_" + p + "_" + Date.now().toString(36);
          ns.put(Object.assign({}, tnote, { id, notebookId: nb.id, sectionId: sec.id, title: "S1P" + (p + 2), html, order: (p + 2) * 1000, createdAt: Date.now(), lastEdited: Date.now() }));
          const ss = [];
          for (let k = 0; k < strokes; k++){ const s = C.newStroke("pen", "ink", 2); const x0 = 60 + (k % 12) * 55, y0 = 120 + Math.floor(k / 12) * 120; const arr = [];
            for (let i = 0; i < pts; i++) arr.push(Math.round((x0 + i * 2 + Math.sin(i + k) * 6) * 10) / 10, Math.round((y0 + Math.cos(i * 0.7 + k) * 10) * 10) / 10, .6);
            s.pts = arr; ss.push(s); }
          as.put(Object.assign({}, tink, { id: "ink_bal_" + b + "_" + p + "_" + Date.now().toString(36), noteId: id, strokes: ss, createdAt: Date.now(), lastEdited: Date.now() }));
          total++;
        }
        tx.oncomplete = res; tx.onerror = () => rej(tx.error);
      });
    }
    db.close();
    return total;
  }, notebooks, pagesPer, strokes, pts);
}
export async function openNote(cdp, fx, idx, { immerse = true, settle = 700 } = {}){
  const p = fx.pages[idx];
  await cdp.send("Page.navigate", { url: `${APP}?t=${Date.now()}#/nb/${fx.nbId}/note/${p.id}` });
  await waitFor(cdp, `typeof MarginCore === "object" && document.getElementById("body") && document.getElementById("body").dataset.noteId === ${JSON.stringify(p.id)}`, "page " + (idx + 1) + " open");
  await sleep(settle);
  if (immerse){ await ev(cdp, `document.getElementById("immerseBtn").click()`); await sleep(350); }
}
export const paperBox = cdp => call(cdp, function(){ const p = document.getElementById("paper"); const r = p.getBoundingClientRect();
  return { l: r.left, t: r.top, w: r.width, h: r.height, z: parseFloat(p.style.getPropertyValue("--z")) || 1, st: p.scrollTop, sl: p.scrollLeft, sh: p.scrollHeight, sw: p.scrollWidth }; });
export const liveInfo = cdp => call(cdp, function(){ const b = document.getElementById("body");
  return { mounted: b.dataset.noteId, title: document.getElementById("noteTitle").value, hash: location.hash, diag: window.MarginDiag ? Object.assign({}, window.MarginDiag) : null,
           swapping: document.body.classList.contains("swapping") }; });

/* ---- input ---- */
export async function touchDrag(cdp, { x, y0, y1, x1 = null, steps = 60, stepMs = 16, hold = 0, lift = true }){
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: y0, id: 1 }] });
  for (let i = 1; i <= steps; i++){
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x1 == null ? x : x + (x1 - x) * i / steps, y: y0 + (y1 - y0) * i / steps, id: 1 }] });
    await sleep(stepMs);
  }
  if (hold) await sleep(hold);
  if (lift) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}
export async function pinch(cdp, { cx, cy, d0, d1, steps = 40, stepMs = 16, dx = 0, dy = 0, hold = 0 }){
  const pts = (d, ox, oy) => [{ x: cx + ox - d / 2, y: cy + oy, id: 1 }, { x: cx + ox + d / 2, y: cy + oy, id: 2 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [pts(d0, 0, 0)[0]] });
  await sleep(12);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pts(d0, 0, 0) });
  for (let i = 1; i <= steps; i++){ const k = i / steps;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pts(d0 + (d1 - d0) * k, dx * k, dy * k) }); await sleep(stepMs); }
  if (hold) await sleep(hold);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [pts(d1, dx, dy)[1]] });
  await sleep(12);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}
export async function penStroke(cdp, pts, { stepMs = 8 } = {}){
  const [x0, y0] = pts[0];
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x0, y: y0, pointerType: "pen" });
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: x0, y: y0, button: "left", buttons: 1, clickCount: 1, pointerType: "pen", force: 0.6 });
  for (let i = 1; i < pts.length; i++){
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: pts[i][0], y: pts[i][1], button: "left", buttons: 1, pointerType: "pen", force: 0.6 });
    await sleep(stepMs);
  }
  const [xe, ye] = pts[pts.length - 1];
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: xe, y: ye, button: "left", buttons: 0, clickCount: 1, pointerType: "pen" });
}
export const line = (x0, y0, x1, y1, n = 16) => Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]);
export async function wheel(cdp, { x, y, dy, dx = 0, n = 10, gap = 30, ctrl = false }){
  for (let i = 0; i < n; i++){
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: dx, deltaY: dy, modifiers: ctrl ? 2 : 0 });
    await sleep(gap);
  }
}

/* ---- the frame recorder ----
   Samples the page AFTER each frame's own callbacks have run (a message posted
   from inside the frame is delivered once the frame is done), so what it reads
   is what was painted. Per frame: the scroll, the zoom, which page is live,
   where a few lines of every drawn page are on screen, where the handwriting
   layer last drew the page's origin against where the page actually is, and
   whether each page's ink bar is really on its canvas. */
export async function startRecorder(cdp, fx, { probes = true, every = 6 } = {}){
  await call(cdp, function(fx, probes, every){
    const R = window.__rec = { frames: [], on: true, long: [] };
    const idToN = {}, barY = {}; fx.pages.forEach(p => { idToN[p.id] = p.n; barY[p.n] = p.barY; });
    const ch = new MessageChannel();
    window.__ptr = window.__ptr || { y: null, x: null, down: false };
    if (!window.__ptrOn){ window.__ptrOn = true;
      ["pointerdown", "pointermove"].forEach(t => document.addEventListener(t, e => { if (e.pointerType === "touch"){ window.__ptr.y = e.clientY; window.__ptr.x = e.clientX; window.__ptr.down = true; } }, true));
      ["pointerup", "pointercancel"].forEach(t => document.addEventListener(t, e => { if (e.pointerType === "touch") window.__ptr.down = false; }, true)); }
    function probe(cv, cssX, cssY){
      try { const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return null;
        const px = Math.round((cssX - r.left) * cv.width / r.width), py = Math.round((cssY - r.top) * cv.height / r.height);
        if (px < 2 || py < 2 || px > cv.width - 3 || py > cv.height - 3) return null;
        const d = cv.getContext("2d").getImageData(px - 2, py - 2, 5, 5).data;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 40) return 1;
        return 0; } catch (e) { return null; }
    }
    ch.port1.onmessage = () => {
      if (!R.on) return;
      const paper = document.getElementById("paper"), body = document.getElementById("body");
      const pr = paper.getBoundingClientRect();
      const z = parseFloat(paper.style.getPropertyValue("--z")) || 1;
      const f = { t: performance.now(), st: paper.scrollTop, sl: paper.scrollLeft, z, live: idToN[body.dataset.noteId] || 0, sh: paper.scrollHeight,
                  lm: {}, ink: {}, sw: document.body.classList.contains("swapping") ? 1 : 0,
                  py: window.__ptr.down ? window.__ptr.y : null, px: window.__ptr.down ? window.__ptr.x : null };
      const els = paper.querySelectorAll("[data-lm]");
      for (let i = 0; i < els.length; i++){
        const k = els[i].getAttribute("data-lm"); if (every > 1 && Number(k.split("-")[1]) % every !== 1) continue; if (!(Number(k.split("-")[1]) > 0)) continue;
        const r = els[i].getBoundingClientRect(); if (r.bottom < pr.top - 50 || r.top > pr.bottom + 50) continue;
        const host = els[i].closest("#body") ? "L" : (els[i].closest("#prevPeekBody") ? "P" : (els[i].closest("#nextPeekBody") ? "N" : "?"));
        (f.lm[k] = f.lm[k] || []).push([Math.round(r.top * 10) / 10, Math.round(r.left * 10) / 10, host]);
      }
      const sheet = paper.querySelector(".sheet"), sr = sheet.getBoundingClientRect();
      /* where page x=0, y=0 is on screen. The app says how far left of the
         paper its ink origin sits (MarginDiag.inkInset, in page units); a build
         that does not say is using the centring margin of an unzoomed sheet. */
      const D = window.MarginDiag;
      const inset = (D && typeof D.inkInset === "function") ? D.inkInset()
                  : Math.max(0, (paper.clientWidth - Math.min(794, paper.clientWidth)) / 2);
      const tf = window.__tf.inkLayer, dpr = window.devicePixelRatio || 1, cv = document.getElementById("inkLayer"), cr = cv.getBoundingClientRect();
      /* mid-pinch the scroller and the ink layer are one picture under one
         transform: every rectangle here is read through it, so the page's own
         scale is the laid-out zoom times the picture's */
      const cs = cv.offsetWidth ? cr.width / cv.offsetWidth : 1;
      f.s = Math.round(cs * 10000) / 10000;
      f.sw2 = [Math.round(sr.width * 10) / 10, Math.round(sr.left * 10) / 10];
      const dom = { x: sr.left - inset * z * cs, y: sr.top };
      if (tf) f.inkOff = [Math.round((cr.left + tf.e / dpr * cs - dom.x) * 10) / 10, Math.round((cr.top + tf.f / dpr * cs - dom.y) * 10) / 10, Math.round((tf.a / dpr - z) * 1000) / 1000];
      if (probes){
        if (f.live){ const yS = dom.y + barY[f.live] * z * cs, xS = dom.x + 300 * z * cs; if (yS > pr.top + 4 && yS < pr.bottom - 4 && xS > pr.left + 4 && xS < pr.right - 4) f.ink["L" + f.live] = probe(cv, xS, yS); }
        [["prevPeekInk", "prevPeekPage", "P"], ["nextPeekInk", "nextPeekPage", "N"]].forEach(a => {
          const pc = document.getElementById(a[0]), host = document.getElementById(a[1]); if (!pc || !host || host.offsetParent === null) return;
          const n = idToN[pc.getAttribute("data-for")]; if (!n) return; const hr = host.getBoundingClientRect(); if (hr.height < 60) return;
          const yS = hr.top + barY[n] * z * cs;
          const x2 = hr.left + (dom.x - sr.left) + 300 * z * cs;
          if (yS > pr.top + 4 && yS < pr.bottom - 4) f.ink[a[2] + n] = probe(pc, x2, yS);
        });
      }
      R.frames.push(f);
    };
    function tick(){ window.__frame++; if (R.on){ ch.port2.postMessage(0); requestAnimationFrame(tick); } }
    requestAnimationFrame(tick);
    try { new PerformanceObserver(l => l.getEntries().forEach(e => R.long.push(Math.round(e.duration)))).observe({ entryTypes: ["longtask"] }); } catch (e) {}
  }, fx, probes, every);
}
export const stopRecorder = cdp => call(cdp, function(){ const R = window.__rec; R.on = false; return { frames: R.frames, long: R.long }; });

/* What went wrong, frame by frame.
   - rigid: between two frames every line drawn in both must have moved by the
     same amount. One that did not has jumped against the rest of the page.
   - twice: one line of one page drawn in two places at once.
   - inkOff: the handwriting layer drew the page somewhere other than where the
     page is. inkGone: a page's ink bar missing from a canvas that had it.
   - held: with a finger down, the page must stay under the finger. The spread
     of (line position minus finger position) over one drag is how far it slid.
   - mid: frames painted while a page turn was still in the air. */
export function analyse(rec){
  const F = rec.frames; const out = { frames: F.length, pages: [], turns: 0, rigid: [], twice: [], inkOff: [], inkGone: [], mid: 0, long: rec.long, held: 0 };
  let lastLive = null; const seen = {}; let drag = null;
  for (let i = 0; i < F.length; i++){
    const f = F[i];
    if (f.live !== lastLive){ out.pages.push(f.live); if (lastLive != null) out.turns++; lastLive = f.live; }
    if (f.sw) out.mid++;
    for (const k of Object.keys(f.lm)) if (f.lm[k].length > 1){ const ys = f.lm[k].map(a => a[0]); if (Math.max(...ys) - Math.min(...ys) > 4) out.twice.push({ i, k, ys }); }
    if (f.inkOff && (Math.abs(f.inkOff[0]) > 1.5 || Math.abs(f.inkOff[1]) > 1.5 || Math.abs(f.inkOff[2]) > 0.004)) out.inkOff.push({ i, off: f.inkOff });
    for (const k of Object.keys(f.ink)){ const n = k.slice(1); if (f.ink[k] === 1) seen[n] = i; else if (f.ink[k] === 0 && seen[n] != null) out.inkGone.push({ i, k }); }
    /* finger tracking */
    if (f.py != null){
      if (!drag) drag = { lo: {}, hi: {} };
      for (const k of Object.keys(f.lm)){ if (f.lm[k].length !== 1) continue; const d = f.lm[k][0][0] - f.py;
        if (drag.lo[k] == null){ drag.lo[k] = d; drag.hi[k] = d; } else { drag.lo[k] = Math.min(drag.lo[k], d); drag.hi[k] = Math.max(drag.hi[k], d); } }
    } else if (drag){
      for (const k of Object.keys(drag.lo)) out.held = Math.max(out.held, Math.round((drag.hi[k] - drag.lo[k]) * 10) / 10);
      drag = null;
    }
    if (i === 0) continue;
    const a = F[i - 1], ds = [];
    for (const k of Object.keys(f.lm)){ if (!a.lm[k] || f.lm[k].length !== 1 || a.lm[k].length !== 1) continue;
      ds.push({ k, dy: f.lm[k][0][0] - a.lm[k][0][0], dx: f.lm[k][0][1] - a.lm[k][0][1], h: a.lm[k][0][2] + ">" + f.lm[k][0][2] }); }
    if (ds.length >= 2 && Math.abs(f.z - a.z) < 1e-6){
      const med = v => { const s = v.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
      const my = med(ds.map(d => d.dy)), mx = med(ds.map(d => d.dx));
      const bad = ds.filter(d => Math.abs(d.dy - my) > 2 || Math.abs(d.dx - mx) > 2);
      if (bad.length) out.rigid.push({ i, bad: bad.slice(0, 3).map(b => `${b.k} ${Math.round((b.dy - my) * 10) / 10}/${Math.round((b.dx - mx) * 10) / 10} ${b.h}`) });
    }
  }
  if (drag) for (const k of Object.keys(drag.lo)) out.held = Math.max(out.held, Math.round((drag.hi[k] - drag.lo[k]) * 10) / 10);
  return out;
}

/* tiny assertion kit, in the voice of the other suites */
export function kit(){
  let pass = 0, fail = 0;
  return {
    eq(name, cond, detail){ if (cond){ pass++; console.log("  ok   " + name); } else { fail++; console.log("  FAIL " + name + (detail !== undefined ? "   <- " + (typeof detail === "string" ? detail : JSON.stringify(detail)) : "")); } },
    head(s){ console.log("\n" + s); },
    done(){ console.log("\n" + pass + " passed, " + fail + " failed"); process.exitCode = fail ? 1 : 0; return fail; }
  };
}
