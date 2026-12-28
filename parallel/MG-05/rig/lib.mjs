process.env.MARGIN_CDP = process.env.MARGIN_CDP || "http://127.0.0.1:9333";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
export const OUT = process.env.MARGIN_SHOTS || "/tmp/margin-shots";   /* photographs and the made-up handwriting go here, never into the repo */
mkdirSync(OUT, { recursive: true });
const K = await import(new URL("../../../tests/_browser.mjs", import.meta.url));
export const { Cdp, ev, call, waitFor, sleep, touchDrag, penStroke, line, wheel, pinch } = K;
export const CDP = "http://127.0.0.1:9333";
export const HAND = JSON.parse(readFileSync(OUT + "/hand.json", "utf8")   /* made by: python3 hand.py */);
/* a tab on one of the two builds: port 8791 = my branch, 8792 = b210 */
export async function tab(port, { w = 779, h = 1244, dpr = 1, touch = true } = {}){
  const t = await (await fetch(`${CDP}/json/new?about:blank`, { method: "PUT" })).json();
  const cdp = await Cdp.attach(t.webSocketDebuggerUrl);
  await cdp.send("Page.enable"); await cdp.send("Runtime.enable"); await cdp.send("Network.enable");
  await cdp.send("Network.setBypassServiceWorker", { bypass: true });
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  const T = { cdp, port, app: `http://127.0.0.1:${port}/index.html`, id: t.id };
  T.size = async (w, h, d = dpr) => { T.w = w; T.h = h; await cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: d, mobile: false, screenWidth: w, screenHeight: h }); await sleep(250); };
  await T.size(w, h);
  if (touch) await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  T.errors = [];
  cdp.ws.addEventListener("message", e => { const m = JSON.parse(String(e.data)); if (m.method === "Runtime.exceptionThrown") T.errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
  T.go = async (hash = "#/") => { await cdp.send("Page.navigate", { url: `${T.app}?t=${Date.now()}${hash}` }); await waitFor(cdp, `document.readyState === "complete" && typeof MarginCore === "object"`, "boot"); await sleep(900); };
  T.shot = async (name, clip) => { const o = await cdp.send("Page.captureScreenshot", Object.assign({ format: "png" }, clip ? { clip: Object.assign({ scale: 1 }, clip) } : {})); const f = `${OUT}/${name}.png`; writeFileSync(f, Buffer.from(o.data, "base64")); return f; };
  T.ev = x => ev(cdp, x); T.call = (f, ...a) => call(cdp, f, ...a);
  T.tap = async (sel) => T.ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(!e) return "none"; e.click(); return "ok";})()`);
  T.close = async () => { try { await fetch(`${CDP}/json/close/${t.id}`); } catch (e) {} };
  return T;
}
/* an invented student's library, so every screen has something real to show */
export async function demo(T){
  await T.go("#/");
  const have = await T.ev(`MarginCore.allNotebooks().then(l => l.filter(n => n.name === "VLSI Design").length)`);
  if (have) return await T.ev(`MarginCore.getMeta("__demo")`);
  return await T.call(async function(H){
    const C = MarginCore;
    const g1 = await C.createGroup("Course work", "blue"), g2 = await C.createGroup("Research", "green"), g3 = await C.createGroup("Meetings", "amber");
    const day = 86400000, now = Date.now(), out = { pages: {} };
    async function nb(name, colour, g){ const n = await C.createNotebook(name, colour); if (g) await C.updateNotebook(n.id, { groupId: g.id }); return n; }
    async function ink(id, key){ if (!H[key]) return; const a = await C.getPageInk(id, { create: true }); const ss = H[key].map((s, i) => { const k = C.newStroke(s.tool, s.colour, s.width); k.pts = s.pts; k.t = now - 4000000 + i * 900; return k; }); await C.saveAsset(a.id, { strokes: ss }); }
    async function pic(id){ const cv = document.createElement("canvas"); cv.width = 1200; cv.height = 760; const x = cv.getContext("2d");
      const gr = x.createLinearGradient(0,0,1200,760); gr.addColorStop(0,"#cfe3ef"); gr.addColorStop(1,"#9fc3d8"); x.fillStyle = gr; x.fillRect(0,0,1200,760); x.fillStyle = "#1c2f3c"; x.font = "bold 64px sans-serif"; x.fillText("Course content", 420, 110); x.font = "36px sans-serif";
      ["Introduction to digital IC design","MOSFET fundamentals","CMOS logic design","Sequential circuits","Timing analysis","Memory design"].forEach((s,i)=>{ x.fillText("Module "+(i+1)+":", 120, 210+i*86); x.fillText(s, 380, 210+i*86); });
      const b = await new Promise(r => cv.toBlob(r, "image/jpeg", .85)); return await C.createImage(id, b, 1200, 760); }
    const vl = await nb("VLSI Design", "blue", g1), dg = await nb("Digital Logic", "amber", g1), ml = await nb("Machine Learning", "violet", g1);
    const pp = await nb("Sensor readout paper", "green", g2), fl = await nb("Lab log", "slate", g2);
    const mt = await nb("Weekly meetings", "red", g3), pe = await nb("Reading list", "slate", null);
    async function secs(n, names){ const have = await C.sectionsIn(n.id); const r = [have[0]]; await C.updateSection(have[0].id, { name: names[0] }); for (let i = 1; i < names.length; i++) r.push(await C.createSection(n.id, names[i], ["slate","blue","green","amber","violet"][i % 5])); return r; }
    const vs = await secs(vl, ["Lectures", "Tutorials", "Exam notes"]), ds = await secs(dg, ["Lectures", "Lab"]), ps = await secs(pp, ["Ideas", "Experiments", "Writing"]);
    const P = t => "<p>" + t + "</p>";
    async function page(n, s, title, html, key, ago, extra){ const list = (await C.notesIn(n.id)); let r = (!out["used" + n.id]) ? list[0] : await C.createNote(n.id, title, s.id); out["used" + n.id] = 1;
      await C.saveNote(r.id, Object.assign({ title, sectionId: s.id, html }, extra || {})); if (key) await ink(r.id, key); out.pages[title + "|" + n.name] = r.id; return r; }
    const a1 = await page(vl, vs[0], "S1P1", "", "mos1", 0);
    const a2 = await page(vl, vs[0], "S1P2", "", "mos2", 0);
    const a3 = await page(vl, vs[0], "S1P3", P("") , "mos3", 0);
    const im = await pic(a3.id); await C.saveNote(a3.id, { html: "<h1>Course plan</h1>" + `<figure class="imgblock" data-img="${im.id}" style="width:80%" contenteditable="false"></figure>` + P("Physical design and layout are important.") + P("Assignments and projects matter: only then the learning outcome.") });
    const a4 = await page(vl, vs[0], "S1P4", "<h1>Delay of a gate</h1>" + P("The time a gate needs to change its output depends on the load it drives and on how strong it is.") + "<h2>What makes it slow</h2><ul><li>a big load (long wires, many gates)</li><li>small transistors</li><li>low supply voltage</li></ul>" + P("<b>Rule of thumb:</b> each stage should drive about four times its own size.") + '<div class="callout" data-kind="Exam"><span class="cotitle">Exam</span>Draw the inverter chain and mark the size of each stage.</div>' + '<ul class="todolist"><li class="todo done">read chapter 4</li><li class="todo">solve the delay sheet</li></ul>', null, 0);
    await page(vl, vs[1], "S2P1", "", "work", 1); await page(vl, vs[1], "S2P2", P("Tutorial 2: sizing"), null, 1); await page(vl, vs[2], "S3P1", "", "short", 2);
    await page(dg, ds[0], "S1P1", "", "dig1", 1); await page(dg, ds[1], "S2P1", P("Lab 1: full adder"), null, 2);
    await page(pp, ps[0], "S1P1", "", "ppg1", 1); await page(pp, ps[1], "S2P1", P("Noise test, run 2"), "work", 3);
    await page(mt, (await C.sectionsIn(mt.id))[0], "S1P1", "", "mtg1", 1); await page(ml, (await C.sectionsIn(ml.id))[0], "S1P1", P("Gradient descent"), null, 6);
    await C.saveNote(a2.id, { starred: true }); await C.saveNote(a4.id, { bookmark: "gate delay" }); await C.saveNote(a1.id, { bookmark: "MOSFET basics" });
    out.nb = vl.id; out.a1 = a1.id; out.a2 = a2.id; out.a3 = a3.id; out.a4 = a4.id; out.dg = dg.id; out.pp = pp.id; out.mt = mt.id;
    /* spread the dates so the lists have something to say */
    const db = await new Promise((res, rej) => { const r = indexedDB.open("margin"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const age = {}; [[dg.id,1],[pp.id,2],[mt.id,3],[ml.id,9],[fl.id,20],[pe.id,48]].forEach(a => age[a[0]] = a[1]);
    await new Promise((res, rej) => { const tx = db.transaction(["notes","notebooks"], "readwrite"); const ns = tx.objectStore("notes"), bs = tx.objectStore("notebooks");
      ns.getAll().onsuccess = e => e.target.result.forEach(n => { const d = age[n.notebookId]; if (d){ n.lastEdited = now - d * day; n.createdAt = now - (d + 5) * day; ns.put(n); } else { n.createdAt = now - 12 * day; ns.put(n); } });
      bs.getAll().onsuccess = e => e.target.result.forEach(n => { const d = age[n.id] || 0; n.lastEdited = now - d * day; n.createdAt = now - 60 * day; bs.put(n); }); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
    db.close();
    await C.setMeta("recent", [a1.id, out.pages["S1P1|Digital Logic"], out.pages["S1P1|Sensor readout paper"], out.pages["S1P1|Weekly meetings"]]);
    await C.setMeta("lastBackup", now);
    await C.setMeta("__demo", out);
    return out;
  }, HAND);
}
