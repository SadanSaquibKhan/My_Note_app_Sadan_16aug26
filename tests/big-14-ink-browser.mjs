/* Handwriting that storage refused (big reading 14, findings 14-2, 14-3, 14-7).
   Nearly full: the small record of the words goes in, the large one of the handwriting is refused. The lamp said
   "saved", closing did not ask, a new build could reload the app over it; and when the page had been read from storage
   again meanwhile (another window wrote something), the next good save forgot the refused strokes. b246 fails here.
   Run: node tests/browser-run.mjs big-14-ink */
import { openTab, makeFixture, openNote, paperBox, penStroke, line, call, ev, sleep, waitFor, kit } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 876, height: 1300, dpr: 1 }), cdp = tab.cdp;
const inkN = id => call(cdp, async function(id){ const a = await MarginCore.getPageInk(id); return a ? a.strokes.length : 0; }, id);
const full = on => call(cdp, function(on){ window.__full = on; if (window.__fullOn) return; window.__fullOn = 1;
  const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function(v){ const r = put.apply(this, arguments), t = this.transaction;
    if (window.__full && t.db.name === "margin" && this.name === "assets" && v.kind === "page") Promise.resolve().then(() => { try { t.abort(); } catch (e) {} }); return r; }; }, on);
const asks = () => ev(cdp, `(function(){ var e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; })()`);
const to = async p => { await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${p.id}"`); await waitFor(cdp, `document.getElementById("body").dataset.noteId === ${JSON.stringify(p.id)}`, "page open"); await sleep(700); };
let fx;
try {
  fx = await makeFixture(cdp, { pages: 4, lines: 12 }); const P = fx.pages;
  await openNote(cdp, fx, 0); const g = await paperBox(cdp), cx = Math.round(g.l + g.w / 2), had = await inkN(P[0].id);
  T.eq("(setup) with nothing waiting, closing does not ask", !(await asks()));

  T.head("the words go in, the handwriting is refused:");
  await full(true);
  await penStroke(cdp, line(cx - 100, g.t + 500, cx + 100, g.t + 520, 10)); await sleep(2600);
  T.eq("(setup) the stroke is not in storage", (await inkN(P[0].id)) === had, [had, await inkN(P[0].id)]);
  T.eq("the lamp does not say saved", (await ev(cdp, `document.body.dataset.save`)) !== "saved", await ev(cdp, `document.getElementById("saveWord").textContent`));
  T.eq("closing the window asks first", await asks());
  T.eq("and the app does not reload itself over it", (await ev(cdp, `(function(){ var d = Date.now; Date.now = function(){ return d() + 60000; }; try { return window.MarginReloadSafe(); } finally { Date.now = d; } })()`)) === false);

  T.head("another window writes, he turns the page and comes back, there is room again, he writes on:");
  await to(P[2]);
  await ev(cdp, `(function(){ var c = new BroadcastChannel("margin"); c.postMessage({ t: "changed", from: "x" }); setTimeout(function(){ c.close(); }, 200); return true; })()`); await sleep(400);
  await to(P[0]);
  await penStroke(cdp, line(cx - 100, g.t + 600, cx + 100, g.t + 620, 10)); await sleep(1500);      /* refused as well */
  await full(false);
  await penStroke(cdp, line(cx - 100, g.t + 700, cx + 100, g.t + 720, 10)); await sleep(12500);
  T.eq("all three strokes are in storage: the two refused ones and the new one", (await inkN(P[0].id)) === had + 3, [had, await inkN(P[0].id)]);
  T.eq("now the lamp says saved, and closing does not ask", (await ev(cdp, `document.body.dataset.save`)) === "saved" && !(await asks()), await ev(cdp, `document.getElementById("saveWord").textContent`));

  T.head("refused, then taken back with Undo, then room again:");
  await openNote(cdp, fx, 1); const n1 = await inkN(P[1].id); await full(true);
  await penStroke(cdp, line(cx - 100, g.t + 500, cx + 100, g.t + 520, 10)); await sleep(1500);
  await full(false); await ev(cdp, `document.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true }))`); await sleep(9000);
  T.eq("what he took back does not come again", (await inkN(P[1].id)) === n1, [n1, await inkN(P[1].id)]);
} catch (e) { console.log("SUITE ERROR " + (e && e.stack || e)); process.exitCode = 1; }
finally { T.done(); await tab.close(); }
