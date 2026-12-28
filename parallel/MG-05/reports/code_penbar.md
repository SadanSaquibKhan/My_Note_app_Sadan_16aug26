# Pen bar (#inkTools): code study of /home/claude/prev/index.html (read only; nothing run)

## 0. Markup and CSS
- L2352-2383 `<div class="inktools" id="inkTools" hidden>`, inside the document pane ABOVE `.pagewrap` (L2460), after fmtBar.
  Order: `span.segmented` (tool_pen, tool_pencil, tool_marker, tool_eraser, tool_lasso), lassoShapeBtn, input#customColour, rulerBtn,
  span#penPresets, select#eraseMode, span#inkColours, span#inkWidths, evenWidthBtn, inkUndo, inkRedo, select#inkInput, span.grow,
  replayBtn, inkClear, inkDone, and (appended at boot) button.barfold.
- L318-331: `.fmtbar, .inktools{flex-wrap:nowrap; overflow-x:auto; overflow-y:hidden; mask-image:linear-gradient(...)}`.
  **A pop-up placed inside .inktools is clipped and faded by the mask/overflow, even if position:fixed. Put the pop-up outside, at body level.**
- L1651-1664 `.inktools ...` descendant rules (.ghost, .danger, select, .grow): elements moved out lose these styles.
  `.swatchbtn/.widthbtn/.presetbtn` (L1665-1677, L436) and `#eraseMode` (L437), `#customColour` (L1216) are not scoped and travel.
- L1214 `body.noink .inktools{display:none !important}`; L1415 immerse hides `.inktools`; L1148 print hides it;
  L1255 `font-size:calc(13px * var(--ui-scale))`; L705 `.simplehide{display:none !important}`.
- Static tests assert this CSS text: tests/bars.mjs L46-49 (the .inktools scroll row, mask, compact buttons, hidden scrollbar);
  tests/pressure.mjs L52 (`id="evenWidthBtn"` exists); tests/ids.js (duplicate ids; lassoShapeBtn, evenWidthBtn listed). Repo tests are in /home/claude/my_note_app_sadan_16aug26/tests.

## 1. Functions
### State
- `ink` L9582: tool:"pen", colour:"ink", width, input:"penmouse", eraseMode:"all", lassoShape:"rect", ruler:false, mode:"auto", lock, hideLists, active:"note", surfaces{}.

### Build / paint
- `buildInkTools()` L11194-11228: empties and refills #inkColours (C.INK_COLOURS) and #inkWidths (C.INK_WIDTHS). Click: sets ink.colour/width;
  if tool is eraser -> "pen"; `rememberCurrentTool(); paintInkTools()`. Also re-run at L24146.
- `paintInkTools()` L11163-11192: aria-pressed on tool_* (by id), on #inkColours.children and #inkWidths.children (**direct children, via dataset.colour / dataset.w**);
  disables inkUndo/inkRedo (anyUndo/anyRedo); sets #inkInput.value; paintNib, paintPenChip, paintEvenWidth, lockBtn, mode_*, paintModeChip, paintFavBar.
  It does NOT paint: penPresets (no "active pen" state exists), eraseMode, lassoShapeBtn, rulerBtn, customColour.
- Tool clicks L11230-11241: `rememberCurrentTool(); ink.tool=t; if not lasso/eraser restoreTool(t); if (t!=="lasso") lassoClear(); if type mode setMode("auto"); paintInkTools()`.
  A second tap does nothing extra today. To detect it, test `ink.tool===t` BEFORE line 11235.
- `#eraseMode` change L11242: ink.eraseMode; C.setMeta("eraseMode"). Restored L24796. Also set by openFavPop L13995.
- `paintLassoShape()` L11251: rewrites lassoShapeBtn innerHTML/title/.on/aria/data-help.
  Hold 550ms L11264-11280 toggles cfg.lassoContain (partial/full), saveCfg, syncs #setLassoContain.
  Click L11281: toggles ink.lassoShape, setMeta("lassoShape"), and SWITCHES tool to lasso.
- `rulerBtn` L22640: toggles ink.ruler (not persisted), .on/aria. Used by rulerSnap L22633.
- `evenWidthBtn` L22645 -> `setEvenWidth(on,quiet)` L12955 (cfg.pressure="off"/pressureLast, C.setPressure, saveCfg); `paintEvenWidth()` L12971 paints button + #setEvenWidth + #setPressure; `evenWidthOn()` L12954.
- `customColour` input L22650: ink.colour=hex; eraser->pen; rememberCurrentTool; paintInkTools. Its value is never written back from ink.colour.
- `inkInput` change L11306: ink.input, setMeta("inkInput"). Settings twin #setInput L13534.
- `inkUndo` L11300 `holdRepeat($("inkUndo"), globalUndo)` (def ~L23290-23318: acts on pointerdown, repeats, swallows the click in capture). `inkRedo` L11301 click -> globalRedo.
- `inkClear` L11302: confirm(), activeSurface().clear(). `inkDone` L11317: setMode("type").
- `replayBtn` L17149 (stopReplay L17143 removes .on): replays strokes of the active surface.

### Show / hide
- `setMode(m)` L11293: ink.mode, setMeta("inkMode"), `$("inkTools").hidden = (m==="type")`, buildFavBar, updateTouchAction, paintInkTools. Boot L24831.
- `penDetected(e)` L10364-10439: on first approach of the pen (`!was`): if type mode -> setMode("auto") (+restore tool via tapErase.was), then
  **`$("inkTools").hidden = false` (L10400)**, typing off, folds side panels. A pop-up is not affected by this, but any "folded" state for the bar must survive it (use a class, not `.hidden`).
- Opening the working sheet also does `$("inkTools").hidden=false` (L11988).
- `applyBars()` L22309 (same-named function at L19024; the later declaration appears to win, same indent level): for BARS L22303 toggles body classes
  (`noink` for inkTools from cfg.showInkBar===false or barMin.showInkBar), applyBtnHide, applySimpleBars, paintBarRail, `setTimeout(redrawAll,40)`.
  Called from applyCfg L12930 (every saveCfg), setInkBar L13438-13441, immerseOut L19017-19021 (sets barMin.showInkBar=true: bar stays folded after leaving Immerse).
- `wireBarFolds()` L22486: appends `button.barfold` "–" as child of #inkTools; click sets cfg.showInkBar=false; saveCfg.
- `paintBarRail()` L22467: "Pen ▾" chip in #barRail to bring a folded bar back.
- `applySimpleBars()` L22368: toggles `.simplehide` BY ID on SIMPLE_BAR_ALL (L22343) when cfg.simpleBars!==false (the default).
  SIMPLE_BAR_DEFAULTS (L22327-22342) include tool_*, lassoShapeBtn, evenWidthBtn, inkColours, inkWidths, inkUndo, inkRedo.
  **NOT in defaults, so hidden in Simple mode: rulerBtn, customColour, eraseMode, inkInput, replayBtn, inkClear, inkDone.**
  They stay hidden after being moved into a pop-up. penPresets is in neither list (always shown).
  cfg.simpleBarIds = user's own list; Settings picker L22420.
- `applyBtnHide()` L22433: HIDEABLE_BTNS are note-bar only; nothing in #inkTools.
- Eraser from pen button: `eraserOn` L17665 / `eraserOff` L17686 set ink.tool, may convert the stroke in progress, call paintInkTools. `applyPenButton` L15905 (document-level listeners L15966), also active while hovering over a bar.
- Double-tap eraser: L10061-10083, `tapErase` L15715.
- Help text: `applyFeatHelp()` L13258 sets data-help by id (FEATURE_GUIDE L13138-13162); works wherever the element is.

## 2. Pens and per-tool memory
- `var presets` L13611-13616: 4 entries `{tool, colour, width}`: pen ink medium, pen blue fine, pencil ink medium, marker amber broad. Widths are C.INK_WIDTHS[C.W_*]; colour is a token or raw hex.
- Stored in IndexedDB meta `"presets"`; loaded L24787 (then buildPresets). Not in cfg.
- `buildPresets()` L14426-14451: fills #penPresets with `button.presetbtn[data-i]` holding an `<i>` bar (colour=inkHex, height=max(3,width*1.6 or 2.2 marker), opacity .45 marker / .7 pencil).
  Tap L14439: `ink.tool/colour/width = p; paintInkTools()` only: no rememberCurrentTool, no lassoClear, no setMode.
  Replace = `contextmenu` event (long press) L14443: current tool/colour/width (eraser/lasso saved as "pen"), setMeta("presets"), buildPresets. No add/remove; count = length of the array (4). buildPresets replaces the buttons, so never hold a reference to one.
- `toolMem` L23325-23335: `{pen:{colour,width}, pencil:{..}, marker:{..}}`, meta "toolMem", loaded L24790. `rememberCurrentTool()` (only these 3 tools), `restoreTool(t)`. Eraser/lasso keep the previous colour/width.
- Other meta: eraseMode, lassoShape, inkInput, inkMode, inkLock. cfg: showInkBar, simpleBars, simpleBarIds, pressure, pressureLast, eraserSize (ER_MIN 8, ER_MAX 60, L13929), lassoContain, penAway.

## 3. Favourites bar
- Markup #favBar L3165, #favDot L3170, `div.holdmenu.favpop#favPop` L3189 (body level). CSS L869-942, L962-963 (z: favbar 76, holdmenu/favpop 80/81).
- `FAV_PENS` L13626, `FAV_ICONS` L13647 (SVG via ico(), L13642; pen, pencil, marker, eraser, lasso, lassobox, ruler, undo, redo... reusable for the new bar), `FAV_ITEMS` L13671 (ink:true tools; run() ones call `.click()` on lassoShapeBtn/rulerBtn etc).
- `favBarWanted()` L13766: cfg.favBar, a note open in note view, panels hidden or locked.
- `buildFavBar()` L13772: rebuilds buttons from cfg.favTools (keeps favGrip/favMini/favEdit). Tool button: if already active `openFavPop(b,key)`, else `$("tool_"+key).click()` (L13835-13841). Coloured pen: second tap -> openFavPop(b, tool).
- `paintFavBar()` L13915 (from paintInkTools).
- Drag: `favDrag` L14100-14132 (#favGrip pointer capture; document move/up; shared with jumpBar), saves cfg.favPos; `favClamp` L13744, `placeFavBar` L13751; resize L14133. Dot: `bindDotDrag` L14145; minimise cfg.favMin; cfg.favSize (--fav-size).
- `openFavPop(btn, tool)` L13937-14091: `m.innerHTML=""`, builds fresh copies (not the bar's ids):
  eraser: 3 mode buttons, size −/+ (cfg.eraserSize, step 4, syncs #setEraser/#eraserOut), "Erase all handwriting" (activeSurface().clear(), no confirm, undoable);
  pen/pencil/marker: C.INK_COLOURS swatches, width dots, "even thickness" checkbox (setEvenWidth);
  lasso: only a sentence "use the Box / Free button in the ink bar" (L14079-14084).
  Position L14086-14090: RIGHT of the button (r.right+8, r.top), clamped to window. No custom colour, no ruler, no lasso shape.
- Close: `closeFavPop` L14092; capture pointerdown outside `#favPop, #favBar` L14093-14097.
- **Reuse: yes as a shell and for colour/width/eraser, but with changes:**
  1. `innerHTML=""` would DESTROY any real element (customColour, rulerBtn, inkColours...) moved into #favPop. Use a second container (e.g. #penPop) holding the real elements, shown/hidden, or have openFavPop detach them first.
  2. Add the pen-bar opener to the outside-close exclusion (L14095), else pointerdown closes it just before the click reopens it (no toggle).
  3. Position below (or above) the button, not to its right.
  4. It re-calls itself with `btn`; if btn was removed by a rebuild, getBoundingClientRect is all zeros and the pop-up jumps to the corner.
  5. Does not close on setMode, immerse, folding, sheet close, scroll or resize: add that.

## 4. Height changes and floating
- `watchPageBoxes()` L21557-21583: ResizeObserver on #paper + peek pages. A HEIGHT-only change -> redrawAll + repaintPeekInkIfStale (ignored during pinch). A width change -> refitZoom (which waits while body.drawing, L11595).
- `S.ctx()` L9781-9807: canvas is sized/placed from the scroller's offsetTop/Height; resizing clears it; ResizeObserver redraws.
- `S.toPage(e)` L9770: uses the live `scroller.getBoundingClientRect().top`. **If the bar (in flow) changes height or disappears during a stroke, #paper moves and the following points jump by that many px** (stroke begun L9873-9927, extended L9929-9998, pushed live into S.strokes). Nothing in setMode/applyBars guards body.drawing.
  Today the bar appears at pen approach (penDetected, L10469 runs before S.begin), so the first point is measured after layout.
  Also: in flow, any height change moves the writing under the nib (no scroll compensation; watchPad L21485 only covers the previous-page band).
- A floating (position:fixed) bar causes no reflow: page, canvas and strokes are unaffected. But:
  - `usablePageViewport()` L20655 subtracts only #sstrip and #pracSheet, so a floating bar just covers page.
  - Pen-down on the bar does not draw (handlers are on the scroller); a stroke already begun continues under it (setPointerCapture L10478). The nib hovering over it does not call penDetected.
  - It needs touch-action:none on the drag grip, re-clamping on resize (like placeFavBar), and `.hidden`/noink/immerse/print handling (the classes are on `.inktools`).
  - `lassoOnChrome` L14714-14717 lists #inkTools and #favBar but **not #favPop**: add the new pop-up's id, or a tap inside it drops the lasso selection (on pointerup, L14737).

## 5. Working sheet
- #pracSheet L2529-2562 has NO bar of its own: the same #inkTools serves it. `ink.active="practice"` L11984, bar unhidden L11988, paintInkTools L11993, back to "note" L12011/L12028, turn page L12294.
- Undo/redo/clear/replay/erase-all act on activeSurface() L11161.
- Sheet is position:fixed; bottom; z-index 40 (L1537-1543); "full" = calc(100vh - 46px) (L1566) so it can cover the in-flow bar; a floating bar must sit above 40 and can then cover the sheet's header (L2531).
- mayDraw L10334 refuses strokes while pracSurface.loading. sheetHeightFor L11765 / grip L22107 use usablePageViewport, so bar height changes #paper and the resolved sheet height.

## Not checked
No browser run; whether meta keys (presets, toolMem) sync between devices; duplicate applyBars scope confirmed only by indentation.
