/* What comes in at the typing line stays when he types on at once (31 Dec 2026).

   Where something is put in, the browser's range grows around it: it counts as marked, and the next letter takes its place. A screenshot pasted, a word
   typed: the picture was gone. (Up to b246 it did not show: a paste put the picture in twice, and one of the two was left.)
   Run: node tests/all.mjs typeon · on its side: --side */
import { openTab, openNote as openIt, call, ev, sleep, kit } from "./_browser.mjs";
const openNote = async (...a) => { await sleep(1600); await openIt(...a); };
const T = kit(), tab = await openTab({ width: 876, height: 1351, dpr: 1 }), cdp = tab.cdp;
const fixture = () => call(cdp, async function(){ const C = MarginCore, nb = await C.createNotebook("__big07 " + Date.now(), "slate"), sec = (await C.sectionsIn(nb.id))[0], first = (await C.notesIn(nb.id))[0], made = [];
  for (let i = 0; i < 5; i++){ const p = i ? await C.createNote(nb.id, "S1P" + (i + 1), sec.id) : first; await C.saveNote(p.id, { title: "S1P" + (i + 1), sectionId: sec.id, html: "<p>typed at the top</p><p>second line</p>" }); made.push({ id: p.id, n: i + 1 }); }
  return { nbId: nb.id, pages: made }; });
const tap = async (x, y) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }); await sleep(45); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };
const twice = async (x, y) => { await tap(x, y); await sleep(110); await tap(x, y); await sleep(450); };
const html = id => call(cdp, async function(id){ return (await MarginCore.getNote(id)).html; }, id);
const pics = async id => ((await html(id)).match(/data-img=/g) || []).length;
/* the clipboard holds a picture: a see-through one with a black line, as an equation from a web page is */
const paste = (where, w = 200, h = 100) => call(cdp, async function(where, w, h){ const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(20, h / 2 - 5, w - 40, 10);
  const b = await new Promise(r => c.toBlob(r, "image/png")), d = new DataTransfer(); d.items.add(new File([b], "eq.png", { type: "image/png" }));
  const s = getSelection(), host = document.getElementById(where); let n = s.rangeCount && host.contains(s.anchorNode) ? s.anchorNode : host; if (n.nodeType === 3) n = n.parentNode;
  n.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); }, where, w, h);
const pixel = id => call(cdp, async function(id){ const n = await MarginCore.getNote(id), m = /data-img="([^"]+)"/.exec(n.html); if (!m) return null; const a = await MarginCore.getAsset(m[1]), i = await createImageBitmap(a.blob), c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.fillStyle = "#f0f"; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0);
  return { type: a.blob.type, ground: [...g.getImageData(4, 4, 1, 1).data], line: [...g.getImageData(i.width >> 1, i.height >> 1, 1, 1).data] }; }, id);
/* two taps on the line itself, behind its last letter: the typing line stands there, as when he does it */
const end = async i => { const q = await call(cdp, function(i){ const p = document.getElementById("body").querySelectorAll("p")[i], r = document.createRange(); r.selectNodeContents(p); const b = r.getBoundingClientRect(); return { x: b.right + 3, y: (b.top + b.bottom) / 2 }; }, i); await twice(q.x, q.y); };
const button = id => call(cdp, function(id){ document.getElementById(id).click(); }, id);
const plain = h => h.replace(/ data-[a-z]+="[^"]*"/g, "").replace(/ style="[^"]*"/g, "").replace(/ contenteditable="[^"]*"/g, "").replace(/\u200b/g, "");
try {
  const fx = await fixture(); let k = 0;
  const go = async (name, put, stays, where) => {
    const pg = fx.pages[k++ % 5]; await call(cdp, async function(id){ await MarginCore.saveNote(id, { html: "<p>typed at the top</p><p>second line</p>" }); }, pg.id);
    await openNote(cdp, fx, pg.n - 1); await sleep(500); if (where) await twice(...where); else { await end(1); await cdp.send("Input.insertText", { text: " more" }); } await sleep(250);      /* he is typing: without that a picture is laid freely on the page (b240) */
    await put(); await sleep(1800); const a = await html(pg.id);
    await cdp.send("Input.insertText", { text: "next" }); await sleep(2000); const b = await html(pg.id);
    T.eq(name + (where ? ", at a place he tapped" : "") + ": it stays, and the word stands behind it", stays.test(a) && stays.test(b) && b.search(stays) < b.indexOf("next"), { before: plain(a).slice(0, 260), after: plain(b).slice(0, 260) });
    await openNote(cdp, fx, pg.n % 5); await openNote(cdp, fx, pg.n - 1); const c = await html(pg.id); T.eq("     opened again: the same", stays.test(c) && c.includes("next"), plain(c).slice(0, 260));
  };
  T.head("he types on at once, " + (await call(cdp, function(){ return innerWidth + " x " + innerHeight; })) + ":");
  const PIC = /<figure[^>]*data-img=/;
  await go("a picture pasted", () => paste("body"), PIC);
  await go("a picture pasted", () => paste("body"), PIC, [420, 500]);
  await go("a line across the page", () => button("ruleBtn"), /<hr/);
  await go("a line across the page", () => button("ruleBtn"), /<hr/, [420, 500]);
  await go("a quote", () => button("quoteBtn"), /<blockquote/);
  await go("a checklist", () => button("fmtTodo"), /<li class="todo/);
  await go("a part that folds", () => button("foldBtn"), /<details/);
  await go("a block of code", () => button("codeBtn"), /<pre/);
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
