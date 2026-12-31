/* The big reading, helper 07: what is put on an empty place that he tapped stays there; a see-through picture keeps its lines.
   Run: node tests/all.mjs big-07-pictures */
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
try {
  const fx = await fixture();
  T.head("a picture pasted where he tapped, and nothing typed:");
  await openNote(cdp, fx, 0); await sleep(500); await twice(420, 700); await paste("body"); await sleep(1800);
  const n1 = await pics(fx.pages[0].id); T.eq("(setup) the paste put a picture in (" + n1 + "; two is finding 07-4)", n1 > 0, n1);
  const px = await pixel(fx.pages[0].id); T.eq("what was see-through is white, not black, and the line is there", px && px.ground[0] > 235 && px.ground[1] > 235 && px.ground[2] > 235 && px.line[0] < 40, px);
  await tap(200, 1050); await sleep(900); await cdp.send("Input.insertText", { text: "next" }); await sleep(2000);
  const n2 = await pics(fx.pages[0].id); T.eq("he goes on typing somewhere else: the picture is still on the page", n2 === n1 && n2 > 0, { before: n1, after: n2, html: (await html(fx.pages[0].id)).slice(0, 500) });
  await openNote(cdp, fx, 1); await sleep(500); await twice(420, 700); await paste("body"); await sleep(1800); const m1 = await pics(fx.pages[1].id);
  await ev(cdp, `document.getElementById("body").blur()`); await sleep(500); await call(cdp, function(){ document.getElementById("noteTitle").dispatchEvent(new Event("input", { bubbles: true })); }); await sleep(2000);
  const m2 = await pics(fx.pages[1].id); T.eq("the keyboard is put away: the picture is still on the page", m2 === m1 && m2 > 0, { before: m1, after: m2 });
  T.head("a line across the page, put in the same way:");
  await openNote(cdp, fx, 2); await sleep(500); await twice(420, 700); await call(cdp, function(){ document.getElementById("ruleBtn").click(); }); await sleep(700); const r1 = /<hr/.test(await html(fx.pages[2].id));
  await tap(200, 1050); await sleep(900); await cdp.send("Input.insertText", { text: "next" }); await sleep(2000); const r2 = /<hr/.test(await html(fx.pages[2].id)); T.eq("it stays", r1 && r2, { r1, r2 });
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
