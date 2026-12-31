/* The pens of one's own (b216): a saved pen is a whole pen, a second tap changes that pen.

   Measured on b215 with this same suite: four places and no fifth, a new pen in the row only by
   writing over one of the four, six thicknesses and nothing between them, a colour of one's own
   forgotten with the next one, no pen that ignores the press unless every pen does.

   Everything is asked of the screen or of storage, so the same questions can be put to an older build.
   Run: node tests/browser-run.mjs pens */
import { openTab, makeFixture, openNote, call, ev, sleep, kit } from "./_browser.mjs";
const T = kit();
const SIZES = process.env.MARGIN_W ? [[+process.env.MARGIN_W, +process.env.MARGIN_H]] : [[779, 1244], [1244, 779]];
const mouse = (cdp, type, x, y, o = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !o.buttons ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1, ...o });
const hush = cdp => call(cdp, function(){ if (!document.getElementById("hush")){ const s = document.createElement("style"); s.id = "hush"; s.textContent = ".notice, #favBar, #jumpBar, .edgestack{display:none !important}"; document.head.appendChild(s); } });
const near = async (cdp, w, h) => { await hush(cdp); for (let i = 0; i < 6; i++){ await mouse(cdp, "mouseMoved", w * .85 + i, h * .72 + i, { pointerType: "pen" }); await sleep(30); } await sleep(700); };
const at = (cdp, css) => call(cdp, function(css){ const e = [...document.querySelectorAll(css)].find(e => e.getBoundingClientRect().width); if (!e) return null; const f = e.closest(".m5favs"); if (f && f.scrollWidth > f.clientWidth) e.scrollIntoView({ block: "nearest", inline: "nearest" }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, css);
const tap = async (cdp, css) => { const p = await at(cdp, css); if (!p) return false; await mouse(cdp, "mouseMoved", p[0], p[1]); await mouse(cdp, "mousePressed", p[0], p[1], { buttons: 1 }); await sleep(30); await mouse(cdp, "mouseReleased", p[0], p[1]); await sleep(300); return true; };
/* a line with the pen, pressed softly at its ends and hard in the middle */
const pen = async (cdp, x0, x1, y) => { const n = 24, f = i => .18 + .6 * Math.sin(Math.PI * i / n);
  await mouse(cdp, "mouseMoved", x0, y, { pointerType: "pen" }); await mouse(cdp, "mousePressed", x0, y, { pointerType: "pen", buttons: 1, force: f(0) });
  for (let i = 1; i <= n; i++){ await mouse(cdp, "mouseMoved", x0 + (x1 - x0) * i / n, y + 5 * Math.sin(i / 2), { pointerType: "pen", buttons: 1, force: f(i) }); await sleep(9); }
  await mouse(cdp, "mouseReleased", x1, y, { pointerType: "pen" }); await sleep(900); };
const row = cdp => call(cdp, async function(){
  const f = document.querySelector(".m5favs"), t = document.getElementById("inkTools"), b = [...document.querySelectorAll(".m5fav")], pop = document.getElementById("favPop"), r = pop.getBoundingClientRect(), tr = t.getBoundingClientRect(), num = pop.querySelector(".m5num b");
  return { n: b.length, on: b.map((e, i) => e.getAttribute("aria-pressed") === "true" ? i : -1).filter(i => i >= 0), names: b.map(e => e.title.split(". ")[0]), over: t.scrollWidth - t.clientWidth, slides: f ? f.scrollWidth - f.clientWidth : 0, inside: tr.left >= 0 && tr.right <= innerWidth + 1,
    colours: !!document.getElementById("inkColours").offsetWidth, pop: !pop.hidden && r.width > 0, popIn: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, mm: num ? num.textContent : "", kinds: [...pop.querySelectorAll("[data-kind]")].map(e => e.dataset.kind + (e.getAttribute("aria-pressed") === "true" ? "*" : "")),
    own: [...(pop.querySelector(".m5pal .m5cols") || pop).querySelectorAll('.swatchbtn[data-colour^="#"]')].map(e => e.dataset.colour), kept: await MarginCore.getMeta("presets", null), tool: (document.querySelector('[id^="tool_"][aria-pressed="true"]') || {}).id };
});
const strokes = (cdp, id) => call(cdp, async function(id){ const a = await MarginCore.getPageInk(id); return (a && a.strokes || []).map(s => ({ id: s.id, tool: s.tool, colour: s.colour, width: s.width, flat: !!s.flat, p: s.pts.filter((v, i) => i % 3 === 2) })); }, id);
const last = async (cdp, id, before) => { const s = await strokes(cdp, id); return s.find(x => !before.some(b => b.id === x.id)) || null; };
const spread = s => s ? Math.max(...s.p) - Math.min(...s.p) : -1;
const stamp = (cdp, id) => call(cdp, async function(id){ const n = await MarginCore.getNote(id), a = await MarginCore.getPageInk(id); return [n.lastEdited, (n.html || "").length, JSON.stringify(a && a.strokes || []).length].join("/"); }, id);

try {
  for (const [w, h] of SIZES){
    const tab = await openTab({ width: w, height: h, dpr: 1 }), cdp = tab.cdp, name = w > h ? "sideways" : "upright", y = h * .55;
    const fx = await makeFixture(cdp, { pages: 4, lines: 6 }), P = fx.pages;
    await ev(cdp, `localStorage.removeItem("margin-m5"); localStorage.removeItem("margin-m5-pens"); localStorage.removeItem("margin.pens")`);
    await call(cdp, async function(){ await MarginCore.setMeta("presets", null); await MarginCore.setMeta("toolMem", null); const c = await MarginCore.getMeta("cfg", null); if (c){ c.eraseBack = false; await MarginCore.setMeta("cfg", c); } });
    const other = await stamp(cdp, P[2].id);
    await openNote(cdp, fx, 1, { immerse: false }); await near(cdp, w, h);

    T.head(`${name}, the row of pens:`);
    let s = await row(cdp);
    T.eq("the first four are there, each with its thickness in millimetres", s.n === 4 && s.names.every(x => / mm$/.test(x)), s.names);
    T.eq("nothing hangs over the edge of the row, and the six colours have their place", s.over <= 0 && s.colours, [s.over, s.colours]);
    T.eq("one button for the pen and the pencil", !!(await at(cdp, "#tool_pen")) && !(await at(cdp, "#tool_pencil")));

    T.head("a second tap changes that pen, and it stays changed:");
    await tap(cdp, ".m5fav:nth-child(2)"); s = await row(cdp);
    T.eq("one tap takes the second one up and marks only that one", s.on.join() === "1" && !s.pop, s.on);
    await tap(cdp, ".m5fav:nth-child(2)"); s = await row(cdp);
    T.eq("a second tap opens its settings, whole on the screen", s.pop && s.popIn && /mm$/.test(s.mm), [s.pop, s.popIn, s.mm]);
    T.eq("every kind of pen is offered, this one is a fountain pen (b235; it was three kinds)", s.kinds.join() === "ink*,cal,ball,pencil,brush,marker,round,tape", s.kinds);
    for (let i = 0; i < 5; i++) await tap(cdp, '.m5slide button[aria-label="Thicker"]');
    s = await row(cdp);
    T.eq("five steps thicker: 0.30 mm", s.mm === "0.30 mm" && /0\.3 mm$/.test(s.names[1]), [s.mm, s.names[1]]);
    await tap(cdp, '[data-kind="ball"]'); s = await row(cdp);
    T.eq("made a ballpoint, the line stays as thick as it was", s.mm === "0.30 mm" && s.kinds.join() === "ink,cal,ball*,pencil,brush,marker,round,tape" && s.on.join() === "1", [s.mm, s.kinds, s.on]);
    await sleep(500); s = await row(cdp);
    T.eq("the pen has kept it all, and the other three are as they were", !!s.kept && s.kept.length === 4 && s.kept[1].even === true && Math.abs(s.kept[1].width - 1.134) < .003 && s.kept[0].width === 2.2 && s.kept[3].tool === "marker", s.kept);

    T.head("what it writes:");
    let before = await strokes(cdp, P[1].id); await tap(cdp, ".m5fav:nth-child(2)");
    await pen(cdp, w * .3, w * .6, y); let st = await last(cdp, P[1].id, before);
    T.eq("the ballpoint writes one thickness, however hard it is pressed", !!st && st.tool === "pen" && st.colour === "blue" && spread(st) < .002 && st.flat, st && [st.tool, st.colour, spread(st), st.flat]);
    T.eq("and that thickness is the one chosen", !!st && Math.abs(st.width * (.1 + 1.75 * st.p[3] * st.p[3]) * 210 / 794 - .3) < .004, st && st.width * (.1 + 1.75 * st.p[3] * st.p[3]) * 210 / 794);
    before = await strokes(cdp, P[1].id); await tap(cdp, ".m5fav:nth-child(1)"); await pen(cdp, w * .3, w * .6, y + 40); st = await last(cdp, P[1].id, before);
    T.eq("the pen beside it still feels the press", !!st && st.colour === "ink" && spread(st) > .15 && !st.flat, st && [st.colour, spread(st), st.flat]);

    T.head("a colour picked in the row is for the pen in hand, not for the saved one:");
    await tap(cdp, '#inkColours [data-colour="red"]'); s = await row(cdp);
    T.eq("no saved pen is marked, none has changed", s.on.length === 0 && s.kept[0].colour === "ink" && /black/.test(s.names[0]), [s.on, s.names[0]]);

    T.head("a colour of one's own is kept:");
    await tap(cdp, ".m5fav:nth-child(1)"); await tap(cdp, ".m5fav:nth-child(1)");
    await call(cdp, function(){ const b = document.querySelector("#favPop .m5own input"); if (!b) return; b.value = "#123abc"; b.dispatchEvent(new Event("input", { bubbles: true })); b.dispatchEvent(new Event("change", { bubbles: true })); }); await sleep(500);
    s = await row(cdp);
    T.eq("it is the first of the own colours, seven at most", s.own[0] === "#123abc" && s.own.length === 7, s.own);
    T.eq("and the pen it was picked for has it", s.kept[0].colour === "#123abc" && /own colour/.test(s.names[0]), s.kept[0]);

    T.head("more pens, in the order one likes:");
    await tap(cdp, ".m5add"); const menu = await call(cdp, function(){ const m = document.getElementById("m5Menu"); return m && !m.hidden ? [...m.querySelectorAll(".m5item")].map(b => b.textContent) : []; });
    T.eq("the plus offers the pen in hand and ready sets", menu.length >= 4 && /pen in hand/.test(menu[0]), menu);
    await tap(cdp, "#m5Menu .m5item"); s = await row(cdp);
    T.eq("a fifth pen stands at the end, in hand, its settings open", s.n === 5 && s.on.length === 1 && s.pop && s.kept.length === 5, [s.n, s.on, s.pop]);
    await call(cdp, function(){ const b = [...document.querySelectorAll(".m5three .m5item")].find(b => /Left/.test(b.textContent)); if (b) b.click(); }); await sleep(300);
    await call(cdp, function(){ const b = document.querySelectorAll('.m5cols .swatchbtn')[3]; if (b) b.click(); }); await sleep(500); s = await row(cdp);
    T.eq("moved one to the left it is the fourth, and it is that one that turns green", s.on.join() === "3" && s.kept[3].colour === "green" && s.kept[4].tool === "marker", [s.on, s.kept.map(p => p.colour)]);
    await call(cdp, function(){ const b = document.querySelector(".m5three .warn"); if (b) b.click(); }); await sleep(400); s = await row(cdp);
    T.eq("taken out, the other four are left", s.n === 4 && s.kept.length === 4 && s.kept[3].tool === "marker", s.names);

    const mine = JSON.stringify(s.kept);
    await tap(cdp, ".m5add"); await call(cdp, function(){ const b = [...document.querySelectorAll("#m5Menu .m5set")].find(b => b.querySelectorAll(".m5mini i").length === 11); if (b) b.click(); }); await sleep(500); s = await row(cdp);
    T.eq("a ready set of eleven: each can be reached, and the row stays inside the screen", s.n === 11 && s.over <= 0 && s.inside, [s.n, s.over, s.slides]);
    if (w < 1000) T.eq("upright the colours give their place to the pens, and all eleven are in sight with the plus", !s.colours && s.slides <= 0, [s.colours, s.slides]);
    await call(cdp, function(){ const b = document.querySelectorAll(".m5fav")[10]; if (b) b.click(); }); await sleep(300);
    const seen = await call(cdp, function(){ const f = document.querySelector(".m5favs"), b = document.querySelectorAll(".m5fav")[10]; if (!b) return null; const a = f.getBoundingClientRect(), r = b.getBoundingClientRect(); return r.left >= a.left - 1 && r.right <= a.right + 1; });
    T.eq("the one taken up slides into sight", seen === true && (await row(cdp)).on.join() === "10", seen);
    await tap(cdp, ".m5add"); await call(cdp, function(){ if (document.getElementById("m5Menu").hidden) document.querySelector(".m5add").click(); const b = [...document.querySelectorAll("#m5Menu .m5item")].find(b => /had before/.test(b.textContent)); if (b) b.click(); }); await sleep(500); s = await row(cdp);
    T.eq("the pens from before the set come back as they were", JSON.stringify(s.kept) === mine, s.names);

    T.head("the pencil, the eraser, the highlighter:");
    await tap(cdp, "#tool_pen"); if (!(await row(cdp)).pop) await tap(cdp, "#tool_pen");
    await tap(cdp, '#favPop [data-kind="pencil"]'); s = await row(cdp);
    const icon = () => call(cdp, function(){ return document.getElementById("tool_pen").getAttribute("data-i"); });
    T.eq("the pencil is a kind of pen, and the button shows it", s.kinds.join() === "ink,cal,ball,pencil*,brush" && (await icon()) === "pencil", [s.kinds, await icon()]);
    await tap(cdp, "#tool_eraser"); await tap(cdp, "#tool_pen"); before = await strokes(cdp, P[1].id); await pen(cdp, w * .3, w * .6, y + 80); st = await last(cdp, P[1].id, before);
    T.eq("after the eraser the button gives the pencil back", !!st && st.tool === "pencil", st && st.tool);
    await call(cdp, function(){ document.getElementById("tool_pen").click(); }); before = await strokes(cdp, P[1].id); await pen(cdp, w * .3, w * .6, y + 120); st = await last(cdp, P[1].id, before);
    T.eq("and the app's own shortcuts still get the pen when they ask for the pen", !!st && st.tool === "pen", st && st.tool);
    await tap(cdp, "#tool_marker"); await tap(cdp, "#tool_marker"); s = await row(cdp);
    T.eq("the highlighter has a thickness, colours and its own three kinds (b235, b236)", s.pop && /mm$/.test(s.mm) && s.kinds.join() === "marker*,round,tape", [s.mm, s.kinds]);

    T.head("the eraser that gives the pen back:");
    await tap(cdp, "#tool_pen"); await tap(cdp, "#tool_eraser"); await pen(cdp, w * .45, w * .5, y); s = await row(cdp);
    T.eq("as before it stays in hand", s.tool === "tool_eraser", s.tool);
    await tap(cdp, "#tool_eraser"); await call(cdp, function(){ const b = document.querySelector("#favPop .m5check input"); if (b) b.click(); }); await sleep(200); await tap(cdp, "#tool_eraser");
    before = await strokes(cdp, P[1].id); await pen(cdp, w * .45, w * .5, y + 40); s = await row(cdp);
    T.eq("asked to go, it goes after one rub, and it did rub", s.tool === "tool_pen" && (await strokes(cdp, P[1].id)).length < before.length, [s.tool, before.length, (await strokes(cdp, P[1].id)).length]);

    T.head("after a restart:");
    await tap(cdp, ".m5fav:nth-child(2)"); await sleep(500); const was = JSON.stringify((await row(cdp)).kept);
    await openNote(cdp, fx, 1, { immerse: false }); await near(cdp, w, h); await sleep(500); s = await row(cdp);
    T.eq("the pens are the same, and the ballpoint is still in hand", JSON.stringify(s.kept) === was && s.on.join() === "1" && /^Ballpoint, blue, 0\.3 mm/.test(s.names[1]), [s.on, s.names]);
    await tap(cdp, ".m5fav:nth-child(1)"); await tap(cdp, ".m5fav:nth-child(1)");
    T.eq("and so are the own colours", (await row(cdp)).own[0] === "#123abc", (await row(cdp)).own);

    T.head("carried about:");
    await call(cdp, function(){ if (typeof document.querySelector(".m5add").click === "function") document.querySelector(".m5add").click(); const b = [...document.querySelectorAll("#m5Menu .m5set")].find(b => b.querySelectorAll(".m5mini i").length === 11); if (b) b.click(); }); await sleep(300);
    const g = await at(cdp, ".m5grip"); await mouse(cdp, "mouseMoved", g[0], g[1]); await mouse(cdp, "mousePressed", g[0], g[1], { buttons: 1 });
    for (let i = 1; i <= 12; i++){ await mouse(cdp, "mouseMoved", g[0] + (w * .5 - g[0]) * i / 12, g[1] + (h * .6 - g[1]) * i / 12, { buttons: 1 }); await sleep(14); } await mouse(cdp, "mouseReleased", w * .5, h * .6); await sleep(400);
    s = await row(cdp); const box = await call(cdp, function(){ const r = document.getElementById("inkTools").getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.height)]; });
    T.eq("eleven pens in the floating pill: it stays inside the screen, one row high", box[0] >= 0 && box[1] <= w && box[2] < 64, box);

    T.head("no other page was touched:");
    T.eq("a page that was not opened is as it was", (await stamp(cdp, P[2].id)) === other);
    await ev(cdp, `localStorage.removeItem("margin-m5"); localStorage.removeItem("margin-m5-pens")`); await call(cdp, async function(){ await MarginCore.setMeta("presets", null); });
    await tab.close();
  }
} catch (e) { T.eq("the suite ran to its end", false, String(e && e.stack || e).slice(0, 400)); }
T.done("pens");
