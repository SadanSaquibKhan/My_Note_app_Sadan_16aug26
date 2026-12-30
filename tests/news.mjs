/* What is new (b245): every build has its line in news.json, in words a person understands. Run: node tests/news.mjs */
import { fileURLToPath } from "node:url"; import fs from "fs";
const dir = fileURLToPath(new URL("..", import.meta.url)), list = JSON.parse(fs.readFileSync(dir + "/news.json", "utf8")), html = fs.readFileSync(dir + "/index.html", "utf8"), me = Number(/var BUILD\s*=\s*"[^"]*b(\d+)"/.exec(html)[1]);
let bad = 0; const eq = (n, ok, more) => { console.log((ok ? "  ok   " : "  FAIL ") + n + (ok ? "" : "  -> " + JSON.stringify(more))); if (!ok) bad++; };
eq("this build (b" + me + ") has its line, and it stands first", list[0].n === me, list[0]);
eq("newest first, no build twice", list.every((e, i) => !i || e.n < list[i - 1].n), list.map(e => e.n));
eq("each has a day, and one short line (90 letters at most)", list.every(e => /^\d{4}-\d\d-\d\d( \d\d:\d\d)?$/.test(e.t) && e.s && e.s.length <= 90 && Array.isArray(e.d)), list.filter(e => !e.s || e.s.length > 90).map(e => [e.n, e.s && e.s.length]));
eq("the newest one says what was asked, what was changed and how to see it", !!list[0].a && list[0].d.length > 0 && !!list[0].x, list[0]);
eq("the worker keeps the list for a time without internet", /EXTRA = \[[^\]]*news\.json/.test(fs.readFileSync(dir + "/sw.js", "utf8")));
process.exit(bad ? 1 : 0);
