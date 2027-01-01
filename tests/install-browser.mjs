/* The app as an app (point 19 of the night plan, 31 Dec 2026).

   The most dangerous line of the install file is its "id". Until now there was none, and then the browser takes the start address.
   Another id than that, and the tablet holds the new version for ANOTHER app: a second icon, and an empty one. The trap: an id is
   not read from the folder of the file but from the root of the server, so "./index.html" is wrong and only the whole path is
   right. So both files are asked at the same address the app really has, and the browser itself says who they are.
   Run: node tests/browser-run.mjs install */
import { createServer } from "node:http"; import { readFile } from "node:fs/promises"; import { join, normalize, dirname } from "node:path"; import { fileURLToPath } from "node:url";
import { CDP, Cdp, ev, sleep, kit, waitFor } from "./_browser.mjs";
const T = kit(), root = normalize(join(dirname(fileURLToPath(import.meta.url)), "..")), AT = "/My_Note_app_Sadan_16aug26/";
let plain = false, off = false; const TYPES = { html: "text/html", js: "text/javascript", webmanifest: "application/manifest+json", png: "image/png", jpg: "image/jpeg", json: "application/json" };
const srv = createServer(async (q, a) => { try { if (off) { q.socket.destroy(); return; } let p = decodeURIComponent(q.url.split("?")[0]); if (!p.startsWith(AT)) throw 0; p = p.slice(AT.length) || "index.html"; let b = await readFile(normalize(join(root, p)));
  if (plain && p === "manifest.webmanifest") { const m = JSON.parse(b); delete m.id; b = JSON.stringify(m); } a.writeHead(200, { "content-type": TYPES[p.split(".").pop()] || "application/octet-stream", "cache-control": "no-store" }); a.end(b); } catch (e) { a.writeHead(404); a.end(); } });
await new Promise(r => srv.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${srv.address().port}${AT}`;
const tab = async () => { const t = await (await fetch(`${CDP}/json/new?about:blank`, { method: "PUT" })).json(), c = await Cdp.attach(t.webSocketDebuggerUrl); await c.send("Page.enable"); await c.send("Runtime.enable"); await c.send("Network.enable"); return { c, close: () => fetch(`${CDP}/json/close/${t.id}`).catch(() => {}) }; };
try {
  T.head("the same app as before:");
  const ids = []; for (plain of [true, false]) { const { c, close } = await tab(); await c.send("Page.navigate", { url: BASE + "index.html" }); await waitFor(c, `typeof MarginCore === "object"`, "the app"); const r = await c.send("Page.getAppId"), m = await c.send("Page.getAppManifest"); ids.push([r.appId, r.recommendedId, (m.errors || []).map(e => e.message)]); await close(); }
  T.eq("the browser takes it for the app that is installed already", !!ids[0][0] && ids[0][0] === ids[1][0], ids);
  T.eq("and finds nothing to complain about in the file", !ids[1][2].length, ids[1][2]);
  const m = JSON.parse(await readFile(join(root, "manifest.webmanifest"), "utf8"));
  T.eq("start and place are untouched", m.start_url === "./index.html" && m.scope === "./", [m.start_url, m.scope]);
  let bad = []; for (const i of [...m.icons, ...(m.screenshots || [])]) { const b = await readFile(join(root, i.src)).catch(() => null); let w = 0, h = 0; if (b && b[0] === 0x89) { w = b.readUInt32BE(16); h = b.readUInt32BE(20); } else if (b) for (let k = 2; k < b.length - 9;) { if (b[k] !== 0xff) break; const t = b[k + 1]; if (t >= 0xc0 && t <= 0xc3) { h = b.readUInt16BE(k + 5); w = b.readUInt16BE(k + 7); break; } k += 2 + b.readUInt16BE(k + 2); } if (w + "x" + h !== i.sizes) bad.push([i.src, i.sizes, w + "x" + h]); }
  T.eq("every picture it names is there, in the size it says", !bad.length, bad);

  T.head("started without the internet:");
  const { c, close } = await tab(); await c.send("Page.navigate", { url: BASE + "index.html" }); await waitFor(c, `typeof MarginCore === "object"`, "the app");
  await waitFor(c, `navigator.serviceWorker.ready.then(r => !!r.active && r.active.state === "activated")`, "the helper in the background", 30000);
  await waitFor(c, `caches.keys().then(async k => { const c = await caches.open(k.find(x => /^margin-20/.test(x))); return (await c.keys()).length >= 10; })`, "everything laid by", 30000).catch(() => {});
  off = true; srv.closeAllConnections();
  await c.send("Page.navigate", { url: BASE + "index.html" }); await waitFor(c, `typeof MarginCore === "object" && document.readyState === "complete"`, "the app without the net", 20000); T.eq("the app opens", true);
  T.eq("formulas and PDF pages work too: their programs were laid by", await ev(c, `Promise.all(["./pdf.min.js", "./pdf.worker.min.js", "./sync-client.js"].map(u => fetch(u).then(r => r.ok, () => false))).then(l => l.every(Boolean))`) && await ev(c, `typeof katex === "object"`));
  for (const p of ["privacy.html", "licences.html"]) { await c.send("Page.navigate", { url: BASE + p }); await sleep(700); T.eq(p + " can be read as well", await ev(c, `/Nibleaf/.test(document.title) && !document.getElementById("body")`), await ev(c, "document.title")); }
  await close();
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 600)); }
finally { srv.close(); srv.closeAllConnections(); T.done(); }
