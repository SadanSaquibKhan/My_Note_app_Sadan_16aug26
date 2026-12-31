/* The two repairs of the saving joined (31 Dec 2026): what storage refuses once, while something newer of the same sheet page goes in.
   words    the older words are tried again 400 ms later: they must not come back over the newer ones
   strokes  the older list brings what only it has, and a line rubbed out meanwhile stays away
   Run: node tests/all.mjs nightjoin   (ONLY=words|strokes for one head) */
import { openTab, makeFixture, openNote, penStroke, line, call, ev, sleep, waitFor, kit } from "./_browser.mjs";
const T = kit(), only = process.env.ONLY || "", want = k => !only || only === k, tab = await openTab({ width: 876, height: 1300, dpr: 1 }), cdp = tab.cdp;
const click = id => ev(cdp, `document.getElementById(${JSON.stringify(id)}).click()`);
/* the next write of this kind is taken back once, with an error that is not a full device */
const once = store => call(cdp, function(store){ window.__no = store; window.__refused = 0; if (window.__onceOn) return; window.__onceOn = 1;
  const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function(){ const r = put.apply(this, arguments), t = this.transaction;
    if (t.db.name === "margin" && this.name === window.__no){ window.__no = ""; window.__refused++; Promise.resolve().then(() => { try { t.abort(); } catch (e) {} }); } return r; }; }, store);
const sheet = p => call(cdp, async function(p){ const l = await MarginCore.practicesFor(p), k = await MarginCore.workInk(l[0].id); return { n: (k.strokes || []).length, html: l[0].html || "" }; }, p);
const words = text => call(cdp, function(text){ const b = document.getElementById("pracText"); b.focus(); b.innerHTML = "<p>" + text + "</p>"; b.dispatchEvent(new InputEvent("input", { bubbles: true })); }, text);
try {
  const fx = await makeFixture(cdp, { pages: 3, lines: 6 }), P = fx.pages;
  if (want("words")){
    T.head("words of a sheet refused once, and newer ones saved before the second try:");
    await openNote(cdp, fx, 0); await click("pracBtn"); await sleep(1500);
    await words("one"); await sleep(1500); await once("notes");
    await words("one OLDWORD"); await waitFor(cdp, `window.__refused === 1`, "the refusal"); await words("one NEWWORD"); await click("pracClose"); await sleep(4000);
    const h = (await sheet(P[0].id)).html;
    T.eq("the newer words are in storage, once", h.split("NEWWORD").length === 2, h); T.eq("the older ones do not come back", !/OLDWORD/.test(h), h);
  }
  if (want("strokes")){
    T.head("a stroke refused once, and another made before the second try:");
    await openNote(cdp, fx, 1); await click("pracBtn"); await sleep(1500);
    const b = await call(cdp, function(){ const r = document.getElementById("pracPaper").getBoundingClientRect(); return { l: r.left, t: r.top }; });
    await once("assets"); await penStroke(cdp, line(b.l + 100, b.t + 90, b.l + 220, b.t + 130, 8)); await waitFor(cdp, `window.__refused === 1`, "the refusal");
    await penStroke(cdp, line(b.l + 100, b.t + 190, b.l + 220, b.t + 230, 6), { stepMs: 4 }); await click("pracClose"); await sleep(4000);
    T.eq("both are in storage", (await sheet(P[1].id)).n === 2, await sheet(P[1].id));
    await click("pracBtn"); await sleep(1500); await once("assets");
    await penStroke(cdp, line(b.l + 100, b.t + 290, b.l + 220, b.t + 330, 8)); await waitFor(cdp, `window.__refused === 1`, "the refusal");
    await ev(cdp, `document.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true }))`); await click("pracClose"); await sleep(4000);
    T.eq("one that was refused and taken back with Undo stays away", (await sheet(P[1].id)).n === 2, await sheet(P[1].id));
  }
  T.eq("nothing is waiting any more", !(await ev(cdp, `(function(){ const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; })()`)));
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { T.done(); await tab.close(); }
