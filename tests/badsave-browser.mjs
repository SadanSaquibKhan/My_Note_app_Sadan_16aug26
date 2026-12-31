/* Bad moments of saving, acted out: a save that fails once, the connection to the storage gone,
   the device full while he writes, the app shut or killed in the middle of a word, and a page
   with 5,000 strokes. After each of them: nothing lost, one plain sentence, a way on.

   How it really looks was measured with Chrome 159 and a small disk filled to the brim, and that
   is what is played here: the write seems to go, the browser takes the whole step back
   (QuotaExceededError), cuts off whatever else is being asked, and some 50 ms later CLOSES the
   connection. Every later question on it is refused (InvalidStateError), also the reading ones, also
   when there is room again. A new connection can read on a full disk, and is closed in turn by the
   first write.

   Run: node tests/browser-run.mjs badsave      BADSAVE=broken,full,closed,emptied,big for some
   SHOTS=<folder> keeps pictures. BADSAVE_DISK=<folder>: the browser's profile lies on a small disk
   of its own mounted there, and "full" fills that disk for real (by hand, needs a mount). */
import { closeSync, existsSync, openSync, unlinkSync, writeFileSync, writeSync } from "node:fs"; import { join } from "node:path";
import { CDP, Cdp, APP, openTab, makeFixture, openNote, penStroke, line, call, ev, sleep, waitFor, paperBox, kit } from "./_browser.mjs";
const T = kit(), only = (process.env.BADSAVE || "").split(",").filter(Boolean), want = k => !only.length || only.includes(k);
const DISK = process.env.BADSAVE_DISK || "", SHOTS = process.env.SHOTS || "";
let tab = await openTab({ width: 876, height: 1300, dpr: 1 }), cdp = tab.cdp;

/* ---- a storage that can be made to fail, put in before any of the app's own code ----
   __bad.full   every write is taken back and the connection closed, as on a full disk
   __bad.puts   that many writes throw          __bad.aborts   that many steps are taken back
   __bad.cut()  the browser drops every connection, with the word ("close") or without it */
const BAD = `(function(){
  if (window.__bad) return;
  var P = IDBDatabase.prototype, start = P.transaction, put = IDBObjectStore.prototype.put, open = IDBFactory.prototype.open, dbs = [], live = [];
  window.__bad = { full: false, puts: 0, aborts: 0, refused: 0, rawOpen: open, cut: function(quiet){ dbs.slice().forEach(function(d){ drop(d, quiet); }); } };
  /* not at once: for a moment the connection still seems to be there, and whatever is asked on it is cut off */
  function drop(d, quiet){ var i = dbs.indexOf(d); if (i < 0) return; dbs.splice(i, 1); d.__dying = true;
    live.filter(function(t){ return t.db === d; }).forEach(cutOff);
    setTimeout(function(){ d.close(); if (!quiet) d.dispatchEvent(new Event("close")); }, 45); }
  function cutOff(t){ try { t.abort(); } catch (e) {} }
  P.transaction = function(){ var t = start.apply(this, arguments); if (this.__own) return t;
    if (this.__dying){ setTimeout(function(){ cutOff(t); }, 0); return t; }
    if (dbs.indexOf(this) < 0) dbs.push(this);
    live.push(t); var off = function(){ var i = live.indexOf(t); if (i >= 0) live.splice(i, 1); }; t.addEventListener("complete", off); t.addEventListener("abort", off); return t; };
  IDBObjectStore.prototype.put = function(){ var t = this.transaction, d = t.db;
    if (d.__own) return put.apply(this, arguments);
    if (__bad.puts > 0){ __bad.puts--; __bad.refused++; throw new DOMException("Internal error.", "UnknownError"); }
    var r = put.apply(this, arguments);
    if (__bad.full || __bad.aborts > 0){ var full = __bad.full; if (!full) __bad.aborts--; __bad.refused++;
      r.addEventListener("success", function(){
        if (full) Object.defineProperty(t, "error", { configurable: true, get: function(){ return new DOMException("Encountered disk full while committing transaction.", "QuotaExceededError"); } });
        try { t.abort(); } catch (e) {} if (full) setTimeout(function(){ drop(d); }, 0); }); }
    return r; };
})();`;
const arm = async c => { await c.send("Page.addScriptToEvaluateOnNewDocument", { source: BAD }); await ev(c, BAD + "true"); };
await arm(cdp);
/* what storage holds, asked on a connection of the test's own: the app's may be gone */
const stored = (id, c = cdp) => call(c, async function(id){
  const db = await new Promise((res, rej) => { const r = indexedDB.open("margin"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); db.__own = true;
  const get = q => new Promise((res, rej) => { q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  const n = await get(db.transaction(["notes"]).objectStore("notes").get(id)), a = await get(db.transaction(["assets"]).objectStore("assets").index("by_note").getAll(id)); db.close();
  const pages = a.filter(x => x.kind === "page" && !x.deletedAt), s = pages.flatMap(x => x.strokes || []);
  return { html: ((n && n.html) || "").replace(/&nbsp;/g, " "), ids: s.map(x => x.id), first: Object.fromEntries(s.map(x => [x.id, x.pts[1]])), pts: s.map(x => x.pts.length / 3), rows: pages.length, pics: a.filter(x => x.kind === "image" && !x.deletedAt && x.blob).map(x => x.id), rev: n && n.lastEdited }; }, id);
const full = async on => {
  if (!DISK) return ev(cdp, `__bad.full = ${!!on}`);
  const f = join(DISK, "fill"); if (!on) return existsSync(f) && unlinkSync(f);
  const h = openSync(f, "w"); for (const n of [1 << 16, 512]) try { for (;;) writeSync(h, Buffer.alloc(n, 1)); } catch (e) {} closeSync(h);
};
const caret = n => call(cdp, function(n){ const b = document.getElementById("body"); b.setAttribute("contenteditable", "true"); b.focus(); const p = b.querySelectorAll("p")[n], r = document.createRange(); r.selectNodeContents(p); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }, n);
const type = async (text, n = 3) => { await caret(n); await cdp.send("Input.insertText", { text }); };
const click = id => ev(cdp, `document.getElementById(${JSON.stringify(id)}).click()`);
const note = () => ev(cdp, `document.getElementById("notice").hidden ? "" : document.getElementById("noticeText").textContent`);
const lamp = () => ev(cdp, `document.body.dataset.save`);
const screen = () => ev(cdp, `document.getElementById("body").innerText.replace(/\\u00a0/g, " ")`);
const hand = () => ev(cdp, `MarginDiag.ink().ids`);
const until = async (f, ms = 25000) => { const t = Date.now(); for (;;) { let v = null; try { v = await f(); } catch (e) {} if (v || Date.now() - t > ms) return v; await sleep(120); } };
const shot = async name => { if (SHOTS) writeFileSync(join(SHOTS, name + ".png"), Buffer.from((await cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64")); };
let g = null;
const at = async (x, y) => { g = await paperBox(cdp); return [Math.round(g.l + g.w / 2 + x), Math.round(g.t + y)]; };
const draw = async (y, x = 0, c = cdp) => { const [cx, cy] = await at(x, y); await penStroke(c, line(cx - 90, cy, cx + 90, cy + 16, 10)); };
/* on by scrolling into the page below, or back into the one above */
const turn = async (dir, id) => { await call(cdp, function(dir){ const p = document.getElementById("paper"), n = document.getElementById(dir > 0 ? "nextPeekPage" : "prevPeekPage"), pr = p.getBoundingClientRect(), nr = n.getBoundingClientRect(); p.scrollTop += dir > 0 ? (nr.top - pr.top) - pr.height * .25 : (nr.bottom - pr.bottom) + pr.height * .25; }, dir);
  await waitFor(cdp, `document.getElementById("body").dataset.noteId === ${JSON.stringify(id)}`, "the page turned to"); await sleep(350); };
const goTo = async (nb, id) => { await ev(cdp, `location.hash = "#/nb/${nb}/note/${id}"`); return until(async () => (await ev(cdp, `document.getElementById("body").dataset.noteId`)) === id, 9000); };
const paste = () => call(cdp, async function(){ const cv = document.createElement("canvas"); cv.width = 240; cv.height = 160; const x = cv.getContext("2d"); x.fillStyle = "#2a7"; x.fillRect(0, 0, 240, 160); const b = await new Promise(r => cv.toBlob(r, "image/png")), dt = new DataTransfer(); dt.items.add(new File([b], "p.png", { type: "image/png" }));
  document.getElementById("body").dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); });
const PLAIN = /IndexedDB|IDB|transaction|quota|InvalidState|Abort|null|undefined|database|connection|Error/i;

try {
  const fx = await makeFixture(cdp, { pages: 4, lines: 12 }), P = fx.pages, Q = await makeFixture(cdp, { pages: 2, lines: 8 });

  if (want("broken")) {
    T.head("one write is refused, once:");
    await openNote(cdp, fx, 0);
    let was = await stored(P[0].id);
    await ev(cdp, `__bad.puts = 1`); await type(" AFTERTHROW");
    T.eq("a write that throws: the words are in storage a little later, by themselves", await until(async () => (await stored(P[0].id)).html.includes("AFTERTHROW"), 15000));
    await ev(cdp, `__bad.puts = 1`); await draw(620);
    T.eq("the same for a stroke", await until(async () => (await stored(P[0].id)).ids.length === was.ids.length + 1, 15000));
    await ev(cdp, `__bad.aborts = 1`); await type(" AFTERABORT", 4);
    T.eq("a step the browser takes back: the words", await until(async () => (await stored(P[0].id)).html.includes("AFTERABORT"), 15000));
    await ev(cdp, `__bad.aborts = 1`); await draw(680);
    T.eq("and a stroke", await until(async () => (await stored(P[0].id)).ids.length === was.ids.length + 2, 15000));

    for (const quiet of [false, true]) {
      T.head("the browser drops the connection to the storage" + (quiet ? " without a word:" : ":"));
      await openNote(cdp, fx, 1); was = await stored(P[1].id);
      const W = quiet ? " QUIET" : " DROPPED";
      await ev(cdp, `__bad.cut(${quiet})`); await sleep(quiet ? 90 : 10);
      await type(W + "WORDS"); await draw(620);
      T.eq("the words he types then are saved", await until(async () => (await stored(P[1].id)).html.includes(W + "WORDS"), 15000), await note());
      T.eq("and the stroke", await until(async () => (await stored(P[1].id)).ids.length === was.ids.length + 1, 15000), await note());
      await ev(cdp, `__bad.cut(${quiet})`); await sleep(60);
      T.eq("another page of the notebook opens", await goTo(fx.nbId, P[2].id));
      await ev(cdp, `__bad.cut(${quiet})`); await sleep(60);
      T.eq("another notebook opens", await goTo(Q.nbId, Q.pages[1].id) && /P2 L1/.test(await screen()));
      await ev(cdp, `__bad.cut(${quiet})`); await sleep(60); const had = (await stored(Q.pages[1].id)).pics.length; await caret(2); await paste();
      T.eq("a picture pasted then is on the page and in storage", await until(async () => (await stored(Q.pages[1].id)).pics.length > had, 9000), await note()); await sleep(1200);
      T.eq("and it is there once (one paste put it in twice)", (await stored(Q.pages[1].id)).pics.length === had + 1 && (await ev(cdp, `document.querySelectorAll("#body figure.imgblock").length`)) === had + 1, [had, (await stored(Q.pages[1].id)).pics.length]);
      T.eq("he was not frightened with a message about something that is in order", !(await note()), await note());
    }
    T.head("the connection goes in the middle of a save:");
    await openNote(cdp, fx, 2); was = await stored(P[2].id);
    await call(cdp, function(){ const put = IDBObjectStore.prototype.put; let once = 2; IDBObjectStore.prototype.put = function(v){ const r = put.apply(this, arguments); if (once && !this.transaction.db.__own && /notes|assets/.test(this.name)) { once--; const t = this.transaction; __bad.cut(); } return r; }; });
    await type(" MIDSAVE"); await draw(620);
    T.eq("words and stroke are saved all the same", await until(async () => { const s = await stored(P[2].id); return s.html.includes("MIDSAVE") && s.ids.length === was.ids.length + 1; }, 20000), [await note(), (await stored(P[2].id)).ids.length - was.ids.length]);
  }

  if (want("full")) {
    T.head("the device is full while he writes:");
    await openNote(cdp, fx, 0); const was = await Promise.all(P.map(p => stored(p.id))), wasQ = await stored(Q.pages[0].id);
    await full(true);
    await type(" WHENFULL", 5); await draw(560); await sleep(1500);
    T.eq("what he wrote stays on the screen", (await screen()).includes("WHENFULL") && (await hand()).length === was[0].ids.length + 1);
    const m1 = await until(note, 6000);
    T.eq("one plain sentence: the device is full, his words are kept, what to do", /full/.test(m1) && /kept|safe/.test(m1) && /[Dd]elete|[Ff]ree|[Mm]ake/.test(m1) && !PLAIN.test(m1), m1);
    T.eq("the lamp does not say saved", (await lamp()) !== "saved", await lamp()); await shot("full-1-message");
    await ev(cdp, `document.getElementById("noticeOk").click()`);

    T.head("he turns the page meanwhile, and goes on writing:");
    await turn(1, P[1].id); await type(" SECONDPAGE", 2); await draw(700); await sleep(1300);
    T.eq("the page below is there with its handwriting, and takes his", (await hand()).length === was[1].ids.length + 1, (await hand()).length - was[1].ids.length);
    await turn(-1, P[0].id);
    T.eq("back on the first page: what he wrote there is still there", (await screen()).includes("WHENFULL") && (await hand()).length === was[0].ids.length + 1, [(await screen()).includes("WHENFULL"), (await hand()).length - was[0].ids.length]);
    await shot("full-2-back");

    T.head("he pastes a picture:");
    await ev(cdp, `document.getElementById("notice").hidden = true`); await caret(1); await paste(); const m2 = await until(note, 6000);
    T.eq("he is told in plain words that it is not in yet", !!m2 && /picture/.test(m2) && !PLAIN.test(m2), m2); await shot("full-3-picture");

    T.head("he opens another notebook, writes there, and comes back:");
    await ev(cdp, `document.getElementById("notice").hidden = true`);
    T.eq("the other notebook opens", await goTo(Q.nbId, Q.pages[0].id), await note()); await sleep(500);
    await type(" OTHERBOOK", 2); await draw(520); await sleep(1300);
    T.eq("the first page opens again", await goTo(fx.nbId, P[0].id)); await sleep(700);
    T.eq("with everything he wrote on it", (await screen()).includes("WHENFULL") && (await hand()).length === was[0].ids.length + 1, [(await screen()).includes("WHENFULL"), (await hand()).length - was[0].ids.length]);
    await type(" AGAIN", 6); await sleep(1000);
    T.eq("shutting the app now would ask first", await ev(cdp, `(function(){ const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; })()`));

    T.head("there is room again, and he touches nothing:");
    await full(false);
    const all = () => Promise.all([stored(P[0].id), stored(P[1].id), stored(Q.pages[0].id)]);
    const ok = await until(async () => { const [a, b, c] = await all(); return a.html.includes("WHENFULL") && a.html.includes("AGAIN") && b.html.includes("SECONDPAGE") && c.html.includes("OTHERBOOK") && a.ids.length > was[0].ids.length && b.ids.length > was[1].ids.length && c.ids.length > wasQ.ids.length; }, 45000);
    const [a, b, c] = await all();
    T.eq("the words of all three pages are in storage by themselves", [a.html.includes("WHENFULL"), a.html.includes("AGAIN"), b.html.includes("SECONDPAGE"), c.html.includes("OTHERBOOK")].every(Boolean), [a.html.includes("WHENFULL"), a.html.includes("AGAIN"), b.html.includes("SECONDPAGE"), c.html.includes("OTHERBOOK")]);
    T.eq("so is the handwriting, each stroke once", a.ids.length === was[0].ids.length + 1 && b.ids.length === was[1].ids.length + 1 && c.ids.length === wasQ.ids.length + 1 && new Set(a.ids).size === a.ids.length, [a.ids.length - was[0].ids.length, b.ids.length - was[1].ids.length, c.ids.length - wasQ.ids.length]);
    T.eq("the words of one page are not on another", !b.html.includes("WHENFULL") && !a.html.includes("SECONDPAGE") && !c.html.includes("WHENFULL"));
    T.eq("the picture is either in storage and on its page, or nowhere: no empty frame", (a.html.match(/data-img/g) || []).length === a.pics.length, [(a.html.match(/data-img/g) || []).length, a.pics.length]);
    const m3 = await until(async () => { const m = await note(); return !m || /saved/.test(m) ? "ok:" + m : ""; }, 6000);
    T.eq("the message about the full device does not stay on the screen", !!m3, await note()); await shot("full-4-after");
    T.eq("(it may be shut now without a question)", !(await ev(cdp, `(function(){ const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; })()`)));
    if (ok) { await openNote(cdp, fx, 0); T.eq("after opening the app anew all of it is there", (await screen()).includes("WHENFULL") && (await hand()).length === was[0].ids.length + 1); }

    T.head("full again: a stroke moved to another place, and one more written after it:");
    await ev(cdp, `MarginCore.setMeta("lassoShape", "rect")`); await openNote(cdp, fx, 3); await draw(900, -200); await sleep(1500);        /* between two lines of the page, with the strip (b251) and without */
    const wasM = await stored(P[3].id), mine = (await call(cdp, function(){ return MarginDiag.strokes().slice(-1)[0]; })), y0 = mine.pts[1];
    await full(true); await click("tool_lasso"); await penStroke(cdp, line(...await at(-306, 886), ...await at(-94, 942), 10)); await sleep(300);
    T.eq("(setup) the lasso holds it", (await ev(cdp, `JSON.stringify(MarginDiag.lasso())`)) !== "null");
    await penStroke(cdp, line(...await at(-200, 908), ...await at(-200, 1020), 12)); await sleep(900); await click("lassoDone"); await click("tool_pen"); await sleep(400); await draw(900); await sleep(1200);
    /* a moved stroke is a new one, and the old one is marked as erased */
    const now = await hand(), fresh = now.filter(i => !wasM.ids.includes(i));
    T.eq("(setup) it was moved, and one more was written", !now.includes(mine.id) && fresh.length === 2, fresh.length);
    await full(false); await until(async () => (await stored(P[3].id)).ids.length > wasM.ids.length); const m = await stored(P[3].id);
    T.eq("in storage it stands once, in its new place, and the one written after it is there", !m.ids.includes(mine.id) && fresh.every(i => m.ids.includes(i)) && m.ids.length === wasM.ids.length + 1 && m.first[fresh[0]] > y0 + 40, [m.ids.length - wasM.ids.length, y0, m.first[fresh[0]]]);

    T.head("full while he writes on a sheet of rough working:");
    await openNote(cdp, fx, 2); await click("pracBtn"); await sleep(1000);
    const sheet = () => call(cdp, async function(id){ const db = await new Promise((res, rej) => { const r = indexedDB.open("margin"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); db.__own = true; const all = await new Promise(res => { const q = db.transaction(["notes"]).objectStore("notes").getAll(); q.onsuccess = () => res(q.result); }); db.close(); const n = all.filter(n => n.worksFor === id)[0]; return n ? n.id : null; }, P[2].id);
    const sid = await until(sheet, 6000), room = () => call(cdp, function(){ const r = document.getElementById("pracPaper").getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width }; });
    const onSheet = async y => { const r = await room(); await penStroke(cdp, line(r.l + 90, r.t + y, r.l + 260, r.t + y + 14, 10)); }, sheetNow = () => ev(cdp, `JSON.stringify([MarginDiag.sheet().strokes, document.getElementById("pracText").innerText.replace(/\\u00a0/g, " ")])`);
    await onSheet(80); await until(async () => (await stored(sid)).ids.length === 1, 8000);
    await full(true); await onSheet(130); await call(cdp, function(){ const b = document.getElementById("pracText"); b.setAttribute("contenteditable", "true"); b.focus(); const r = document.createRange(); r.selectNodeContents(b); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
    await cdp.send("Input.insertText", { text: "SHEETWORDS" }); await sleep(7000);
    await click("pracClose"); await sleep(900); await click("pracBtn"); await until(async () => JSON.parse(await sheetNow())[0] === 2, 5000);
    T.eq("put away and taken out again it shows all he wrote", JSON.parse(await sheetNow())[0] === 2 && /SHEETWORDS/.test(await sheetNow()), await sheetNow());
    await full(false);
    T.eq("with room again it is in storage by itself", await until(async () => { const s = await stored(sid); return s.ids.length === 2 && s.html.includes("SHEETWORDS"); }, 20000), await stored(sid));
    await click("pracClose"); await sleep(400);

    T.head("full while he records:");
    await openNote(cdp, fx, 1); await click("recBtn"); await sleep(1500); await full(true); await sleep(5000); await click("recBtn");
    const m4 = await until(async () => { const m = await note(); return /recording is not/.test(m) ? m : ""; }, 8000);
    T.eq("he is told how the recording stands, and what to do", /full/.test(m4) && /by itself|make some room/.test(m4) && !PLAIN.test(m4), await note()); await shot("full-5-recording");
    await full(false); const sounds = () => call(cdp, async id => (await MarginCore.audioFor(id)).filter(a => a.blob && a.blob.size > 1500).length, P[1].id);
    T.eq("with room again it is on its page by itself, once", await until(async () => (await sounds()) === 1, 15000) && (await sleep(5500), await sounds()) === 1, await sounds());
  }
  if (want("closed")) {
    /* a tab of its own each time; `end` says how it goes. What is asked for afterwards is asked in a fresh tab. */
    const B = async (how, what, wait, slow) => {
      const p = P[0], t = await openTab({ width: 876, height: 1300, dpr: 1 }), old = [tab, cdp]; await arm(t.cdp); tab = t; cdp = t.cdp;
      await openNote(cdp, fx, 0, { settle: 900 }); const was = await stored(p.id), mark = "W" + Math.random().toString(36).slice(2, 7).toUpperCase();
      /* slow: the ordinary save has not even begun when the app goes, so only what is put down blind can carry it */
      if (slow) await call(cdp, function(){ const C = MarginCore; ["saveNote", "saveInk"].forEach(k => { const f = C[k]; C[k] = function(){ const a = arguments; return new Promise(r => setTimeout(r, 4000)).then(() => f.apply(this, a)); }; }); });
      if (what === "word") await type(" " + mark, 1); else await draw(980 + Math.round(Math.random() * 120), Math.round(Math.random() * 60));
      const n = (await hand()).length; if (wait) await sleep(wait);
      if (/^hidden/.test(how)) { const o = await (await fetch(`${CDP}/json/new?about:blank`, { method: "PUT" })).json(); await fetch(`${CDP}/json/activate/${o.id}`); await waitFor(old[1], "true", "").catch(() => {}); t.other = o.id; }
      if (how === "hidden, then killed") { await until(() => ev(cdp, `document.visibilityState === "hidden"`), 3000); t.hid = true; await sleep(60); }
      if (/killed/.test(how)) await Promise.race([cdp.send("Page.crash").catch(() => {}), sleep(400)]);
      else if (how === "reloaded") { await cdp.send("Page.reload").catch(() => {}); await sleep(300); }
      else if (how === "closed") { await Promise.race([cdp.send("Page.close").catch(() => {}), sleep(1500)]); }
      await sleep(500); await t.close(); if (t.other) await fetch(`${CDP}/json/close/${t.other}`); [tab, cdp] = old;
      await openNote(cdp, fx, 3, { settle: 300 });                     /* the app is opened again: that puts back what was only put down */
      const now = await stored(p.id), left = await call(cdp, async function(){ return Object.keys(await MarginCore.allMeta()).filter(k => /^draft:/.test(k)).length; }); drafts += left;
      return what === "word" ? now.html.includes(mark) : now.ids.length === was.ids.length + 1 && now.pts[now.pts.length - 1] > 1;
    };
    let drafts = 0; await openNote(cdp, fx, 3);
    for (const how of ["reloaded", "closed", "hidden, then killed"]) {
      T.head("the app is " + how + " right after a word or a stroke:");
      for (const what of ["word", "stroke"]) { const got = []; for (const w of [0, 80, 300]) got.push(await B(how, what, w)); T.eq("the last " + what + " is in storage (after 0, 80 and 300 ms)", got.every(Boolean), got); T.eq("also when the storage is so slow that the save itself comes too late", await B(how, what, 80, true)); }
    }
    T.eq("and nothing of the rescue is left lying about", drafts === 0, drafts);
    T.head("killed without any warning, in the middle of writing without a pause:");
    for (const what of ["words", "strokes"]) {
      const p = P[1], t = await openTab({ width: 876, height: 1300, dpr: 1 }), old = [tab, cdp]; await arm(t.cdp); tab = t; cdp = t.cdp; await openNote(cdp, fx, 1, { settle: 900 });
      const was = await stored(p.id), t0 = Date.now(), done = []; if (what === "words") await caret(1);
      while (Date.now() - t0 < 14000) { if (what === "words") { const w = "k" + done.length + "k"; await cdp.send("Input.insertText", { text: " " + w }); done.push([w, Date.now()]); await sleep(250); } else { await draw(500 + (done.length % 12) * 40, (done.length % 3) * 40 - 200); done.push([(await hand()).slice(-1)[0], Date.now()]); await sleep(150); } }
      await Promise.race([cdp.send("Page.crash").catch(() => {}), sleep(400)]); const end = Date.now(); await t.close(); [tab, cdp] = old; const now = await stored(p.id);
      const kept = done.filter(d => what === "words" ? now.html.includes(d[0]) : now.ids.includes(d[0])), first = done.filter(d => !kept.includes(d))[0], lost = first ? (end - first[1]) / 1000 : 0;
      T.eq("of 14 s of " + what + " at most the last 7 s are gone (" + kept.length + " of " + done.length + " kept, " + lost.toFixed(1) + " s lost)", lost <= 7, lost);
    }
  }
  if (want("emptied")) {
    /* What Chrome does by itself with a full device, some 20 seconds later, unless the storage is marked as to be kept: everything is cleared, with the app open. */
    T.head("the browser empties the storage while the app is open:");
    await openNote(cdp, fx, 1); await draw(700); await sleep(1500); const was = await stored(P[1].id), other = await stored(Q.pages[1].id), far = await stored(P[3].id);
    await cdp.send("Storage.clearDataForOrigin", { origin: new URL(APP).origin, storageTypes: "indexeddb" }); await sleep(400);
    await type(" AFTERCLEAR", 2); await draw(760, 40);
    T.eq("the page he is on is there again, with the words he writes now and every stroke", await until(async () => { const s = await stored(P[1].id); return s.html.includes("AFTERCLEAR") && s.ids.length === was.ids.length + 1; }, 20000), [(await stored(P[1].id)).ids.length, was.ids.length, (await stored(P[1].id)).html.length]);
    T.eq("so are the words of all other pages, in this notebook and in others", (await stored(P[3].id)).html === far.html && (await stored(Q.pages[1].id)).html === other.html, [(await stored(P[3].id)).html.length, (await stored(Q.pages[1].id)).html.length]);
    const m = await until(note, 5000); T.eq("he is told what happened and where the rest comes from", /emptied/.test(m) && /backup/.test(m) && !PLAIN.test(m), m); await sleep(600); await shot("emptied");
    await openNote(cdp, fx, 1); T.eq("opened again, the notebook is as it was", /AFTERCLEAR/.test(await screen()) && (await hand()).length === was.ids.length + 1 && (await ev(cdp, `document.querySelectorAll("#noteList [data-id], #noteList .noterow, #noteList li").length`)) >= 0);
  }

  if (want("big")) {
    const res = {};
    for (const n of [200, 5000]) {
      T.head("a page with " + n + " strokes:");
      const f = await makeFixture(cdp, { pages: 3, lines: 6 }), id = f.pages[1].id, r = res[n] = {};
      await call(cdp, async function(id, n){ const C = MarginCore, a = await C.getPageInk(id, { create: true }), l = []; for (let k = 0; k < n; k++){ const s = C.newStroke("pen", "ink", 2), x0 = 50 + (k * 37) % 640, y0 = 420 + (k * 53) % 780, p = []; for (let i = 0; i < 24; i++) p.push(Math.round((x0 + i * 1.6 + Math.sin(i + k) * 5) * 10) / 10, Math.round((y0 + Math.cos(i * .7 + k) * 7) * 10) / 10, .6); s.pts = p; l.push(s); } await C.saveAsset(a.id, { strokes: l }); }, id, n);
      const whole = await stored(id);
      /* how long the page stands still for one piece of work, and how long a save takes from beginning to end */
      const watch = () => call(cdp, function(){ window.__long = []; if (!window.__po){ window.__po = new PerformanceObserver(l => l.getEntries().forEach(e => __long.push(Math.round(e.duration)))); __po.observe({ entryTypes: ["longtask"] }); const C = MarginCore, s = C.saveInk; window.__saves = []; C.saveInk = function(){ const t = performance.now(); return s.apply(this, arguments).then(r => { __saves.push(Math.round(performance.now() - t)); return r; }); }; } });
      const still = async () => { await sleep(300); return ev(cdp, `Math.max(0, ...__long)`); };
      await openNote(cdp, f, 0); let t = Date.now(); await ev(cdp, `location.hash = "#/nb/${f.nbId}/note/${id}"`); await waitFor(cdp, `document.getElementById("body").dataset.noteId === "${id}" && MarginDiag.ink().owner === "${id}" && MarginDiag.ink().ids.length === ${n}`, "the page with its strokes", 60000); r.open = Date.now() - t; await sleep(1500);
      await watch(); await draw(300, 60); r.write = await still(); await until(async () => (await stored(id)).ids.length === n + 1, 60000);
      let s = await stored(id); const mine = s.ids[s.ids.length - 1], shape = await call(cdp, function(){ return MarginDiag.strokes().slice(-1)[0]; });
      T.eq("one more stroke is stored, whole, and none of the others is gone", s.ids.length === n + 1 && shape.id === mine && s.pts[n] === shape.pts.length / 3 && whole.ids.every((x, i) => x === s.ids[i]), [s.ids.length, s.pts[n]]);
      await sleep(1200); r.save = await ev(cdp, `Math.max(0, ...__saves)`); r.saveStill = await still();
      await watch(); t = Date.now(); await turn(1, f.pages[2].id); r.turnMs = await ev(cdp, `MarginDiag.lastTurnMs`); r.turnStill = await still(); await turn(-1, id); r.backMs = await ev(cdp, `MarginDiag.lastTurnMs`);
      T.eq("turned away from it and back, all are there", (await hand()).length === n + 1, (await hand()).length);
      /* the eraser, over the one just written */
      const where = () => call(cdp, function(id){ const s = MarginDiag.strokes().filter(s => s.id === id)[0], k = Math.floor(s.pts.length / 6) * 3, c = document.getElementById("paper").getBoundingClientRect(), z = MarginDiag.zoom().z, sh = document.querySelector("#body").closest(".sheet").getBoundingClientRect(); return [sh.left + (s.pts[k] - MarginDiag.inkInset()) * z, sh.top + s.pts[k + 1] * z]; }, mine);
      const off = (await where())[1] - 500; await call(cdp, function(d){ document.getElementById("paper").scrollTop += d; }, off); await sleep(500); const place = await where();
      await watch(); await click("tool_eraser"); await penStroke(cdp, line(place[0] - 4, place[1] - 26, place[0] + 4, place[1] + 26, 8)); r.erase = await still();
      T.eq("rubbed out: that one is gone, the others are not", await until(async () => { const l = await hand(); return !l.includes(mine) && whole.ids.every(x => l.includes(x)); }, 5000), (await hand()).length);
      T.eq("in storage too", await until(async () => (await stored(id)).ids.length === n, 60000), (await stored(id)).ids.length);
      await click("tool_pen"); await watch(); await ev(cdp, `document.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true, cancelable: true }))`); r.undo = await still();
      T.eq("Undo brings it back, also into storage", await until(async () => { const x = await stored(id); return x.ids.length === n + 1 && x.ids.includes(mine); }, 60000), (await stored(id)).ids.length);
      console.log("       ms: " + JSON.stringify(r));
    }
    /* Times on the screen depend on what else the computer does just now; the sums themselves, the best of several, do not. */
    const sums = await call(cdp, function(){ const C = MarginCore, best = f => { let b = 1e9; for (let i = 0; i < 15; i++) { const t = performance.now(); f(); b = Math.min(b, performance.now() - t); } return b; }, mk = n => Array.from({ length: n }, (_, k) => { const s = C.newStroke("pen", "ink", 2); s.pts = Array.from({ length: 72 }, (_, i) => (k * 7 + i * 3) % 900 / 1.7); return s; });
      return [1000, 5000].map(n => { const l = mk(n), k = C.inkSigs(l), row = { strokes: l.map(s => Object.assign({}, s)) }; return { sigs: best(() => C.inkSigs(l)), clean: best(() => C.cleanStrokes(l)), join: best(() => C.joinDrawn(l, {}, k, row)) }; }); });
    const grow = ["sigs", "clean", "join"].map(k => Math.round(sums[1][k] / Math.max(.05, sums[0][k]) * 10) / 10);
    T.eq("a save's own sums grow with the page and not faster: five times the strokes, times " + grow.join(", "), Math.max(...grow) < 18, [sums, res]);
  }
} catch (e) { console.log("SUITE ERROR " + (e && e.stack || e)); T.eq("the suite ran to its end", false, String(e && e.message || e)); }
finally { try { await full(false); } catch (e) {} T.done(); await tab.close(); }
