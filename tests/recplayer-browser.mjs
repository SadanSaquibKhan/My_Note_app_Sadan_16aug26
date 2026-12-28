/* Making a recording: pause, a lost or silent microphone, a refusal; and the list and the player (b226).
   Chrome is started with a pretend microphone that beeps (see browser-run.mjs).
   Run: node tests/browser-run.mjs recplayer */
import { openTab, openNote, makeFixture, call, ev, sleep, waitFor, penStroke, line, APP, kit } from "./_browser.mjs";
import { makeLecture, WORDS } from "./_lecture.mjs";
const T = kit();
const tab = await openTab({ width: 876, height: 1300, dpr: 1 }), cdp = tab.cdp;
const click = id => ev(cdp, `document.getElementById(${JSON.stringify(id)}).click()`);
const shown = id => ev(cdp, `(function(){ var e = document.getElementById(${JSON.stringify(id)}), r = e.getBoundingClientRect(); return !e.hidden && r.width > 0 && r.height > 0; })()`);
const recs = id => call(cdp, async function(id){ return (await MarginCore.audioFor(id)).filter(a => !a.deletedAt).map(a => ({ id: a.id, dur: a.dur, startedAt: a.startedAt, pauses: a.pauses || null, name: a.name || null, size: a.blob ? a.blob.size : 0, pages: a.pages })); }, id);
/* the real length of the sound, from the sound itself */
const real = id => call(cdp, async function(id){ const a = await MarginCore.getAsset(id), ac = new OfflineAudioContext(1, 48000, 48000); return (await ac.decodeAudioData(await a.blob.arrayBuffer())).duration; }, id);
const pieces = () => call(cdp, async function(){ const S = window.MarginRec.store, ss = await S.sessions(); let n = 0; for (const s of ss) n += (await S.parts(s.sid)).length; return { sessions: ss.length, parts: n, pauses: ss.map(s => (s.pauses || []).length) }; });
const said = () => ev(cdp, `[...document.querySelectorAll("#hint, #notice")].filter(e => !e.hidden && e.getBoundingClientRect().height > 0).map(e => e.innerText).join(" | ")`);
const paperAt = () => call(cdp, function(){ const r = document.getElementById("paper").getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
const strokes = id => call(cdp, async function(id){ const a = await MarginCore.getPageInk(id); return a ? a.strokes.map(s => ({ t: s.t, x: s.pts[0] })) : []; }, id);
try {
  const fx = await makeFixture(cdp, { pages: 4, lines: 3 }), P = fx.pages;
  await openNote(cdp, fx, 0, { immerse: false }); await sleep(600);
  T.head("before anything is recorded:");
  T.eq("no button for recordings, no pause, no player", !(await shown("soundBtn")) && !(await shown("recPause")) && !(await shown("player")));

  T.head("a recording with a pause in it:");
  const box0 = await paperAt();
  await click("recBtn"); await sleep(1200);
  T.eq("starting it does not move the page", JSON.stringify(await paperAt()) === JSON.stringify(box0), await paperAt());
  T.eq("Stop with the time, and a pause beside it", /^Stop 0:0[12]$/.test(await ev(cdp, `document.getElementById("recBtn").textContent`)) && await shown("recPause"), await ev(cdp, `document.getElementById("recBtn").textContent`));
  const at = await paperAt(), n0 = (await strokes(P[0].id)).length;
  const write = async (dx) => { await penStroke(cdp, line(at.l + at.w * .3 + dx, at.t + at.h * .55, at.l + at.w * .3 + dx + 40, at.t + at.h * .56, 8)); };
  await write(0); await sleep(1800);
  await click("recPause"); const p0 = Date.now(); await sleep(300);
  const t1 = await ev(cdp, `document.getElementById("recBtn").textContent`); await sleep(3000); const t2 = await ev(cdp, `document.getElementById("recBtn").textContent`);
  T.eq("paused: the time stands still", t1 === t2, [t1, t2]);
  let pc = await pieces(); T.eq("and what was said so far is on disk", pc.sessions === 1 && pc.parts >= 1, pc);
  await click("recPause"); const held = Date.now() - p0; await sleep(900); await write(80); await sleep(1900);
  pc = await pieces(); T.eq("the pause is noted beside the pieces, for a recovery", pc.pauses[0] === 1, pc);
  await click("recBtn"); await sleep(1800);
  let r = await recs(P[0].id); const a = r[0] || {}, len = a.id ? await real(a.id) : 0;
  T.eq("its length is that of the sound, without the pause (" + (a.dur || 0).toFixed(2) + " and " + len.toFixed(2) + " s)", r.length === 1 && Math.abs(a.dur - len) < 0.35, [a.dur, len]);
  T.eq("the pause is kept with it", a.pauses && a.pauses.length === 1 && Math.abs(a.pauses[0].ms - held) < 400, [a.pauses, held]);
  const st = (await strokes(P[0].id)).slice(n0);
  const off = await call(cdp, async function(id, ts){ const a = await MarginCore.getAsset(id); return ts.map(t => MarginCore.audioAt([a], t)).map(o => o && o.at); }, a.id, st.map(s => s.t));
  const gap = (st[1].t - st[0].t - a.pauses[0].ms) / 1000;
  T.eq("a word written after the pause is found at its place in the sound", off[1] != null && Math.abs(off[1] - off[0] - gap) < 0.05 && off[1] < a.dur, { off, gap });
  T.eq("and that place leads back to the same moment", await call(cdp, async function(id, t, o){ const a = await MarginCore.getAsset(id); return Math.abs(MarginCore.momentInAudio(a, o) - t); }, a.id, st[1].t, off[1]) < 5);
  T.eq("it says where to find it", /Tap a word/.test(await said()), await said());
  T.eq("the button for recordings is there, with its dot", await shown("soundBtn") && await ev(cdp, `document.getElementById("soundBtn").classList.contains("here")`));

  T.head("cut off while it was paused:");
  await openNote(cdp, fx, 1, { immerse: false }); await sleep(300);
  await click("recBtn"); await sleep(2500); await click("recPause"); await sleep(1500); await click("recPause"); await sleep(4500); await click("recPause"); await sleep(700);
  await cdp.send("Page.navigate", { url: `${APP}?t=${Date.now()}#/nb/${fx.nbId}/note/${P[1].id}` });
  await waitFor(cdp, `typeof MarginCore === "object" && document.getElementById("body") && document.getElementById("body").dataset.noteId === ${JSON.stringify(P[1].id)}`, "open again");
  await sleep(23000); r = await recs(P[1].id); const l2 = r[0] ? await real(r[0].id) : 0;
  T.eq("recovered, with the right length (" + (r[0] ? r[0].dur.toFixed(2) : "-") + " and " + l2.toFixed(2) + " s)", r.length === 1 && Math.abs(r[0].dur - l2) < 0.5 && r[0].pauses && r[0].pauses.length === 1, r);

  T.head("the microphone goes away in the middle:");
  await openNote(cdp, fx, 2, { immerse: false }); await sleep(300);
  await call(cdp, function(){ const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async c => { window.__asked = c; const s = await g(c); window.__stream = s; return s; }; });
  await click("recBtn"); await sleep(2600);
  T.eq("for a lecture nothing is filtered out of the sound", await ev(cdp, `(function(){ var a = window.__asked.audio; return a.echoCancellation === false && a.noiseSuppression === false && a.autoGainControl === true; })()`), await ev(cdp, `JSON.stringify(window.__asked)`));
  await ev(cdp, `window.__stream.getTracks()[0].stop()`); await sleep(1500);
  r = await recs(P[2].id); T.eq("what was recorded is saved", r.length === 1 && r[0].dur > 1.8 && r[0].dur < 4, r);
  T.eq("and it says so", /microphone went away/i.test(await said()), await said());
  T.eq("the button is back to Record", await ev(cdp, `document.getElementById("recBtn").textContent`) === "Record" && !(await shown("recPause")));

  T.head("the microphone gives nothing (another app has it):");
  await click("recBtn"); await sleep(900); await ev(cdp, `window.__stream.getTracks()[0].enabled = false; true`); await sleep(14500);
  T.eq("after a while it says so", /heard nothing/i.test(await said()), await said());
  await ev(cdp, `window.__stream.getTracks()[0].enabled = true; true`); await sleep(2200);
  T.eq("and says when sound is back", /coming in again/i.test(await said()), await said());
  await click("recBtn"); await sleep(1200);

  T.head("the microphone is refused:");
  await call(cdp, function(){ window.__n = 0; navigator.mediaDevices.getUserMedia = async () => { window.__n++; throw Object.assign(new Error("no"), { name: "NotAllowedError" }); }; });
  await click("recBtn"); await sleep(400);
  T.eq("asked once, not twice, and told how to allow it", await ev(cdp, `window.__n`) === 1 && /Permissions/.test(await said()), await said());
  await call(cdp, function(){ navigator.mediaDevices.getUserMedia = async () => { throw Object.assign(new Error("no"), { name: "NotReadableError" }); }; }); await click("recBtn"); await sleep(400);
  T.eq("another app has it: said in other words", /Another app/.test(await said()), await said());
  T.eq("and the button can be pressed again", await ev(cdp, `document.getElementById("recBtn").textContent`) === "Record");

  T.head("typing while it records:");
  await openNote(cdp, fx, 3, { immerse: false }); await sleep(400);
  const lines0 = await ev(cdp, `document.querySelectorAll("#body [data-at]").length`);
  await click("recBtn"); await sleep(900);
  T.eq("lines that were there before are not stamped", await ev(cdp, `document.querySelectorAll("#body [data-at]").length`) === lines0);
  await call(cdp, function(){ const b = document.getElementById("body"); b.setAttribute("contenteditable", "true"); b.focus(); const p = b.lastElementChild, s = getSelection(), r = document.createRange(); r.selectNodeContents(p); r.collapse(false); s.removeAllRanges(); s.addRange(r); });
  const type = async t => { await cdp.send("Input.insertText", { text: t }); await sleep(350); }, enter = async () => { for (const type of ["keyDown", "keyUp"]) await cdp.send("Input.dispatchKeyEvent", { type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: type === "keyDown" ? "\r" : undefined }); await sleep(250); };
  await enter(); await type("first"); await sleep(700); await type(" more"); await enter(); await type("second"); await sleep(300);
  const sh = await call(cdp, function(){ return [...document.querySelectorAll("#body [data-at]")].map(e => [e.textContent, Number(e.getAttribute("data-at"))]); });
  T.eq("each new line has the moment it was begun", sh.length >= 2 && sh.some(x => x[0] === "first more") && sh.some(x => x[0] === "second") && sh.find(x => x[0] === "second")[1] - sh.find(x => x[0] === "first more")[1] > 1000, sh);
  await click("recBtn"); await sleep(1500);

  T.head("the list, and what one can do there:");
  const lx = await makeLecture(cdp, { pages: 6 }); await openNote(cdp, lx, 5, { immerse: false }); await sleep(900);
  T.eq("a page the recording never came to: the button without its dot", await shown("soundBtn") && !(await ev(cdp, `document.getElementById("soundBtn").classList.contains("here")`)));
  await click("soundBtn"); await sleep(300); T.eq("and the list says where it is", /In this notebook/.test(await ev(cdp, `document.getElementById("m5Menu").innerText`)), await ev(cdp, `document.getElementById("m5Menu").innerText`));
  await openNote(cdp, lx, 3, { immerse: false }); await sleep(900);
  await click("soundBtn"); await sleep(300);
  const row = await call(cdp, function(){ const b = document.querySelector("#m5Menu [data-rec]"); return b ? b.innerText.replace(/\s+/g, " ") : ""; });
  T.eq("a page in the middle of a lecture shows it, with its length and pages: " + row, /6:10/.test(row) && /S1P1 to S1P5/.test(row), row);
  await ev(cdp, `document.querySelector("#m5Menu .soundrow .m5btn").click()`); await sleep(150);
  await ev(cdp, `[...document.querySelectorAll("#m5Menu .m5item")].find(b => /Rename/.test(b.textContent)).click()`); await sleep(150);
  await call(cdp, function(){ const i = document.querySelector("#m5Menu input"); i.value = "Optics, first hour"; i.form.requestSubmit(); }); await sleep(700);
  const nm = await call(cdp, async function(id){ const a = await MarginCore.getAsset(id); return [a.name, a.blob.size, document.querySelector("#m5Menu [data-rec]").innerText]; }, lx.audio);
  T.eq("renamed, and the sound is still whole", nm[0] === "Optics, first hour" && nm[1] > 2900000 && /Optics/.test(nm[2]), nm);
  await ev(cdp, `document.querySelector("#m5Menu [data-rec]").click()`); await sleep(1300);

  T.head("the player:");
  T.eq("it opened, and the page went to where the recording begins", await shown("player") && await ev(cdp, `document.getElementById("body").dataset.noteId`) === lx.pages[0].id);
  const b1 = await paperAt(); await ev(cdp, `(function(){ var p = document.getElementById("playPos"); p.value = 150; p.dispatchEvent(new Event("input")); })()`); await sleep(900);
  const b2 = await paperAt(); T.eq("turning the page moves no bar", b1.t === b2.t && b1.h === b2.h, [b1, b2]);
  await click("playFwd10"); await sleep(300); let pt = await ev(cdp, `Number(document.getElementById("playPos").value)`); T.eq("ten seconds on", pt > 159 && pt < 163, pt);
  await click("playBack10"); await click("playBack10"); await sleep(300); pt = await ev(cdp, `Number(document.getElementById("playPos").value)`); T.eq("and back", pt > 139 && pt < 144, pt);
  await click("playSpeed"); await sleep(150); await ev(cdp, `[...document.querySelectorAll("#m5Menu .m5seg button")].find(b => b.textContent.trim() === "1.5\u00d7").click()`); await sleep(100);
  const s0 = await ev(cdp, `Number(document.getElementById("playPos").value)`); await sleep(2000); const s1 = await ev(cdp, `Number(document.getElementById("playPos").value)`);
  T.eq("at one and a half times the speed", (s1 - s0) > 2.6 && (s1 - s0) < 3.5, s1 - s0);
  const marks = await call(cdp, function(){ const c = document.getElementById("playMarks"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let tall = 0; for (let x = 0; x < c.width; x++){ let n = 0; for (let y = 0; y < c.height; y++) if (d[(y * c.width + x) * 4 + 3] > 60) n++; if (n > c.height * .25) tall++; } return [tall, c.width]; });
  T.eq("the slider shows where he wrote", marks[0] > marks[1] * .15, marks);
  await click("audioStop"); await sleep(300);
  T.eq("closed: the row is gone, the page has its height back", !(await shown("player")) && (await paperAt()).h > b1.h);
  await call(cdp, async function(id){ await window.MarginRec.play(id, 10); }, lx.audio); await sleep(600);
  T.eq("the speed is remembered", /1\.5/.test(await ev(cdp, `document.getElementById("playSpeed").textContent`)));
  await ev(cdp, `localStorage.removeItem("margin-speed")`);

  T.head("you turn to another page while it plays:");
  await call(cdp, function(){ const n = document.querySelector("#nextPeek"); document.getElementById("jumpBottom").click(); }); await sleep(500);
  await ev(cdp, `location.hash = "#/nb/${lx.nbId}/note/${lx.pages[4].id}"`); await sleep(1500);
  T.eq("you are left there, and a button leads back", await ev(cdp, `document.getElementById("body").dataset.noteId`) === lx.pages[4].id && await shown("playFollow"));
  await sleep(6500); T.eq("also after a while", await ev(cdp, `document.getElementById("body").dataset.noteId`) === lx.pages[4].id);
  await click("playFollow"); await sleep(900); T.eq("the button leads back to the sound", await ev(cdp, `document.getElementById("body").dataset.noteId`) === lx.pages[0].id && !(await shown("playFollow")));
  await click("audioStop"); await sleep(200);

  T.head("only the page on the screen:");
  await ev(cdp, `document.getElementById("immerseBtn").click()`); await sleep(500);
  await openNote(cdp, fx, 3, { immerse: true }); await ev(cdp, `document.getElementById("recBtn").click()`); await sleep(1500);
  T.eq("a small red sign shows that it records", await shown("recFloat") && /0:0/.test(await ev(cdp, `document.getElementById("recFloat").textContent`)));
  await click("recFloat"); await sleep(200); await ev(cdp, `[...document.querySelectorAll("#m5Menu .m5item")].find(b => /Stop/.test(b.textContent)).click()`); await sleep(1300);
  T.eq("and stops it", !(await shown("recFloat")) && (await recs(P[3].id)).length === 2);

  T.head("deleting one:");
  await openNote(cdp, lx, 1, { immerse: false }); await sleep(700); await ev(cdp, `window.confirm = () => true; document.getElementById("soundBtn").click()`); await sleep(200);
  await ev(cdp, `document.querySelector("#m5Menu .soundrow .m5btn").click()`); await sleep(120); await ev(cdp, `[...document.querySelectorAll("#m5Menu .m5item")].find(b => /Delete/.test(b.textContent)).click()`); await sleep(700);
  T.eq("it is gone from the list and the button with it", (await recs(lx.pages[0].id)).length === 0 && !(await shown("soundBtn")));
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e)); }
await tab.close();
T.done();
