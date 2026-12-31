/* The line between two pages, the bar of a new section, and the two floating bars.

   His words, 27 Dec 2026: "the partition between pages i should be able to modify
   in settings that thickness ... by default, it should be thinner than current
   value. And same holds for working notes and short notes"; "this new section
   blue bar should stay and should not disappear"; the short-notes shortcut at the
   head of the next page looks "like written ... there is a sudden switch between
   these two views ... It should always look like the icon"; "there are two
   shortcut bars, and by default both of them should be visible ... sometimes when
   the build updates, one of the bar disappears"; "these full screen options should
   be on one bar".
   Run: node tests/browser-run.mjs joins */
import { openTab, makeFixture, openNote, touchDrag, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: 779, height: 1244, dpr: 1, bars: true });
const cdp = tab.cdp;
const click = id => call(cdp, function(id){ const e = document.getElementById(id); if (!e) return false; e.click(); return true; }, id);

let fx;
try {
  fx = await makeFixture(cdp, { pages: 6, lines: 10 });
  const P = fx.pages.map(p => p.id), at = async () => P.indexOf(await ev(cdp, `document.getElementById("body").dataset.noteId`)) + 1;
  const sum = await call(cdp, async function(nb, P){
    const C = MarginCore, s = await C.createSection(nb, "Optics");
    for (const id of P.slice(3)) await C.saveNote(id, { sectionId: s.id });
    const a = await C.createSummaryFor(P[4], null), b = await C.createSummaryFor(P[5], null), n = await C.getNote(P[4]);
    for (const r of [a, b]) await C.savePractice(r.id, { html: "<p>words</p>" });
    await C.saveNote(P[4], { html: '<p><span class="pracpin" contenteditable="false" data-kind="summary" data-pracid="' + a.id + '" data-name="Short note"></span></p>' + n.html });
    return a.id; }, fx.nbId, P);
  const box = await call(cdp, function(){ return { w: innerWidth, h: innerHeight }; });
  const X = Math.round(box.w / 2), Y = Math.round(box.h * .72);
  /* the lines on the screen: the one above the page in hand, and the one below it */
  const lines = () => call(cdp, function(){ const z = MarginDiag.zoom().z;
    return ["#prevPeek", "#pageEnd"].map(q => { const e = document.querySelector(q + " .pageend-line"), r = e.getBoundingClientRect(), box = document.querySelector(q);
      const blue = [...box.querySelectorAll(".pageend-line, .secjoinlab")].filter(x => x.offsetHeight && /new section/i.test(x.textContent));
      const b = blue[0] && blue[0].getBoundingClientRect();
      return { h: +(r.height / z).toFixed(1), top: Math.round(r.top), text: e.textContent.trim(), blue: b ? { text: blue[0].textContent.trim(), top: Math.round(b.top), foot: Math.round(b.bottom), h: +(b.height / z).toFixed(1) } : null }; }); });
  const chip = () => call(cdp, function(){ const e = [...document.querySelectorAll("#paper span.pracpin")].filter(e => e.offsetWidth)[0]; if (!e) return null;
    const z = MarginDiag.zoom().z, r = e.getBoundingClientRect(), c = getComputedStyle(e); return { where: e.closest("#body") ? "in hand" : "beside", look: [Math.round(r.width / z), Math.round(r.height / z), c.color, c.borderTopColor, c.backgroundColor, getComputedStyle(e, "::before").content, c.fontSize].join(" ") }; });
  const drag = async (dy, hold = 100) => { await touchDrag(cdp, { x: X, y0: Y, y1: Y + dy, steps: 8, stepMs: 12, hold }); await sleep(180); };
  const until = async (ok, dy) => { for (let k = 0; k < 60; k++){ if (await ok()) return true; await drag(dy); } return false; };

  T.head("the line between two pages:");
  await openNote(cdp, fx, 0); let l = await lines();
  T.eq("is thin by default: 12, it was 26", l[1].h === 12, l[1].h);
  T.eq("and still says which page comes next", l[1].text.length > 2, l[1].text);
  await openNote(cdp, fx, 1);
  const slide = v => call(cdp, function(v){ const s = document.getElementById("setJoinGap"); if (!s) return false; s.value = v; s.dispatchEvent(new Event("input", { bubbles: true })); return true; }, v);
  const head = () => call(cdp, function(){ return Math.round(document.querySelector("#paper .sheet").getBoundingClientRect().top) + 0; });      /* + 0: a -0 comes back from the browser as nothing */
  await ev(cdp, `document.getElementById("paper").scrollTop += 0`); const y0 = await head();
  const can = await slide(34); await sleep(300); l = await lines(); const y1 = await head();
  T.eq("Settings make it as thick as he likes, on both sides of a page", can && l[0].h === 34 && l[1].h === 34, l.map(x => x.h));
  T.eq("and the page in hand does not move while it changes", Math.abs(y1 - y0) <= 1, [y0, y1]);
  await slide(4); await sleep(300); l = await lines();
  T.eq("very thin, it carries no number", l[1].h === 4 && await call(cdp, function(){ return !document.querySelector("#pageEnd .pageend-line span").offsetWidth; }), l[1]);
  await sleep(700); await openNote(cdp, fx, 1); l = await lines();
  T.eq("the choice is kept", l[0].h === 4 && l[1].h === 4, l.map(x => x.h));
  await openNote(cdp, fx, 4); await click("sumBtn"); await sleep(1200);
  const sheetLine = () => call(cdp, function(){ const z = MarginDiag.sheet && document.querySelector(".pracjoin") ? parseFloat(document.getElementById("pracPaper").style.getPropertyValue("--z")) || 1 : 1; return [...document.querySelectorAll(".pracjoin")].map(e => +(e.getBoundingClientRect().height / z).toFixed(1)); });
  const s4 = await sheetLine(); await slide(12); await sleep(300); const s12 = await sheetLine();
  T.eq("the same line, and the same choice, between short notes and working pages", s4.length > 1 && s4.every(h => h === 4) && s12.every(h => h === 12), [s4, s12]);
  await click("pracClose"); await sleep(400);

  T.head("the blue bar of a new section:");
  await openNote(cdp, fx, 2); await until(async () => (await lines())[1].top < Y, -120); await sleep(400);
  const a = (await lines())[1];
  T.eq("stands between the two sections while the page above is in hand", !!a.blue && /optics/i.test(a.blue.text), a);
  await until(async () => (await at()) === 4, -70); await sleep(700);
  const b = (await lines())[0];
  T.eq("and is still there, the same, once the new section's page is in hand", !!b.blue && !!a.blue && b.blue.text === a.blue.text && b.blue.h === a.blue.h && b.blue.top > 0 && b.blue.top < box.h, [a.blue, b.blue]);
  T.eq("right above that page", !!b.blue && Math.abs(b.blue.foot - (await head())) < 6, [b.blue, await head()]);
  await until(async () => (await at()) === 3, 70); await sleep(700); const c = (await lines())[1];
  T.eq("going back up it stays too", !!c.blue && c.blue.top > 0 && c.blue.top < box.h, c.blue);

  T.head("the short-notes shortcut at the head of a page:");
  await openNote(cdp, fx, 3); await until(async () => (await lines())[1].top < Y - 60, -120); await sleep(400);
  const c1 = await chip(); await until(async () => (await at()) === 5, -70); await sleep(700); const c2 = await chip();
  T.eq("looks the same beside the page in hand as it does in hand", !!c1 && !!c2 && c1.where === "beside" && c2.where === "in hand" && c1.look === c2.look, [c1, c2]);

  T.head("the two floating bars:");
  const bars = () => call(cdp, function(){ return ["favBar", "jumpBar"].map(id => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return !e.hidden && r.width > 20 && r.left >= 0 && r.right <= innerWidth && r.top >= 0; }).join(); });
  T.eq("both are up on a device that never touched them", (await bars()) === "true,true", await bars());
  const clash = await call(cdp, function(){ const r = id => document.getElementById(id).getBoundingClientRect(), a = r("favBar"), b = r("edgeStack"), c = r("jumpBar"), hit = (p, q) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom; return [hit(a, b), hit(a, c), a.bottom <= innerHeight, Math.round(a.left), Math.round(a.top)]; });
  T.eq("neither lies on the other, on the three arrows, or off the screen", !clash[0] && !clash[1] && clash[2], clash);
  /* the settings of another device arrive, where both were put away */
  await call(cdp, async function(){ const C = MarginCore, c = await C.getMeta("cfg", null) || {}; await C.setMeta("cfg", Object.assign({}, c, { favBar: false, jumpBar: false, favMin: true, jumpMin: true, favPos: { x: 1800, y: 40 }, joinGap: 20 })); });
  await openNote(cdp, fx, 0); l = await lines();
  T.eq("and stay up when settings arrive from a device that put them away", (await bars()) === "true,true" && l[1].h === 20, [await bars(), l[1].h]);
  await click("favMini"); await sleep(400); await openNote(cdp, fx, 0);
  T.eq("put away by hand, a bar stays away on this device", (await bars()) === "false,true", await bars());
  await call(cdp, function(){ try { localStorage.removeItem("margin-bars"); } catch (e){} }); await openNote(cdp, fx, 0, { immerse: false }); await click("foldPanels"); await sleep(500);
  const full = await call(cdp, function(){ return [...document.querySelectorAll("#favBar button, #jumpBar button")].filter(b => b.offsetWidth && /full screen|only the page/i.test((b.title || "") + (b.getAttribute("aria-label") || ""))).map(b => b.parentNode.id + ":" + b.id); });
  T.eq("both ways to fill the screen are on the shortcuts bar, side by side, and on no other", full.join() === "jumpBar:jumpPage,jumpBar:jumpFull", full);
  await click("jumpPage"); await sleep(400); const on = await ev(cdp, `document.body.dataset.immerse`); await click("jumpPage"); await sleep(400);
  T.eq("\"only the page\" puts the bars away and brings them back", on === "1" && (await ev(cdp, `document.body.dataset.immerse`)) === "0", on);
  T.eq("no errors", (await ev(cdp, `(window.__errs || []).length`)) === 0, await ev(cdp, `window.__errs`));
} catch (e) { T.eq("the test itself ran", false, String(e && e.stack || e).slice(0, 400)); }
await tab.close();
T.done();
