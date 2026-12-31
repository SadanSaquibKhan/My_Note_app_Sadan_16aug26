/* 18-1: two pages on the screen, nobody touches anything, and something arrives from another window (as after every sync that brought a row).
   The handwriting of the page below must stay on the screen in every painted frame.   node tests/_big-18-rig.mjs big-18-blink-browser.mjs   (b246: fails) */
import { openTab, openNote, call, ev, sleep, kit, waitFor } from "./_browser.mjs";
import { writeFileSync } from "node:fs";
const T = kit(), tab = await openTab({ width: 876, height: 1351 }), cdp = tab.cdp;
try {
  for (const many of [100, 3000]){
    const fx = await call(cdp, async function(many){ const C = MarginCore, nb = await C.createNotebook("__blink " + Date.now(), "slate"), sec = (await C.sectionsIn(nb.id))[0], a = (await C.notesIn(nb.id))[0], b = await C.createNote(nb.id, "S1P2", sec.id), at0 = Math.max(0, (innerWidth - 794) / 2); await C.setMeta("inkPin", at0);
      for (const n of [a, b]){ await C.saveNote(n.id, { title: n === a ? "S1P1" : "S1P2", sectionId: sec.id, html: "" }); const k = await C.getPageInk(n.id, { create: true }), st = []; for (let j = 0; j < many; j++){ const s = C.newStroke("pen", "ink", 3), p = []; for (let t = 0; t < 30; t++) p.push(at0 + 40 + (j % 20) * 35 + t, 60 + Math.floor(j / 20) * (1400 / Math.ceil(many / 20)) + Math.sin(t) * 6, .6); s.pts = p; st.push(s); } await C.saveAsset(k.id, { strokes: st }); }
      return { nbId: nb.id, pages: [{ id: a.id }, { id: b.id }] }; }, many);
    await openNote(cdp, fx, 0); await sleep(500);
    await call(cdp, function(){ const p = document.getElementById("paper"), n = document.getElementById("nextPeekPage").getBoundingClientRect(); p.scrollTop += n.top - innerHeight * .55; }); await sleep(900);
    const v = await call(cdp, async function(){ const cv = document.getElementById("nextPeekInk"), page = document.getElementById("body").dataset.noteId, out = { frames: 0, empty: 0, ms: [], top: Math.round(document.getElementById("nextPeekPage").getBoundingClientRect().top) }, ch = new MessageChannel(); let on = true, since = 0;
      const full = () => { const d = cv.getContext("2d").getImageData(0, 0, cv.width, Math.min(cv.height, 400)).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) return true; return false; }; if (!full()) return { why: "no ink to begin with" };
      ch.port1.onmessage = () => { const f = full(), t = performance.now(); out.frames++; if (!f){ out.empty++; if (!since) since = t; } else if (since){ out.ms.push(Math.round(t - since)); since = 0; } }; (function tick(){ if (!on) return; ch.port2.postMessage(0); requestAnimationFrame(tick); })();
      for (let i = 0; i < 10; i++){ const c = new BroadcastChannel("margin"); c.postMessage({ t: "changed", from: "another-window" }); await new Promise(r => setTimeout(r, 700)); c.close(); } on = false; out.same = document.getElementById("body").dataset.noteId === page; return out; });
    T.eq(`${many} strokes on the page below, ten arrivals: its handwriting never leaves the screen`, v.frames > 50 && v.empty === 0, v);
    if (process.env.OUT){ /* a picture of the empty moment: storage held back a little, as on a busy tablet */
      await call(cdp, function(){ const g = MarginCore.getPageInk; window.__slow = 1; }); }
  }
} catch (e){ T.eq("the suite ran to the end", false, String(e && e.stack || e)); } finally { await tab.close(); T.done(); }
