/* His own pens are safe while he tries the ready sets (big reading, 10-2).
   "The pens you had before" held only the last thing: a second ready set tried after the first put the FIRST SET there, and his own pens were gone for good.
   Fails on b246. Runs like every browser suite: --port, MARGIN_CDP. */
import { openTab, makeFixture, openNote, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: +process.env.MARGIN_W || 876, height: +process.env.MARGIN_H || 1351, dpr: 1, bars: true }), cdp = tab.cdp;
const row = words => call(cdp, w => { document.querySelector(".m5add").click(); const b = [...document.querySelectorAll("#m5Menu .m5item")].find(x => x.textContent.indexOf(w) === 0); if (b) b.click(); return !!b; }, words);
const pens = async () => { await sleep(300); return call(cdp, async () => JSON.stringify((await MarginCore.getMeta("presets", null)).map(p => [p.tool, p.colour, p.width]))); };
try {
  const fx = await makeFixture(cdp, { pages: 2, lines: 2 });
  await call(cdp, () => MarginCore.setMeta("presets", [{ tool: "pen", colour: "#123456", width: 3.3 }, { tool: "marker", colour: "#abcdef", width: 5 }, { tool: "pencil", colour: "ink", width: 2.2 }]));
  await openNote(cdp, fx, 1); await sleep(500); const own = await pens();
  T.eq("(setup) his own three pens", JSON.parse(own).length === 3, own);
  T.eq("(setup) a ready set", await row("Blue and black")); T.eq("(setup) six pens now", JSON.parse(await pens()).length === 6);
  T.eq("(setup) and another one after it", await row("Every kind of pen")); T.eq("(setup) eight pens now", JSON.parse(await pens()).length === 8);
  T.eq("(setup) back to the pens from before", await row("The pens you had before")); let p = await pens(); T.eq("they are his own", p === own, p);
  await row("The first four"); await row("Eight colours"); await row("Blue and black"); await row("The pens you had before"); p = await pens(); T.eq("also after three more sets, the first four among them", p === own, p);
  await call(cdp, () => { document.querySelectorAll(".m5fav[data-pen]")[2].click(); }); await sleep(100); await row("Add the pen in hand"); await sleep(300); const four = await pens();
  T.eq("(setup) a fourth pen of his own", JSON.parse(four).length === 4, four);
  await row("Every kind of pen"); await row("The pens you had before"); p = await pens(); T.eq("what he has changed since is what comes back", p === four, p);
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e)); }
finally { await tab.close(); }
T.done();
