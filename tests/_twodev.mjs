/* Two devices side by side (MG-04).

   Each "device" is a browser context of its own in the one headless Chrome:
   its own IndexedDB, its own deviceId, its own clock if you want one — as
   separate as the tablet and the laptop are. Both talk to a real copy of the
   sync server (tests/_syncserver.mjs runs sync-server/worker.js in Node), so
   what is tested is the app, the wire and the server together.

   Everything here goes through what a person can reach (the Sync button, the
   page, the keyboard, the pen) or through MarginCore, never through a private
   variable — so the same suite can be run on an older build to see what a
   change bought. */
import { CDP, Cdp, APP, ev, call, waitFor, sleep } from "./_browser.mjs";

let browserWs = null;
async function browser(){
  if (browserWs) return browserWs;
  const v = await (await fetch(CDP + "/json/version")).json();
  browserWs = await Cdp.attach(v.webSocketDebuggerUrl);
  return browserWs;
}

/* A clock that is wrong by `skew` milliseconds, for one device only. It is put
   in before any of the app's own code runs and can be moved while it runs. */
const skewScript = ms => `(function(){
  var RD = Date, rn = RD.now.bind(RD);
  window.__skew = ${Number(ms) || 0};
  class SD extends RD { constructor(...a){ if (a.length) super(...a); else super(rn() + window.__skew); } static now(){ return rn() + window.__skew; } }
  window.Date = SD; window.__realNow = rn;
})();`;

export async function openDevice(name, { width = 876, height = 1300, dpr = 1, skew = 0, url = APP, touch = true } = {}){
  if (process.env.MARGIN_W) width = Number(process.env.MARGIN_W);
  if (process.env.MARGIN_H) height = Number(process.env.MARGIN_H);
  if (process.env.MARGIN_DPR) dpr = Number(process.env.MARGIN_DPR);
  const b = await browser();
  const { browserContextId } = await b.send("Target.createBrowserContext", { disposeOnDetach: false });
  const dev = { name, ctx: browserContextId, errors: [], skew, tabs: [] };
  const wsBase = CDP.replace(/^http/, "ws") + "/devtools/page/";

  dev.openWindow = async () => {
    const { targetId } = await b.send("Target.createTarget", { url: "about:blank", browserContextId, newWindow: true });
    const cdp = await Cdp.attach(wsBase + targetId);
    cdp.ws.addEventListener("message", e => { const m = JSON.parse(String(e.data));
      if (m.method === "Runtime.exceptionThrown"){ const d = m.params.exceptionDetails; dev.errors.push(String((d.exception && d.exception.description) || d.text).slice(0, 400)); } });
    await Promise.all([cdp.send("Page.enable"), cdp.send("Runtime.enable"), cdp.send("Network.enable")]);
    await cdp.send("Network.setBypassServiceWorker", { bypass: true });
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    /* two windows, and neither of them may think it is the one in the background */
    await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: true });
    await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: dpr, mobile: false, screenWidth: width, screenHeight: height });
    if (touch) await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    const s = await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: skewScript(dev.skew) });
    const win = { cdp, id: targetId, skewId: s.identifier };
    dev.tabs.push(win);
    return win;
  };
  const first = await dev.openWindow();
  dev.cdp = first.cdp;

  dev.ev = expr => ev(dev.cdp, expr);
  dev.call = (fn, ...a) => call(dev.cdp, fn, ...a);
  dev.wait = (expr, label, t) => waitFor(dev.cdp, expr, name + ": " + label, t);
  dev.boot = async (hash = "") => {
    await dev.cdp.send("Page.navigate", { url: url + "?d=" + Date.now() + hash });
    await dev.wait(`document.readyState === "complete" && typeof MarginCore === "object" && !!MarginCore.deviceId()`, "boot");
    /* a stale service worker from an earlier run must not serve an older build */
    await dev.ev(`(async () => { try { if (navigator.serviceWorker){ const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(r => r.unregister())); } } catch (e) {} return true; })()`);
    await sleep(300);
  };
  /* reopen the app where it is, as closing and opening it would */
  dev.reload = async () => { const h = await dev.ev("location.hash"); await dev.boot(h || ""); };
  /* the tab goes away without a word: no pagehide work can be waited for */
  dev.kill = async () => { try { await fetch(`${CDP}/json/close/${dev.tabs[0].id}`); } catch (e) {} dev.tabs.shift();
    const w = await dev.openWindow(); dev.cdp = w.cdp; };
  dev.offline = async on => { for (const w of dev.tabs) await w.cdp.send("Network.emulateNetworkConditions", { offline: !!on, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); };
  dev.setSkew = async ms => { dev.skew = ms;
    for (const w of dev.tabs){ await w.cdp.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: w.skewId });
      w.skewId = (await w.cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: skewScript(ms) })).identifier;
      await ev(w.cdp, `window.__skew = ${Number(ms) || 0}`); } };
  dev.close = async () => { for (const w of dev.tabs){ try { await fetch(`${CDP}/json/close/${w.id}`); } catch (e) {} }
    try { await b.send("Target.disposeBrowserContext", { browserContextId }); } catch (e) {} };

  /* ---- sync, the way he does it ---- */
  dev.syncOn = async (syncUrl, key = "test-key") => {
    await dev.call(async function(u, k){ await MarginCore.setMeta("syncUrl", u); await MarginCore.setMeta("syncKey", k); return true; }, syncUrl, key);
    await dev.reload();
    await dev.wait(`(function(){ var c = document.getElementById("syncChip"); return !!c && c.getAttribute("data-state") !== "off" || (c && /copy now/i.test(c.title)); })()`, "sync set up");
  };
  dev.chip = () => dev.call(function(){ var c = document.getElementById("syncChip"); return { state: c.getAttribute("data-state"), text: c.textContent, title: c.title }; });
  /* press Sync and wait until that round (or the one already running, and then
     a fresh one) is over */
  dev.sync = async ({ timeout = 60000, quiet = false } = {}) => {
    const idle = `document.getElementById("syncChip").getAttribute("data-state") !== "busy"`;
    await dev.wait(idle, "an earlier sync to finish", timeout);
    await dev.ev(`document.getElementById("syncChip").click()`);
    await sleep(30);
    await dev.wait(idle, "sync to finish", timeout);
    const c = await dev.chip();
    if (c.state === "err" && !quiet) throw new Error(name + ": sync failed: " + c.title);
    return c;
  };

  /* ---- pages ---- */
  dev.open = async (nbId, noteId, settle = 500) => {
    await dev.ev(`location.hash = "#/nb/${nbId}/note/${noteId}"`);
    await dev.wait(`document.getElementById("body").dataset.noteId === ${JSON.stringify(noteId)}`, "page open");
    await sleep(settle);
  };
  dev.home = async () => { await dev.ev(`location.hash = "#/"`); await sleep(250); };
  dev.note = id => dev.call(async function(id){ return await MarginCore.getNote(id); }, id);
  dev.bodyText = () => dev.ev(`document.getElementById("body").innerText`);
  dev.bodyHtml = () => dev.ev(`document.getElementById("body").innerHTML`);
  dev.flush = async () => { await dev.ev(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true }))`); await sleep(500); };

  /* put the caret in the block with this text, after `after`, and type with the
     real keyboard pipeline */
  dev.caret = (blockText, after) => dev.call(function(blockText, after){
    var b = document.getElementById("body");
    b.setAttribute("contenteditable", "true"); b.focus();
    var w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT), t;
    while ((t = w.nextNode())){
      var i = t.data.indexOf(blockText); if (i < 0) continue;
      var at = after == null ? i + blockText.length : t.data.indexOf(after, i) + after.length;
      var r = document.createRange(); r.setStart(t, at); r.collapse(true);
      var s = getSelection(); s.removeAllRanges(); s.addRange(r);
      return { at: at, text: t.data };
    }
    return null;
  }, blockText, after);
  dev.type = async (text, gap = 12) => { for (const ch of text){ await dev.cdp.send("Input.insertText", { text: ch }); if (gap) await sleep(gap); } };
  /* where the caret is: the words before and after it in its own text node */
  dev.where = () => dev.call(function(){
    var s = getSelection(); if (!s || !s.rangeCount) return null;
    var r = s.getRangeAt(0), n = r.startContainer;
    var inBody = document.getElementById("body").contains(n);
    if (n.nodeType !== 3) return { inBody: inBody, node: n.nodeName, off: r.startOffset };
    return { inBody: inBody, before: n.data.slice(Math.max(0, r.startOffset - 24), r.startOffset), after: n.data.slice(r.startOffset, r.startOffset + 24), collapsed: r.collapsed };
  });
  /* where one line of the page is on screen, and the scroll */
  dev.lineAt = text => dev.call(function(text){
    var b = document.getElementById("body"), p = document.getElementById("paper");
    var hit = Array.prototype.filter.call(b.children, function(e){ return (e.textContent || "").indexOf(text) >= 0; })[0];
    return hit ? { top: Math.round(hit.getBoundingClientRect().top * 10) / 10, scroll: Math.round(p.scrollTop) } : { top: null, scroll: Math.round(p.scrollTop) };
  }, text);

  /* ---- handwriting ---- */
  dev.addStrokes = (noteId, tags) => dev.call(async function(noteId, tags){
    var C = MarginCore; var a = await C.getPageInk(noteId, { create: true });
    var out = tags.map(function(tag, i){ var s = C.newStroke("pen", "ink", 3); s.tag = tag;
      s.pts = [100, 200 + 30 * i, .6, 160, 205 + 30 * i, .6, 220, 200 + 30 * i, .6, 300, 206 + 30 * i, .6]; return s; });
    await C.saveAsset(a.id, { strokes: (a.strokes || []).concat(out) }); await C.bumpNote(noteId);
    return out.map(function(s){ return s.id; });
  }, noteId, tags);
  dev.ink = noteId => dev.call(async function(noteId){ var a = await MarginCore.getPageInk(noteId); return a ? { id: a.id, n: (a.strokes || []).length, ids: (a.strokes || []).map(function(s){ return s.id; }).sort(), tags: (a.strokes || []).map(function(s){ return s.tag || ""; }).sort() } : null; }, noteId);
  dev.inkRows = noteId => dev.call(async function(noteId){ var l = await MarginCore.assetsFor(noteId, { includeDeleted: true }); return l.filter(function(a){ return a.kind === "page"; }).map(function(a){ return { id: a.id, n: (a.strokes || []).length, deletedAt: a.deletedAt || null }; }); }, noteId);

  await dev.boot();
  return dev;
}

/* every record of every store, blobs as their size and a checksum — for "is it all the same?" */
export const dumpAll = dev => dev.call(async function(){
  var db = await new Promise(function(res, rej){ var r = indexedDB.open("margin"); r.onsuccess = function(){ res(r.result); }; r.onerror = function(){ rej(r.error); }; });
  async function sum(b){ var h = await crypto.subtle.digest("SHA-256", await b.arrayBuffer()); return b.size + ":" + b.type + ":" + Array.from(new Uint8Array(h)).slice(0, 8).map(function(x){ return x.toString(16).padStart(2, "0"); }).join(""); }
  var out = {};
  for (var store of Array.from(db.objectStoreNames)){
    var rows = await new Promise(function(res, rej){ var q = db.transaction([store]).objectStore(store).getAll(); q.onsuccess = function(){ res(q.result); }; q.onerror = function(){ rej(q.error); }; });
    out[store] = {};
    for (var r of rows){
      var c = {};
      for (var k of Object.keys(r).sort()){ var v = r[k]; c[k] = (v instanceof Blob) ? "BLOB " + await sum(v) : v; }
      out[store][store === "meta" ? r.k : r.id] = c;
    }
  }
  db.close();
  return out;
});
