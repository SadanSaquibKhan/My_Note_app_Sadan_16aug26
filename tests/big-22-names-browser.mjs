/* big-22: a button that shows only a sign ("↑", "•", "‹") has a name in words (aria-label): a screen reader and
   voice control say the sign otherwise. Fails on b246. */
import { openTab, ev, kit } from "./_browser.mjs";
const k = kit(), t = await openTab({ width: 876, height: 1351, bars: true });
const bad = await ev(t.cdp, `[...document.querySelectorAll("button")].filter(b => !b.getAttribute("aria-label") && !/\\p{L}{2}/u.test(b.textContent))
  .filter(b => ["helpBtn","jumpTop","jumpBottom","fmtBold","fmtItalic","fmtUnder","fmtStrike","fmtSup","fmtSub","fmtUl","fmtOl","fmtTodo","quoteBtn","ruleBtn","foldBtn","secTog","railTog","nbTabMenu","foldPanels"].includes(b.id)).map(b => b.id)`);
k.eq("sign-only buttons have a name in words", bad.length === 0, bad);
await t.close(); k.done(); process.exit(process.exitCode);
