/* The lists and home (b217): a page is found by how it looks.

   Measured on b216 with this same suite: no picture anywhere, the first page of the list 168 px below
   the top of its pane (now 100), a day written as "1d ago", page 10 in the middle of the list, home an
   empty grey field beside its folders: 5 passed, 17 failed, then it could not go on.

   Everything is asked of the screen or of storage, so the same questions can be put to an older build.
   Run: node tests/browser-run.mjs lists */
import { openTab, makeFixture, openNote, penStroke, line, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const SIZES = process.env.MARGIN_W ? [[+process.env.MARGIN_W, +process.env.MARGIN_H]] : [[779, 1244], [1244, 779]];
const hush = cdp => call(cdp, function(){ if (!document.getElementById("hush")){ const s = document.createElement("style"); s.id = "hush"; s.textContent = ".notice, #favBar, #jumpBar{display:none !important}"; document.head.appendChild(s); } });
const lists = async cdp => { await hush(cdp); await call(cdp, function(){ if (!document.getElementById("noteList").offsetWidth){ const b = document.querySelector(".m5side"); if (b) b.click(); } }); await sleep(500); };
const list = cdp => call(cdp, function(){
  const h = document.getElementById("noteList"), p = document.getElementById("listPane").getBoundingClientRect(), H = h.getBoundingClientRect(), rows = [...h.querySelectorAll("button.row")], r0 = rows[0] && rows[0].getBoundingClientRect(), seen = rows.filter(b => { const r = (b.querySelector(".pgpic") || b).getBoundingClientRect(); return r.bottom > H.top + 4 && r.top < H.bottom - 4; }), c = h.querySelector('[aria-current="true"]'), cr = c && c.getBoundingClientRect();
  const drawn = b => { const v = b.querySelector(".pgpic canvas"); if (!v) return 0; const d = v.getContext("2d").getImageData(0, 0, v.width, v.height).data, a = [d[0], d[1], d[2]]; let k = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - a[0]) + Math.abs(d[i+1] - a[1]) + Math.abs(d[i+2] - a[2]) > 60) k++; return k; };
  return { n: rows.length, first: r0 ? Math.round(r0.top - p.top) : null, tops: rows.slice(0, 8).map(b => Math.round(b.getBoundingClientRect().top)), names: rows.map(b => (b.querySelector(".rowtitle") || {}).textContent), when: rows.map(b => (b.querySelector(".when") || {}).textContent), box: rows.filter(b => b.querySelector(".pgpic")).length,
    seen: seen.length, drawn: seen.filter(b => drawn(b) > 40).length, canv: h.querySelectorAll("canvas").length, cols: new Set(rows.slice(0, 12).map(b => Math.round(b.getBoundingClientRect().left))).size, cur: c ? (c.querySelector(".rowtitle") || {}).textContent : null, curIn: !!cr && cr.top >= H.top - 2 && cr.bottom <= H.bottom + 2, count: (document.querySelector(".lhcount") || {}).textContent };
});
const settle = async (cdp, ms = 9000) => { const t = Date.now(); let s; do { await sleep(250); s = await list(cdp); } while (s.drawn < s.seen && Date.now() - t < ms); return s; };
const menu = async (cdp, title, words) => call(cdp, function(title, words){ const b = [...document.querySelectorAll("#listPane .m5btn, .homeboard .m5btn")].find(b => b.title === title); if (!b) return null; b.click(); const i = [...document.querySelectorAll("#m5Menu .m5item")]; const r = i.map(x => x.textContent); if (words){ const x = i.find(x => x.textContent === words); if (x) x.click(); } else b.click(); return r; }, title, words);
const stamps = (cdp, ids) => call(cdp, async function(ids){ const out = []; for (const id of ids){ const n = await MarginCore.getNote(id), a = await MarginCore.getPageInk(id); out.push([n.lastEdited, (n.html || "").length, a ? a.id + a.lastEdited + (a.strokes || []).length : "none"].join("/")); } return out.join(" "); }, ids);
const pix = (cdp, id) => call(cdp, function(id){ const v = document.querySelector('#noteList [data-note="' + id + '"] canvas'); if (!v) return ""; const d = v.getContext("2d").getImageData(0, 0, v.width, v.height).data; let h = 7; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i+1] * 3) | 0; return String(h); }, id);

try {
  for (const [w, h] of SIZES){
    const tab = await openTab({ width: w, height: h, dpr: 1 }), cdp = tab.cdp, name = w > h ? "sideways" : "upright";
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__errs = []; window.addEventListener("error", e => __errs.push(String(e.message))); const ce = console.error; console.error = function(){ __errs.push([].map.call(arguments, String).join(" ")); ce.apply(console, arguments); };` });
    await call(cdp, async function(){ await MarginCore.setMeta("sort", "edited"); const c = await MarginCore.getMeta("cfg", null); if (c){ c.listView = "rows"; c.homeSort = "own"; await MarginCore.setMeta("cfg", c); } });
    const fx = await makeFixture(cdp, { pages: 14, lines: 9 }), P = fx.pages;
    /* one page with nothing on it, one with a picture, ages from today to last year */
    const extra = await call(cdp, async function(nbId, ids){
      const C = MarginCore, s = (await C.sectionsIn(nbId))[0], e = await C.createNote(nbId, "S1P15", s.id);
      const blob = await new Promise(r => { const c = document.createElement("canvas"); c.width = 400; c.height = 300; const x = c.getContext("2d"); x.fillStyle = "#c02020"; x.fillRect(0, 0, 400, 300); c.toBlob(r, "image/png"); });
      const a = await C.createImage(ids[5], blob, 400, 300), n = await C.getNote(ids[5]); await C.saveNote(ids[5], { html: '<figure class="imgblock" data-img="' + a.id + '" style="width:70%" contenteditable="false"><img alt=""></figure>' + n.html });
      const ages = [0.02, 1, 3, 20, 60, 500]; let i = 0; for (const id of ids){ const n = await C.getNote(id); n.lastEdited = Date.now() - ages[i % 6] * 864e5 - i * 1000; await C.putRaw("notes", n); i++; }
      return e.id;
    }, fx.nbId, P.map(p => p.id));
    const all = P.map(p => p.id).concat([extra]);
    await openNote(cdp, fx, 2, { immerse: false }); await sleep(800);
    const before = await stamps(cdp, all);

    T.head(`${name}, the page list:`);
    await lists(cdp); let s = await list(cdp);
    T.eq("every page has its box for a picture", s.n === 15 && s.box === 15, [s.n, s.box]);
    T.eq("the first page stands close under the head", s.first !== null && s.first <= 116, s.first);
    const tops = s.tops.join(); s = await settle(cdp);
    T.eq("the pictures in sight are drawn (words, handwriting)", s.seen >= 4 && s.drawn >= s.seen - 1, [s.seen, s.drawn]);
    T.eq("and nothing moved while they came", s.tops.join() === tops, [tops, s.tops.join()]);
    T.eq("a day is said in words", s.when.every(x => /^(Just now|\d\d:\d\d|Yesterday|Mon|Tue|Wed|Thu|Fri|Sat|Sun|\d{1,2} [A-Z][a-z]{2}( \d{4})?)$/.test(x)), s.when.slice(0, 6));
    T.eq("which page of how many is said on top", /^\d+ of 15$/.test(s.count || ""), s.count);

    T.head("in page order:");
    const m1 = await menu(cdp, "Order of the pages", "In page order"); await sleep(500); s = await list(cdp);
    T.eq("page 10 comes after page 9", !!m1 && s.names.map(x => Number((/P(\d+)/.exec(x) || [])[1])).join() === "1,2,3,4,5,6,7,8,9,10,11,12,13,14,15", s.names);
    T.eq("the open page is the third of them, and in sight", s.count === "3 of 15" && s.curIn, [s.count, s.curIn]);
    await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${P[12].id}"`); await sleep(1500); await lists(cdp); s = await list(cdp);
    T.eq("another page is opened: the list goes along", s.cur === "S1P13" && s.curIn, [s.cur, s.curIn]);

    T.head("a picture follows its page:");
    await settle(cdp); const was = await pix(cdp, P[12].id);
    await ev(cdp, `location.hash = "#/nb/${fx.nbId}/note/${P[11].id}"`); await sleep(1800); await lists(cdp); await settle(cdp); const old = await pix(cdp, P[11].id);
    const box = await call(cdp, function(){ const r = document.querySelector("#paper .sheet").getBoundingClientRect(), p = document.getElementById("paper").getBoundingClientRect(); return [Math.max(r.left, p.left), p.top, p.right, p.bottom]; });
    await penStroke(cdp, line(box[0] + 40, box[1] + 60, Math.min(box[2] - 60, box[0] + 260), box[1] + 200, 24)); await sleep(3600); await lists(cdp); await settle(cdp); await sleep(900);
    T.eq("written on, it is drawn again", !!old && (await pix(cdp, P[11].id)) !== old, [old, await pix(cdp, P[11].id)]);
    T.eq("the others stay as they are", !!was && (await pix(cdp, P[12].id)) === was, [was, await pix(cdp, P[12].id)]);
    const red = await call(cdp, function(id){ const h = document.getElementById("noteList"), b = h.querySelector('[data-note="' + id + '"]'); if (!b) return -1; b.scrollIntoView({ block: "center" }); return new Promise(r => setTimeout(function(){ const v = b.querySelector("canvas") || (h.querySelector('[data-note="' + id + '"] canvas')); if (!v) return r(-2); const d = v.getContext("2d").getImageData(0, 0, v.width, v.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i+1] < 80 && d[i+2] < 80) k++; r(k); }, 2500)); }, P[5].id);
    T.eq("a picture on the page is in its picture", red > 300, red);

    T.head("small, large, names only:");
    await menu(cdp, "Pictures or names", "Large pictures"); await sleep(400); s = await settle(cdp);
    T.eq("large ones stand beside each other", s.cols >= 2 && s.drawn >= s.seen - 2 && s.seen >= 2, [s.cols, s.seen, s.drawn]);
    await menu(cdp, "Pictures or names", "Names only"); await sleep(400); s = await list(cdp);
    T.eq("names only: no pictures, the days still there", s.box === 0 && s.when.length === 15 && s.when.every(Boolean), [s.box, s.when.length]);
    await openNote(cdp, fx, 2, { immerse: false }); await sleep(600); await lists(cdp); s = await list(cdp);
    T.eq("after a restart it is still so, and still in page order", s.box === 0 && s.names[9] === "S1P10", [s.box, s.names[9]]);
    await menu(cdp, "Pictures or names", "Small pictures"); await sleep(400);

    T.head("nothing is lost from the head of the list:");
    const m2 = await menu(cdp, "This notebook");
    T.eq("select, insert, open a file, chunk, number, name and colour, fold: behind the dots", !!m2 && "Select|Insert|Open a file|Give pages to Claude|chunk|Number|Name and colour|Fold".split("|").every(w => m2.some(x => x.includes(w))), m2);
    await menu(cdp, "This notebook", "Select pages"); await sleep(400);
    await call(cdp, function(){ document.querySelectorAll("#noteList button.row")[1].click(); }); await sleep(300);
    T.eq("pages can be ticked", await call(cdp, function(){ return !document.getElementById("pickBar").hidden && /^1 /.test(document.getElementById("pickCount").textContent) && document.querySelectorAll("#noteList .tick.on").length === 1; }));
    await call(cdp, function(){ document.getElementById("pickCancel").click(); }); await sleep(300);
    await call(cdp, function(){ const f = document.getElementById("filter"); f.value = "P7"; f.dispatchEvent(new Event("input", { bubbles: true })); }); await sleep(500);
    T.eq("finding in the notebook still works", (await list(cdp)).names.join() === "S1P7", (await list(cdp)).names);
    await call(cdp, function(){ const f = document.getElementById("filter"); f.value = ""; f.dispatchEvent(new Event("input", { bubbles: true })); }); await sleep(400);

    T.head("home:");
    await ev(cdp, `location.hash = "#/"`); await sleep(1500); await hush(cdp);
    const home = () => call(cdp, function(){ const g = document.getElementById("lhGo"), v = [...document.querySelectorAll("#homeBooks .homecard")], c = g ? [...g.querySelectorAll(".lhcard")] : []; return { go: g && !g.hidden ? c.length : 0, cards: c.map(b => b.querySelector("b").textContent + " | " + b.querySelector(".lhsub").textContent).slice(0, 3), goPics: c.filter(b => b.querySelector("canvas")).length, books: v.length, covers: v.filter(b => b.querySelector("canvas")).length, seen: v.filter(b => { const r = b.getBoundingClientRect(); return r.width && r.top < innerHeight; }).length, sub: v.map(b => b.querySelector(".cardcount").textContent), names: v.map(b => b.querySelector(".cardname").textContent) }; });
    const t0 = Date.now(); let q; do { await sleep(300); q = await home(); } while ((q.covers < Math.min(q.seen, 6) || q.goPics < Math.min(q.go, 4)) && Date.now() - t0 < 12000);
    T.eq("the pages opened lately come first, each with its picture, notebook and day", q.go >= 2 && q.goPics >= Math.min(q.go, 4) && / \u00b7 /.test(q.cards[0]), [q.go, q.goPics, q.cards]);
    T.eq("a notebook shows its first page, how many pages, and the day", q.books >= 1 && q.covers >= Math.min(q.seen, 6) && q.sub.every(x => /page/.test(x)), [q.books, q.seen, q.covers, q.sub.slice(0, 3)]);
    await menu(cdp, "Order of the notebooks", "By name"); await sleep(400); q = await home(); const sorted = q.names.slice().sort((a, b) => a.toLowerCase() < b.toLowerCase() ? -1 : 1);
    T.eq("they can be put in order by name", q.names.join() === sorted.join(), q.names.slice(0, 4));
    await menu(cdp, "Order of the notebooks", "In my own order"); await sleep(300);
    await call(cdp, function(){ document.querySelector(".lhcard").click(); }); await sleep(1200);
    T.eq("a tap on a page goes on with it", await call(cdp, function(){ return /^#\/nb\/.+\/note\/.+/.test(location.hash) && document.body.dataset.view === "note"; }));

    T.head("a long notebook:");
    const long = await call(cdp, async function(){
      const C = MarginCore, nb = await C.createNotebook("__long " + Date.now(), "blue"), s = (await C.sectionsIn(nb.id))[0], first = (await C.notesIn(nb.id))[0], ids = [first.id];
      for (let i = 2; i <= 160; i++){ const n = await C.createNote(nb.id, "S1P" + i, s.id); ids.push(n.id); await C.saveNote(n.id, { html: "<p>page " + i + " of a long notebook</p>" }); }
      return { nbId: nb.id, ids };
    });
    await ev(cdp, `location.hash = "#/nb/${long.nbId}/note/${long.ids[3]}"`); await sleep(2500); await lists(cdp);
    await menu(cdp, "Pictures or names", "Large pictures"); await sleep(1200);
    const slid = await call(cdp, function(){ return new Promise(function(done){ const h = document.getElementById("noteList"); let worst = 0, last = performance.now(), n = 0; function step(){ const t = performance.now(); worst = Math.max(worst, t - last); last = t; h.scrollTop += 220; if (++n < 90) requestAnimationFrame(step); else done(Math.round(worst)); } requestAnimationFrame(step); }); });
    await sleep(900); s = await list(cdp);
    T.eq("160 large pictures: only those near the screen hold any dots", s.n === 160 && s.canv > 0 && s.canv < 40, [s.n, s.canv]);
    T.eq("and the list slides without a hitch", slid < 120, slid + " ms");
    await menu(cdp, "Pictures or names", "Small pictures"); await sleep(300);

    T.head("only looked at, never written to:");
    const after = await stamps(cdp, all), skip = P[11].id;
    const same = (a, b) => a.split(" ").filter((x, i) => all[i] !== skip && x !== b.split(" ")[i]).length;
    T.eq("every other page is as it was stored, and the empty one got nothing", same(before, after) === 0, same(before, after));
    const errs = await ev(cdp, `(window.__errs || []).filter(e => !/favicon|manifest|ERR_/.test(e))`); T.eq("no error on the way", errs.length === 0, errs.slice(0, 3));
    await call(cdp, async function(a){ await MarginCore.setMeta("sort", "edited"); for (const id of a) try { await MarginCore.deleteNotebook(id); } catch (e) {} }, [long.nbId]);
    await tab.close();
  }
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 500)); }
T.done("lists");
