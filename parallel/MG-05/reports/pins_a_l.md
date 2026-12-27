# Restyle pins: tests a-l (non-browser). Line = test line.
R=pure restyle, M=moved element, N=renamed label.

| file:line | expects | R | M | N |
|---|---|---|---|---|
| bars.mjs:46 | CSS `.fmtbar, .inktools{` newline + 4 spaces `flex-wrap:nowrap; overflow-x:auto` | BREAKS if reformatted/changed | ok | ok |
| bars.mjs:47 | `mask-image:linear-gradient(90deg,#000 calc(100% - 22px),transparent)` | BREAKS | ok | ok |
| bars.mjs:48 | `.docbar .ghost, .fmtbar .ghost, .fmtbar button, .inktools .ghost{` newline `padding:7px 9px; min-height:34px` | BREAKS (selector, size, order) | BREAKS if selector changes | ok |
| bars.mjs:49 | `.fmtbar::-webkit-scrollbar, .inktools::-webkit-scrollbar{display:none}` | BREAKS | BREAKS if selector changes | ok |
| bars.mjs:21 | id=setInkBar; handler text `cfg.showInkBar = this.checked;` + `barMin.showInkBar = false;`; docbar handler line | ok | ok (keep id) | ok |
| bars.mjs:28 | HIDEABLE_BTNS has drawBtn, immerseBtn, outlineBtn; every listed id exists in markup; applyBtnHide sets el.hidden; buildBtnHide text | ok | ok if ids kept | ok |
| bars.mjs:42 | id=btnHideList and the words "Buttons on the note bar" | ok | ok | BREAKS |
| bars.mjs:13 | barMin/barFolded/applyBars/rail-lists-folded-bars source lines | ok | ok | ok (BREAKS if bar JS rewritten) |
| b44.mjs:12 | ids railPane, secPane, listPane, railTog, secTog | ok | ok | ok |
| b44.mjs:14 | CSS `body.railmin .rail{flex:0 0 42px` | BREAKS (width 42px / selector) | BREAKS if .rail renamed | ok |
| b44.mjs:109 | `#body figure.imgblock, #pracText figure.imgblock{touch-action:pan-y}` | BREAKS if rule merged | ok | ok |
| b44.mjs:111 | `#body figure.imgblock.on, #pracText figure.imgblock.on{touch-action:none` | BREAKS if rule merged/reordered | ok | ok |
| b44.mjs:121 | CSS `.paper.prac{background:var(--ground)}` (ALREADY RED) | already red | - | - |
| backup.mjs:113 | `id="exportBtn">Save notes (no recordings)<` | ok | BREAKS if attribute added after id | BREAKS |
| backup.mjs:115 | `id="exportFullBtn">Save everything including recordings<` | ok | BREAKS if attribute added after id or icon inside | BREAKS |
| backup.mjs:117 | backupNow / exportBtn / exportFullBtn click wiring | ok | ok (keep ids) | ok |
| barrel.mjs:34 | Help table words `press: eraser on; press again: last pen`; hint "Press the side button to turn the eraser on" | ok | ok | BREAKS |
| batch90.mjs:13 | ids setLockList, setLockSec | ok | ok | ok |
| batch90.mjs:23 | print CSS `.edgestack, .edgetab, .hovernib` | BREAKS if list reordered | ok | ok |
| batch90.mjs:9 | strings: "pictures", "Typed words copied out", "Starred. It appears in Starred", `Delete " + n + " things` | ok | ok | BREAKS |
| chips.mjs:8 | `.scrolldot{display:none !important}` | BREAKS if reformatted/removed | ok | ok |
| chips.mjs:10 | ids secChip, bookChip; CSS .secchip .bookchip | ok | ok | ok |
| chips.mjs:12 | `right:40px`, `right:8px` present AND `right:96px` absent from the WHOLE file | BREAKS if chip offsets change or right:96px used anywhere | - | - |
| chips.mjs:13 | `.pagetag{display:none !important}` | BREAKS if removed | ok | ok |
| chips.mjs:19 | `.paper::-webkit-scrollbar{display:none}` | BREAKS | ok | ok |
| chips.mjs:192 | `body.lefty .secchip{right:auto; left:40px}` | BREAKS | ok | ok |
| chips.mjs:162 | paintNavChips: `bookEl.textContent = (bi+1)+"/"`, `secEl.textContent = "S" + secN`; no "All  " | ok | ok | BREAKS if chip wording changes |
| chipfade.mjs:12 | `.navchip.tuck{opacity:.42}` | BREAKS | ok | ok |
| chipfade.mjs:13 | `transition:transform .2s ease, opacity .18s ease;` | BREAKS | ok | ok |
| chipfade.mjs:23 | `.navchip.dragging{opacity:1 !important}` | BREAKS | ok | ok |
| chipfade.mjs:27 | id=insertPageBtn + `insBtn.addEventListener("click", insertPageHere)` | ok | ok | ok |
| chrometabs.mjs:17 | `function rowIcon(kind, colour)`, rowIcon("folder"/"book"), class "rowico" | ok | ok | ok |
| chrometabs.mjs:25 | ids jumpTabs, chromeTabs, chromeStrip, chromeHome, chromeNew, tabUndoBtn | ok | ok | ok |
| chrometabs.mjs:36 | chromeNew calls go({}) within 280 chars; `wrap.hidden = !!cfg.chromeTabs \|\| alive.length < 2`; strip.insertBefore(tab | ok | ok (BREAKS if tab/list painter rewritten) | ok |
| chunklist.mjs:29 | list painter: `ct.className = "chunkcount"`, "Earlier pages", `shown.forEach(paintNoteRow)`, C.chunkRuns call; id addChunkBtn | ok | ok | BREAKS for "Earlier pages" |
| chunkoffer.mjs:57 | exactly `<div class="notice" id="chunkAsk" hidden>` | BREAKS if class added | BREAKS if attributes change | ok |
| chunkoffer.mjs:59 | `id="chunkAskYes">Start a new chunk<`, `id="chunkAskNo">Keep it with the last one<` | ok | BREAKS if attrs after id | BREAKS |
| covers.mjs:73 | text "Source missing", "Relink", "Go to main", a summaries badge; negative: no "covers...S<digit>/pageTitle" on one line | ok | ok | BREAKS |
| crop.mjs:154 | no "cropdlg" / id="cropBox" anywhere | ok | ok | ok |
| crop.mjs:165 | CSS `.cropwrap{... touch-action:none` | ok unless touch-action dropped | ok | ok |
| drawers.mjs:25 | source spans paintNotes->esc, paintSections->paintTrashRow, paintNavChips->visualNoteId, counts, pageOrder: must keep function names AND their order, drawer filtering inside | ok | ok | ok (BREAKS if painters reordered/renamed) |
| drawers.mjs:63 | "Source missing", "Relink" | ok | ok | BREAKS |
| edgearrows.mjs:1 | ids edgeList/edgeSec/edgeRail; `if (stack) stack.hidden = !state.note;`; `body[data-immerse="1"]` | ok | ok | ok |
| edgelock.mjs:11 | CSS `body[data-focus="1"] #secPane`, `body[data-immerse="1"] #secPane` | BREAKS if hide selectors rewritten | BREAKS if pane id changes | ok |
| edgelock.mjs:32 | `.edgestack .edgetab.pinned` + wireEdge("edgeList"/"edgeSec"/"edgeRail") + classList pinned | BREAKS if selector changes | BREAKS if arrows leave #edgestack styling | ok |
| eraser.mjs:66 | `id="setEraser" min="8" max="60"` (attribute order) | BREAKS if attr inserted between | ok | ok |
| eraser.mjs:77 | `id="setFavSize" min="10" max="72"` | same | ok | ok |
| eraser.mjs:92 | `.favico{width:58%; height:58%` | BREAKS | ok | ok |
| eraser.mjs:80 | FAV_ICONS/FAV_ITEMS object layout (4-space keys, ico()), class="favico", stroke="currentColor", >=21 icons, every item has icon | ok | ok | ok |
| eraser.mjs:93 | order `"focus","immerse","lock"`; `immerse: "Full screen: hides every bar` help words | ok | BREAKS if default fav order changes | BREAKS |
| eraser.mjs:60 | words "turn the eraser on and off (stays on)"; "Size is in Settings" absent | ok | ok | BREAKS |
| favlock.mjs:4 | function favBarWanted body runs with only cfg, state, panelsHidden in scope | ok | ok | ok (BREAKS if it reads new names) |
| featguide.mjs:9 | FEATURE_GUIDE array, 8 group names, >=30 rows, brief<=140, more<=420; names containing lasso/hover/side button/favourite/shortcut/undo/crop | ok | ok | BREAKS if group/row names renamed |
| featguide.mjs:66 | EVERY id named in FEATURE_GUIDE exists in markup (incl mode_auto/write/type, drawBtn, focusBtn, themeBtn, dataBtn, helpBtn, gUndo, secChip, bookChip, setBtn ...) | ok | ok; BREAKS if a control is removed/merged | ok |
| featguide.mjs:17 | ids featGuideBtn, featDlg, featBody, featX, featClose; `.featrow` query | ok | ok | ok |
| fingerjoin.mjs:85 | `body.swapping #body:empty::before` + `content:none !important` | BREAKS if removed | ok | ok |
| fullscreen.mjs:16 | exactly `<div class="favbar jumpbar" id="jumpBar"`; id jumpFull; `closest("#jumpFull, #fullScrBtn")` | BREAKS if classes renamed | BREAKS if attribute order changes | ok |
| fullscreen.mjs:30 | `.favbar button[aria-pressed="true"]{` | BREAKS if selector changes | ok | ok |
| homeui.mjs:15 | `id="syncChip"` and `title="Copy now"`; ids fullScrBtn, topTabsBtn, chromeHome | ok | ok | BREAKS if title reworded |
| homeui.mjs:20 | ids homeBoard, recentHide, recentShow, railFootHide, railFootShow, recentGrip; function paintHomeBoard; `cursor:row-resize` somewhere | ok (keep row-resize) | ok | ok |
| imgin.mjs:9 | `.inklayer{` rule body (no nested brace) contains `z-index:6` | BREAKS if z-index changes | ok | ok |
| jumpnb.mjs:8 | ids jumpNb0-2, jumpOpen; source order jumpHome < jumpNb0 .. jumpNb2 < jumpOpen | ok | BREAKS if reordered | ok |
| jumpnb.mjs:25 | functions recentOpenThree, nbLetter, paintJumpNbs extractable (2-space indent) | ok | ok | ok |
| joinflaw.mjs:110 | `body.fly #body:empty::before` | BREAKS if removed | ok | ok |
| lassoflaw.mjs:84 | selector string `#imgBar, #docBar, #secChip, #bookChip, #holdMenu` in lassoOnChrome | ok | BREAKS if ids inserted/reordered in that list | ok |
| lassoflaw.mjs:76 | `.lassobar.busy{pointer-events:none}` | BREAKS | ok | ok |
| lassopop.mjs:38 | colour #2c2c2e somewhere; `.lassobar{` | BREAKS if dark colour replaced everywhere | ok | ok |
| lassopop.mjs:35 | ids lassoCopy/Cut/Paste/Delete/Style/Grip/MoreBtn/More/ToText (within 400 chars of lassoMore)/StylePop/Swatches/Thinner/Thicker/Bold/Italic/Under/Hl; class lassoico; no id=lassoColour | ok | BREAKS if lassoToText moved out of lassoMore | ok |
| lassopop.mjs:65 | id setLassoContain and option words "Only if it is completely inside" | ok | ok | BREAKS |
| ids.js:33 | every $("x") id exists, no duplicate ids, ~150 named ids present (top bar, chrome tabs, home*, rail*, pane grips, jump*, set*, chunk*, sync*) | ok | ok | ok (BREAKS if any id removed/duplicated) |

## Already red against current /home/claude/prev/index.html (not caused by redesign)
b44 (8: sec0 x2, contextmenu/mousedown/bitLatch x3, same ruling `.paper.prac`, ink depth remembered, page opens at height); backup (FORMAT 8); bars (swap no longer waits on database); batch90 (tiny lasso, find walks text nodes, page tag names section); bringin (18, feature absent); chips (one page load in flight); eraser (swap re-applies anchor, busy cleared). All other a-l non-browser files: 0 FAIL.

## No look pins (data / geometry / merge / scroll only)
audio.js, glide.js, groups.js, logic.js, check.js (only script syntax + 2 guards), anchor.py (patch script, not a test), bump.py, chipsingleflight, chipstuck, chunkcopy, chunks, coords, cropsync, fingerbank, handover, handwriting, imgscroll, imgundo (needs id imgGrip), inkfollowspad, joinorigin, lassogeom, lassopointer, layoutmath, lightturn (JS source only).

## Browser suites (not run; read by selector grep only)
lightturn/inksafe/bandink/chiprate/chipseam/bardot use ids paper, body, prevPeek*, nextPeek*, pageEnd, secChip, bookChip, favBar, favDot, favMini, zoomLabel, gUndo, #noteList .on/.noterow; chipseam/chiprate assume the chip track = paper top+28, height-56; bandink/lightturn assume sheet width 794 and `--z`. bardot expects favBar to sit at cfg.favPos (±20-30px).
