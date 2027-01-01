/* The repairs of the saving, looked at together (the big reading, second look). Each head fails on 9a18989.
   words   refused on a page he left: he sees them when he comes back (or he writes them twice), and taken away they stay away
   bin     a page thrown away while its words still waited stays thrown away, with the words on it
   notice  a full device is told every 5 seconds, not every second; the notice goes when all is in
   back    typed after "that page - no, this one": kept
   sheet   closed and opened again while storage refuses: the words and the first stroke are kept; closing asks
   arrive  something arrives by sync just after he typed on a sheet, nothing of it new for that sheet: his words are still saved
   Run: node tests/browser-run.mjs big-dsave   (ONLY=words|bin|notice|back|sheet|arrive for one head) */
import { openTab, makeFixture, openNote, penStroke, line, call, ev, sleep, waitFor, kit } from "./_browser.mjs";
const T = kit(), only = process.env.ONLY || "", want = k => !only || only === k, tab = await openTab({ width: 876, height: 1300, dpr: 1 }), cdp = tab.cdp;
const click = id => ev(cdp, `document.getElementById(${JSON.stringify(id)}).click()`);
const noteOf = id => call(cdp, async id => { const n = await MarginCore.getNote(id); return { html: (n.html || "").replace(/&nbsp;|\u00a0/g, " "), gone: !!n.deletedAt }; }, id);
const times = (s, w) => s.split(w).length - 1;
const typeAtEnd = async (id, text) => {
  await call(cdp, function(id){ const b = document.getElementById(id); b.focus(); const r = document.createRange(); r.selectNodeContents(b.lastElementChild || b); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }, id);
  await cdp.send("Input.insertText", { text });
};
/* a full device as the app meets it: the write seems to go, then the browser takes the whole step back */
const full = on => call(cdp, function(on){ window.__full = on; if (window.__fullOn) return; window.__fullOn = 1;
  const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function(v){ const r = put.apply(this, arguments), t = this.transaction;
    if (window.__full && t.db.name === "margin" && (this.name === "notes" || this.name === "assets")) Promise.resolve().then(() => { try { t.abort(); } catch (e) {} }); return r; }; }, on);
const to = async p => { await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${p.id}"`); await waitFor(cdp, `document.getElementById("body").dataset.noteId === ${JSON.stringify(p.id)}`, "page open"); };
const body = () => ev(cdp, `document.getElementById("body").textContent`);
const asks = () => ev(cdp, `(function(){ const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; })()`);
const shown = () => ev(cdp, `document.getElementById("notice").hidden ? "" : document.getElementById("noticeText").textContent`);
let fx;
try {
  fx = await makeFixture(cdp, { pages: 6, lines: 10 }); const P = fx.pages; await openNote(cdp, fx, 0); await full(false);

  if (want("words")){
    T.head("refused, the page left, and he comes back while the device is still full:");
    await full(true); await typeAtEnd("body", " LEFTWORD"); await to(P[2]); await sleep(1200); await to(P[0]); await sleep(700);
    const there = /LEFTWORD/.test(await body());
    T.eq("the words stand on the page", there);
    if (!there) await typeAtEnd("body", " LEFTWORD");           /* what he would do */
    await sleep(1500); await full(false); await sleep(9000);
    T.eq("in storage once", times((await noteOf(P[0].id)).html, "LEFTWORD") === 1, times((await noteOf(P[0].id)).html, "LEFTWORD"));
    T.eq("nothing is waiting any more", !(await asks()));
    T.head("the same, and he takes the words away again:");
    await full(true); await typeAtEnd("body", " TAKENAWAY"); await to(P[2]); await sleep(1200); await to(P[0]); await sleep(700);
    await call(cdp, function(){ const b = document.getElementById("body"); b.innerHTML = b.innerHTML.replace(/(&nbsp;| )?TAKENAWAY/, ""); b.dispatchEvent(new InputEvent("input", { bubbles: true })); });
    await sleep(1500); await full(false); await sleep(9000);
    T.eq("they stay away, in storage and on the page", !/TAKENAWAY/.test((await noteOf(P[0].id)).html) && !/TAKENAWAY/.test(await body()));
  }

  if (want("bin")){
    T.head("thrown away while its words still waited:");
    await openNote(cdp, fx, 1); await full(true); await typeAtEnd("body", " LATEWORD"); await to(P[3]); await sleep(1200); await full(false);
    await call(cdp, async id => { await MarginCore.deleteNote(id); }, P[1].id); await sleep(8000);
    const n = await noteOf(P[1].id);
    T.eq("it stays in Recently deleted", n.gone); T.eq("and has the words", /LATEWORD/.test(n.html));
  }

  if (want("notice")){
    T.head("the message, on a device that stays full:");
    await openNote(cdp, fx, 3); await full(true); await typeAtEnd("body", " STAYSFULL"); await to(P[4]); await sleep(1200);
    let n = 0; const t0 = Date.now();
    while (Date.now() - t0 < 11000){ if (await shown()){ n++; await click("noticeOk"); } await sleep(200); }
    T.eq("it comes back every 5 seconds at most", n >= 1 && n <= 4, n);
    await full(false); await sleep(8000);
    T.eq("in, and the notice has gone", /STAYSFULL/.test((await noteOf(P[3].id)).html) && (await shown()) === "", await shown());
  }

  if (want("back")){
    T.head("another page asked for, then this one again, typing on:");
    await openNote(cdp, fx, 4);
    const slow = ms => call(cdp, ms => { const C = MarginCore; window.__get = window.__get || C.getNote; C.getNote = ms ? function(){ const a = arguments; return window.__get.apply(C, a).then(r => new Promise(k => setTimeout(() => k(r), ms))); } : window.__get; }, ms);
    await slow(500);
    await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${P[5].id}"; true`); await sleep(150);
    await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${P[4].id}"; true`); await sleep(100);
    await typeAtEnd("body", " TYPEDON"); await sleep(900); await slow(0); await sleep(2500);
    T.eq("the letters are in storage, once", times((await noteOf(P[4].id)).html, "TYPEDON") === 1);
    T.eq("and on the page", /TYPEDON/.test(await body()));
  }

  if (want("sheet")){
    T.head("a sheet closed and opened again while storage refuses:");
    const sheet = i => call(cdp, async function(p){ const l = await MarginCore.practicesFor(p), k = await MarginCore.workInk(l[0].id); return { n: (k.strokes || []).length, html: l[0].html || "" }; }, P[i].id);
    await openNote(cdp, fx, 2); await click("pracBtn"); await sleep(1300);
    await full(true); await typeAtEnd("pracText", "SHEETWORD"); await sleep(150);
    await click("pracClose"); await sleep(1000);
    T.eq("closing Nibleaf asks first", await asks());
    await click("pracBtn"); await sleep(9000);
    await full(false); await sleep(12000);
    T.eq("the words are in storage, once", times((await sheet(2)).html, "SHEETWORD") === 1, (await sheet(2)).html);
    T.eq("and on the sheet", /SHEETWORD/.test(await ev(cdp, `document.getElementById("pracText").textContent`)));
    T.eq("nothing is waiting any more", !(await asks()) && (await shown()) === "", await shown());
    T.head("the same with strokes, and one more when storage works again:");
    const b = await call(cdp, function(){ const r = document.getElementById("pracPaper").getBoundingClientRect(); return { l: r.left, t: r.top }; });
    const had = (await sheet(2)).n; await full(true);
    await penStroke(cdp, line(b.l + 100, b.t + 90, b.l + 220, b.t + 130, 8)); await sleep(1300);
    await click("pracClose"); await sleep(900); await click("pracBtn"); await sleep(5500);
    T.eq("(setup) nothing went in", (await sheet(2)).n === had);
    await full(false); await penStroke(cdp, line(b.l + 100, b.t + 190, b.l + 220, b.t + 230, 8)); await sleep(14000);
    T.eq("both strokes are in storage", (await sheet(2)).n === had + 2, [had, (await sheet(2)).n]);
  }

  if (want("arrive")){
    T.head("a sync brings something while words typed on a sheet are not saved yet:");
    await openNote(cdp, fx, 0); await click("pracBtn"); await sleep(1500); await typeAtEnd("pracText", "ARRIVEWORD"); await sleep(380);
    await call(cdp, function(){ const c = new BroadcastChannel("margin"); c.postMessage({ t: "synced", info: { applied: 1, notes: ["x"], assets: [], meta: [], sections: 0, versions: [], bytes: false } }); });
    await sleep(200); await click("pracClose"); await sleep(2500);
    T.eq("they are in storage", await call(cdp, async p => (await MarginCore.practicesFor(p)).some(r => /ARRIVEWORD/.test(r.html || "")), P[0].id));
  }
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { T.done(); await tab.close(); }
