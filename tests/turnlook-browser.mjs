/* Does a page look the same whichever of the two is in hand? (b232)

   His fifth change, 29 Dec 2026: "you can see this … visible when I am scrolling, and when I scroll further it disappears … I have noticed
   similar bugs many many times". A page that comes into hand is drawn by other means than the one beside it, so everything that the two do not
   draw alike appears, vanishes or jumps at that moment. Between the two lines where a page turns (40 and 60 hundredths of the screen) both
   states are possible at the very same place: here each join is looked at in both, and the two pictures are laid over each other.
   Run: node tests/browser-run.mjs turnlook      (OUT=<folder> keeps the pictures that differ) */
import { openTab, openNote, call, ev, sleep, kit } from "./_browser.mjs";
import { writeFileSync } from "node:fs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1300, OUT = process.env.OUT || "";
const tab = await openTab({ width: W, height: H, dpr: 1 }), cdp = tab.cdp;

/* pages with one of everything, most of it near the head and the foot */
const fixture = () => call(cdp, async function(){
  const C = MarginCore, M = C.Md, nb = await C.createNotebook("__look " + Date.now(), "slate"), sec = (await C.sectionsIn(nb.id))[0], first = (await C.notesIn(nb.id))[0], made = [];
  const pic = async (id, w, h, col) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; for (let i = 0; i < 9; i++) g.fillRect(12 + i * w / 9, 10 + (i % 3) * h / 4, w / 22, h / 5); return C.createImage(id, await new Promise(r => c.toBlob(r, "image/png")), w, h); };
  const fig = (a, pct, x, y, more = "") => `<figure class="imgblock" data-img="${a.id}" data-pct="${pct}"${x == null ? "" : ` data-free="1" data-x="${x}" data-y="${y}"`} style="width:${pct}%" ${more}></figure>`;
  const words = (n, k) => Array.from({ length: k }, (_, i) => `Line ${n}.${i + 1} the quick brown fox jumps over it`).join("\n\n");
  const head = [
    "# A heading at the top\n\nSome *slanted* and **strong** words, ~~struck~~, `code` and a [link](https://example.org).\n\n- one\n- two\n  - two and a half\n- three",
    "> A quotation of two lines\n> that goes on here\n\n1. first\n2. second\n3. third\n\n- [ ] not done\n- [x] done",
    "| Name | R | C |\n|---|---:|:---:|\n| Low | 10 k | 1 n |\n| High | 1 M | 10 p |\n\nInline $R_1 C_1$ and\n\n$$V_o = -\\frac{R_2}{R_1} V_i$$",
    "```js\nconst a = 1;\nfunction f(x){ return x + a; }\n```\n\n---\n\n## Second heading\n\n### Third heading\n\nwords",
    "> [!NOTE]\n> A callout with a line in it\n\n==marked words== and more",
    "Plain words only"];
  const foot = [
    "- [ ] a task at the foot\n- [x] and one that is done", "| a | b |\n|---|---|\n| 1 | 2 |", "> quoted at the foot", "```\nfoot of code\n```", "$$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$", "last words"];
  for (let i = 0; i < 6; i++){
    const n = i ? await C.createNote(nb.id, "S1P" + (i + 1), sec.id) : first;
    let html = M.toHtml(head[i]) + M.toHtml(words(i + 1, i === 3 ? 34 : 22)) + M.toHtml(foot[i]);
    if (i === 1) html = fig(await pic(n.id, 300, 160, "#357"), 40, 55, 20) + html + fig(await pic(n.id, 360, 120, "#753"), 50) + "<p>under the picture</p>";
    if (i === 2){ const f = await C.createFile(n.id, new Blob(["x"], { type: "application/pdf" }), "Some long name of a file.pdf", "application/pdf"); html += fig(await pic(n.id, 300, 200, "#375"), 30, 60, 1000) + `<p>A file: <span class="filechip" data-file="${f.id}" contenteditable="false">Some long name of a file.pdf</span> here</p>`; }
    if (i === 4) html += `<details class="fold"><summary>A folded part</summary><p>inside it</p></details><details class="fold" open><summary>An open one</summary><p>seen</p></details>`;
    await C.saveNote(n.id, { title: "S1P" + (i + 1), sectionId: sec.id, html });
    const a = await C.getPageInk(n.id, { create: true }), st = [], S = (tool, col, w, pts) => { const s = C.newStroke(tool, col, w); s.pts = pts; st.push(s); return s; }, H0 = 1123;
    const wave = (x, y, len, amp) => { const p = []; for (let t = 0; t <= len; t += 4) p.push(x + t, y + amp * Math.sin(t / 9), .3 + .5 * Math.abs(Math.sin(t / 25))); return p; };
    for (let k = 0; k < 5; k++) S("pen", ["ink", "blue", "red", "green", "ink"][k], 1.2 + k, wave(90 + 120 * k, 70 + 12 * k, 90, 8));
    S("marker", "yellow", 5, wave(80, 180, 260, 1)); S("pencil", "ink", 2, wave(420, 190, 200, 6));
    for (let k = 0; k < 5; k++) S("pen", ["blue", "ink", "#aa3377", "green", "red"][k], 1 + k * .8, wave(90 + 120 * k, H0 - 90 + 10 * k, 90, 8));
    S("marker", "green", 5, wave(120, H0 - 40, 300, 1));
    await C.saveAsset(a.id, { strokes: st }); made.push({ id: n.id, n: i + 1 });
  }
  return { nbId: nb.id, pages: made };
});
/* what must be the same either way: the paper. The bars over it are put away. */
const hide = () => call(cdp, function(){ const s = document.createElement("style"); s.id = "__only"; s.textContent = ".favbar,.favdot,.jumpbar,.jumpdot,.navchip,.dockrail,.shortstrip,.edgestack,.edgetab,.scrolldot,.zoompop,.endkit,.barrail,.hint,#hint,#penTip,.toast,.m5readbar,.pageend-line span{visibility:hidden !important;opacity:0 !important} *{caret-color:transparent !important}"; document.head.appendChild(s); });
/* the head of the lower page of a join, whichever of the two is in hand */
const joinAt = low => call(cdp, function(low){ const live = document.getElementById("body").dataset.noteId, e = live === low ? document.querySelector("#paper .sheet") : document.getElementById("nextPeekPage"), p = document.getElementById("paper").getBoundingClientRect(); return { y: e.getBoundingClientRect().top, top: p.top, h: p.height, live, st: document.getElementById("paper").scrollTop }; }, low);
const scrollTo = async (y, low) => { for (let k = 0; k < 60; k++){ const j = await joinAt(low), d = j.y - y; if (Math.abs(d) < .6) return j; const step = Math.sign(d) * Math.min(Math.abs(d), 160); await call(cdp, function(s){ document.getElementById("paper").scrollTop += s; }, step); await sleep(30); } return joinAt(low); };
/* one dot of the picture for one unit of the screen, whatever the screen has */
const DPR = await ev(cdp, "devicePixelRatio"), shot = async () => { const [w, h] = await ev(cdp, "[innerWidth, innerHeight]"); return (await cdp.send("Page.captureScreenshot", { format: "png", ...(DPR === 1 ? {} : { clip: { x: 0, y: 0, width: w, height: h, scale: 1 / DPR } }) })).data; };
/* patches of 10 by 10 dots that differ, joined into boxes; the edge of a line falling half a dot aside is nothing */
const differ = (a, b, box) => call(cdp, async function(a, b, box){
  const load = async d => { const im = new Image(); im.src = "data:image/png;base64," + d; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height); };
  const A = await load(a), B = await load(b), w = A.width, lum = (D, x, y) => { const i = (y * w + x) * 4; return D.data[i] * .3 + D.data[i + 1] * .5 + D.data[i + 2] * .2; }, C = 10, x0 = Math.ceil(box.x), y0 = Math.ceil(box.y), nx = Math.floor((box.x + box.w - x0) / C), ny = Math.floor((box.y + box.h - y0) / C), bad = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++){ let n = 0; for (let y = 1; y < C - 1; y += 1) for (let x = 0; x < C; x += 1){ const X = x0 + i * C + x, Y = y0 + j * C + y, v = lum(A, X, Y); let lo = 255, hi = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = X + dx, r = Y + dy; if (q < 0 || q >= w || r < 0 || r >= A.height) continue; const o = lum(B, q, r); lo = Math.min(lo, o); hi = Math.max(hi, o); } if (v < lo - 26 || v > hi + 26) n++; } if (n > 3) bad.push([i, j, n]); }
  const boxes = []; for (const [i, j, px] of bad){ const h = boxes.find(q => i >= q.x0 - 3 && i <= q.x1 + 3 && j >= q.y0 - 3 && j <= q.y1 + 3); if (h){ h.x0 = Math.min(h.x0, i); h.x1 = Math.max(h.x1, i); h.y0 = Math.min(h.y0, j); h.y1 = Math.max(h.y1, j); h.n++; h.px += px; } else boxes.push({ x0: i, x1: i, y0: j, y1: j, n: 1, px }); }
  return boxes.filter(q => q.px > 9).map(q => ({ x: x0 + q.x0 * C, y: y0 + q.y0 * C, w: (q.x1 - q.x0 + 1) * C, h: (q.y1 - q.y0 + 1) * C, n: q.n, px: q.px }));
}, a, b, box);
const what = b => call(cdp, function(b){ const l = []; for (let k = 0; k < 9; k++){ const x = b.x + b.w * ((k % 3) + .5) / 3, y = b.y + b.h * (Math.floor(k / 3) + .5) / 3, e = document.elementsFromPoint(x, y).find(e => e.closest(".sheet,.peekpage") && !/CANVAS/.test(e.tagName)); if (e) l.push((e.className && typeof e.className === "string" ? e.tagName + "." + e.className.split(" ")[0] : e.tagName) + " " + (e.textContent || "").trim().slice(0, 24)); } return [...new Set(l)].slice(0, 4); }, b);

try {
  const fx = await fixture();
  for (const zoom of [0, 1]){
    T.head(zoom ? "close up:" : "at the usual size:");
    await openNote(cdp, fx, 0); await hide(); await sleep(900);
    if (zoom){ const { pinch } = await import("./_browser.mjs"); await pinch(cdp, { cx: W / 2, cy: H * .4, d0: 200, d1: 330 }); await sleep(700); }
    for (let i = 0; i < 5; i++){
      const low = fx.pages[i + 1].id, p = await joinAt(low), mid = p.top + p.h * .5; await scrollTo(mid, low); await sleep(900); const u = await joinAt(low);
      if (u.live !== fx.pages[i].id){ T.eq(`(setup) page ${i + 1} in hand`, false, u); break; }
      const a = await shot(); await scrollTo(p.top + p.h * .33, low); await sleep(250); const v = await joinAt(low);
      if (v.live !== fx.pages[i + 1].id){ T.eq(`(setup) page ${i + 2} takes over`, false, v); break; }
      await scrollTo(u.y, low); await sleep(900); const l = await joinAt(low), b = await shot(), box = await call(cdp, function(){ const r = document.getElementById("paper").getBoundingClientRect(); return { x: r.left, y: r.top, w: document.getElementById("paper").clientWidth, h: r.height }; });
      const d = l.live === fx.pages[i + 1].id ? await differ(a, b, box) : [{ setup: "page " + (i + 2) + " did not stay in hand" }];
      T.eq(`pages ${i + 1} and ${i + 2} look the same whichever is in hand`, !d.length && Math.abs(l.y - u.y) < 1, d.length ? JSON.stringify(await Promise.all(d.slice(0, 8).map(async q => ({ ...q, is: q.w ? await what(q) : "" })))) + ` join at ${Math.round(u.y)}` : [u.y, l.y]);
      if (d.length && OUT){ writeFileSync(`${OUT}/look_z${zoom}_${i + 1}a.png`, Buffer.from(a, "base64")); writeFileSync(`${OUT}/look_z${zoom}_${i + 1}b.png`, Buffer.from(b, "base64")); }
    }
  }
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
