/* The same page on the tablet and on the laptop (MG-04).

   What he reported and what the audit of 25 Dec found: a page that is open on
   both devices was not refreshed when the other one's change arrived, and the
   next edit saved over the other's typing; and two devices that each drew first
   on a page left two handwriting records, of which only one was shown.

   Two real browsers' worth of storage, the real sync server code between them
   (tests/_twodev.mjs, tests/_syncserver.mjs). Every check looks at what he
   would see on the glass and at what is stored, on both.
   Run: node tests/browser-run.mjs twodevices */
import { fileURLToPath } from "node:url";
import { sleep, kit, line } from "./_browser.mjs";
import { openDevice } from "./_twodev.mjs";
import { startSyncServer } from "./_syncserver.mjs";

const T = kit();
const only = (process.env.TWODEV_ONLY || "").split(",").filter(Boolean);
const want = k => !only.length || only.includes(k);
/* MARGIN_SYNCSRV=<folder> tries another server, e.g. the one that is deployed now */
const srv = await startSyncServer({ workerPath: process.env.MARGIN_SYNCSRV ? process.env.MARGIN_SYNCSRV + "/worker.js" : fileURLToPath(new URL("../sync-server/worker.js", import.meta.url)) });
let A, B;
/* bring both up to date with each other, however many rounds it takes */
const settle = async (rounds = 3) => { for (let i = 0; i < rounds; i++){ await A.sync(); await B.sync(); } await A.sync(); await sleep(250); };
const apart = async on => { await A.offline(on); await B.offline(on); await sleep(60); };
const page = async (title, lines = 40) => {
  const r = await A.call(async function(title, lines){ const C = MarginCore;
    const nb = await C.createNotebook(title, "blue"); const n = (await C.notesIn(nb.id))[0];
    let h = ""; for (let i = 1; i <= lines; i++) h += "<p>line " + i + " the quick brown fox</p>";
    await C.saveNote(n.id, { html: h }); return { nb: nb.id, n: n.id }; }, title, lines);
  await settle(1);
  await A.open(r.nb, r.n); await B.open(r.nb, r.n);
  return r;
};
const has = async (dev, id, words) => { const n = await dev.note(id); return !!n && n.html.indexOf(words) >= 0; };
const sees = async (dev, words) => (await dev.bodyText()).replace(/\u00a0/g, " ").indexOf(words) >= 0;

try {
  A = await openDevice("tablet"); B = await openDevice("laptop");
  const high = await A.ev("innerHeight"), Y1 = Math.round(high * .5627), Y2 = Math.round(high * .6431), Y3 = Math.round(high * .7235);      /* where the pen comes down: on the glass sideways too */
  await A.syncOn(srv.url); await B.syncOn(srv.url); await settle(1);

  if (want("show")){
    T.head("the page is open on both; the laptop types; the tablet is not touched:");
    const p = await page("Show");
    await A.caret("line 20 the", "line 20 the"); const where0 = await A.where();
    await A.ev(`document.getElementById("paper").scrollTop += 420`); await sleep(500);
    const at0 = await A.lineAt("line 20 ");
    await B.caret("line 3 the quick brown fox"); await B.type(" LAPTOPWORDS"); await B.enter(); await B.type("a new line from the laptop");
    await sleep(900); await B.sync(); await A.sync(); await sleep(500);
    T.eq("the laptop's words are stored on the tablet", await has(A, p.n, "LAPTOPWORDS"));
    T.eq("and they are on the tablet's screen, without opening the page again", await sees(A, "LAPTOPWORDS") && await sees(A, "a new line from the laptop"));
    const at1 = await A.lineAt("line 20 "), where1 = await A.where();
    T.eq("the tablet's view did not move", at0.top != null && at1.top != null && Math.abs(at1.top - at0.top) <= 2, { before: at0, after: at1 });
    T.eq("the tablet's cursor is still in the same word", where0 && where1 && where0.before === where1.before && where0.after === where1.after, { where0, where1 });
    await A.type(" TABLETWORDS"); await sleep(900); await settle(1);
    for (const [d, n] of [[A, "tablet"], [B, "laptop"]])
      T.eq("then the tablet types too: " + n + " has both, stored and on screen", await has(d, p.n, "LAPTOPWORDS") && await has(d, p.n, "TABLETWORDS") && await sees(d, "LAPTOPWORDS") && await sees(d, "TABLETWORDS"));
    T.eq("and the tablet's words are where its cursor was", /line 20 the TABLETWORDS/.test((await A.note(p.n)).html.replace(/&nbsp;/g, " ")), (await A.note(p.n)).html.match(/<p>line 20.*?<\/p>/));
  }

  if (want("apart")){
    T.head("both type on the same page while apart, in different places:");
    const p = await page("Apart");
    await apart(true);
    await A.caret("line 5 the quick brown fox"); await A.type(" from the tablet"); await sleep(1000);
    await B.caret("line 30 the quick brown fox"); await B.type(" from the laptop"); await B.enter(); await B.type("one more laptop line"); await sleep(1000);
    await apart(false); await settle();
    for (const [d, n] of [[A, "tablet"], [B, "laptop"]]){
      T.eq(n + " has both pieces of writing", await has(d, p.n, "from the tablet") && await has(d, p.n, "from the laptop") && await has(d, p.n, "one more laptop line"));
      T.eq(n + " shows both pieces of writing", await sees(d, "from the tablet") && await sees(d, "one more laptop line"));
      T.eq(n + " has every line once", ((await d.note(p.n)).html.match(/line 17 /g) || []).length === 1 && ((await d.note(p.n)).html.match(/one more laptop line/g) || []).length === 1);
    }
    T.eq("both devices hold the same page", (await A.note(p.n)).html === (await B.note(p.n)).html);
  }

  if (want("para")){
    T.head("both add to the same paragraph while apart, at different ends:");
    const p = await page("Paragraph", 12);
    await apart(true);
    await A.caret("line 7 ", "line 7 "); await A.type("TABFRONT "); await sleep(1000);
    await B.caret("line 7 the quick brown fox"); await B.type(" LAPBACK"); await sleep(1000);
    await apart(false); await settle();
    for (const [d, n] of [[A, "tablet"], [B, "laptop"]]) T.eq(n + " has both ends", await has(d, p.n, "TABFRONT") && await has(d, p.n, "LAPBACK"), ((await d.note(p.n)).html.match(/<p>line 7.*?<\/p>/) || [])[0]);
  }

  if (want("clash")){
    T.head("both change the very same words while apart:");
    const p = await page("Clash", 12);
    await apart(true);
    const over = async (d, words) => { await d.call(function(){ var b = document.getElementById("body"), el = Array.prototype.filter.call(b.children, function(e){ return /line 4 /.test(e.textContent); })[0];
        b.setAttribute("contenteditable", "true"); b.focus(); var r = document.createRange(); r.selectNodeContents(el); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }); await d.type(words); await sleep(1000); };
    await over(A, "TABLETVERSION of line four"); await over(B, "LAPTOPVERSION of line four");
    await apart(false); await settle();
    T.eq("the newer one is on the page, on both", await has(A, p.n, "LAPTOPVERSION") && await has(B, p.n, "LAPTOPVERSION"));
    T.eq("both devices show the same page", (await A.bodyText()) === (await B.bodyText()));
    T.eq("the other version is still on the tablet", (await A.find("TABLETVERSION")).length > 0, await A.find("TABLETVERSION"));
    T.eq("and on the laptop", (await B.find("TABLETVERSION")).length > 0, await B.find("TABLETVERSION"));
  }

  if (want("race")){
    T.head("both send at the same moment, neither having seen the other:");
    const p = await page("Race", 30);
    await apart(true);
    await A.caret("line 5 the quick brown fox"); await A.type(" TABRACE"); await sleep(900);
    await B.caret("line 25 the quick brown fox"); await B.type(" LAPRACE"); await sleep(900);
    /* the tablet's fetch is answered before the laptop's push lands, and the
       other way round: hold both pulls back together, then let both push */
    srv.faults.delayMs = 700; await apart(false);
    await Promise.all([A.sync({ quiet: true }), B.sync({ quiet: true })]); srv.faults.delayMs = 0;
    await settle();
    for (const [d, n] of [[A, "tablet"], [B, "laptop"]]) T.eq(n + " has both", await has(d, p.n, "TABRACE") && await has(d, p.n, "LAPRACE"));
  }

  if (want("dirty")){
    T.head("the laptop's change arrives while the tablet is in the middle of a word:");
    const p = await page("Midword", 30);
    await B.caret("line 3 the quick brown fox"); await B.type(" LAPMID"); await sleep(900); await B.sync();
    await A.caret("line 20 the", "line 20 the"); await A.type(" half", 5); const s = A.sync({ quiet: true }); await A.type("word and on it goes", 25); await s; await sleep(1200); await settle(1);
    for (const [d, n] of [[A, "tablet"], [B, "laptop"]]) T.eq(n + " has the laptop's words and the whole of the tablet's sentence", await has(d, p.n, "LAPMID") && await has(d, p.n, "halfword and on it goes"), ((await d.note(p.n)).html.match(/<p>line 20.*?<\/p>/) || [])[0]);
  }

  if (want("ink")){
    T.head("both write with the pen on the open page:");
    const p = await page("Ink", 3);
    await A.approach(); await B.approach();
    await A.pen(line(200, Y1, 420, Y1)); await sleep(1100);
    await B.pen(line(200, Y2, 420, Y2)); await sleep(1100);
    await settle(2);
    for (const [d, n] of [[A, "tablet"], [B, "laptop"]]) T.eq(n + " shows both strokes without opening the page again", await d.inkOn(310, Y1) && await d.inkOn(310, Y2), [await d.inkOn(310, Y1), await d.inkOn(310, Y2)]);
    await A.pen(line(200, Y3, 420, Y3)); await sleep(1100); await settle(2);
    const ia = await A.ink(p.n), ib = await B.ink(p.n);
    T.eq("one more stroke on the tablet: three on both", ia && ib && ia.n === 3 && ib.n === 3, [ia && ia.n, ib && ib.n]);
  }

  if (want("tworows")){
    T.head("each device draws first on a page the other has not drawn on yet (two handwriting records):");
    const p = await page("Two records", 3);
    await A.home(); await B.home(); await apart(true);
    /* as a device on an older build did it: a record with a name of its own */
    const first = (d, tags) => d.call(async function(noteId, tags){ var C = MarginCore, db = await new Promise(function(res){ var r = indexedDB.open("margin"); r.onsuccess = function(){ res(r.result); }; });
      var now = Date.now(), ss = tags.map(function(tag, i){ var s = C.newStroke("pen", "ink", 3); s.tag = tag; s.pts = [100, 200 + 30 * i, .6, 200, 205 + 30 * i, .6, 300, 206 + 30 * i, .6]; return s; });
      var rec = { id: "ink_" + Math.random().toString(36).slice(2, 12), noteId: noteId, kind: "page", strokes: ss, removed: {}, restored: {}, h: 0, createdAt: now, lastEdited: now, deletedAt: null, editedOn: C.deviceId() };
      await new Promise(function(res, rej){ var tx = db.transaction(["assets"], "readwrite"); tx.objectStore("assets").put(rec); tx.oncomplete = res; tx.onerror = rej; }); db.close();
      await C.bumpNote(noteId); return ss.map(function(s){ return s.id; }); }, p.n, tags);
    const a = await first(A, ["t1", "t2", "t3"]), b = await first(B, ["l1", "l2"]);
    await A.reload(); await B.reload(); await apart(false); await settle();
    const ia = await A.ink(p.n), ib = await B.ink(p.n);
    T.eq("the tablet shows all five strokes", ia && ia.tags.join() === "l1,l2,t1,t2,t3", ia);
    T.eq("the laptop shows all five strokes", ib && ib.tags.join() === "l1,l2,t1,t2,t3", ib);
    const rows = await A.inkRows(p.n);
    T.eq("nothing was deleted: both records are still there", rows.length === 2 && rows.every(r => !r.deletedAt), rows);
    await A.open(p.nb, p.n); await A.approach(); await A.pen(line(200, Y2, 420, Y2)); await sleep(1100); await settle(2);
    const ib2 = await B.ink(p.n);
    T.eq("one more stroke on the tablet: six on the laptop", ib2 && ib2.n === 6, ib2);
    /* a stroke of the record that is not the first one is erased; it must stay erased */
    await A.call(async function(noteId, gone){ var C = MarginCore, k = await C.getPageInk(noteId); var rem = Object.assign({}, k.removed || {}); rem[gone] = Date.now();
      await C.saveAsset(k.id, { strokes: k.strokes.filter(function(s){ return s.id !== gone; }), removed: rem }); await C.bumpNote(noteId); }, p.n, b[0]);
    await settle(2); await A.reload(); await B.reload();
    const ia3 = await A.ink(p.n), ib3 = await B.ink(p.n);
    T.eq("a stroke rubbed out stays rubbed out, on both", ia3.n === 5 && ib3.n === 5 && !ia3.ids.includes(b[0]) && !ib3.ids.includes(b[0]), [ia3.tags, ib3.tags]);
  }

  if (want("star")){
    T.head("a small change on one device, typing on the other:");
    const p = await page("Star", 12); await B.home();
    await apart(true);
    await A.caret("line 6 the quick brown fox"); await A.type(" TYPEDHERE"); await sleep(1000);
    await B.call(async function(id){ await MarginCore.saveNote(id, { starred: true }); }, p.n); await sleep(200);
    await apart(false); await settle();
    for (const [d, n] of [[A, "tablet"], [B, "laptop"]]){ const r = await d.note(p.n); T.eq(n + " has the typing and the star", r.html.indexOf("TYPEDHERE") >= 0 && !!r.starred, { typed: r.html.indexOf("TYPEDHERE") >= 0, star: r.starred }); }
  }

  if (want("lasso")){
    T.head("handwriting that was moved or recoloured on one device:");
    const p = await page("Moved", 3); await A.home(); await B.home();
    const ids = await A.addStrokes(p.n, ["m1", "m2"]); await settle(1);
    await A.call(async function(noteId, id){ var C = MarginCore, k = await C.getPageInk(noteId); var ss = k.strokes.map(function(s){ s = Object.assign({}, s); if (s.id === id){ s.pts = s.pts.map(function(v, i){ return i % 3 === 1 ? v + 300 : v; }); s.colour = "red"; } return s; });
      await C.saveAsset(k.id, { strokes: ss }); await C.bumpNote(noteId); }, p.n, ids[0]);
    await settle(1);
    const got = await B.call(async function(noteId, id){ var k = await MarginCore.getPageInk(noteId), s = k.strokes.filter(function(x){ return x.id === id; })[0]; return s && { y: s.pts[1], colour: s.colour, n: k.strokes.length }; }, p.n, ids[0]);
    T.eq("the move and the colour arrive on the laptop", got && got.y === 500 && got.colour === "red" && got.n === 2, got);
  }

  if (want("delete")){
    T.head("the tablet deletes a page the laptop is still writing on:");
    const p = await page("Deleted", 6); await A.home(); await B.home();
    await A.addStrokes(p.n, ["d1", "d2"]); await settle(1);
    await apart(true);
    await B.call(async function(id){ var n = await MarginCore.getNote(id); await MarginCore.saveNote(id, { html: n.html + "<p>WRITTENAFTER</p>" }); }, p.n); await sleep(50);
    await A.call(async function(id){ await MarginCore.deleteNote(id); }, p.n);
    await apart(false); await settle();
    for (const [d, n] of [[A, "tablet"], [B, "laptop"]]){ const r = await d.note(p.n), k = await d.ink(p.n);
      T.eq(n + ": the page the laptop wrote on is kept, with its handwriting", r && !r.deletedAt && r.html.indexOf("WRITTENAFTER") >= 0 && k && k.n === 2, { deleted: r && r.deletedAt, ink: k && k.n }); }
  }

  if (want("undo")){
    T.head("Undo on a page the laptop changed while it was closed on the tablet:");
    const p = await page("Undo", 12), undo = async d => { await d.key("z", "KeyZ", 90, 2); await sleep(900); };
    const q = await A.call(async function(nb){ const C = MarginCore, s = (await C.sectionsIn(nb))[0]; return (await C.createNote(nb, "S1P2", s.id)).id; }, p.nb);
    await A.caret("line 4 the quick brown fox"); await A.type(" MORNING"); await sleep(900); await settle(1); await A.open(p.nb, q);
    await B.caret("line 9 the quick brown fox"); await B.enter(); await B.type("a whole paragraph from the laptop"); await sleep(900); await B.flush(); await settle(1);
    await A.open(p.nb, p.n, 900); T.eq("the tablet shows the laptop's paragraph", await sees(A, "a whole paragraph from the laptop") && await sees(A, "MORNING"));
    await A.caret("line 2 the quick brown fox"); await A.type(" EVENING"); await sleep(900); await undo(A);
    T.eq("one Undo takes back only what was typed last", !await sees(A, "EVENING") && await sees(A, "a whole paragraph from the laptop") && await sees(A, "MORNING"), (await A.bodyText()).slice(0, 400));
    await undo(A); T.eq("the next one takes back the morning's word, and still not the laptop's paragraph", !await sees(A, "MORNING") && await sees(A, "a whole paragraph from the laptop"), (await A.bodyText()).slice(0, 400));
    await settle(); for (const [d, n] of [[A, "tablet"], [B, "laptop"]]) T.eq(n + " still has the paragraph in storage", await has(d, p.n, "a whole paragraph from the laptop") && !await has(d, p.n, "MORNING"));
  }

  if (want("drawn")){
    T.head("deleted on the laptop while the pen writes on it on the tablet:");
    const p = await page("Drawn", 4); await apart(true);
    await A.approach(); await A.pen(line(200, 420, 420, 440, 24)); await sleep(900);
    await B.call(async function(id){ await MarginCore.deleteNote(id); }, p.n); await apart(false); await settle();
    for (const [d, n] of [[A, "tablet"], [B, "laptop"]]){ const r = await d.note(p.n), k = await d.ink(p.n); T.eq(n + ": the page stays, with what was written", r && !r.deletedAt && k && k.n === 1, { deleted: r && r.deletedAt, ink: k && k.n }); }
  }

  if (want("longer")){
    T.head("a page made longer on the tablet, and written on below its old foot:");
    const p = await page("Longer", 4), H = d => d.ev(`document.getElementById("body").offsetHeight`), before = [await H(A), await H(B)];
    const foot = d => d.call(function(up){ const P = document.getElementById("paper"), b = document.getElementById("body"); P.scrollTop += b.getBoundingClientRect().bottom - P.getBoundingClientRect().bottom + 30; const r = b.getBoundingClientRect(); return [r.left + r.width * .5, r.bottom - 60]; });
    await foot(A); await sleep(900); const at = await foot(A); await sleep(500); await A.approach(); await A.pen([at]); await sleep(40); await A.pen([at]); await sleep(500);
    await A.ev(`(function(){ const b = [...document.querySelectorAll("#nibPal .nkb")].filter(x => /^Make this page half/.test(x.title))[0]; if (b) b.click(); })()`); await sleep(900);      /* (b246: near the foot the window at the nib has a button for it) */
    const grown = await H(A); T.eq("two taps at the foot, and the button there, make it longer on the tablet", grown > before[0] + 500, [before, grown]);
    const deep = await A.call(function(){ const P = document.getElementById("paper"), b = document.getElementById("body"), z = b.getBoundingClientRect().width / b.offsetWidth; P.scrollTop += b.getBoundingClientRect().top + 1750 * z - P.getBoundingClientRect().top - P.clientHeight * .5; const r = b.getBoundingClientRect(); return [r.left + r.width * .3, r.top + 1750 * z]; }); await sleep(900);
    await A.pen(line(deep[0], deep[1], deep[0] + 160, deep[1] + 10, 20)); await sleep(900); await settle();
    const seen = await B.call(async function(id){ const S = await MarginCore.getPageInk(id); let y = 0; ((S && S.strokes) || []).forEach(s => { for (let i = 1; i < s.pts.length; i += 3) y = Math.max(y, s.pts[i]); }); return { low: Math.round(y), high: document.getElementById("body").offsetHeight }; }, p.n);
    T.eq("on the laptop the page is as long, and what was written there can be seen", seen.low > before[1] && seen.high === grown, { seen, grown, before });
    await B.reload(); await B.open(p.nb, p.n, 900); T.eq("and after a restart too", (await H(B)) === grown, await H(B));
  }

  if (want("sheet")){
    T.head("the same working sheet open on both:");
    const p = await page("Sheet", 6);
    const open = async d => { await d.ev(`document.getElementById("pracBtn").click()`); await d.wait(`document.getElementById("pracSheet").hidden === false && !!document.getElementById("pracText")`, "sheet open"); await sleep(900); };
    const type = async (d, w) => { await d.call(function(){ var t = document.getElementById("pracText"); t.setAttribute("contenteditable", "true"); t.focus(); var s = getSelection(); s.selectAllChildren(t); s.collapseToEnd(); }); await d.type(w); await sleep(1200); };
    const text = d => d.ev(`document.getElementById("pracText").innerText.replace(/\u00a0/g, " ")`);
    await open(A); await type(A, "first line of the sheet"); await settle(1);
    const work = await A.call(async function(id){ return (await MarginCore.allNotes()).filter(function(n){ return n.worksFor === id; }).map(function(n){ return n.id; }); }, p.n);
    await open(B); T.eq("the laptop opens the sheet the tablet made, not a second one", (await text(B)).indexOf("first line of the sheet") >= 0 && (await B.call(async function(id){ return (await MarginCore.allNotes()).filter(function(n){ return n.worksFor === id; }).length; }, p.n)) === 1, [work, await text(B)]);
    await type(B, " LAPSHEET"); await B.sync(); await A.sync(); await sleep(700);
    T.eq("typed on the laptop's sheet, it is on the tablet's open sheet", (await text(A)).indexOf("LAPSHEET") >= 0, await text(A));
    await type(A, " TABSHEET"); await settle(2);
    for (const [d, n] of [[A, "tablet"], [B, "laptop"]]) T.eq(n + " has both, on the sheet and in storage", (await text(d)).indexOf("LAPSHEET") >= 0 && (await text(d)).indexOf("TABSHEET") >= 0 && await has(d, work[0], "LAPSHEET") && await has(d, work[0], "TABSHEET"), await text(d));
    await A.addStrokes(work[0], ["sheetink"]); await settle(1);
    T.eq("a stroke drawn on it arrives", (await B.ink(work[0]) || {}).n === 1);
    for (const d of [A, B]) await d.ev(`document.getElementById("pracBtn").click()`);
    await sleep(600); await settle(1); T.eq("closing the sheet on both takes nothing away", (await A.ink(work[0]) || {}).n === 1 && await has(A, work[0], "LAPSHEET") && await has(B, work[0], "TABSHEET"));
  }

  T.eq("no errors in either window", !A.errors.length && !B.errors.length, [A.errors.slice(0, 3), B.errors.slice(0, 3)]);
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { if (A) await A.close(); if (B) await B.close(); await srv.close(); T.done(); process.exit(process.exitCode || 0); }
