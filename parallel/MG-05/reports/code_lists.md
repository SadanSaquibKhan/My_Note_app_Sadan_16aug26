# Side lists + Home: code map of /home/claude/prev/index.html (read-only study)
All line numbers are in that file. Lines 2060/2062 are huge: never print. Nothing was edited or run.

## 0. State and data flow
`state` 7099-7109: notebooks, groups, sections, chunks, notes (open notebook only), allNotes (all live), counts, starred, weak, marks, trash, pracAll, prac, recent, inkNotes/attNotes/audNotes, homeGroupId, sectionId, gFold, secPlace.
`SWATCH` 7094 (IIFE scope). `$` = getElementById. `C` = storage core.
Routes: parseHash 7113, go 7131. views: home, notebook, note, trash, search, starred, marks, weak, pracAll. `body[data-view]` set at 8426.

## 1. Row painters (all wipe host and rebuild; rows carry NO id/data-* attribute)

### paintNotebooks 7396-7496 -> #notebookList (tree of folders + books)
- rowIcon(kind,colour) 7423: `span.rowico.folderico|bookico`, style.color = SWATCH[colour]||slate, inline SVG.
- drawGroup 7435: `button.row.grouprow` > `span.twisty` ▾▸, icon, `span.rowmain>span.rowtitle`. paddingLeft 10+depth*14. click: toggle state.gFold[g.id], C.setMeta("gFold"), repaint. contextmenu (=long press): openGroupDialog(g).
- drawBook 7467: `button.row` (aria-current="true" if nb.id===state.nbId) > icon, rowmain/rowtitle, `span.count` (state.counts[nb.id]), `span.nborder` with two buttons ▲▼ (stopPropagation; moveNotebook(id,±1) 19483 swaps `order`, then refreshLists). click: flush(); go({nbId}). contextmenu: openNbDialog(nb) 9178.
- Ends by calling paintHomeBoard() (7495).
- Data: nb {id,name,colour,order,createdAt,groupId}; group {id,name,colour,parentId}.

### paintHomeBoard 7500-7567 -> #homeFolders, #homeBooks (only when view==="home")
- Folder card: `button.homecard.folder` (style.color) > span.cardface>span.cardtab, span.cardname, span.cardcount (books+subfolders). click: state.homeGroupId=g.id; repaint. contextmenu: openGroupDialog.
- Book card: `button.homecard.book` > span.cardface (borderLeftColor = colour), cardname, cardcount. click: flush(); go({nbId}). contextmenu: openNbDialog.
- #homeAll 7568, #homeAddGroup 7572, #homeAddNb 7573 wired once. #homeTitle, #homeBooksTitle text set here.
- No page data, no "last opened" today. Also reached from paintDoc 8104-8110.
- CSS 1291-1328: .homeboard(display:block via body[data-view=home]), .homegrid minmax(132px,1fr), .cardface height 88px.

### paintSections 7653-7707 -> #sectionList
- Calls applyPanes() first (7657). `button.row` (+`.drawerrow`), aria-current; `i.swatch` background SWATCH[s.colour]; rowtitle (C.sectionDisplayName(s, idx) or s.name for drawers); `.count` = state.notes filtered by sectionId.
- click: remember secPlace, set state.sectionId, paintSections+paintNotes, go() to remembered/first page (C.sortPages). contextmenu: openSectionDialog(s). CSS 1608-1609 uses `#sectionList .row.drawerrow .rowtitle/.swatch`.

### paintNotes 7903-8053 -> #noteList (dispatcher)
view trash/search/starred/marks/weak/pracAll go to their painters (7905-7913). Otherwise:
- #listTitle = notebook name. List = C.sortNotes(C.ordinaryPages(state.notes,state.sections), state.sort), filtered by state.sectionId and C.matchNote(n, state.filter). sortNotes 4007 (pinned first; edited|created|title).
- paintNoteRow 7950-8012 (inner fn): `button.row` aria-current if open. Children IN ORDER: [i.tick if pick.on, inserted first] then `span.pinmark`s as direct children BEFORE the title: ◆ pinned, ★ starred, ⚑ bookmark (title=name), ⇄ conflictOf (.conflictmark), ◧ practice (state.prac[n.id]), then noteMarks(n); then `span.rowmain` > `span.rowtitle` (C.displayTitle) + `span.rowsub`; then `span.when` (C.relTime(n.lastEdited)).
- click: pick mode toggles pick.ids + paintPickBar + paintNotes; else flush(); go({nbId,noteId}). contextmenu: renameNote(n) 22164 (window.prompt).
- Chunks 8017-8052: C.chunkRuns(shown,state.chunks). If no chunk: flat. Else `button.chunkhead` > span.chunkfold ▸▾, span.chunkname (name or "Earlier pages"), span.chunkcount. click toggles chunkFold[id] (memory only, var 8056); contextmenu renameChunk 8058.
- No drag/reorder of pages or sections. Reorder exists only for notebooks (▲▼).

### Others (all `button.row` > rowmain{rowtitle,rowsub}, click go())
- paintTrash 7722: `div.row` + `span.rowacts` (Restore / Erase.gone); sub "Notebook|Note · deleted <relTime>"; filter #trashFind.
- paintSearch 7770: title displayTitle / "Short note on X"; sub = notebook + markMatch(snippet) (<mark>); filterHits 19536; practice/summary -> openSheetPage.
- paintStarred 7819: sub "nbName · relTime".
- paintMarks 7855: notebook headings are `div.empty` with inline padding; title markLabel 7898 (title_topic); sub `C.preview(n,60)||"Empty page"`.
- paintWeak 17307: sub "nbName · last opened X". paintPracticeAll 17274: title "note · page N", sub "nb · N marks · X".
- paintTrashRow 7709: only counts + aria-current on #trashRow #starredRow #marksRow #weakRow #pracAllRow (static markup 2169-2193; listeners 9455, 17339-17340).
- paintOpenList 8686 (#nbOpenList, `button.row` with i.swatch), paintTabs 8641 (tabs with i.nbdot), buildSwitcher 15635 (#qsList, `button.btn` "title · notebook", recent first).
- paintRecent 19418 (see §4).

### Class names / ids queried elsewhere
- Only DOM query on rows: 12766 `$("noteList").querySelector("button.row")` (first result).
- CSS depends on: .row[aria-current=true], .rowico, .rowmain, .rowtitle, .rowsub(+mark), .count, .when, .pinmark(.conflictmark), .tick (body.picking .row .tick), .railfoot .row, .recentwrap .row, #sectionList .row.drawerrow, .chunkhead etc.
- tests/lightturn-browser.mjs:164 reads `#noteList [aria-current='true']`.
- Source-regex tests (break if code text moves): tests/chunklist.mjs (exact strings: `var runs = C.chunkRuns(shown, state.chunks || []);`, `if (!anyChunk){ ... shown.forEach(paintNoteRow); return;`, `ct.className = "chunkcount";`, `nm.textContent = g.chunk ? g.chunk.name : "Earlier pages";`, chunkFold lines, `state.chunks = r[7] || [];` / `res[10]`); tests/drawers.mjs:24-71 slices source between "function paintNotes".."function esc" and "function paintSections".."function paintTrashRow" (keep names and order); tests/ids.js needs every $("id") to exist once and lists required ids (secPane, sectionList, railTog, secTog, edge*, homeBoard..., recentGrip, railFoot...); tests/homeui.mjs, panew.mjs, edgelock.mjs, edgearrows.mjs, penfold.mjs grep exact code.

## 2. Page subtitle and marks
- 7958: `s.textContent = C.preview(n) || "Empty note";`
  preview 3510 = plainText(n.html) (3492) cut at 90. Ink is not looked at. displayTitle 3504: title, else first 60 chars of text, else "Untitled note".
- Ink facts available at paint time:
  - `state.inkNotes[n.id]` (kind "page" with strokes.length, or legacy kind "ink"), filled by indexAssets 8352-8373.
  - `warm.ink[id]` 10969: only pages within ±3 of the open one (warmInkNow(id) 10971; entry may be just {p:promise}).
  - `pageInkDepth[id]` (meta, lowest y; only for visited neighbours/pages) - not reliable as a flag.
  - fltInk checkbox 2245; used by filterHits 19539 on state.inkNotes.
- noteMarks(n) 22142: ✎ handwriting (inkNotes), 📎 attachment (attNotes: image or file), ♪ recording (audNotes). No separate "picture" flag, but `n.html.indexOf("data-img")` is a free test for a picture.
- TRAP (race, read from code, not run): indexAssets() empties state.inkNotes/att/aud synchronously and refills asynchronously via a cursor; refreshLists (8398-8399) and render (8460/8500) call it WITHOUT awaiting, then paint at once (render's finishRender is after at least the current tick). So ✎/📎/♪ are likely missing on refreshLists paints, and appear only on a later paintNotes (runAfterTurn, filter typing). Fix: await it, or repaint when it resolves, and do not clear the old maps first.
- TRAP (cost): that cursor deserialises EVERY asset (all strokes of the whole library) on every render/refreshLists. Do not add a second such pass; put counts/bounds into the same one.
- TRAP: erased-to-empty page assets have strokes=[] and are correctly not flagged. Opening a page does not create an asset; save does (10940 getPageInk create:true).

## 3. Dates
- relTime(ts,now) 4185-4194: ""; <60s "just now"; <60m "Nm ago" (rounded); <24h "Nh ago"; <7 d "Nd ago" (rounded 24h units, not calendar days); else stamp(ts).
- stamp(d) 4180: "YYYY-MM-DD" local; stamp() = today. Also used for file names (17210) - do not change it for list display; add a new formatter.
- Export list ~7057 `relTime, stamp`. Users: 7750, 7841, 7994, 8324 (docfoot "Edited X · made Y"), 9316, 17295, 17332, 19050 (strips " ago"), 24171, 24273, 24277.
- Only toLocaleDateString: insertDate 23447.
- Fields: n.lastEdited, n.createdAt, n.revisedAt.

## 4. Recently opened
- pushRecent(id) 15695: state.recent = id first, max 12, C.setMeta("recent"). Ids only, no time, no notebook. "recent" is NOT in localMetaKey 6253, so it syncs between devices.
- Loaded at boot 24788 (then paintRecent).
- Pushed from paintDoc 8157 (not during light turns) and runAfterTurn 21795.
- paintRecent 19418-19441: byId from state.allNotes, first 6, `button.row` with rowtitle only, click go({nbId:n.notebookId,noteId}). Notebook name IS available: state.notebooks.find(id===n.notebookId); also n.lastEdited. No "last opened" time stored (n.revisedAt exists for weak pages only as far as used here).
- allNotes includes drawer (working/short-note) pages; C.displayTitle may be odd for them.
- At boot allNotes may still be empty when paintRecent first runs (it hides itself); later paints fix it.
- Also: meta "recentNotebooks"/"openNotebooks" (device-local, 8532-8547, max 8); "nplace:<noteId>" has `at` (19761).
- Folding: cfg.recentFold, cfg.recentH (grip 19454), cfg.railFootFold; applyRailFolds 19406.

## 5. Folding the lists
- applyPanes 7575-7586: inBook=!!nbId; focused=body[data-focus=1].
  railmin = !focused && inBook && cfg.railMin!==false; secmin = !focused && (cfg.secMin===true || !inBook); listmin likewise with listMin. secPane.hidden=!inBook; sets ‹› on #railTog/#secTog; applyPaneWidths; paintEdge.
- CSS 188-204: in note view a *min pane is display:none; in other views rail/sec become 42px strips (listmin has NO strip rule). There is no list toggle button; #foldPanels 9458 = setFocus(true)+paintEdge (the existing "one tap folds all").
- Widths 7590-7649: defaults 250/180/280, min 88, max min(420, 38vw), cfg.railW/secW/listW; setPaneBox sets INLINE flex/width/max/min (beats your CSS unless collapsed); wirePaneGrip; resize 7650.
- cfg defaults 12837-12839: railMin true, secMin false, listMin false. CFG_KEYS 12879 = Object.keys(cfg): a new setting must be declared in the cfg literal or it is not loaded.
- railTog 9096 (only in a notebook), secTog 9101.
- setFocus 11321: body.dataset.focus, paintEdge, #focusBtn text, setTimeout(redrawAll,30). focusBtn 11329 sets ink.focusOverride.
- toggleEdge 22227: immerse off, setFocus(false), focusOverride=true, flip cfg.xMin, saveCfg, applyPanes, paintEdge. edgeLockKey 22241 / toggleEdgeLock 22244 (cfg.lockList/lockSec/lockRail; hold 550ms; wireEdge 22258). edgeSwipe 22281 (from x<=26) clicks #edgeTab = toggleEdge("list").
- panelsHidden 22184: focus/immerse, else offsetParent/offsetWidth of the 3 panes (a 42px strip counts as shown). paintEdge 22197: #edgeStack hidden=!state.note; .on/.pinned; body.panelsoff; buildFavBar().
- penDetected 10364-10438: if ink.hideLists (cfg.collapseOnWrite) and not already hidden: unlocked lists get xMin=true (not saved), setFocus(allFree), applyPanes, synchronously. Keep synchronous (stroke coords). Typing: cfg.collapseOnType -> setFocus(true) 9499.
- Ink inset depends on #paper width (inkInset 9654): folding/resizing lists can shift handwriting vs text unless ink pinned. A redesign that changes pane widths changes writing-area width.
- CSS widths: .rail/.sec/.list 172-174. 700-999px (1890-1909): .pane display:none, then by view: home = rail + doc; notebook = list + sec(160); note = rail + sec(140) + list(280) + doc (hidden by *min ids); trash/search/starred = list only. marks/weak/pracAll have NO rule, so their list is not shown at this width (read from CSS). <700px 1912-1927: one pane. 1000-1200: rail 210, list 275 (inline widths override). Focus/immerse overrides with ids !important 1936-1945. No global [hidden]{display:none}: a class with `display:` needs its own `[hidden]` rule.
- Fonts: .rail,.list scale by --ui-scale 1255 (.sec omitted).

## 6. Colours
- COLOURS 4196 = ["slate","yellow","green","pink","blue","orange"]; unknown -> "slate" (4206, 6537).
- SWATCH 7094: slate:var(--rule), others var(--hl-*). CSS vars: light 37/47 (#fff3bf #d3f9d8 #ffdeeb #d0ebff #ffe8cc; rule #c3cbc5), dark 70/80 (#4d4318 #1f3a25 #42212f #1c3448 #4a3319; rule #333c38). These are PALE highlighter tints: weak as cover colours. A new cover palette should map the same names (no data change) without altering --hl-* (also used for text highlight).
- Swatch builders: buildSwatches 9161 (#nbSwatches, markup 2576), buildGpSwatches 9003, buildSecSwatches 9058 (.swatches button 1864-1868). jumpNbColour 8567 substitutes JUMP_FALLBACK for slate.
- Canvas cannot take var(...) strings: resolve with getComputedStyle.

## 7. Drawing ink at another size / thumbnails
- No thumbnail code or cache exists.
- drawStroke(ctx,s) 10265: draws in page units with ctx's current transform, so `ctx.setTransform(k,0,0,k,-offX*k,-offY*k)` gives a thumbnail. Uses inkHex(s.colour) 9576 (body.dark), C.penWidth (global pressure), cfg.curves. marker = width*4 alpha .32. At tiny scale lines get faint: scale lineWidth or draw at 2x and downscale.
- stroke: {tool,colour,width,pts:[x,y,pressure,...]}. C.inkBounds(strokes) 3895 gives {minX..maxY}, C.inkDepth 3890. Page x=0 is inkInset(paper) 9654 left of the sheet's unzoomed position; sheet width pageW() 9623 = 794; page height 1500. For thumbnails, crop to bounds or x from offX=inkInset($("paper")) (when paper hidden/home, clientWidth=0 -> offX 0 unless ink.pin set: cropping by bounds is safer).
- paintPeekInk(canvasId,noteId) 20789: tied to #prevPeek/#nextPeek DOM and state.zoom; do not reuse, copy its pattern (warm -> warmInkLoad -> drawStroke). Never use makeSurface for previews (registers in ink.surfaces).
- fullInkImage() 17188 (pngBtn 17202, printBtn 17215): only the OPEN page, full scroll size, ink only.
- workStrokesOf(pageId) 21929 for "w:" sheet pages.
- Storage: C.getPageInk(noteId) 5649 = assetsFor(noteId).filter(kind==="page")[0]. assetsFor 5817 = byIndex("assets","by_note"): materialises ALL assets of that page (strokes, image/audio blob records), filters deleted. Cost = one IDB transaction + full stroke deserialise per page. Legacy boxed drawings (kind "ink") are not returned by getPageInk. C.imagesFor 5791 same cost.
- First picture: cheap way = first `data-img="ID"` in n.html (regex as warmImagesOf 11086) then C.getAsset(id) -> {blob,w,h}; object URL cache imgKept/imgKeep/imgTrim 11057-11084 (trim revokes URLs not shown in figure.imgblock after 60s once >=60 entries: thumbnail <img> would not be protected, so keep your own URL cache or draw into canvas).
- warm: warmInkPut/Load 10975-11000, warmDropAll 11002 (on sync/import; hook thumbnail cache invalidation here), warmTrim 11048 deletes all but ±3 -> do NOT use warmInkLoad to feed a whole list (it would fill warm.ink and get trimmed; use C.getPageInk into your own canvas cache). Current page's truth is noteSurface.strokes (unsaved). inkWriteBegin/End, whenInkWritten 11016-11027: wait before reading storage.
- Suggested cache key: noteId + n.lastEdited (bumpNote after every ink save, 10944; patchListRecord updates list objects) + dark + pressure. Render lazily (IntersectionObserver + idle queue, gated by handsBusy()).

## 8. Repaint frequency and scroll
- refreshLists 8375-8402: re-reads everything, indexAssets, paints notebooks(+home), sections, trash row, notes, crumbs, recent, tabs.
- refreshListsSoon 7339-7352: defers while handsBusy() 7325 (pan, glide, chip drag, drawing, pinch, pen near <2.5s, edit <1.5s, scroll <350ms, turn <450ms), max 20s, 420ms retry. Called after saves (7282).
- render 8415: full path on every hash change; repaints all lists (8500).
- lightTurn: runAfterTurn 21785 (260ms after turn) paints notes, sections, recent only.
- Other paintNotes calls: filter input 9553, sort 9469, pick mode 19501, search checkboxes 19564, chunk fold 8044, link insert 12779; paintSections also calls applyPanes.
- Scroll position: NO code saves or restores list scrollTop, and nothing scrolls the current row into view. Lists use host.textContent="" then synchronous rebuild in the same task, so the browser keeps scrollTop as long as the new content is built in that task. Anything async (await before append, or late-sized thumbnails) will clamp/jump the scroll and flicker. Rules: fixed-size thumbnail box; paint from an in-memory canvas/dataURL cache synchronously (re-append the same canvas node), fill misses later without changing layout. Also reset is implicit when switching section/notebook (browser clamps only).
- patchListRecord 7302 swaps saved records into state.notes/allNotes/starred/weak (not marks).
