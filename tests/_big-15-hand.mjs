/* helper 15: the shortest histories, written by hand: node tests/_big-15-hand.mjs. What stands behind "=>" is wrong; "good" is good. */
import { run } from "./_big-15-twodev.mjs";
const go = async (n, steps, o = {}) => { const r = await run(steps, { mode: "free", skew: [0, 0], ...o }); console.log("## " + n + "\n   " + r.story.join("\n   ") + "\n   => " + (r.wrong.slice(0, 3).map(w => w.slice(0, 330)).join("\n   => ") || "good")); };
const h = i => { for (let n = 1; ; n++) { let x = (n * 2654435761) >>> 0; x = (x + 0x6D2B79F5) >>> 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; if (Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * 8) === i) return n; } };
await go("picture, laptop after more than a day", [["a","sync",1],["b","sync",1],["a","wait",h(5)],["a","pic",1],["a","sync",1],["b","sync",1]]);
await go("the same within the day", [["a","sync",1],["b","sync",1],["a","wait",h(4)],["a","pic",1],["a","sync",1],["b","sync",1]]);
await go("the same with the file store", [["a","sync",1],["b","sync",1],["a","wait",h(5)],["a","pic",1],["a","sync",1],["b","sync",1]], { r2: true });
await go("does it heal by itself? three more days, both syncing every day", [["a","sync",1],["b","sync",1],["a","wait",h(5)],["a","pic",1],["a","sync",1],["b","sync",1]].concat(...[1,2,3].map(() => [["a","wait",h(5)],["a","sync",1],["b","sync",1],["b","restart",1],["b","sync",1]])));
for (const n of [1,2,3,4]) for (const m of [3,1]) await go("chunk deleted, then a page edited", [["b","chunk",m],["b","delchunk",n],["b","type",m]], { mode: "turns" });
await go("section stays that of the old notebook, then the old notebook thrown away", [["b","book",546682842],["b","delbook",450662445]], { mode: "turns" });
for (const n of [1]) await go("page moved to another notebook on a, old notebook thrown away on b", [["a","book",n],["b","delbook",n]]);
