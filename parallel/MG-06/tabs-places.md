> Draft of a helper, 27 Dec 2026, made by READING the code of b210. Nothing in it was run in a browser.
> Check each point (old build first) before using its patch.

# Tabs and places: code vs P068, P087-P090 (index.html, b210; read only, nothing run)

## 1. Each page's own last position is NOT built (P068). VERIFIED BY READING
`nplace:` is written (8223, 19761) and never read (grep: only 6262, 8223, 19761). paintDoc 8197-8224 reads only the notebook's `place:`.
Steps: scroll down page A, open page B (list/link/bookmark/tab), open A again. A opens at the top, and 8223 overwrites A's record with 0. Writing not lost; position lost.
Patch: replace the body of the `else {` branch at 8207-8224. The three old statements stay word for word, because tests/fingerjoin.mjs:93-98 matches them.
```js
C.getMeta("nplace:" + openingId, null).then(function(own){
  if (state.noteId !== openingId || swapping()){
    if (typeof opening === "object" && opening && opening.id === openingId) opening.id = null;
    return;
  }
  if (!own || !(own.top > 0 || own.left > 0)){
    if (state.nbId){
      C.setMeta(placeKey(state.nbId), {
        noteId: openingId, top: 0, left: 0, zoom: state.zoom, at: Date.now()
      });
    }
    C.setMeta("nplace:" + openingId, { top: 0, left: 0, at: Date.now() });
    restoreScroll(0, 0);
    return;
  }
  var k = (own.zoom > 0 && state.zoom > 0) ? state.zoom / own.zoom : 1;
  var t = (own.top || 0) * k, l = (own.left || 0) * k;
  if (state.nbId) C.setMeta(placeKey(state.nbId), { noteId: openingId, top: t, left: l, zoom: state.zoom, at: Date.now() });
  restoreScroll(t, l);
});
```
Needs a browser check: a page left by scroll-turning keeps its last offset (near its foot), so reopening lands there; confirm it does not trigger a turn (scrolling is held while `opening.id` is set).

## 2. A section does not open at the last page used there (P068). VERIFIED BY READING
a) `secPlace` is written only when a section row is tapped (7686-7689).
Steps: on section A page 3, leave by a bookmark/link/notebook tab into section B, tap section A. It opens the first page or an older one.
Patch, in paintDoc after `$("body").dataset.noteId = state.note.id;` (about 8140):
```js
if (state.note.sectionId){
  state.secPlace = state.secPlace || {};
  state.secPlace[state.note.sectionId] = state.note.id;
  C.setMeta("secPlace", state.secPlace);
}
```
b) The second bar's section list always opens the FIRST page (14336-14338).
Old: `row(s.name, pages.length ? C.displayTitle(pages[0]) : "empty", function(){` / `if (pages[0]) go({ nbId: state.nbId, noteId: pages[0].id });`
New: before `row(`, add `var dest = pages.filter(function(n){ return n.id === (state.secPlace || {})[s.id]; })[0] || pages[0];` and use `dest` in place of `pages[0]` in both lines.

## 3. The last scroll before leaving is not saved. VERIFIED BY READING (effect size: small)
savePlace is only on a 400 ms timer (19763-19765). hashchange (24748) and pagehide (24747) call flush() (7220), which does not save the place. The timer then fires with the new or null noteId (or dies with the page).
Steps: scroll, and within 0.4 s tap another page/tab/Home or reload. He returns to the earlier position. If the timer fires after noteId changed but before the new page scrolls, the old offset can be filed under the new page (GUESS, narrow window).
Patch (24748): `flush();` -> `flush(); if (!openingNow()) savePlace();` inside the hashchange handler. Same for `pagehide` (24747) and visibility hidden (24745): `function(){ flush(); if (!openingNow()) savePlace(); }`.

## 4. Dragging a tab to reorder probably stops after one step (P090). GUESS
8780-8781 moves the captured tab with `insertBefore`; Chrome releases pointer capture when a node is removed, so later pointermove/pointerup may not reach it (tab stays faded, `chromeDrag` left set). Test by dragging a tab across two others. Patch if confirmed: move the *other* tab (`strip.insertBefore(over, from < overI ? tab : tab.nextSibling)`).

## 5. Two windows: the open set is last-writer-wins. VERIFIED BY READING
`openNbs` is loaded only at start (24826); the other-window message (22612-22621) does not reload it. Closing/opening in window 1 is undone by window 2's next save. No writing lost. Patch: add `loadOpenNbs();` after `refreshLists();` at about 22619. (Two devices: open set and places are device-local, 6256-6262.)

## 6. The "3 latest" colours can be identical (P089/P090). VERIFIED BY READING
jumpNbColour (8568-8572) uses the notebook's own colour unless slate, so two notebooks with the same colour get the same icon colour (letters may differ). A choice for him rather than a clear bug.

## Checked, works (by reading)
- Notebook reopens on its last page and position, also across tab switches (8473-8480, 8197-8206), zoom-corrected.
- Reload keeps open notebooks and route (8532-8540, 8635-8640 guard, 24840-24846).
- Home keeps tabs open (8803-8815, 14373-14380). "+" only goes home, creates nothing.
- Close moves to the neighbour, last tab goes home, Undo restores at the same index (8597-8628).
- Tabs toggle from top button and second bar (8822, 14396); immerse CSS does not hide `.chrometabs`.
- A place is not overwritten with 0 during opening: restoreScroll raises placeRestoring (19785) well inside the 400 ms timer.
