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
  var REV = 3;                         /* index.html refuses to sync with an older helper (3 since b247) */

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
      return t.replace(/ (?:data-ar|title|data-name)="[^"]*"/g, "").replace(/ class="([^"]*)"/, function (m, c) { c = c.split(/\s+/).filter(function (x) { return x && x !== "missing" && x !== "on" && x !== "lit"; }).join(" "); return c ? ' class="' + c + '"' : ""; })
        .replace(/ style=""/g, "").replace(/\s+>$/, ">");
    }
    return t.replace(/&nbsp;|\u00a0/g, " ").replace(/\u200b/g, "").replace(/\s+/g, " ");
  }
  /* the words on a file's or a working sheet's label are put there when the page is
     shown ("missing file" on a device that does not have it): not something written */
  var LABEL = /(<span\b[^>]*\bclass="[^"]*\b(?:filechip|pracpin)\b[^"]*"[^>]*>)[^<]*(<\/span>)/g;
  function normBlock(b) {
    if (/<pre\b/i.test(b)) return b.split(/(<pre\b[\s\S]*?<\/pre>)/i).map(function (x, i) { return i % 2 ? norms(tokens(x)).join("") : x && plainNorm(x); }).join("");
    return plainNorm(b);
  }
  function plainNorm(b) { return tokens(b.replace(LABEL, "$1$2")).map(norm).join("").replace(/ +/g, " "); }
  /* In a block of code each space and each line end says something: an indented line of Python is another program. */
  function norms(toks) {
    var code = 0;
    return toks.map(function (t) {
      var g = tagOf(t); if (g && g.name === "pre") code = Math.max(0, code + (g.close ? -1 : 1));
      return code && t.charAt(0) !== "<" ? t.replace(/&nbsp;|\u00a0/g, " ").replace(/\u200b/g, "") : norm(t);
    });
  }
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
  /* The same for a page of hundreds of lines, where every line against every line would take too long: what is equal is a fixed point, and between two of
     those the lines are gone through in order, each against the next dozen. (Without partners all lines of both sides counted as new, and the page stood there twice.) */
  function pairLong(a, b, least, map) {
    var eq = match(a, b), i = 0, j = 0, n = a.length, m = b.length;
    while (i < n) {
      if (eq[i] >= 0) { map[i] = eq[i]; j = eq[i] + 1; i++; continue; }
      var end = i, stop = m; while (end < n && eq[end] < 0) end++; if (end < n) stop = eq[end];
      if ((end - i) * (stop - j) <= 40000) { var i0 = i, j0 = j; pair(a.slice(i, end), b.slice(j, stop), least).forEach(function (x, k) { if (x >= 0) map[i0 + k] = j0 + x; }); i = end; j = stop; continue; }
      for (; i < end; i++) { var best = -1, how = 0; for (var q = j; q < stop && q < j + 12; q++) { var k = alike(a[i], b[q]); if (k >= least && k > how + 1e-9) { how = k; best = q; } } if (best >= 0) { map[i] = best; j = best + 1; } }
    }
    return map;
  }
  function pair(a, b, least) {
    least = least || .34;
    var n = a.length, m = b.length, map = [], i, j, W = m + 1;
    for (i = 0; i < n; i++) map[i] = -1;
    if (!n || !m) return map;
    if (n * m > 40000) return pairLong(a, b, least, map);
    var L = new Float64Array((n + 1) * W), A = new Float64Array(n * m);
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) {
      var k = alike(a[i], b[j]); if (k < least) k = 0; A[i * m + j] = k;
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
  /* One spot filled on both sides (older first). What the two begin and end with is
     there once; if one is plainly a version of the other, so is everything they
     share; otherwise the older one's words come first and the newer one's after. */
  function filled(ov, nv, ok, nk) {
    var p = 0, q = 0, n = Math.min(ok.length, nk.length);
    while (p < n && ok[p] === nk[p]) p++;
    while (q < n - p && ok[ok.length - 1 - q] === nk[nk.length - 1 - q]) q++;
    var mo = ov.slice(p, ov.length - q), mn = nv.slice(p, nv.length - q), ko = ok.slice(p, ok.length - q), kn = nk.slice(p, nk.length - q), mid;
    if (!mo.length) mid = mn;
    else if (!mn.length) mid = mo;
    else {
      var m = match(ko, kn), words = function (l) { return l.filter(isWord).length; }, c = ko.filter(function (t, i) { return m[i] >= 0 && isWord(t); }).length;
      mid = c && c >= .6 * Math.min(words(ko), words(kn)) ? union(mo, mn, ko, kn) : mo.concat(mn);
    }
    return nv.slice(0, p).concat(mid, nv.slice(nv.length - q));
  }
  /* Is one of these two new lines a version of the other? Only if every word of the
     shorter is in the longer, in order, or if they are long and nearly the same.
     "Exp 1: 5 mV" and "Exp 2: 7 mV" are two lines, not two versions of one: a line
     that is there twice is seen and struck out, a melted one is spoilt. */
  function versions(p, q) {
    if (p === q) return true;
    var a = tokens(p).filter(isWord), b = tokens(q).filter(isWord), n = Math.min(a.length, b.length);
    if (!n) return (p.match(CARRIES) || []).join() === (q.match(CARRIES) || []).join();
    var c = match(a, b).filter(function (x) { return x >= 0; }).length;
    return (c === n && n > 1) || (c >= 6 && c >= .8 * Math.max(a.length, b.length));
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
      diff3(to, ta, tb, norms(to), norms(ta), norms(tb)).forEach(function (w) {
        if (w.ok) { out.push(w[N]); return; }
        if (eqList(w.ka, w.kb)) { out.push.apply(out, w[N]); return; }
        if (eqList(w.ka, w.ko)) { out.push.apply(out, w.b); return; }
        if (eqList(w.kb, w.ko)) { out.push.apply(out, w.a); return; }
        if (!w.a.length || !w.b.length) { out.push.apply(out, w.a.length ? w.a : w.b); return; }   /* taken out here, changed there: the change stays */
        if (!w.o.length) { out.push.apply(out, filled(w[O], w[N], O === "a" ? w.ka : w.kb, N === "a" ? w.ka : w.kb)); return; }   /* both added at this very spot */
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
        fresh(side[O].ins[g], side[N].ins[g]);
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
    /* new blocks of both sides in one gap: all of them, the older side's first; two
       that are versions of one another (it reached both, and both went on) become one */
    function fresh(io, iN) {
      var m = pair(io.k, iN.k, .6), j = 0;
      io.v.forEach(function (v, i) {
        if (m[i] < 0 || !versions(io.k[i], iN.k[m[i]])) { res.push(v); return; }
        while (j < m[i]) res.push(iN.v[j++]);
        j = m[i] + 1;
        if (io.k[i] === iN.k[m[i]]) { res.push(iN.v[m[i]]); return; }
        var x = {}, w; x[O] = v; x[N] = iN.v[m[i]]; w = words("", x);
        if (w) res.push(w.html); else { res.push(v); res.push(iN.v[m[i]]); }
      });
      while (j < iN.v.length) res.push(iN.v[j++]);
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
  /* "not set", in all the ways records of different builds say it */
  function none(v) { return v == null || v === false || (Array.isArray(v) && !v.length); }
  function like(a, b) { return none(a) ? none(b) : same(a, b); }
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
      if (none(r[k])) continue;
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

  /* does this one hold strokes or words that the other knows nothing of? */
  function unseen(store, r, other) {
    if (isInk(r) && isInk(other)) { var of = {}; (other.strokes || []).forEach(function (s) { if (s) of[s.id] = 1; }); return (r.strokes || []).some(function (s) { return s && !of[s.id] && !has(other.removed || {}, s.id); }); }
    return store === "notes" && typeof r.html === "string" && typeof other.html === "string" && !says(tokens(other.html), tokens(r.html));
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
        if (like(va, base[k])) { out[k] = vb; return; }
        if (like(vb, base[k])) { out[k] = va; return; }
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
    if (da && db) { var last = da > db || (da === db && newer === "a") ? a : b; out.deletedAt = last.deletedAt; if (last.deletedVia !== undefined) out.deletedVia = last.deletedVia; }
    else if (da || db) {
      var dead = da ? a : b, alive = da ? b : a, stays;
      if (base) stays = !!base.deletedAt || wrote(store, base, alive)       /* taken out of the trash there, or written on */
        || (store === "notes" && !!dead.deletedVia && dead.deletedVia === base.notebookId && !!alive.notebookId && alive.notebookId !== base.notebookId);      /* or put into another notebook, before the old one was thrown away with what was still in it */
      /* Nobody knows what the two last agreed on (both began to write on this page while they were apart): then what stands there decides, and only if the
         deleted one holds all of it, the clock. He threw away a page without having seen the lines that were being written on it over there. */
      else stays = unseen(store, alive, dead) || clock(alive) >= clock(dead);
      if (stays) kept = num(dead.deletedAt);
      else { out.deletedAt = dead.deletedAt; if (dead.deletedVia !== undefined) out.deletedVia = dead.deletedVia; }
    }
    if (out.deletedVia === undefined && (has(a, "deletedVia") || has(b, "deletedVia"))) out.deletedVia = null;
    if (a.revisedAt || b.revisedAt) out.revisedAt = Math.max(num(a.revisedAt), num(b.revisedAt));
    return { rec: out, clash: clash, other: clash ? O : null, kept: kept };
  }

  /* ---- 4. whose version is this built on? ----
     A counter per device, higher each time that device sent this record.
     A version that has my newest number was made knowing my newest change. */
  /* Under which name it counts: the device's own, with a mark added that nobody else has. A record gets one when it is sent for the first time, and a new one
     when the server has lost it. For a device that has gone back to an older copy of its data does not know that it once was further on; "higher than all I have
     seen of that device" would then be said of a page that knows nothing of the last ones, and those went. */
  function forked(me) { return me + "~" + Math.random().toString(36).slice(2, 7); }
  function covers(v, w) { for (var d in (w || {})) if (has(w, d) && num(v && v[d]) < num(w[d])) return false; return true; }
  function most(v, w) { var o = {}, d; for (d in (v || {})) if (has(v, d)) o[d] = num(v[d]); for (d in (w || {})) if (has(w, d)) o[d] = Math.max(num(o[d]), num(w[d])); return o; }

  /* ---- handwriting, packed (b252) ----
     Handwriting is a long list of numbers: x, y and press of every point, each to a hundredth. Written out as JSON a full page takes 600,000 signs, and the 300 MB of one
     person are full after some 500 pages. Packed, only the step from one point to the next is written, in signs that carry five bits each and one that says "goes on": less
     than a third, and exactly the same numbers come out again. What all strokes of a kind have in common stands once.
       pk: { v: 1, n: how many strokes, k: [patterns], c: a sum over s, s: "...", x: { place: stroke } }    in the place of    strokes: [...]
     A pattern is a stroke as it stood, with its fields in their order; id, t, ms and pts are only marked (0), and their values come from `s`, stroke after stroke:
       which pattern · id (32 hexadecimal signs as 22 letters; marked 1: its length and its letters) · t (step from the stroke before) · ms · how many points · the steps.
     A stroke with anything in it that would not come out exactly the same (a point with more decimals, a name with foreign signs) is left whole in `x`.
     This is how it travels and lies on the server. On the device nothing changes. The Claude link reads it too (readPacked in claude-link/worker.js). A second way of packing gets
     v: 2, and an app that does not know it says so instead of taking the page for empty. Tests: packed, claudelink, and the suites about syncing with MARGIN_PACKS=1. */
  var SIX = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", SIXAT = null;
  function unpackInk(body) {
    var p = body && body.pk; if (!p || typeof p !== "object") return body;
    function stop(why, future) { var e = new Error(why); e.packed = 1; if (future) e.future = 1; throw e; }
    if (p.v !== 1) stop("this page was written by a newer Nibleaf. Close Nibleaf and open it again, then it can read it", 1);
    if (!SIXAT) { SIXAT = new Int8Array(128).fill(-1); for (var q = 0; q < 64; q++) SIXAT[SIX.charCodeAt(q)] = q; }
    var s = String(p.s || ""), i = 0, was = 0, list = [], n = Number(p.n) || 0, kinds = p.k || [], hex = "0123456789abcdef";
    function num() {
      var v = 0, m = 1, c;
      do { c = i < s.length ? SIXAT[s.charCodeAt(i++)] : -1; if (!(c >= 0)) stop("a page of handwriting arrived damaged"); v += (c & 31) * m; m *= 32; } while (c & 32);
      return v;
    }
    function step() { var v = num(); return v % 2 ? -(v + 1) / 2 : v / 2; }
    function name() {
      var h = "", a, b; for (var j = 0; j < 11; j++) { a = SIXAT[s.charCodeAt(i++)]; b = SIXAT[s.charCodeAt(i++)]; if (!(a >= 0 && b >= 0)) stop("a page of handwriting arrived damaged"); if (j < 10) h += hex.charAt(a >> 2) + hex.charAt((a & 3) << 2 | b >> 4) + hex.charAt(b & 15); else h += hex.charAt(a >> 2) + hex.charAt((a & 3) << 2 | b >> 4); }
      return "s_" + h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
    }
    var sum = 0; for (var z = 0; z < s.length; z++) sum = (sum * 31 + s.charCodeAt(z)) | 0; if (sum !== p.c) stop("a page of handwriting arrived damaged");
    for (var at = 0; at < n; at++) {
      if (p.x && Object.prototype.hasOwnProperty.call(p.x, at)) { list.push(p.x[at]); if (p.x[at] && typeof p.x[at].t === "number" && Number.isSafeInteger(p.x[at].t)) was = p.x[at].t; continue; }
      var kind = kinds[num()], o = {}, id, t, ms, pts = null; if (!kind) stop("a page of handwriting arrived damaged");
      if ("id" in kind) { if (kind.id === 1) { var l = num(); id = s.substr(i, l); i += l; } else id = name(); }
      if ("t" in kind) t = was = was + step();
      if ("ms" in kind) ms = num();
      if ("pts" in kind) { var m = num(), x = 0, y = 0, w = 0, k = 0; if (m * 3 > s.length - i) stop("a page of handwriting arrived damaged"); pts = new Array(m * 3); while (m-- > 0) { x += step(); y += step(); w += step(); pts[k++] = x / 100; pts[k++] = y / 100; pts[k++] = w / 100; } }
      for (var f in kind) if (Object.prototype.hasOwnProperty.call(kind, f)) o[f] = f === "id" ? id : f === "t" ? t : f === "ms" ? ms : f === "pts" ? pts : kind[f] && typeof kind[f] === "object" ? JSON.parse(JSON.stringify(kind[f])) : kind[f];
      list.push(o);
    }
    if (i !== s.length) stop("a page of handwriting arrived damaged");
    var out = {}; for (var g in body) if (Object.prototype.hasOwnProperty.call(body, g)) { if (g === "pk") out.strokes = list; else out[g] = body[g]; }
    return out;
  }
  var A_NAME = /^s_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  function packInk(body, least) {
    /* a few strokes are not worth it, and the Claude link tells a written page from an empty one by its length */
    if (!body || !Array.isArray(body.strokes) || body.strokes.length < (least || 8) || has(body, "pk")) return body;
    var list = body.strokes, kinds = [], at = {}, x = {}, whole = false, was = 0, room = 1024, u = new Uint8Array(room), e = 0;
    function need(n) { if (e + n > room) { while (e + n > room) room *= 2; var b = new Uint8Array(room); b.set(u); u = b; } }
    function put(v) { while (v >= 32) { u[e++] = SIX.charCodeAt(32 | v % 32); v = Math.floor(v / 32); } u[e++] = SIX.charCodeAt(v); }
    function step(v) { put(v < 0 ? -v * 2 - 1 : v * 2); }
    function good(s) {                                       /* does every number of it come out again as it went in? */
      if (!plain(s) || typeof s.id !== "string" || !(A_NAME.test(s.id) || /^[\w.:-]{1,120}$/.test(s.id))) return false;
      if (has(s, "t") && !(Number.isSafeInteger(s.t))) return false;
      if (has(s, "ms") && !(Number.isSafeInteger(s.ms) && s.ms >= 0)) return false;
      if (has(s, "pts")) { var p = s.pts; if (!Array.isArray(p) || p.length % 3) return false; for (var i = 0; i < p.length; i++) { var v = p[i]; if (typeof v !== "number" || !(Math.abs(v) < 1e9) || Math.round(v * 100) / 100 !== v) return false; } }
      for (var k in s) if (has(s, k) && (s[k] === undefined || typeof s[k] === "function" || (typeof s[k] === "number" && !isFinite(s[k])))) return false;
      return true;
    }
    list.forEach(function (s, i) {
      if (!good(s)) { x[i] = s; whole = true; if (s && typeof s.t === "number" && Number.isSafeInteger(s.t)) was = s.t; return; }
      var uid = A_NAME.test(s.id), o = {}, k, key, p = s.pts, j;
      for (k in s) if (has(s, k)) o[k] = k === "id" ? (uid ? 0 : 1) : k === "t" || k === "ms" || k === "pts" ? 0 : s[k];
      key = JSON.stringify(o); if (!has(at, key)) { at[key] = kinds.length; kinds.push(o); }
      need(200 + (p ? p.length * 7 : 0)); put(at[key]);
      if (uid) { var h = s.id.slice(2).replace(/-/g, ""); for (j = 0; j < 32; j += 3) { var c = parseInt((h.slice(j, j + 3) + "0").slice(0, 3), 16); u[e++] = SIX.charCodeAt(c >> 6); u[e++] = SIX.charCodeAt(c & 63); } }
      else { put(s.id.length); for (j = 0; j < s.id.length; j++) u[e++] = s.id.charCodeAt(j); }
      if (has(s, "t")) { step(s.t - was); was = s.t; }
      if (has(s, "ms")) put(s.ms);
      if (has(s, "pts")) {
        var a = 0, b = 0, w = 0; put(p.length / 3);
        for (j = 0; j < p.length; j += 3) { var a1 = Math.round(p[j] * 100), b1 = Math.round(p[j + 1] * 100), w1 = Math.round(p[j + 2] * 100); step(a1 - a); step(b1 - b); step(w1 - w); a = a1; b = b1; w = w1; }
      }
    });
    var out = {}, g, text = "", q, sum = 0; for (q = 0; q < e; q++) sum = (sum * 31 + u[q]) | 0; for (q = 0; q < e; q += 8192) text += String.fromCharCode.apply(null, u.subarray(q, Math.min(e, q + 8192)));
    for (g in body) if (has(body, g)) { if (g === "strokes") { out.pk = { v: 1, n: list.length, k: kinds, c: sum, s: text }; if (whole) out.pk.x = x; } else out[g] = body[g]; }
    return out;
  }

  var PACKS = 252;                      /* the first build that can open packed handwriting */
  function readBody(row) {
    var body = row.body;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = null; } }
    if (!plain(body)) body = {};
    if (body.pk) body = unpackInk(body);
    if (body.id == null) body.id = row.id;
    if (body.lastEdited == null && row.updated_at != null && !row.deleted) body.lastEdited = Number(row.updated_at) || 0;
    if (row.deleted && body.deletedAt == null) body.deletedAt = Number(row.updated_at) || 1;
    if (row.store === "meta" && body.k == null) body.k = row.id;
    return body;
  }
  function clean(r) { var o = {}; for (var k in r) if (has(r, k) && k !== "_s" && k !== "_f" && k !== "_p") o[k] = r[k]; return o; }

  /* One row from the server against what is here. Pure: the engine does the
     reading and writing around it.
       entry: what sync knows about this record:
         at, dev  the row on the server: its stamp and who wrote it
         clk, h   the clock and the print of what is here when the two were equal
         b, v     what that row said, and its version
         m        the highest version seen from every device
         hs       the few versions before that one, newest first: { b, v }
         pe       a sending whose answer never came (it may or may not be there)
         sd       1: taken over from an old build, not known for certain
         p        the page an asset belongs to
         gone     1: the record it speaks of was erased for good here. Whatever comes under its name later is
                  something else: "it is not here" never means "its contents were taken out"
         tl       the rows its later parts stand in, if it was too big for one
       f        the name under which this device counts its sendings of it
       re       the server has lost it: its print as it was agreed on. Sent again unchanged, it is the same version as before
       mine:  the record here (or null)
       files: which bytes belong to it here { blob, orig } (or undefined: not known)
     Returns { act: "skip" | "same" | "put", rec, entry, other, quiet, kept, files, dirty } */
  function reconcile(o) {
    var store = o.store, E = o.entry || null, mine = o.mine || null, row = o.row, now = o.now, me = o.me;
    if (E && mine && remade(E, mine)) E = goneOf(E, me);
    if (E && !(E.gone && mine) && E.at === Number(row.updated_at) && (E.dev || null) === (row.device || null) && !o.again) return { act: "skip" };
    if (E && E.gone) E = goneOf(E, me);
    var body = readBody(row), s = body._s, theirs = clean(body);
    var tv = (s && s.v) || {}, old = !s || s.c !== clock(theirs);       /* written, or written over, by an old build */
    /* The server gives every writing a later stamp than the one before. A row with an earlier stamp than the one known here is what stood there
       before: the server's database has been put back to an earlier day. There is nothing to join: what is here has grown out of it, and goes there again. */
    if (E && !E.gone && !E.sd && E.b && mine && !old && num(row.updated_at) < num(E.at) && covers(E.v, tv))
      return { act: "same", past: true, rec: mine, entry: Object.assign({}, E, { at: num(row.updated_at), dev: row.device || null, clk: -1, h: "", re: E.h || E.re, f: forked(me), m: most(E.m, E.pe && E.pe.v), pe: undefined }), files: o.files, dirty: true };
    /* a sending of mine that was cut off did arrive after all */
    if (E && E.pe && covers(tv, E.pe.v)) E = E.pe;
    /* An old build may have taken for sent what the server had turned down without a word.
       Of handwriting nothing would be left to show it: so the strokes of both are kept. */
    if (E && E.sd && (isInk(theirs) || (mine && isInk(mine)))) E = null;
    var tf = body._f && body._f.c === clock(theirs) ? body._f.is : undefined, mf = o.files;
    var th = print(store, theirs), bt = essence(store, theirs);
    if (tf !== undefined) bt._f = tf; else if (E && E.b && E.b._f !== undefined) bt._f = E.b._f;
    var next = { at: Number(row.updated_at) || 0, dev: row.device || null, clk: 0, h: th, b: bt, v: tv, m: most(E && E.m, tv), hs: before(E), f: E && E.f };
    if (!mine) { next.clk = clock(theirs); return { act: "put", rec: theirs, entry: next, fresh: true, files: tf }; }
    var mh = print(store, mine), knows = E ? covers(tv, E.v) : false;
    /* the bytes of a picture or a recording: a field of their own, decided the same way */
    var files = mf, bytesMine = false;
    if (tf !== undefined && mf !== undefined && !same(tf, mf)) {
      if (knows && same(mf, E.b && E.b._f)) files = tf;
      else if (knows && same(tf, E.b && E.b._f)) bytesMine = true;
      else if (clock(mine) > clock(theirs) || (clock(mine) === clock(theirs) && canon(mf) > canon(tf))) bytesMine = true;
      else files = tf;
    } else if (mf === undefined) files = tf;
    if (mh === th && !bytesMine) { next.clk = clock(mine); return { act: "same", entry: next, files: files }; }
    if (E && knows && mh === E.h && !bytesMine) {
      next.clk = clock(theirs);
      var res = { act: "put", rec: theirs, entry: next, files: files };
      /* An old build may have sent its page into a clash and lost it without
         knowing. If words written HERE are not in what is about to replace them,
         a copy is kept without a fuss. */
      if ((old || E.sd) && store === "notes" && mine.editedOn === me && !mine.deletedAt && !htmlWithin(mine.html, theirs.html)) { res.other = mine; res.quiet = true; }
      return res;
    }
    /* The newest version both sides know. Usually the last one; when two devices sent
       at the same moment it is one before that. */
    var base = null;
    if (E && knows) base = E.b;
    else if (E) (E.hs || []).some(function (x) { if (x.b && covers(tv, x.v)) { base = x.b; return true; } return false; });
    /* The settings of two devices that have never met: both began with the ones the app is born with. A new tablet writes itself a full set of those at its
       first start, newer by the clock than everything he has ever chosen; without this they went over his own, on every device. */
    if (!base && o.born && isCfg(store, mine) && isCfg(store, theirs)) base = { v: o.born };
    var m = merge3(store, base, mine, theirs), rec = m.rec, other = m.other, quiet = !E || !!E.sd;
    if (files !== undefined && tf !== undefined && !same(tf, mf)) { var from = bytesMine ? mine : theirs; if (from.w !== undefined) { rec.w = from.w; rec.h = from.h; } }
    if (!other && (old || (E && E.sd)) && store === "notes" && mine.editedOn === me && !mine.deletedAt && !htmlWithin(mine.html, rec.html)) { other = mine; quiet = true; }
    if (print(store, rec) === th && !bytesMine) {
      next.clk = clock(theirs);
      return { act: "put", rec: theirs, entry: next, other: other, quiet: quiet, kept: m.kept, files: files };
    }
    rec.lastEdited = Math.max(now, clock(mine) + 1, clock(theirs) + 1);
    if (rec.deletedAt) rec.deletedAt = Math.min(rec.deletedAt, rec.lastEdited);
    rec.editedOn = me;
    next.clk = -1;                       /* what is here now is newer than the server: to be sent */
    return { act: "put", rec: rec, entry: next, other: other, quiet: quiet, kept: m.kept, files: files, dirty: true };
  }

  /* A page's handwriting has the page's name. Erased for good and begun again, it is a new record under the old name. */
  function remade(E, mine) { return !E.gone && isInk(mine) && !!E.b && num(E.b.createdAt) > 0 && num(mine.createdAt) > num(E.b.createdAt); }
  function goneOf(E, me) {
    var m = {}, all = most(most(E.m, E.v), E.pe && E.pe.v); m[me] = num(all[me]);      /* the own count goes on; what others had sent is no longer known here */
    for (var d in all) if (d.indexOf(me + "~") === 0) m[d] = all[d];
    return { k: E.k, at: num(E.at), dev: E.dev || null, clk: -1, h: "", b: null, v: {}, m: m, hs: [], p: E.p, gone: 1 };
  }
  function before(E) { return E && E.b ? [{ b: E.b, v: E.v }].concat(E.hs || []).slice(0, 4) : (E && E.hs) || []; }

  /* The row this device sends for a record, and what it will know once the
     server has it. */
  function outgoing(o) {
    var E = o.entry || null, rec = clean(lightBody(o.rec)), c = clock(rec);
    if (E && remade(E, rec)) E = goneOf(E, o.me);
    /* The count goes up by the clock, not by one: a device that has gone back to an older copy of its data (or two that were copied from one another) would
       give two different versions the same number, and "that one is mine, it arrived" was then said of words that nobody here had ever seen. */
    var v = most(most(E && E.m, E && E.v), E && E.pe && E.pe.v), f = (E && E.f) || (E && !E.gone && E.b ? o.me : forked(o.me));
    if (E && E.re && E.re === print(o.store, rec)) v = most(E.v, {}); else v[f] = Math.max(num(v[f]) + 1, Math.round(num(o.now)));
    if (o.store === "meta") rec = { id: rec.k || rec.id, k: rec.k || rec.id, v: rec.v, lastEdited: c || 1, editedOn: rec.editedOn || o.me };
    rec._s = { v: v, c: clock(rec) };
    if (o.files !== undefined) rec._f = { c: clock(rec), is: o.files };
    var at = Math.max(Math.round(o.now), E ? num(E.at) + 1 : 0);
    var entry = { at: at, dev: o.me, clk: c, h: print(o.store, rec), b: essence(o.store, rec), v: v, m: v, hs: before(E), f: f };
    if (o.files !== undefined) entry.b._f = o.files; else if (E && E.b && E.b._f !== undefined) entry.b._f = E.b._f;
    return { row: { store: o.store, id: o.id, updated_at: at, deleted: rec.deletedAt ? 1 : 0, device: o.me, body: rec }, entry: entry, was: E && !E.gone ? num(E.at) : 0 };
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

  /* ---- the envelope ----
     A small list first (what, whose, how long each is), then the contents one after
     the other, just as they are. The free server has ten milliseconds of thinking
     time for a request; this way it reads the list and never has to unpack a page. */
  function frame(head, rows) {
    var list = JSON.stringify(Object.assign({}, head, { rows: rows.map(function (r) { var o = {}; for (var k in r) if (has(r, k) && k !== "body") o[k] = r[k]; o.n = r.body.length; return o; }) }));
    return list.length + "\n" + list + rows.map(function (r) { return r.body; }).join("");
  }
  function readAnswer(t) {
    var i = t.slice(0, 12).indexOf("\n");
    if (i < 1 || !/^\d+$/.test(t.slice(0, i))) return t ? JSON.parse(t) : {};
    var n = Number(t.slice(0, i)), h = JSON.parse(t.slice(i + 1, i + 1 + n)), p = i + 1 + n;
    (h.rows || []).forEach(function (r) { r.body = t.slice(p, p += r.n); delete r.n; });
    return h;
  }

  /* ---- 5. a page too big for one row ----
     The database takes two million bytes a row. A page of handwriting above that
     goes in parts, all sent together; whoever receives them puts them back
     together before looking at any of it. The later parts have names of their own
     for every sending (<id>~<when>@<who>.<which>) and go first; the first part, the
     one with the record's own name, says which ones count. So a sending that is
     broken off, or turned down, never touches the parts in use. Afterwards the
     parts nobody needs any more are written over with an empty row (_p.x). */
  var PART = 1200000;
  function splitRow(row, most) {
    var body = JSON.stringify(row.body); most = most || PART;
    if (body.length <= most || !row.body || !Array.isArray(row.body.strokes)) return [row];
    var ss = row.body.strokes, parts = [[]], size = body.length - JSON.stringify(ss).length, at = size;
    ss.forEach(function (s) {
      var n = JSON.stringify(s).length + 1;
      if (at + n > most && parts[parts.length - 1].length) { parts.push([]); at = 200; }
      parts[parts.length - 1].push(s); at += n;
    });
    var g = row.updated_at + "@" + row.device;
    return parts.map(function (p, i) {
      var b;
      if (i === 0) { b = clean(row.body); b._s = row.body._s; b.strokes = p; }
      else b = { id: row.id + "~" + g + "." + i, noteId: row.body.noteId, kind: "page", strokes: p, removed: {}, restored: {}, createdAt: row.body.createdAt, lastEdited: row.body.lastEdited, deletedAt: row.body.deletedAt || null, editedOn: row.body.editedOn };
      b._p = { n: parts.length, i: i, g: g, of: row.id };
      return { store: row.store, id: i ? row.id + "~" + g + "." + i : row.id, updated_at: row.updated_at, deleted: row.deleted, device: row.device, body: b };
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
    o.body = body; o.g = head.p.g; o.tl = tailsOf(head.row.id, head.p); return o;
  }
  function tailsOf(id, p) { var l = []; for (var i = 1; i < p.n; i++) l.push(id + "~" + p.g + "." + i); return l; }
  function voidPart(store, id, noteId, at, me) { return { store: store, id: id, updated_at: at, deleted: 1, device: me, body: { id: id, noteId: noteId, kind: "page", strokes: [], removed: {}, restored: {}, deletedAt: at, lastEdited: at, editedOn: me, _p: { x: 1, of: id.split("~")[0] } } }; }

  /* =====================================================================
     When to ask the server again (B3)
     =====================================================================
     The free plan gives 100,000 requests a day, and one short question every four
     seconds is 9,000 of them in ten hours. Mostly nobody is at the other end. So
     the server says with every answer how long ago another device was in use
     (`other`), and a device that is alone asks less often.
     s: now; touched, near: when he last touched the app here, when something last
     arrived; hidden; passing: a recording is on its way over the tray; other,
     otherAt: what the server said, and when (undefined: an old server, which does
     not say it: then as it always was; -1: never). */
  var LONG_GONE = 600000;
  function alone(s) {
    if (typeof s.other !== "number" || s.passing || s.now - num(s.near) < 60000) return false;      /* something came in a moment ago: there may be more */
    return s.other < 0 || s.other + Math.max(0, s.now - num(s.otherAt)) > LONG_GONE;
  }
  function askPace(s) {
    var quiet = s.now - Math.max(num(s.touched), num(s.near));
    if (s.hidden) return 60000;
    if (alone(s)) return quiet < 300000 ? 30000 : 60000;
    return quiet < 300000 ? 4000 : quiet < 1800000 ? 15000 : 45000;
  }
  /* Is it the free amount of the day that is used up? Then trying again soon is of no use: it begins anew at midnight UTC. Cloudflare says so in
     three ways: its own page with the number 1027 instead of our program's answer (status 429), the database in an error of our program ("D1's free
     tier daily row write limit"), and the same for a member's shelf ("Durable Objects free tier"). A 429 of our own program for another reason (too
     many wrong passwords) is JSON, and not this. */
  function usedUp(status, text) {
    text = String(text || "");
    if (/free tier|daily (?:row )?(?:read|write|request|usage)s? limit/i.test(text)) return true;
    return status === 429 && (/\b1027\b/.test(text) || !/^\s*\{/.test(text));
  }

  /* =====================================================================
     MG-04, part 2: the engine
     =====================================================================
     What it is given (o):
       C          MarginCore: the notes' own storage
       indexedDB  for a small database of its own, "margin-sync": what the two
                  sides last agreed on, what is waiting, how far it has read.
                  Losing it loses no note: everything is then compared again.
       fetch(path, { method, body, text, raw, bytes }) -> readAnswer(its text), or
                  the bytes; throws { status }
       locks      navigator.locks, so that two windows do not sync at once
       now()      this device's clock
       name       "tablet", "laptop": how the other one will call this device
       applied(info)   something arrived and has been written
       state(st)       something to show has changed
       resting()       true when nobody is using the app here: hidden, or untouched
                       for a while. The server then does not count this device as
                       being there, and the other one need not hurry for its sake
       metered()       true when the connection is paid by the megabyte
       born()          the settings as they are before anybody has chosen anything
       part            for tests: how long a row may be before it goes in parts */
  var ORDER = { notebooks: 0, groups: 1, sections: 2, chunks: 3, notes: 4, assets: 6, meta: 7, imgdata: 8 };
  /* settings that change with every tap: they go along with the next thing sent */
  var QUIET_META = { recent: 1, recentSearch: 1, dockTabs: 1, clips: 1, inkClip: 1, elClip: 1, toolMem: 1, inkMode: 1, eraseMode: 1, lassoShape: 1 };
  var PIECE = 1048576;
  var SEEN = "syncSeen:";               /* old builds take a "sync..." setting for private and leave it alone */

  function makeEngine(o) {
    var C = o.C, now = o.now || function () { return Date.now(); };
    var me = "", ahead = 0;             /* the server's clock minus this one */
    var st = { on: false, busy: false, err: "", errAt: 0, failN: 0, lastOk: 0, waiting: 0, pages: {}, peers: {}, sent: 0, got: 0, v: 0, files: false, tray: false, stuck: {}, first: true, moving: null, near: 0, owner: undefined, people: false, name: "", mb: 0, pass: 0, other: undefined, otherAt: 0, usedUp: false, shut: false, errWait: 0 };
    var K = {};                         /* the kv table, read at the start of every pass */
    var scanned = false, helloAt = 0, lookAt = 0, deepAt = 0, dayAt = 0, stopped = false;
    var lost = false;                   /* the browser emptied the storage while the app was open: see emptied */
    var went = false, lookedAt = 0, passed = null, set = null;      /* has the server gone back in time? See look() */
    function since(t, ms) { return Math.abs(now() - num(t)) > ms; }      /* longer ago than that; also when the clock has been set back meanwhile */

    function changed() { if (o.state) try { o.state(st); } catch (e) {} }
    function each(list, fn) { return list.reduce(function (p, x, i) { return p.then(function () { return fn(x, i); }); }, Promise.resolve()); }

    /* ---- its own small database ---- */
    var dbp = null;
    function sdb() {
      if (dbp) return dbp;
      dbp = new Promise(function (res, rej) {
        var r = o.indexedDB.open("margin-sync", 1);
        r.onupgradeneeded = function () { ["entries", "dirty", "kv", "parts", "files", "graves"].forEach(function (n) { if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: "k" }); }); };
        r.onsuccess = function () { var d = r.result; d.onversionchange = function () { d.close(); dbp = null; }; d.onclose = function () { dbp = null; }; res(d); };
        r.onerror = function () { dbp = null; rej(r.error); };
        r.onblocked = function () { dbp = null; rej(new Error("another window is holding the sync list")); };
      });
      return dbp;
    }
    function tx(names, mode, fn) {
      return sdb().then(function (d) {
        return new Promise(function (res, rej) {
          var t = d.transaction(names, mode), out = {};
          t.oncomplete = function () { res(out.v); };
          t.onabort = t.onerror = function () { rej(t.error || new Error("sync list could not be written")); };
          fn(t, out);
        });
      });
    }
    function sget(n, k) { return tx([n], "readonly", function (t, out) { var g = t.objectStore(n).get(k); g.onsuccess = function () { out.v = g.result || null; }; }); }
    function sall(n, from, to) { return tx([n], "readonly", function (t, out) { var g = t.objectStore(n).getAll(from ? o.range(from, to || from + "\uffff") : undefined); g.onsuccess = function () { out.v = g.result || []; }; }); }
    function sput(n, list) { return list.length ? tx([n], "readwrite", function (t) { var s = t.objectStore(n); list.forEach(function (v) { s.put(v); }); }) : Promise.resolve(); }
    function sdel(n, keys) { return keys.length ? tx([n], "readwrite", function (t) { var s = t.objectStore(n); keys.forEach(function (k) { s["delete"](k); }); }) : Promise.resolve(); }
    function setkv(k, v) { K[k] = v; return sput("kv", [{ k: k, v: v }]); }

    /* ---- what is waiting ----
       Every write this window makes to a note, a page's handwriting, a picture or
       a setting puts a mark here. A mark is only taken off by the very write it
       stands for: `n` changes with each one. */
    var marks = {}, lateMarks = null;
    function pageOf(store, r) { return store === "notes" ? r.id : store === "assets" ? r.noteId || r.id : store + "/" + (r.k || r.id); }
    function mark(store, recs) {
      var out = [];
      recs.forEach(function (r) {
        var id = store === "meta" ? r && r.k : r && r.id;
        if (!id || (store === "meta" && C.localMetaKey(id)) || (store !== "meta" && C.SYNC_STORES.indexOf(store) < 0)) return;
        var m = { k: store + "/" + id, n: now() + "." + Math.random().toString(36).slice(2, 8), p: pageOf(store, r) }; if (r.deletedAt) m.x = 1;
        marks[m.k] = m; out.push(m);
      });
      if (!out.length) return Promise.resolve();
      count(); if (o.wake && !going) o.wake();
      return sput("dirty", out).catch(function () { lateMarks = (lateMarks || []).concat(out); });
    }
    function loud(m) { return !(m.k.indexOf("meta/") === 0 && QUIET_META[m.k.slice(5)]); }
    function count() {
      var p = {}, n = 0;
      Object.keys(marks).forEach(function (k) { if (loud(marks[k]) && !p[marks[k].p]) { p[marks[k].p] = 1; n++; } });
      st.pages = p; if (st.waiting !== n) { st.waiting = n; changed(); } else st.waiting = n;
    }
    function loadMarks() {
      var late = lateMarks; lateMarks = null;
      return sput("dirty", late || []).then(function () { return Promise.all([sall("dirty"), sall("graves")]); }).then(function (l) { marks = {}; l[0].forEach(function (m) { marks[m.k] = m; }); buried = {}; l[1].forEach(function (g) { buried[g.k] = 1; }); count(); });
    }
    /* A page, a section or a notebook that is erased for good here before the other side was told that it is
       deleted: its last state is kept until that has been sent. Never for handwriting or pictures: a row that says
       "nothing is in it" would empty them over there. */
    var buried = {};
    function bury(list) {
      var l = (list || []).filter(function (x) { return x && x.rec && x.rec.id && x.rec.deletedAt && /^(notes|sections|notebooks|groups|chunks)$/.test(x.store) && (marks[x.store + "/" + x.rec.id] || !scanned); });
      if (!l.length) return Promise.resolve();
      return sput("graves", l.map(function (x) { buried[x.store + "/" + x.rec.id] = 1; return { k: x.store + "/" + x.rec.id, r: x.rec }; })).then(function () { return each(["notes", "sections", "notebooks", "groups", "chunks"], function (st1) { var r = l.filter(function (x) { return x.store === st1; }).map(function (x) { return x.rec; }); return r.length ? mark(st1, r) : null; }); });
    }
    function dug(k) { if (!buried[k]) return Promise.resolve(); delete buried[k]; return sdel("graves", [k]); }
    function unmark(list) {
      return tx(["dirty"], "readwrite", function (t) {
        var s = t.objectStore("dirty");
        list.forEach(function (m) { var g = s.get(m.k); g.onsuccess = function () { if (g.result && g.result.n === m.n) s["delete"](m.k); }; });
      }).then(function () { list.forEach(function (m) { if (marks[m.k] && marks[m.k].n === m.n) delete marks[m.k]; }); count(); });
    }

    /* Once per start: every record here against what sync knows of it. This is what
       finds a page written while sync was off, or in the second before a crash. */
    function scan() {
      var clk = {}, seen = {}, seeded = K.seeded, pushed = 0, found = 0;
      return Promise.all([C.getMeta("syncPushSince", 0), tx(["entries"], "readonly", function (t) {
        var c = t.objectStore("entries").openCursor(); c.onsuccess = function () { var u = c.result; if (u) { if (!u.value.tail) { clk[u.value.k] = u.value.clk; if (u.value.gone) seen[u.value.k] = 1; } u["continue"](); } };
      })]).then(function (g) {
        pushed = seeded ? 0 : num(g[0]);
        return each(C.SYNC_STORES.concat(["meta"]), function (store) {
          var seed = [], dirt = [];
          return C.eachRecord(store, function (r) {
            var id = store === "meta" ? r.k : r.id; if (!id || (store === "meta" && C.localMetaKey(id))) return;
            var k = store + "/" + id, c = clock(r) || (store === "meta" ? 1 : 0); seen[k] = 1;
            if (clk[k] === undefined) {
              if (c && c <= pushed) { var e = seedEntry(store, r); e.k = k; seed.push(e); }
              else dirt.push({ id: id, k: id, noteId: r.noteId, deletedAt: r.deletedAt });
            } else if (clk[k] !== c) dirt.push({ id: id, k: id, noteId: r.noteId, deletedAt: r.deletedAt });
          }).then(function () { return sput("entries", seed); }).then(function () {
            dirt = dirt.filter(function (r) { return !marks[store + "/" + r.id]; }); found += dirt.length;
            return dirt.length ? mark(store, dirt) : null;
          });
        });
      }).then(function () {
        /* erased for good here: what is known of it must not be taken for what came out of it */
        return each(Object.keys(clk).filter(function (k) { return !seen[k] && !buried[k] && k.indexOf("meta/") !== 0; }), function (k) { return sget("entries", k).then(function (E) { return E ? sput("entries", [goneOf(E, me)]) : null; }); });
      }).then(function () { scanned = true; return seeded ? null : setkv("seeded", now()); }).then(function () { return found; });
    }
    function seedEntry(store, r) { return { at: 0, dev: null, clk: clock(r) || (store === "meta" ? 1 : 0), h: print(store, r), b: essence(store, r), v: {}, m: {}, hs: [], sd: 1, p: store === "assets" ? r.noteId : undefined }; }

    /* ---- which bytes belong to a picture, a recording, a file ----
       Their name is worked out from what they contain, a megabyte at a time, so
       the same bytes always have the same name and a broken download is noticed. */
    function hex(buf) { var a = new Uint8Array(buf), t = ""; for (var i = 0; i < a.length; i++) t += (a[i] < 16 ? "0" : "") + a[i].toString(16); return t; }
    function sha(buf) { return o.crypto.subtle.digest("SHA-256", buf); }
    function nameOf(blob) {
      var n = Math.max(1, Math.ceil(blob.size / PIECE)), all = new Uint8Array(32 * n), i = 0;
      function step() {
        if (i >= n) return sha(all.buffer).then(function (h) { return { h: hex(h), n: blob.size, t: blob.type || "" }; });
        return blob.slice(i * PIECE, (i + 1) * PIECE).arrayBuffer().then(sha).then(function (h) { all.set(new Uint8Array(h), 32 * i); i++; return step(); });
      }
      return step();
    }
    function hasBytes(b) { return !!b && typeof b === "object" && typeof b.size === "number" && b.size > 0 && typeof b.slice === "function"; }
    function carriesBytes(a) { return !!a && (a.kind === "image" || a.kind === "audio" || a.kind === "file"); }
    function sig(a, b) { return hasBytes(b) ? b.size + "|" + (b.type || "") + (a.kind === "image" ? "|" + clock(a) : "") : ""; }
    /* what this record's bytes are: the ones here, or the ones it is waiting for */
    function facts(a) {
      if (!carriesBytes(a) || !o.crypto) return Promise.resolve(undefined);
      return sget("files", a.id).then(function (f) {
        f = f || { k: a.id };
        if (f.want) return f.want;
        if (!hasBytes(a.blob)) return f.is || undefined;
        var s1 = sig(a, a.blob), s2 = sig(a, a.orig);
        if (f.is && f.s1 === s1 && f.s2 === s2) return f.is;
        return Promise.all([nameOf(a.blob), hasBytes(a.orig) ? nameOf(a.orig) : null]).then(function (n) {
          f.is = { blob: n[0], orig: n[1] }; f.s1 = s1; f.s2 = s2; f.kind = a.kind; if (byItself(a)) { toOffer = true; quietTill = 0; }
          return sput("files", [f]).then(function () { return f.is; });
        }, function () { return f.is || undefined; });      /* the browser cannot read these bytes any more (a damaged disk): this one goes without them, and everything else goes */
      });
    }

    /* ---- taking in what the server has ---- */
    function apply(rows, info) {
      info = info || {}; ["notes", "assets", "meta", "versions", "check", "books"].forEach(function (k) { if (!info[k]) info[k] = []; });
      info.applied = info.applied || 0;
      var list = (rows || []).filter(function (r) { return r && r.store && r.id != null; });
      list.sort(function (x, y) { var p = ORDER[x.store], q = ORDER[y.store]; p = p == null ? 9 : p; q = q == null ? 9 : q; return p - q || num(x.updated_at) - num(y.updated_at); });
      return each(list, function (row) {
        /* packed handwriting is opened once, here. Written by a newer Margin: nothing more is copied until this one is as new, or the page would be taken for empty (b252) */
        if (typeof row.body === "string" && row.body.indexOf('"pk":{') >= 0) { try { row.body = readBody(row); } catch (e) { if (e && e.packed && !e.future) return damaged(row, info); throw e; } }
        if (row.store === "meta") {
          if (String(row.id).indexOf(SEEN) === 0) return peer(row);
          if (C.localMetaKey(row.id)) return;
        } else if (row.store === "imgdata") return picture(row, info);
        else if (C.SYNC_STORES.indexOf(row.store) < 0) return;      /* from a newer build: left where it is */
        if (row.body && (typeof row.body === "string" ? row.body.indexOf('"_p":{') >= 0 : row.body._p)) return part(row, info);
        return one(row, info);
      }).then(function () { return settle(info); }).then(function () { return missing(info); }).then(function () { return info; });
    }
    /* What was named by something that came in and is not here: the later parts of a big page, and what
       belongs to a page that was erased for good here and came back (its own rows did not change). */
    function missing(info) {
      var keys = Object.keys(info.need || {}), again = info.back || []; info.need = {}; info.back = [];
      if (!keys.length && !again.length) return;
      info.asked = num(info.asked) + 1; if (info.asked > 4) return;
      return belongings(again, info).then(function (own) {
        own.concat(Object.keys(info.need)).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); }); info.need = {};
        return keys.length ? bringKeys(keys, info, own) : null;
      });
    }
    function alive(r) { r = Object.assign({}, r, { deletedAt: null, lastEdited: Math.max(now(), clock(r) + 1), editedOn: me }); if (r.deletedVia) r.deletedVia = null; return r; }
    /* A page, or what a page lives in, that was erased for good here and must live: out of the grave, if its deletion was not sent yet (with
       the last words that were typed here), or from the server, whose row of something deleted still holds all of it.
       how "mine": only if it was this device that deleted it; otherwise the one that did sees to it. */
    function reborn(k, info, how) {
      var i = k.indexOf("/"), store = k.slice(0, i), id = k.slice(i + 1);
      return (buried[k] ? sget("graves", k) : Promise.resolve(null)).then(function (g) {
        if (!g || !g.r) { info.home = info.home || {}; info.home[k] = how || 1; info.need = info.need || {}; info.need[k] = 1; return; }
        var r = alive(g.r), t = g.r.deletedAt;
        return C.modify(store, id, function (cur) { return cur ? null : r; }).then(function () { return dug(k); }).then(function () {
          info.applied++; if (store !== "notes") { info.sections = true; return; }
          info.notes.push(id); (info.back = info.back || []).push(id); info.check.push(r); return keep(id, t);
        });
      });
    }
    function belongings(ids, info) {
      if (!ids.length) return Promise.resolve([]);
      var of = {}, keys = []; ids.forEach(function (id) { of[id] = 1; });
      return tx(["entries"], "readonly", function (t) { var c = t.objectStore("entries").openCursor(o.range("assets/", "assets/\uffff")); c.onsuccess = function () { var u = c.result; if (u) { if (u.value.p && of[u.value.p]) keys.push(u.value.k); u["continue"](); } }; }).then(function () {
        return each(keys, function (k) { return sdel("files", [k.slice(7)]); });       /* which bytes were here once says nothing now */
      }).then(function () {
        return each(ids, function (id) { return C.getNote(id).then(function (n) { return n ? each([["notebooks", n.notebookId], ["sections", n.sectionId], ["chunks", n.chunkId]], function (x) { return x[1] ? C.getSynced(x[0], x[1]).then(function (r) { return r ? null : reborn(x[0] + "/" + x[1], info); }) : null; }) : null; }); });
      }).then(function () { return keys; });
    }
    function bringKeys(keys, info, own) {
      /* these are taken in although the server's rows are as old as ever; also those of the round before, whose later parts are only coming now */
      var known = Object.assign({}, info.force || {}); own.concat(Object.keys(info.home || {})).forEach(function (k) { known[k] = 1; }); info.force = known;
      function take(rows) { return each((rows || []).filter(function (r) { return r && known[r.store + "/" + r.id]; }), function (r) { var k = r.store + "/" + r.id; return sget("entries", k).then(function (E) { return E && !E.tail ? sput("entries", [goneOf(E, me)]) : null; }); }).then(function () { return apply(rows, info); }); }
      var pics = own.filter(function (k) { return k.indexOf("assets/") === 0; }).map(function (k) { return k.slice(7); });
      if (st.v >= 2) {
        var get = function (l) { return !l.length ? Promise.resolve() : ask("/get", { method: "POST", body: { keys: l } }).then(function (a) { return take(a.rows).then(function () { return (a.rest || []).length ? get(a.rest) : null; }); }); };
        return each(chunk(keys, 40), get).then(function () { return pictures(pics, info); });
      }
      /* the old server knows only "changed since": everything since the oldest of them, and of that only these */
      var want = {}; keys.forEach(function (k) { want[k] = 1; }); pics.forEach(function (id) { want["i/" + id] = 1; });
      var from = Infinity;                                    /* a later part of a big page has a time before its first part: it went up first */
      return each(keys.concat(Object.keys(known).filter(function (k) { return keys.indexOf(k) < 0; })), function (k) { return sget("entries", k).then(function (E) {
        if (E && num(E.at)) from = Math.min(from, num(E.at), pics.length && E.b && num(E.b.createdAt) ? num(E.b.createdAt) - 86400000 : Infinity);      /* the bytes of a picture went up when it was made */
        else if (!E && want[k]) from = 0;
      }); }).then(function () {
        return ask("/pull?since=" + (from === Infinity ? 0 : Math.max(0, from - 1)) + "&device=none").then(function (a) {
          return take((a.records || []).filter(function (r) { return want[r.store + "/" + r.id] || (r.store === "imgdata" && want["i/" + readBody(r).ownerId]); }));
        });
      });
    }
    /* the bytes stand in rows of text: the first row says how many there are */
    function pictures(ids, info) {
      function get(l) { return !l.length ? null : ask("/get", { method: "POST", body: { keys: l } }).then(function (a) { return apply(a.rows, info).then(function () { return get(a.rest || []); }); }); }
      return st.files ? Promise.resolve() : each(chunk(ids, 20), function (l) {
        var first = []; l.forEach(function (id) { first.push("imgdata/" + C.imageChunkId(id, "blob", 0), "imgdata/" + C.imageChunkId(id, "orig", 0)); });
        return ask("/get", { method: "POST", body: { keys: first } }).then(function (a) {
          var more = (a.rest || []).slice(); (a.rows || []).forEach(function (r) { var b = readBody(r); for (var i = 1; i < num(b.n); i++) more.push("imgdata/" + C.imageChunkId(b.ownerId, b.slot, i)); });
          return apply(a.rows, info).then(function () { return each(chunk(more, 40), get); });
        });
      });
    }
    /* Pictures whose record is here and whose bytes are not. They come in rows of their own; whoever has passed their numbers without
       getting them (the server went back in time and gave the numbers out once more; this device is itself back from an older copy) never saw them. */
    function faceless(info) {
      return st.files ? Promise.resolve() : sall("files").then(function (l) { return pictures(l.filter(function (f) { return f.want && f.kind === "image"; }).map(function (f) { return f.k; }), info); });
    }
    function peer(row) {
      var b = readBody(row), v = b.v || {}, id = String(row.id).slice(SEEN.length);
      if (id === me) return;
      var p = K.peers || {}; if (p[id] && num(p[id].t) >= num(v.t)) return;
      if (!p[id]) toOffer = true;
      p[id] = { n: v.n || "other device", u: num(v.u), t: num(v.t), a: num(v.a) };
      return setkv("peers", p).then(function () { st.peers = p; changed(); });
    }
    function part(row, info) {
      var b = readBody(row), p = b._p, id = String(row.id), head = p.of || id.split("~")[0], pre = "p/" + row.store + "/" + head + "/", tail = p.i || p.x;
      function known() { return tail ? sput("entries", [{ k: row.store + "/" + id, at: num(row.updated_at), dev: row.device || null, tail: 1 }]) : null; }
      if (p.x) { var m = /~(.+)\.(\d+)$/.exec(id); return (m ? sdel("parts", [pre + m[1] + "/" + m[2]]) : Promise.resolve()).then(known); }       /* nobody needs it any more */
      return sput("parts", [{ k: pre + p.g + "/" + p.i, row: { store: row.store, id: row.id, updated_at: row.updated_at, deleted: row.deleted, device: row.device, body: b } }])
        .then(known).then(function () { return sall("parts", pre); }).then(function (l) {
          var whole = joinRows(l.map(function (x) { return x.row; }));
          if (whole) return one(whole, info).then(function () { return sdel("parts", l.map(function (x) { return x.k; }).filter(function (k) { return k.indexOf(pre + whole.g + "/") === 0; })); });      /* only this sending's: the first part of another may still be on its way */
          if (tail) return;
          /* the first part names the others: those that have not come are asked for once this batch is through */
          var have = {}; l.forEach(function (x) { have[String(x.row.id)] = 1; }); info.need = info.need || {};
          tailsOf(head, p).forEach(function (t) { if (!have[t]) info.need[row.store + "/" + t] = 1; });
        });
    }
    /* Is there something drawn, photographed or recorded on this page that the server has not got yet? */
    function drawn(id) {
      var l = Object.keys(marks).filter(function (k) { return marks[k].p === id && k.indexOf("assets/") === 0; }), yes = false;
      return each(l, function (k) {
        return yes ? null : Promise.all([C.getAsset(k.slice(7)), sget("entries", k)]).then(function (g) {
          var a = g[0], E = g[1], b = E && !E.tail && !E.gone ? E.b : null; if (!a || a.deletedAt || a.kind === "version") return;
          if (isInk(a) && !b && !(a.strokes || []).length) return;
          if (wrote("assets", b, a)) yes = true;
        });
      }).then(function () { return yes; });
    }
    /* does this row of an asset bring something that was not there the last time? */
    function fresh(E, r) { var b = E && !E.gone ? E.b : null; if (r.deletedAt || (isInk(r) && !b && !(r.strokes || []).length)) return false; return wrote("assets", b, r); }
    /* The page is in the trash here, put there on this device, and now something comes that was drawn on it without this
       device knowing: it comes back. (Not while everything is fetched for the first time: a deleted notebook leaves the
       handwriting of its pages as it was.) */
    function revive(id, info) {
      var t = 0, told = !marks["notes/" + id]; if (!id || (told && info.whole)) return Promise.resolve();
      return C.modify("notes", id, function (n) { if (!n || !n.deletedAt || (told && n.editedOn !== me)) return null; t = n.deletedAt; n.deletedAt = null; if (n.deletedVia) n.deletedVia = null; n.lastEdited = Math.max(now(), clock(n) + 1); n.editedOn = me; return n; }).then(function (n) {
        if (!t) return n ? null : sget("entries", "notes/" + id).then(function (E) { return E ? reborn("notes/" + id, info, "mine") : null; });
        info.notes.push(id); info.applied++;
        return keep(id, t).then(function () { info.check.push(n); });
      });
    }
    function keep(id, t) { var m = {}, o1 = K.kept || {}; Object.keys(o1).forEach(function (x) { if (now() - o1[x] < 7 * 86400000) m[x] = o1[x]; }); m[id] = t; return setkv("kept", m); }
    /* One row against what is here. The order of the steps matters: the app can be gone after any of them, and
       then all of this is done once more. So what loses a clash is put aside BEFORE the page is written (after that
       its words are nowhere else), and the entry, "this row is dealt with", is written last of all. */
    function one(row, info) {
      var store = row.store, id = String(row.id), k = store + "/" + id, res = null, asset = store === "assets", aside = {}, was = null;
      return Promise.all([sget("entries", k), asset ? C.getAsset(id).then(facts) : undefined, store === "notes" && (row.deleted || readBody(row).deletedAt) ? drawn(id) : false]).then(function (g) {
        var E = g[0]; if (E && E.tail) E = null;
        was = E;
        function look(cur) {
          var r = reconcile({ store: store, entry: E, mine: cur && store === "meta" ? { id: cur.k, k: cur.k, v: cur.v, lastEdited: cur.lastEdited || 1, editedOn: cur.editedOn } : cur, row: row, now: now(), me: me, files: g[1], born: k === "meta/cfg" && o.born ? o.born() : null, again: !cur && !!(info.force && info.force[k]) });
          if (r.act !== "put") return r;
          var h = !cur && r.rec.deletedAt && (asset ? info.force && info.force[k] && K.kept && Math.abs(r.rec.deletedAt - num(K.kept[r.rec.noteId])) < 5000 : info.home && info.home[k]);
          if (h && (h !== "mine" || row.device === me || r.rec.editedOn === me)) { if (store === "notes") r.kept = r.rec.deletedAt; r.rec = alive(r.rec); r.entry.clk = -1; r.dirty = true; }      /* erased here, and it must live */
          else if (!cur && E && r.rec.deletedAt) r.act = "gone";          /* emptied from the trash here already */
          else if (g[2] && cur && !cur.deletedAt && r.rec.deletedAt) {
            /* deleted over there while you drew on it here: writing by hand wins like typing does */
            r.kept = r.rec.deletedAt; r.rec = Object.assign({}, r.rec, { deletedAt: null, lastEdited: Math.max(now(), clock(cur) + 1, clock(r.rec) + 1), editedOn: me });
            if (r.rec.deletedVia) r.rec.deletedVia = null; r.entry.clk = -1; r.dirty = true;
          }
          return r;
        }
        function loser(r) { return r.other && store === "notes" && tidy(r.other.html) ? versionOf(id, r.other, r.quiet) : null; }
        function write() {
          var wait = null;
          return C.modify(store, id, function (cur) {
            res = look(cur); if (res.act !== "put") return null;
            var ver = loser(res), r = res.rec; if (ver && !aside[ver.id]) { wait = ver; return null; }
            if (store === "meta") {
              if (isCfg("meta", r) && cur && plain(cur.v)) { var v = {}; for (var x in r.v) if (has(r.v, x)) v[x] = r.v[x]; CFG_HERE.forEach(function (x) { if (has(cur.v, x)) v[x] = cur.v[x]; else delete v[x]; }); r.v = v; }
              return { k: r.k || r.id, v: r.v, lastEdited: r.lastEdited, editedOn: r.editedOn };
            }
            return asset && cur ? C.keepLocalBytes(cur, r) : r;
          }, true).then(function () {
            if (!wait) return; aside[wait.id] = 1;
            return C.modify("assets", wait.id, function (cur) { return cur ? null : wait; }).then(function (w) { if (w === wait) info.versions.push(wait); return write(); });
          });
        }
        return write().then(function () {
          if (res.act === "skip") return row.deleted ? dug(k) : null;
          if (res.past) went = true;
          res.entry.k = k; if (asset) { res.entry.p = (res.rec || {}).noteId || (E && E.p) || readBody(row).noteId; if (row.tl && row.tl.length) res.entry.tl = row.tl; }
          return Promise.resolve(res.dirty ? mark(store, [Object.assign({ k: id }, res.rec)]) : null).then(function () { return res.past && asset ? unsent(id) : null; }).then(function () {
            if (!asset || res.files === undefined || same(res.files, g[1])) return;
            return wanted(id, res.files, info);
          }).then(function () {
            if (!asset || res.act !== "put" || !carriesBytes(res.rec) || res.rec.deletedAt) return;
            return (res.rec.kind === "image" ? glue({ ownerId: id, slot: "blob" }, info).then(function () { return glue({ ownerId: id, slot: "orig" }, info); }) : Promise.resolve()).then(function () { return owed(id); });
          }).then(function () {
            if (res.act !== "put") return;
            info.applied++; info.top = Math.max(num(info.top), num(row.updated_at));
            if (st.first && ++st.got % 40 === 0) changed();
            if (store === "notes") {
              info.notes.push(id); if (!res.rec.deletedAt) info.check.push(res.rec);
              if (res.entry && was && res.fresh && !res.rec.deletedAt) (info.back = info.back || []).push(id);          /* it was erased for good here and is back: its handwriting and pictures did not change, so they do not come by themselves */
              if (res.kept) return keep(id, res.kept);
            } else if (asset) {
              var n = res.rec.noteId; info.assets.push({ id: id, noteId: n, kind: res.rec.kind });
              if (res.rec.deletedAt) { if (K.kept && K.kept[n]) info.check.push({ id: n }); return; }
              return (res.rec.kind !== "version" && !(E && E.sd) && (res.kept || fresh(E, readBody(row))) ? revive(n, info) : Promise.resolve()).then(function () { return isInk(res.rec) && res.rec.kind === "page" ? noteMoved(res.rec) : null; });
            } else if (store === "meta") info.meta.push(id);
            else { info.sections = true; if (res.rec.deletedAt && (store === "notebooks" || store === "sections")) info.books.push({ store: store, id: id }); }
          }).then(function () { return dug(k); }).then(function () { stone(k, num(row.updated_at)); return sput("entries", [res.entry]); });
        });
      });
    }
    function tidy(h) { return /\S/.test(String(h || "").replace(/<[^>]*>|&nbsp;|\u200b/g, " ")) || /data-(?:img|file|ink|tex)=/.test(h || ""); }
    /* the page list is sorted by when a page was last worked on, and handwriting is work */
    function noteMoved(a) { return C.modify("notes", a.noteId, function (n) { if (!n || clock(n) >= clock(a)) return null; n.lastEdited = clock(a); n.editedOn = a.editedOn; return n; }, true).then(function (n) { return n ? sameClock("notes/" + a.noteId, n) : null; }); }
    function sameClock(k, r) { return sget("entries", k).then(function (e) { if (!e || marks[k]) return; if (e.h !== print("notes", r)) return; e.clk = clock(r); return sput("entries", [e]); }); }

    /* After a batch. A page that was kept although the other side deleted it gets
       back what was deleted with it, and nothing alive is left inside a notebook or
       a section that is not. */
    function settle(info) {
      return each(info.check.splice(0), function (n) {
        return C.getNote(n.id).then(function (n) {
          if (!n || n.deletedAt) return;
          return C.keepAlive(n, K.kept && K.kept[n.id]).then(function (r) {
            if (r.books) info.sections = true;
            r.assets.forEach(function (a) { info.assets.push({ id: a.id, noteId: a.noteId, kind: a.kind }); });
          });
        });
      }).then(function () {
        /* a notebook deleted over there, with pages in it that only this device has */
        return each(info.books.splice(0), function (b) {
          var ix = b.store === "notebooks" ? C.notesIn(b.id) : C.allNotes().then(function (l) { return l.filter(function (n) { return n.sectionId === b.id; }); });
          return ix.then(function (l) {
            var mine = l.filter(function (n) { return Object.keys(marks).some(function (k) { return marks[k].p === n.id; }); })[0];
            if (mine) return C.keepAlive(mine).then(function () { info.sections = true; });
            if (!l.length) return;
            /* the deletion of these pages may still be on its way (an older build sends the notebook first): looked at again a little later */
            var w = Object.assign({}, K.books || {}); w[b.store + "/" + b.id] = now(); (info.late = info.late || {})[b.store + "/" + b.id] = 1; return setkv("books", w);
          });
        });
      });
    }
    /* Pages that live in a notebook or a section that has been deleted for a while were meant to live, and so is what they live in. */
    function homes(info) {
      var w = K.books || {}, left = {}, keys = Object.keys(w); if (!keys.length) return Promise.resolve();
      return each(keys, function (k) {
        if ((info.late && info.late[k]) || now() - w[k] < (o.patience === 0 ? 0 : 60000)) { left[k] = w[k]; return; }
        var i = k.indexOf("/"), store = k.slice(0, i), id = k.slice(i + 1);
        return C.getSynced(store, id).then(function (b) {
          if (!b || !b.deletedAt) return;
          return (store === "notebooks" ? C.notesIn(id) : C.allNotes().then(function (l) { return l.filter(function (n) { return n.sectionId === id; }); })).then(function (l) { return each(l, function (n) { return C.keepAlive(n).then(function () { info.sections = true; }); }); });
        });
      }).then(function () { return setkv("books", left); });
    }

    /* ---- pictures the old way: small rows of text ----
       Still read, because an old build sends them, and still written while the
       server has no file store. The name of a set is now the name of its bytes. */
    function picture(row, info) {
      var p = C.decodeImageRow({ store: row.store, id: row.id, updated_at: row.updated_at, deleted: row.deleted, device: row.device, body: readBody(row) }); if (!p) return;
      stone("imgdata/" + row.id, num(row.updated_at));
      return sput("parts", [{ k: "i/" + p.ownerId + "/" + p.slot + "/" + p.i, row: p }]).then(function () { return glue(p, info); });
    }
    /* p: { ownerId, slot }. Puts the pieces together if they are all there. */
    function glue(p, info) {
      var pre = "i/" + p.ownerId + "/" + p.slot + "/";
      return sall("parts", pre).then(function (l) {
        if (!l.length) return;
        var got = C.joinImageSlot(l.map(function (x) { return x.row; })), rev = "";
        if (!got.done) return;
        var top = 0; l.forEach(function (x) { if (x.row.i === 0) rev = String(x.row.rev || ""); top = Math.max(top, num(x.row.updatedAt)); });
        return Promise.all([C.getAsset(p.ownerId), sget("files", p.ownerId)]).then(function (g) {
          var a = g[0], f = g[1] || { k: p.ownerId };
          if (!a) return;                                           /* its record is still on its way: kept until then */
          if (top > num(f.upAt)) { f.upAt = top; return sput("files", [f]).then(function () { return f; }); }
          return f;
        }).then(function (f) {
          if (!f) return;
          var want = f.want, name = rev.charAt(0) === "s" ? rev.slice(1) : "";
          var blob = got.cleared ? null : C.dataToBlob(got.data);
          if (!got.cleared && !blob) return;
          if (want && name) { var w = want[p.slot]; if (name !== (w ? w.h.slice(0, 32) : "0")) return sdel("parts", l.map(function (x) { return x.k; })); }
          else if (name && f.is && !want) { var i = f.is[p.slot]; if (name !== (i ? i.h.slice(0, 32) : "0")) return again(p.ownerId).then(function () { return sdel("parts", l.map(function (x) { return x.k; })); }); }
          return putBytes(p.ownerId, p.slot, blob, info, true).then(function () { return sdel("parts", l.map(function (x) { return x.k; })); });
        });
      });
    }
    /* this device has the bytes of a picture that is alive again, and the server never got them */
    function owed(id) {
      return Promise.all([C.getAsset(id), sget("files", id)]).then(function (g) {
        var a = g[0], f = g[1]; if (!a || !f || !f.is || f.want || !hasBytes(a.blob)) return;
        if (st.files) return later(a, f);
        if (a.kind === "image" && (!f.up || f.up.blob !== f.is.blob.h)) return mark("assets", [a]);
      });
    }
    /* the server may not have the bytes of this one any more, whatever was noted here */
    function unsent(id) { return noted(id, function (f) { f.up = {}; f.up2 = {}; }); }
    function again(id) { return C.getAsset(id).then(function (a) { if (!a) return; return sget("files", id).then(function (f) { if (f) { f.up = {}; return sput("files", [f]); } }).then(function () { return mark("assets", [a]); }); }); }
    function putBytes(id, slot, blob, info, from) {
      var rec = null;
      return C.modify("assets", id, function (a) { if (!a) return null; a[slot] = blob || null; rec = a; return a; }, true).then(function () {
        if (!rec) return;
        return sget("files", id).then(function (f) {
          f = f || { k: id };
          return Promise.all([hasBytes(rec.blob) ? nameOf(rec.blob) : null, hasBytes(rec.orig) ? nameOf(rec.orig) : null]).then(function (n) {
            f.is = { blob: n[0], orig: n[1] }; f.s1 = sig(rec, rec.blob); f.s2 = sig(rec, rec.orig); if (from) { f.up = f.up || {}; f.up[slot] = blob ? (slot === "blob" ? n[0] : n[1]).h : "0"; }     /* these came from the server's rows, so it has them */
            if (f.want && same(bare(f.want), bare(f.is))) { f.is = f.want; f.want = null; }
            return sput("files", [f]);
          });
        }).then(function () { if (info) { info.applied++; info.bytes = true; info.assets.push({ id: id, noteId: rec.noteId, kind: rec.kind }); } });
      });
    }
    function bare(f) { return { b: f && f.blob ? f.blob.h : null, o: f && f.orig ? f.orig.h : null }; }
    /* The record now says it goes with other bytes than the ones here. Often they
       are here all the same, only in the other place: Uncrop on the other side
       wants the original this device kept, and a crop there wants, as the original,
       the picture this device shows. */
    function wanted(id, is, info) {
      return Promise.all([sget("files", id), C.getAsset(id)]).then(function (g) {
        var f = g[0] || { k: id }, a = g[1];
        f.want = is; f.kind = a && a.kind; lacks = null; quietTill = 0;
        if (!a) return sput("files", [f]);
        return Promise.all([hasBytes(a.blob) ? nameOf(a.blob) : null, hasBytes(a.orig) ? nameOf(a.orig) : null]).then(function (n) {
          var here = {}; if (n[0]) here[n[0].h] = a.blob; if (n[1]) here[n[1].h] = a.orig;
          if (same(bare({ blob: n[0], orig: n[1] }), bare(is))) { f.is = is; f.want = null; return sput("files", [f]); }
          return sput("files", [f]).then(function () {
            return each(["orig", "blob"], function (slot) {
              var w = is[slot], at = slot === "blob" ? n[0] : n[1];
              if (w ? !here[w.h] || (at && at.h === w.h) : !at || slot === "blob") return;
              return putBytes(id, slot, w ? here[w.h] : null, info);
            });
          });
        });
      });
    }
    function textRows(a, f) {
      /* the bytes of a picture as rows, only those the server does not have */
      if (a.kind !== "image" || !hasBytes(a.blob) || a.deletedAt || !f || !f.is || f.want) return Promise.resolve([]);
      var up = f.up || {}, out = [], when = Math.max(serverNow(), num(f.upAt) + 1);
      return each(["blob", "orig"], function (slot) {
        var is = f.is[slot], name = is ? is.h : "0";
        if (up[slot] === name || (slot === "orig" && !is && up.orig === undefined && !K.oldServer)) return;
        return (is ? C.blobToData(a[slot]) : Promise.resolve(null)).then(function (d) {
          out.push.apply(out, C.imageSlotChunks(a.id, slot, d, when, me, null, "s" + name.slice(0, 32)));
          up[slot] = name; f.upAt = when;
        });
      }).then(function () { f.up = up; return out; });
    }

    /* ---- reading from the server ---- */
    function serverNow() { return Math.round(now() + ahead); }
    function heard(ans, t0) { if (ans && num(ans.now)) { var d = num(ans.now) - (t0 + now()) / 2; if (!st.v || Math.abs(d - ahead) > 1500 || now() - t0 < 800) ahead = d; } return ans; }
    function ask(path, opts) { var t0 = now(); return o.fetch(path, opts).then(function (a) { return heard(a, t0); }); }
    function hello() {
      if (helloAt && !since(helloAt, 1800000)) return Promise.resolve();
      /* It says which build it is: a server that has something an older app would damage can turn that one away (426), before anything is copied (b251) */
      return ask("/hello" + (num(o.app) ? "?app=" + num(o.app) + (mayPack() ? "&min=" + PACKS : "") : "")).then(function (h) { return h && num(h.v) >= 2 ? h : { v: 1 }; }, function (e) { if (e && (e.status === 404 || e.status === 405)) return { v: 1 }; throw e; }).then(function (h) {
        /* Whose notes lie behind this password? The server says it since it has room for several people. A device keeps to the
           place it once copied with: with the password of somebody else (typed, or a link opened on the wrong device) nothing
           goes out and nothing comes in, or two people's notes would lie in one heap, on both sides, and nobody could part them. */
        var whose = h.owner === true ? "owner" : h.owner === false && num(h.n) ? "member " + num(h.n) : "";
        /* Another address typed: whose notes these are, and where, is not forgotten with it (`was`). Back home again is fine, and the owner may
           move to another server of his own, that is all: "member 1" is somebody else on every server. */
        var w0 = K.was, place = o.place ? String(o.place()) : "";
        if (whose && (K.whose ? K.whose !== whose : w0 && !(w0.w === whose && (whose === "owner" || w0.at === place)))) { var no = new Error("this password opens the notes of somebody else, so nothing is copied"); no.status = 403; no.whose = whose; throw no; }
        helloAt = h.tray || h.files ? now() : now() - 1620000;                /* a server that has no tray yet may be getting its new program just now: asked again in three minutes */
        var turned = !!h.files && !K.files;
        st.v = num(h.v); st.files = !!h.files; st.tray = !!h.tray && !st.files; st.used = num(h.used); st.limit = num(h.limit); st.size = num(h.size);
        st.packs = !!o.packs && num(h.oldest) >= PACKS;
        st.owner = h.owner; st.people = !!h.people; st.name = h.owner === false ? String(h.name || "") : ""; st.mb = num(h.mb); st.pass = num(h.pass) || st.pass;
        return (whose && !K.whose ? setkv("whose", whose).then(function () { return setkv("was", { w: whose, at: place }); }) : Promise.resolve()).then(function () { return setkv("server", { v: st.v, files: st.files, tray: st.tray, owner: st.owner, people: st.people, name: st.name, mb: st.mb, pass: st.pass }); }).then(function () { return turned ? setkv("files", now()) : st.tray && !K.tray ? setkv("tray", now()) : null; });
      });
    }
    /* May handwriting go packed? (b252) Only what every device can read is sent. Two things make sure of it. No other device that was here in the last day runs a build that cannot
       (an app left open since last week goes on with its old program). And the server writes down that from now on no older build may copy these notes: one that comes back after months is
       told to update before it is given anything. The number never goes down again. */
    function mayPack() {
      var t = serverNow(), p = K.peers || {};
      return !!o.packs && num(o.app) >= PACKS && !Object.keys(p).some(function (id) { return t - num(p[id].t) < 26 * 3600000 && num(p[id].a) < PACKS; });
    }
    function pull(info) { return st.v >= 2 ? pull2(info) : pull1(info); }
    function dev() { return "device=" + encodeURIComponent(me); }
    /* New server: it numbers every change, so nothing is fetched twice and nothing is missed. */
    function pull2(info) {
      if (K.seq == null) { info.whole = true; return compare(info).then(function () { info.whole = false; }); }
      return news("/changes?after=" + num(K.seq) + "&" + dev() + (o.resting && o.resting() ? "&rest=1" : "")).then(function (a) {
        st.other = typeof a.other === "number" ? a.other : undefined; st.otherAt = now();
        if (st.tray) {                                                       /* another device misses a recording just now, or something lies ready for this one */
          var sign = num(a.asks) + "/" + num(a.here); if (sign === "0/0") trayDry = 0; else if (sign !== traySign) { trayDry = 0; quietTill = 0; } else quietTill = Math.min(quietTill, trayAt + pace());
          traySign = sign;
        }
        if (passed === num(K.seq) && num(a.next) === passed) went = true;      /* something was sent, and yet no number after this one has been given out */
        passed = null;
        /* also what was known here already counts as news: the one who sent it waits to hear that it has arrived, or he reads "not yet" for hours */
        if ((a.rows || []).some(function (r) { return !(r.store === "meta" && String(r.id).indexOf(SEEN) === 0); })) info.heard = 1;
        return apply(a.rows, info).then(function () { return num(a.next) !== num(K.seq) ? setkv("seq", num(a.next)) : null; }).then(function () { return a.more ? pull2(info) : null; });
      });
    }
    /* A browser asks "may I?" before it asks another server something, and that is a request of its own; the permission holds for hours, but only for one
       address. So a server that knows it (it says `other`) gets the question as a POST, always to the same address. */
    function news(q) {
      if (st.other === undefined) return ask(q);
      return ask("/changes", { method: "POST", text: q.slice(9) }).then(null, function (e) { if (!e || (e.status !== 404 && e.status !== 405)) throw e; st.other = undefined; return ask(q); });      /* the server was set back to its old program */
    }
    /* The first time, and once a day: the list of everything there, without its
       contents, against the list here. Only what differs is fetched. */
    function compare(info) {
      var top = 0, want = [], there = {}, last = []; info.compared = true;
      function page(after) {
        return ask("/index?after=" + after).then(function (a) {
          top = Math.max(top, num(a.next)); last = stones(last, a.list, after);
          (a.list || []).forEach(function (r) { there[r[0] + "/" + r[1]] = [num(r[2]), r[3]]; });
          return a.more ? page(num(a.next)) : null;
        });
      }
      return page(0).then(function () {
        var known = {};
        return tx(["entries"], "readonly", function (t) { var c = t.objectStore("entries").openCursor(); c.onsuccess = function () { var u = c.result; if (u) { known[u.value.k] = [u.value.at, u.value.dev, u.value.sd, u.value.gone]; u["continue"](); } }; }).then(function () {
          Object.keys(there).forEach(function (k) {
            if (k.indexOf("imgdata/") === 0 || k.indexOf("meta/" + SEEN) === 0) { if (K.seq == null && there[k][1] !== me) want.push(k); return; }
            var e = known[k]; if (!e || e[0] !== there[k][0] || (e[1] || null) !== (there[k][1] || null)) want.push(k);
          });
          /* something this device believes it sent, or an old build before it did, and the server does not have */
          var lost = Object.keys(known).filter(function (k) { return !there[k] && !known[k][3] && (known[k][0] || known[k][2]); });
          return each(lost, function (k) { return sget("entries", k).then(function (e) { if (e.tail) return sdel("entries", [k]); var i = k.indexOf("/"); e.at = 0; e.clk = -1; e.re = e.h || e.re; e.h = ""; e.f = forked(me); e.sd = 0; return sput("entries", [e]).then(function () { return C.getSynced(k.slice(0, i), k.slice(i + 1)); }).then(function (r) { return r ? mark(k.slice(0, i), [r]) : null; }).then(function () { return k.indexOf("assets/") === 0 ? unsent(k.slice(7)) : null; }); }); }).then(function () {
            if (!went && !(K.seq != null && top < num(K.seq))) return;
            /* The server has gone back: sound and files, too, are offered anew. (What it has it says itself, before anything is sent twice.) */
            went = false; soon = 0; toOffer = true; quietTill = 0;
            return sall("files").then(function (l) { return sput("files", l.map(function (f) { f.up2 = {}; if (f.ahead && f.ahead !== 1) f.ahead = {}; return f; })); });
          });
        });
      }).then(function () {
        /* a picture whose bytes never reached the server (they once went as empty slots) */
        if (st.files) return;
        var bare_ = [], binned = [];      /* one in the trash is not sent, but when it is taken out it must be */
        return C.eachRecord("assets", function (a) { if (a.kind === "image" && hasBytes(a.blob) && (!there["imgdata/" + a.id + ":0"] || (hasBytes(a.orig) && !there["imgdata/" + C.imageChunkId(a.id, "orig", 0)]))) (a.deletedAt ? binned : bare_).push(a.id); }).then(function () { return each(binned, unsent); }).then(function () { return each(bare_, again); });
      }).then(function () {
        var groups = []; want.sort(function (x, y) { return (ORDER[x.split("/")[0]] || 0) - (ORDER[y.split("/")[0]] || 0); });
        for (var i = 0; i < want.length; i += 40) groups.push(want.slice(i, i + 40));
        function get(keys) { return !keys.length ? null : ask("/get", { method: "POST", body: { keys: keys } }).then(function (a) { return apply(a.rows, info).then(function () { return (a.rest || []).length ? get(a.rest) : null; }); }); }
        return each(groups, get);
      }).then(function () { return faceless(info); }).then(function () { went = false; return setkv("stones", last); })      /* what it was that had gone back has just been looked at */
        .then(function () { return setkv("seq", top); }).then(function () { return setkv("day", now()); });
    }
    /* ---- has the server gone back in time? ----
       Its numbers only go up, and a row keeps its number until it is written again and gets a higher one. If somebody has made the database new, or has put
       it back to an earlier day (Cloudflare can do that), the numbers begin again further down: this device would ask for "everything after 5000" and hear
       nothing for weeks, or pass over what has got a number that was given out before; and what stood there meanwhile would be missing without a word.
       Every row that came or went since the last look is noted, and the last dozen before it, like stones at the road (what the server loses by going back are
       always the last ones). At every start, every ten minutes, and when the server had not answered, one short question: the list from the first of them on. One that is missing or has an older stamp says that
       the server went back. One that stands as it was says that every number before it was given out before it, and is known here; and what comes after it is in this
       list, and looked at row by row. If none stands as it was (all written again: by a day of work, or by the other device filling an empty server), nobody can
       tell: everything is compared.
       The same list shows what this very device has sent and knows nothing of: then it is this device that has gone back (an old copy of the browser's
       data, or a battery that died before the last lines were on the disk), and it is told, too. The server leaves out a device's own rows otherwise. */
    function stone(k, at) { set = K.stones = (K.stones || []).filter(function (x) { return x[0] !== k; }).concat([[k, at, num(K.seq)]]); if (set.length > 150) lookedAt = 0; }      /* its number is higher than the one this device had come to */
    function stones(l, list, after) {
      (list || []).forEach(function (r, i) { var k = r[0] + "/" + r[1]; if (k.indexOf("meta/" + SEEN) !== 0) l.push([k, num(r[2]), after + i]); });      /* the third: a place that is surely before it, as each number is at least one higher than the one before */
      return l.slice(-12);
    }
    function look(info) {
      if (st.v < 2 || K.seq == null || info.compared) return Promise.resolve();
      if (went) return compare(info);
      if (!byHand && lookedAt && !since(lookedAt, 600000)) return Promise.resolve();      /* a tap on Sync is a question, too: is it really all there? */
      var m = K.stones && K.stones.length ? K.stones : null, from = m ? m[0][2] : Math.max(0, num(K.seq) - 40), top = from, at = {}, next = [];
      function page(after) {
        return ask("/index?after=" + after).then(function (a) {
          top = Math.max(top, num(a.next)); next = stones(next, a.list, after);
          (a.list || []).forEach(function (r) { var k = r[0] + "/" + r[1]; if (k.indexOf("meta/" + SEEN) !== 0) at[k] = num(r[2]); });
          return a.more ? page(num(a.next)) : null;
        });
      }
      return page(from).then(function () {
        lookedAt = now();
        if (top < num(K.seq) || (m && m.some(function (x) { return !at[x[0]] || at[x[0]] < x[1]; }))) went = true;
        if (went || (m && !m.some(function (x) { return at[x[0]] === x[1]; }))) return compare(info);
        var want = [];
        return each(Object.keys(at).filter(function (k) { return k.indexOf("imgdata/") !== 0; }), function (k) { return sget("entries", k).then(function (E) { if (!E || num(E.at) < at[k]) want.push(k); }); })
          .then(function () { return want.length ? each(chunk(want, 40), function get(l) { return !l.length ? null : ask("/get", { method: "POST", body: { keys: l } }).then(function (a) { return apply(a.rows, info).then(function () { return get(a.rest || []); }); }); }) : null; })
          .then(function () { return faceless(info); }).then(function () { return next.length ? setkv("stones", next) : null; });
      });
    }
    /* Old server: it only knows "changed since a time", and an old build stamps its
       rows with its own clock. So a little is asked again now and then, and what has
       been taken in already is recognised and passed over. */
    /* A row that cannot be opened stands in the way: the server would turn down every new version of that page, because this device does not know its last one. So the page as it is here takes
       its place, with a stamp that says so. (What the other device had drawn is still there, and comes back when it meets this version.) */
    function damaged(row, info) {
      var k = row.store + "/" + row.id; info.broken = num(info.broken) + 1;
      return sget("entries", k).then(function (E) {
        if (!E || E.tail || E.gone) return;
        E.at = num(row.updated_at); E.dev = row.device || null; E.clk = -1; E.h = "";
        return sput("entries", [E]).then(function () { return C.getSynced(row.store, row.id); }).then(function (mine) { return mine ? mark(row.store, [Object.assign({ k: row.id }, mine)]) : null; });
      });
    }
    function pull1(info) {
      var t = now(), look, since;
      if (K.cur1 == null) return C.getMeta("syncPullSince", 0).then(function (s0) { info.whole = true; return page(Math.max(0, num(s0) - 6 * 3600000)); }).then(function () { info.whole = false; });      /* from where the old build had come to; a device that never synced from the beginning */
      else {
        look = st.first ? 6 * 3600000 : t - deepAt > 300000 ? 900000 : t - lookAt > 60000 ? 120000 : 10000;      /* what was a long time on its way carries a time from before */
        if (look >= 900000) deepAt = t;
        if (!st.first && t - lookAt > 60000 || st.first) lookAt = t;
        since = Math.max(0, num(K.cur1) - look);
      }
      function page(since) {
        return ask("/pull?since=" + since + "&" + dev()).then(function (a) {
          var l = a.records || [];
          return apply(l, info).then(function () { return l.length >= 5000 ? page(num(l[l.length - 1].updated_at) - 1) : setkv("cur1", num(a.now) || serverNow()); });
        });
      }
      return page(since);
    }

    /* ---- sending ---- */
    function push(info, round) {
      round = round || 0;
      var list = Object.keys(marks).map(function (k) { return marks[k]; }).filter(function (m) { var w = st.stuck[m.k]; return (!w || w.n !== m.n || now() > w.t) && !held(m); });
      if (!list.length || round > 6 || (!list.some(loud) && st.near && now() - num(st.quietAt) < 60000)) return Promise.resolve();
      st.quietAt = now();
      /* what a page lives in goes before the page; of what was deleted, the page goes before what it lived in: so whoever is told that a
         notebook is deleted has been told of its pages already, and a page in it that lives was meant to live */
      function place(m) { var n = ORDER[m.k.split("/")[0]] || 0; return m.x ? 100 - n : n; }
      list.sort(function (x, y) { return place(x) - place(y); });
      var refused = 0;
      return each(chunk(list, 40), function (some) {
        var jobs = [];
        return each(some, function (m) { return prepare(m).then(function (j) { if (j) jobs.push(j); }); }).then(function () { return each(pack(jobs), function (pk) { return send(pk).then(function (rows) { refused += rows.length; return rows.length ? apply(rows, info) : null; }); }); });
      }).then(function () { return refused ? push(info, round + 1) : null; });
    }
    /* A full page of handwriting is half a megabyte, and it is sent whole. While you go
       on writing on it, it goes every so often; when you pause, at once. */
    var heavy = {}, byHand = false;
    function held(m) { return heldFor(m) > 0; }
    function heldFor(m) {
      var h = heavy[m.k], idle = Math.abs(now() - parseFloat(m.n)); if (!h || byHand || idle > 4000) return 0;
      var wait = h.size < 100000 ? 0 : h.size < 300000 ? 8000 : h.size < 800000 ? 15000 : 30000;
      return Math.max(0, Math.min(4001 - idle, wait * (o.metered && o.metered() ? 3 : 1) - Math.abs(now() - h.at)));
    }
    /* In how many milliseconds may something that waits here be sent? 0: now; -1: nothing waits. So nobody has to ask the server only to find that it is too early. */
    function readyIn() {
      var best = -1;
      Object.keys(marks).forEach(function (k) {
        var m = marks[k], w = st.stuck[k], t; if (!loud(m)) return;
        t = w && w.n === m.n ? Math.max(0, w.t + 1 - now()) : heldFor(m); if (best < 0 || t < best) best = t;
      });
      return best;
    }
    function chunk(l, n) { var out = []; for (var i = 0; i < l.length; i += n) out.push(l.slice(i, i + n)); return out; }
    function pack(jobs) { var out = [], cur = [], size = 0; jobs.forEach(function (j) { if (cur.length && size + j.size > 700000) { out.push(cur); cur = []; size = 0; } cur.push(j); size += j.size; }); if (cur.length) out.push(cur); return out; }
    function prepare(m) {
      var i = m.k.indexOf("/"), store = m.k.slice(0, i), id = m.k.slice(i + 1);
      return C.getSynced(store, id).then(function (rec) { return rec || !buried[m.k] ? rec : sget("graves", m.k).then(function (g) { return g && g.r; }); }).then(function (rec) {
        if (!rec) return unmark([m]).then(function () { return null; });
        if (store === "meta") rec = { id: rec.k, k: rec.k, v: rec.v, lastEdited: rec.lastEdited || 1, editedOn: rec.editedOn };
        return Promise.all([sget("entries", m.k), store === "assets" ? facts(rec) : undefined]).then(function (g) {
          var E = g[0], is = g[1]; if (E && E.tail) E = null;
          if (E && remade(E, rec)) E = goneOf(E, me);
          return (store === "assets" && carriesBytes(rec) ? sget("files", id) : Promise.resolve(null)).then(function (f) {
            return (f && !st.files ? textRows(rec, f).then(null, function () { return []; }) : Promise.resolve([])).then(function (extra) {
              if (f && st.files && !rec.deletedAt) later(rec, f);
              if (E && E.h === print(store, rec) && (is === undefined || (E.b && same(bare(E.b._f), bare(is)))) && !extra.length) {
                E.clk = clock(rec); return sput("entries", [E]).then(function () { return dug(m.k); }).then(function () { return unmark([m]); }).then(function () { return null; });
              }
              var out = outgoing({ store: store, id: id, rec: rec, entry: E, me: me, now: serverNow(), files: is });
              var keep = E ? Object.assign({}, E) : { k: m.k, at: 0, dev: null, clk: -1, h: "", b: null, v: {}, m: {}, none: 1, p: store === "assets" ? rec.noteId : undefined };
              keep.pe = out.entry; keep.k = m.k;
              if (store === "assets") out.entry.p = rec.noteId;
              var rows = splitRow(out.row, o.part), size = 0; if (rows.length > 1) out.entry.tl = rows.slice(1).map(function (r) { return r.id; });
              rows.forEach(function (r) { r.body = JSON.stringify(st.packs && store === "assets" ? packInk(r.body, o.least) : r.body); size += r.body.length; });
              extra.forEach(function (r) { r.body = JSON.stringify(r.body); size += r.body.length; });
              return sput("entries", [keep]).then(function () { return { m: m, out: out, rows: rows, extra: extra, size: size, files: f, old: E, note: rec.noteId }; });
            });
          });
        });
      });
    }
    /* one bundle of records. What the server would not take, because the other
       device was quicker, comes back as the rows it has. */
    function send(jobs) {
      var tails = [], heads = [];
      jobs.forEach(function (j) { j.rows.slice(1).forEach(function (r) { tails.push(r); }); j.extra.forEach(function (r) { tails.push(r); }); heads.push(j); });
      return whatever(tails).then(function () {
        /* the old server passes on by the time a row says it was changed: that must not lie before the sending itself */
        if (st.v < 2) heads.forEach(function (j) { var r = j.rows[0], t = Math.max(serverNow(), num(r.updated_at)); r.updated_at = t; j.out.entry.at = t; });
        if (st.v >= 2) return ask("/rows", { method: "POST", text: frame({ device: me }, heads.map(function (j) { var r = j.rows[0]; return { store: r.store, id: r.id, was: j.out.was, deleted: r.deleted, body: r.body }; })) });
        return ask("/push", { method: "POST", body: { records: heads.map(function (j) { return j.rows[0]; }) } });
      }).then(function (a) {
        var at = {}, no = {}; (a.took || []).forEach(function (t) { at[t[0] + "/" + t[1]] = num(t[2]); }); (a.rows || []).forEach(function (r) { no[r.store + "/" + r.id] = 1; }); (a.again || []).forEach(function (k) { no[k] = 1; });
        var ok = jobs.filter(function (j) { return !no[j.m.k]; });
        var ents = ok.map(function (j) { var e = j.out.entry; e.k = j.m.k; if (at[e.k]) e.at = at[e.k]; stone(e.k, e.at); st.sent = Math.max(st.sent, e.at); delete st.stuck[e.k]; if (j.size > 100000) heavy[e.k] = { size: j.size, at: now() }; else delete heavy[e.k]; return e; });
        /* parts nobody needs any more: of the sending before this one, and of one that was turned down */
        var over = []; jobs.forEach(function (j) { (no[j.m.k] ? j.out.entry.tl || [] : (j.old && j.old.tl) || []).forEach(function (t) { over.push(voidPart("assets", t, j.note, serverNow(), me)); }); });
        if (st.v >= 2 && ok.length) passed = num(K.seq);
        return sput("entries", ents).then(function () { return each(ok, function (j) { return dug(j.m.k); }); }).then(function () { return sput("files", ok.map(function (j) { return j.files; }).filter(Boolean)); }).then(function () { return setkv("sent", st.sent); })
          .then(function () { return unmark(ok.map(function (j) { return j.m; })); }).then(function () { over.forEach(function (r) { r.body = JSON.stringify(r.body); }); return whatever(over); }).then(function () { return a.rows || []; });
      }, function (e) {
        /* 5xx or "too large": find the one that is in the way and let the others through. (Not when the server may write nothing more today: none is in the way then.)
           507: a member's room on the server is full. Short things still go in, so it is the same search. */
        if (!e || e.usedUp || !(e.status === 500 || e.status === 507 || e.status === 413 || e.status === 400)) throw e;
        if (jobs.length > 1) { var h = Math.ceil(jobs.length / 2), r = []; return send(jobs.slice(0, h)).then(function (x) { r = x; return send(jobs.slice(h)); }).then(function (x) { return r.concat(x); }); }
        var k = jobs[0].m.k, w = st.stuck[k], times = w && w.n === jobs[0].m.n ? w.times + 1 : 1;
        st.stuck[k] = { n: jobs[0].m.n, times: times, t: now() + (o.patience === 0 ? 0 : Math.min(600000, 4000 * Math.pow(3, times - 1))), e: e.message }; changed();
        return [];
      });
    }
    /* rows that are written whatever stands there: parts and pictures, which have names of their own */
    function whatever(rows) {
      return each(bySize(rows), function (l) {
        var t = serverNow(); l.forEach(function (r) { r.updated_at = Math.max(t, r.store === "assets" ? 0 : num(r.updated_at)); });
        return (st.v >= 2 ? ask("/rows", { method: "POST", text: frame({ device: me }, l.map(function (r) { return { store: r.store, id: r.id, was: -1, deleted: r.deleted, body: r.body }; })) }) : ask("/push", { method: "POST", body: { records: l } })).then(function (a) {
          var at = {}; ((a && a.took) || []).forEach(function (x) { at[x[0] + "/" + x[1]] = num(x[2]); if (x[0] === "imgdata") stone(x[0] + "/" + x[1], num(x[2])); });
          return sput("entries", l.filter(function (r) { return r.store === "assets"; }).map(function (r) { var k = r.store + "/" + r.id; return { k: k, at: at[k] || r.updated_at, dev: me, tail: 1 }; }));
        });
      });
    }
    function bySize(rows) { return pack(rows.map(function (r) { return { r: r, size: r.body.length }; })).map(function (p) { return p.map(function (x) { return x.r; }); }); }

    /* "I have everything up to here": what lets the other device say "saved on both". While he writes over there something new comes every few seconds, and
       this is a request and three written rows each time: so it is said at once, and then not again for twenty seconds (B3; an old server: as it was). */
    function seen(info, asked) {
      var since = now() - num(K.told), news = info.applied || info.heard, grown = num(o.app) !== num(K.saidApp);      /* a new build says so at once: the others wait for it (mayPack) */
      if (!news && !K.owes && !grown && K.told && since < 6 * 3600000) return Promise.resolve();
      if (K.told && !news && !K.owes && !grown && st.near === 0) return Promise.resolve();
      if (!grown && st.other !== undefined && !byHand && since >= 0 && since < 20000) return K.owes ? Promise.resolve() : setkv("owes", 1);
      /* not "now": what was sent after the question was asked is not in the answer */
      var t = serverNow(), v = { n: o.name || "other device", u: Math.max(asked, Math.min(num(info.top), t + 5000)), t: t, a: num(o.app) };       /* a: which build, so that the others know what it can read (b252) */
      return ask("/push", { method: "POST", body: { records: [{ store: "meta", id: SEEN + me, updated_at: t, deleted: 0, device: me, body: JSON.stringify({ id: SEEN + me, k: SEEN + me, v: v, lastEdited: t, editedOn: me }) }] } }).then(function () { return setkv("told", now()); }).then(function () { return grown ? setkv("saidApp", num(o.app)) : null; }).then(function () { return K.owes ? setkv("owes", 0) : null; });
    }

    /* ---- one round ---- */
    function pass(opts) {
      var info = {}, asked = 0; byHand = !!(opts && opts.hand);
      return sall("kv").then(function (l) { K = {}; l.forEach(function (x) { K[x.k] = x.v; }); st.peers = K.peers || {}; st.sent = Math.max(st.sent, num(K.sent)); if (K.server && !st.v) st.v = 0; if (set) K.stones = set; return loadMarks(); })
        /* The notes' own database has been lost or made new, and this one has not (each device's name lives with its notes): what is noted here speaks of
           another life. Kept, it would mean that every page was erased here on purpose, and none would ever be fetched again. */
        .then(function () { var l = lost; lost = false; return l || (K.me && K.me !== me && me !== "unknown") ? forget(true) : null; }).then(function () { return K.me === me || me === "unknown" ? null : setkv("me", me); })
        .then(hello)
        .then(function () { return scanned ? null : scan(); })
        .then(function () { if (st.first) info.check = Object.keys(K.kept || {}).map(function (id) { return { id: id }; }); })          /* the app may have been gone before what belongs to them was brought back */
        .then(function () { if (st.v >= 2 && K.seq != null && since(K.day, 86400000) && (!dayAt || since(dayAt, 3600000))) { dayAt = now(); return compare(info); } })
        .then(function () { asked = serverNow(); return pull(info); })
        .then(function () { return look(info); })
        .then(function () { return homes(info); })
        .then(function () { return tell(info); })
        .then(function () { var more = {}; return push(more).then(function () { return tell(more); }).then(function () { info.applied = num(info.applied) + num(more.applied); }); })
        .then(function () { var l = set; set = null; return l ? setkv("stones", K.stones) : null; })
        .then(function () { return seen(info, asked); })
        .then(function () { st.first = false; st.near = info.applied ? now() : st.near; if (Object.keys(st.stuck).length && !Object.keys(marks).some(function (k) { return !st.stuck[k]; }) && opts && opts.hand) { var k = Object.keys(st.stuck)[0]; st.note = st.stuck[k].e; } else st.note = ""; return info; });
    }
    function tell(info) { if (!info.applied && !(info.versions || []).length || !o.applied) return null; var i = info, copy = { applied: i.applied, notes: i.notes || [], assets: i.assets || [], meta: i.meta || [], sections: !!i.sections, versions: i.versions || [], bytes: !!i.bytes }; i.notes = []; i.assets = []; i.meta = []; i.versions = []; i.sections = false; return Promise.resolve(o.applied(copy)).catch(function (e) { if (typeof console !== "undefined") console.warn("the page could not be refreshed", e); }); }

    var going = null, okAt = 0;
    function sync(opts) {
      /* asked for by hand while a round is under way: that one may have passed what was just written */
      if (going) return opts && opts.hand ? going.then(function () { return sync(opts); }) : going;
      if (stopped || !st.on) return Promise.resolve(null);
      me = C.deviceId() || "dev";
      st.busy = true; changed();
      var work = function () { return pass(opts || {}); };
      var p = o.locks ? o.locks.request("margin-sync", { ifAvailable: true }, function (l) { return l ? work() : { elsewhere: true }; }) : work();
      going = p.then(function (info) { st.err = ""; st.failN = 0; st.usedUp = st.shut = false; if (info && !info.elsewhere) { st.lastOk = now(); if (st.lastOk - okAt > 60000) { okAt = st.lastOk; C.setMeta("syncLastOk", okAt).catch(function () {}); } } return info; },
        function (e) { st.err = (e && e.message) ? e.message : String(e); st.status = e && e.status; st.usedUp = !!(e && e.usedUp); st.shut = !!(e && e.shut); st.errWait = num(e && e.wait) * 1000; st.errAt = now(); st.failN++; lookedAt = 0; return null; })
        .then(function (info) { going = null; st.busy = false; changed(); if (!st.err && st.files) files(); else if (!st.err && st.tray) traying(); return info; });
      return going;
    }

    /* ---- sound, pictures and files through the file store ----
       In pieces of a megabyte, in the background, beside the ordinary round. The
       server says which pieces it has, so a break costs one piece at most. */
    var moving = null, sendQ = {}, soon = 0;
    function later(a, f) {
      if (!f || !f.is || f.want) return; f.up2 = f.up2 || {};
      if (a.kind === "audio" && o.soundFrom && num(a.createdAt) < o.soundFrom()) return;
      if (["blob", "orig"].some(function (s) { return f.is[s] && hasBytes(a[s]) && !f.up2[f.is[s].h]; })) sendQ[a.id] = 1;
    }
    function files() {
      if (moving) return moving;
      var work = function () {
        var paid = !!(o.metered && o.metered()); st.waitWifi = paid && !soon;
        return Object.keys(sendQ).length || soon || paid ? up().then(function () { if (paid) soon = 0; }) : gather().then(up);
      };
      moving = (o.locks ? o.locks.request("margin-files", { ifAvailable: true }, function (l) { return l ? work() : null; }) : work())
        .then(function () { return down(); }).catch(function (e) { st.fileErr = e && e.message; }).then(function () { moving = null; if (!st.waitWifi) soon = 1; st.moving = null; changed(); });
      return moving;
    }
    /* everything here that carries bytes and has not been sent: looked for once per start */
    function gather() {
      var ids = [];
      return C.eachRecord("assets", function (a) { if (carriesBytes(a) && !a.deletedAt && hasBytes(a.blob) && (a.kind !== "audio" || !o.soundFrom || num(a.createdAt) >= o.soundFrom())) ids.push(a.id); }).then(function () {
        return each(ids, function (id) { return C.getAsset(id).then(function (a) { return facts(a).then(function () { return Promise.all([sget("files", id), sget("entries", "assets/" + id)]); }).then(function (g) {
          later(a, g[0]);
          /* its record went out before files had names: the other device could not ask for it */
          if (g[1] && !marks["assets/" + id] && (!g[1].b || g[1].b._f === undefined)) return mark("assets", [a]);
        }); }); });
      });
    }
    function up() {
      var id = Object.keys(sendQ)[0]; if (!id || stopped) return Promise.resolve();
      return Promise.all([C.getAsset(id), sget("files", id)]).then(function (g) {
        var a = g[0], f = g[1];
        if (!a || a.deletedAt || !f || !f.is || f.want) return;
        f.up2 = f.up2 || {};
        return each(["blob", "orig"], function (slot) {
          var is = f.is[slot], b = a[slot];
          if (!is || !hasBytes(b) || f.up2[is.h] || b.size !== is.n) return;
          if (is.n > 5 * PIECE && o.metered && o.metered()) { st.waitWifi = true; return; }
          return ask("/files/" + is.h + "?n=" + is.n).then(function (h) {
            if (h.done) return;
            var got = {}, n = Math.max(1, Math.ceil(b.size / PIECE)), todo = []; (h.have || []).forEach(function (i) { got[i] = 1; });
            for (var i = 0; i < n; i++) if (!got[i]) todo.push(i);
            return each(todo, function (i) { st.moving = { way: "up", id: id, name: a.name || a.kind, at: i, of: n }; changed(); return ask("/files/" + is.h + "/" + i, { method: "PUT", raw: b.slice(i * PIECE, (i + 1) * PIECE) }); })
              .then(function () { return ask("/files/" + is.h, { method: "POST", body: { n: is.n, t: is.t, pieces: n } }); });
          }).then(function () { return sget("files", id).then(function (now2) { now2 = now2 || f; now2.up2 = now2.up2 || {}; now2.up2[is.h] = 1; return sput("files", [now2]); }); });
        });
      }).then(function () { delete sendQ[id]; return up(); }, function (e) { if (e && e.status === 507) { st.full = true; sendQ = {}; return; } throw e; });
    }
    /* pictures come by themselves; a recording or a file when it is first wanted */
    function down() {
      return sall("files").then(function (l) { return each(l.filter(function (f) { return f.want && f.kind === "image" && !(f.miss && now() - f.miss < (o.patience == null ? Math.min(60000, 3000 * Math.pow(2, num(f.misses))) : o.patience)); }), function (f) { return fetchBytes(f.k).then(function (ok) { if (ok && o.applied) return o.applied({ applied: 1, notes: [], assets: [{ id: f.k, kind: "image" }], meta: [], versions: [], bytes: true }); }); }); });
    }
    function wantOf(id) { return Promise.all([sget("files", id), sget("entries", "assets/" + id)]).then(function (g) { return (g[0] && g[0].want) || (g[1] && g[1].b && g[1].b._f) || null; }); }
    function fetchBytes(id, told) {
      return wantOf(id).then(function (w) {
        if (!w || !w.blob) return false;
        return each(["orig", "blob"], function (slot) {
          var is = w[slot];
          return C.getAsset(id).then(function (a) {
            if (!a) return;
            return (hasBytes(a[slot]) ? nameOf(a[slot]) : Promise.resolve(null)).then(function (have) {
              if ((have ? have.h : null) === (is ? is.h : null)) return;
              if (!is) return putBytes(id, slot, null, null);
              return bring(is, a, told).then(function (b) { return putBytes(id, slot, b, null); });
            });
          });
        }).then(function () { return settled(id, w); }).then(function () { return true; });
      }).catch(function (e) { if (e && e.status === 404) return sget("files", id).then(function (f) { f = f || { k: id }; f.miss = now(); f.misses = num(f.misses) + 1; return sput("files", [f]); }).then(function () { return false; }); throw e; });
    }
    function settled(id, w) { return sget("files", id).then(function (f) { if (f) { f.want = null; f.miss = 0; f.misses = 0; f.is = w; f.ahead = 1; f.up2 = f.up2 || {}; if (w.blob) f.up2[w.blob.h] = 1; if (w.orig) f.up2[w.orig.h] = 1; return sput("files", [f]); } }); }
    function bring(is, a, told) {
      var n = Math.max(1, Math.ceil(is.n / PIECE)), pre = "f/" + is.h + "/", got = {};
      return sall("parts", pre).then(function (l) {
        l.forEach(function (x) { got[x.i] = x.d; });
        var todo = []; for (var i = 0; i < n; i++) if (!got[i]) todo.push(i);
        return each(todo, function (i) {
          st.moving = { way: "down", id: a.id, name: a.name || a.kind, at: i, of: n }; if (told) told(i, n); changed();
          return o.fetch("/files/" + is.h + "/" + i, { bytes: true }).then(function (buf) { got[i] = buf; return sput("parts", [{ k: pre + i, i: i, d: buf }]); });
        });
      }).then(function () {
        var l = []; for (var i = 0; i < n; i++) l.push(got[i]);
        var b = new o.Blob(l, { type: is.t || "" });
        return nameOf(b).then(function (h) { return sdel("parts", l.map(function (x, i) { return pre + i; })).then(function () { if (h.h !== is.h) throw new Error("the copy that arrived was damaged; it will be fetched again"); return b; }); });
      }).then(function (b) { st.moving = null; changed(); return b; }, function (e) { st.moving = null; changed(); throw e; });
    }

    /* ---- recordings and files without a file store: over the tray (b244) ----
       His thought of 29 Dec 2026: "one audio file goes in parts … the server comes to know, this part is in the tablet, but not in the laptop, so it syncs
       only that part, and then it deletes it from the server to save space". So each device tells the server which recordings and files it misses, and
       which half megabytes of them; a device that has them puts some down; the first one takes them and asks for the rest; what nobody asks for any
       more is gone from the server. All that is small (when it was said, where he was writing then, its name) is an ordinary record, which both sides
       and the server have all the time. Nothing is taken away from the device that made the recording.
       He records on the tablet, shuts it, and opens the laptop: so what has just been made is put ready at once, for every device that was there in the
       last ten days (offers). That device takes it, or says no. */
    var HALF = PIECE / 2, quietTill = 0, trayAt = 0, trayDry = 0, traySign = "", urgent = {}, lacks = null, lacksAt = 0, own = null, ownAt = 0, named = false, dayGiven = { d: 0, n: 0 };
    var toOffer = true, sooner = {}, noMore = {}, saidNo = {}, trayOpen = false;
    /* a recording is on its way: somebody misses one or one lies ready, and it is not long since a piece of it moved. Then neither side asks less often */
    function passing() { return !!st.moving || (trayDry < 4 && (trayOpen || (!!traySign && traySign !== "0/0"))); }
    var A_DAY = 86400000, MOST_A_DAY = 4000;                /* two gigabytes: the free plan has 100,000 requests a day, and the notes need some of them */
    function listOf(t) { var l = []; String(t || "").replace(/(\d+)(?:-(\d+))?/g, function (m, a, b) { for (var i = +a, z = b == null ? +a : +b; i <= z && l.length < 40000; i++) l.push(i); }); return l; }
    function spanned(l) { var t = [], i, a; for (i = 0; i < l.length; i++) { a = l[i]; while (l[i + 1] === l[i] + 1) i++; t.push(l[i] > a ? a + "-" + l[i] : String(a)); } return t.join(","); }
    function skeys(n, from) { return tx([n], "readonly", function (t, out) { var g = t.objectStore(n).getAllKeys(o.range(from, from + "\uffff")); g.onsuccess = function () { out.v = g.result || []; }; }); }
    function byItself(a) { return a.kind === "audio" || a.kind === "file"; }             /* pictures travel as rows of the table */
    function paid(n, last) { return (last || n > 5 * PIECE) && !!(o.metered && o.metered()); }
    /* The file that pages were made from (a PDF, `role`, b254) comes along behind all else. The pages are whole without it, and it can be sixty megabytes: put ready ahead like a
       recording, one such file would fill the tray for days, and the lecture he records after it would not get through. So it is never offered ahead, goes on Wi-Fi only, comes
       after every recording and attached file, says nothing when there is no room for it, and never more than eight megabytes of all such files lie on the tray at once. */
    var LAST = 16;
    function pace() { return Math.min(120000, 9000 * Math.pow(1.6, trayDry)); }          /* the longer nothing has come, the rarer the look */

    /* what is missing here, the ones asked for by hand first, then the newest */
    function misses() {
      if (lacks && now() - lacksAt < 60000) return Promise.resolve(lacks);
      var from = o.soundFrom ? o.soundFrom() : 0, l2 = [];
      return sall("files").then(function (l) {
        return each(l.filter(function (f) { return f.want && f.want.blob && f.want.blob.h; }), function (f) {
          return C.getAsset(f.k).then(function (a) {
            if (!a || a.deletedAt || !byItself(a) || hasBytes(a.blob)) return;
            if (!urgent[f.k] && a.kind === "audio" && num(a.createdAt) < from) return;
            l2.push({ id: f.k, note: a.noteId, kind: a.kind, name: a.name || (a.kind === "audio" ? "recording" : "file"), want: f.want, h: f.want.blob.h, n: f.want.blob.n, last: !!a.role, at: (urgent[f.k] ? 1e15 : 0) + num(a.createdAt) - (a.role ? 1e14 : 0) });
          });
        });
      }).then(function () { return l2.length && o.free ? o.free() : Infinity; }).then(function (free) {
        /* each is here twice for a moment: its pieces, and what they are put together to. And some room is left for the notes */
        st.noRoom = false; l2 = l2.filter(function (w) { if (w.n * 2 + 300 * PIECE < free) return true; if (!w.last) st.noRoom = true; return false; });
      }).then(function () { lacks = l2.sort(function (x, y) { return y.at - x.at; }); lacksAt = now(); return lacks; });
    }
    /* what is here, by the names of its bytes */
    function mine() {
      if (own && now() - ownAt < 60000) return Promise.resolve(own);
      return sall("files").then(function (l) { own = {}; ownAt = now(); l.forEach(function (f) { if (f.is && f.is.blob && !f.want) own[f.is.blob.h] = f.k; }); return own; });
    }
    /* once per start: a recording that went out before files had names is sent again (its record, not its sound), so that the other side can ask for it */
    function nameAll() {
      var ids = []; named = true;
      return C.eachRecord("assets", function (a) { if (byItself(a) && !a.deletedAt && hasBytes(a.blob)) ids.push(a.id); }).then(function () {
        return each(ids, function (id) { return C.getAsset(id).then(function (a) { return facts(a).then(function () { return sget("entries", "assets/" + id); }).then(function (E) { if (E && !marks["assets/" + id] && (!E.b || E.b._f === undefined)) return mark("assets", [a]); }); }); });
      }).then(function () { own = null; });
    }
    /* what was made here in the last two days and is not yet ready for the devices that will come */
    function offers() {
      if (!toOffer) return Promise.resolve({ list: [], later: false });
      var t = serverNow(), to = Object.keys(K.peers || {}).filter(function (id) { return t - num(K.peers[id].t) < 10 * A_DAY; }), out = [], later = false;
      if (!to.length) return Promise.resolve({ list: [], later: false });
      return sall("files").then(function (l) {
        return each(l, function (f) {
          if (!f.is || !f.is.blob || f.want || f.ahead === 1 || (f.kind && !byItself(f))) return;
          var ids = to.filter(function (id) { return !(f.ahead && f.ahead[id]); }); if (!ids.length) return;
          if (out.length >= 4) { later = true; return; }
          return C.getAsset(f.k).then(function (a) {
            if (a && !a.deletedAt && byItself(a) && !a.role && now() - num(a.createdAt) < 2 * A_DAY) {
              if (!hasBytes(a.blob) || a.blob.size !== num(f.is.blob.n)) return;
              if (paid(a.blob.size)) { st.waitWifi = later = true; return; }
              out.push({ id: f.k, h: f.is.blob.h, n: num(f.is.blob.n), to: ids }); return;
            }
            return noted(f.k, function (g) { g.ahead = 1; if (a) g.kind = a.kind; });      /* a picture, an old one, one thrown away: not looked at again */
          });
        });
      }).then(function () { return { list: out, later: later }; });
    }
    function noted(k, f) { return sget("files", k).then(function (g) { if (!g) return; f(g); return sput("files", [g]); }); }
    function traying() {
      if (moving) return moving;
      if (now() < quietTill || !o.crypto) return Promise.resolve();
      var run = function () { return (named ? Promise.resolve() : nameAll()).then(function () { return rounds(0); }); };
      moving = (o.locks ? o.locks.request("margin-files", { ifAvailable: true }, function (l) { return l ? run() : null; }) : run())
        .then(function () { st.fileErr = ""; }, function (e) { st.fileErr = e && e.message; quietTill = now() + 30000; }).then(function () { moving = null; st.moving = null; changed(); });
      return moving;
    }
    /* as long as something moves, one round after the other; then a few looks, and after that again with the ordinary rounds */
    function rounds(idle) {
      if (stopped) return;
      return round().then(function (r) {
        if (stopped) return;
        if (r.moved) { trayDry = 0; return rounds(0); }
        if (r.open && idle < 6) return new Promise(function (res) { setTimeout(res, o.trayWait || 2500); }).then(function () { return rounds(idle + 1); });
        trayOpen = !!r.open; trayDry = r.open ? trayDry + 1 : 0; trayAt = now(); quietTill = trayAt + (r.open ? pace() : 300000);      /* nothing to do: the answer to the ordinary question says when there is */
      });
    }
    var dry = {};
    function turn(w) { return Math.floor(num(dry[w.h]) / 3); }
    function round() {
      var ready, off; st.waitWifi = false;
      return offers().then(function (x) { off = x; return misses(); }).then(function (l) {
        ready = l;
        var W = l.filter(function (w) { if (!urgent[w.id] && paid(w.n, w.last)) { if (!w.last) st.waitWifi = true; return false; } return true; })
          .sort(function (x, y) { return (sooner[y.h] && !urgent[x.id] ? 1 : 0) - (sooner[x.h] && !urgent[y.id] ? 1 : 0) || (urgent[y.id] ? 1 : 0) - (urgent[x.id] ? 1 : 0) || turn(x) - turn(y) || y.at - x.at; }).slice(0, 3);
        /* asked for by hand, then what lies ready, then the newest; but one that nobody had to give for three rounds goes behind the others: three recordings that are nowhere any more kept all older ones away */
        return each(W, function (w) {
          var pre = "t/" + w.h + "/"; w.of = Math.max(1, Math.ceil(w.n / HALF));
          return skeys("parts", pre).then(function (ks) { var got = {}; ks.forEach(function (k) { got[+k.slice(pre.length)] = 1; }); w.need = []; for (var i = 0; i < w.of; i++) if (!got[i]) w.need.push(i); });
        }).then(function () { return W; });
      }).then(function (W) {
        var by = {}, moved = 0, no = Object.keys(noMore); W.forEach(function (w) { by[w.h] = w; });
        return ask("/tray", { method: "POST", body: { device: me, want: W.filter(function (w) { return w.need.length; }).map(function (w) { return { h: w.h, n: w.n, need: spanned(w.need) }; }), ahead: off.list.map(function (x) { return { h: x.h, n: x.n, to: x.to }; }), no: no } }).then(function (a) {
          no.forEach(function (h) { delete noMore[h]; }); toOffer = off.later;
          W.forEach(function (w) { if (w.need.length && !(a.here || []).some(function (x) { return x[0] === w.h; })) dry[w.h] = num(dry[w.h]) + 1; else delete dry[w.h]; });
          return each(off.list, function (x) { return noted(x.id, function (g) { g.ahead = g.ahead || {}; x.to.forEach(function (d) { g.ahead[d] = now(); }); }); })
            .then(function () { return heardOf((a.ready || []).filter(function (h) { return !sooner[h] && !(saidNo[h] > 2); })); }).then(function (mine) {
              /* put ready for this device: one it misses comes first now; one it has, or does not want by itself, may go; one it has not heard of yet stays */
              Object.keys(mine).forEach(function (h) {
                if (ready.some(function (w) { return w.h === h; })) sooner[h] = 1; else { noMore[h] = 1; saidNo[h] = num(saidNo[h]) + 1; }
                moved++;
              });
            })
            .then(function () { return each((a.here || []).filter(function (x) { return by[x[0]]; }), function (x) { return stopped ? null : take(by[x[0]], x[1]).then(function (ok) { if (ok) moved++; }); }); })
            .then(function () { return each(W.filter(function (w) { return !w.need.length; }), function (w) { moved++; return whole(w); }); })
            .then(function () { return give(a.asks || [], num(a.room), num(a.early)); })
            .then(function (g) { return { moved: moved + g.sent, open: g.more || W.some(function (w) { return w.need.length; }) }; });
        });
      });
    }
    /* those of these names that this device has heard of */
    function heardOf(hs) {
      var out = {}; if (!hs.length) return Promise.resolve(out);
      return sall("files").then(function (l) { l.forEach(function (f) { [f.is, f.want].forEach(function (x) { if (x && x.blob && hs.indexOf(x.blob.h) >= 0) out[x.blob.h] = 1; }); }); return out; });
    }
    function take(w, i) {
      var at = w.need.indexOf(i); if (at < 0) return Promise.resolve(false);
      return o.fetch("/tray/" + w.h + "/" + i, { bytes: true }).then(function (b) {
        var d = C.dataToBlob("data:application/octet-stream;base64," + new TextDecoder().decode(b));
        if (!d || d.size !== Math.min(HALF, w.n - i * HALF)) throw new Error("a piece of " + w.name + " arrived damaged; it is fetched again");
        return d.arrayBuffer();
      }).then(function (d) { return sput("parts", [{ k: "t/" + w.h + "/" + i, i: i, d: d }]); }).then(function () {
        w.need.splice(w.need.indexOf(i), 1); var got = w.of - w.need.length; st.moving = { way: "down", id: w.id, name: w.name, at: Math.max(0, Math.ceil(got / 2) - 1), of: Math.ceil(w.of / 2) }; changed(); return true;
      }, function (e) { if (e && e.status === 404) return false; throw e; });
    }
    /* all its pieces are here: put together, compared with its name, and only then it is the recording */
    function whole(w) {
      var pre = "t/" + w.h + "/";
      return sall("parts", pre).then(function (l) {
        l.sort(function (x, y) { return x.i - y.i; }); var b = new o.Blob(l.map(function (x) { return x.d; }), { type: w.want.blob.t || "" }), ks = l.map(function (x) { return x.k; });
        return nameOf(b).then(function (h) {
          if (h.h !== w.h) return sdel("parts", ks).then(function () { throw new Error("the copy of " + w.name + " that arrived was damaged; it is fetched again"); });
          return C.getAsset(w.id).then(function (a) { return !a || a.deletedAt ? null : putBytes(w.id, "blob", b, null).then(function () { return settled(w.id, w.want); }); }).then(function () { return sdel("parts", ks); }).then(function () {
            delete urgent[w.id]; lacks = null; own = null;
            if (o.applied) return o.applied({ applied: 1, notes: [], assets: [{ id: w.id, noteId: w.note, kind: w.kind }], meta: [], versions: [], bytes: true });
          });
        });
      });
    }
    /* the others miss something that is here: put down as many pieces as there is room for. First for those who ask, then for those who will. */
    function give(asks, room, early) {
      var sent = 0, more = false, day = Math.floor(now() / A_DAY); if (dayGiven.d !== day) dayGiven = { d: day, n: 0 };
      asks = asks.filter(function (a) { return serverNow() - num(a.seen) < 7 * A_DAY; }).sort(function (x, y) { return num(x.early) - num(y.early) || num(x.n) - num(y.n); });      /* a device that has not been there for a week is not waited for */
      if (!asks.length) return Promise.resolve({ sent: 0, more: false });
      return mine().then(function (ids) {
        if (now() - ownAt < 2000 || !asks.some(function (q) { return !ids[q.h]; })) return ids;
        own = null; return mine();                                    /* a recording that has just been made */
      }).then(function (ids) {
        var late = [], lie = 0;
        return each(asks, function (q) {
          var id = ids[q.h]; if (!id || stopped) return;
          return C.getAsset(id).then(function (a) { if (!a || !a.role) return put(q, a, id, false); late.push([q, a, id]); lie += listOf(q.has).length; });
        }).then(function () { return each(late, function (x) { return put(x[0], x[1], x[2], true); }); });
        function put(q, a, id, last) {
          var has = {}; if (stopped) return; listOf(q.has).forEach(function (i) { has[i] = 1; });
          if (paid(num(q.n), last)) { if (!last) st.waitWifi = true; return; }
          if (!q.early && serverNow() - num(q.seen) < 660000) more = true;                    /* it is waiting just now */
          var todo = listOf(q.need).filter(function (i) { return !has[i]; }); if (last) { todo = todo.slice(0, Math.max(0, LAST - lie)); lie += todo.length; } if (!todo.length) return;
          var b = a && a.blob; if (!hasBytes(b) || b.size !== num(q.n)) return;
          return each(todo, function (i) {
            var s = b.slice(i * HALF, (i + 1) * HALF); if (stopped || (q.early ? Math.min(room, early) : room) < s.size * 1.35 || dayGiven.n >= MOST_A_DAY) return;
            return C.blobToData(s).then(function (d) { d = d.slice(d.indexOf(",") + 1); return o.fetch("/tray/" + q.h + "/" + i, { method: "PUT", text: d }).then(function () { room -= d.length; early -= d.length; sent++; dayGiven.n++; st.moving = { way: "up", id: id, name: a.name || (a.kind === "audio" ? "recording" : "file"), at: Math.floor(i / 2), of: Math.ceil(num(q.n) / PIECE) }; changed(); }); })
              .catch(function (e) { if (e && e.status === 507) { if (q.early) early = 0; else room = 0; return; } if (e && e.status === 410) return; throw e; });
          });
        }
      }).then(function () { return { sent: sent, more: more }; });
    }

    /* a new address or password: nothing is known of what is on that server. `bytes`: nor of which pictures and recordings are here */
    function forget(bytes, anew) {
      var was = bytes || anew ? null : K.was;                                 /* with the notes themselves gone, or nothing on it yet, it is nobody's device again */
      helloAt = 0; scanned = false; st.first = true;
      return tx(["entries", "kv", "parts"].concat(bytes ? ["files"] : []), "readwrite", function (t) { ["entries", "kv", "parts"].concat(bytes ? ["files"] : []).forEach(function (n) { t.objectStore(n).clear(); }); }).then(function () { return sall("files"); })
        .then(function (l) { l.forEach(function (f) { f.up = {}; f.up2 = {}; f.upAt = 0; }); return sput("files", l); }).then(function () { K = {}; return was ? setkv("was", was) : null; }).then(function () { return setkv("seeded", 1); });
    }

    return {
      state: st, sync: sync, mark: mark, bury: bury, readyIn: readyIn, passing: passing, files: files, fetchBytes: fetchBytes, wantOf: wantOf,
      resend: function () { soon = 0; lacks = null; quietTill = 0; trayDry = 0; sooner = {}; saidNo = {}; },
      /* this one is wanted now, before all others, and also over mobile data */
      wantNow: function (id) { urgent[id] = 1; lacks = null; quietTill = 0; trayDry = 0; trayOpen = true; return wantOf(id).then(function (w) { if (!w || !w.blob) return false; traying(); return true; }); },
      start: function () { st.on = true; stopped = false; helloAt = 0; return sdb().then(loadMarks).then(function () { return sall("kv"); }).then(function (l) { l.forEach(function (x) { K[x.k] = x.v; }); st.peers = K.peers || {}; st.sent = num(K.sent); if (K.server) { st.files = !!K.server.files; st.tray = !!K.server.tray; st.owner = K.server.owner; st.people = !!K.server.people; st.name = K.server.name || ""; st.mb = num(K.server.mb); st.pass = num(K.server.pass); } changed(); }).catch(function (e) { st.err = e && e.message || String(e); changed(); }); },
      /* the same while the app is open: it goes on under its old name, so only whoever put the notes back can tell */
      emptied: function () { lost = true; },
      stop: function () { st.on = false; stopped = true; changed(); },
      forget: function (anew) { return sall("kv").then(function (l) { l.forEach(function (x) { K[x.k] = x.v; }); return forget(false, anew); }); },
      kv: function (k) { return sget("kv", k).then(function (x) { return x ? x.v : null; }); }, setkv: setkv, close: function () { stopped = true; if (dbp) dbp.then(function (d) { d.close(); }); dbp = null; }
    };
  }

  return {
    clock: clock,
    lightBody: lightBody,
    isInk: isInk,
    mergeInk: mergeInk,
    mergeRecord: mergeRecord, packInk: packInk, unpackInk: unpackInk,
    changedSince: changedSince,
    applyPull: applyPull,
    /* when to ask (B3) */
    alone: alone, pace: askPace, usedUp: usedUp,
    /* MG-04 */
    REV: REV, canon: canon, hash: hash, same: same, tokens: tokens, balanced: balanced,
    splitBlocks: splitBlocks, normBlock: normBlock, normHtml: normHtml, matchLists: match, htmlWithin: htmlWithin,
    mergeHtml: mergeHtml, essence: essence, print: print, merge3: merge3, mergeInk3: mergeInk3, inkStamps: inkStamps,
    frame: frame, readAnswer: readAnswer, covers: covers, most: most, readBody: readBody, clean: clean, reconcile: reconcile, outgoing: outgoing,
    versionOf: versionOf, makeEngine: makeEngine, pairLists: pair, isBlock: function (tag) { return !!BLOCK[String(tag).toLowerCase()]; }, splitRow: splitRow, joinRows: joinRows, CFG_HERE: CFG_HERE
  };
});
