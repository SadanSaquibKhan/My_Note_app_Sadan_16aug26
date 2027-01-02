/* What a working sheet is called, and the sign that stands for it in the words of its page (2 Jan 2027). "Try it here w1" instead of "Tryitherew1"; a drawn sign that leaves the line it stands in as high as it was.
   A sign set by an earlier build must keep its name and its size to the pixel: another width could turn a line over, and the handwriting above would stand on other words. Run: node tests/browser-run.mjs sheetsign */
import { openTab, call, ev, sleep, waitFor, kit, APP } from "./_browser.mjs";
const T = kit(), tab = await openTab({ width: 1280, height: 800 }), cdp = tab.cdp;
try {
  const fx = await call(cdp, async function(){
    const C = MarginCore, nb = await C.createNotebook("__test signs"), p = (await C.notesIn(nb.id))[0], w1 = await C.addPracticePage(p.id), w2 = await C.addPracticePage(p.id);
    const sign = (id, kind, look) => '<span class="pracpin"' + (look ? ' data-look="2"' : "") + ' data-pracid="' + id + '" data-kind="' + kind + '" contenteditable="false"></span>';
    await C.saveNote(p.id, { title: "Try it here", html: "<p>plain words in a line</p><p>old " + sign(w1.id, "working") + " words</p><p>new " + sign(w2.id, "working", 1) + " words</p><p>old " + sign("smx", "summary") + " words</p><p>new " + sign("smy", "summary", 1) + " words</p>" });
    return { nb: nb.id, p: p.id, w1: w1.id, w2: w2.id, names: [C.workingName({ title: "S2P3" }, 1), C.workingName({ title: "L01p6" }, 0), C.workingName({ title: "Chapter 3" }, 0), C.workingName({ title: "Photosynthesis and respiration" }, 0), C.workingName({ title: "" }, 0), w1.title] };
  });
  T.eq("names: S2P3w2 and L01p6w1 as ever; a title of its own stays readable", JSON.stringify(fx.names) === JSON.stringify(["S2P3w2", "L01p6w1", "Chapter 3 w1", "Photosynthesis w1", "Pw1", fx.names[5]]), fx.names);
  await cdp.send("Page.navigate", { url: `${APP}?t=${Date.now()}#/nb/${fx.nb}/note/${fx.p}` }); await waitFor(cdp, `document.querySelectorAll("#body span.pracpin[data-name]").length === 4`, "the page with its signs"); await sleep(900);
  const m = await call(cdp, function(){
    const size = e => { const r = e.getBoundingClientRect(); return [r.width, r.height].map(v => Math.round(v * 10) / 10); }, body = document.getElementById("body");
    /* the sign exactly as b264 drew it, written out here, in a line of its own */
    const then = (name, glyph) => { const p = document.createElement("p"), e = document.createElement("span"), g = document.createElement("span"), n = document.createElement("span"); g.textContent = glyph; g.style.fontSize = "14px"; n.textContent = name; e.append(g, n);
      e.style.cssText = "display:inline-flex; align-items:center; gap:6px; min-height:28px; padding:3px 10px 3px 8px; margin:0 4px; border:2px solid red; border-radius:16px; font-family:var(--mono); font-size:12px; letter-spacing:.04em; vertical-align:middle"; p.append(e); body.append(p); const o = [...size(e), size(p)[1]]; p.remove(); return o; };
    return { signs: [...body.querySelectorAll("span.pracpin")].map(e => [e.getAttribute("data-name"), ...size(e), getComputedStyle(e).fontFamily.split(",")[0].replace(/"/g, "")]), lines: [...body.querySelectorAll(":scope > p")].map(p => size(p)[1]), then: [then("Tryitherew1", "\u25E7"), then("Short note", "\u2637")] };
  });
  const [o1, n1, o2, n2] = m.signs, k = m.lines[0] / 28;                              /* a line of plain words is 28 high in the page's own measure: that gives the scale of this screen */
  T.eq("a sign from before: its old name, its old letters", o1[0] === "Tryitherew1" && !/Inter/.test(o1[3]), m.signs);
  T.eq("  and its old size to a tenth of a pixel, and the line with it", [o1, o2].every((o, i) => Math.abs(o[1] - m.then[i][0]) <= .11 && Math.abs(o[2] - m.then[i][1]) <= .11) && Math.abs(m.lines[1] - m.then[0][2]) <= .11, m);
  T.eq("a sign set now: the readable name, the letters of the app", n1[0] === "Try it here w2" && /Inter/.test(n1[3]), m.signs);
  T.eq("  it does not stretch its line: as high as a line of plain words", Math.abs(m.lines[2] - m.lines[0]) < .6 && Math.abs(m.lines[4] - m.lines[0]) < .6, m.lines);
  T.eq("  (the old one does, and must go on doing so)", m.lines[1] > m.lines[0] + 4, m.lines);
  T.eq("  a finger has 30 to hit, in the page's measure", n1[2] / k >= 30, [n1, k]);
  /* a sign that the app sets itself is one of the new kind */
  const made = await call(cdp, async function(){ const b = document.getElementById("body"), before = b.querySelectorAll("span.pracpin").length; document.getElementById("pracBtn").click(); await new Promise(r => setTimeout(r, 1200)); return [before, b.querySelectorAll("span.pracpin").length, document.body.className.includes("m5")]; });
  T.eq("(the sheet opens beside it)", made[0] === 4 && made[2], made);
  /* dark paper: the words on the sign can be read */
  const dark = await call(cdp, async function(){ document.body.classList.add("dark"); await new Promise(r => setTimeout(r, 200)); const out = [...document.querySelectorAll("#body span.pracpin:not(.on)")].map(e => getComputedStyle(e).color); document.body.classList.remove("dark"); return out; });
  T.eq("on dark paper its words are light", dark.length > 0 && dark.every(c => { const v = (c.match(/[\d.]+/g) || []).map(Number); return v.length >= 3 && v[0] + v[1] + v[2] > 420; }), dark);

  const letter = await call(cdp, async function(){ document.body.classList.add("dark"); await new Promise(r => setTimeout(r, 200)); const lum = c => { const v = (c.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(x => { x = x / 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
    const e = document.createElement("button"); e.className = "jumpnb"; e.textContent = "A"; e.style.background = "var(--hl-blue)"; document.body.append(e); const s = getComputedStyle(e), a = lum(s.color), b = lum(s.backgroundColor); e.remove(); document.body.classList.remove("dark"); return [s.color, s.backgroundColor, Math.round((Math.max(a, b) + .05) / (Math.min(a, b) + .05) * 10) / 10]; });
  T.eq("  and so is the letter of a notebook in the strip", letter[2] >= 4.5, letter);

  /* the number beside "All rough working": none until it is known, then the right one */
  await ev(cdp, `document.getElementById("chromeHome").click(); 1`); await sleep(600); const c0 = await ev(cdp, `document.getElementById("pracAllCount").textContent`);
  await call(cdp, async function(id){ await MarginCore.saveNote(id, { html: "<p>worked out</p>" }); }, fx.w1);
  await ev(cdp, `document.getElementById("pracAllRow").click(); 1`); await sleep(900); const c1 = await call(cdp, () => [document.getElementById("pracAllCount").textContent, document.querySelectorAll("#noteList .row").length]);
  T.eq("All rough working: no number before it is counted, then as many as the list shows", c0 === "" && c1[1] > 0 && c1[0] === String(c1[1]), [c0, c1]);

  /* the small menus in the dress of the rest */
  const dress = await call(cdp, () => ["pracMenu", "holdMenu", "imgMenu"].map(i => { const e = document.getElementById(i), was = e.hidden; e.hidden = false; const s = getComputedStyle(e), o = [parseFloat(s.borderRadius), s.borderTopColor]; e.hidden = was; return o; }));
  T.eq("the menus beside a finger have round corners and no black line", dress.every(d => d[0] >= 12 && !/rgb\((\d|1\d|2\d|3\d), /.test(d[1])), dress);
  await ev(cdp, `document.getElementById("chromeHome").click(); 1`); await sleep(700);
  const signs = await call(cdp, () => ["weakRow", "pracAllRow", "marksRow", "starredRow", "trashRow"].map(i => { const e = document.querySelector("#" + i + " .swatch"), s = getComputedStyle(e); return [e.offsetWidth, (s.maskImage || s.webkitMaskImage || "none").slice(0, 20)]; }));
  T.eq("the five lists have drawn signs", signs.every(s => s[0] === 17 && /^url/.test(s[1])), signs);
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 400)); } finally { await tab.close(); T.done(); }
