/* big-22: every visible control on the main screens, at his tablet upright (876 x 1351): its name as the browser
   computes it, its size, its contrast (light and dark), whether Tab reaches it. A measurement, not a pass/fail test.
   Needs a Chrome and a server (MARGIN_CDP, MARGIN_PORT). Writes JSON to the path in AUDIT_OUT. */
import { writeFileSync } from "node:fs";
import { openTab, makeFixture, openNote, ev, call, sleep, waitFor, APP } from "./_browser.mjs";

export const MEASURE = function(){
  const vis = el => { const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return null;
    let o = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement){ const s = getComputedStyle(n); if (s.display === "none") return null; o *= +s.opacity; }
    if (getComputedStyle(el).visibility !== "visible" || o < .05) return null;
    const x = r.left + r.width / 2, y = r.top + r.height / 2; if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return null;
    const h = document.elementFromPoint(x, y); if (!h || !(h === el || el.contains(h) || (el.labels && [...el.labels].some(l => l.contains(h))))) return null;
    return { r, o, x, y }; };
  const rgb = s => { let m = /^rgba?\(([^)]+)\)/.exec(s); if (m){ const p = m[1].split(/[ ,\/]+/).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
    m = /^color\(srgb ([^)]+)\)/.exec(s); if (m){ const p = m[1].split(/[ \/]+/).map(Number); return [p[0]*255, p[1]*255, p[2]*255, p.length > 3 ? p[3] : 1]; } return null; };
  const over = (top, under) => [0,1,2].map(i => top[i]*top[3] + under[i]*(1-top[3])).concat(1);
  const bgOf = el => { const layers = []; for (let n = el; n; n = n.parentElement){ const s = getComputedStyle(n); const c = rgb(s.backgroundColor);
      if (c && c[3] > 0){ layers.push(c); if (c[3] >= .999) break; } }
    let b = rgb(getComputedStyle(document.body).backgroundColor) || [255,255,255,1]; if (b[3] < 1) b = [255,255,255,1];
    for (let i = layers.length - 1; i >= 0; i--) b = over(layers[i], b); return b; };
  const lum = c => { const f = v => { v /= 255; return v <= .04045 ? v/12.92 : Math.pow((v+.055)/1.055, 2.4); }; return .2126*f(c[0]) + .7152*f(c[1]) + .0722*f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); };
  const sel = 'button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=menuitem],[role=switch],[role=slider],[tabindex]';
  const all = new Set(document.querySelectorAll(sel));
  /* what looks and acts like a button but is none: the hand cursor, outermost only */
  for (const el of document.body.querySelectorAll("*")){ if (all.has(el) || getComputedStyle(el).cursor !== "pointer") continue;
    if (el.closest(sel + ",label")) continue; if (el.parentElement && getComputedStyle(el.parentElement).cursor === "pointer") continue; all.add(el); }
  const out = []; let i = 0;
  for (const el of all){
    if (el.id === "body" || el.id === "pracText") continue;
    const v = vis(el); if (!v) continue;
    const s = getComputedStyle(el), bf = getComputedStyle(el, "::before");
    const text = (el.innerText || "").trim();
    const masked = (bf.maskImage && bf.maskImage !== "none") || (bf.webkitMaskImage && bf.webkitMaskImage !== "none");
    let fg = null, kind = "";
    if (masked && (parseFloat(s.fontSize) === 0 || !text)){ fg = rgb(bf.backgroundColor); kind = "icon"; }
    else if (text && parseFloat(s.fontSize) > 0){ fg = rgb(s.color); kind = "text"; }
    else if (el.querySelector("svg") || el.querySelector("i,span")){ const c = el.querySelector("svg,i,span"); const cs = getComputedStyle(c); const cb = getComputedStyle(c, "::before");
      fg = rgb((cs.maskImage && cs.maskImage !== "none") ? cs.backgroundColor : (cb.maskImage && cb.maskImage !== "none") ? cb.backgroundColor : cs.color); kind = "icon"; }
    let cr = null, fs = parseFloat(s.fontSize);
    if (fg && !el.disabled){ const bg = bgOf(el); const f = over([fg[0],fg[1],fg[2],fg[3]*v.o], bg); cr = Math.round(ratio(f, bg)*100)/100; }
    /* a place to touch can be larger than the box that is drawn (a ::before around it) */
    const reach = (dx, dy) => { const h = document.elementFromPoint(v.x + dx, v.y + dy); return !!h && (h === el || el.contains(h)); };
    const w = Math.round(v.r.width*10)/10, h = Math.round(v.r.height*10)/10;
    const small = (w < 39.5 && !(reach(-19.5,0) && reach(19.5,0))) || (h < 39.5 && !(reach(0,-19.5) && reach(0,19.5)));
    el.setAttribute("data-b22", ++i);
    out.push({ i, key: (el.id ? "#" + el.id : el.tagName.toLowerCase() + (el.classList.length ? "." + [...el.classList].join(".") : "") + " in " + (el.closest("[id]") ? "#" + el.closest("[id]").id : "body")),
      tag: el.tagName.toLowerCase(), text: text.slice(0, 30), title: el.title || el.getAttribute("data-help") || "", w, h, small, cr, kind, fs, disabled: !!el.disabled,
      tab: !el.disabled && el.tabIndex >= 0, native: /^(button|a|input|select|textarea|summary)$/.test(el.tagName.toLowerCase()) });
  }
  /* words that are not buttons */
  const words = []; const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = tw.nextNode())){ const el = n.parentElement; if (!el || !n.textContent.trim() || el.closest("#body,#pracText,#prevPeek,#nextPeek,.prevpeek-body,.nextpeek-body,style,script,[data-b22],button")) continue;
    const s = getComputedStyle(el); if (!parseFloat(s.fontSize)) continue; const v = vis(el); if (!v) continue; const c = rgb(s.color); if (!c) continue;
    const bg = bgOf(el); const cr = Math.round(ratio(over([c[0],c[1],c[2],c[3]*v.o], bg), bg)*100)/100;
    words.push({ key: (el.id ? "#" + el.id : el.tagName.toLowerCase() + "." + [...el.classList].join(".")), text: n.textContent.trim().slice(0, 30), cr, fs: parseFloat(s.fontSize) }); }
  return { controls: out, words };
};

export async function names(cdp, list){
  const { root } = await cdp.send("DOM.getDocument", { depth: 0 });
  for (const c of list){
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: `[data-b22="${c.i}"]` });
    if (!nodeId){ c.name = null; continue; }
    const { nodes } = await cdp.send("Accessibility.getPartialAXTree", { nodeId, fetchRelatives: false });
    c.name = (nodes[0] && nodes[0].name && nodes[0].name.value || "").trim(); c.role = nodes[0] && nodes[0].role && nodes[0].role.value;
  }
  await ev(cdp, `document.querySelectorAll("[data-b22]").forEach(e => e.removeAttribute("data-b22"))`);
}

export const clickName = (cdp, label) => call(cdp, function(label){
  const b = [...document.querySelectorAll("button")].find(x => (x.getAttribute("aria-label") || x.title || x.getAttribute("data-help") || x.textContent || "").trim().startsWith(label) && x.getClientRects().length);
  if (b) b.click(); return !!b; }, label);

export async function screens(cdp, fx, visit){
  const esc = async () => { for (let k = 0; k < 2; k++){ await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }); await sleep(120); } };
  await openNote(cdp, fx, 1, { immerse: false }); await visit("write");
  for (const [name, label] of [["more", "More"], ["insert", "Insert"]]){ if (await clickName(cdp, label)){ await sleep(450); await visit(name); await esc(); } else console.log("  (no button " + label + ")"); }
  if (await clickName(cdp, "Pen tools")){ await sleep(450); await visit("pentools"); }
  await openNote(cdp, fx, 1, { immerse: true }); await visit("immersed");
  await openNote(cdp, fx, 1, { immerse: false });
  await ev(cdp, `document.getElementById("setBtn").click()`); await sleep(600); await visit("settings"); await esc();
  await ev(cdp, `(function(){ var d = document.getElementById("setDlg"); if (d.open) d.close(); })()`);
  await cdp.send("Page.navigate", { url: APP + "?h=" + Date.now() + "#/nb/" + fx.nbId }); await sleep(1200); await visit("pages");
  await cdp.send("Page.navigate", { url: APP + "?h=" + Date.now() + "#/" }); await sleep(1200); await visit("home");
}

if (process.argv[1] && process.argv[1].endsWith("_big-22-audit.mjs")){
  const tab = await openTab({ width: 876, height: 1351, bars: true }); const { cdp } = tab;
  await cdp.send("DOM.enable"); await cdp.send("Accessibility.enable");
  const fx = await makeFixture(cdp, { pages: 3 });
  const result = {};
  for (const theme of ["light", "dark"]){
    await openNote(cdp, fx, 0, { immerse: false });
    const isDark = await ev(cdp, `document.body.classList.contains("dark")`);
    if (isDark !== (theme === "dark")){ await ev(cdp, `document.getElementById("themeBtn").click()`); await sleep(500); }
    await screens(cdp, fx, async name => {
      const m = await call(cdp, MEASURE); await names(cdp, m.controls); result[theme + ":" + name] = m;
      const dark = await ev(cdp, `document.body.classList.contains("dark")`);
      console.log(theme, name, "controls", m.controls.length, "words", m.words.length, "dark=" + dark);
    });
  }
  writeFileSync(process.env.AUDIT_OUT || "/tmp/_big-22-audit.json", JSON.stringify(result));
  await tab.close(); process.exit(0);
}
