/* One Paste for everything (b250, his change 25).

   "I take a snapshot in my Samsung Notes, it automatically goes to clipboard. And when I am holding my finger on this Margin app, then paste option comes. Then it does not paste that thing."
   The line "Paste" in the menu of a held finger gave only what the lasso had copied last. Another app is played here by the page itself: it puts a picture on the real clipboard of the browser.
   And change 27 (b252): a Samsung keeps its screenshots in a clipboard of its own, Chrome says "No valid data on clipboard". Then his pictures open, and the one he taps lies under the finger.
   Run: node tests/browser-run.mjs onepaste */
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { openTab, makeFixture, openNote, call, ev, sleep, kit, penStroke, line, waitFor } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 876, height: 1255, dpr: 1, android: true, red: false }), cdp = tab.cdp;
await cdp.send("Browser.grantPermissions", { permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] }).catch(() => {});
await cdp.send("Page.bringToFront").catch(() => {}); await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: true });
/* a screenshot from elsewhere: blue above, orange below */
const shot = (w = 360, h = 520) => call(cdp, async function(w, h){ const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.fillStyle = "#2040d0"; x.fillRect(0, 0, w, h / 2); x.fillStyle = "#e08020"; x.fillRect(0, h / 2, w, h / 2);
  const b = await new Promise(r => c.toBlob(r, "image/png")); await navigator.clipboard.write([new ClipboardItem({ "image/png": b })]); return true; }, w, h);
const words = t => call(cdp, async function(t){ await navigator.clipboard.writeText(t); return true; }, t);
const held = async (x, y) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }); await waitFor(cdp, `!document.getElementById("holdMenu").hidden`, "the menu", 3000); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(250);
  return ev(cdp, `[...document.querySelectorAll("#holdMenu .holditem")].map(b => b.textContent).join(" | ")`); };
const tapItem = async name => { const p = await call(cdp, function(n){ const b = [...document.querySelectorAll("#holdMenu .holditem")].find(b => b.textContent === n); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + 30, y: r.top + r.height / 2 }; }, name); if (!p) return false;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...p, id: 1 }] }); await sleep(40); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(900); return true; };
const figs = () => call(cdp, function(){ return [...document.querySelectorAll("#body figure.imgblock")].map(f => { const r = f.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width) }; }); });
const undo = async () => { await ev(cdp, `(function(){ var b = document.getElementById("gUndo"), o = { bubbles: true, pointerId: 7, pointerType: "mouse" }; b.dispatchEvent(new PointerEvent("pointerdown", o)); b.dispatchEvent(new PointerEvent("pointerup", o)); b.click(); return true; })()`); await sleep(600); };
const ink = () => ev(cdp, `MarginDiag.strokes().length`);
/* a short tap of the finger on empty paper: what is in the hand is put down */
const beside = async () => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 640, y: 620, id: 1 }] }); await sleep(40); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(400); };
const put = async id => { await ev(cdp, `document.getElementById(${JSON.stringify(id)}).click()`); await sleep(250); };
try {
  const fx = await makeFixture(cdp, { pages: 2, lines: 2 });
  const id = await call(cdp, async function(nb){ const C = MarginCore, s = (await C.sectionsIn(nb))[0], n = await C.createNote(nb, "S1P9", s.id); await C.saveNote(n.id, { html: "<p>First line</p>" }); return n.id; }, fx.nbId); fx.pages.push({ id, n: 9, barY: 0 }); await openNote(cdp, fx, 2);

  T.head("a screenshot was taken in another app, then a finger rests on the page:");
  await shot(); const menu = await held(420, 700); T.eq("\u201cPaste\u201d stands first in the menu, once", menu.split(" | ")[0] === "Paste" && menu.split(" | ").filter(t => t === "Paste").length === 1, menu);
  await tapItem("Paste"); let f = await figs(); T.eq("the screenshot is on the page", f.length === 1, f);
  T.eq("and it lies where the finger was", f.length === 1 && Math.abs(f[0].x - 420) < 40 && f[0].t < 710 && f[0].b > 690, f); await put("tool_pen"); await undo(); T.eq("one Undo takes it away again", (await figs()).length === 0, await figs());

  T.head("handwriting copied with the lasso, a week ago; then a new screenshot:");
  await ev(cdp, `document.getElementById("tool_pen").click()`); await penStroke(cdp, line(300, 420, 420, 440, 14)); await penStroke(cdp, line(300, 470, 420, 450, 14)); await sleep(400); const n0 = await ink();
  await ev(cdp, `document.getElementById("tool_lasso").click()`); await sleep(200); await penStroke(cdp, line(270, 390, 450, 500, 14)); await sleep(500); await ev(cdp, `document.getElementById("lassoCopy").click()`); await sleep(500);
  const out = await call(cdp, async function(){ const l = await navigator.clipboard.read(), b = await l[0].getType("image/png"), m = await createImageBitmap(b), c = document.createElement("canvas"); c.width = m.width; c.height = m.height; const x = c.getContext("2d"); x.drawImage(m, 0, 0); const d = x.getImageData(0, 0, m.width, m.height).data; let dark = 0, blue = 0; for (let i = 0; i < d.length; i += 4){ if (d[i] < 90 && d[i + 2] < 90) dark++; if (d[i + 2] > 180 && d[i] < 90) blue++; } return { w: m.width, h: m.height, dark, blue }; });
  T.eq("what was copied is on the tablet's clipboard too, as a picture for any other app", out.dark > 200 && !out.blue, out);
  await ev(cdp, `document.getElementById("lassoDone").click()`); await sleep(300); await held(430, 800); await tapItem("Paste"); T.eq("pasted here, it is the handwriting itself and no picture of it", (await ink()) === n0 + 2 && (await figs()).length === 0, [await ink(), n0, await figs()]);
  await ev(cdp, `document.getElementById("lassoDone") && document.getElementById("lassoDone").click()`); await ev(cdp, `document.getElementById("tool_pen").click()`); await sleep(200);
  await shot(500, 300); await held(430, 950); await tapItem("Paste"); f = await figs(); T.eq("the newer screenshot wins over the older handwriting", f.length === 1 && (await ink()) === n0 + 2, [f, await ink()]);

  T.head("words from another app:");
  await beside(); await words("From a web page"); await held(200, 640); await tapItem("Paste"); T.eq("they come as words", await ev(cdp, `/From a web page/.test(document.getElementById("body").textContent)`));

  T.head("the window at the nib has it as well, and Ctrl+V with the pen in hand:");
  await shot(420, 200); const before = (await figs()).length;
  await ev(cdp, `document.activeElement && document.activeElement.blur && document.activeElement.blur()`); await beside(); await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 500, y: 300, pointerType: "pen" }); await sleep(100);
  await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "v", code: "KeyV", windowsVirtualKeyCode: 86, modifiers: 2, commands: ["paste"] }); await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "v", code: "KeyV", windowsVirtualKeyCode: 86, modifiers: 2 }); await sleep(1000);
  f = await figs(); T.eq("Ctrl+V puts the picture under the pen", f.length === before + 1 && Math.abs(f[f.length - 1].x - 500) < 40, f);

  T.head("a Samsung keeps the screenshot to itself (change 27):");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "margin-paste-")), png = await call(cdp, async function(){ const c = document.createElement("canvas"); c.width = 300; c.height = 420; const x = c.getContext("2d"); x.fillStyle = "#107040"; x.fillRect(0, 0, 300, 420); return c.toDataURL("image/png").split(",")[1]; }), file = path.join(dir, "Screenshot_20261231.png"); fs.writeFileSync(file, Buffer.from(png, "base64"));
  let asked = null; cdp.ws.addEventListener("message", e => { const m = JSON.parse(String(e.data)); if (m.method === "Page.fileChooserOpened") asked = m.params; }); await cdp.send("Page.setInterceptFileChooserDialog", { enabled: true });
  const choose = async (n = 1) => { for (let i = 0; i < 60 && !asked; i++) await sleep(50); const a = asked; asked = null; if (!a) return false; await cdp.send("DOM.setFileInputFiles", { files: Array(n).fill(file), backendNodeId: a.backendNodeId }); await sleep(1100); return a.mode; };
  const note = () => ev(cdp, `document.getElementById("notice").hidden ? "" : [...document.querySelectorAll("#notice p, #notice button")].filter(e => !e.hidden && e.offsetWidth).map(e => e.textContent).join(" | ")`), clear = () => ev(cdp, `document.getElementById("notice").hidden = true; 1`);
  await beside(); const id2 = await call(cdp, async function(nb){ const C = MarginCore, s = (await C.sectionsIn(nb))[0], n = await C.createNote(nb, "S1P10", s.id); await C.saveNote(n.id, { html: "<p>Another line</p>" }); return n.id; }, fx.nbId); fx.pages.push({ id: id2, n: 10, barY: 0 }); await openNote(cdp, fx, 3); await sleep(500);
  await call(cdp, function(){ window.__read = navigator.clipboard.read; navigator.clipboard.read = () => Promise.reject(new DOMException("No valid data on clipboard.", "DataError")); return true; });
  const n1 = (await figs()).length, i1 = await ink(); await held(300, 420); await tapItem("Paste"); let said = await note(), got = await choose(); f = await figs();
  T.eq("Paste finds nothing: his pictures open by themselves, and he is told why", got === "selectMultiple" && /keeps its screenshots to itself/.test(said) && /newest first/.test(said), [got, said]);
  T.eq("the one he taps lies where the finger was", f.length === n1 + 1 && Math.abs(f[f.length - 1].x - 300) < 50 && f[f.length - 1].t < 430 && f[f.length - 1].b > 410, f);
  T.eq("what the lasso copied once is not put down in its place, but can still be had", (await ink()) === i1 && /Paste what the lasso copied/.test(said) && /OK/.test(said), [i1, await ink(), said]);
  await beside(); await clear(); const m2 = await held(560, 860); T.eq("the second line of the menu goes there at once", m2.split(" | ")[1] === "Screenshot or photo\u2026", m2);
  await tapItem("Screenshot or photo\u2026"); got = await choose(2); f = await figs(); const [p1, p2] = f.slice(-2); T.eq("two chosen at once: under the finger, and not on one another", f.length === n1 + 3 && Math.abs(p1.x - 560) < 60 && Math.abs(p2.t - p1.t) > 10, f);
  await beside(); await ev(cdp, `(function(){ const b = document.getElementById("body"); b.setAttribute("contenteditable", "true"); b.focus(); const r = document.createRange(); r.selectNodeContents(b.querySelector("p")); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.dispatchEvent(new ClipboardEvent("paste", { clipboardData: new DataTransfer(), bubbles: true, cancelable: true })); return 1; })()`);
  got = await choose(); T.eq("while typing, with the tablet's own Paste, it is the same", !!got && (await figs()).length === n1 + 4, [got, (await figs()).length]);
  await cdp.send("Page.setInterceptFileChooserDialog", { enabled: false }); await clear(); fs.rmSync(dir, { recursive: true, force: true });

  T.head("the browser says no:");
  await openNote(cdp, fx, 2); await sleep(500); await beside(); await call(cdp, function(){ navigator.clipboard.read = () => Promise.reject(new DOMException("no", "NotAllowedError")); localStorage.removeItem("margin-clip"); return true; }); const was = await ink();
  await held(200, 700); await tapItem("Paste"); T.eq("then it is at least what Nibleaf copied itself", (await ink()) > was, [was, await ink()]);
  T.eq("no errors", !(await ev(cdp, `(window.__errs || []).length`)));
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 700)); }
finally { await tab.close(); T.done(); process.exit(process.exitCode || 0); }
