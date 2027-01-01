/* Pictures are kept as sharp as they are of use (b253).
   What is thrown away when a picture comes in never comes back. Until b252 the longer side was cut to 1,600 points: a screenshot of the tablet lost almost half of its sharpness, a long one (made by
   scrolling) ended 144 points wide and could not be read. Now the width counts, 2,000 points as for a PDF page; and what leaves Margin is a JPEG, which every app knows.
   Run: node tests/browser-run.mjs picsharp */
import { openTab, openNote, call, ev, sleep, kit, waitFor } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 876, height: 1351, dpr: 2 }), cdp = tab.cdp;
try {
  const fx = await call(cdp, async function(){
    const C = MarginCore, nb = await C.createNotebook("__picsharp " + Date.now(), "slate"), pages = [];
    for (let i = 0; i < 6; i++){ const n = i ? await C.createNote(nb.id, "P" + i) : (await C.notesIn(nb.id))[0]; await C.saveNote(n.id, { title: "P" + i, html: "<p>words</p><p><br></p>" }); pages.push({ id: n.id, n: i + 1 }); }
    return { nbId: nb.id, pages };
  });
  /* opening a page loads the app anew, so these are laid into every new page */
  await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: "(" + (function(){
    /* lines as fine as those of small letters: 2 points of ink, 2 of paper */
    window.__pic = async (w, h, type) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.fillStyle = "#111";
      for (let y = 0; y < h; y += 60) for (let x = 40; x < w - 40; x += 4) g.fillRect(x, y + 10, 2, 30); return new Promise(r => c.toBlob(r, type, .95)); };
    window.__paste = (blob, name) => { const dt = new DataTransfer(), b = document.getElementById("body"); dt.items.add(new File([blob], name, { type: blob.type })); b.focus(); const s = getSelection(), r = document.createRange(); r.selectNodeContents(b.lastElementChild || b); r.collapse(false); s.removeAllRanges(); s.addRange(r);
      b.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: dt })); };
    /* how much of the fine lines is left: the difference between ink and paper in the middle of a line, 0 to 1 */
    window.__sharp = async blob => { const b = await createImageBitmap(blob), k = b.width, c = document.createElement("canvas"); c.width = 400; c.height = 1; const g = c.getContext("2d"); let best = 0;
      for (let y = 0; y < Math.min(b.height, 200); y++){ g.drawImage(b, Math.round(k / 2) - 200, y, 400, 1, 0, 0, 400, 1); const d = g.getImageData(0, 0, 400, 1).data; let lo = 255, hi = 0; for (let i = 0; i < 1600; i += 4){ lo = Math.min(lo, d[i]); hi = Math.max(hi, d[i]); } best = Math.max(best, (hi - lo) / 238); } return Math.round(best * 100) / 100; };
  }).toString() + ")()" });
  const come = async (i, w, h, type, name) => {
    await openNote(cdp, fx, i, { immerse: false, settle: 700 }); await call(cdp, async function(w, h, type, name){ __paste(await __pic(w, h, type), name); }, w, h, type, name);
    await waitFor(cdp, `[...document.querySelectorAll("#body figure.imgblock img")].some(i => i.complete && i.naturalWidth)`, "the picture", 30000); await sleep(500);
    return call(cdp, async function(id){ const a = (await MarginCore.assetsFor(id)).filter(a => a.kind === "image")[0], im = document.querySelector("#body figure.imgblock img");
      return { w: a.w, h: a.h, kb: Math.round(a.blob.size / 1024), type: a.blob.type, sharp: await __sharp(a.blob), shown: [im.naturalWidth, im.naturalHeight] }; }, fx.pages[i].id);
  };
  T.head("a screenshot of his tablet, held upright (1752 x 2800):");
  let r = await come(0, 1752, 2800, "image/png", "Screenshot_1.png");
  T.eq("every point of it is kept", r.w === 1752 && r.h === 2800, r); T.eq("its fine lines are still there", r.sharp > .6, r.sharp); T.eq("it is no giant (" + r.kb + " KB)", r.kb < 3000 && r.type === "image/webp", r); T.eq("and that one is on the page", r.shown[0] === 1752, r.shown);
  T.head("a long one, made by scrolling (1080 x 12000):");
  r = await come(1, 1080, 12000, "image/png", "Screenshot_long.png");
  T.eq("wide enough to be read, and not higher than Claude can look at", r.w === 720 && r.h === 8000, r);
  T.head("a photograph (4000 x 3000) and one held upright (3000 x 4000):");
  r = await come(2, 4000, 3000, "image/jpeg", "IMG_1.jpg"); T.eq("2,000 points across", r.w === 2000 && r.h === 1500, r);
  r = await come(3, 3000, 4000, "image/jpeg", "IMG_2.jpg"); T.eq("and the other one too", r.w === 2000 && r.h === 2667, r);
  T.head("a small one:");
  r = await come(4, 300, 200, "image/png", "small.png"); T.eq("is not blown up", r.w === 300 && r.h === 200, r);
  T.head("a picture leaves Nibleaf as a file that every app knows:");
  await openNote(cdp, fx, 0, { immerse: false, settle: 900 });
  await call(cdp, function(){ window.__out = []; const real = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function(){ if (this.download) __out.push(fetch(this.href).then(x => x.blob()).then(b => ({ name: this.download, type: b.type, kb: b.size }))); else real.call(this); }; });
  const at = await call(cdp, function(){ const r = document.querySelector("#body figure.imgblock").getBoundingClientRect(); return { x: r.left + r.width / 2, y: Math.max(260, r.top + 120) }; });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: at.x, y: at.y, id: 1 }] }); await sleep(950); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(400);
  const hit = await ev(cdp, `(() => { const b = [...document.querySelectorAll("#imgMenu button, #holdMenu button")].find(b => /Save it as a file/.test(b.textContent)); if (!b) return [...document.querySelectorAll("#imgMenu button")].map(x => x.textContent).join("|") || "no menu"; b.click(); return "ok"; })()`); await sleep(1500);
  const out = await call(cdp, async function(){ return Promise.all(__out); }); T.eq("JPEG, with that ending", hit === "ok" && out.length === 1 && out[0].type === "image/jpeg" && /\.jpg$/.test(out[0].name), [hit, out]);
  T.eq("what is stored stays as it was", (await call(cdp, async function(id){ return (await MarginCore.assetsFor(id)).filter(a => a.kind === "image")[0].blob.type; }, fx.pages[0].id)) === "image/webp");
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 700)); }
const bad = T.done(); await tab.close(); process.exit(bad ? 1 : 0);
