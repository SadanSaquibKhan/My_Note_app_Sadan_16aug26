/* What he wrote is kept (the big reading, helper 05). Every head fails on b246.

   1. A star tapped, and the page turned before that small write was done: the next save put the words of the
      page on the screen into the record of the page that had been starred.
   2. Handwriting made while a page's own handwriting is still on its way: lost when a stroke was held to a clean
      shape in that moment, and lost when the page was turned before it had arrived.
   3. A sheet whose storage refuses: "tried again by itself" was said, and nothing was tried again.

   Storage is slowed, or refuses, on purpose. Run: node tests/all.mjs big-05   (ONLY=star|early|sheet for one head) */
import { openTab, makeFixture, openNote, paperBox, penStroke, line, call, ev, sleep, waitFor, kit } from "./_browser.mjs";
const T = kit(), only = process.env.ONLY || "", want = k => !only || only === k;
const tab = await openTab({ width: 876, height: 1300, dpr: 1 }), cdp = tab.cdp;
const click = id => ev(cdp, `document.getElementById(${JSON.stringify(id)}).click()`);
const go = async (fx, id) => { await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${id}"`); await waitFor(cdp, `document.getElementById("body").dataset.noteId === ${JSON.stringify(id)}`, "the page"); };
const htmlOf = id => call(cdp, async id => (await MarginCore.getNote(id)).html || "", id);
const inkN = id => call(cdp, async id => { const C = MarginCore, a = await (C.__ink0 || C.getPageInk)(id); return a ? (a.strokes || []).length : 0; }, id);
const slowInk = (id, ms) => call(cdp, function(slow, ms){ const C = MarginCore; C.__ink0 = C.__ink0 || C.getPageInk;
  C.getPageInk = function(id, o){ return id === slow ? new Promise(r => setTimeout(r, ms)).then(() => C.__ink0(id, o)) : C.__ink0(id, o); }; }, id, ms);
const typeAtEnd = async (host, text) => {
  await call(cdp, function(host){ const b = document.getElementById(host); b.setAttribute("contenteditable", "true"); b.focus(); const r = document.createRange(); r.selectNodeContents(b.lastElementChild || b); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }, host);
  await cdp.send("Input.insertText", { text }); };
try {
  const fx = await makeFixture(cdp, { pages: 14, lines: 12 }), P = fx.pages;

  if (want("star")){
    T.head("the star, and the page turned while it is being saved:");
    await openNote(cdp, fx, 0, { immerse: false });
    await call(cdp, function(){ const C = MarginCore, was = C.saveNote; C.saveNote = function(id, patch){ const a = arguments; return patch && "starred" in patch ? new Promise(r => setTimeout(r, 1200)).then(() => was.apply(C, a)) : was.apply(C, a); }; });
    await click("starBtn");
    await go(fx, P[1].id); await sleep(2000);
    await typeAtEnd("body", " ONPAGETWO"); await sleep(2500);
    const one = await htmlOf(P[0].id), two = await htmlOf(P[1].id);
    T.eq("page 1 still has its own words", one.includes("P1 L3") && !one.includes("P2 L3"), one.slice(0, 120));
    T.eq("what was typed on page 2 is on page 2, and only there", two.includes("ONPAGETWO") && !one.includes("ONPAGETWO"));
    T.eq("and the star is on page 1", await call(cdp, async (a, b) => !!(await MarginCore.getNote(a)).starred && !(await MarginCore.getNote(b)).starred, P[0].id, P[1].id));
  }

  if (want("early")){
    T.head("a clean shape and a line more, while the page's handwriting is still on its way:");
    await openNote(cdp, fx, 0);
    const g = await paperBox(cdp), cx = Math.round(g.l + g.w / 2);
    const had = await inkN(P[3].id);
    await slowInk(P[3].id, 3500);
    await go(fx, P[3].id); await sleep(100);
    const l = line(cx - 120, g.t + 500, cx + 120, g.t + 506, 14), end = l[l.length - 1];
    await penStroke(cdp, l.concat(Array.from({ length: 45 }, (_, i) => [end[0] + (i % 2), end[1]])), { stepMs: 16 });      /* and rests there */
    await penStroke(cdp, line(cx - 100, g.t + 600, cx + 100, g.t + 640, 10));
    T.eq("(setup) the handwriting has not arrived yet", await ev(cdp, `MarginDiag.ink().loading`));
    await sleep(6000);
    const now = await inkN(P[3].id);
    T.eq("both are in storage, with all that was there", now === had + 2, [had, now]);

    /* a page far away: the neighbours are read ahead, and then nothing is on its way */
    T.head("written on a page, and the page turned before its handwriting has arrived:");
    const had5 = await inkN(P[11].id);
    await slowInk(P[11].id, 2500);
    await go(fx, P[11].id); await sleep(100);
    await penStroke(cdp, line(cx - 100, g.t + 500, cx + 100, g.t + 520, 10));
    T.eq("(setup) the handwriting has not arrived yet", await ev(cdp, `MarginDiag.ink().loading`));
    await go(fx, P[0].id); await sleep(4500);
    const now5 = await inkN(P[11].id);
    T.eq("the stroke is in storage, with all that was there", now5 === had5 + 1, [had5, now5]);
    await go(fx, P[11].id); await sleep(3500);
    const shown = await ev(cdp, `MarginDiag.ink().ids`), k = Array.isArray(shown) ? shown.length : shown;
    T.eq("and the page shows it when he comes back", k === had5 + 1, [had5, k]);
    await call(cdp, function(){ const C = MarginCore; if (C.__ink0) C.getPageInk = C.__ink0; });
  }

  if (want("sheet")){
    T.head("a sheet, and storage refuses for a while:");
    await openNote(cdp, fx, 2);
    await call(cdp, function(){ const C = MarginCore, a = C.savePractice, b = C.saveInk; window.__full = false;
      const no = () => { const e = new Error("full"); e.name = "QuotaExceededError"; return Promise.reject(e); };
      C.savePractice = function(){ return window.__full ? no() : a.apply(C, arguments); }; C.saveInk = function(){ return window.__full ? no() : b.apply(C, arguments); }; });
    const sheet = () => call(cdp, async function(p){ const l = await MarginCore.practicesFor(p), k = await MarginCore.workInk(l[0].id); return { n: (k.strokes || []).length, html: l[0].html || "" }; }, P[2].id);
    await click("pracBtn"); await sleep(1200);
    const b = await call(cdp, function(){ const r = document.getElementById("pracPaper").getBoundingClientRect(); return { l: r.left, t: r.top }; });
    await ev(cdp, `window.__full = true`);
    await penStroke(cdp, line(b.l + 100, b.t + 90, b.l + 220, b.t + 130, 8)); await sleep(1300);
    await click("pracClose"); await sleep(900);
    T.eq("(setup) storage did refuse it", (await sheet()).n === 0);
    await ev(cdp, `window.__full = false`); await sleep(6500);
    T.eq("the stroke is in storage once storage works again, though the sheet was closed", (await sheet()).n === 1, await sheet());

    await click("pracBtn"); await sleep(1200);
    await ev(cdp, `window.__full = true`);
    await typeAtEnd("pracText", "KEPTWORDS"); await sleep(7000);
    T.eq("(setup) storage did refuse the words", !(await sheet()).html.includes("KEPTWORDS"));
    await ev(cdp, `window.__full = false`); await sleep(7000);
    T.eq("typed words too, without typing anything more", (await sheet()).html.includes("KEPTWORDS"), await sheet());
    T.eq("and once only", (await sheet()).html.split("KEPTWORDS").length === 2);
    await ev(cdp, `window.__full = true`);
    await typeAtEnd("pracText", " MOREWORDS"); await sleep(100);
    await click("pracClose"); await sleep(6000);
    await ev(cdp, `window.__full = false`); await sleep(8000);
    const h = (await sheet()).html;
    T.eq("and words on a sheet that was closed meanwhile", h.includes("KEPTWORDS") && h.split("MOREWORDS").length === 2, h);
  }
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { T.done(); await tab.close(); }
