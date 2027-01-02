/* Every page where it was left, a section at its last page, and full screen that is remembered (b228).
   Run: node tests/browser-run.mjs places */
import { openTab, openNote, call, ev, sleep, touchDrag, kit, waitFor, APP } from "./_browser.mjs";
const T = kit();
const tab = await openTab({ width: 876, height: 1000, dpr: 1, bars: true }), cdp = tab.cdp;
const at = () => call(cdp, function(){ const p = document.getElementById("paper"), b = document.getElementById("body"), s = b.closest(".sheet").getBoundingClientRect(), r = p.getBoundingClientRect(); return { id: b.dataset.noteId, top: Math.round(r.top - s.top), z: window.MarginDiag.zoom().z }; });
const go = async (fx, id, ms = 1300) => { await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${id}"`); await sleep(ms); };
const down = async (px, wait = 900) => { await call(cdp, function(px){ const p = document.getElementById("paper"), s = document.getElementById("body").closest(".sheet").getBoundingClientRect(), r = p.getBoundingClientRect(); p.scrollTop += px - (r.top - s.top); }, px); await sleep(wait); };
const near = (a, b, d = 6) => Math.abs(a - b) <= d;
try {
  const fx = await call(cdp, async function(){
    const C = MarginCore, nb = await C.createNotebook("__places " + Date.now(), "slate"), s1 = (await C.sectionsIn(nb.id))[0], n1 = (await C.notesIn(nb.id))[0], s2 = await C.createSection(nb.id, "Two"), out = [n1.id];
    const html = k => Array.from({ length: 30 }, (_, i) => `<p>Page ${k}, line ${i + 1}</p>`).join("");
    await C.saveNote(n1.id, { title: "S1P1", html: html(1) });
    for (let k = 2; k <= 4; k++){ const n = await C.createNote(nb.id, "S1P" + k, s1.id); await C.saveNote(n.id, { title: "S1P" + k, html: html(k) }); out.push(n.id); }
    for (let k = 1; k <= 3; k++){ const n = await C.createNote(nb.id, "S2P" + k, s2.id); await C.saveNote(n.id, { title: "S2P" + k, html: html(4 + k) }); out.push(n.id); }
    return { nbId: nb.id, s1: s1.id, s2: s2.id, pages: out.map((id, i) => ({ id, n: i + 1 })) };
  });
  const P = fx.pages.map(p => p.id);
  await openNote(cdp, fx, 0, { immerse: false, settle: 1300 });
  T.head("each page where it was left:");
  await go(fx, P[1]); let a = await at(); T.eq("the first time a page opens at its top", a.id === P[1] && near(a.top, 0), a);
  await down(310); a = await at(); await go(fx, P[3]); let b = await at(); T.eq("(another one, at its top)", b.id === P[3] && near(b.top, 0), b);
  await go(fx, P[1]); b = await at(); T.eq("back on it: the same place (" + b.top + " for " + a.top + ")", b.id === P[1] && near(b.top, a.top), [a, b]);
  await sleep(900); b = await at(); T.eq("and it stays there", b.id === P[1] && near(b.top, a.top), b);
  { const line = await call(cdp, function(){ const p = document.getElementById("paper"), b = document.getElementById("body").getBoundingClientRect(); return Math.round(b.height - p.clientHeight * .45); });      /* its foot at 45 in a hundred: still the page in hand, and it used to come back lower (b264) */
    await down(line); a = await at(); await go(fx, P[3]); await go(fx, P[1]); b = await at(); T.eq("its foot less than half-way up the screen: the same place, to the pixel", a.id === P[1] && b.id === P[1] && near(b.top, a.top, 2), [a, b, line]); }
  await down(150, 120); a = await at(); await go(fx, P[2]); await go(fx, P[1]); b = await at(); T.eq("left at once after scrolling: that place too", b.id === P[1] && near(b.top, a.top), [a, b]);
  /* near its foot, where the next page already shows */
  const foot = await call(cdp, function(){ const p = document.getElementById("paper"), b = document.getElementById("body").getBoundingClientRect(); return Math.round(b.height - p.clientHeight * .62); });
  await down(foot); a = await at(); await go(fx, P[3]); await go(fx, P[1], 1800); b = await at(); T.eq("left near its foot, the next page already in sight: still this page, and the same place", b.id === P[1] && near(b.top, a.top, 30), [a, b, foot]);
  await cdp.send("Page.reload"); await sleep(2500); b = await at(); T.eq("closed and opened again: the same page and place", b.id === P[1] && near(b.top, a.top, 30), [a, b]);

  T.head("scrolled through is not left somewhere:");
  await go(fx, P[1]); await down(200); const slide = async (id, dir) => { for (let i = 0; i < 90; i++){ await call(cdp, d => { document.getElementById("paper").scrollTop += d; }, dir * 60); await sleep(30); if ((await at()).id === id) return true; } return false; };
  const over = await slide(P[2], 1); await sleep(900); await go(fx, P[4]); await go(fx, P[1]); b = await at();
  T.eq("read to its end and on into the next page: tapped again it opens at its top", over && b.id === P[1] && near(b.top, 0), [over, b]);
  await down(260); a = await at(); await go(fx, P[0]); await call(cdp, function(){ const p = document.getElementById("paper"), s = document.getElementById("body").closest(".sheet").getBoundingClientRect(), r = p.getBoundingClientRect(); p.scrollTop += s.bottom - r.bottom + 40; }); await sleep(900);
  const nx = await call(cdp, function(){ const b = document.getElementById("endNext"); if (b.hidden || document.getElementById("endKit").hidden) return false; b.click(); return true; }); await sleep(1300); b = await at();
  T.eq("the button \u201cnext\u201d always goes to the top of the next page", nx && b.id === P[1] && near(b.top, 0), [nx, b]);
  const kit2 = () => call(cdp, function(){ return Math.round(document.getElementById("endKit").getBoundingClientRect().width); });
  await call(cdp, function(){ const p = document.getElementById("paper"), s = document.getElementById("body").closest(".sheet").getBoundingClientRect(), r = p.getBoundingClientRect(); p.scrollTop += s.bottom - r.bottom + 40; }); await sleep(700); const shown = await kit2();
  await ev(cdp, `location.hash = "#/"`); await sleep(900); const home = await kit2();
  T.eq("the buttons at the end of a page stay behind when he goes Home", shown > 60 && home === 0, [shown, home]);
  await go(fx, P[1]);

  T.head("a link to a spot on another page:");
  await call(cdp, async function(nb, from, to){ const C = MarginCore, a = await C.getNote(to), b = await C.getNote(from); await C.saveNote(to, { html: a.html.replace("line 21</p>", 'line 21 <a class="anchor" id="sp_t1" data-name="spot"></a></p>') }); await C.saveNote(from, { html: '<p>see <a class="ilink" id="lnk1" data-to="nt:' + to + '#sp_t1" href="#/nb/' + nb + "/note/" + to + '#sp_t1">the spot</a></p>' + b.html }); }, fx.nbId, P[0], P[6]);
  await cdp.send("Page.reload"); await sleep(2500); await go(fx, P[0]);
  const linked = await call(cdp, function(){ const a = document.querySelector('#body a.ilink[data-to$="#sp_t1"]'); if (!a) return false; a.click(); return true; }); await sleep(1900); b = await at();
  const spot1 = await call(cdp, function(){ const e = document.getElementById("sp_t1"), p = document.getElementById("paper").getBoundingClientRect(); if (!e) return null; const r = e.getBoundingClientRect(); return { y: Math.round(r.top - p.top), h: Math.round(p.height) }; });
  T.eq("it is the page, and the spot is in the middle of the screen", linked && b.id === P[6] && spot1 && Math.abs(spot1.y - spot1.h / 2) < 140, [linked, P.indexOf(b.id) + 1, b.top, spot1]);

  T.head("a section at its last page:");
  await go(fx, P[5]); await go(fx, P[2]);                                     /* into section two and away again, not by tapping a section */
  if (await ev(cdp, `document.getElementById("paper").getBoundingClientRect().left < 100`)){ await ev(cdp, `document.querySelector(".m5side").click()`); await sleep(600); }
  const sec = name => call(cdp, function(name){ const r = [...document.querySelectorAll("button.row, .row")].filter(e => e.offsetParent && new RegExp("^\\s*" + name).test(e.innerText)); if (r[0]) r[0].click(); return r.length; }, name);
  const hit = await sec("Two"); await sleep(1300); b = await at(); T.eq("tapped: the page last used there, not its first", hit > 0 && b.id === P[5], [hit, P.indexOf(b.id) + 1]);

  T.head("full screen, once chosen, comes back after the app was closed:");
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  const tapAt = async (x, y) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }); await sleep(60); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(700); };
  const full = () => ev(cdp, `!!document.fullscreenElement`);
  /* full screen is given only to somebody's touch, not to a click made by a script */
  const press = async () => { const q = await call(cdp, function(){ const b = document.getElementById("jumpFull"); b.scrollIntoView({ block: "nearest" }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; }); await tapAt(q[0], q[1]); return q; };
  const spot = await press();
  T.eq("the button switches it on", await full(), spot);
  await ev(cdp, `document.exitFullscreen && document.fullscreenElement ? document.exitFullscreen().then(() => 1) : 0`); await sleep(400);
  await cdp.send("Page.reload"); await sleep(2600);
  T.eq("(after closing and opening, a browser never starts in it by itself)", !(await full()));
  const c = await call(cdp, function(){ const r = document.getElementById("paper").getBoundingClientRect(); return [r.left + r.width * .6, r.top + r.height * .5]; });
  await tapAt(c[0], c[1]); T.eq("the first touch brings it back", await full());
  await press(); T.eq("the same button switches it off", !(await full()));
  await cdp.send("Page.reload"); await sleep(2400); await tapAt(c[0], c[1]); T.eq("and then it stays off", !(await full()));
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e)); }
await tab.close();
T.done();
