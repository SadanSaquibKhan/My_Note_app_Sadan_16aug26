> Draft of a helper, 27 Dec 2026, made by READING the code of b210. Nothing in it was run in a browser.
> Check each point (old build first) before using its patch.

# Links / bookmarks / names / join bar / search: b210, read only, nothing run

## 1. Page titles with a suffix (S1P2_alpha) break order, Insert and S#P#  [VERIFIED BY READING]
Lines 4032-4035 (splitSeries needs digits at the END), 4141-4153 (sortPages), 4159-4170, 4941-4955, 4101-4125.
Steps: section S1P1,S1P2,S1P3; rename S1P2 to S1P2_alpha. Sees: it drops to the end of the section (list and scrolling). Insert after it: new page is UNTITLED at the end. Insert after S1P1: S1P2_alpha is not renumbered. Then S#P# renames it S1P3_alpha, fixing the wrong place. Writing not lost; order/names scrambled. (P070, P073-P076, P084)
Patch 4033: old  var m = /^(.*?)(\d+)\s*$/.exec(...);  return { stem: m[1], num: parseInt(m[2], 10), pad: m[2].length };
  new  var m = /^(.*?)(\d+)(_.*?)?\s*$/.exec(...);  return { stem: m[1], num: parseInt(m[2], 10), pad: m[2].length, tail: m[3] || "" };
Patch 4163: hits.push({..., pad: p.pad, tail: p.tail });   4169: to: seriesName(stem, h.num + 1, h.pad) + (h.tail || "")
Tests tests/series.js, pages.js, merge.js, b44.mjs read splitSeries: run them.

## 2. "new section" bar is in the wrong place after a turn  [VERIFIED BY READING; no-shift part GUESS]
markSectionJoin 21947-21963 always inserts the label as FIRST child. #prevPeek (HTML 2473-2477) = whole previous page, then its number line; so the join is at its BOTTOM. paintPrevPeek 20966 also passes (current, prev), so it names the previous section.
Before forward turn: top of #nextPeek = at the join, correct. After it: a full page above the join, over the old section's page, with the old section's name. Scrolling up: same wrong place before the turn, correct after. Writing not affected.
Patch 20966: markSectionJoin(box, prev, state.note, true);
  21947: function markSectionJoin(el, from, to, atEnd){
  after lab creation block (replace the insertBefore line): create only, then always  if (atEnd) el.appendChild(lab); else el.insertBefore(lab, el.firstChild);
Label height is inside #prevPeek, so prevPad() (20726) counts it; same total height as in #nextPeek. Needs a browser measure.

## 3. Stale bar on the first page  [VERIFIED BY READING]
20942-20950: the no-previous-page branch removes the class but not the label. Open a page that begins a section, then the first page of a notebook: old "X · new section" stays above "start of the first page".
Patch 20948: box.classList.remove("secjoin");  ->  markSectionJoin(box, null, null);

## 4. Return link / spot link land in the wrong place (P069)  [VERIFIED BY READING]
pasteLink 18035-18047: link goes at the finger, but anchorHere (12674-12697) uses the SELECTION, which is never set; so "Back to" aims at the old caret or the page END.
copySpotLink 17998-18019: takes any anchor within score 400 (18033) else anchorHere("spot"), again ignoring x,y. "Link to this spot" can point far away / page bottom.
Patch 18043: after r.insertNode(a):  var s=window.getSelection(); r.setStartAfter(a); r.collapse(true); s.removeAllRanges(); s.addRange(r);
Patch 18004: before anchorHere("spot"):  var s=window.getSelection(); s.removeAllRanges(); s.addRange(caretAtPoint(x,y));   and 18033: bestD < 400 -> bestD < 30
Also (minor): the copied link lives only in memory (state.lastLink), gone after reload, not on the system clipboard. No return link for a same-page link (18099). Each paste adds another "Back to" (new anchor id defeats the check at 18114).

## 5. Search result does not go to the word (task item)  [VERIFIED BY READING]
7832-7838: only go({nbId,noteId}); no scroll, no mark.
Patch 7837, after go(...): var w=(state.query||"").trim().split(/\s+/)[0]; setTimeout(function(){ $("findWhat").value=w; runFindMarks(); }, 450);
Marks are not saved (serializeHost 7188). Timing needs a browser check.

## 6. Find in page  [VERIFIED BY READING]
22735-22757: matches inside one text node only, so "al<b>pha</b>" is not found; no accent folding. 15511 and 19651: closing the bar leaves the yellow marks (not saved).
Patch 15511: add clearFindMarks(); (same at 19651).

## 7. Arrows (P070)  [VERIFIED BY READING]
12743-12744 = history.back/forward. Cross-page jumps come back to the page, not the scroll position; same-page link jumps (12735) are not in history, so ‹ cannot return; link taps do not pushBackTrail (no "← Back" chip).

## Checked, works
- Search over typed text: titles, tags, captions, tables, <b>-split words, capitals, Hindi (substring, 4173-4178, 3492-3503); short notes included (4976-5000); working pages only with the tick box; autosave 700 ms (7164) plus hashchange flush (24748) cover just-typed words. Accents: no normalisation ("resume" misses "résumé").
- Find marks never saved (7188).
- New notebook gets Sec1 + S1P1 (4200-4214); new section gets suggested name + first page (9132-9141); default names NB2/pN (4045-4064, 4913).
- Section numbers agree: drawers sort last (order 8e14/9e14, 4431), so suggestPageTitle and planSecPageNames count alike.
- S#P# has undo/redo (9105-9123).
- Bookmarks list with p45_topic label and jump (7854-7903).
