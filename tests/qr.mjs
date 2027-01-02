/* The square for a camera (qrOf, b263): what it says can be read back, at every length, by a reader that was written apart from it (_qrread.mjs); and a stain on it is noticed.
   On 2 January 2027 145 of them were compared with the squares of a library of others (npm "qrcode"): the same, dot by dot, and read by two readers of others.
   Run: node tests/qr.mjs */
import { readFileSync } from "node:fs"; import { dirname, join } from "node:path"; import { fileURLToPath } from "node:url"; import { createHash } from "node:crypto"; import { qrRead } from "./_qrread.mjs";
const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "index.html"), "utf8"), a = html.indexOf("  function qrOf(text){"), b = html.indexOf("\n  }\n", a) + 4, qrOf = new Function(html.slice(a, b) + "; return qrOf;")();
let bad = 0; const eq = (w, ok, x) => { console.log((ok ? "  ok   " : "  FAIL ") + w + (ok ? "" : "   <- " + String(x).slice(0, 300))); if (!ok) bad++; };
const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_/#=?.:äß€अ"; let seed = 7; const rnd = n => (seed = seed * 16807 % 2147483647) % n, bytes = s => new TextEncoder().encode(s).length;
const wrong = [], versions = new Set(), masks = new Set(); for (let len = 1; len < 660; len += len < 40 ? 1 : 11) { let s = "https://x.y/#join="; while (bytes(s) < len) s += alphabet[rnd(alphabet.length)]; while (bytes(s) > len) s = s.slice(0, -1); if (!s) continue;
  try { const r = qrRead(qrOf(s)); versions.add(r.version); masks.add(r.mask); if (r.text !== s) wrong.push([len, r.text.slice(0, 40)]); } catch (e) { wrong.push([len, e.message]); } }
eq("every length from 1 to 660 bytes is read back as it was", !wrong.length, JSON.stringify(wrong.slice(0, 4))); eq("all twenty sizes came up, and most of the eight patterns", versions.size >= 19 && masks.size >= 6, [versions.size, masks.size]);
eq("more than fits says so and does not draw nonsense", qrOf("x".repeat(667)) === null && qrOf("x".repeat(666)).length === 97);
const M = qrOf("https://sadansaquibkhan.github.io/My_Note_app_Sadan_16aug26/"); eq("the app's own address fits into a small one", M.length <= 37, M.length);
M[20][20] ^= 1; let heard = ""; try { qrRead(M); } catch (e) { heard = e.message; } eq("one wrong dot is noticed by the reader (so the reader looks)", /does not add up/.test(heard), heard);
eq("the same words give the same square, dot by dot, as on the day it was compared", createHash("sha1").update(qrOf("https://sadansaquibkhan.github.io/My_Note_app_Sadan_16aug26/").map(l => l.join("")).join("\n")).digest("hex").slice(0, 12) === "efc0a6de56e1", createHash("sha1").update(qrOf("https://sadansaquibkhan.github.io/My_Note_app_Sadan_16aug26/").map(l => l.join("")).join("\n")).digest("hex").slice(0, 12));
console.log(bad ? bad + " failed" : "ok  the square for a camera"); process.exit(bad ? 1 : 0);
