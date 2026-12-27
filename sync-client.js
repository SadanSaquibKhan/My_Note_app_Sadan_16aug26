/* Margin sync — the merge core, and (since MG-04) the sync engine itself.
 *
 * Part 1 is pure functions only: no IndexedDB, no network, no DOM — so it can be
 * tested exhaustively in Node (tests/sync.js, tests/merge3.mjs, tests/syncsim.mjs)
 * without a browser. This is the part that must never lose a note.
 * Part 2 (makeEngine) reads and writes this device's storage and talks to the
 * server. It is handed everything it touches (the store, fetch, the clock), so the
 * same code runs in the app and in the simulated devices of tests/syncsim.mjs.
 *
 * The rules, in plain terms (MG-04, the ones that count now):
 *  - Every record remembers the version both sides last agreed on (its BASE, kept
 *    in a small database of its own on the device). A change from the other device
 *    is compared with that, not with the clock: what only one side changed is
 *    taken from that side, whatever the clocks say.
 *  - A page's typing is merged block by block, and inside a block word by word.
 *    Only where both sides rewrote the very same words does the newer one win, and
 *    then the other version of the whole page is kept beside it (kind "version").
 *  - Page ink is merged stroke by stroke: union of strokes minus what was rubbed
 *    out, the later of rub-out and bring-back winning. A stroke that was moved or
 *    recoloured is taken from the side that moved it.
 *  - Deleting loses against writing: a page deleted here and written on there stays.
 *  - Nothing is ever resolved by silence: if the base is not known, the newer page
 *    stays and the older one is kept as a version.
 *
 * The older rules (last-writer-wins, mergeRecord/changedSince/applyPull below) are
 * what builds up to b210 do. They are kept because tests/sync.js proves them and
 * because a device still on an old build speaks them.
 *  - Blobs (audio, photos) never travel as "light" data: `lightBody` strips them.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.SyncCore = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function num(x) { return (typeof x === "number" && isFinite(x)) ? x : 0; }

  /* A record's clock: the newest of lastEdited / deletedAt. */
  function clock(r) {
    if (!r) return -1;
    return Math.max(num(r.lastEdited), num(r.deletedAt));
  }

  /* Strip anything that must not travel as light JSON (the big binary parts).
     Returns a shallow copy; the original is untouched. */
  function lightBody(r) {
    if (!r || typeof r !== "object") return r;
    var out = {};
    for (var k in r) {
      if (!Object.prototype.hasOwnProperty.call(r, k)) continue;
      if (k === "blob" || k === "orig") continue;          // audio / photo bytes
      out[k] = r[k];
    }
    return out;
  }

  /* True if this record carries page ink we should merge stroke-by-stroke.
     Working sheets store strokes on the practice record (no kind:"page"). */
  function isInk(r) {
    if (!r || !Array.isArray(r.strokes)) return false;
    if (r.kind === "image" || r.kind === "audio" || r.kind === "file") return false;
    return true;
  }

  /* Merge two versions of ONE page-ink record. Order does not matter
     (commutative), and merging the same pair twice changes nothing
     (idempotent) — the two properties that make sync safe. */
  function mergeInk(a, b) {
    if (!a) return b;
    if (!b) return a;
    var byId = {};
    (a.strokes || []).forEach(function (s) { if (s && s.id != null) byId[s.id] = s; });
    (b.strokes || []).forEach(function (s) {
      if (!s || s.id == null) return;
      // a stroke id is drawn once; if both have it, keep either (they're equal)
      if (!byId[s.id]) byId[s.id] = s;
    });
    // union of erase-tombstones (removed) AND un-erase stamps (restored),
    // keeping the LATEST time per id in each. A stroke that was erased and then
    // brought back with Undo carries restored[id] later than removed[id], so the
    // merge no longer drops it forever the way a grow-only remove-set did.
    var removed = {}, restored = {};
    function fold(into, m) {
      if (!m) return;
      Object.keys(m).forEach(function (id) {
        var t = num(m[id]);
        if (into[id] == null || t > into[id]) into[id] = t;
      });
    }
    fold(removed, a.removed);   fold(removed, b.removed);
    fold(restored, a.restored); fold(restored, b.restored);
    // a stroke survives unless its LAST action was an erase: hidden only when it
    // was erased and not restored at least as late.
    function erased(id) {
      return removed[id] != null && (restored[id] == null || restored[id] < removed[id]);
    }
    var strokes = Object.keys(byId)
      .filter(function (id) { return !erased(id); })
      .map(function (id) { return byId[id]; })
      .sort(function (x, y) { return num(x.t) - num(y.t); });   // keep replay order

    var base = clock(a) >= clock(b) ? a : b;                    // carry newer scalars
    var out = {};
    for (var k in base) if (Object.prototype.hasOwnProperty.call(base, k)) out[k] = base[k];
    out.strokes = strokes;
    out.removed = removed;
    out.restored = restored;
    out.lastEdited = Math.max(num(a.lastEdited), num(b.lastEdited));
    return out;
  }

  /* Merge two versions of any record.
       - Ink is stroke-merged, so it can NEVER lose a stroke (union of both).
       - Everything else is plain last-writer-wins by clock, which converges to
         the identical winner on every device. The losing version is not kept
         inline: an inline copy does not travel through a last-writer-wins server,
         so it would make devices disagree and break convergence. Nothing
         important is lost by this: two devices editing the SAME note's text at
         once is rare for this user, and a delete is not destruction — the app
         keeps deleted notes in its trash/tombstone, recoverable. A future
         "keep both text versions" needs version vectors and is out of scope for
         the groundwork. */
  function mergeRecord(a, b) {
    if (!a) return b;
    if (!b) return a;
    if (isInk(a) && isInk(b)) return mergeInk(a, b);
    var ca = clock(a), cb = clock(b);
    if (ca === cb) return a;                                    // identical age: stable pick
    return ca > cb ? a : b;                                     // last writer wins, cleanly
  }

  /* Records in `map` (keyed by "store/id") whose clock is newer than `since`.
     This is what a device pushes. Blobs are stripped. */
  function changedSince(map, since) {
    since = num(since);
    var out = [];
    Object.keys(map || {}).forEach(function (key) {
      var r = map[key];
      if (!r) return;
      if (clock(r) > since) {
        var slash = key.indexOf("/");
        out.push({
          store: key.slice(0, slash),
          id: key.slice(slash + 1),
          updated_at: clock(r),
          deleted: r.deletedAt ? 1 : 0,
          device: r.editedOn || null,
          body: lightBody(r)
        });
      }
    });
    return out;
  }

  /* Fold a pulled batch of rows into a local map, merging each. Returns the new
     map plus a count, without mutating the input. */
  function applyPull(localMap, rows) {
    var map = {};
    for (var k in (localMap || {})) if (Object.prototype.hasOwnProperty.call(localMap, k)) map[k] = localMap[k];
    var applied = 0;
    (rows || []).forEach(function (row) {
      if (!row || !row.store || row.id == null) return;
      var key = row.store + "/" + row.id;
      var incoming = row.body;
      if (typeof incoming === "string") {
        try { incoming = JSON.parse(incoming); } catch (e) { incoming = {}; }
      }
      if (!incoming || typeof incoming !== "object") incoming = {};
      // rebuild the scalar clocks the record layer expects
      if (incoming.lastEdited == null && row.updated_at != null && !row.deleted)
        incoming.lastEdited = row.updated_at;
      if (row.deleted && incoming.deletedAt == null) incoming.deletedAt = row.updated_at;
      map[key] = mergeRecord(map[key], incoming);
      applied++;
    });
    return { map: map, applied: applied };
  }

  /* =====================================================================
     MG-04, part 1: three-way merging
     ===================================================================== */
  var REV = 2;                         /* index.html refuses to sync with an older helper */

  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function plain(x) { return !!x && typeof x === "object" && !Array.isArray(x); }

  /* The same JSON whatever order the keys were put in. */
  function canon(x) {
    if (x === undefined) return "null";
    if (x === null || typeof x !== "object") { var j = JSON.stringify(x); return j === undefined ? "null" : j; }
    if (Array.isArray(x)) return "[" + x.map(canon).join(",") + "]";
    return "{" + Object.keys(x).sort().filter(function (k) { return x[k] !== undefined; })
      .map(function (k) { return JSON.stringify(k) + ":" + canon(x[k]); }).join(",") + "}";
  }
  /* 53-bit string hash (cyrb53): to tell two versions apart, not for secrets */
  function hash(str) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57, i, ch;
    for (i = 0; i < str.length; i++) {
      ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  function same(a, b) { return a === b || canon(a) === canon(b); }

  /* ---- 1. a page's words, in blocks ----
     The stored page is a string of HTML. Cut at the top level it is a list of
     paragraphs, headings, lists, pictures... Cutting never changes a character:
     the pieces joined together are the page again. */
  var VOID = { br: 1, hr: 1, img: 1, input: 1, wbr: 1, col: 1, embed: 1, source: 1, track: 1, area: 1, base: 1, link: 1, meta: 1, param: 1 };
  var BLOCK = { p: 1, div: 1, h1: 1, h2: 1, h3: 1, h4: 1, h5: 1, h6: 1, ul: 1, ol: 1, li: 1, pre: 1, blockquote: 1, hr: 1,
    figure: 1, details: 1, summary: 1, table: 1, thead: 1, tbody: 1, tr: 1, td: 1, th: 1, section: 1, article: 1, header: 1, footer: 1, address: 1, dl: 1, dt: 1, dd: 1 };
  var TOKEN = /<!--[\s\S]*?-->|<\/?[a-zA-Z][^\s>\/]*(?:"[^"]*"|'[^']*'|[^'">])*>|&(?:[a-zA-Z][a-zA-Z0-9]*|#[0-9]+|#[xX][0-9a-fA-F]+);|[\s\u00a0]+|[^\s\u00a0<&]+|[<&]/g;

  function tokens(html) { return String(html || "").match(TOKEN) || []; }
  function tagOf(t) {
    if (t.charAt(0) !== "<" || t.length < 3) return null;
    var m = /^<(\/?)([a-zA-Z][^\s>\/]*)/.exec(t);
    if (!m) return null;
    var name = m[2].toLowerCase();
    return { name: name, close: !!m[1], empty: !m[1] && !!VOID[name] };
  }
  /* true if every tag that opens closes, in order */
  function balanced(toks) {
    var stack = [];
    for (var i = 0; i < toks.length; i++) {
      var g = tagOf(toks[i]);
      if (!g || g.empty) continue;
      if (!g.close) stack.push(g.name);
      else if (stack.pop() !== g.name) return false;
    }
    return !stack.length;
  }
  function splitBlocks(html) {
    var toks = tokens(html), out = [], run = "", depth = 0, stack = [], isBlock = false;
    function end() { if (run) out.push(run); run = ""; }
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i], g = tagOf(t);
      if (depth === 0) {
        if (g && !g.close && BLOCK[g.name]) {
          end(); run = t;
          if (g.empty) { end(); continue; }
          depth = 1; stack = [g.name]; isBlock = true;
          continue;
        }
        run += t;                       /* a bare line: text, b, i, a ... */
        if (g && g.name === "br") { end(); continue; }
        if (g && !g.close && !g.empty) { depth = 1; stack = [g.name]; isBlock = false; }
        else if (g && g.close) return [String(html)];          /* a stray close: do not guess */
        continue;
      }
      run += t;
      if (g && !g.empty) {
        if (!g.close) { stack.push(g.name); depth++; }
        else {
          if (stack.pop() !== g.name) return [String(html)];
          depth--;
          if (depth === 0 && isBlock) end();
        }
      }
    }
    if (depth) return [String(html)];
    end();
    return out;
  }
  /* What two copies of one block may differ in without anybody having edited it:
     a space that is a no-break space on one device, a class left empty, the size
     a picture's box was reserved at, the words a button label was given on load. */
  function norm(t) {
    if (t.charAt(0) === "<") {
      return t.replace(/ (?:data-ar|title|data-name)="[^"]*"/g, "").replace(/ (?:class|style)=""/g, "").replace(/\s+>$/, ">");
    }
    return t.replace(/&nbsp;|\u00a0/g, " ").replace(/\u200b/g, "").replace(/\s+/g, " ");
  }
  function normBlock(b) { return tokens(b).map(norm).join("").replace(/ +/g, " "); }
  function normHtml(h) { return splitBlocks(h).map(normBlock).join("\n"); }

  /* longest common subsequence: for each item of `a`, where it is in `b`, or -1 */
  function match(a, b) {
    var n = a.length, m = b.length, map = new Array(n), i, j;
    for (i = 0; i < n; i++) map[i] = -1;
    var lo = 0; while (lo < n && lo < m && a[lo] === b[lo]) { map[lo] = lo; lo++; }
    var ea = n, eb = m; while (ea > lo && eb > lo && a[ea - 1] === b[eb - 1]) { ea--; eb--; map[ea] = eb; }
    var N = ea - lo, M = eb - lo;
    if (!N || !M) return map;
    if (N * M > 9e6) return map;        /* absurdly different: treat the middle as rewritten */
    var W = M + 1, L = new Uint16Array((N + 1) * W);
    for (i = N - 1; i >= 0; i--) for (j = M - 1; j >= 0; j--)
      L[i * W + j] = a[lo + i] === b[lo + j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
    i = 0; j = 0;
    while (i < N && j < M) {
      if (a[lo + i] === b[lo + j]) { map[lo + i] = lo + j; i++; j++; }
      else if (L[(i + 1) * W + j] >= L[i * W + j + 1]) i++; else j++;
    }
    return map;
  }
  /* Walk base, a and b together: stretches where all three agree, and between
     them stretches where at least one of the two was changed. */
  function diff3(base, a, b, kb, ka, kx) {
    var ma = match(kb, ka), mb = match(kb, kx), out = [], i = 0, x = 0, y = 0;
    for (;;) {
      var k = i; while (k < base.length && !(ma[k] >= x && mb[k] >= y)) k++;
      var ex = k < base.length ? ma[k] : a.length, ey = k < base.length ? mb[k] : b.length;
      if (k > i || ex > x || ey > y)
        out.push({ o: base.slice(i, k), a: a.slice(x, ex), b: b.slice(y, ey), ko: kb.slice(i, k), ka: ka.slice(x, ex), kb: kx.slice(y, ey) });
      if (k >= base.length) return out;
      out.push({ ok: 1, a: a[ex], b: b[ey] });
      i = k + 1; x = ex + 1; y = ey + 1;
    }
  }
  function eqList(p, q) { if (p.length !== q.length) return false; for (var i = 0; i < p.length; i++) if (p[i] !== q[i]) return false; return true; }
  /* both lists, what they share once, in one order that both devices arrive at */
  function union(first, second, kf, ks) {
    var m = match(kf, ks), out = [], j = 0;
    for (var i = 0; i < first.length; i++) {
      if (m[i] >= 0) { while (j < m[i]) out.push(second[j++]); j = m[i] + 1; }
      out.push(first[i]);
    }
    while (j < second.length) out.push(second[j++]);
    return out;
  }
  var CARRIES = /data-(?:img|file|ink|pracid|tex)="[^"]*"|\bid="sp_[^"]*"/g;
  function carries(toks) {
    var out = [];
    toks.forEach(function (t) {
      if (t.charAt(0) === "<") { var m = t.match(CARRIES); if (m) out.push.apply(out, m); }
      else if (/\S/.test(norm(t))) out.push(norm(t).trim());
    });
    return out;
  }
  /* does `kept` still say everything `gone` said? */
  function says(kept, gone) {
    var have = {};
    carries(kept).forEach(function (w) { have[w] = (have[w] || 0) + 1; });
    return carries(gone).every(function (w) { return have[w]-- > 0; });
  }

  /* How alike two blocks are, 0 to 1. The same picture is the same block wherever
     it was moved to; otherwise it is the share of words they have in common. */
  function alike(p, q) {
    if (p === q) return 1;
    var cp = (p.match(CARRIES) || []).join(), cq = (q.match(CARRIES) || []).join();
    var wp = p.replace(/<[^>]*>/g, " ").split(/\s+/).filter(Boolean), wq = q.replace(/<[^>]*>/g, " ").split(/\s+/).filter(Boolean);
    if (!wp.length && !wq.length) return cp && cp === cq ? 1 : 0;
    var have = {}, both = 0;
    wp.forEach(function (w) { have["$" + w] = (have["$" + w] || 0) + 1; });
    wq.forEach(function (w) { if (have["$" + w] > 0) { have["$" + w]--; both++; } });
    var s = 2 * both / (wp.length + wq.length);
    return cp && cp === cq ? Math.max(s, .6) : s;
  }
  /* which block of `b` each block of `a` became, in order; -1 if none is alike */
  function pair(a, b) {
    var n = a.length, m = b.length, map = [], i, j, W = m + 1;
    for (i = 0; i < n; i++) map[i] = -1;
    if (!n || !m || n * m > 40000) return map;
    var L = new Float64Array((n + 1) * W), A = new Float64Array(n * m);
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) {
      var k = alike(a[i], b[j]); if (k < .34) k = 0; A[i * m + j] = k;
      L[i * W + j] = Math.max(k ? L[(i + 1) * W + j + 1] + k : 0, L[(i + 1) * W + j], L[i * W + j + 1]);
    }
    i = 0; j = 0;
    while (i < n && j < m) {
      var here = L[i * W + j];
      if (A[i * m + j] && Math.abs(L[(i + 1) * W + j + 1] + A[i * m + j] - here) < 1e-9) { map[i] = j; i++; j++; }
      else if (Math.abs(L[(i + 1) * W + j] - here) < 1e-9) i++; else j++;
    }
    return map;
  }
  function isWord(t) { return !!t && /^[^\s\u00a0<&]/.test(t); }
  /* two words that never stood side by side do not become one */
  function join(toks) {
    var out = "";
    for (var i = 0; i < toks.length; i++) out += (i && isWord(toks[i - 1]) && isWord(toks[i]) ? " " : "") + toks[i];
    return out;
  }

  /* base: the page both sides last agreed on. a and b: the page on each side.
     newer: "a" or "b". Returns { html, clash } — clash means the older side had
     words that are not on the merged page (both rewrote the same ones). */
  function mergeHtml(base, a, b, newer) {
    base = base || ""; a = a || ""; b = b || "";
    if (a === b) return { html: a, clash: false };
    if (a === base) return { html: b, clash: false };
    if (b === base) return { html: a, clash: false };
    var N = newer === "a" ? "a" : "b", O = N === "a" ? "b" : "a", clash = false, res = [];

    /* one block both sides changed: word by word */
    function words(o, x) {
      var to = tokens(o), ta = tokens(x.a), tb = tokens(x.b), bad = false, out = [];
      if (to.length * Math.max(ta.length, tb.length) > 6e6) return null;
      diff3(to, ta, tb, to.map(norm), ta.map(norm), tb.map(norm)).forEach(function (w) {
        if (w.ok) { out.push(w[N]); return; }
        if (eqList(w.ka, w.kb)) { out.push.apply(out, w[N]); return; }
        if (eqList(w.ka, w.ko)) { out.push.apply(out, w.b); return; }
        if (eqList(w.kb, w.ko)) { out.push.apply(out, w.a); return; }
        if (!w.a.length || !w.b.length) { out.push.apply(out, w.a.length ? w.a : w.b); return; }   /* taken out here, changed there: the change stays */
        if (!w.o.length) {                                                                          /* both added at this very spot */
          var so = w[O].join(""), sn = w[N].join("");
          if (sn.indexOf(so) >= 0) out.push.apply(out, w[N]);
          else if (so.indexOf(sn) >= 0) out.push.apply(out, w[O]);
          else { out.push.apply(out, w[O]); out.push.apply(out, w[N]); }
          return;
        }
        out.push.apply(out, w[N]);
        if (!says(w[N], w[O])) bad = true;
      });
      return balanced(out) ? { html: join(out), bad: bad } : null;
    }
    /* a stretch of blocks both sides changed. First which block became which;
       what has no partner is new. New blocks of both sides are kept, the older
       side's first; a block taken out on one side stays out unless the other
       side wrote in it. */
    function stretch(h) {
      var side = {}, g, k;
      ["a", "b"].forEach(function (z) {
        var keys = z === "a" ? h.ka : h.kb, map = pair(h.ko, keys), used = {}, ins = [], at = 0, last = -1, j;
        for (k = 0; k <= h.o.length; k++) ins[k] = { v: [], k: [] };
        map.forEach(function (j) { if (j >= 0) used[j] = 1; });
        for (j = 0; j < keys.length; j++) {
          if (used[j]) { at = map.indexOf(j) + 1; last = j; continue; }
          ins[at].v.push(h[z][j]); ins[at].k.push(keys[j]);
        }
        side[z] = { map: map, ins: ins, keys: keys };
      });
      for (g = 0; g <= h.o.length; g++) {
        var io = side[O].ins[g], iN = side[N].ins[g];
        res.push.apply(res, union(io.v, iN.v, io.k, iN.k));
        if (g === h.o.length) break;
        var ja = side.a.map[g], jb = side.b.map[g], ko = h.ko[g];
        if (ja < 0 && jb < 0) continue;
        if (ja < 0) { if (h.kb[jb] !== ko) res.push(h.b[jb]); continue; }
        if (jb < 0) { if (h.ka[ja] !== ko) res.push(h.a[ja]); continue; }
        var x = { a: h.a[ja], b: h.b[jb] };
        if (h.ka[ja] === h.kb[jb]) { res.push(x[N]); continue; }
        if (h.ka[ja] === ko) { res.push(x.b); continue; }
        if (h.kb[jb] === ko) { res.push(x.a); continue; }
        var w = words(h.o[g], x);
        if (w) { res.push(w.html); if (w.bad) clash = true; continue; }
        res.push(x[N]);
        if (!says(tokens(x[N]), tokens(x[O]))) clash = true;
      }
    }
    var bo = splitBlocks(base), ba = splitBlocks(a), bb = splitBlocks(b);
    diff3(bo, ba, bb, bo.map(normBlock), ba.map(normBlock), bb.map(normBlock)).forEach(function (h) {
      if (h.ok) { res.push(h[N]); return; }
      if (eqList(h.ka, h.kb)) { res.push.apply(res, h[N]); return; }
      if (eqList(h.ka, h.ko)) { res.push.apply(res, h.b); return; }
      if (eqList(h.kb, h.ko)) { res.push.apply(res, h.a); return; }
      stretch(h);
    });
    /* a bare line and another bare line, side by side, would read as one */
    var html = "";
    res.forEach(function (b) { if (html && b && !/^<(?:p|div|h[1-6]|ul|ol|li|pre|blockquote|hr|figure|details|table)\b/i.test(b) && !/(?:<br[^>]*>|<\/(?:p|div|h[1-6]|ul|ol|li|pre|blockquote|figure|details|table)>|<hr[^>]*>)$/i.test(html)) html += "<br>"; html += b; });
    return { html: html, clash: clash };
  }
  /* is every block of `inner` somewhere in `outer`? */
  function htmlWithin(inner, outer) {
    var have = {};
    splitBlocks(outer).forEach(function (b) { var k = normBlock(b); have[k] = (have[k] || 0) + 1; });
    return splitBlocks(inner).every(function (b) { var k = normBlock(b); return !k.replace(/<[^>]*>/g, "").trim() && !/data-/.test(k) || have[k]-- > 0; });
  }

  /* ---- 2. what a record says, apart from when and where it was saved ---- */
  /* settings that describe this screen and this hand, not the notes: they are kept
     where they are and never count as a change */
  var CFG_HERE = ["railMin", "secMin", "listMin", "railW", "secW", "listW", "recentH", "lockRail", "lockSec", "lockList",
    "favPos", "favMin", "jumpPos", "jumpMin", "lassoPopOff", "uiScale", "workFold", "favShut", "jumpShut", "fullLock"];
  var CLOCKS = { lastEdited: 1, editedOn: 1, revisedAt: 1, blob: 1, orig: 1 };
  function isCfg(store, r) { return store === "meta" && r && (r.k || r.id) === "cfg" && plain(r.v); }

  function inkStamps(r) {
    var st = {};
    (r.strokes || []).forEach(function (s) {
      if (!s || s.id == null) return;
      var c = {}; for (var k in s) if (has(s, k) && k.charAt(0) !== "_") c[k] = s[k];
      st[s.id] = hash(canon(c));
    });
    return st;
  }
  /* the record's own words: no clocks, no bytes, nothing kept for sync's own use */
  function essence(store, r) {
    if (!r) return null;
    var out = {}, k;
    if (store === "meta") {
      var v = r.v;
      if (isCfg(store, r)) { v = {}; for (k in r.v) if (has(r.v, k) && CFG_HERE.indexOf(k) < 0) v[k] = r.v[k]; }
      return { id: r.k || r.id, k: r.k || r.id, v: v === undefined ? null : v };
    }
    var ink = isInk(r) && r.kind !== "version";
    for (k in r) {
      if (!has(r, k) || CLOCKS[k] || k.charAt(0) === "_" || r[k] === undefined) continue;
      if (ink && (k === "strokes" || k === "removed" || k === "restored")) continue;
      if (k === "strokes" && !ink) continue;         /* an importer once gave pictures an empty list */
      if (k === "deletedAt" || k === "deletedVia") { if (r[k] == null) continue; }
      out[k] = r[k];
    }
    if (ink) { out._st = inkStamps(r); out._rm = r.removed || {}; out._rs = r.restored || {}; }
    return out;
  }
  function print(store, r) { return r ? hash(canon(essence(store, r))) : ""; }

  /* ---- 3. two versions and the one before them ---- */
  function mergeSet(base, a, b, newer) {
    var kb = {}, ka = {}, kx = {};
    (Array.isArray(base) ? base : []).forEach(function (v) { kb[canon(v)] = 1; });
    a.forEach(function (v) { ka[canon(v)] = 1; }); b.forEach(function (v) { kx[canon(v)] = 1; });
    var first = newer === "a" ? a : b, second = newer === "a" ? b : a, seen = {}, out = [];
    first.concat(second).forEach(function (v) {
      var k = canon(v); if (seen[k]) return;
      if (kb[k] && !(ka[k] && kx[k])) return;       /* one side took it out */
      seen[k] = 1; out.push(v);
    });
    return out;
  }
  function mergeMap(base, a, b, newer) {
    var out = {}, keys = {}, k, bo = plain(base) ? base : null;
    for (k in a) if (has(a, k)) keys[k] = 1;
    for (k in b) if (has(b, k)) keys[k] = 1;
    Object.keys(keys).forEach(function (k) {
      var va = a[k], vb = b[k], v;
      if (same(va, vb)) v = va;
      else if (bo && same(va, bo[k])) v = vb;
      else if (bo && same(vb, bo[k])) v = va;
      else v = newer === "a" ? va : vb;
      if (v !== undefined) out[k] = v;
    });
    return out;
  }
  /* strokes: the union, minus what was rubbed out last; a stroke both sides have
     but in two shapes (moved, recoloured) comes from the side that changed it */
  function mergeInk3(stamps, a, b, newer) {
    var out = mergeInk(a, b), sa = inkStamps(a), sb = inkStamps(b), ia = {}, ib = {};
    (a.strokes || []).forEach(function (s) { if (s) ia[s.id] = s; });
    (b.strokes || []).forEach(function (s) { if (s) ib[s.id] = s; });
    out.strokes = out.strokes.map(function (s) {
      var id = s.id;
      if (!ia[id] || !ib[id] || sa[id] === sb[id]) return s;
      if (stamps && stamps[id] === sa[id]) return ib[id];
      if (stamps && stamps[id] === sb[id]) return ia[id];
      return newer === "a" ? ia[id] : ib[id];
    });
    return out;
  }
  function autoName(t) { return /^\s*(?:S\d+\s*C?\d*\s*P\d+|p?\s*\d+|untitled)?\s*$/i.test(String(t || "")); }
  function wrote(store, base, r) {               /* did this side write something, as opposed to file or star it? */
    if (!base) return true;
    if (store === "notes") return normHtml(base.html) !== normHtml(r.html) || (base.title || "") !== (r.title || "") || !same(base.covers || null, r.covers || null);
    if (store === "assets") {
      if (isInk(r)) { var e = essence(store, r); return !same(base._st || {}, e._st) || !same(base._rs || {}, e._rs); }
      return !same(base._f || null, (r._f && r._f.is) || base._f || null) || (base.w !== r.w || base.h !== r.h);
    }
    return (base.name || "") !== (r.name || "");
  }

  /* base may be null (nobody knows what the two last agreed on).
     Returns { rec, clash, other, kept }:
       other — the older side's record, when some of its words are not in rec
       kept  — the time of a delete that lost against writing */
  function merge3(store, base, a, b) {
    if (!a) return { rec: b }; if (!b) return { rec: a };
    var ca = clock(a), cb = clock(b);
    var newer = ca > cb ? "a" : cb > ca ? "b" : (print(store, a) > print(store, b) ? "a" : "b");
    var N = newer === "a" ? a : b, O = newer === "a" ? b : a;
    var out = {}, k, clash = false, kept = null, keys = {};

    if (store === "meta") {
      out = { id: N.k || N.id, k: N.k || N.id, v: N.v };
      if (plain(a.v) && plain(b.v)) out.v = mergeMap(base ? base.v : null, a.v, b.v, newer);
      return { rec: out, clash: false };
    }
    var ink = isInk(a) && isInk(b) && a.kind !== "version";
    for (k in a) if (has(a, k)) keys[k] = 1;
    for (k in b) if (has(b, k)) keys[k] = 1;
    if (ink) {
      var m = mergeInk3(base && base._st, a, b, newer);
      out.strokes = m.strokes; out.removed = m.removed; out.restored = m.restored;
      delete keys.strokes; delete keys.removed; delete keys.restored;
    }
    Object.keys(keys).forEach(function (k) {
      var va = a[k], vb = b[k];
      if (CLOCKS[k] || k.charAt(0) === "_" || k === "deletedAt" || k === "deletedVia") return;
      if (same(va, vb)) { out[k] = va; return; }
      if (base && k !== "html") {
        if (same(va, base[k])) { out[k] = vb; return; }
        if (same(vb, base[k])) { out[k] = va; return; }
      }
      if (store === "notes" && k === "html") {
        if (base) { var h = mergeHtml(base.html, va, vb, newer); out.html = h.html; if (h.clash) clash = true; }
        else { out.html = N.html; if (!says(tokens(N.html), tokens(O.html))) clash = true; }
        return;
      }
      if (Array.isArray(va) && Array.isArray(vb) && (k === "tags" || k === "covers")) { out[k] = mergeSet(base ? base[k] : null, va, vb, newer); return; }
      if (k === "createdAt") { out[k] = Math.min(num(va) || Infinity, num(vb) || Infinity); if (!isFinite(out[k])) out[k] = N[k]; return; }
      out[k] = N[k] !== undefined ? N[k] : O[k];
      if (store === "notes" && k === "title" && !autoName(O.title) && !autoName(N.title)) clash = true;
    });
    /* deleted on one side */
    var da = num(a.deletedAt), db = num(b.deletedAt);
    out.deletedAt = null;
    if (da && db) { out.deletedAt = N.deletedAt; if (N.deletedVia !== undefined) out.deletedVia = N.deletedVia; }
    else if (da || db) {
      var dead = da ? a : b, alive = da ? b : a, stays;
      if (base) stays = base.deletedAt ? num(base.deletedAt) === num(dead.deletedAt) || clock(alive) >= clock(dead)   /* brought back from the trash there */
                                       : wrote(store, base, alive);
      else stays = clock(alive) >= clock(dead);
      if (stays) kept = num(dead.deletedAt);
      else { out.deletedAt = dead.deletedAt; if (dead.deletedVia !== undefined) out.deletedVia = dead.deletedVia; }
    }
    if (out.deletedVia === undefined && (has(a, "deletedVia") || has(b, "deletedVia"))) out.deletedVia = null;
    if (a.revisedAt || b.revisedAt) out.revisedAt = Math.max(num(a.revisedAt), num(b.revisedAt));
    return { rec: out, clash: clash, other: clash ? O : null, kept: kept };
  }

  /* ---- 4. whose version is this built on? ----
     A counter per device, one step for each time that device sent this record.
     A version that has my newest number was made knowing my newest change. */
  function covers(v, w) { for (var d in (w || {})) if (has(w, d) && num(v && v[d]) < num(w[d])) return false; return true; }
  function most(v, w) { var o = {}, d; for (d in (v || {})) if (has(v, d)) o[d] = num(v[d]); for (d in (w || {})) if (has(w, d)) o[d] = Math.max(num(o[d]), num(w[d])); return o; }

  function readBody(row) {
    var body = row.body;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = null; } }
    if (!plain(body)) body = {};
    if (body.id == null) body.id = row.id;
    if (body.lastEdited == null && row.updated_at != null && !row.deleted) body.lastEdited = Number(row.updated_at) || 0;
    if (row.deleted && body.deletedAt == null) body.deletedAt = Number(row.updated_at) || 1;
    if (row.store === "meta" && body.k == null) body.k = row.id;
    return body;
  }
  function clean(r) { var o = {}; for (var k in r) if (has(r, k) && k !== "_s" && k !== "_f" && k !== "_p") o[k] = r[k]; return o; }

  /* One row from the server against what is here. Pure: the engine does the
     reading and writing around it.
       entry: what sync knows about this record { at, dev, clk, h, b, v, m, cb, cv, sd }
       mine:  the record here, bytes left out (or null)
     Returns { act: "skip" | "same" | "put", rec, entry, other, kept, dirty } */
  function reconcile(o) {
    var store = o.store, E = o.entry || null, mine = o.mine || null, row = o.row, now = o.now, me = o.me;
    if (E && E.at === Number(row.updated_at) && (E.dev || null) === (row.device || null) && !o.again) return { act: "skip" };
    var body = readBody(row), s = body._s, theirs = clean(body);
    var tv = (s && s.v) || {};
    var th = print(store, theirs);
    var next = { at: Number(row.updated_at) || 0, dev: row.device || null, clk: 0, h: th, b: essence(store, theirs), v: tv, m: most(E && E.m, tv), cb: null, cv: null };
    if (body._f && body._f.c === clock(theirs)) next.b._f = body._f.is;
    if (!mine) { next.clk = clock(theirs); return { act: "put", rec: theirs, entry: next, fresh: true }; }
    var mh = print(store, mine);
    if (mh === th) { next.clk = clock(mine); return { act: "same", entry: next }; }
    var knows = E ? covers(tv, E.v) : false;
    var untouched = !!E && mh === E.h;
    if (E && knows && untouched) {
      next.clk = clock(theirs);
      var res = { act: "put", rec: theirs, entry: next };
      /* The first look after an old build. That build may have sent its page into
         a clash and lost it without knowing, so if words written HERE are not in
         what is about to replace them, a copy is kept without a fuss. */
      if (E.sd && store === "notes" && mine.editedOn === me && !mine.deletedAt && !htmlWithin(mine.html, theirs.html)) { res.other = mine; res.quiet = true; }
      return res;
    }
    var base = null;
    if (E && knows) base = E.b;
    else if (E && E.cb && covers(tv, E.cv)) base = E.cb;
    var m = merge3(store, base, mine, theirs);
    var rec = m.rec;
    if (print(store, rec) === th) {
      next.clk = clock(theirs);
      return { act: "put", rec: theirs, entry: next, other: m.other, kept: m.kept };
    }
    rec.lastEdited = Math.max(now, clock(mine) + 1, clock(theirs) + 1);
    if (rec.deletedAt) rec.deletedAt = Math.min(rec.deletedAt, rec.lastEdited);
    rec.editedOn = me;
    next.clk = -1;                       /* what is here now is newer than the server: to be sent */
    return { act: "put", rec: rec, entry: next, other: m.other, kept: m.kept, dirty: true };
  }

  /* The row this device sends for a record, and what it will know once the
     server has it. */
  function outgoing(o) {
    var E = o.entry || null, rec = clean(lightBody(o.rec)), c = clock(rec);
    var v = most(E && E.m, E && E.v); v[o.me] = num(v[o.me]) + 1;
    if (o.store === "meta") rec = { id: rec.k || rec.id, k: rec.k || rec.id, v: rec.v, lastEdited: rec.lastEdited, editedOn: rec.editedOn };
    rec._s = { v: v, c: c };
    if (o.files) rec._f = { c: c, is: o.files };
    var at = Math.max(Math.round(o.now), E ? num(E.at) + 1 : 0);
    var entry = { at: at, dev: o.me, clk: c, h: print(o.store, rec), b: essence(o.store, rec), v: v, m: v,
      cb: E ? (E.dev !== o.me ? E.b : E.cb) || null : null, cv: E ? (E.dev !== o.me ? E.v : E.cv) || null : null };
    if (o.files) entry.b._f = o.files;
    return { row: { store: o.store, id: o.id, updated_at: at, deleted: rec.deletedAt ? 1 : 0, device: o.me, body: rec }, entry: entry, was: E ? num(E.at) : 0 };
  }

  /* The version that did not make it onto the page, as a record of its own.
     Its name comes from what it says, so two devices that keep the same version
     keep it once. */
  function versionOf(noteId, r, quiet) {
    var t = clock(r);
    return { id: "ver_" + hash(noteId + "|" + (r.title || "") + "|" + normHtml(r.html)), noteId: noteId, kind: "version",
      title: r.title || "", html: r.html || "", from: r.editedOn || null, at: t, quiet: !!quiet, seen: null,
      createdAt: t, lastEdited: t, deletedAt: null, editedOn: r.editedOn || null };
  }

  /* ---- 5. a page too big for one row ----
     The database takes two million bytes a row. A page of handwriting above that
     goes in parts, all sent together; whoever receives them puts them back
     together before looking at any of it. */
  var PART = 1500000;
  function splitRow(row) {
    var body = JSON.stringify(row.body);
    if (body.length <= PART || !row.body || !Array.isArray(row.body.strokes)) return [row];
    var ss = row.body.strokes, parts = [[]], size = body.length - JSON.stringify(ss).length, at = size;
    ss.forEach(function (s) {
      var n = JSON.stringify(s).length + 1;
      if (at + n > PART && parts[parts.length - 1].length) { parts.push([]); at = 200; }
      parts[parts.length - 1].push(s); at += n;
    });
    var g = row.updated_at + "@" + row.device;
    return parts.map(function (p, i) {
      var b;
      if (i === 0) { b = clean(row.body); b._s = row.body._s; b.strokes = p; }
      else b = { id: row.id + "~" + i, noteId: row.body.noteId, kind: "page", strokes: p, removed: {}, restored: {}, createdAt: row.body.createdAt, lastEdited: row.body.lastEdited, deletedAt: row.body.deletedAt || null, editedOn: row.body.editedOn };
      b._p = { n: parts.length, i: i, g: g, of: row.id };
      return { store: row.store, id: i ? row.id + "~" + i : row.id, updated_at: row.updated_at, deleted: row.deleted, device: row.device, body: b };
    });
  }
  /* rows: parts of one record, any order. The whole row, or null if one is still missing. */
  function joinRows(rows) {
    var by = {}, head = null;
    rows.forEach(function (r) { var b = readBody(r), p = b._p; if (p) { by[p.g + "#" + p.i] = { row: r, body: b, p: p }; if (p.i === 0 && (!head || Number(r.updated_at) > Number(head.row.updated_at))) head = by[p.g + "#0"]; } });
    if (!head) return null;
    var body = clean(head.body); body._s = head.body._s; body.strokes = [];
    for (var i = 0; i < head.p.n; i++) { var x = by[head.p.g + "#" + i]; if (!x) return null; body.strokes = body.strokes.concat(x.body.strokes || []); }
    var o = {}; for (var k in head.row) if (has(head.row, k)) o[k] = head.row[k];
    o.body = body; return o;
  }

  return {
    clock: clock,
    lightBody: lightBody,
    isInk: isInk,
    mergeInk: mergeInk,
    mergeRecord: mergeRecord,
    changedSince: changedSince,
    applyPull: applyPull,
    /* MG-04 */
    REV: REV, canon: canon, hash: hash, same: same, tokens: tokens, balanced: balanced,
    splitBlocks: splitBlocks, normBlock: normBlock, normHtml: normHtml, matchLists: match, htmlWithin: htmlWithin,
    mergeHtml: mergeHtml, essence: essence, print: print, merge3: merge3, mergeInk3: mergeInk3, inkStamps: inkStamps,
    covers: covers, most: most, readBody: readBody, clean: clean, reconcile: reconcile, outgoing: outgoing,
    versionOf: versionOf, splitRow: splitRow, joinRows: joinRows, CFG_HERE: CFG_HERE
  };
});
