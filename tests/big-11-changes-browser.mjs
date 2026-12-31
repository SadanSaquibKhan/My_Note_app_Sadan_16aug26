/* What he wants changed (big reading, helper 11): a change must not get lost in the window that takes it.
   1. His own words may name an earlier build ("what you have done in b245 does not work"): only the line Claude adds means "done".
   2. "Open the builder chat" saves and leaves the window open: its button must be a button again.
   3. What he types while "Saving…" stands there stays.
   4. Lists that cannot be read for a moment do not throw the saved change away.
   Run: node tests/browser-run.mjs big-11 */
import { openTab, makeFixture, openNote, call, ev, sleep, kit, waitFor } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 876, height: 1351, dpr: 1, bars: true }), cdp = tab.cdp;
await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__opened = []; window.open = function(u){ __opened.push(String(u)); return null; };
  try { Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => Promise.resolve() } }); } catch (e) {}` });
const press = words => call(cdp, function(words){ const b = [...document.querySelectorAll("#cgDlg button")].find(b => b.offsetParent !== null && new RegExp(words, "i").test(b.textContent + " " + (b.getAttribute("aria-label") || ""))); if (!b || b.disabled) return false; b.click(); return true; }, words);
const type = (t, more) => call(cdp, function(t, more){ const e = document.getElementById("cgText"); e.value = more ? e.value + t : t; e.dispatchEvent(new Event("input")); }, t, !!more);
const win = () => call(cdp, function(){ const d = document.getElementById("cgDlg"), t = document.getElementById("cgText"), s = d.querySelector(".tcgo"); return { open: d.open, words: t ? t.value : null, kept: localStorage.getItem("margin-change") || "", save: s ? s.textContent : "", dead: s ? s.disabled : null, pics: d.querySelectorAll(".cgpic").length, foot: [...d.querySelectorAll(".cgfoot .ffrow")].map(b => b.textContent) }; });
const book = () => call(cdp, async function(){ const C = MarginCore, nb = (await C.allNotebooks()).find(b => b.name === "Margin changes"); if (!nb) return []; const secs = await C.sectionsIn(nb.id); return (await C.notesIn(nb.id)).map(n => ({ id: n.id, title: n.title, html: n.html, sec: (secs.find(s => s.id === n.sectionId) || {}).name })).sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true })); });
const open = async () => { await call(cdp, function(){ const d = document.getElementById("cgDlg"); if (!d.open) document.getElementById("cgBtn").click(); }); await waitFor(cdp, `document.getElementById("cgDlg").open && document.querySelectorAll("#cgDlg .cgpic img").length > 0`, "the window", 15000).catch(() => null); };
const shut = async () => { await call(cdp, function(){ const d = document.getElementById("cgDlg"); if (d.open) d.close(); }); await sleep(150); };
const saved = n => waitFor(cdp, `(async () => { const C = MarginCore, nb = (await C.allNotebooks()).find(b => b.name === "Margin changes"); return !!nb && (await C.notesIn(nb.id)).filter(n => /cgwhere/.test(n.html || "")).length >= ${n}; })()`, "change " + n, 15000).catch(() => null);

try {
  const fx = await makeFixture(cdp, { pages: 2, lines: 6 }); await openNote(cdp, fx, 0, { immerse: false }); await sleep(600);

  T.head("his words name an earlier build:");
  await open(); await type("What you have done in b245 does not work: the bar is still too wide."); await press("^Save"); await saved(1); await sleep(900); await shut();
  await open(); await sleep(900); let b = await book(), w = await win();
  T.eq("the change waits in \u201cOpen\u201d", b.length === 1 && b[0].sec === "Open", b.map(p => [p.title, p.sec]));
  T.eq("the window says that it waits, not that it is done", /One change is waiting/.test(w.foot.join(" ")) && !/is done/.test(w.foot.join(" ")), w.foot); await shut();

  T.head("Claude says that it is done, on the page itself:");
  await call(cdp, async function(id, html){ await MarginCore.saveNote(id, { html: html + '<p class="fromclaude" data-add="add_x1">From Claude \u00b7 30 Dec 2026</p><p>Done in b247: the bar is as wide as the page.</p>' }); }, b[0].id, b[0].html);
  await open(); await sleep(900); b = await book(); w = await win();
  T.eq("it goes to \u201cDone\u201d, and the window names the build", b[0].sec === "Done" && /in b247/.test(w.foot.join(" ")), [b[0].sec, w.foot]); await shut();

  T.head("saved on the way to the builder chat:");
  await open(); await type("Second thing"); await press("Open the builder chat"); await waitFor(cdp, `__opened.length > 0 || /Ready\\. Tap once more/.test(document.getElementById("cgDlg").textContent)`, "the chat", 20000).catch(() => null); await sleep(300); w = await win();
  T.eq("the window is still open, empty, and its button can be used", w.open && w.words === "" && w.save === "Save" && w.dead === false && w.pics === 0, w);
  await type("Third thing"); const went = await press("^Save"); await sleep(1500); b = await book();
  T.eq("the next change is saved out of the same window", went && b.some(p => /Third thing/.test(p.html)), [went, b.map(p => p.html.slice(0, 40))]); await shut();

  T.head("he types on while it is being saved (a slow disk):");
  await call(cdp, function(){ const C = MarginCore, was = C.createNote; C.createNote = function(){ const a = arguments; C.createNote = was; return new Promise(r => setTimeout(r, 900)).then(() => was.apply(C, a)); }; });
  await open(); await type("Fourth thing"); await press("^Save"); await sleep(350); await type(" and this came later", true); await sleep(2500); w = await win(); b = await book();
  const all = b.map(p => p.html).join(" ") + " " + (w.open ? w.words : "") + " " + w.kept;
  T.eq("what came after the tap is not gone", /Fourth thing/.test(b.map(p => p.html).join(" ")) && /and this came later/.test(all), [w.words, w.kept]);
  T.eq("and what is saved does not stand there a second time", !/Fourth/.test(w.kept), w.kept); await shut();

  T.head("the lists cannot be read right after the saving:");
  await call(cdp, function(){ localStorage.removeItem("margin-change"); const C = MarginCore, put = C.saveNote, trash = C.trash; C.saveNote = function(id, patch){ const mine = patch && /cgwhere/.test(patch.html || ""); return put.apply(C, arguments).then(r => { if (mine){ C.saveNote = put; C.trash = () => Promise.reject(new Error("made up: storage is busy")); setTimeout(() => { C.trash = trash; }, 700); } return r; }); }; });
  await open(); await type("Fifth thing"); await press("^Save"); await sleep(2500); w = await win(); b = await book();
  T.eq("the change is there all the same", b.some(p => /Fifth thing/.test(p.html) && p.sec === "Open"), [b.map(p => p.title), w.words, w.kept]);
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e)); }
finally { await tab.close(); T.done(); }
