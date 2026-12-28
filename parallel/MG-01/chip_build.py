#!/usr/bin/env python3
"""b229: the two page chips are one scroll bar over all pages.
   cp.py <repo> <clean index.html>   (writes <repo>/index.html from the clean one)"""
import sys, re, pathlib
repo, clean = sys.argv[1], sys.argv[2]
s = pathlib.Path(clean).read_text(encoding="utf-8")

def rep(old, new, n=1):
    global s
    c = s.count(old)
    assert c == n, (c, n, old[:120])
    s = s.replace(old, new)

def cut(a, b, new, keep_b=True):
    """from the text a up to (not including) the text b"""
    global s
    i = s.index(a); assert s.count(a) == 1, ("start", s.count(a), a[:80])
    j = s.index(b, i); s = s[:i] + new + s[j:]

# ---- 1. lengths, the table, the one number ----
cut("""  function pageSpan(id){
    return (typeof pageHeightOf === "function") ? pageHeightOf(id) : 1500;
  }""", """  function chipTrack(){""", """  /* ---- the two page chips are one scroll bar over all pages (b229) ----
     The body of a page and the join used to be moved by two different sums: inside a page the
     chip scrolled page minus screen, and the last screenful was squeezed into a small slice of
     the track at the join. So the page crawled, raced over the join, and stood still at both
     ends of it; and a page that was not next door was opened at once, so its join was never
     seen. Every repair left another fault behind, because the two sums could not agree.

     Now there is one number, p, from 0 to 1: how far down all the pages of the list, laid under each
     other with the lines between them. The place of a chip on its track is that number and nothing
     else. Which spot of the screen it speaks of goes along with it: at the very start it is the top
     edge, at the very end the bottom edge, half-way the middle. So 0 is the head of the first page at
     the top of the screen, 1 the foot of the last one at its foot, and between them every pixel of the
     finger is the same stretch of paper. To put the view there is a scroll. Which page is in hand is
     decided by the same two lines as under a finger (40 and 60 hundredths of the screen, pageHandover),
     and since a page turn keeps the picture still, the number does not even know about it: there is
     nothing to carry over, to wait for or to argue about.

     A page of handwriting is as long as its sheet. A page of typing can be longer, and by how much
     nobody knows before it has been laid out once: what was seen on the screen is kept (pageSeen).
     While a chip is held its table stays as it was when it was taken (len); a page that turns out
     longer (chipLong) goes by whole, only a little faster, and nothing shifts under the finger. */
  var pageSeen = {}, lineSeen = [12, 24];
  function pageSpan(id, n){
    return Math.max((typeof pageHeightOf === "function") ? pageHeightOf(id) : 1500, pageSeen[id] || pageGuess(n || pageById(id)));
  }
  /* A typed page that has not been on the screen yet: its lines are counted, roughly, and taken for as tall as those of the long
     pages seen so far (guessed.k). Without that such pages counted as one sheet, and went by at almost double the speed the first time. */
  var guessed = { k: 1, of: {} };
  function typedUnits(n){
    var h = String(n && n.html || ""), c = n && guessed.of[n.id], u = 0;
    if (c && c.was === h.length + ":" + n.lastEdited) return c.u;
    if (h.length > 300){
      var wide = 700, line = Math.max(20, wide / ((Number(cfg.fontSize) || 16) * .52)), lead = Number(cfg.lineHeight) || 28;
      h = h.replace(/<figure\\b[^>]*>/gi, function(f){
        if (/data-free="1"/.test(f)) return "";                                                     /* placed over the page: takes no room */
        var pct = /data-pct="([\\d.]+)"/.exec(f), ar = /data-ar="([\\d.]+)"/.exec(f);
        u += ((pct ? +pct[1] : 70) / 100 * 794 / Math.max(.1, ar ? +ar[1] : 1.4) + 20) / lead; return "";
      });
      h.split(/<\\/(?:p|div|li|h[1-6]|tr|blockquote|pre)>|<br\\s*\\/?>/i).forEach(function(s){
        if (!/<(?:p|div|li|h[1-6]|tr|blockquote|pre)\\b/i.test(s) && !s.replace(/<[^>]*>/g, "").trim()) return;
        u += 1.5 + Math.floor(s.replace(/<[^>]*>/g, "").replace(/&[a-z#\\d]+;/gi, "x").trim().length / line);
      });
    }
    if (n) guessed.of[n.id] = { was: String(n.html || "").length + ":" + n.lastEdited, u: u };
    return u;
  }
  function pageGuess(n){ return n ? typedUnits(n) * (Number(cfg.lineHeight) || 28) * guessed.k : 0; }
  function pageZoom(){ return (state && state.zoom) || 1; }
  function newSectionAt(a, b){ return (a && a.sectionId || "") !== (b && b.sectionId || ""); }
  /* The pages that are drawn right now, and where they are on the screen: the one in hand, the one
     above and the one below. With "pages run together" switched off there is only the one in hand,
     and what counts of it is how far it can be scrolled. */
  function pagesHere(){
    var b = $("body"), sheet = b && b.closest ? b.closest(".sheet") : null, id = visualNoteId(), v = usablePageViewport();
    if (!sheet || !id || !v.paper) return null;
    var z = pageZoom(), r = sheet.getBoundingClientRect(), o = { id: id, z: z, v: v, live: { id: id, top: r.top, h: r.height }, up: null, down: null };
    function band(wrap, page, ink){
      var w = $(wrap), e = $(page);
      if (!w || !e || w.hidden || w.classList.contains("thin")) return null;
      var q = e.getBoundingClientRect();
      return q.height > 20 ? { id: $(ink).getAttribute("data-for"), top: q.top, h: q.height } : null;
    }
    function line(a, c){
      if (!a || !c) return;
      var h = (c.top - a.top - a.h) / z;
      if (h > 0 && h < 200) lineSeen[newSectionAt(pageById(a.id), pageById(c.id)) ? 1 : 0] = h;
    }
    if (cfg.pageFlow !== false){
      o.up = band("prevPeek", "prevPeekPage", "prevPeekInk");
      if ($("pageEnd") && !$("pageEnd").hidden) o.down = band("nextPeek", "nextPeekPage", "nextPeekInk");
    }
    [o.live, o.up, o.down].forEach(function(p){
      if (!p || !p.id) return;
      pageSeen[p.id] = p.h / z;
      /* longer than its sheet: by its words. How tall such a line really is, is learnt from it. */
      if (p !== o.live || p.h / z < pageHeightOf(p.id) + 60) return;
      var u = typedUnits(pageById(p.id)); if (u > 20) guessed.k = Math.max(.4, Math.min(2.5, p.h / z / (u * (Number(cfg.lineHeight) || 28))));
    });
    line(o.up, o.live); line(o.live, o.down);
    if (cfg.pageFlow === false) o.live.h = Math.max(1, r.height - v.height);
    return o;
  }
  /* how long page k of the list really is, with the line under it, as far as is known by now */
  function chipLong(m, k){
    var n = m.list[k], nx = m.list[k + 1], h = pageSpan(n.id, n);
    return m.flat ? Math.max(40, h - m.view) : h + (nx ? lineSeen[newSectionAt(n, nx) ? 1 : 0] : 0);
  }
  /* the list as the chip sees it: where each page begins and how long it is */
  function chipMap(list){
    var flat = cfg.pageFlow === false, view = usablePageViewport().height / pageZoom(),
        m = { list: list || [], at: [], len: [], all: 0, flat: flat, view: view, H: flat ? 0 : view };
    m.list.forEach(function(n, i){ m.at.push(m.all); m.len.push(chipLong(m, i)); m.all += m.len[i]; });
    m.still = m.all <= m.H;                      /* all of it is on the screen at once: nothing to scroll */
    return m;
  }
  /* the page of the list that stands at this depth of the table */
  function chipPage(m, y){
    var lo = 0, hi = m.at.length - 1;
    while (lo < hi){ var k = (lo + hi + 1) >> 1; if (m.at[k] <= y) lo = k; else hi = k - 1; }
    return lo;
  }
  /* With the chip at p: how far below the top of the screen the head of page j is, in page units. */
  function chipTop(m, p, j){
    var k = chipPage(m, p * m.all), y = p * m.H - (p * m.all - m.at[k]) * chipLong(m, k) / m.len[k], q;
    for (q = k; q < j; q++) y += chipLong(m, q);
    for (q = j; q < k; q++) y -= chipLong(m, q);
    return y;
  }
  /* the page in the middle of the screen, with the chip at p */
  function chipMid(m, p){
    var k = chipPage(m, p * m.all), y = chipTop(m, p, k), c = m.H / 2;
    while (k > 0 && y > c){ k--; y -= chipLong(m, k); }
    while (k < m.list.length - 1 && y + chipLong(m, k) <= c){ y += chipLong(m, k); k++; }
    return k;
  }
  /* p, read from the screen: the same sum backwards. null = the page in hand is not in this list, which
     is not the same as being at its very start. */
  function chipRead(m, here){
    here = here || pagesHere();
    var i = here ? listIndexOf(m.list, here.id) : -1, best = 0;
    if (i < 0) return null;
    if (m.still) return 0;
    var top = (here.v.top - here.live.top) / here.z;          /* the top of the screen, from the head of the page in hand */
    for (var c = 0; c < 3; c++){
      var k = i + [0, -1, 1][c]; if (k < 0 || k >= m.list.length) continue;
      var s = m.len[k] / chipLong(m, k), from = k < i ? top + chipLong(m, k) : (k > i ? top - chipLong(m, i) : top),
          p = (m.at[k] + from * s) / Math.max(1, m.all - m.H * s), at = p * m.all - m.at[k];
      if (at >= -.5 && at <= m.len[k] + .5) return Math.max(0, Math.min(1, p));
      if (!c) best = at < 0 ? m.at[k] / m.all : (m.at[k] + m.len[k]) / m.all;
    }
    return best;
  }
  /* ...and the view put there. Only a scroll: the page has to be one of those that are drawn. */
  function chipPut(m, p, hold){
    var here = pagesHere(), i = here ? listIndexOf(m.list, here.id) : -1;
    if (i < 0) return;
    var y = chipTop(m, p, i);
    if (hold) y = Math.max(m.H / 2 - chipLong(m, i), Math.min(m.H / 2, y));       /* this page and no other */
    y = here.live.top - here.v.top - y * here.z;
    if (Math.abs(y) >= .3) here.v.paper.scrollTop += y;
  }
  /* 0 to 1 down the track; -1: not in this list. Answering 0 there made a tap on the chip think you
     were already at the start, and threw you to the end of a list you were not even in. */
  function listProgress(list, here){
    var p = chipRead(chipMap(list), here);
    return p == null ? -1 : p;
  }
""")

# ---- 2. painting the chips ----
rep("""  function tuckBothChips(){
    if (chipDrag) return;""", """  function tuckBothChips(){
    if (chipDrag || chipRun.on) return;""")
rep("""    if (!chipDrag){
      placeChip(secEl, listProgress(sec));
      placeChip(bookEl, listProgress(book));
    }
  }""", """    /* A held chip is where the finger is, and stays there for the moment in which the view arrives.
       The other one goes along with the page. */
    var here = pagesHere(), held = chipDrag ? chipDrag.kind : (chipRun.on ? chipRun.kind : "");
    [["sec", secEl, sec], ["book", bookEl, book]].forEach(function(c){
      if (held === c[0]){ if (!chipDrag) placeChip(c[1], chipRun.goal); return; }
      var at = listProgress(c[2], here);
      if (at >= 0) placeChip(c[1], at);
    });
  }""")

# ---- 3. the engine ----
cut("""  /* Where in the scroller a fraction of a page sits.
     The fraction is read the way a scrollbar reads""", """  function wireNavChip(id, kind){""", """  function listIndexOf(list, id){
    for (var i = 0; i < (list || []).length; i++) if (list[i].id === id) return i;
    return -1;
  }
  /* ---- the view follows the chip ----
     goal is where the finger is, p where the view is; every frame the view goes a good part of the way
     that is left. In a book of fifty pages one pixel of the finger is seventy of the page: without this
     a slow hand moves the page in jerks. At a steady pace the view is some forty milliseconds behind,
     and it finishes by itself when the finger lifts.

     One loop (chipTick) moves the view, nothing else does while it runs: pageHandover turns no page of
     its own accord then, only when chipStep asks it to, in the same frame, with the view in its place. */
  var chipRun = { on: false, kind: "", raf: 0, map: null, p: 0, goal: 0, last: 0, turn: false, cold: 0, want: null, asked: 0 };
  var CHIP_EASE_MS = 45;
  /* How long a page that was asked for may hold the view up before it is written off. Without an end
     to it one page that never came (deleted, a failed read) froze the view for the rest of the drag. */
  var CHIP_LOAD_LOST_MS = 900;
  function chipGo(kind, map, p){
    var R = chipRun;
    if (!R.on || R.map !== map){
      if (typeof stopGlide === "function") stopGlide();
      var at = chipRead(map);
      R.on = true; R.kind = kind; R.map = map; R.p = at == null ? p : at; R.want = null; R.cold = 0;
    }
    R.goal = map.still ? 0 : Math.max(0, Math.min(1, p));
    if (!R.raf){ R.last = nowMs(); R.raf = requestAnimationFrame(chipTick); }
  }
  function chipStop(){
    if (chipRun.raf) cancelAnimationFrame(chipRun.raf);
    chipRun.raf = 0; chipRun.on = false; chipRun.map = null; chipRun.want = null; chipRun.cold = 0;
  }
  function chipTick(){
    var R = chipRun;
    R.raf = 0;
    if (!R.on) return;
    if (!state.note || state.view !== "note" || (pan && pan.on) || (pinchLive && pinchLive.on)){ chipStop(); return; }
    var t = nowMs(), way = (R.goal - R.p) * R.map.all, far = 2.5 * R.map.all / Math.max(1, R.map.list.length);
    if (Math.abs(way) < .6 || Math.abs(way) > far) R.p = R.goal;
    else R.p += (R.goal - R.p) * (1 - Math.exp(-Math.min(200, t - R.last) / CHIP_EASE_MS));
    R.last = t;
    var there = chipStep();
    if (there && R.p === R.goal){
      /* arrived. A finger still holding the chip starts the loop again when it moves. */
      if (!chipDrag){ chipStop(); paintNavChips(); }
      return;
    }
    if (R.on && !R.raf) R.raf = requestAnimationFrame(chipTick);
  }
  /* One step: the view is put at p, and the page is turned if another one has taken over the screen.
     false = not there yet, something is still on its way. */
  function chipStep(){
    var R = chipRun, m = R.map, i = listIndexOf(m.list, visualNoteId()), k = chipMid(m, R.p);
    if (i < 0 || Math.abs(k - i) > 1 || (m.flat && k !== i)) return chipFar(m, R.p, k);
    R.want = null;
    chipPut(m, R.p);
    if (k !== i){
      var was = R.cold; R.turn = true; R.cold = 0;
      try { pageHandover(); } finally { R.turn = false; }
      if (visualNoteId() !== m.list[i].id) chipPut(m, R.p);
      else if (R.cold){ R.cold = was || R.cold; if (nowMs() - R.cold < CHIP_LOAD_LOST_MS){ noteSurface.redraw(); return false; } }
    } else R.cold = 0;
    /* drawn in this frame, with the scroll it belongs to, as under a finger */
    noteSurface.redraw();
    return true;
  }
  /* A page that is not next door is opened, one at a time, and it opens where the finger is by then.
     A finger that moves on meanwhile asks for the next one when this one has come, so pages that were
     passed in between are not opened for nothing. */
  function chipFar(m, p, k){
    var R = chipRun, n = m.list[k];
    if (!n) return true;
    if (R.want && R.want !== visualNoteId() && nowMs() - R.asked < CHIP_LOAD_LOST_MS) return false;
    R.want = n.id; R.asked = nowMs();
    chipLand = { id: n.id, map: m, p: p };
    openPage(n, true);
    return visualNoteId() === n.id;
  }
  /* called from paintDoc, once the page is mounted and both bands are drawn */
  function chipLanded(l){
    var m = l.map;
    if (listIndexOf(m.list, visualNoteId()) < 0) return;
    chipPut(m, chipRun.on && chipRun.map === m ? chipRun.p : l.p, true);
    padSeen();
    /* opened the long way its pictures and formulas are still to come: held in its place until they are */
    if (!lightOn) restoreScroll($("paper").scrollTop + usablePageViewport().topInset - prevPad(), $("paper").scrollLeft);
  }
  /* The page that will be in hand with the chip at p. Close to a join it is the one in hand now, until
     the line is crossed; so the number on the chip is right at once and does not change on letting go. */
  function chipNames(m, p){
    var i = listIndexOf(m.list, visualNoteId()), k = chipMid(m, p);
    if (i >= 0 && Math.abs(k - i) === 1 && m.H > 0){
      var y = (chipTop(m, p, Math.max(i, k)) - (k < i ? chipLong(m, k) - pageSpan(m.list[k].id) : 0)) / m.H;
      if (k > i ? y > .40 : y < .60) k = i;
    }
    return m.list[k] || null;
  }
""")

# ---- 4. the finger on a chip ----
cut("""  function wireNavChip(id, kind){""", """  /* A page's stored HTML, made safe to show a second time on screen.""", """  function wireNavChip(id, kind){
    var el = $(id);
    if (!el) return;
    el.addEventListener("pointerdown", function(e){
      if (!state.note) return;
      e.preventDefault(); e.stopPropagation();
      var wasTuck = !!chipDock[kind];
      wakeChip(kind);
      chipDrag = { kind: kind, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false,
                   want: null, map: null, off: 0, wasTuck: wasTuck };
      document.body.classList.add("chipdrag");
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      el.classList.add("on");
      applyChipXform(el);
    });
    function follow(e){
      var D = chipDrag, tr = chipTrack();
      if (!tr) return;
      if (!D.map){
        /* Taken hold of: from here on the chip goes as far as the finger has gone since it came down. It
           used to jump under the finger first, and the page with it: ten pixels beside the middle of the
           chip were half a page. */
        var list = kind === "sec" ? sectionPageList() : pageOrder(), at = listProgress(list);
        D.map = chipMap(list);
        D.off = D.y - (tr.top + (at < 0 ? 0 : at) * tr.h);
      }
      var prog = Math.max(0, Math.min(1, (e.clientY - D.off - tr.top) / tr.h)), n = chipNames(D.map, prog);
      if (!n) return;
      /* The chip stays with the finger and its number is that of the page the finger points at, so
         something always answers at once, also when that page is still on its way. */
      D.want = { note: n };
      chipGo(kind, D.map, prog);
      paintNavChips();
      placeChip(el, prog);
    }
    el.addEventListener("pointermove", function(e){
      if (!chipDrag || chipDrag.kind !== kind) return;
      if (chipDrag.id != null && e.pointerId !== chipDrag.id) return;
      if (Math.abs(e.clientX - chipDrag.x) > 8 || Math.abs(e.clientY - chipDrag.y) > 8)
        chipDrag.moved = true;
      if (chipDrag.moved) follow(e);
    });
    function endChip(e){
      if (!chipDrag || chipDrag.kind !== kind) return;
      if (e && e.pointerId != null && chipDrag.id != null &&
          e.pointerId !== chipDrag.id) return;
      var moved = chipDrag.moved, wasTuck = chipDrag.wasTuck;
      if (moved && e && e.type === "pointerup") follow(e);     /* the last bit of the way, if no move told of it */
      chipLetGo();
      /* A tap on a tucked chip only brings that chip back. Going to the start or the end is for a tap on
         one that was already out: from the very top to the end, from anywhere else to the start. */
      if (!moved && !wasTuck){
        var m = chipMap(kind === "sec" ? sectionPageList() : pageOrder()), p = chipRead(m);
        chipGo(kind, m, p != null && -chipTop(m, p, 0) < Math.max(60, m.view * .3) ? 1 : 0);
        chipRun.p = chipRun.goal;
        if (chipRun.raf) cancelAnimationFrame(chipRun.raf);
        chipTick();
      }
      kickChipTuck();
      paintNavChips();
    }
    el.addEventListener("pointerup", endChip);
    el.addEventListener("pointercancel", endChip);
    /* a capture that is taken away mid-drag would otherwise leave chipDrag
       set for the rest of the session, and with it every page swap frozen */
    el.addEventListener("lostpointercapture", endChip);
  }
  /* The finger is off. What is left of the way the view goes by itself (chipTick). */
  function chipLetGo(){
    chipDrag = null;
    document.body.classList.remove("chipdrag");
    [$("secChip"), $("bookChip")].forEach(function(c){ if (c){ c.classList.remove("on"); applyChipXform(c); } });
    if (chipRun.on && !chipRun.raf){ chipRun.last = nowMs(); chipRun.raf = requestAnimationFrame(chipTick); }
  }
  wireNavChip("secChip", "sec");
  wireNavChip("bookChip", "book");
  /* A held chip switches turning the page by scrolling off for as long as it lasts, which makes an
     unfinished drag expensive: if the finger lifts where the chip never hears of it (capture refused,
     lifted off the edge of the screen), pages would not turn for the rest of the session. This listens
     on the way back up, so the chip's own handler comes first and this only picks up what it missed. */
  ["pointerup", "pointercancel"].forEach(function(evt){
    document.addEventListener(evt, function(e){
      if (!chipDrag) return;
      if (chipDrag.id != null && e.pointerId != null && e.pointerId !== chipDrag.id) return;
      chipLetGo();
      kickChipTuck();
      paintNavChips();
    });
  });
  /* ...and whoever touches the page while the view is still on its last bit of the way has it at once. */
  document.addEventListener("pointerdown", function(e){
    if (chipRun.on && !(e.target && e.target.closest && e.target.closest(".navchip"))) chipStop();
  }, true);
""")
rep("""  var pageTagTimer = null;
  var pageTagDrag = null;
  var chipDrag = null;""", """  var chipDrag = null;""")

# ---- 5. the page turn ----
cut("""    /* A chip drag now scrolls the page the same way a finger does, over-scrolling
       into the neighbour's peek band""", """    var p = $("paper");
    if (!p) return;
    var pr = usablePageViewport();

    /* Two different lines, not one.""", """    /* While a chip moves the view, only its own step may turn the page: in the same frame, with the view
       already in its place (chipStep). Two things turning pages at once is what used to bounce here. */
    if (chipRun.on && !chipRun.turn) return;
    /* After a turn that was not finished at once, wait a moment: a throw carried over could satisfy the
       line again on the first frame of the new page. A chip has no throw. */
    if (!chipRun.on && Date.now() < (handover.until || 0)) return;
""")
rep("""                (typeof warmInkNow === "function") && !!warmInkNow(target.id);

    handover.busy = true;""", """                (typeof warmInkNow === "function") && !!warmInkNow(target.id);
    /* Under a chip there are no slow turns: the page next door is on the screen already, whole, and can
       be scrolled on; it is turned to when its handwriting has come. */
    if (chipRun.on && !light){ chipRun.cold = nowMs(); warmInkLoad(target.id).catch(function(){}); return; }

    handover.busy = true;""")
rep("""      /* and so does a held chip */
      if (typeof chipDrag === "object" && chipDrag && chipDrag.prog != null){
        var js = Number(chipDrag.peekSlope);
        if (!(js > 0)) js = Math.max(1, listVirtual(chipDrag.list || []) * pageZoom());
        chipDrag.join = {
          id: visualNoteId() || pend.id, prog: chipDrag.prog,
          scroll: p.scrollTop, slope: js, dir: pend.dir
        };
      }
""", "")
rep("""          /* Rebase a held chip just as rebasePan repairs a held finger. The
             following chipChase frame must continue from this exact overlap,
             not reinterpret the same pointer as frac .2/.8 of the new page. */
          if (typeof chipDrag === "object" && chipDrag && chipDrag.prog != null){
            var js = Number(chipDrag.peekSlope);
            if (!(js > 0)) js = Math.max(1, listVirtual(chipDrag.list || []) * pageZoom());
            chipDrag.join = {
              id: visualNoteId() || pend.id, prog: chipDrag.prog,
              scroll: p.scrollTop, slope: js, dir: pend.dir
            };
          }
""", "")
rep("""                      (typeof pageTagDrag === "object" && pageTagDrag);""", """                      !!chipDrag;""")
# nobody puts a page into this queue any more
rep("""    handover.glide = null; handover.glideCarry = null;
    if (handover.queued && handover.queued.id && handover.queued.id !== state.noteId){
      var q = handover.queued; handover.queued = null;
      chipLand = { id: q.id, frac: q.frac };
      if (typeof openPage === "function") openPage(q.id, true);
      else go({ nbId: state.nbId, noteId: q.id }, true);
    } else {
      handover.queued = null;
    }
  }""", """    handover.glide = null; handover.glideCarry = null;
  }""")
rep("""        if (handover.queued && handover.queued.id &&
            handover.queued.id !== state.noteId){
          var q = handover.queued; handover.queued = null;
          chipLand = { id: q.id, frac: q.frac };
          if (typeof openPage === "function") openPage(q.id, true);
          else go({ nbId: state.nbId, noteId: q.id }, true);
        } else {
          handover.queued = null;
        }""", "")

# ---- 6. landing ----
rep("""      var land = (chipLand.frac || 0); chipLand = null;""", """      var landing = chipLand, land = (chipLand.frac || 0); chipLand = null;""")
rep("""      if (typeof restoreScroll === "function") restoreScroll(land * span, 0);
      if (typeof paintNavChips === "function") paintNavChips();""", """      if (landing.map) chipLanded(landing);
      else if (typeof restoreScroll === "function") restoreScroll(land * span, 0);
      if (typeof paintNavChips === "function") paintNavChips();""")
rep("""    } else if (chipLand != null && !swapping() && !chipDrag){""", """    } else if (chipLand != null && !swapping() && !chipDrag && !chipRun.on){""")

rep("""  /* the sheet, as it believes itself to be */
  diag.sheet = function(){""", """  /* where a page chip is taking the view (b229) */
  diag.chip = function(){ var m = chipRun.map || chipMap(pageOrder()), p = chipRead(m); return { on: chipRun.on, goal: chipRun.goal, p: chipRun.p, at: p, all: m.all, H: m.H, mid: chipMid(m, p || 0), len: m.len.map(Math.round) }; };
  /* the sheet, as it believes itself to be */
  diag.sheet = function(){""")

# ---- 7. who asks whether hands are busy ----
rep("""    if (typeof chipDrag !== "undefined" && chipDrag) return true;
    if (typeof swapping === "function" && swapping()) return true;""", """    if (chipDrag || chipRun.on) return true;
    if (typeof swapping === "function" && swapping()) return true;""")
rep("""    return !!((pan && pan.on) || (glide && glide.raf) || chipDrag || (pinchLive && pinchLive.on) ||""", """    return !!((pan && pan.on) || (glide && glide.raf) || chipDrag || chipRun.on || (pinchLive && pinchLive.on) ||""")
rep("""(glide && glide.raf) || chipDrag ||
              (pinchLive && pinchLive.on) || swapping()""", """(glide && glide.raf) || chipDrag || chipRun.on ||
              (pinchLive && pinchLive.on) || swapping()""")
rep("""    if (typeof chipDrag !== "undefined" && chipDrag) return true;
    return false;
  }""", """    if (chipDrag || chipRun.on || (chipLand && chipLand.map)) return true;
    return false;
  }""")
rep("""        if (name === "note" && typeof follow === "object" && follow && follow.raf) return;      /* so does one that follows a recording */""",
    """        if (name === "note" && typeof follow === "object" && follow && follow.raf) return;      /* so does one that follows a recording */
        if (name === "note" && chipRun && chipRun.raf) return;                                  /* ...or a page chip */""")
# a place being put back gives way to a chip that is taken meanwhile
rep("""    (function attempt(){
      /* put the band back on: what was stored is a position within the page */""", """    (function attempt(){
      if (chipRun.on && chipRun.p !== chipRun.goal){ placeRestoring = false; if (typeof opening === "object" && opening) opening.id = null; return; }   /* a page chip has the view */
      /* put the band back on: what was stored is a position within the page */""")

# at the same height (on the first and the last page always) the folded blue chip left a strip of ten pixels of the grey one
rep("""    var w = el.offsetWidth || 56;
    var lefty = document.body.classList.contains("lefty");
    return (lefty ? -1 : 1) * Math.round(w * CHIP_TUCK_FRAC);
  }""", """    var w = el.offsetWidth || 56;
    var lefty = document.body.classList.contains("lefty");
    /* Side by side at the same height, as on the first and the last page always: the blue one then goes only as far as
       the grey one shows, or of that one a strip of ten pixels was left to take hold of. (40 and 8: where the two stand.) */
    var g = $("bookChip");
    if (el.id === "secChip" && Math.abs((parseFloat(el.style.top) || 0) - (parseFloat(g.style.top) || 0)) < 34)
      return (lefty ? -1 : 1) * Math.max(0, Math.round(40 - 8 - (g.offsetWidth || 48) * (1 - CHIP_TUCK_FRAC) - 1));
    return (lefty ? -1 : 1) * Math.round(w * CHIP_TUCK_FRAC);
  }""")
rep("""      var at = listProgress(c[2], here);
      if (at >= 0) placeChip(c[1], at);
    });
""", """      var at = listProgress(c[2], here);
      if (at >= 0) placeChip(c[1], at);
    });
    if (held !== "sec") applyChipXform(secEl);                    /* the grey one may have come to its height, or left it */
""")

# pages the chip goes over keep the place they were left at, also in the last moment after the finger has lifted
rep("""    if (!id || (typeof chipDrag === "object" && chipDrag)) return;
    C.setMeta("nplace:" + id""", """    if (!id || chipDrag || chipRun.on) return;
    C.setMeta("nplace:" + id""")

# the folded pen button of the page-only view stands a little further from the edge, clear of the two chips on the first page
rep("""(p.alone = p.alone || { x: .9, y: 0, fold: 1 })""", """(p.alone = p.alone || { x: .88, y: 0, fold: 1 })""")

pathlib.Path(repo, "index.html").write_text(s, encoding="utf-8")
for w in ["pageTagDrag", "pageTagTimer", "handover.queued", "driveChip", "chipSeek", "chipChase", "landOnPage", "pageFracNow", "pageScrollFor", "progressToPlace", "placeForDrag", "chipPeek", "revealChipJoin", "armChipHandover", "pageStick", "pageBand", "CHIP_STICK", "CHIP_SEEK", "applyChipPlace", "listVirtual", "peekSlope", "chipLoading"]:
    k = len(re.findall(r"\b" + re.escape(w), s))
    if k: print("still there:", w, k)
print("built")
