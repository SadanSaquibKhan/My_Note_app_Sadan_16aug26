/* The first handwriting of somebody new stays on its paper (b249, 31 Dec 2026).

   A stroke is kept by its distance from page x = 0, and where that lies is one number for the whole library ("inkPin"). His own Margin has had it since b232: the
   tablet works it out from the strokes, once there are twelve of them, at the next start. Somebody new has no strokes. So on the first day everything he wrote slid
   a quarter of a page sideways when he turned the tablet, and jumped once more at the second start; on an iPad and on a laptop, where nobody works it out, for ever.
   Now a Margin in which nothing is written by hand has the number from the first start. What is not touched: a library that has handwriting and no number, one
   whose owner has taken the number away, and one that is joined: the older library's number holds, on both devices.
   Run: node tests/browser-run.mjs newplace */
import path from "node:path"; import { fileURLToPath } from "node:url"; import { openDevice } from "./_twodev.mjs"; import { startSyncServer } from "./_syncserver.mjs"; import { kit, sleep, penStroke, line, forgetPlace } from "./_browser.mjs";
const T = kit(), here = path.dirname(fileURLToPath(import.meta.url)), SRV = { workerPath: path.join(here, "../sync-server/worker.js"), schemaPath: path.join(here, "../sync-server/schema.sql") }, UP = [876, 1351], SIDE = [1400, 827];
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36";
delete process.env.MARGIN_W; delete process.env.MARGIN_H;          /* this suite turns the screen itself */
const turn = async (d, [w, h]) => { await d.cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false, screenWidth: w, screenHeight: h }); await sleep(1100); };
const pin = d => d.ev(`MarginCore.getMeta("inkPin", "never")`);
/* a page with one typed word, opened by hand; then a line with the pen under that word, exactly as long as the word */
const page = async d => { const at = await d.call(async function(){ const C = MarginCore, nb = await C.createNotebook("Physics", "blue"), n = (await C.notesIn(nb.id))[0]; await C.saveNote(n.id, { html: "<p>first</p><p><span id=\"w\">Underlined</span></p>" }); return { nb: nb.id, id: n.id }; }); await show(d, at); return at; };
const show = async (d, at) => { await d.boot(`#/nb/${at.nb}/note/${at.id}`); await d.wait(`document.getElementById("body") && document.getElementById("body").dataset.noteId === ${JSON.stringify(at.id)}`, "page open"); await sleep(700); await d.ev(`document.getElementById("immerseBtn").click()`); await sleep(500); };
const word = d => d.call(function(){ const w = [...document.querySelectorAll("#body p")].find(p => /Underlined/.test(p.textContent)), r = document.createRange(); r.selectNodeContents(w); const b = r.getBoundingClientRect(); return { l: b.left, r: b.right, b: b.bottom }; });
const write = async d => { const w = await word(d); await penStroke(d.cdp, line(w.l, w.b + 6, w.r, w.b + 6, 20)); await sleep(500); };
/* how far the drawn line begins from where the word begins, in hundredths of the word's length: read from the picture on the screen, not from the app */
const off = d => d.call(function(){ const w = [...document.querySelectorAll("#body p")].find(p => /Underlined/.test(p.textContent)), r = document.createRange(); r.selectNodeContents(w); const b = r.getBoundingClientRect();
  const c = document.getElementById("inkLayer"), q = c.getBoundingClientRect(), k = c.width / q.width, p = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let lo = 1e9, hi = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (p[(y * c.width + x) * 4 + 3] > 60){ if (x < lo) lo = x; if (x > hi) hi = x; }
  if (hi < 0) return null; const n = b.right - b.left; return { left: Math.round((q.left + lo / k - b.left) / n * 100), right: Math.round((q.left + hi / k - b.right) / n * 100) }; });
const near = o => !!o && Math.abs(o.left) <= 4 && Math.abs(o.right) <= 4;
let A, B, srv;
try {
  for (const [who, agent] of [["a tablet with a pen", ANDROID], ["an iPad or a laptop", ""]]) for (const [how, first, other] of [["upright", UP, SIDE], ["on its side", SIDE, UP]]) {
    T.head(who + ", begun " + how + ":");
    A = await openDevice("new", { width: first[0], height: first[1] }); if (agent) await A.cdp.send("Emulation.setUserAgentOverride", { userAgent: agent, platform: "Linux armv81" });
    await A.boot(); await sleep(900); const at = await page(A); await write(A);
    const o1 = await off(A); T.eq("the line stands under the word it was drawn under", near(o1), o1);
    await turn(A, other); const o2 = await off(A); T.eq("the screen is turned: it still does", near(o2), o2);
    await turn(A, first); for (let k = 0; k < 13; k++){ const w = await word(A); await penStroke(A.cdp, line(w.l + 10 * k, w.b + 60, w.l + 10 * k, w.b + 80, 5)); } await sleep(900);
    await show(A, at); await sleep(6500); const o3 = await off(A); T.eq("the next day, with a dozen strokes more: it still does", !!o3 && Math.abs(o3.left) <= 4, o3);
    await turn(A, other); const o4 = await off(A); T.eq("and turned", !!o4 && Math.abs(o4.left) <= 4, o4);
    T.eq("no errors", !A.errors.length, A.errors); await A.close();
  }

  T.head("a new device is joined to an older library, whose handwriting has a place of its own:");
  srv = await startSyncServer(SRV); const join = d => d.call(async function(u){ await MarginCore.setMeta("syncUrl", u); await MarginCore.setMeta("syncKey", "test-key"); }, srv.url);
  A = await openDevice("old", { width: 876, height: 1351 }); await A.boot(); await A.ev(`MarginCore.setMeta("inkPin", 100)`); const at = await page(A); await write(A); await join(A); await A.reload(); await A.sync({ quiet: true });
  B = await openDevice("new", { width: 1400, height: 827 }); await B.boot(); await sleep(900); const own = await page(B); await write(B); await join(B); await B.reload(); await B.sync({ quiet: true }); await A.sync({ quiet: true }); await B.sync({ quiet: true });
  T.eq("both have the older one's number", (await pin(A)) === 100 && (await pin(B)) === 100, [await pin(A), await pin(B)]);
  await show(A, at); const a = await off(A); await show(B, at); const b = await off(B);
  T.eq("the older page looks as it did, on both", near(a) && near(b), [a, b]); T.eq("no errors", !A.errors.length && !B.errors.length, [A.errors, B.errors]); await B.close(); await A.close();

  T.head("who is left alone:");
  const forget = d => forgetPlace(d.cdp);
  A = await openDevice("before", { width: 876, height: 1351 }); await A.boot(); await sleep(600); const was = await page(A); await write(A); await forget(A); await show(A, was); await sleep(1500);
  T.eq("a library with handwriting and without a number is not given one just like that", (await pin(A)) === "never", await pin(A));
  await A.ev(`MarginCore.setMeta("inkPin", null)`); await A.call(async function(id){ const k = await MarginCore.getPageInk(id); await MarginCore.saveAsset(k.id, { strokes: [] }); }, was.id); await show(A, was); await sleep(1500);
  T.eq("who has switched it off in Settings keeps it off", (await pin(A)) === null, await pin(A)); await A.close();
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 600)); }
finally { if (srv) await srv.close(); T.done(); process.exit(process.exitCode || 0); }
