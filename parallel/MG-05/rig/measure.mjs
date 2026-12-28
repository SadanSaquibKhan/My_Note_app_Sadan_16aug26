import { tab, demo, sleep } from "./lib.mjs";
const port = Number(process.argv[2] || 8792);
for (const [w, h] of [[779, 1244], [1244, 779]]){
  const T = await tab(port, { w, h }); const D = await demo(T);
  await T.go(`#/nb/${D.nb}/note/${D.a1}`); await sleep(400);
  const m = () => T.call(function(){
    const p = document.getElementById("paper").getBoundingClientRect();
    const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return e.offsetParent !== null && r.width > 1 && r.height > 1 && s.visibility !== "hidden" && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight; };
    const b = [...document.querySelectorAll("button,select,.navchip")].filter(vis);
    const small = b.filter(e => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height) < 40; });
    return { paperTop: Math.round(p.top), paperH: Math.round(p.height), paperW: Math.round(p.width), share: Math.round(100 * p.width * p.height / innerWidth / innerHeight), buttons: b.length, under40: small.length };
  });
  console.log(port, w + "x" + h, "lists open ", JSON.stringify(await m()));
  for (let i = 0; i < 6; i++){ await T.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: w * .8 + i, y: h * .7 + i, pointerType: "pen" }); await sleep(40); }
  await sleep(1200);
  console.log(port, w + "x" + h, "pen writing", JSON.stringify(await m()));
  await T.close();
}
