/* The foot of a page beside the open lists (31 Dec 2026): Duplicate, Move and Delete can be tapped in their whole width; "+ page" and "next" used to lie on them. Run: node tests/browser-run.mjs footer */
import { openTab, makeFixture, openNote, call, ev, kit } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 876, height: 1300 }), cdp = tab.cdp;
try { const fx = await makeFixture(cdp, { pages: 4, lines: 12 }); await openNote(cdp, fx, 1, { immerse: false, settle: 1200 });
  const r = await call(cdp, () => ["dupNoteBtn", "moveNoteBtn", "deleteNoteBtn"].map(i => { const r = document.getElementById(i).getBoundingClientRect(), at = x => { const e = document.elementFromPoint(x, (r.top + r.bottom) / 2); return e && e.id; }; return [i, r.width > 30 && r.height >= 32, at(r.left + 3) === i && at((r.left + r.right) / 2) === i && at(r.right - 3) === i, Math.round(r.right)]; }));
  T.eq("each of the three is free in its whole width", r.every(x => x[1] && x[2]), r); T.eq("and the row is one line high", await ev(cdp, `document.querySelector(".docfoot").getBoundingClientRect().height < 64`));
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 400)); } finally { await tab.close(); T.done(); }
