/* Bad moments while the app runs, acted out with the real app: two windows of it on one device, a microphone that
   goes away, an update in the middle of a recording or a stroke, a week without any net. Nothing may be lost, he gets
   one plain sentence, and there is a way on.
   Run: node tests/all.mjs badrun      BADRUN_ONLY=windows,mic,update,offline for some of them
   MARGIN_SHOT=<folder>: pictures of what he sees */
import http from "node:http"; import fs, { writeFileSync } from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { openDevice } from "./_twodev.mjs"; import { startSyncServer } from "./_syncserver.mjs"; import { kit, sleep, line, Cdp, CDP } from "./_browser.mjs";
const T = kit(), only = (process.env.BADRUN_ONLY || "").split(",").filter(Boolean), want = k => only.length ? only.includes(k) : k !== "mic";        /* the microphone takes three minutes: badrun-mic-browser.mjs runs it by itself */
const until = async (f, ms = 12000) => { const t = Date.now(); for (;;) { let v; try { v = await Promise.race([f(), sleep(6000)]); } catch (e) { v = null; } if (v || Date.now() - t > ms) return v; await sleep(80); } };
const devs = [], servers = []; let chrome = null;
const device = async (name, o) => { const d = await openDevice(name, o); devs.push(d);
  d.browser = async () => chrome = chrome || await Cdp.attach((await (await fetch(CDP + "/json/version")).json()).webSocketDebuggerUrl); return d; };
const shot = async (d, name) => { if (!process.env.MARGIN_SHOT) return; const r = await d.cdp.send("Page.captureScreenshot", { format: "png" }); writeFileSync(process.env.MARGIN_SHOT + "/" + name + ".png", Buffer.from(r.data, "base64")); };
/* a notebook with pages of made-up lines */
const book = (d, title, pages = 3, lines = 14) => d.call(async function (title, pages, lines) { const C = MarginCore, nb = await C.createNotebook(title, "blue"), ids = [], s = (await C.sectionsIn(nb.id))[0]; let n = (await C.notesIn(nb.id))[0];
  for (let p = 1; p <= pages; p++) { if (p > 1) n = await C.createNote(nb.id, "S1P" + p, s.id); let h = ""; for (let i = 1; i <= lines; i++) h += "<p>page " + p + " line " + i + " the quick brown fox</p>"; await C.saveNote(n.id, { html: h }); ids.push(n.id); }
  return { nb: nb.id, ids, sec: s.id }; }, title, pages, lines);
const notice = d => d.ev(`document.getElementById("notice").hidden ? "" : document.getElementById("noticeText").textContent + " [" + document.getElementById("noticeOk").textContent + "]"`);
const has = async (d, id, w) => { const n = await d.note(id); return !!n && !n.deletedAt && n.html.replace(/&nbsp;/g, " ").includes(w); };
const sees = async (d, w) => (await d.bodyText()).replace(/\u00a0/g, " ").includes(w);
const pages = (d, nb) => d.call(async function (nb) { return (await MarginCore.notesIn(nb)).map(n => n.title); }, nb);

/* ================= two windows of the app on one device ================= */
async function windows() {
  const D = await device("laptop"), one = D.tabs[0], two = await D.openWindow(); let W = one;
  const on = w => { W = w; D.cdp = w.cdp; return D; };
  /* the questions the app asks (confirm, prompt) are answered as he would */
  const answer = async (w, text) => { on(w); await D.call(function (text) { window.confirm = () => true; window.prompt = () => text; }, text === undefined ? null : text); };
  const open2 = async (p, i = 0, j = i) => { await on(one).open(p.nb, p.ids[i]); await on(two).open(p.nb, p.ids[j]); };
  const at = () => D.call(function () { const r = document.getElementById("paper").getBoundingClientRect(); return { x: r.left + 180, y: r.top + 60 }; });
  const draw = async (w, y, x = 0) => { on(w); await D.approach(); const g = await at(); await D.pen(line(g.x + x, g.y + y, g.x + x + 150, g.y + y + 15, 10)); };
  await on(two).boot(); await on(one).boot();
  const strokes = async id => ((await D.ink(id)) || { n: 0 }).n;
  const liveStrokes = () => D.ev(`MarginDiag.ink ? MarginDiag.ink().n : -1`);

  T.head("the same page in both, typed in both before either has saved:");
  let p = await book(D, "Both typing"); await open2(p);
  await on(one).caret("line 2 the quick brown fox"); await D.type(" FROMONE", 0); await on(two).caret("line 9 the quick brown fox"); await D.type(" FROMTWO", 0);
  T.eq("both are kept", await until(async () => await has(D, p.ids[0], "FROMONE") && await has(D, p.ids[0], "FROMTWO"), 8000), (await D.note(p.ids[0])).html.slice(0, 900));
  for (const [w, n] of [[one, "first"], [two, "second"]]) { on(w); T.eq("and both stand on the screen of the " + n + " window", await until(async () => await sees(D, "FROMONE") && await sees(D, "FROMTWO"), 8000), await D.bodyText()); }
  await on(one).caret("line 5 the quick brown fox"); await D.type(" SAMELINEA", 0); await on(two).caret("line 5 the quick brown fox"); await D.type(" SAMELINEB", 0); await sleep(3000);
  T.eq("the very same line written on in both: nothing has vanished", (await D.find("SAMELINEA")).length > 0 && (await D.find("SAMELINEB")).length > 0, [await D.find("SAMELINEA"), await D.find("SAMELINEB")]);

  T.head("typing in the first, taken back in the second:");
  p = await book(D, "Undo"); await open2(p);
  await on(two).caret("line 3 the quick brown fox"); await D.type(" MINE", 10); await sleep(1500);
  await on(one).caret("line 8 the quick brown fox"); await D.type(" THEIRS", 10); await sleep(2500);
  on(two); await D.ev(`document.getElementById("body").focus()`); await D.key("z", "KeyZ", 90, 2); await sleep(2500);
  T.eq("Undo takes back what was typed here and leaves the other window's words", !(await has(D, p.ids[0], " MINE")) && await has(D, p.ids[0], "THEIRS"), (await D.note(p.ids[0])).html.slice(0, 700));

  T.head("the pen in both windows on one page:");
  p = await book(D, "Both drawing"); await open2(p);
  await draw(one, 200); await draw(two, 300); await sleep(1500);
  T.eq("both strokes are in storage", await until(async () => await strokes(p.ids[0]) === 2), await strokes(p.ids[0]));
  await draw(one, 400); await sleep(1500);
  T.eq("a third one from the first window: all three", await until(async () => await strokes(p.ids[0]) === 3), await strokes(p.ids[0]));
  for (const [w, n] of [[one, "first"], [two, "second"]]) { on(w); const g = await at(); T.eq("all three are seen in the " + n + " window", await until(async () => (await Promise.all([200, 300, 400].map(y => D.inkOn(g.x + 75, g.y + y + 7)))).every(Boolean), 6000), await Promise.all([200, 300, 400].map(y => D.inkOn(g.x + 75, g.y + y + 7)))); }

  T.head("a page is thrown away in one window while it is open in the other:");
  p = await book(D, "Thrown"); await open2(p, 1); await answer(one); await D.ev(`document.getElementById("deleteNoteBtn").click()`); await sleep(1800);
  on(two); T.eq("the other window leaves it and says where it is", await until(async () => /Recently deleted|trash/.test(await notice(D)), 6000), [await notice(D), await D.ev("location.hash")]); await shot(D, "thrown");
  T.eq("without speaking of another device", !/device/.test(await notice(D)), await notice(D));
  p = await book(D, "Thrown 2"); await open2(p, 1); await on(two).caret("line 3 the quick brown fox"); await D.type(" TYPEDTHEN", 0); await answer(one); await D.ev(`document.getElementById("deleteNoteBtn").click()`); await sleep(2500);
  T.eq("thrown away just when he types on it in the other: what he typed is there", await has(D, p.ids[1], "TYPEDTHEN") || (await D.find("TYPEDTHEN")).length > 0, await D.find("TYPEDTHEN"));
  p = await book(D, "Thrown 3"); await open2(p, 1); await answer(one); on(two); await D.approach();
  { const g = await at(), pts = line(g.x, g.y + 250, g.x + 150, g.y + 265, 10), ev = (type, i, b) => two.cdp.send("Input.dispatchMouseEvent", { type, x: pts[i][0], y: pts[i][1], button: "left", buttons: b, clickCount: 1, pointerType: "pen", force: .6 });
    await ev("mousePressed", 0, 1); for (let i = 1; i < 6; i++) await ev("mouseMoved", i, 1); await on(one).ev(`document.getElementById("deleteNoteBtn").click()`); await sleep(1500); on(two); for (let i = 6; i < 11; i++) await ev("mouseMoved", i, 1); await ev("mouseReleased", 10, 0); }
  await sleep(2500); T.eq("thrown away in the middle of a stroke in the other: the page lives on with the stroke", await strokes(p.ids[1]) === 1 && !(await D.note(p.ids[1])).deletedAt, [await strokes(p.ids[1]), await D.note(p.ids[1]), await notice(D)]);

  T.head("erased for good in one window while it is open in the other, and written on there:");
  p = await book(D, "Erased"); await open2(p, 1); await draw(two, 520); await sleep(1500); on(one); await D.call(async function (id) { await MarginCore.deleteNote(id); await MarginCore.purgeItem("note", id); }, p.ids[1]);
  await on(two).caret("line 3 the quick brown fox"); await D.type(" AFTERERASING", 5); await sleep(2500);
  T.eq("what he writes there is kept", (await D.find("AFTERERASING")).filter(k => /^notes/.test(k)).length === 1, [await D.find("AFTERERASING"), await notice(D), await D.ev(`document.body.dataset.save`)]); await shot(D, "erased");
  T.eq("with the stroke that was on it, in its notebook, and he is told", await strokes(p.ids[1]) === 1 && (await pages(D, p.nb)).length === 3 && /put back/.test(await notice(D)), [await strokes(p.ids[1]), await pages(D, p.nb), await notice(D)]);

  T.head("the page is moved to another notebook in one window, and written on in the other:");
  p = await book(D, "From here"); const q = await book(D, "To there", 1); await open2(p, 1);
  on(one); await D.ev(`document.getElementById("moveNoteBtn").click()`); await sleep(300);
  await D.call(function () { Array.from(document.querySelectorAll("#moveList button")).filter(b => b.textContent === "To there")[0].click(); }); await sleep(500);
  on(two); T.eq("the other window goes there with it", await until(async () => (await D.ev("location.hash")).includes(q.nb + "/note/" + p.ids[1]) && await sees(D, "page 2 line 1"), 6000), await D.ev("location.hash"));
  await D.caret("page 2 line 4 the quick brown fox"); await D.type(" WRITTENAFTER", 5); await draw(two, 420); await sleep(2500);
  let n = await D.note(p.ids[1]);
  T.eq("it stays moved, with the words and the stroke", n.notebookId === q.nb && n.html.includes("WRITTENAFTER") && !n.deletedAt && await strokes(n.id) === 1, [n.notebookId === q.nb, n.html.includes("WRITTENAFTER"), await strokes(n.id)]);

  T.head("renamed in one window, written on in the other:");
  p = await book(D, "Names"); await open2(p, 0);
  await on(one).call(function () { const t = document.getElementById("noteTitle"); t.focus(); t.value = "S1P1 Waves"; t.dispatchEvent(new Event("input", { bubbles: true })); }); await sleep(60);
  await on(two).caret("line 4 the quick brown fox"); await D.type(" UNDERNEWNAME", 5); await sleep(2500);
  n = await D.note(p.ids[0]); T.eq("the page has its new name and the words", n.title === "S1P1 Waves" && n.html.includes("UNDERNEWNAME"), [n.title, n.html.includes("UNDERNEWNAME")]);
  T.eq("the other window shows the new name", await until(async () => await D.ev(`document.getElementById("noteTitle").value`) === "S1P1 Waves", 5000), await D.ev(`document.getElementById("noteTitle").value`));

  T.head("a page changed in one window, turned to and drawn on in the other:");
  p = await book(D, "Next page"); await open2(p, 1, 0); await sleep(1500);        /* the second window has page 2 in hand, under page 1 */
  await on(one).caret("page 2 line 6 the quick brown fox"); await D.type(" CHANGEDTHERE", 5); await draw(one, 420); await sleep(1500);
  on(two); T.eq("it is seen under page 1 in the other window", await until(async () => /CHANGEDTHERE/.test(await D.ev(`document.getElementById("nextPeekBody").textContent`)), 6000));
  await D.open(p.nb, p.ids[1]); await draw(two, 500); await sleep(1500); { const g = await at();
  T.eq("turned to it: the words and both strokes", await strokes(p.ids[1]) === 2 && await has(D, p.ids[1], "CHANGEDTHERE") && await sees(D, "CHANGEDTHERE") && await D.inkOn(g.x + 75, g.y + 427), [await strokes(p.ids[1]), await sees(D, "CHANGEDTHERE")]); }

  T.head("the pen in one window, the other only looks on:");
  p = await book(D, "Looking on"); await open2(p); await draw(one, 200); on(two); { const g = await at(); T.eq("the stroke comes there by itself", await until(() => D.inkOn(g.x + 75, g.y + 207), 5000)); }

  T.head("the whole notebook is thrown away in one window while he writes in the other:");
  p = await book(D, "Whole book"); await open2(p, 1); await on(one).call(async function (nb) { await MarginCore.deleteNotebook(nb); }, p.nb);
  await on(two).caret("page 2 line 3 the quick brown fox"); await D.type(" INTHEBIN", 5); await sleep(2500);
  T.eq("the page he wrote on is there, in its notebook", await D.call(async function (nb, id) { const C = MarginCore; return (await C.allNotebooks()).some(b => b.id === nb) && (await C.notesIn(nb)).some(n => n.id === id && /INTHEBIN/.test(n.html)); }, p.nb, p.ids[1]));
  T.eq("and the other two can be found again in Recently deleted", (await D.call(async function () { return (await MarginCore.trash()).map(x => x.id); })).filter(x => p.ids.includes(x)).length === 2, await D.call(async function () { return await MarginCore.trash(); }));
  p = await book(D, "Gone book"); await open2(p, 1); await on(one).call(async function (nb) { await MarginCore.deleteNotebook(nb); }, p.nb); on(two); const gone = await until(async () => !(await D.ev("location.hash")).includes(p.nb), 5000);
  if (!gone) { await D.ev(`document.getElementById("addNote").click()`); await sleep(1500); const h = await D.ev("location.hash"), id = (h.match(/note\/([^/]+)/) || [])[1]; await D.ev(`document.getElementById("body").focus()`); await D.type("LIMBO", 5); await sleep(1500);
    T.eq("a page made there: " + h, await D.call(async function (id) { const C = MarginCore, n = id && await C.getNote(id), b = n && await C.getNotebook(n.notebookId); return !!b && !b.deletedAt; }, id)); }
  T.eq("the other window does not stay in a notebook that is gone", !!gone, await D.ev("location.hash")); await shot(D, "bookgone");

  T.head("a working sheet, open in both:");
  p = await book(D, "Working", 2); await open2(p); await on(one).ev(`document.getElementById("pracBtn").click()`); await sleep(1500); await on(two).ev(`document.getElementById("pracBtn").click()`); await sleep(1500);
  const sheet = async (w, word, y) => { on(w); const b = await D.call(function () { const r = document.getElementById("pracPaper").getBoundingClientRect(), t = document.getElementById("pracText"); t.setAttribute("contenteditable", "true"); t.focus(); const s = getSelection(); s.selectAllChildren(t); s.collapseToEnd(); return { x: r.left, y: r.top }; });
    await D.type(" " + word, 5); await D.pen(line(b.x + 120, b.y + y, b.x + 260, b.y + y + 12, 8)); await sleep(1300); };
  await sheet(one, "SHEETONE", 150); await sheet(two, "SHEETTWO", 200); await sheet(one, "SHEETONEB", 250); await sleep(1500);
  const sh = await D.call(async function (id) { const l = await MarginCore.practicesFor(id), r = []; for (const x of l) r.push([x.html, ((await MarginCore.workInk(x.id)).strokes || []).length]); return r; }, p.ids[0]); const text = sh.map(x => x[0]).join(" ");
  T.eq("all words and all three strokes", ["SHEETONE", "SHEETTWO", "SHEETONEB"].every(w => text.includes(w)) && sh.reduce((n, x) => n + x[1], 0) === 3, sh);

  const sid = (await D.call(async function (id) { return (await MarginCore.practicesFor(id))[0].id; }, p.ids[0])); on(one); await D.ev(`document.getElementById("pracClose").click()`); await sleep(600); await D.call(async function (id) { await MarginCore.deleteNote(id); await MarginCore.purgeItem("note", id); }, sid); await sheet(two, "SHEETAFTER", 300); await sleep(1500);
  T.eq("erased for good in one, written on in the other: the sheet is there, words and strokes", await D.call(async function (id) { const n = await MarginCore.getNote(id), k = n && await MarginCore.workInk(id); return !!n && !n.deletedAt && /SHEETAFTER/.test(n.html) && /SHEETONE/.test(n.html) && k.strokes.length === 4; }, sid), await D.call(async function (id) { const n = await MarginCore.getNote(id), k = await MarginCore.workInk(id); return [n && n.html, k && k.strokes.length]; }, sid));

  T.head("a setting in one, another in the other, and a pen of his own in each:");
  p = await book(D, "Settings", 1); await open2(p); const off = (w, id) => on(w).ev(`(function(){ var c = document.getElementById("${id}"); c.checked = false; c.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`);
  await off(one, "setSpell"); await sleep(1500); await off(two, "setSmart"); await sleep(1000);
  const cf = await D.call(async function () { const c = await MarginCore.getMeta("cfg", {}); return [c.spellcheck, c.smartQuotes]; }); T.eq("both settings hold", cf[0] === false && cf[1] === false, cf);
  const pens = () => D.call(async function () { return ((await MarginCore.getMeta("presets", null)) || []).length; });
  const addPen = async w => { on(w); await D.ev(`document.querySelector(".m5add").click()`); await sleep(400); await D.ev(`Array.from(document.querySelectorAll("#m5Menu .m5item")).filter(b => /Add the pen in hand/.test(b.textContent))[0].click()`); await sleep(1500); };
  await addPen(one); const n1 = await pens(); await addPen(two); T.eq("both pens are there", n1 > 0 && await pens() === n1 + 1, [n1, await pens()]);

  T.head("words came to a page after he had typed on it, with the clock of a device that is a little behind:");
  p = await book(D, "Rescue"); await on(one).open(p.nb, p.ids[0]); await D.caret("line 2 the quick brown fox"); await D.type(" MINEFIRST", 5); await sleep(2600); await D.open(p.nb, p.ids[1]);
  await D.call(async function (id) { const C = MarginCore, n = await C.getNote(id); n.html += "<p>FROMELSEWHERE</p>"; await C.putRaw("notes", n); }, p.ids[0]); await D.ev(`document.getElementById("notice").hidden = true`); await D.open(p.nb, p.ids[0]); await sleep(1500);
  T.eq("nobody offers him an older copy as \"unsaved\"", !(await notice(D)) && await has(D, p.ids[0], "FROMELSEWHERE") && await has(D, p.ids[0], "MINEFIRST"), await notice(D));

  T.head("one window has read the pages and is about to write them, and in that moment the other one saves:");
  /* reading a big library takes a moment on the tablet; here the answer is held back until the other window has saved */
  const hold = (w, which) => on(w).call(function (which) { window.__hold = which; window.__held = false; if (window.__holds) return; window.__holds = true;
    const late = (proto, name, kind) => { const real = proto[name]; proto[name] = function () { const r = real.apply(this, arguments), st = this.objectStore || this; if (window.__hold !== kind + " " + st.name || st.transaction.mode !== "readonly") return r;
      const o = { result: undefined, error: null, set onsuccess(f) { r.onsuccess = () => { window.__held = true; (function wait() { if (window.__hold) return setTimeout(wait, 20); o.result = r.result; f.call(o, { target: o }); })(); }; }, set onerror(f) { r.onerror = f; } }; return o; }; };
    late(IDBIndex.prototype, "getAll", "some"); late(IDBObjectStore.prototype, "getAll", "all"); late(IDBObjectStore.prototype, "get", "one"); }, which);
  const meanwhile = async (which, id, word, fn, ...a) => { await on(two).open(p.nb, id); await hold(one, which); const done = on(one).call(fn, ...a); await until(() => on(one).ev("window.__held"), 5000);
    await on(two).caret("line 3 the quick brown fox"); await D.type(" " + word, 0); await until(async () => /saved/.test(await D.ev("document.body.dataset.save")), 4000); await sleep(200); const saved = (await D.note(id)).html.includes(word); await on(one).ev("window.__hold = null"); await done; await sleep(1800); on(two); return saved && (await D.note(id)).html.includes(word); };
  p = await book(D, "Big", 5); const s2 = await D.call(async function (nb, ids) { const C = MarginCore, s = await C.createSection(nb, "Waves"); for (const id of ids.slice(1, 3)) await C.saveNote(id, { sectionId: s.id }); return s.id; }, p.nb, p.ids); await open2(p, 4, 0);
  T.eq("a section is taken out: the words written meanwhile on one of its pages are there", await meanwhile("all notes", p.ids[1], "WHILESECTIONGOES", async function (s) { await MarginCore.deleteSection(s); }, s2) && (await D.note(p.ids[1])).sectionId !== s2, await D.find("WHILESECTIONGOES"));
  T.eq("a page is thrown away: what was written meanwhile is on it", await meanwhile("some assets", p.ids[2], "WHILEBINNED", async function (id) { await MarginCore.deleteNote(id); }, p.ids[2]), await D.find("WHILEBINNED"));
  T.eq("a whole notebook is thrown away: the same", await meanwhile("some notes", p.ids[3], "WHILEBOOKBINNED", async function (nb) { await MarginCore.deleteNotebook(nb); }, p.nb), await D.find("WHILEBOOKBINNED"));
  await D.call(async function (nb, id) { await MarginCore.restoreNotebook(nb); await MarginCore.saveNote(id, { sectionId: null }); }, p.nb, p.ids[0]);
  T.eq("a page without a section is put into the first one: the same", await meanwhile("some notes", p.ids[0], "WHILESWEPT", async function (nb) { await MarginCore.ensureDefaultSection(nb); }, p.nb), await D.find("WHILESWEPT"));

  const old = await D.call(async function () { const C = MarginCore, l = (await C.trash()).filter(x => x.left).map(x => x.id); await C.purgeExpired(Date.now() + 40 * 864e5); const still = await Promise.all(l.map(id => C.getNote(id))); return [l.length, still.filter(Boolean).length]; });
  T.eq("pages left behind by a notebook that came back are never erased by themselves", old[0] >= 2 && old[1] === old[0], old);
  T.eq("no errors in either window", !D.errors.length, D.errors.slice(0, 4));
}

/* ================= the microphone ================= */
async function mic() {
  const D = await device("tablet"); const p = await book(D, "Lecture", 9, 6);
  const press = () => D.ev(`document.getElementById("recBtn").click()`), face = () => D.ev(`document.getElementById("recBtn").textContent`), runs = () => D.ev(`document.body.classList.contains("recording")`);
  const recs = i => D.call(async function (id) { return (await MarginCore.audioFor(id)).filter(a => !a.deletedAt).map(a => ({ dur: a.dur, size: a.blob ? a.blob.size : 0, at: a.startedAt })); }, p.ids[i]);
  const pieces = () => D.call(async function () { const S = MarginRec.store, ss = await S.sessions(); let n = 0; for (const s of ss) n += (await S.parts(s.sid)).length; return { sessions: ss.length, parts: n }; });
  /* does the browser's own player take it, and as long as it should be? */
  const plays = (i, k = 0) => D.call(async function (id, k) { const a = (await MarginCore.audioFor(id)).filter(a => !a.deletedAt)[k]; if (!a) return { ok: false, why: "none" };
    const buf = await a.blob.arrayBuffer(); try { const ac = new AudioContext(), b = await ac.decodeAudioData(buf.slice(0)); ac.close(); return { ok: true, sound: b.duration, dur: a.dur }; } catch (e) { return { ok: false, why: String(e), dur: a.dur, size: a.blob.size }; } }, p.ids[i], k);
  /* the microphone and the storage as the test wants them */
  const rig = () => D.ev(`(function(){ if (window.__rig) return true; window.__rig = true; const md = navigator.mediaDevices, real = md.getUserMedia.bind(md);
    md.getUserMedia = c => window.__mic ? Promise.reject(new DOMException("no", window.__mic)) : real(c).then(s => { window.__stream = s; return s; });
    const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function(v){ const r = put.apply(this, arguments), t = this.transaction;
      if ((window.__noParts && t.db.name === "margin-rec") || (window.__noSave && t.db.name === "margin" && v && v.kind === "audio")) Promise.resolve().then(() => { try { t.abort(); } catch (e) {} }); return r; };
    const st = MediaRecorder.prototype.start; MediaRecorder.prototype.start = function(){ window.__mr = this; if (window.__noStart) throw new DOMException("The MediaRecorder cannot start", "NotSupportedError"); return st.apply(this, arguments); }; return true; })()`);
  const page = async i => { await D.open(p.nb, p.ids[i]); await rig(); await D.ev(`document.getElementById("notice").hidden = true`); };
  /* a short one that must work, to see that the button is really there again */
  const again = async (i, name) => { const n = (await recs(i)).length; await press(); const on = await until(runs, 6000); await sleep(1500); await press(); T.eq(name, on && await until(async () => (await recs(i)).length === n + 1, 6000), [on, await face(), await notice(D)]); };

  T.head("no microphone at all:"); await page(0); await D.ev(`window.__mic = "NotFoundError"`); await press();
  T.eq("one sentence says so, nothing records", await until(async () => /no microphone/.test(await notice(D))) && !(await runs()) && await face() === "Record", [await notice(D), await face()]);
  await D.ev(`window.__mic = null`); await again(0, "one plugged in: the button works at once");

  T.head("the browser hands over a microphone, but the recorder does not start:"); await page(1); await D.ev(`window.__noStart = true`); await press(); await sleep(1200);
  T.eq("the button is not left in the middle", !(await runs()) && await face() === "Record", [await runs(), await face()]);
  T.eq("one sentence, and it does not blame the permission", !!(await notice(D)) && !/may not use/.test(await notice(D)), await notice(D));
  T.eq("the microphone is let go", await D.ev(`window.__stream.getTracks().every(t => t.readyState === "ended")`));
  await D.ev(`window.__noStart = false`); await again(1, "and pressed again it records");

  T.head("the permission is taken away in the middle:"); await page(2); await press(); await until(runs); await sleep(5200);
  const b = await D.browser(), origin = await D.ev("location.origin"); await b.send("Browser.setPermission", { browserContextId: D.ctx, origin, permission: { name: "microphone" }, setting: "denied" });
  T.eq("(setup) the browser has really ended the sound", await until(() => D.ev(`window.__stream.getTracks()[0].readyState === "ended"`), 6000));
  T.eq("what was recorded is saved on its page", await until(async () => (await recs(2)).length === 1), await recs(2)); let pl = await plays(2);
  T.eq("and plays, all of it", pl.ok && pl.sound > 4 && Math.abs(pl.sound - pl.dur) < 1.2, pl); T.eq("he is told", /microphone went away/.test(await notice(D)), await notice(D));
  await b.send("Browser.resetPermissions", { browserContextId: D.ctx }); await again(2, "allowed again, it records at once");

  T.head("the recorder itself fails in the middle:"); await page(3); await press(); await until(runs); await sleep(5200);
  await D.ev(`(function(){ const m = window.__mr; m.dispatchEvent(new Event("error")); m.stream.getAudioTracks().forEach(t => m.stream.removeTrack(t)); return 1; })()`); await sleep(1500);
  T.eq("the recording is on its page", await until(async () => (await recs(3)).length === 1, 6000), [await recs(3), await runs(), await face()]); pl = await plays(3); T.eq("and plays", pl.ok && pl.sound > 3.5, pl);
  T.eq("the button is back, with one sentence", !(await runs()) && /saved/.test(await notice(D)), [await face(), await notice(D)]);

  T.head("the first pieces of a recording could not be written, later ones could, and then the app is gone:"); await page(4); await D.ev(`window.__noParts = true`); await press(); await until(runs); await sleep(9000);
  T.eq("he is told while it runs", /no room to keep this recording safe/.test(await notice(D)), await notice(D)); await D.ev(`window.__noParts = false`); await sleep(8500);
  await D.reload(); await until(async () => (await recs(4)).length === 1, 45000); pl = await plays(4);
  T.eq("what comes back can be played, from its beginning", pl.ok && pl.sound > 11, [pl, await recs(4)]);

  T.head("no room for the pieces, and none at Stop either:"); await page(5); await D.ev(`window.__noParts = window.__noSave = true`); await press(); await until(runs); await sleep(9000); await press(); await sleep(1500);
  const said = await notice(D); await shot(D, "rec-noroom"); T.eq("he is not told that it is safe", !/pieces are kept/.test(said), said);
  T.eq("the app does not reload itself now", await D.ev(`(function(){ const n = Date.now; Date.now = () => n() + 60000; try { return MarginReloadSafe(); } finally { Date.now = n; } })()`) === false);
  T.eq("he can take it out as a file", /file/i.test(said), said);
  await D.ev(`window.__noParts = window.__noSave = false`); T.eq("with room again it is saved by itself", await until(async () => (await recs(5)).length === 1, 25000), await recs(5)); pl = await plays(5); T.eq("whole", pl.ok && pl.sound > 7.5, pl);
  T.eq("and he is told that it is saved", /saved/i.test(await notice(D)) && !/could not/i.test(await notice(D)), await notice(D));

  T.head("there is no room at Stop, but the pieces are on disk:"); await page(6); await D.ev(`window.__noSave = true`); await press(); await until(runs); await sleep(6000); await press(); await sleep(1500);
  T.eq("said in one sentence", /not on its page yet. It is kept safe/.test(await notice(D)), await notice(D)); await D.ev(`window.__noSave = false`); await sleep(500); await D.reload();
  T.eq("opened again, it is on its page, once", await until(async () => (await recs(6)).length === 1, 45000), await recs(6)); await sleep(1500); T.eq("and the pieces are cleared away", (await pieces()).parts === 0 && (await recs(6)).length === 1, [await pieces(), await recs(6)]);

  T.head("cut off, and its page thrown away before he is back:"); await page(6); await press(); await until(runs); await sleep(6000); await D.call(async function (id) { await MarginCore.deleteNote(id); }, p.ids[6]); const n0 = (await recs(1)).length;
  await D.boot("#/nb/" + p.nb + "/note/" + p.ids[1]); T.eq("it is saved on the page that is open, and he is told", await until(async () => (await recs(1)).length === n0 + 1, 45000) && /Its own page was deleted/.test(await notice(D)), [await recs(1), await notice(D)]);

  T.head("a pause, and meanwhile the app is opened in a second window:"); await page(7); await press(); await until(runs); await sleep(5000); await D.ev(`document.getElementById("recPause").click()`); await sleep(17000);
  const first = D.cdp, w2 = await D.openWindow(); D.cdp = w2.cdp; await D.boot("#/nb/" + p.nb + "/note/" + p.ids[8]); await sleep(5000); const early = await recs(7), sayTwo = await notice(D); D.cdp = first;
  T.eq("the second window does not take it for one that was cut off", !early.length && !/recovered/.test(sayTwo), [early, sayTwo]);
  await D.ev(`document.getElementById("recPause").click()`); await sleep(9500);
  D.cdp = w2.cdp; await fetch(CDP + "/json/close/" + D.tabs[0].id); D.tabs.shift(); await sleep(500);        /* and now the recording window is really gone */
  await until(async () => { const l = await recs(7); return l.length && l[0].dur > 10; }, 45000); pl = await plays(7);
  T.eq("gone later, after the pause: all of it comes back, what was said before the pause and after", pl.ok && pl.sound > 11 && (await recs(7)).length === 1, [pl, await recs(7), await pieces()]);
  T.eq("no errors", !D.errors.length, D.errors.slice(0, 4));
}

/* ================= an update while he is at it ================= */
/* A web server of our own, as GitHub Pages is one: it can bring out a new build, be out of reach, answer nonsense, or
   take the question and never answer. The service worker is the real one; only the name of its box is changed with the build. */
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png" };
async function pages4() {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), S = { build: 1, mode: "ok", asked: 0 };
  const srv = http.createServer((q, r) => {
    S.asked++; if (S.mode === "down") return q.socket.destroy(); if (S.mode === "silent") return; if (S.mode === "ill") { r.writeHead(503, { "content-type": "text/html" }); return r.end("<h1>We are having a problem</h1>"); }
    const f = path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/^\/$/, "/index.html")); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end("not found"); }
    let b = fs.readFileSync(f); if (/index\.html$/.test(f)) b = b.toString().replace("<head>", "<head><script>window.__build = " + S.build + ";</script>"); if (/sw\.js$/.test(f)) b = b.toString().replace(/const CACHE = "[^"]*"/, 'const CACHE = "margin-badrun-v' + S.build + '"');
    r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream", "cache-control": "no-cache" }); r.end(b); });
  await new Promise(r => srv.listen(0, "127.0.0.1", r)); S.url = "http://127.0.0.1:" + srv.address().port + "/index.html"; S.close = () => { srv.closeAllConnections(); srv.close(); }; servers.push(S);
  /* a device on which the service worker does its work */
  S.device = async name => { const d = await device(name, { url: S.url }), w = d.tabs[0]; await w.cdp.send("Network.setBypassServiceWorker", { bypass: false }); await w.cdp.send("Network.setCacheDisabled", { cacheDisabled: false });
    d.go = async (hash = "", ms = 20000) => { const t = Date.now(); await d.ev("window.__old = true").catch(() => {}); w.cdp.send("Page.navigate", { url: S.url + "?t=" + t + hash }).catch(() => {}); await until(() => d.ev(`!window.__old && document.readyState === "complete" && typeof MarginCore === "object" && !!MarginCore.deviceId() && typeof MarginReloadSafe === "function"`), ms); return Date.now() - t; };
    await d.go(); await until(() => d.ev("!!navigator.serviceWorker.controller"), 15000); await sleep(1500); await d.go(); return d; };
  return S;
}
async function update() {
  const S = await pages4(), D = await S.device("tablet"), p = await book(D, "Update", 6);
  const came = n => until(() => D.ev(`window.__build === ${n} && document.readyState === "complete" && typeof MarginCore === "object" && !!MarginCore.deviceId() && !!document.getElementById("body").dataset.noteId`), 20000);
  const build = () => D.ev("window.__build"), release = async () => { S.build++; await D.ev(`navigator.serviceWorker.getRegistration().then(r => r.update()).then(() => true, () => true)`); await until(() => D.ev(`caches.keys().then(k => k.includes("margin-badrun-v${S.build}") && k.length === 1)`), 15000); await sleep(500); };
  const open = async i => { await D.open(p.nb, p.ids[i]); await D.ev(`document.getElementById("notice").hidden = true`); };
  const touch = () => D.ev(`window.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))`);
  /* he has not touched anything for a while, by the app's own clock */
  const later = ms => D.ev(`window.__skew += ${ms}`);
  T.eq("(setup) the app comes from its service worker", await D.ev("!!navigator.serviceWorker.controller") && await build() === 1);

  T.head("it arrives while a recording runs and nobody touches anything:"); await open(0); await D.ev(`document.getElementById("recBtn").click()`); await until(() => D.ev(`document.body.classList.contains("recording")`)); await sleep(4500); await release(); await later(30000); await sleep(4500);
  T.eq("the recording goes on, no reload", await build() === 1 && await D.ev(`document.body.classList.contains("recording")`)); T.eq("he sees that a newer version is there", /newer version/.test(await notice(D)), await notice(D)); await shot(D, "update-rec");
  await D.ev(`document.getElementById("noticeOk").click()`); await sleep(900); T.eq("its button does not stop the recording, and says when the new one comes", await build() === 1 && await D.ev(`document.body.classList.contains("recording")`) && /recording/.test(await notice(D)) && /\[OK\]/.test(await notice(D)) && !/lose/.test(await notice(D)), await notice(D));
  await D.ev(`document.getElementById("recBtn").click()`); await later(30000); T.eq("stopped, and left alone: the new version comes by itself", await came(2), await build());
  const au = await D.call(async function (id) { return (await MarginCore.audioFor(id)).map(a => [a.dur, a.blob.size]); }, p.ids[0]); T.eq("the recording is whole, on its page, and that page is open", au.length === 1 && au[0][0] > 8 && (await D.ev("location.hash")).includes(p.ids[0]), au);

  T.head("while he types with the pen into the keyboard (no key, no touch, only letters that arrive):"); await until(() => D.ev("!!navigator.serviceWorker.controller")); await D.go("#/nb/" + p.nb + "/note/" + p.ids[1]); await open(1); await D.caret("line 3 the quick brown fox"); await touch(); await release();
  await D.type(" quite", 60); for (let i = 0; i < 9; i++) { await later(4000); await D.type("abcdefghi"[i], 0); await sleep(1100); }
  await sleep(1000); T.eq("no reload between two letters, although no finger touched the page for half a minute", await build() === 2, await build()); if (await build() === 2) T.eq("and the caret is where it was", /quiteabcdefghi$/.test((await D.where() || {}).before || ""), await D.where());
  await later(30000); T.eq("left alone it comes, with every letter saved", await came(3) && await has(D, p.ids[1], "quiteabcdefghi"), [await build(), (await D.note(p.ids[1])).html.slice(60, 200)]);

  T.head("in the middle of one long stroke:"); await until(() => D.ev("!!navigator.serviceWorker.controller")); await open(2); await D.approach(); const g = await D.call(function () { const r = document.getElementById("paper").getBoundingClientRect(); return { x: r.left + 180, y: r.top + 300 }; }), pts = line(g.x, g.y, g.x + 260, g.y + 30, 24);
  const pen = (type, i, b) => D.cdp.send("Input.dispatchMouseEvent", { type, x: pts[i][0], y: pts[i][1], button: "left", buttons: b, clickCount: 1, pointerType: "pen", force: .6 });
  await pen("mousePressed", 0, 1); for (let i = 1; i < 10; i++) await pen("mouseMoved", i, 1); await release(); await later(30000); for (let i = 10; i < 20; i++) { await pen("mouseMoved", i, 1); await sleep(200); }
  T.eq("nothing happens under the pen", await build() === 3); for (let i = 20; i < 25; i++) await pen("mouseMoved", i, 1); await pen("mouseReleased", 24, 0); await later(30000);
  T.eq("lifted and left alone: the new version, and the whole stroke is on the page", await came(4) && await D.call(async function (id) { const a = await MarginCore.getPageInk(id), s = a && a.strokes; if (!s || s.length !== 1) return false; const p = s[0].pts; return p[p.length - 3] - p[0] > 100; }, p.ids[2]), await build());

  T.head("with a window open in which he has typed something:"); await until(() => D.ev("!!navigator.serviceWorker.controller")); await open(3); await D.ev(`document.getElementById("addNotebook").click()`); await sleep(500); await touch(); const typed = await D.call(function () { const i = document.querySelector("dialog[open] input[type=text], dialog[open] input:not([type])"); if (!i) return null; i.focus(); i.value = "Half a name"; i.dispatchEvent(new Event("input", { bubbles: true })); return i.id; });
  await release(); await later(40000); await sleep(4500); T.eq("it waits: what he typed there is still there (" + typed + ")", !!typed && await build() === 4 && await D.ev(`(document.getElementById("${typed}") || {}).value`) === "Half a name", [await build(), typed]);
  await D.ev(`document.querySelector("dialog[open]") && document.querySelector("dialog[open]").close()`); await later(30000); T.eq("the window closed: then it comes", await came(5), await build());

  T.head("the app is put away the moment after he wrote on a working sheet:"); await until(() => D.ev("!!navigator.serviceWorker.controller")); await open(4); await D.ev(`document.getElementById("pracBtn").click()`); await sleep(1500); await touch(); await release(); await touch();
  await D.call(function () { const t = document.getElementById("pracText"); t.setAttribute("contenteditable", "true"); t.focus(); getSelection().selectAllChildren(t); getSelection().collapseToEnd(); }); await D.type("ONTHESHEET", 0);
  await D.ev(`(function(){ Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); })()`);
  T.eq("the new version comes while he is away, and the words are on the sheet", await came(6) && (await D.find("ONTHESHEET")).some(k => /^notes/.test(k)), [await build(), await D.find("ONTHESHEET")]);

  T.head("an important sentence stands there when the update arrives:"); await until(() => D.ev("!!navigator.serviceWorker.controller")); await open(5); await D.ev(`(function(){ document.getElementById("noticeText").textContent = "Something he has to read."; document.getElementById("notice").hidden = false; })()`); await touch(); await release();
  T.eq("it is not wiped away by the news of the update", /has to read/.test(await notice(D)), await notice(D)); await D.ev(`document.getElementById("noticeOk").click()`); await sleep(300);
  T.eq("and its OK is an OK", await build() === 6); await touch();
  T.eq("put away: then he is told", await until(async () => /newer version/.test(await notice(D)), 9000), await notice(D)); await D.caret("line 3 the quick brown fox"); await D.type(" JUSTTYPED", 0); await D.ev(`document.getElementById("noticeOk").click()`);
  T.eq("Reload pressed right after typing: the new version, with the words", await came(7) && await has(D, p.ids[5], "JUSTTYPED"), [await build(), await has(D, p.ids[5], "JUSTTYPED")]);
  T.eq("no errors", !D.errors.length, D.errors.slice(0, 4)); await D.close(); S.close();
}

/* ================= a week without any net ================= */
async function offline() {
  const S = await pages4(), sync = await startSyncServer({ workerPath: fileURLToPath(new URL("../sync-server/worker.js", import.meta.url)) }), D = await S.device("tablet"), DAY = 864e5;
  const p = await book(D, "Away", 4), Q = await book(D, "Thrown", 2, 3);
  await D.call(async function (u) { await MarginCore.setMeta("syncUrl", u); await MarginCore.setMeta("syncKey", "test-key"); }, sync.url); await D.go("#/nb/" + p.nb + "/note/" + p.ids[0]); const chip = () => D.ev(`document.getElementById("syncChip").getAttribute("data-state")`);
  T.eq("(setup) the last evening at home: everything is copied", await until(async () => await chip() === "ok", 20000), await chip());
  await D.call(async function (id) { await MarginCore.deleteNote(id); }, Q.ids[1]); await sleep(2500);
  const net = async on => { S.mode = on ? "ok" : "down"; for (const w of D.tabs) await w.cdp.send("Network.emulateNetworkConditions", { offline: !on, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); };
  const wall = () => D.ev(`!document.getElementById("blockWall").hidden`), bar = () => D.ev(`document.getElementById("backupBar").hidden ? "" : document.getElementById("backupText").textContent`);
  const day = async (n, hash = "#/nb/" + p.nb + "/note/" + p.ids[n % 4]) => { await D.setSkew(n * DAY); return D.go(hash); };
  await D.cdp.send("Browser.setDownloadBehavior", { behavior: "deny" }).catch(() => {});

  await net(false); const said = [], asked = [], slow = [], lost = [];
  for (let n = 1; n <= 7; n++) {
    slow.push(await day(n)); await until(() => D.ev(`!!document.getElementById("body").dataset.noteId`)); await sleep(1800); if (await wall() || await notice(D)) said.push([n, await wall(), await notice(D)]);
    asked.push(await bar()); if (n === 2) await shot(D, "week-day2"); await D.ev(n === 4 ? `document.getElementById("backupNow").click()` : `document.getElementById("backupLater").click()`);
    await D.caret("line 3 the quick brown fox"); await D.type(" DAY" + n + "WORD", 0); await D.approach(); const g = await D.call(function () { const r = document.getElementById("paper").getBoundingClientRect(); return { x: r.left + 180, y: r.top + 60 }; }); await D.pen(line(g.x, g.y + 300 + n * 20, g.x + 150, g.y + 310 + n * 20, 8)); await sleep(1800);
    for (let k = 1; k <= n; k++) if (!(await has(D, p.ids[k % 4], "DAY" + k + "WORD"))) lost.push([n, k]); if (await notice(D)) said.push([n, "later", await notice(D)]);
  }
  T.head("the app opened on seven days in a row, with no net at all:"); T.eq("it opened every day, in " + slow.map(x => (x / 1000).toFixed(1)).join(", ") + " s", slow.every(x => x < 15000), slow);
  T.eq("every word of every day is there", !lost.length, lost); T.eq("and every stroke", (await Promise.all(p.ids.map(async id => ((await D.ink(id)) || { n: 0 }).n))).join() === "1,2,2,2", await Promise.all(p.ids.map(id => D.ink(id))));
  T.eq("no message about an error, on any day", !said.length, said); T.eq("on the first day the server still has everything of yesterday: nothing is asked (b256); then the reminder of a backup comes once a day, and Later sends it away until tomorrow", asked.every((x, i) => i === 0 ? !x : i === 3 || /backup/.test(x)), asked); console.log("  " + JSON.stringify(asked));
  T.eq("the backup he made on the fourth day counts, and is spoken of in days", /1 day since/.test(asked[4]) && /2 days since/.test(asked[5]) , asked);
  T.eq("the sign for the copy says that there is no net, not that something is broken", /no internet/i.test(await D.ev(`document.getElementById("syncWord").textContent + document.getElementById("syncChip").title`)), await D.ev(`document.getElementById("syncWord").textContent + document.getElementById("syncChip").title`));
  await day(12); await sleep(1800); T.eq("after another week without one: the sentence is still a sentence", /8 days since your last backup/.test(await bar()), await bar());
  T.eq("the page thrown away before the week is still in Recently deleted", (await D.call(async function () { return (await MarginCore.trash()).map(x => x.id); })).includes(Q.ids[1]));
  const aside = await D.call(async function () { const out = []; for (const u of ["news.json", "pdf.min.js", "pdf.worker.min.js", "sync-client.js"]) try { const r = await fetch(u), t = await r.text(); out.push(r.ok && t.length > 100 && !/^\s*<!doctype/i.test(t)); } catch (e) { out.push(String(e)); } return out; }); T.eq("the news and the reader for PDFs are there without a net", aside.every(x => x === true), aside);

  T.head("for one start the clock of the tablet is two months ahead, then it is right again:");
  await day(75); await sleep(2500); await D.ev(`document.getElementById("backupLater").click()`); await sleep(300); await day(13); await sleep(2500);
  T.eq("Recently deleted has not been emptied for that", (await D.call(async function () { return (await MarginCore.trash()).map(x => x.id); })).includes(Q.ids[1])); await day(14); await sleep(2500);
  T.eq("and the reminder of a backup has not gone silent for two months", /backup/.test(await bar()), await bar());

  T.head("a net that is none (connected, and nobody answers):"); S.mode = "silent"; await D.cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); let ms = await D.go("#/nb/" + p.nb + "/note/" + p.ids[1], 40000);
  T.eq("the app opens all the same, in " + (ms / 1000).toFixed(1) + " s", ms < 14000 && await has(D, p.ids[1], "DAY1WORD"), ms);
  T.head("the web server is ill for a moment, and then there is no net:"); S.mode = "ill"; ms = await D.go("#/nb/" + p.nb + "/note/" + p.ids[1], 12000); T.eq("the app opens, not the server's page", await D.ev(`typeof MarginCore === "object"`)); await net(false); await D.go("#/nb/" + p.nb + "/note/" + p.ids[1], 12000); T.eq("and the next time as well", await D.ev(`typeof MarginCore === "object"`));

  T.head("home again:"); await net(true); await D.setSkew(14 * DAY); await D.go("#/nb/" + p.nb + "/note/" + p.ids[0]); T.eq("the whole week goes to the server by itself", await until(() => [1, 2, 3, 4, 5, 6, 7].every(n => sync.db.prepare("SELECT COUNT(*) AS n FROM records WHERE body LIKE ?").get("%DAY" + n + "WORD%").n > 0), 40000));
  T.eq("and it says so", await until(async () => await chip() === "ok", 15000), await chip()); T.eq("no errors", !D.errors.length, D.errors.slice(0, 4)); await D.close(); S.close(); await sync.close();
}

try {
  for (const [k, f] of Object.entries({ windows, mic, update, offline })) if (want(k)) { try { await f(); } catch (e) { T.eq(k + ": the section ran to its end", false, e.stack || String(e)); } }
} finally { for (const d of devs) try { await d.close(); } catch (e) {} for (const s of servers) try { s.close(); } catch (e) {} T.done(); process.exit(process.exitCode || 0); }
