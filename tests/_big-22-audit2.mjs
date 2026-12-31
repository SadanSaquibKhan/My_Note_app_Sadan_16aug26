/* big-22, second pass: the lists, home, every settings page, the other windows; Tab walk; 200 %; less motion. */
import { writeFileSync } from "node:fs";
import { openTab, makeFixture, openNote, ev, call, sleep, APP } from "./_browser.mjs";
import { MEASURE, names, clickName } from "./_big-22-audit.mjs";

const tab = await openTab({ width: 876, height: 1351, bars: true }); const { cdp } = tab;
await cdp.send("DOM.enable"); await cdp.send("Accessibility.enable");
const fx = await makeFixture(cdp, { pages: 3 });
const result = {};
const key = async (k, code, vk, modifiers = 0) => { for (const type of ["keyDown", "keyUp"]) await cdp.send("Input.dispatchKeyEvent", { type, key: k, code, windowsVirtualKeyCode: vk, modifiers, ...(type === "keyDown" && k === "Enter" ? { text: "\r" } : {}) }); };
const esc = async () => { await key("Escape", "Escape", 27); await sleep(150);
  await ev(cdp, `document.querySelectorAll("dialog[open]").forEach(d => d.close())`); await sleep(150); };
let theme = "light";
const visit = async name => { const m = await call(cdp, MEASURE); await names(cdp, m.controls); result[theme + ":" + name] = m; console.log(theme, name, m.controls.length); };
const click = id => ev(cdp, `(function(){ var e = document.getElementById(${JSON.stringify(id)}); if (e) e.click(); return !!e; })()`);
for (theme of ["light", "dark"]){
  await openNote(cdp, fx, 0, { immerse: false });
  if ((await ev(cdp, `document.body.classList.contains("dark")`)) !== (theme === "dark")){ await click("themeBtn"); await sleep(500); }
  await clickName(cdp, "Lists"); await sleep(600); await visit("lists");
  await openNote(cdp, fx, 0, { immerse: false }); await click("chromeHome"); await sleep(900); await visit("home");
  await openNote(cdp, fx, 0, { immerse: false }); await click("switchBtn"); await sleep(500); await visit("jump"); await esc();
  await click("cgBtn"); await sleep(600); await visit("changes"); await esc();
  await click("syncChip"); await sleep(600); await visit("sync"); await esc();
  await click("setBtn"); await sleep(600);
  const rows = await ev(cdp, `document.querySelectorAll("#setDlg .sxrow").length`);
  for (let k = 0; k < rows; k++){
    await ev(cdp, `(function(){ var d = document.getElementById("setDlg"); if (!d.open) document.getElementById("setBtn").click(); })()`); await sleep(350);
    const t = await ev(cdp, `(function(){ var r = [...document.querySelectorAll("#setDlg .sxrow")][${k}]; if (!r || !r.getClientRects().length) return ""; r.click(); return r.innerText.split("\\n")[0]; })()`);
    if (t){ await sleep(400); await visit("set-" + t);
      await ev(cdp, `(function(){ var v = document.querySelector("#setDlg .sxview"); if (v) v.scrollTop = 99999; })()`); await sleep(150); await visit("set-" + t + "-end"); }
    await ev(cdp, `document.getElementById("setDlg").close()`); await sleep(120);
  }
}
/* Tab walk on the writing screen: where does the keyboard go, and can one see where it is */
theme = "light";
await openNote(cdp, fx, 0, { immerse: false });
if (await ev(cdp, `document.body.classList.contains("dark")`)){ await click("themeBtn"); await sleep(400); }
await ev(cdp, `document.activeElement && document.activeElement.blur()`);
const walk = [];
for (let k = 0; k < 90; k++){
  await key("Tab", "Tab", 9); await sleep(40);
  walk.push(await ev(cdp, `(function(){ var e = document.activeElement; if (!e) return "none"; var s = getComputedStyle(e), r = e.getBoundingClientRect();
    var ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== "none";
    var seen = r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight && s.visibility === "visible";
    for (var n = e, o = 1; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity;
    return (e.id ? "#" + e.id : e.tagName.toLowerCase() + "." + e.className) + (ring ? "" : " NORING") + (seen && o > .05 ? "" : " UNSEEN"); })()`));
}
console.log("WALK", walk.join(" | "));
/* 200 %: the page zoomed by the browser is half the width in CSS pixels */
for (const [w, h] of [[438, 676]]){
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: false, screenWidth: w, screenHeight: h });
  const cut = async name => { const r = await call(cdp, function(){
      const out = []; for (const el of document.querySelectorAll("button,input,select,textarea,a[href]")){
        const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue; const s = getComputedStyle(el); if (s.visibility !== "visible" || s.display === "none") continue;
        if (r.right <= innerWidth + 1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.top >= -1) continue;
        /* can a finger bring it in? only if something around it scrolls that way */
        let can = false; for (let n = el.parentElement; n; n = n.parentElement){ const c = getComputedStyle(n);
          if ((/(auto|scroll)/.test(c.overflowX) && n.scrollWidth > n.clientWidth + 1 && (r.right > innerWidth || r.left < 0)) || (/(auto|scroll)/.test(c.overflowY) && n.scrollHeight > n.clientHeight + 1 && (r.bottom > innerHeight || r.top < 0))){ can = true; break; } }
        let o = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity;
        if (!can && o > .05) out.push((el.id ? "#" + el.id : el.className) + " " + Math.round(r.left) + "," + Math.round(r.top) + " " + Math.round(r.width) + "x" + Math.round(r.height));
      } return out; });
    console.log("ZOOM200", name, r.length, r.slice(0, 20).join(" ; ")); };
  await openNote(cdp, fx, 0, { immerse: false }); await sleep(400); await cut("write");
  await clickName(cdp, "More"); await sleep(400); await cut("more"); await esc();
  await openNote(cdp, fx, 0, { immerse: true }); await sleep(400); await cut("immersed");
  await openNote(cdp, fx, 0, { immerse: false }); await click("setBtn"); await sleep(500); await cut("settings"); await esc();
  await click("chromeHome"); await sleep(700); await cut("home");
}
await cdp.send("Emulation.setDeviceMetricsOverride", { width: 876, height: 1351, deviceScaleFactor: 2, mobile: false, screenWidth: 876, screenHeight: 1351 });
/* less motion asked for: what still moves */
await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await openNote(cdp, fx, 0, { immerse: false });
const moving = () => ev(cdp, `document.getAnimations().filter(a => a.playState === "running").map(a => { var e = a.effect && a.effect.target; return (a.animationName || "tr:" + a.transitionProperty) + " @ " + (e ? (e.id ? "#" + e.id : e.className) + (a.effect.pseudoElement || "") : "?"); }).join("; ")`);
for (const [n, f] of [["more", () => clickName(cdp, "More")], ["pens", () => clickName(cdp, "Pen tools")], ["favpop", () => clickName(cdp, "Add a pen")], ["lists", () => clickName(cdp, "Lists")], ["immerse", () => click("immerseBtn")], ["settings", () => click("setBtn")], ["jumpBottom", () => click("jumpBottom")]]){
  const ok = await f(); await sleep(30); console.log("MOTION", n, ok, "|", await moving()); await sleep(400); if (n !== "immerse") await esc();
}
/* does a jump by button still glide when less motion is asked for */
await openNote(cdp, fx, 0, { immerse: false });
for (const id of ["jumpBottom", "jumpTop"]){
  const trace = await ev(cdp, `(async function(){ var p = document.getElementById("paper"), t = [p.scrollTop]; document.getElementById("${id}").click(); for (var i = 0; i < 12; i++){ await new Promise(r => requestAnimationFrame(r)); t.push(Math.round(p.scrollTop)); } return t.join(","); })()`);
  console.log("GLIDE", id, trace); await sleep(600);
}
writeFileSync("/tmp/_big-22-audit2.json", JSON.stringify(result));
await tab.close(); process.exit(0);
