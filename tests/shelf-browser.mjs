/* The shelf (b245): favourites, several notebooks and folders at once, all notebooks or a list, PDFs from Home, what is new.

   His changes 20, 22, 23 of 29 Dec 2026 ("I should be able to favorite my notebooks", "select these notebooks and move for example copy paste or move
   to another folder", "which builds updated when"), and what is good in his pictures of Samsung Notes (24).
   Run: node tests/browser-run.mjs shelf */
import { openTab, call, ev, sleep, kit } from "./_browser.mjs";
import { readFileSync, writeFileSync } from "node:fs";
const T = kit(), tab = await openTab({ width: 876, height: 1351, dpr: 1, bars: true }), cdp = tab.cdp, SHOT = process.env.MARGIN_SHOT;
const snap = async n => { if (SHOT) writeFileSync(`${SHOT}/shelf_${n}.png`, Buffer.from((await cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64")); };
await ev(cdp, `window.__errs = []; addEventListener("error", e => __errs.push(e.message)); addEventListener("unhandledrejection", e => __errs.push("promise: " + (e.reason && e.reason.message || e.reason))); window.confirm = m => { window.__asked = m; return true; }; 1`);
const until = async (js, ms = 9000) => { for (let t = 0; t < ms; t += 120){ const v = await ev(cdp, js); if (v) return v; await sleep(120); } return null; };
const at = sel => call(cdp, function(sel){ const e = [...document.querySelectorAll(sel)].filter(x => x.offsetParent || getComputedStyle(x).position === "fixed")[0]; if (!e) return null; e.scrollIntoView({ block: "nearest" }); const r = e.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 60), h: r.height, t: r.top, b: r.bottom, l: r.left, r: r.right } : null; }, sel);
const press = async (sel, button = "left") => { const p = await at(sel); if (!p) return false; for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) await cdp.send("Input.dispatchMouseEvent", { type, x: p.x, y: p.y, button: type === "mouseMoved" ? "none" : button, buttons: type === "mousePressed" ? (button === "right" ? 2 : 1) : 0, clickCount: type === "mouseMoved" ? 0 : 1 }); await sleep(260); return true; };
const hold = sel => press(sel, "right");            /* a long press gives the same event on the tablet */
const btn = async words => { const ok = await call(cdp, function(w){ const b = [...document.querySelectorAll("#shBar button")].filter(x => x.textContent === w || x.title === w)[0]; if (!b || b.disabled) return false; b.click(); return true; }, words); await sleep(300); return ok; };
const nb = id => call(cdp, async function(id){ const n = await MarginCore.getNotebook(id); return { name: n.name, dir: n.groupId || null, fav: n.fav || 0, gone: !!n.deletedAt }; }, id);
const home = async () => { await ev(cdp, `location.hash = "#/"`); await sleep(800); await ev(cdp, `(function(){ const a = document.getElementById("homeAll"); if (a && !a.hidden) a.click(); })()`); await sleep(200); };
const said = () => call(cdp, () => { const s = document.getElementById("shSaid"); return s.hidden ? "" : s.querySelector("span").textContent; });
const undo = async () => { await ev(cdp, `document.querySelector("#shSaid button").click()`); await sleep(700); };
const idle = () => until(`!document.body.classList.contains("shpick") && !document.getElementById("shSaid").hidden`, 12000);
try {
  const fx = await call(cdp, async function(){
    const C = MarginCore, tick = () => new Promise(r => setTimeout(r, 5)), F1 = await C.createGroup("Research", "teal"); await tick(); const F2 = await C.createGroup("Courses", "amber"); await tick(); const F3 = await C.createGroup("Papers inside", "blue", F1.id), out = { F1: F1.id, F2: F2.id, F3: F3.id };
    for (const [k, name, dir] of [["A", "Photodiode notes with a long name 27dec26o", null], ["B", "Meeting", null], ["Cc", "Course one", F2.id], ["D", "Deep paper", F3.id]]){ const b = await C.createNotebook(name, "green"); if (dir) await C.updateNotebook(b.id, { groupId: dir }); out[k] = b.id; }
    const s = (await C.sectionsIn(out.A))[0], first = (await C.notesIn(out.A))[0]; await C.createNote(out.A, "S1P2", s.id); await C.saveNote(first.id, { html: "<p>first page</p>" });
    const ink = await C.getPageInk(first.id, { create: true }), st = C.newStroke("pen", "blue", 3); st.pts = [100, 100, .5, 200, 120, .5, 300, 100, .5]; await C.saveAsset(ink.id, { strokes: [st] });
    return out; });
  await cdp.send("Page.reload"); await until(`typeof MarginCore === "object" && document.readyState === "complete"`); await sleep(900); await ev(cdp, `window.confirm = m => { window.__asked = m; return true; }; window.__errs = []; addEventListener("error", e => __errs.push(e.message)); 1`); await home();

  T.head("holding a notebook on Home:");
  const card = id => `#homeBooks .homecard[data-nb="${id}"]`;
  await hold(card(fx.A)); let v = await call(cdp, () => ({ on: document.body.classList.contains("shpick"), n: document.querySelector("#shBar b").textContent, dlg: document.getElementById("nbDlg").open, bar: !document.getElementById("shBar").hidden }));
  T.eq("it is taken, and a bar says what can be done with it", v.on && v.bar && v.n === "1 selected" && !v.dlg, v); await snap("1");
  await press(card(fx.B)); v = await call(cdp, () => ({ n: document.querySelector("#shBar b").textContent, view: document.body.dataset.view, ticks: document.querySelectorAll("#homeBooks .shon").length }));
  T.eq("a tap takes a second one and does not open it", v.n === "2 selected" && v.view === "home" && v.ticks === 2, v);
  const bar = await at("#shBar"), vw = await ev(cdp, "innerWidth"); T.eq("the bar is whole on the screen, its buttons large enough for a finger", bar && bar.l >= 0 && bar.r <= vw && (vw < 800 || bar.h < 70) && (await call(cdp, () => [...document.querySelectorAll("#shBar button")].every(b => b.offsetHeight >= 44))), [bar, vw]);

  T.head("favourites:");
  await btn("Favourite"); await idle(); const a1 = await nb(fx.A), b1 = await nb(fx.B);
  T.eq("both are favourites now, in the order they were taken", a1.fav > 0 && b1.fav > 0 && a1.fav !== b1.fav, [a1, b1]);
  v = await call(cdp, () => ({ row: [...document.querySelectorAll("#homeFavs .shfav b")].map(x => x.textContent), top: document.getElementById("homeFavs").getBoundingClientRect().top, go: document.getElementById("homeFolders").getBoundingClientRect().top, stars: document.querySelectorAll("#homeBooks .shfaved").length }));
  T.eq("they stand first on Home, with a star on their cards below", v.row.length === 2 && v.top < v.go && v.stars === 2, v); T.eq("one line says so, and can be read", /favourites now/.test(await said()) && await call(cdp, () => { const c = getComputedStyle(document.getElementById("shSaid")), n = x => (x.match(/[\d.]+/g) || []).slice(0, 3).reduce((a, v) => a + +v, 0); return Math.abs(n(c.color) - n(c.backgroundColor)) > 350; }), await said()); await snap("2");
  await undo(); T.eq("Undo in that line takes it back", !(await nb(fx.A)).fav && !(await nb(fx.B)).fav && await ev(cdp, `document.getElementById("homeFavs").hidden`));
  await hold(card(fx.A)); await btn("Favourite"); await idle();
  await ev(cdp, `(function(){ const b = document.querySelector(".m5side"); if (b && !document.getElementById("railPane").offsetWidth) b.click(); })()`); await sleep(500);
  v = await call(cdp, () => [...document.querySelectorAll("#notebookList > button")].map(r => [(r.querySelector(".rowtitle") || {}).textContent, (r.querySelector(".count") || {}).textContent || ""]));
  T.eq("and first in the notebook list on the left", v[0][0] === "Favourites" && /^Photodiode/.test(v[1][0]), v); T.eq("a folder says how many notebooks are in it, its inner folders counted", v.some(r => r[0] === "Research" && r[1] === "1") && v.some(r => r[0] === "Courses" && r[1] === "1"), v); await snap("3");
  await press(`#homeFavs .shfav`); await sleep(700); T.eq("a tap on a favourite opens it", await ev(cdp, `location.hash.indexOf("${fx.A}") > 0`), await ev(cdp, "location.hash")); await home();

  T.head("moving:");
  await hold(card(fx.A)); await press(card(fx.B)); await btn("Move"); await sleep(200);
  v = await call(cdp, () => [...document.querySelectorAll("#shDlg .shdir")].map(b => [b.querySelector("b").textContent, b.disabled, parseInt(b.style.paddingLeft, 10)]));
  T.eq("the window shows the folders as they lie in one another; where they are now cannot be chosen", v.length === 4 && v[0][0] === "In no folder" && v[0][1] && v[1][0] === "Research" && v[2][0] === "Papers inside" && v[2][2] > v[1][2] && !v[2][1], v); await snap("4");
  await ev(cdp, `document.querySelector('#shDlg .shdir[data-dir="${fx.F3}"]').click()`); await idle();
  T.eq("both are in the inner folder", (await nb(fx.A)).dir === fx.F3 && (await nb(fx.B)).dir === fx.F3, [await nb(fx.A), await nb(fx.B)]); T.eq("the line names it", /Papers inside/.test(await said()), await said());
  await undo(); T.eq("Undo brings both back to where they were", !(await nb(fx.A)).dir && !(await nb(fx.B)).dir);
  await hold(`#homeFolders .homecard[data-group="${fx.F1}"]`); await btn("Move"); v = await call(cdp, () => [...document.querySelectorAll("#shDlg .shdir")].map(b => [b.querySelector("b").textContent, b.disabled]));
  T.eq("a folder cannot go into itself nor into what is in it", v[1][1] && v[2][1] && !v[3][1], v);
  await ev(cdp, `document.querySelector('#shDlg .shdir[data-dir="${fx.F2}"]').click()`); await idle(); T.eq("a folder goes into another, with everything in it", await call(cdp, async (a, b) => (await MarginCore.getGroup(a)).parentId === b, fx.F1, fx.F2)); await undo(); T.eq("and back", !(await call(cdp, async a => (await MarginCore.getGroup(a)).parentId, fx.F1)));
  await hold(card(fx.B)); await btn("Move"); await ev(cdp, `document.getElementById("shNewDir").value = "Lab book"; document.querySelector("#shDlg .shnew button").click()`); await idle();
  v = await call(cdp, async id => { const g = (await MarginCore.allGroups()).filter(x => x.name === "Lab book")[0], n = await MarginCore.getNotebook(id); return [!!g, g && n.groupId === g.id]; }, fx.B); T.eq("into a new folder, made in the same window", v[0] && v[1], v);

  T.head("copying:");
  await hold(card(fx.A)); await btn("Copy"); await ev(cdp, `document.querySelector('#shDlg .shdir[data-dir="${fx.F2}"]').click()`); await idle();
  const cp = await call(cdp, async function(id, dir){ const C = MarginCore, src = await C.getNotebook(id), all = (await C.allNotebooks()).filter(b => b.id !== id && b.groupId === dir && b.name === src.name)[0]; if (!all) return null; const n = await C.notesIn(all.id), ink = [], as = []; for (const p of n){ const k = await C.getPageInk(p.id); ink.push(((k && k.strokes) || []).length); } return { id: all.id, fav: all.fav || 0, pages: n.length, ink: ink.sort().join(), src: (await C.notesIn(id)).length }; }, fx.A, fx.F2);
  T.eq("in the other folder there is a copy with the same name, all pages and the handwriting", cp && cp.pages === 2 && cp.src === 2 && /1$/.test(cp.ink), cp); T.eq("the copy is no favourite, the original stays where it was", cp && !cp.fav && !(await nb(fx.A)).dir && (await nb(fx.A)).fav > 0);
  await undo(); T.eq("Undo takes the copy away again (to Recently deleted)", cp && (await nb(cp.id)).gone && !(await nb(fx.A)).gone);
  await hold(`#homeFolders .homecard[data-group="${fx.F1}"]`); await btn("Copy"); await ev(cdp, `document.querySelector('#shDlg .shdir[data-dir=""]').click()`); await idle();
  v = await call(cdp, async () => { const C = MarginCore, g = await C.allGroups(), t = g.filter(x => x.name === "Research (copy)")[0], k = t && g.filter(x => x.parentId === t.id)[0], b = k && (await C.allNotebooks()).filter(x => x.groupId === k.id); return [t && t.name, k && k.name, b && b.map(x => x.name)]; }); T.eq("a folder is copied with the folders and notebooks in it", v[0] && v[1] === "Papers inside" && v[2].join() === "Deep paper", v); await undo();

  T.head("deleting:");
  await home(); await hold(card(fx.A)); await btn("Delete"); await idle(); T.eq("it asks first, and says how many pages", /with 2 pages/.test(await ev(cdp, "window.__asked")), await ev(cdp, "window.__asked")); T.eq("the notebook is in Recently deleted", (await nb(fx.A)).gone);
  await undo(); T.eq("Undo brings it back with its pages", !(await nb(fx.A)).gone && await call(cdp, async id => (await MarginCore.notesIn(id)).filter(n => !n.deletedAt).length === 2, fx.A));
  await hold(`#homeFolders .homecard[data-group="${fx.F2}"]`); await btn("Delete"); await idle(); T.eq("a folder taken away leaves what was in it", !(await nb(fx.Cc)).gone && !(await nb(fx.Cc)).dir); await undo(); T.eq("and comes back with it", (await nb(fx.Cc)).dir === fx.F2 && await call(cdp, async id => !(await MarginCore.getGroup(id)).deletedAt, fx.F2), await nb(fx.Cc));

  T.head("the notebooks on Home:");
  await home(); const few = await ev(cdp, `document.querySelectorAll("#homeBooks .homecard").length`), label = await ev(cdp, `document.getElementById("homeEvery").textContent`); await press("#homeEvery"); await sleep(300);
  v = await call(cdp, () => ({ n: document.querySelectorAll("#homeBooks .homecard").length, title: document.getElementById("homeBooksTitle").textContent, sub: [...document.querySelectorAll("#homeBooks .cardcount")].map(x => x.textContent) }));
  T.eq("\u201c" + label + "\u201d brings those in the folders too, each with its folder's name", v.n > few && label === "Show all " + v.n && v.title === "All notebooks" && v.sub.some(x => /Courses/.test(x)), [few, v]);
  await ev(cdp, `[...document.querySelectorAll(".lhbar .m5btn")][0].click()`); await sleep(200); v = await call(cdp, () => [...document.querySelectorAll("#m5Menu .m5item")].map(b => b.textContent)); T.eq("the dots there: select, how they are shown, their order", /^Select/.test(v[0]) && v.some(x => /^A list/.test(x)) && v.some(x => /^By name/.test(x)), v);
  await ev(cdp, `[...document.querySelectorAll("#m5Menu .m5item")].filter(b => /^A list/.test(b.textContent))[0].click()`); await sleep(400);
  v = await call(cdp, id => { const c = document.querySelector('#homeBooks .homecard[data-nb="' + id + '"]'), n = c.querySelector(".cardname"); return { h: c.offsetHeight, w: c.offsetWidth, cut: n.scrollHeight > n.clientHeight + 2 || n.scrollWidth > n.clientWidth + 2 }; }, fx.A); T.eq("as a list a long name stands there whole", v.h < 100 && v.w > 300 && !v.cut, v); await snap("5");
  await ev(cdp, `(function(){ [...document.querySelectorAll(".lhbar .m5btn")][0].click(); [...document.querySelectorAll("#m5Menu .m5item")].filter(b => /^Pictures/.test(b.textContent))[0].click(); document.getElementById("homeEvery").click(); })()`); await sleep(300);

  T.head("a quick note:");
  await home(); const q0 = await at("#homeQuick"); await press("#homeQuick"); await sleep(900); v = await call(cdp, async () => { const id = document.getElementById("body").dataset.noteId, n = id && await MarginCore.getNote(id), b = n && await MarginCore.getNotebook(n.notebookId); return [document.body.dataset.view, b && b.name, document.activeElement && document.activeElement.id]; });
  T.eq("the round button on Home opens a new page in Inbox, ready for the pen (no keyboard)", q0 && q0.b <= await ev(cdp, "innerHeight") && v[0] === "note" && v[1] === "Inbox" && v[2] !== "body", [q0, v]); T.eq("on a page it is not there", !(await at("#homeQuick"))); await home();

  T.head("what is new:");
  const news = JSON.parse(readFileSync(new URL("../news.json", import.meta.url), "utf8"));
  await ev(cdp, `document.querySelector('.m5btn[title="More"]').click()`); await sleep(250); T.eq("it stands behind the three dots", await ev(cdp, `!!document.getElementById("wnBtn")`), await ev(cdp, `[...document.querySelectorAll(".m5btn")].map(b => b.title)`));
  await ev(cdp, `document.getElementById("wnBtn").click()`); await until(`document.querySelectorAll("#wnDlg .wnrow").length > 5`); v = await call(cdp, () => ({ n: document.querySelectorAll("#wnDlg .wnrow").length, first: document.querySelector("#wnDlg .wnrow summary").textContent, days: [...document.querySelectorAll("#wnDlg .wnday")].map(x => x.textContent), open: document.querySelectorAll("#wnDlg .wnrow[open]").length }));
  T.eq("one line for each build, the newest first, day by day", v.n === news.length && v.first.indexOf("b" + news[0].n) === 0 && /^[A-Z][a-z]+day, \d{1,2} [A-Z][a-z]+$/.test(v.days[0]) && v.open === 0, v); await press("#wnDlg .wnrow summary"); await sleep(200);
  v = await call(cdp, () => document.querySelector("#wnDlg .wnrow[open] div") && document.querySelector("#wnDlg .wnrow[open] div").textContent); T.eq("a tap says what you had asked, what was changed and how to try it", v && /You asked:/.test(v) && /Try it:/.test(v), v); await snap("6"); await ev(cdp, `document.getElementById("wnDlg").close()`);
  await ev(cdp, `localStorage.setItem("margin.build", "242")`); await cdp.send("Page.reload"); await until(`typeof MarginCore === "object" && document.readyState === "complete"`); const line = await until(`(function(){ const s = document.getElementById("shSaid"); return s && !s.hidden ? s.textContent : ""; })()`, 14000);
  T.eq("after an update one line says what has come", line && line.indexOf("Nibleaf is now b" + news[0].n) === 0 && /What is new/.test(line), line); await ev(cdp, `document.querySelector("#shSaid button").click()`); await until(`document.querySelectorAll("#wnDlg .wnrow").length > 5`);
  T.eq("its button opens the list, with the ones that are new for you marked", await ev(cdp, `document.querySelectorAll("#wnDlg .wnnew").length`) === news.filter(e => e.n > 242).length); await ev(cdp, `document.getElementById("wnDlg").close()`);
  await cdp.send("Page.reload"); await until(`typeof MarginCore === "object" && document.readyState === "complete"`); await sleep(5000); T.eq("only once", !(await said()), await said());

  T.head("PDFs from Home:");
  await ev(cdp, `window.__errs = []; addEventListener("error", e => __errs.push(e.message)); 1`); await home(); await press(`#homeFolders .homecard[data-group="${fx.F2}"]`); await sleep(300);
  const pdf = words => { const o = [], add = s => o.push(s), c = `BT /F1 20 Tf 40 780 Td (${words}) Tj ET`; add("<< /Type /Catalog /Pages 2 0 R >>"); add("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"); add("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>"); add(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`); add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
    let s = "%PDF-1.4\n"; const a = []; o.forEach((b, i) => { a.push(s.length); s += `${i + 1} 0 obj\n${b}\nendobj\n`; }); const x = s.length; return s + `xref\n0 ${o.length + 1}\n0000000000 65535 f \n` + a.map(n => String(n).padStart(10, "0") + " 00000 n \n").join("") + `trailer << /Size ${o.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`; };
  await call(cdp, function(a, b){ const i = document.getElementById("ffFile"), d = new DataTransfer(); d.items.add(new File([a], "Paper one.pdf", { type: "application/pdf" })); d.items.add(new File([b], "Paper two.pdf", { type: "application/pdf" })); i.files = d.files; i.dispatchEvent(new Event("change", { bubbles: true })); }, pdf("one"), pdf("two"));
  await until(`document.getElementById("ffDlg") && document.getElementById("ffDlg").open`, 15000); v = await call(cdp, () => [...document.querySelectorAll("#ffDlg .ffrow")].slice(0, 2).map(b => [b.querySelector("b").textContent, b.querySelector("small").textContent])); await snap("7");
  T.eq("a new notebook in the open folder stands first, or one for each of them", v[0][0] === "A new notebook" && /in Courses/.test(v[0][1]) && v[1][0] === "A notebook for each of them", v);
  await ev(cdp, `[...document.querySelectorAll("#ffDlg .ffrow")][1].click()`); const two = () => call(cdp, async dir => (await MarginCore.allNotebooks()).filter(b => b.groupId === dir && /^Paper (one|two)$/.test(b.name)).map(b => b.name).sort().join(), fx.F2); for (let i = 0; i < 80 && (await two()) !== "Paper one,Paper two"; i++) await sleep(250); await until(`document.body.dataset.view === "home"`, 15000); await sleep(500);
  T.eq("two PDFs are two notebooks in that folder, and one is back in it on Home", (await two()) === "Paper one,Paper two" && await ev(cdp, `document.getElementById("homeTitle").textContent === "Courses"`), [await two(), await ev(cdp, `document.getElementById("homeTitle").textContent`)]);
  T.eq("no error on the way", (await ev(cdp, "window.__errs")).length === 0, await ev(cdp, "window.__errs"));
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e)); }
finally { await tab.close(); }
T.done();
