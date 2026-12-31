/* big-22: the round Quick note button on Home stands 4.5 to 1 in light and dark. Fails on b246 (dark: 2.59). */
import { openTab, ev, sleep, kit } from "./_browser.mjs";
const k = kit(), t = await openTab({ width: 876, height: 1351, bars: true }), c = t.cdp;
await ev(c, `location.hash = "#/"`); await sleep(900);
for (const dark of [false, true]){
  const r = await ev(c, `(function(){ document.body.classList.toggle("dark", ${dark}); var q = document.getElementById("homeQuick"), s = getComputedStyle(q);
    var L = v => { var p = v.match(/[\\d.]+/g).slice(0, 3).map(Number).map(x => { x /= 255; return x <= .04045 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * p[0] + .7152 * p[1] + .0722 * p[2]; };
    var x = L(s.color), y = L(s.backgroundColor); return Math.round((Math.max(x, y) + .05) / (Math.min(x, y) + .05) * 100) / 100; })()`);
  k.eq("Quick note, " + (dark ? "dark" : "light") + ": at least 4.5 to 1", r >= 4.5, r);
}
await t.close(); k.done(); process.exit(process.exitCode);
