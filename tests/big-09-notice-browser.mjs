/* Big reading 09. Three things that did more than they said:
   1. "An unsaved version of this note was recovered. [Restore it]" put the old words of one page over whichever page was open when it was tapped,
      also under quite another message.
   2. A hand resting at the left edge, and a pen that moves beside it, were taken for the swipe that brings the lists.
   3. Escape closed what was on top and left the page as well.
   Run: node tests/all.mjs browser big-09 */
import { openTab, openNote, makeFixture, call, ev, sleep, waitFor, kit, line } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: +process.env.MARGIN_W || 876, height: +process.env.MARGIN_H || 1351, dpr: 1 }), cdp = tab.cdp;
const DRAFT = "<p>THE OLD DRAFT OF PAGE TWO</p>";
const html = id => call(cdp, async id => (await MarginCore.getNote(id)).html, id);
const notice = () => call(cdp, () => ({ up: !document.getElementById("notice").hidden, text: document.getElementById("noticeText").textContent, ok: document.getElementById("noticeOk").textContent }));
const okNotice = async () => { await ev(cdp, `document.getElementById("noticeOk").click()`); await sleep(900); };
const offer = async fx => {
  await call(cdp, async (id, html) => { await MarginCore.setMeta("draft", { id, html, at: Date.now() + 600000 }); }, fx.pages[1].id, DRAFT);
  await openNote(cdp, fx, 1, { immerse: false, settle: 900 });
  await waitFor(cdp, `!document.getElementById("notice").hidden`, "the offer", 8000);
  return notice();
};
const goTo = async (fx, i) => { await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${fx.pages[i].id}"`); await waitFor(cdp, `document.getElementById("body").dataset.noteId === ${JSON.stringify(fx.pages[i].id)}`, "page " + (i + 1)); await sleep(500); };
const lists = () => call(cdp, () => ({ immerse: document.body.dataset.immerse || "", list: (e => !!e && e.offsetParent !== null && e.offsetWidth > 0)(document.getElementById("listPane")), view: document.body.dataset.view, hash: location.hash }));
const immerse = async on => { await call(cdp, on => { if ((document.body.dataset.immerse === "1") !== on) document.getElementById("immerseBtn").click(); }, on); await sleep(400); };
const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
const pen = async pts => { const m = (type, p, b) => cdp.send("Input.dispatchMouseEvent", { type, x: p[0], y: p[1], button: b ? "left" : "none", buttons: b, clickCount: type === "mouseMoved" ? 0 : 1, pointerType: "pen", force: .6 });
  await m("mouseMoved", pts[0], 0); await m("mousePressed", pts[0], 1); for (const p of pts.slice(1)){ await m("mouseMoved", p, 1); await sleep(8); } await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: pts[pts.length - 1][0], y: pts[pts.length - 1][1], button: "left", buttons: 0, clickCount: 1, pointerType: "pen" }); };
const esc = async () => { for (const type of ["keyDown", "keyUp"]) await cdp.send("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }); await sleep(500); };
const part = async fn => { try { await fn(); } catch (e) { T.eq("this part ran to its end", false, String(e && e.stack || e)); } };
const fx = await makeFixture(cdp, { pages: 3, lines: 14 });
await part(async () => {
  T.head("the draft that is offered:");
  let n = await offer(fx); T.eq("(it is offered on its own page)", /recovered/.test(n.text) && n.ok === "Restore it", n);
  const third = await html(fx.pages[2].id);
  await goTo(fx, 2); n = await notice(); T.eq("on another page the offer is gone", !n.up, n);
  await okNotice(); T.eq("and that page keeps its own words", (await html(fx.pages[2].id)) === third && !/OLD DRAFT/.test(await ev(cdp, `document.getElementById("body").innerHTML`)), (await html(fx.pages[2].id)).slice(0, 80));
  await offer(fx); await ev(cdp, `document.getElementById("syncWord").click()`); await sleep(150);
  n = await notice(); T.eq("another message has a button of its own", n.up && !/recovered/.test(n.text) && n.ok === "OK", n);
  await okNotice(); T.eq("and OK under it changes nothing on the page", !/OLD DRAFT/.test(await html(fx.pages[1].id)) && !/OLD DRAFT/.test(await ev(cdp, `document.getElementById("body").innerHTML`)));
  }); await part(async () => {
  await call(cdp, async id => { const n = await MarginCore.getNote(id); if (/OLD DRAFT/.test(n.html)) await MarginCore.saveNote(id, { html: "<p>P2 L3 the quick</p>" }); }, fx.pages[1].id);
  await offer(fx); await okNotice(); T.eq("on its own page it still brings the words back", /OLD DRAFT/.test(await html(fx.pages[1].id)));
  await ev(cdp, `document.getElementById("gUndo").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 77, button: 0 }))`); await ev(cdp, `window.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 77 }))`); await sleep(900);
  T.eq("and Undo takes that back", /P2 L3 the quick/.test(await ev(cdp, `document.getElementById("body").innerHTML`)));
});
await part(async () => {
  let l; T.head("Escape:");
  await openNote(cdp, fx, 2, { immerse: false }); await immerse(true); await ev(cdp, `document.activeElement && document.activeElement.blur()`);
  await esc(); l = await lists(); T.eq("it ends Immerse and stays on the page", l.immerse !== "1" && l.view === "note" && l.hash.indexOf(fx.pages[2].id) > 0, l);
  await esc(); l = await lists(); T.eq("(with nothing on top it goes back, as before)", l.view !== "note", l);
});
await tab.close();
T.done();
