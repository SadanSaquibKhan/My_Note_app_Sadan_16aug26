/* A recording and what was written on the sheets while it ran (b264; his words of 27 December 2026: what works in the normal notes should work in the short notes and on the working pages too).
   Until b263 a word on a working sheet knew when it was written, and nobody asked it: no button beside it, the sound went on and the sheet stayed shut, a typed line on a sheet had no time at all.
   The lecture: 150 seconds. Page 1 at 4 to 16, its working sheet at 30 to 74 (twelve words down the whole sheet), page 1 again at 84 and 88, its short note, typed, at 100 to 118, page 1 at 130.
   Run: node tests/browser-run.mjs sheetsound */
import { openTab, openNote, call, ev, sleep, waitFor, penStroke, kit } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 876, height: 1351, dpr: 1 }), cdp = tab.cdp;
const MAIN = [4, 8, 12, 16, 84, 88, 130].map((t, i) => ({ t, x: 120, y: 120 + i * 60 })), WORK = Array.from({ length: 12 }, (_, i) => ({ t: 30 + i * 4, x: 120 + (i % 3) * 180, y: 110 + i * 115 })), LINES = Array.from({ length: 7 }, (_, i) => ({ t: 100 + i * 3, i }));
const make = () => call(cdp, async function(MAIN, WORK, LINES){
  const C = MarginCore, t0 = Date.now() - 3600 * 1000, LONG = 150; await C.setMeta("inkPin", 0); await C.setMeta("lastBackup", Date.now());
  const nb = await C.createNotebook("__sheets " + Date.now(), "slate"), n = (await C.notesIn(nb.id))[0];
  const word = w => [0, 1, 2].map(i => { const s = C.newStroke("pen", "ink", 3), a = w.x + i * 32, pts = []; for (let k = 0; k <= 12; k++) pts.push(a + k * 2, w.y + 15 + Math.sin(k / 12 * 6.28 + i) * 13, .6); s.pts = pts; s.t = Math.round(t0 + w.t * 1000 + i * 600); return s; });
  const put = async (id, l) => { const a = await C.getPageInk(id, { create: true }); await C.saveAsset(a.id, { strokes: l.flatMap(word) }); };
  await C.saveNote(n.id, { title: "S1P1", html: "" }); await put(n.id, MAIN);
  const w = await C.addPracticePage(n.id), s = await C.createSummaryFor(n.id); await put(w.id, WORK);
  await C.savePractice(s.id, { html: LINES.map(l => `<p data-at="${Math.round(t0 + l.t * 1000)}" data-line="${l.i}">Short line ${l.i + 1}</p>`).join("") });
  const rate = 8000, N = rate * LONG, buf = new ArrayBuffer(44 + N), v = new DataView(buf), str = (o, q) => { for (let i = 0; i < q.length; i++) v.setUint8(o + i, q.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + N, true); str(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); str(36, "data"); v.setUint32(40, N, true);
  const u = new Uint8Array(buf, 44); for (let i = 0; i < N; i++) u[i] = 128 + 30 * Math.sin(i / rate * 6.283 * 220);
  const a = await C.createAudio(n.id, new Blob([buf], { type: "audio/wav" }), t0, LONG, [{ at: t0, noteId: n.id }]);
  return { nbId: nb.id, pages: [{ id: n.id }], work: w.id, sum: s.id, audio: a.id, t0 };
}, MAIN, WORK, LINES);
/* read from the last picture of the sheet's ink, not from the app's sums */
const tools = () => call(cdp, function(){ if (window.__R) return; const R = window.__R = { plays: 0, aud: null }, p0 = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function(){ R.plays++; R.aud = this; return p0.apply(this, arguments); };
  R.cv = w => document.getElementById(w.sheet ? "pracInk" : "inkLayer"); R.box = w => { const cv = R.cv(w), c = cv.getBoundingClientRect(), f = window.__tf[cv.id], d = devicePixelRatio || 1; return f && { l: c.left + (f.e + w.x * f.a) / d, r: c.left + (f.e + (w.x + 90) * f.a) / d, t: c.top + (f.f + w.y * f.d) / d, b: c.top + (f.f + (w.y + 30) * f.d) / d }; };
  R.alpha = w => { const cv = R.cv(w), c = cv.getBoundingClientRect(), b = R.box(w), kx = cv.width / c.width, ky = cv.height / c.height, x = Math.round((b.l - c.left) * kx), y = Math.round((b.t - c.top) * ky), W = Math.max(1, Math.round((b.r - b.l) * kx)), H = Math.max(1, Math.round((b.b - b.t) * ky)); if (y < 0 || y + H > cv.height || x < 0) return null; const d = cv.getContext("2d").getImageData(x, y, W, H).data; let m = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > m) m = d[i]; return m; };
  R.now = () => { const s = document.getElementById("pracSheet"), up = !s.hidden && !s.classList.contains("off"); return { up, kind: up ? s.dataset.kind : "", id: up ? (document.getElementById("pracLive") || {}).dataset && window.MarginSheet ? "" : "" : "" }; };
  R.see = w => { const b = R.box(w), p = document.getElementById(w.sheet ? "pracPaper" : "paper").getBoundingClientRect(); return !!b && b.t > p.top - 2 && b.b < p.bottom + 2; }; });
const seek = t => call(cdp, function(t){ const p = document.getElementById("playPos"); p.value = t; p.dispatchEvent(new Event("input", { bubbles: true })); p.dispatchEvent(new Event("change", { bubbles: true })); return +p.value; }, t);
const tap = async (x, y) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }); await sleep(60); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };
const sheet = () => ev(cdp, `(function(){ var s = document.getElementById("pracSheet"); return s.hidden || s.classList.contains("off") ? "" : s.dataset.kind; })()`), W = w => ({ ...w, sheet: true }), see = w => call(cdp, w => window.__R.see(w), w), alpha = w => call(cdp, w => window.__R.alpha(w), w), box = w => call(cdp, w => window.__R.box(w), w);
const click = sel => ev(cdp, `(function(){ var b = document.querySelector(${JSON.stringify(sel)}); if (!b) return false; b.click(); return true; })()`);
try {
  const fx = await make(); await openNote(cdp, fx, 0, { immerse: false, settle: 1200 }); await tools();
  T.head("a word on a working sheet, asked for its sound:");
  await click("#pracBtn"); await waitFor(cdp, `document.getElementById("pracSheet").dataset.kind === "working" && !document.getElementById("pracSheet").hidden`, "the sheet"); await sleep(1300);
  const b1 = await box(W(WORK[1])); await tap((b1.l + b1.r) / 2, (b1.t + b1.b) / 2); await sleep(350);
  const off = await ev(cdp, `(function(){ var b = document.getElementById("hearHere"), r = b.getBoundingClientRect(), p = document.getElementById("pracPaper").getBoundingClientRect(); return [b.hidden, b.textContent, r.top >= p.top - 1 && r.bottom <= p.bottom + 1, window.__R.plays]; })()`);
  T.eq("a small button stands beside it with the time, and nothing plays yet", !off[0] && off[1] === "0:34" && off[2] && off[3] === 0, off);
  T.eq("the keyboard stays down", await ev(cdp, `document.activeElement !== document.getElementById("pracText")`)); await click("#hearHere"); await waitFor(cdp, `window.__R.aud && !window.__R.aud.paused`, "the sound"); const at = await ev(cdp, `window.__R.aud.currentTime`); T.eq("the button plays from two seconds before", at > 31 && at < 34.5, at); await click("#playPause");
  await sleep(300); await seek(40); await sleep(900);
  T.head("the player is open: what the sound has not come to yet is faint, on the sheet too:");
  const a0 = await alpha(W(WORK[1])), a1 = await alpha(W(WORK[3])); T.eq("written before: full; later: faint", a0 > 200 && a1 !== null && a1 < 90, [a0, a1]);
  const marks = await ev(cdp, `(function(){ var c = document.getElementById("playMarks"), x = c.getContext("2d"), n = 0, d = devicePixelRatio || 1, from = Math.round(c.width * 30 / 150), to = Math.round(c.width * 74 / 150); for (var i = from; i < to; i += Math.round(4 * d)){ var q = x.getImageData(i, 0, Math.round(4 * d), c.height).data, h = 0; for (var y = 0; y < c.height; y++) for (var k = 0; k < Math.round(4 * d); k++) if (q[(y * Math.round(4 * d) + k) * 4 + 3] > 60){ h++; break; } if (h > 5) n++; } return n; })()`);
  T.eq("the slider shows where he wrote on the sheet", marks >= 8, marks);
  T.head("the sheet goes along with the sound:");
  const seen = []; for (const w of [WORK[2], WORK[6], WORK[11], WORK[0], WORK[9]]){ await seek(w.t + 1.9); await sleep(1100); seen.push([w.t, await see(W(w)), await sheet()]); } T.eq("each word of the sheet is in sight when the sound is there", seen.every(x => x[1] && x[2] === "working"), seen);
  await seek(86); await sleep(900); T.eq("back on the page: the word there is in sight, above the sheet", await see(MAIN[4]));
  await click("#pracBtn"); await sleep(900); T.eq("(the sheet is put away)", await sheet() === "", await sheet());
  await seek(103.5); await waitFor(cdp, `!document.getElementById("pracSheet").hidden && document.getElementById("pracSheet").dataset.kind === "summary"`, "the short note", 6000).catch(() => {}); await sleep(900);
  T.eq("where he wrote a short note, the short note comes up by itself", await sheet() === "summary", await sheet()); T.eq("and its line is lit, this one and no other", await ev(cdp, `[].slice.call(document.querySelectorAll("#pracText .lit")).map(e => e.dataset.line).join()`) === "1", await ev(cdp, `[].slice.call(document.querySelectorAll("#pracText .lit")).map(e => e.dataset.line).join()`));
  await click("#audioStop"); await sleep(600); T.eq("the player closed: nothing stays lit, nothing stays faint, on the sheet neither", await ev(cdp, `!document.querySelector("#pracText .lit")`)); await ev(cdp, `document.getElementById("sumBtn").click()`); await sleep(800);
  T.head("a hand comes first:");
  await click("#soundBtn"); await sleep(400); await ev(cdp, `(function(){ var b = document.querySelector(".m5menu:not([hidden]) .soundrow .ffrow"); b && b.click(); return !!b; })()`); await waitFor(cdp, `window.__R.aud && !window.__R.aud.paused`, "the sound"); await seek(45); await waitFor(cdp, `!document.getElementById("pracSheet").hidden && document.getElementById("pracSheet").dataset.kind === "working"`, "the sheet", 6000).catch(() => {}); await sleep(900);
  T.eq("it plays, and the working sheet has come up", await sheet() === "working"); await click("#pracBtn"); await sleep(1500); T.eq("he puts it away: it stays away, and a button offers the way back", await sheet() === "" && !await ev(cdp, `document.getElementById("playFollow").hidden`), [await sheet(), await ev(cdp, `document.getElementById("playFollow").hidden`)]);
  await click("#playFollow"); await sleep(1600); T.eq("the button brings it again", await sheet() === "working", await sheet()); await click("#audioStop"); await sleep(400);
  T.head("a line typed on a sheet while it records:");
  await call(cdp, () => { navigator.mediaDevices.getUserMedia = async function(){ const a = new AudioContext(), o = a.createOscillator(), d = a.createMediaStreamDestination(); o.connect(d); o.start(); return d.stream; }; }); await click("#recBtn"); await waitFor(cdp, `document.getElementById("recBtn").classList.contains("on")`, "the recording", 8000); await sleep(600);
  const pp = await ev(cdp, `(function(){ var r = document.getElementById("pracPaper").getBoundingClientRect(); return [r.left + r.width * .8, r.top + r.height * .3]; })()`); await tap(pp[0], pp[1]); await sleep(120); await tap(pp[0], pp[1]); await waitFor(cdp, `document.activeElement === document.getElementById("pracText")`, "the keyboard", 4000).catch(() => {}); await sleep(300); const t1 = Date.now(); await cdp.send("Input.insertText", { text: "While it runs" }); await sleep(1500);
  const line = await ev(cdp, `(function(){ var e = [].slice.call(document.querySelectorAll("#pracText [data-at]")).find(x => /While it runs/.test(x.textContent)); return e ? +e.dataset.at : 0; })()`); T.eq("it has the moment at which it was begun", Math.abs(line - t1) < 1500, [line, t1]); await click("#recBtn"); await sleep(1200);
  T.eq("and keeps it in storage", await ev(cdp, `MarginCore.getNote(${JSON.stringify(fx.work)}).then(n => /data-at="\\d{13}"[^>]*>While it runs/.test(n.html))`), await ev(cdp, `MarginCore.getNote(${JSON.stringify(fx.work)}).then(n => n.html.slice(0, 200))`));
  const ink = await ev(cdp, `MarginCore.workInk(${JSON.stringify(fx.work)}).then(k => k.strokes.length)`); T.eq("listening has changed nothing that was written", ink === 36, ink);
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 500)); } finally { await tab.close(); T.done(); }
