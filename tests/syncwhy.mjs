/* When copying fails, the app says why and what helps, in plain words: never "unauthorized", "HTTP 404" or "Failed to fetch".
   The words of the real server and of the browser go through the app's own function. Run: node tests/syncwhy.mjs */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../index.html"), "utf8"), at = html.indexOf("function syncWhy("), why = new Function(html.slice(at, html.indexOf("\n  }", at) + 4) + "; return syncWhy;")();
let ok = 0, bad = 0; const eq = (l, c, d) => { if (c) { ok++; console.log("  ok   " + l); } else { bad++; console.log("  FAIL " + l + "   <- " + JSON.stringify(d)); } };
const raw = /unauthorized|HTTP|fetch|undefined|NaN|\.$/, t = (what, st, must) => { const w = why(st); eq(what + ": " + w, must.test(w) && !raw.test(w), w); };
t("a wrong password", { err: "unauthorized", status: 401 }, /Address and password/);
t("a member's link that was replaced", { err: "unauthorized", status: 401, owner: false }, /person who invited you/);
t("somebody at this address was guessing", { err: "too many wrong tries", status: 429, errWait: 60000 }, /by itself in a minute/);
t("and for longer", { err: "too many wrong tries", status: 429, errWait: 3600000 }, /about 60 minutes/);
t("an app that is too old for the server", { err: "this Nibleaf is too old for your notes on the server", status: 426 }, /Close it and open it again.*Nothing is lost/);
t("a wrong address", { err: "HTTP 404", status: 404 }, /no Nibleaf server/);
t("no answer (Chrome)", { err: "Failed to fetch" }, /could not be reached/); t("no answer (Safari)", { err: "Load failed" }, /could not be reached/); t("no answer (Firefox)", { err: "NetworkError when attempting to use the network." }, /could not be reached/); t("too slow", { err: "the server did not answer in time" }, /could not be reached/);
t("somebody else's notes behind the password", { err: "this password opens the notes of somebody else, so nothing is copied", status: 403 }, /somebody else/);
t("what the server says in words of its own stays", { err: "the server's answer arrived damaged." }, /arrived damaged/);
console.log("\n" + ok + " passed, " + bad + " failed"); process.exitCode = bad ? 1 : 0;
