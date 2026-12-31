/* The page in hand stays in hand (b250): made smaller by himself, opened from the list, the lists fold because the pen comes, the tablet is turned and turned back. At each of
   these the page gets another size on the screen. If another page came into hand, what he writes next would stand on that one.
   Found in the big run before b250: with less room under the last page (his change 25) it opened a little lower, and when the lists folded the page before it was in hand.
   Run: node tests/browser-run.mjs samehand */
import { openTab, openNote, makeFixture, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit(), W = +process.env.MARGIN_W || 876, H = +process.env.MARGIN_H || 1351, tab = await openTab({ width: W, height: H, dpr: 1 }), cdp = tab.cdp;
const size = async (w, h) => { await cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false, screenWidth: w, screenHeight: h }); await sleep(1100); };
const look = () => call(cdp, function(){ const p = document.getElementById("paper"), r = p.getBoundingClientRect(), s = p.querySelector(".sheet").getBoundingClientRect(); return { hand: document.getElementById("body").dataset.noteId, z: +(parseFloat(p.style.getPropertyValue("--z")) || 1).toFixed(3), top: Math.round((s.top - r.top) / r.height * 100), lists: !document.body.classList.contains("panelsoff") }; });
const near = async (w, h) => { for (let i = 0; i < 6; i++){ await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: w * .85 + i, y: h * .7 + i, button: "none", pointerType: "pen" }); await sleep(30); } await sleep(1000); };
const lists = async () => { await call(cdp, function(){ if (document.body.classList.contains("panelsoff")) document.getElementById("focusBtn").click(); }); await sleep(900); };
try {
  const fx = await makeFixture(cdp, { pages: 4, lines: 4 }), P = fx.pages.map(p => p.id);
  for (const [steps, words] of [[0, "at 100 %"], [2, "two steps smaller"], [5, "five steps smaller"]]){
    T.head(words + ":"); await size(W, H); await openNote(cdp, fx, 0); await sleep(500); await call(cdp, function(){ for (let i = 0; i < 40 && (parseFloat(document.getElementById("zoomLabel").textContent) || 100) < 99; i++) document.getElementById("zoomIn").click(); });
    for (let i = 0; i < steps; i++){ await ev(cdp, `document.getElementById("zoomOut").click()`); await sleep(180); } await sleep(500);
    for (const n of [3, 1]){
      const name = n === 3 ? "the last page" : "a page in the middle"; await openNote(cdp, fx, n, { immerse: false }); await lists(); await openNote(cdp, fx, n, { immerse: false }); await sleep(600);
      const a = await look(); T.eq(`${name}, tapped in the list: in hand, its head at the top or near it`, a.hand === P[n] && a.lists && a.top < 40, a);
      await near(W, H); const b = await look(); T.eq("the pen comes, the lists fold: the same page", b.hand === P[n] && !b.lists, [a, b]);
      await size(H, W - 60); await sleep(400); const c = await look(); T.eq("the tablet is turned: the same page", c.hand === P[n], [b, c]);
      await size(W, H); await sleep(400); const d = await look(); T.eq("and turned back", d.hand === P[n], [c, d]);
    }
  }
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e).slice(0, 500)); }
const bad = T.done(); await tab.close(); process.exit(bad ? 1 : 0);
