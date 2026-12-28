/* What Chrome on Android does with a pen whose side button is down.

   Read in Chrome's own source (28 Dec 2026: ui/events/android, EventForwarder.java, stylus_text_selector.cc,
   render_widget_host_view_android.cc, frame_selection.cc, visible_units.cc, event_handler.cc), and measured by others on Galaxy
   tablets (S9 FE, S6 Lite 2024, S10 Ultra). It cannot be produced through the DevTools protocol, so it is acted out here:

   - In the air the page gets pointermove, pointerType "pen", buttons 1 (the tip's bit), pressure 0. That part is real input.
     Some tablets say nothing at all in the air: then the caller simply does not call air().
   - The nib landing with the button down: nothing. Chrome keeps the touch and selects text with it. After about 8 px of travel it
     selects from the landing place to the pen, then moves the far end along. A place is what the hit test finds; where that
     cannot hold a selection (user-select none, no letters) the next thing in the document that can is taken, else the one before.
   - The nib lifting: a contextmenu, at the selection, or at 1,1 when there is none. Unless the page prevents it, Chrome shows
     its own menu. Handles stand on a selection that is left.
   - A tap: a long press at that place (it selects a word if there is one), then a contextmenu there. */
import { call, sleep } from "./_browser.mjs";

export function chromePen(cdp){
  const install = () => call(cdp, function(){
    if (window.__cp) return true;
    const can = t => { if (!t || t.nodeType !== 3 || !t.data.length) return false;
      const el = t.parentElement; if (!el || !el.isConnected) return false;
      const cs = getComputedStyle(el); if (cs.visibility !== "visible" || cs.userSelect === "none" || cs.webkitUserSelect === "none") return false;
      const r = document.createRange(); r.selectNodeContents(t); return r.getClientRects().length > 0; };
    const canon = (node, off) => {
      if (!node) return null;
      if (can(node)) return { node, off: Math.min(off, node.data.length) };
      const from = node.nodeType === 1 && node.childNodes[off] ? node.childNodes[off] : node;
      let w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); w.currentNode = from;
      let n = from.nodeType === 3 && can(from) ? from : null;
      while (!n && w.nextNode()) if (can(w.currentNode)) n = w.currentNode;
      if (n) return { node: n, off: 0 };
      w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); w.currentNode = from;
      while (w.previousNode()) if (can(w.currentNode)) return { node: w.currentNode, off: w.currentNode.data.length };
      return null; };
    /* Chrome looks for the place of a selection with HitTestRequest::kIgnoreClipping; no look a page can make does that, so the
       clip is taken off for the length of one look. (That the clipped sheet is found that way was checked in Chrome 159 with the
       one public thing that ignores clips as well, an IntersectionObserver that tracks visibility: see sidebutton-browser.) */
    const place = (x, y) => { const boxes = window.__cp && window.__cp.minds ? [] : [...document.querySelectorAll("[data-pengrid]")]; const was = boxes.map(b => b.style.overflow);
      boxes.forEach(b => { b.style.overflow = "visible"; }); const p = document.caretPositionFromPoint(x, y); boxes.forEach((b, i) => { b.style.overflow = was[i]; });
      return p ? canon(p.offsetNode, p.offset) : null; };
    const menuAt = (x, y, target, kind) => { const e = new PointerEvent("contextmenu", { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: kind || "", isPrimary: false, button: kind ? -1 : 0, buttons: 0, clientX: x, clientY: y });
      (target || document.elementFromPoint(x, y) || document.documentElement).dispatchEvent(e); if (!e.defaultPrevented) window.__cp.menus++; return !e.defaultPrevented; };
    /* what he would see marked in blue: chosen letters that belong to the app's own text and not to an invisible helper */
    const marked = () => { const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return ""; const r = s.getRangeAt(0); let out = "";
      const w = document.createTreeWalker(r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer, NodeFilter.SHOW_TEXT);
      while (w.nextNode()){ const t = w.currentNode; if (!r.intersectsNode(t) || !can(t)) continue; if (t.parentElement.closest("[data-pengrid]")) continue;
        const a = t === r.startContainer ? r.startOffset : 0, b = t === r.endContainer ? r.endOffset : t.data.length; out += t.data.slice(a, b); if (out.length > 200) break; }
      return out; };
    window.__cp = { menus: 0, seen: "", minds: false, place,
      begin(ax, ay, x, y){ const a = place(ax, ay), b = place(x, y); if (!a || !b) return false; getSelection().setBaseAndExtent(a.node, a.off, b.node, b.off); this.look(); return true; },
      update(x, y){ const s = getSelection(); if (!s.rangeCount) return false; const e = place(x, y); if (!e || (e.node === s.anchorNode && e.off === s.anchorOffset)) return true;
        s.setBaseAndExtent(s.anchorNode, s.anchorOffset, e.node, e.off); this.look(); return true; },
      look(){ const m = marked(); if (m.length > this.seen.length) this.seen = m; },
      end(moved, x, y){ const s = getSelection(); let mx = 1, my = 1;
        if (s.rangeCount){ const r = s.getRangeAt(0).getBoundingClientRect(); if (r.height || r.width){ mx = r.left; my = (r.top + r.bottom) / 2; } }
        const f = document.activeElement; const shown = menuAt(mx, my, f && f !== document.body && f !== document.documentElement ? f : null, "mouse"); this.look();
        return { shown, left: marked() }; },
      tap(x, y){ const el = document.elementFromPoint(x, y), p = document.caretPositionFromPoint(x, y);
        if (p && can(p.offsetNode) && getComputedStyle(el).userSelect !== "none"){ const d = p.offsetNode.data; let a = p.offset, b = p.offset; while (a > 0 && /\w/.test(d[a - 1])) a--; while (b < d.length && /\w/.test(d[b])) b++; if (b === a) b = Math.min(d.length, a + 1); getSelection().setBaseAndExtent(p.offsetNode, a, p.offsetNode, b); }
        el.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: x, clientY: y }));
        const shown = menuAt(x, y); this.look(); return { shown, left: marked() }; } };
    return true; });
  const S = { ax: 0, ay: 0, on: false, begun: false };
  const me = {
    install,
    /* the pen in the air: real input */
    async air(x, y, held, n = 3, gap = 14){ for (let k = 0; k < n; k++){ await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x + (k % 2), y, pointerType: "pen", button: "none", buttons: held ? 1 : 0, force: 0 }); await sleep(gap); } },
    /* on some tablets the bare press in the air says contextmenu too, as a mouse's, between two reports of the hovering pen */
    async airMenu(x, y){ await install(); return await call(cdp, function(x, y){ const e = new PointerEvent("contextmenu", { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: "mouse", button: 0, buttons: 0, clientX: x, clientY: y }); document.elementFromPoint(x, y).dispatchEvent(e); if (!e.defaultPrevented) window.__cp.menus++; return !e.defaultPrevented; }, x, y); },
    /* a Chrome in which the clip IS minded: the fallback has to do */
    async minds(on){ await install(); await call(cdp, function(on){ window.__cp.minds = on; }, on); },
    async gone(){ await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: -5, y: -5, pointerType: "pen", button: "none", buttons: 0 }).catch(() => {}); },
    async land(x, y){ await install(); S.ax = x; S.ay = y; S.on = true; S.begun = false; },
    async drag(x, y){ if (!S.on) return; if (!S.begun){ if (Math.hypot(x - S.ax, y - S.ay) < 8) return; S.begun = true; await call(cdp, function(a, b, c, d){ return window.__cp.begin(a, b, c, d); }, S.ax, S.ay, x, y); }
      else await call(cdp, function(c, d){ return window.__cp.update(c, d); }, x, y); },
    async lift(){ S.on = false; if (S.begun) return await call(cdp, function(){ return window.__cp.end(); }); return await call(cdp, function(x, y){ return window.__cp.tap(x, y); }, S.ax, S.ay); },
    /* a whole rub along the points, one step per frame */
    async rub(pts, { stepMs = 16 } = {}){ await me.land(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++){ await me.drag(pts[i][0], pts[i][1]); await sleep(stepMs); } return await me.lift(); },
    async tap(x, y){ await me.land(x, y); await sleep(40); return await me.lift(); },
    /* the most of his own words that was ever marked, and how often Chrome's menu came up */
    async seen(){ await install(); return await call(cdp, function(){ const r = { marked: window.__cp.seen, menus: window.__cp.menus }; window.__cp.seen = ""; window.__cp.menus = 0; return r; }); }
  };
  return me;
}
