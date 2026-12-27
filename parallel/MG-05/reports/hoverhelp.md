# Hover help inventory (/home/claude/prev/index.html)

## How the text is chosen and shown

- `helpHost(el)` L17423: nearest `button, [role=button], select, .chip, .penchip, #buildTag, #saveState, .navchip, summary, label.check`. Text/range/colour inputs, spans such as `.filechip` and `.pracpin`, grips and crop handles get nothing.
- `helpTextFor(el)` L17386-17397: walks from the host up to body; at each level `title`, else `data-help`, else `HELP_BY_ID[id]`, else `aria-label` (length > 1). **title wins over data-help** (the comment at L17383 says the opposite). An own-textless button inherits an ancestor container's aria-label.
- `HELP_BY_ID` built by `rebuildHelpIndex()` L13249 from `FEATURE_GUIDE` L13120. `applyFeatHelp()` L13258 is defined but never called.
- `pointermove` L17426: ignores touch; hides if a button is down or nib is on glass; off if `cfg.penHelp === false`. Delay 550 ms pen, 800 ms mouse (L17443). The Settings text L2882 says "two seconds".
- On showing, `title` is moved into `data-help` (L17441), overwriting any longer data-help, so the second hover reads the title text too.
- `showPenHelp` L17398 fills `#penTip` (L3195), above the control, else below. CSS L902 and L2057 (max-width min(260px,78vw)).
- Stays until: nib leaves that control, pointerdown, click, button pressed, pointer leaves window, or window blur (`hidePenHelp` L17410). No time limit.
- From code reading, not tested: all dialogs open with `showModal()` (top layer), while `#penTip` is a body child with z-index 82, so tips for controls inside dialogs are likely hidden behind the dialog.

## Table

| id / selector | line | words on it | current help (NONE = nothing) | source | proposed label |
|---|---|---|---|---|---|
| `#chromeHome` | 2067 | ⌂ | Home — folders and notebooks | title | Home |
| `#chromeNew` | 2069 | + | Open another notebook | title | Open notebook |
| `#tabUndoBtn` | 2073 | Undo | NONE | none | Undo |
| `#backBtn` | 2077 | ← | Back | aria-label | Back |
| `#navBack` | 2082 | ‹ | Back | aria-label | Back |
| `#navFwd` | 2083 | › | Forward | aria-label | Forward |
| `#modeChip` | 2085 | AUTO | NONE | none | Current mode |
| `#penChip` | 2086 | (icon/empty) | <tool> · <colour> | script L19402 title | Current pen |
| `#helpBtn` | 2087 | ? | Keyboard shortcuts | title | Keyboard shortcuts |
| `#buildTag` | 2088 | (icon/empty) | This is build N. Tell me this number when something goes wrong. | script L19040 data-help | App version |
| `#saveState` | 2089 | ready | NONE | none | Saved status |
| `#syncChip` | 2090 | Sync | <status> Tap to copy now. / Turn on copy: paste the password in Settings. | script L24285-24289 title | Sync now |
| `#fullScrBtn` | 2091 | Full | Full screen this window. Long-press to lock (auto full screen when you write). | script L8867 title | Full screen |
| `#topTabsBtn` | 2092 | Tabs | Show or hide notebook tabs | title | Notebook tabs |
| `#themeBtn` | 2093 | Dark | Dark or light paper | title | Dark or light |
| `#captureBtn` | 2094 | Quick | New scratch note in Inbox | title | Quick note |
| `#switchBtn` | 2095 | Jump | Jump to any note (Ctrl+K) | title | Find a page |
| `#setBtn` | 2096 | Settings | Settings | title | Settings |
| `#dataBtn` | 2097 | Data | Backup, restore and storage | title | Backup |
| `#backupNow` | 2103 | Save backup | NONE | none | Save backup |
| `#backupLater` | 2104 | Later | NONE | none | Remind me later |
| `#chunkAskYes` | 2108 | Start a new chunk | NONE | none | Start new chunk |
| `#chunkAskNo` | 2109 | Keep it with the last one | NONE | none | Keep in same chunk |
| `#noticeOk` | 2113 | OK | NONE | none | OK |
| `#blockRetry` | 2126 | Try again | NONE | none | Try again |
| `#blockReload` | 2127 | Reload the page | NONE | none | Reload app |
| `#edgeTab` | 2133 | › | Show the panels | aria-label | Show lists |
| `#edgeList` | 2135 | › | Pages — hold to keep open while writing | title | Page list |
| `#edgeSec` | 2136 | › | Sections — hold to keep open while writing | title | Section list |
| `#edgeRail` | 2137 | › | Notebooks — hold to keep open while writing | title | Notebook list |
| `#railTog` | 2145 | ‹ | Show or hide notebooks | title | Hide or show notebooks |
| `#addGroup` | 2147 | Folder | New folder | title | New folder |
| `#addNotebook` | 2148 | + | New notebook | title | New notebook |
| `#searchBox` | 2151 | (icon/empty) | NONE | input type text: never a hover target | Search all notes |
| `#recentHide` | 2159 | − | Hide recently opened | title | Hide recent |
| `#recentShow` | 2163 | Recent | Show recently opened | title | Show recent |
| `#railFootHide` | 2167 | − | Hide weak topics and the other lists | title | Hide extra lists |
| `#weakRow` | 2169 | ⚠ Weak topics 0 | Notebooks | aria-label of parent #railPane | Weak topics |
| `#pracAllRow` | 2174 | ✎ All rough working 0 | Notebooks | aria-label of parent #railPane | All working sheets |
| `#marksRow` | 2179 | ⚑ Bookmarks 0 | Notebooks | aria-label of parent #railPane | Bookmarks |
| `#starredRow` | 2184 | ★ Starred 0 | Notebooks | aria-label of parent #railPane | Starred pages |
| `#trashRow` | 2189 | Recently deleted 0 | Notebooks | aria-label of parent #railPane | Recently deleted |
| `#railFootShow` | 2196 | Lists | Show weak topics and the other lists | title | Show extra lists |
| `#secTog` | 2203 | ‹ | Show or hide sections | title | Hide or show sections |
| `#fixNamesBtn` | 2205 | S#P# | Renumber pages to S1P1, S1P2… in this order | title | Renumber pages |
| `#addSectionBtn` | 2206 | + | New section | title | New section |
| `#nbTabMenu` | 2215 | ▾ | All open notebooks | title | Open notebooks |
| `#foldPanels` | 2220 | ⇤ | Fold the panels away | title | Hide lists |
| `#editNotebook` | 2221 | Edit | Rename, recolour or delete this notebook | title | Edit notebook |
| `#pickBtn` | 2222 | Select | Select several notes | title | Select pages |
| `#insertPageBtn` | 2223 | Insert | Insert a page after the open one and renumber the rest | title | Insert page after |
| `#addChunkBtn` | 2224 | Chunk | Start a new chunk at the open page. Pages written after it join the same one. | title | Start new chunk |
| `#addNote` | 2225 | + | New note | title | New page |
| `#filter` | 2228 | (icon/empty) | NONE | input type text: never a hover target | Search this notebook |
| `#sortSel` | 2229 | Last edited Date made Title | Sort notes | aria-label | Sort pages |
| `#pickStar` | 2237 | Star | Notes | aria-label of parent #listPane | Star selected |
| `#pickMove` | 2238 | Move | Notes | aria-label of parent #listPane | Move selected |
| `#pickDelete` | 2239 | Delete | Notes | aria-label of parent #listPane | Delete selected |
| `#pickCancel` | 2240 | Done | Notes | aria-label of parent #listPane | Done selecting |
| `label.check:has(#searchPractice)` | 2243 | (icon/empty) | Notes | aria-label of parent #listPane | Include working sheets |
| `label.check:has(#fltStar)` | 2244 | (icon/empty) | Notes | aria-label of parent #listPane | Starred only |
| `label.check:has(#fltInk)` | 2245 | (icon/empty) | Notes | aria-label of parent #listPane | With handwriting only |
| `label.check:has(#fltHere)` | 2246 | (icon/empty) | Notes | aria-label of parent #listPane | This notebook only |
| `#trashFind` | 2249 | (icon/empty) | NONE | input type text: never a hover target | Search deleted |
| `#emptyTrash` | 2251 | Empty | Notes | aria-label of parent #listPane | Empty trash |
| `#homeAll` | 2261 | All folders | Note | aria-label of parent #docPane | All folders |
| `#homeAddGroup` | 2263 | Folder | Note | aria-label of parent #docPane | New folder |
| `#homeAddNb` | 2264 | Notebook | Note | aria-label of parent #docPane | New notebook |
| `#noteTitle` | 2276 | (icon/empty) | NONE | input type text: never a hover target | Page title |
| `#gUndo` | 2278 | ↶ | Undo — hold to keep undoing (Ctrl+Z) | title | Undo |
| `#gRedo` | 2279 | ↷ | Redo — jumps to the exact spot of that change (Ctrl+Y) | title | Redo |
| `#starBtn` | 2281 | ☆ Star | Star this page | title | Star page |
| `#markBtn` | 2282 | ⚑ Bookmark | Bookmark this page and name the topic that starts here | title | Bookmark page |
| `#pracBtn` | 2283 | Practice | Working area for this page (rough work, derivations) | title | Working sheet |
| `#sumBtn` | 2284 | Sum up | Short notes for this page | title | Short note |
| `#srcBadge` | 2285 | (icon/empty) | Back to <page> / Written about this page. Tap to open. | script L18227-18248 title | Linked notes |
| `#mode_auto` | 2287 | Auto | Pen writes, finger works the text | title | Pen and finger |
| `#mode_write` | 2288 | Write | Everything draws | title | Draw with anything |
| `#mode_type` | 2289 | Type | Nothing draws | title | Typing only |
| `#drawBtn` | 2291 | Draw | Toggle write mode | title | Draw on/off |
| `#lockBtn` | 2292 | Lock | Lock zoom; two fingers to move the page | title | Zoom lock |
| `#focusBtn` | 2293 | Focus | Hide the side panels | title | Lists |
| `#jumpTop` | 2294 | ↑ | Top of the note | title | Go to top |
| `#jumpBottom` | 2295 | ↓ | Bottom of the note | title | Go to bottom |
| `#outlineBtn` | 2296 | Outline | Headings and backlinks | title | Headings list |
| `#recBtn` | 2297 | Record | Record, pinned to what you write | title | Record audio |
| `#immerseBtn` | 2298 | Immerse | Hide the bars: the whole screen for the page | title | Hide everything |
| `#zoomOut` | 2300 | − | Zoom out | aria-label | Zoom out |
| `#zoomLabel` | 2301 | 100% | Reset zoom | title | Reset zoom |
| `#zoomIn` | 2302 | + | Zoom in | aria-label | Zoom in |
| `#simpleBarBtn` | 2304 | Simple | Short toolbars. Tap for every button. / Every button. Tap for the short toolbars. | script L22382 title | Fewer or more buttons |
| `#pinBtn` | 2305 | Pin | Pin to top of the notebook | title | Pin page |
| `#textUndo` | 2310 | ↶ | Undo — jumps to the exact spot of that change (Ctrl+Z) | title | Undo |
| `#textRedo` | 2311 | ↷ | Redo — jumps to the exact spot of that change (Ctrl+Y) | title | Redo |
| `#fmtBold` | 2314 | B | The B I U buttons. You can also type **bold** or *italic*. | guide | Bold |
| `#fmtItalic` | 2315 | I | Note | aria-label of parent #docPane | Italic |
| `#fmtUnder` | 2316 | U | Note | aria-label of parent #docPane | Underline |
| `#fmtStrike` | 2317 | S | Note | aria-label of parent #docPane | Strike through |
| `#fmtSup` | 2318 | x² | Superscript | title | Raised text |
| `#fmtSub` | 2319 | x₂ | Subscript | title | Lowered text |
| `#fmtH1` | 2322 | H1 | H1, H2, H3, or Body. | guide | Big heading |
| `#fmtH2` | 2323 | H2 | Note | aria-label of parent #docPane | Medium heading |
| `#fmtH3` | 2324 | H3 | Note | aria-label of parent #docPane | Small heading |
| `#fmtBody` | 2325 | Body | Note | aria-label of parent #docPane | Normal text |
| `#fmtUl` | 2328 | • | Bullets, numbers, or a tick box. | guide | Bullet list |
| `#fmtOl` | 2329 | 1. | Note | aria-label of parent #docPane | Numbered list |
| `#fmtTodo` | 2330 | ☐ | Note | aria-label of parent #docPane | Tick list |
| `#mathBtn` | 2334 | ∫ TeX | LaTeX maths | title | Maths equation |
| `#calloutBtn` | 2335 | Callout | Note | aria-label of parent #docPane | Highlight box |
| `#codeBtn` | 2336 | Code | Note | aria-label of parent #docPane | Code block |
| `#linkBtn` | 2337 | Link | Note | aria-label of parent #docPane | Add link |
| `#tagBtn` | 2338 | Tags | Note | aria-label of parent #docPane | Tags |
| `#findBtn` | 2339 | Find | Search this page, or swap a word everywhere on it. | guide | Find and replace |
| `#imgBtn` | 2340 | Image | Insert a picture | title | Add picture |
| `#camBtn` | 2341 | Camera | Take a photo | title | Take photo |
| `#fileBtn` | 2342 | Attach | Attach a PDF or any file | title | Attach file |
| `#pdfPagesBtn` | 2343 | PDF→pages | Bring a PDF in as pages you can write on | title | Import PDF pages |
| `#quoteBtn` | 2344 | “” | Note | aria-label of parent #docPane | Quote |
| `#ruleBtn` | 2345 | — | Note | aria-label of parent #docPane | Divider line |
| `#foldBtn` | 2346 | ▾ | Collapsible section | title | Folding section |
| `#mdBtn` | 2347 | .md | Export as Markdown | title | Save as Markdown |
| `#pngBtn` | 2348 | .png | Handwriting as a picture | title | Save handwriting image |
| `#printBtn` | 2349 | PDF | Print or save as PDF | title | Print or PDF |
| `#fmtClear` | 2350 | Clear | Note | aria-label of parent #docPane | Remove formatting |
| `#tool_pen` | 2354 | Pen | The usual ink. Pressure can change the thickness. | guide | Pen |
| `#tool_pencil` | 2355 | Pencil | A drier, grainy stroke. | guide | Pencil |
| `#tool_marker` | 2356 | Marker | A wide, see-through highlighter. | guide | Highlighter |
| `#tool_eraser` | 2357 | Eraser | Lifts ink. Choose what it lifts. | guide | Eraser |
| `#tool_lasso` | 2358 | Lasso | Draw around writing or pictures to move, copy, or restyle them. | guide | Select (lasso) |
| `#lassoShapeBtn` | 2360 | ◻ Box | Lasso shape: drag a box. Tap for freehand. Hold to switch: catch a piece, or only what is fully inside. | script L11256 title | Lasso shape |
| `#customColour` | 2361 | (icon/empty) | NONE | input type color: never a hover target | Custom colour |
| `#rulerBtn` | 2362 | Ruler | Keep the stroke straight | title | Straight line |
| `#eraseMode` | 2364 | Erase anything Marker only Area erase | What the eraser lifts | aria-label | Eraser type |
| `#evenWidthBtn` | 2371 | Even | Keep the same thickness no matter how hard you press | title | Even thickness |
| `#inkUndo` | 2372 | Undo | Note | aria-label of parent #docPane | Undo |
| `#inkRedo` | 2373 | Redo | Note | aria-label of parent #docPane | Redo |
| `#inkInput` | 2374 | Pen + mouse Pen only Any input | What can draw | aria-label | What can draw |
| `#replayBtn` | 2380 | Replay | Watch it redraw in order | title | Replay writing |
| `#inkClear` | 2381 | Rub out all | Note | aria-label of parent #docPane | Erase all writing |
| `#inkDone` | 2382 | Done | Note | aria-label of parent #docPane | Close pen tools |
| `#findWhat` | 2385 | (icon/empty) | NONE | input type text: never a hover target | Word to find |
| `#findWith` | 2386 | (icon/empty) | NONE | input type text: never a hover target | Replace with |
| `#findPrev` | 2387 | ‹ | Previous match | title | Previous match |
| `#findNext` | 2388 | › | Next match | title | Next match |
| `#findGo` | 2389 | Replace | Note | aria-label of parent #docPane | Replace |
| `#findAll` | 2390 | All | Note | aria-label of parent #docPane | Replace all |
| `#findClose` | 2392 | Close | Note | aria-label of parent #docPane | Close find |
| `#lassoCut` | 2397 | ✂ | Cut | title | Cut |
| `#lassoCopy` | 2398 | ⎘ | Copy | title | Copy |
| `#lassoPaste` | 2399 | 📋 | Paste | title | Paste |
| `#lassoDelete` | 2400 | ✕ | Delete | title | Delete |
| `#lassoStyle` | 2401 | Aa | Style | title | Change style |
| `#lassoMoreBtn` | 2402 | ⋮ | More | title | More options |
| `#lassoToText` | 2404 | Convert to text | Handwriting to typed words | title | Writing to text |
| `#lassoSmaller` | 2405 | − | Smaller | title | Make smaller |
| `#lassoBigger` | 2406 | + | Bigger | title | Make bigger |
| `#lassoPromote` | 2407 | To note | Copy into the clean note | title | Copy to note |
| `#lassoDone` | 2408 | Done | Note | aria-label of parent #docPane | Done |
| `#lassoThinner` | 2415 | Thinner | Thinner | title | Thinner line |
| `#lassoThicker` | 2416 | Thicker | Thicker | title | Thicker line |
| `#lassoBold` | 2420 | B | Bold | title | Bold |
| `#lassoItalic` | 2421 | I | Italic | title | Italic |
| `#lassoUnder` | 2422 | U | Underline | title | Underline |
| `#lassoHl` | 2423 | Highlight | Highlight | title | Highlight |
| `#audioStop` | 2430 | Stop | Note | aria-label of parent #docPane | Stop recording |
| `#playBack10` | 2433 | ↶10 | Back 10s | title | Back 10 seconds |
| `#playPause` | 2434 | ▶ | Note | aria-label of parent #docPane | Play or pause |
| `#playFwd10` | 2435 | 10↷ | Forward 10s | title | Forward 10 seconds |
| `#playSpeed` | 2436 | 1× | Playback speed | title | Play speed |
| `#playPos` | 2437 | (icon/empty) | NONE | input type range: never a hover target | Position in recording |
| `#playDelete` | 2439 | Delete | Note | aria-label of parent #docPane | Delete recording |
| `#imgSmaller` | 2444 | − | Note | aria-label of parent #docPane | Smaller picture |
| `#imgBigger` | 2445 | + | Note | aria-label of parent #docPane | Bigger picture |
| `#imgLeft` | 2446 | ⇤ | Align left | title | Align left |
| `#imgCentre` | 2447 | ↔ | Centre | title | Centre picture |
| `#imgRight` | 2448 | ⇥ | Align right | title | Align right |
| `#imgAlt` | 2449 | Alt | Describe the picture | title | Describe picture |
| `#imgCaption` | 2450 | Caption | Note | aria-label of parent #docPane | Add caption |
| `#imgCrop` | 2451 | Crop | Crop this picture | title | Crop picture |
| `#imgUncrop` | 2452 | Uncrop | Put back the whole picture | title | Undo crop |
| `#imgMove` | 2453 | Move | Move this picture somewhere else in the page | title | Move picture |
| `#imgLock` | 2454 | Lock | Lock so it cannot be moved or resized by accident | title | Lock picture |
| `#imgRemove` | 2455 | Remove | Note | aria-label of parent #docPane | Remove picture |
| `#imgDone` | 2456 | Done | Note | aria-label of parent #docPane | Done |
| `#dupNoteBtn` | 2508 | Duplicate | Note | aria-label of parent #docPane | Copy this page |
| `#moveNoteBtn` | 2509 | Move | Note | aria-label of parent #docPane | Move page |
| `#deleteNoteBtn` | 2510 | Delete | Note | aria-label of parent #docPane | Delete page |
| `#sstripOpen` | 2522 | Open | Open this short note to write in it | title | Open short note |
| `#sstripMore` | 2523 | More | Show more of it | title | Show more |
| `#sstripHide` | 2524 | Hide | Put it away | title | Hide short note |
| `#pracPrev` | 2535 | ‹ | Previous page | aria-label | Previous sheet |
| `#pracNext` | 2537 | › | Next page | aria-label | Next sheet |
| `#pracAdd` | 2538 | + Page | Practice space | aria-label of parent #pracSheet | New sheet |
| `#pracDup` | 2539 | Copy | Copy this page | title | Copy sheet |
| `#pracFold` | 2541 | ▾ | Fold this header away | title | Hide header |
| `#snap_strip` | 2542 | Strip | A readable strip | title | Small view |
| `#snap_half` | 2543 | Half | Practice space | aria-label of parent #pracSheet | Half screen |
| `#snap_full` | 2544 | Full | Practice space | aria-label of parent #pracSheet | Full view |
| `#pracClose` | 2546 | Close | Practice space | aria-label of parent #pracSheet | Close sheet |
| `#pracPeekAdd` | 2556 | + Add a page here | Practice space | aria-label of parent #pracSheet | Add page here |
| `#nbName` | 2572 | (icon/empty) | NONE | input type text: never a hover target ; inside dialog nbDlg | Subject name |
| `#nbGroup` | 2580 | (icon/empty) | NONE | none ; inside dialog nbDlg | Choose folder |
| `#nbDelete` | 2584 | Delete | NONE | none ; inside dialog nbDlg | Delete notebook |
| `#nbDuplicate` | 2585 | Duplicate | NONE | none ; inside dialog nbDlg | Copy notebook |
| `#nbCancel` | 2587 | Cancel | NONE | none ; inside dialog nbDlg | Cancel |
| `#nbSave` | 2588 | Save | NONE | none ; inside dialog nbDlg | Save |
| `#gpName` | 2599 | (icon/empty) | NONE | input type text: never a hover target ; inside dialog gpDlg | Folder name |
| `#gpParent` | 2607 | (icon/empty) | NONE | none ; inside dialog gpDlg | Inside which folder |
| `#gpDelete` | 2613 | Delete | NONE | none ; inside dialog gpDlg | Delete folder |
| `#gpCancel` | 2615 | Cancel | NONE | none ; inside dialog gpDlg | Cancel |
| `#gpSave` | 2616 | Save | NONE | none ; inside dialog gpDlg | Save |
| `#secName` | 2627 | (icon/empty) | NONE | input type text: never a hover target ; inside dialog secDlg | Section name |
| `#secDelete` | 2638 | Delete | NONE | none ; inside dialog secDlg | Delete section |
| `#secCancel` | 2640 | Cancel | NONE | none ; inside dialog secDlg | Cancel |
| `#secSave` | 2641 | Save | NONE | none ; inside dialog secDlg | Save |
| `#moveNew` | 2653 | New notebook… | NONE | none ; inside dialog moveDlg | Move to new notebook |
| `#moveCancel` | 2654 | Cancel | NONE | none ; inside dialog moveDlg | Cancel |
| `#linkLabel` | 2665 | (icon/empty) | NONE | input type text: never a hover target ; inside dialog linkDlg | Link words |
| `#linkFind` | 2669 | (icon/empty) | NONE | input type text: never a hover target ; inside dialog linkDlg | Find link target |
| `#linkCancel` | 2675 | Cancel | NONE | none ; inside dialog linkDlg | Cancel |
| `#setX` | 2682 | × | Close settings | aria-label ; inside dialog setDlg | Close settings |
| `#setSimple` | 2689 | Simple | NONE | none ; inside dialog setDlg | Fewer settings |
| `#setAll` | 2690 | All | NONE | none ; inside dialog setDlg | All settings |
| `#featGuideBtn` | 2692 | What can I do here? | This list. Tap any row for more. | guide ; inside dialog setDlg | Feature guide |
| `#setDlg summary:nth "While writing"` | 2696 | While writing | NONE | none ; inside dialog setDlg | While writing |
| `label.check:has(#setCollapseWrite)` | 2698 | (icon/empty) | NONE | none ; inside dialog setDlg | Hide lists on writing |
| `label.check:has(#setLockList)` | 2699 | (icon/empty) | NONE | none ; inside dialog setDlg | Keep page list |
| `label.check:has(#setLockSec)` | 2700 | (icon/empty) | NONE | none ; inside dialog setDlg | Keep section list |
| `label.check:has(#setLockRail)` | 2701 | (icon/empty) | NONE | none ; inside dialog setDlg | Keep notebook list |
| `label.check:has(#setCollapseType)` | 2702 | (icon/empty) | NONE | none ; inside dialog setDlg | Hide lists on typing |
| `#setShapeMode` | 2704 | When I rest the nib at the end of the stroke Alway | NONE | none ; inside dialog setDlg | Tidy shapes |
| `label.check:has(#setHover)` | 2712 | (icon/empty) | NONE | none ; inside dialog setDlg | Show pen position |
| `label.check:has(#setAutoScroll)` | 2713 | (icon/empty) | NONE | none ; inside dialog setDlg | Auto scroll |
| `label.check:has(#setTapGrow)` | 2714 | (icon/empty) | NONE | none ; inside dialog setDlg | Double-tap longer page |
| `label.check:has(#setInkPin)` | 2718 | (icon/empty) | NONE | none ; inside dialog setDlg | Fix writing to paper |
| `#inkPinLeft` | 2727 | ← Left | Move all handwriting left | title ; inside dialog setDlg | Writing left |
| `#inkPinRight` | 2728 | Right → | Move all handwriting right | title ; inside dialog setDlg | Writing right |
| `label.check:has(#setPinch)` | 2730 | (icon/empty) | NONE | none ; inside dialog setDlg | Pinch to zoom |
| `label.check:has(#setPageFlow)` | 2731 | (icon/empty) | NONE | none ; inside dialog setDlg | Scroll to next page |
| `label.check:has(#setHints)` | 2732 | (icon/empty) | NONE | none ; inside dialog setDlg | Short messages |
| `label.check:has(#setKeepFoot)` | 2733 | (icon/empty) | NONE | none ; inside dialog setDlg | Keep footer |
| `label.check:has(#setWake)` | 2734 | (icon/empty) | NONE | none ; inside dialog setDlg | Keep screen on |
| `#setRecKbps` | 2736 | Smallest — about 11 MB an hour Small and clear — a | NONE | none ; inside dialog setDlg | Recording file size |
| `label.check:has(#setTapType)` | 2744 | (icon/empty) | NONE | none ; inside dialog setDlg | Tap to type |
| `label.check:has(#setDblType)` | 2745 | (icon/empty) | NONE | none ; inside dialog setDlg | Double-tap keyboard |
| `label.check:has(#setSpell)` | 2746 | (icon/empty) | NONE | none ; inside dialog setDlg | Spell check |
| `label.check:has(#setSymbols)` | 2747 | (icon/empty) | NONE | none ; inside dialog setDlg | Typing shortcuts |
| `label.check:has(#setMarkdown)` | 2748 | (icon/empty) | NONE | none ; inside dialog setDlg | Markdown typing |
| `label.check:has(#setSmart)` | 2749 | (icon/empty) | NONE | none ; inside dialog setDlg | Curly quotes |
| `label.check:has(#setLeft)` | 2750 | (icon/empty) | NONE | none ; inside dialog setDlg | Left-handed |
| `#setLassoContain` | 2752 | Still select it Only if it is completely inside | NONE | none ; inside dialog setDlg | Lasso partial select |
| `#setDlg summary:nth "Pen and eraser"` | 2760 | Pen and eraser | NONE | none ; inside dialog setDlg | Pen and eraser |
| `label.check:has(#setEvenWidth)` | 2762 | (icon/empty) | NONE | none ; inside dialog setDlg | Even thickness |
| `#setPressure` | 2767 | Always the same (no pressure) A little Normal A lo | NONE | none ; inside dialog setDlg | Pressure effect |
| `#setEraser` | 2776 | (icon/empty) | NONE | input type range: never a hover target ; inside dialog setDlg | Eraser size |
| `label.check:has(#setHoldErase)` | 2781 | (icon/empty) | NONE | none ; inside dialog setDlg | Hold to erase |
| `#setHoldEraseMs` | 2783 | (icon/empty) | NONE | input type range: never a hover target ; inside dialog setDlg | Hold time |
| `label.check:has(#setSpringErase)` | 2784 | (icon/empty) | NONE | none ; inside dialog setDlg | Lift to resume pen |
| `label.check:has(#setTapErase)` | 2788 | (icon/empty) | NONE | none ; inside dialog setDlg | Double-tap eraser |
| `label.check:has(#setPenBtnErase)` | 2789 | (icon/empty) | NONE | none ; inside dialog setDlg | Side button eraser |
| `#setPenAway` | 2798 | (icon/empty) | NONE | input type range: never a hover target ; inside dialog setDlg | Pen away delay |
| `#setInput` | 2803 | Pen and mouse Pen only Anything, including a finge | NONE | none ; inside dialog setDlg | What can draw |
| `#pressBtn` | 2810 | Test what my pen reports | NONE | none ; inside dialog setDlg | Test my pen |
| `#setDlg summary:nth "How my handwriting looks"` | 2819 | How my handwriting looks | NONE | none ; inside dialog setDlg | How my handwriting looks |
| `#setSmooth` | 2822 | (icon/empty) | NONE | input type range: never a hover target ; inside dialog setDlg | Smoothing |
| `#setCurve` | 2827 | (icon/empty) | NONE | input type range: never a hover target ; inside dialog setDlg | Curve amount |
| `#setStabilise` | 2834 | (icon/empty) | NONE | input type range: never a hover target ; inside dialog setDlg | Steady hand |
| `#setDlg summary:nth "Scrolling and zoom"` | 2848 | Scrolling and zoom | NONE | none ; inside dialog setDlg | Scrolling and zoom |
| `#setGlide` | 2851 | (icon/empty) | NONE | input type range: never a hover target ; inside dialog setDlg | Scroll glide |
| `#setGlideStop` | 2853 | (icon/empty) | NONE | input type range: never a hover target ; inside dialog setDlg | Glide stop time |
| `#setZoomMin` | 2860 | (icon/empty) | NONE | input type range: never a hover target ; inside dialog setDlg | Smallest zoom |
| `#setZoomMax` | 2862 | (icon/empty) | NONE | input type range: never a hover target ; inside dialog setDlg | Largest zoom |
| `#setDlg summary:nth "The shortcuts bar"` | 2868 | The shortcuts bar | NONE | none ; inside dialog setDlg | The shortcuts bar |
| `label.check:has(#setJumpBar)` | 2870 | (icon/empty) | NONE | none ; inside dialog setDlg | Show shortcuts bar |
| `#setDlg summary:nth "The favourites bar"` | 2879 | The favourites bar | NONE | none ; inside dialog setDlg | The favourites bar |
| `label.check:has(#setFavBar)` | 2881 | (icon/empty) | NONE | none ; inside dialog setDlg | Show favourites bar |
| `label.check:has(#setPenHelp)` | 2882 | (icon/empty) | NONE | none ; inside dialog setDlg | Pen hover labels |
| `#setFavSize` | 2884 | (icon/empty) | NONE | input type range: never a hover target ; inside dialog setDlg | Button size |
| `#setDlg summary:nth "Bars and screen"` | 2894 | Bars and screen | NONE | none ; inside dialog setDlg | Bars and screen |
| `label.check:has(#setDocBar)` | 2897 | (icon/empty) | NONE | none ; inside dialog setDlg | Show page buttons |
| `label.check:has(#setFmtBar)` | 2898 | (icon/empty) | NONE | none ; inside dialog setDlg | Show typing bar |
| `label.check:has(#setInkBar)` | 2899 | (icon/empty) | NONE | none ; inside dialog setDlg | Show pen bar |
| `label.check:has(#setTagRow)` | 2900 | (icon/empty) | NONE | none ; inside dialog setDlg | Show tags |
| `#setTheme` | 2912 | Match the system Always light Always dark | NONE | none ; inside dialog setDlg | Light or dark |
| `#setUIScale` | 2920 | (icon/empty) | NONE | input type range: never a hover target ; inside dialog setDlg | Text and button size |
| `#screenBtn` | 2923 | Check how the screen is being used | NONE | none ; inside dialog setDlg | Check screen use |
| `#setDlg summary:nth "The page"` | 2931 | The page | NONE | none ; inside dialog setDlg | The page |
| `#setTemplate` | 2934 | Blank Lined Grid Dots Graph Cornell Isometric | NONE | none ; inside dialog setDlg | Paper style |
| `#setFontSize` | 2946 | (icon/empty) | NONE | input type range: never a hover target ; inside dialog setDlg | Text size |
| `#setLineHeight` | 2948 | (icon/empty) | NONE | input type range: never a hover target ; inside dialog setDlg | Line spacing |
| `#setDlg summary:nth "Backups and menus"` | 2953 | Backups and menus | NONE | none ; inside dialog setDlg | Backups and menus |
| `#setBackupGap` | 2956 | (icon/empty) | NONE | input type range: never a hover target ; inside dialog setDlg | Backup reminder days |
| `#syncUrl` | 2967 | (icon/empty) | NONE | input type url: never a hover target ; inside dialog setDlg | Server address |
| `#syncKey` | 2970 | (icon/empty) | NONE | input type password: never a hover target ; inside dialog setDlg | Sync password |
| `#syncSave` | 2972 | Save and test | NONE | none ; inside dialog setDlg | Save and test |
| `#syncNow` | 2973 | Sync now | NONE | none ; inside dialog setDlg | Sync now |
| `#setHold` | 2979 | (icon/empty) | NONE | input type range: never a hover target ; inside dialog setDlg | Long-press time |
| `#setDlg summary:nth "What is in Simple"` | 2983 | What is in Simple | NONE | none ; inside dialog setDlg | What is in Simple |
| `#setUndo` | 2999 | Undo changes | NONE | none ; inside dialog setDlg | Undo changes |
| `#setReset` | 3000 | Reset all | NONE | none ; inside dialog setDlg | Reset settings |
| `#setClose` | 3001 | OK | NONE | none ; inside dialog setDlg | Done |
| `#featX` | 3007 | × | Close | aria-label ; inside dialog featDlg | Close |
| `#featClose` | 3009 | Close | NONE | none ; inside dialog featDlg | Close |
| `#mathTex` | 3018 | (icon/empty) | NONE | input type text: never a hover target ; inside dialog mathDlg | Equation code |
| `label.check:has(#mathBlock)` | 3019 | (icon/empty) | NONE | none ; inside dialog mathDlg | Own line |
| `#mathCancel` | 3028 | Cancel | NONE | none ; inside dialog mathDlg | Cancel |
| `#mathSave` | 3029 | Insert | NONE | none ; inside dialog mathDlg | Insert equation |
| `#calloutCancel` | 3038 | Cancel | NONE | none ; inside dialog calloutDlg | Cancel |
| `#tagInput` | 3048 | (icon/empty) | NONE | input type text: never a hover target ; inside dialog tagDlg | Type tags |
| `#tagCancel` | 3054 | Cancel | NONE | none ; inside dialog tagDlg | Cancel |
| `#tagSave` | 3055 | Save | NONE | none ; inside dialog tagDlg | Save tags |
| `#qsInput` | 3064 | (icon/empty) | NONE | input type text: never a hover target ; inside dialog qsDlg | Page name |
| `#qsCancel` | 3067 | Close | NONE | none ; inside dialog qsDlg | Close |
| `#helpClose` | 3106 | Close | NONE | none ; inside dialog helpDlg | Close |
| `#exportBtn` | 3118 | Save notes (no recordings) | NONE | none ; inside dialog dataDlg | Back up notes |
| `#exportNbBtn` | 3119 | Save just this notebook | NONE | none ; inside dialog dataDlg | Back up notebook |
| `#exportFullBtn` | 3120 | Save everything including recordings | NONE | none ; inside dialog dataDlg | Back up everything |
| `#importBtn` | 3121 | Open a backup file | NONE | none ; inside dialog dataDlg | Restore backup |
| `#importMode` | 3123 | Keep both copies, side by side (safest) Keep which | NONE | none ; inside dialog dataDlg | If both exist |
| `#dataClose` | 3155 | Close | NONE | none ; inside dialog dataDlg | Close |
| `#favGrip` | 3166 | ⋮⋮ | Drag to move | title | Move bar |
| `#favMini` | 3167 | − | Minimise | title | Shrink bar |
| `#favEdit` | 3168 | ✎ | Choose what is on the bar | title | Edit favourites |
| `#favDot` | 3170 | ◆ | Favourites | title | Show favourites |
| `#jumpGrip` | 3172 | ⋮⋮ | Drag to move | title | Move bar |
| `#jumpMini` | 3173 | − | Minimise | title | Shrink bar |
| `#jumpHome` | 3174 | ⌂ | Home — open another notebook, keep this one open | title | Home |
| `#jumpNb0` | 3175 | (icon/empty) | Open notebook 1 | aria-label | Switch notebook |
| `#jumpNb1` | 3176 | (icon/empty) | Open notebook 2 | aria-label | Switch notebook |
| `#jumpNb2` | 3177 | (icon/empty) | Open notebook 3 | aria-label | Switch notebook |
| `#jumpTabs` | 3178 | (icon/empty) | Notebook tabs — like Chrome | title | Notebook tabs |
| `#jumpOpen` | 3181 | ▤ | Notebooks open now | title | Open notebooks |
| `#jumpPlaces` | 3182 | ⚑ | Sections and bookmarks | title | Sections and bookmarks |
| `#jumpFull` | 3183 | (icon/empty) | Full screen — fill the screen and hide the browser bars. Tap to turn on or off. | title | Full screen |
| `#jumpDot` | 3187 | ↪ | Shortcuts | title | Show shortcuts |
| `#secChip` | 3193 | Sec | This section — drag to move through its pages | title | Section scroller |
| `#bookChip` | 3194 | All | Whole notebook — drag to move through every section | title | Notebook scroller |
| `#zoomPop100` | 3198 | 100% | Puts the zoom back to 100%. | data-help | Actual size |
| `#zoomPopFit` | 3199 | Fit | Zooms out as far as the settings allow, to see the whole page. | data-help | Fit page |
| `#endInsert` | 3202 | ✚ page | Put a new page after this one | title | New page after |
| `#endNext` | 3203 | next ↓ | Go to the next page | title | Next page |
| `#immerseOut` | 3207 | Show the tools | Show the bars again | title | Show tools |
| `.chrometab` | 8747 | dot + notebook name | NONE | div role=button, no help | Open this notebook |
| `.chrometab .nbclose` | 8760 | × | Close <name> | aria-label | Close tab |
| `.nbtab` | 8656 | dot + notebook name | Notes | inherited from #listPane aria-label | Open this notebook |
| `.nbtab .nbclose` | 8667 | × | Close <name> | aria-label | Close tab |
| `.row.grouprow` | 7437 | folder name, ▾/▸ | Notebooks | inherited from #railPane | Open or close folder |
| `#groupList .row:not(.grouprow), #nbList .row` | 7468 | notebook name, page count | Notebooks | inherited from #railPane | Open notebook |
| `.nborder button[aria-label="Move up"]` | 7483 | ▲ | Move up | aria-label | Move up |
| `.nborder button[aria-label="Move down"]` | 7486 | ▼ | Move down | aria-label | Move down |
| `.homecard.folder` | 7522 | folder name, count | Note | inherited from #docPane | Open folder |
| `.homecard.book` | 7550 | notebook name, count | Note | inherited from #docPane | Open notebook |
| `#secList .row` | 7669 | section name, count | Sections | inherited from #secPane | Open section |
| `.row.drawerrow` | 7670 | drawer section name | Sections | inherited from #secPane | Open drawer |
| `#noteList .row` | 7951 | page title, preview | Notes | inherited from #listPane | Open page |
| `.chunkhead` | 8025 | chunk name, count, ▾ | Notes | inherited from #listPane | Open or close chunk |
| `#noteList .rowacts button` | 7753 | Restore | Notes | inherited from #listPane | Restore |
| `#noteList .rowacts button.gone` | 7758 | Erase | Notes | inherited from #listPane | Delete forever |
| `#noteList .row (search / starred / bookmarks / rough working / weak topics results)` | 7789,7835,7882,17289,17325 | result title | Notes | inherited from #listPane | Open this result |
| `#recentList .row` | 19431 | page title | Notebooks | inherited from #railPane | Open recent page |
| `#nbOpenList .row` | 8693 | notebook name | Notes | inherited from #listPane | Open notebook |
| `.swatches button (notebook, folder, section)` | 9007,9063,9165 | colour squares | slate / yellow / green / pink / blue / orange | aria-label | <Colour> cover |
| `#inkColours .swatchbtn` | 11197 | colour dots | ink / blue / red / green / amber / violet | aria-label | <Colour> pen (ink = Black pen) |
| `#inkWidths .widthbtn` | 11211 | dot sizes | Extra fine ... Extra broad | aria-label | Keep: Extra fine ... Extra broad |
| `.presetbtn` | 14430 | bar preview | Pen N — long-press to store the current pen | title | Saved pen N |
| `#fmtHighlights .hlbtn` | 12513 | colour squares | <colour> highlight / no highlight | aria-label | <Colour> highlighter / No highlight |
| `#fmtColours .swatchbtn` | 12527 | colour dots | <colour> text | aria-label | <Colour> text |
| `#lassoSwatches .swatchbtn` | 15332 | colour dots | ink, blue, red, green, amber, violet | title | <Colour> (ink = Black) |
| `.docktab` | 11909 | sheet name | Come back to this sheet where you left it | title | Open sheet |
| `.barfold` | 22490 | – | Fold this bar away | title | Hide this bar |
| `.barchip` | 22473 | Note/Typing/Pen/Tags ▾ | Show the <name> bar again | title | Show this bar |
| `#favBar button[data-fav]` | 13797 | icons | (per tool, see next table) | title first, then moved data-help | per tool |
| `#favPop .swatchbtn` | 13943 | colour dots | NONE | no aria-label or title | <Colour> pen |
| `#favPop .widthbtn` | 13958 | dot sizes | Extra fine ... Extra broad | aria-label | Keep same names |
| `#favPop eraser mode buttons` | 13984 | Whole strokes / Only highlighter / Wipe an area | NONE | none | Keep the words |
| `#favPop button[aria-label="Smaller eraser"]` | 14011 | − | Smaller eraser | aria-label | Smaller eraser |
| `#favPop button[aria-label="Bigger eraser"]` | 14018 | + | Bigger eraser | aria-label | Bigger eraser |
| `#favPop .eraserow ~ div button` | 14049 | Erase all handwriting | NONE | none | Erase all writing |
| `#favPop label.check` | 14069 | even-thickness tick | NONE | none | Even thickness |
| `.favmove[aria-label$="up"]` | 13881 | ▲ | Move <tool> up | aria-label | Move up |
| `.favmove[aria-label$="down"]` | 13886 | ▼ | Move <tool> down | aria-label | Move down |
| `#setDlg favourites tick rows (label.check)` | 13864 | tool name | NONE | none | Add to favourites |
| `.jumpnb` | 14262 | notebook letter/icon | Switch to <name>. (first hover shows just <name>, because title wins) | title over data-help | Switch notebook |
| `#jumpPop .holditem` | 14302 | notebook/section/bookmark names | NONE | none | Go there |
| `#holdMenu .holditem` | 17789 | Paste; Mark this spot; Work this out here…; Copy a link…; etc. | NONE | none | Keep the words (no label needed) |
| `#imgMenu .holditem` | 17099 | Lock; Crop…; Undo the crop; Align…; Remove | NONE | none | Keep the words (no label needed) |
| `.featrow` | 13282 | feature name + brief | inherited/NONE | inside dialog featDlg | Read more |
| `#calloutMenu button` | 15466 | Definition / Theorem / Example / Mistake | NONE | inside dialog calloutDlg | <Name> box |
| `#tagCloud .tagchip` | 15552 | #tag count | NONE | inside dialog tagDlg | Add this tag |
| `#noteTags .tagchip` | 15578,23587 | #tag | Note | inherited from #docPane | Search this tag |
| `.outrow` | 15600,15612 | heading / linked page title | NONE or Note (by container) | none | Go there |
| `#qsList button` | 15649 | page · notebook | NONE | inside dialog qsDlg | Open page |
| `#linkList button` | 12658 | link target | NONE | inside dialog linkDlg | Link to this |
| `#moveBody button (Unfiled, sections, notebooks)` | 9384,9395,9416 | names | NONE | inside dialog moveDlg | Move here |
| `#moveBody notebook buttons (bulk move)` | 19524 | notebook name | NONE | inside dialog moveDlg | Move here |
| `#audioList button` | 18887 | ▶ 1 · 12s | Note | inherited from #docPane | Play recording |
| `.cchip` | 18277 | page title / Source missing | Go to this page / That page has been deleted... | title | Go to page / Page deleted |
| `.cchip.add` | 18303 | + | Also cover the page you last came from | title | Add last page |
| `.cchip.gomain` | 18320 | Go to main → | Open the first page this covers (or similar) | title | Open main page |
| `.cropbar .btn.primary` | 16681 | Crop | Note (by container) | inherited | Crop now |
| `.cropbar .btn:not(.primary)` | 16684 | Cancel | Note (by container) | inherited | Cancel crop |
| `#btnHideList label.check, #simpleGroupPick label.check, #simpleBarPick label.check` | 22399,22444 | button/group names | NONE | inside dialog setDlg | Show this button |
| `#favBar button[data-fav="pen"]` | 13797 | Pen | Writes in the current colour and thickness. Tap it again to change those. | data-help (but title "Pen" shows first) | Pen |
| `#favBar button[data-fav="pencil"]` | 13797 | Pencil | A softer, slightly transparent line, like a real pencil. | data-help (but title "Pencil" shows first) | Pencil |
| `#favBar button[data-fav="marker"]` | 13797 | Highlighter | A broad see-through stroke for highlighting over writing. | data-help (but title "Highlighter" shows first) | Highlighter |
| `#favBar button[data-fav="eraser"]` | 13797 | Eraser | Rubs out whole strokes you drag across. The ring under the nib shows its reach. | data-help (but title "Eraser" shows first) | Eraser |
| `#favBar button[data-fav="lasso"]` | 13797 | Lasso | Draw a box around writing, pictures or words, then move, resize, restyle, copy or delete them. | data-help (but title "Lasso" shows first) | Select (lasso) |
| `#favBar button[data-fav="lassobox"]` | 13797 | Lasso: box or freehand | Switches the lasso between drawing round a thing and dragging a box over it. | data-help (but title "Lasso: box or freehand" shows first) | Lasso shape |
| `#favBar button[data-fav="ruler"]` | 13797 | Ruler (keep the stroke straight) | Keeps the next stroke straight, for underlines and axes. | data-help (but title "Ruler (keep the stroke straight)" shows first) | Straight line |
| `#favBar button[data-fav="img"]` | 13797 | Insert a picture | Puts a picture from the tablet into this page. | data-help (but title "Insert a picture" shows first) | Add picture |
| `#favBar button[data-fav="cam"]` | 13797 | Take a photo | Takes a photo now and drops it straight into this page. | data-help (but title "Take a photo" shows first) | Take photo |
| `#favBar button[data-fav="pdf"]` | 13797 | PDF as pages | Brings a PDF in as pages you can write on, one PDF page per notebook page. | data-help (but title "PDF as pages" shows first) | Import PDF pages |
| `#favBar button[data-fav="rec"]` | 13797 | Start or stop a recording | Records audio and pins it to what you write while it runs, so you can tap a line later and hear that moment. | data-help (but title "Start or stop a recording" shows first) | Record audio |
| `#favBar button[data-fav="prac"]` | 13797 | Rough working | Opens the rough working sheet for this page — scribbles that never reach the clean note. | data-help (but title "Rough working" shows first) | Working sheet |
| `#favBar button[data-fav="mark"]` | 13797 | Bookmark this page | Bookmarks this page and names the topic that starts on it. | data-help (but title "Bookmark this page" shows first) | Bookmark page |
| `#favBar button[data-fav="star"]` | 13797 | Star this page | Stars this page so it shows in the Starred list. | data-help (but title "Star this page" shows first) | Star page |
| `#favBar button[data-fav="addpage"]` | 13797 | New page | Makes a new page at the end of this notebook. | data-help (but title "New page" shows first) | New page |
| `#favBar button[data-fav="insert"]` | 13797 | Insert a page after this one | Puts a new page straight after this one and renumbers the pages after it. | data-help (but title "Insert a page after this one" shows first) | Insert page after |
| `#favBar button[data-fav="focus"]` | 13797 | Fold the panels away | Folds the side panels away to give the page the whole screen. | data-help (but title "Fold the panels away" shows first) | Lists |
| `#favBar button[data-fav="immerse"]` | 13797 | Full screen for writing | Full screen: hides every bar so only the page is left. Tap it again to bring them back. | data-help (but title "Full screen for writing" shows first) | Hide everything |
| `#favBar button[data-fav="lock"]` | 13797 | Lock the zoom | Locks the zoom so one finger scrolls instead of pinching. | data-help (but title "Lock the zoom" shows first) | Zoom lock |
| `#favBar button[data-fav="undo"]` | 13797 | Undo | Undoes the last thing, writing or typing alike. | data-help (but title "Undo" shows first) | Undo |
| `#favBar button[data-fav="redo"]` | 13797 | Redo | Puts back what you just undid. | data-help (but title "Redo" shows first) | Redo |
| `#favBar button[data-fav="pen_ink"]` | 13797 | Black pen | Black pen. Picks the tool and the colour in one tap; tap it again for its thickness. | data-help (but title "Black pen" shows first) | Black pen |
| `#favBar button[data-fav="pen_blue"]` | 13797 | Blue pen | Blue pen. Picks the tool and the colour in one tap; tap it again for its thickness. | data-help (but title "Blue pen" shows first) | Blue pen |
| `#favBar button[data-fav="pen_red"]` | 13797 | Red pen | Red pen. Picks the tool and the colour in one tap; tap it again for its thickness. | data-help (but title "Red pen" shows first) | Red pen |
| `#favBar button[data-fav="pen_green"]` | 13797 | Green pen | Green pen. Picks the tool and the colour in one tap; tap it again for its thickness. | data-help (but title "Green pen" shows first) | Green pen |
| `#favBar button[data-fav="hl_amber"]` | 13797 | Yellow highlighter | Yellow highlighter. Picks the tool and the colour in one tap; tap it again for its thickness. | data-help (but title "Yellow highlighter" shows first) | Yellow highlighter |
| `#favBar button[data-fav="hl_green"]` | 13797 | Green highlighter | Green highlighter. Picks the tool and the colour in one tap; tap it again for its thickness. | data-help (but title "Green highlighter" shows first) | Green highlighter |
| `#favBar button[data-fav="hl_pink"]` | 13797 | Pink highlighter | Pink highlighter. Picks the tool and the colour in one tap; tap it again for its thickness. | data-help (but title "Pink highlighter" shows first) | Pink highlighter |

## No help at all (116)

- `#tabUndoBtn` (L2073)
- `#modeChip` (L2085)
- `#saveState` (L2089)
- `#backupNow` (L2103)
- `#backupLater` (L2104)
- `#chunkAskYes` (L2108)
- `#chunkAskNo` (L2109)
- `#noticeOk` (L2113)
- `#blockRetry` (L2126)
- `#blockReload` (L2127)
- `#nbGroup` (L2580)
- `#nbDelete` (L2584)
- `#nbDuplicate` (L2585)
- `#nbCancel` (L2587)
- `#nbSave` (L2588)
- `#gpParent` (L2607)
- `#gpDelete` (L2613)
- `#gpCancel` (L2615)
- `#gpSave` (L2616)
- `#secDelete` (L2638)
- `#secCancel` (L2640)
- `#secSave` (L2641)
- `#moveNew` (L2653)
- `#moveCancel` (L2654)
- `#linkCancel` (L2675)
- `#setSimple` (L2689)
- `#setAll` (L2690)
- `#setDlg summary:nth "While writing"` (L2696)
- `label.check:has(#setCollapseWrite)` (L2698)
- `label.check:has(#setLockList)` (L2699)
- `label.check:has(#setLockSec)` (L2700)
- `label.check:has(#setLockRail)` (L2701)
- `label.check:has(#setCollapseType)` (L2702)
- `#setShapeMode` (L2704)
- `label.check:has(#setHover)` (L2712)
- `label.check:has(#setAutoScroll)` (L2713)
- `label.check:has(#setTapGrow)` (L2714)
- `label.check:has(#setInkPin)` (L2718)
- `label.check:has(#setPinch)` (L2730)
- `label.check:has(#setPageFlow)` (L2731)
- `label.check:has(#setHints)` (L2732)
- `label.check:has(#setKeepFoot)` (L2733)
- `label.check:has(#setWake)` (L2734)
- `#setRecKbps` (L2736)
- `label.check:has(#setTapType)` (L2744)
- `label.check:has(#setDblType)` (L2745)
- `label.check:has(#setSpell)` (L2746)
- `label.check:has(#setSymbols)` (L2747)
- `label.check:has(#setMarkdown)` (L2748)
- `label.check:has(#setSmart)` (L2749)
- `label.check:has(#setLeft)` (L2750)
- `#setLassoContain` (L2752)
- `#setDlg summary:nth "Pen and eraser"` (L2760)
- `label.check:has(#setEvenWidth)` (L2762)
- `#setPressure` (L2767)
- `label.check:has(#setHoldErase)` (L2781)
- `label.check:has(#setSpringErase)` (L2784)
- `label.check:has(#setTapErase)` (L2788)
- `label.check:has(#setPenBtnErase)` (L2789)
- `#setInput` (L2803)
- `#pressBtn` (L2810)
- `#setDlg summary:nth "How my handwriting looks"` (L2819)
- `#setDlg summary:nth "Scrolling and zoom"` (L2848)
- `#setDlg summary:nth "The shortcuts bar"` (L2868)
- `label.check:has(#setJumpBar)` (L2870)
- `#setDlg summary:nth "The favourites bar"` (L2879)
- `label.check:has(#setFavBar)` (L2881)
- `label.check:has(#setPenHelp)` (L2882)
- `#setDlg summary:nth "Bars and screen"` (L2894)
- `label.check:has(#setDocBar)` (L2897)
- `label.check:has(#setFmtBar)` (L2898)
- `label.check:has(#setInkBar)` (L2899)
- `label.check:has(#setTagRow)` (L2900)
- `#setTheme` (L2912)
- `#screenBtn` (L2923)
- `#setDlg summary:nth "The page"` (L2931)
- `#setTemplate` (L2934)
- `#setDlg summary:nth "Backups and menus"` (L2953)
- `#syncSave` (L2972)
- `#syncNow` (L2973)
- `#setDlg summary:nth "What is in Simple"` (L2983)
- `#setUndo` (L2999)
- `#setReset` (L3000)
- `#setClose` (L3001)
- `#featClose` (L3009)
- `label.check:has(#mathBlock)` (L3019)
- `#mathCancel` (L3028)
- `#mathSave` (L3029)
- `#calloutCancel` (L3038)
- `#tagCancel` (L3054)
- `#tagSave` (L3055)
- `#qsCancel` (L3067)
- `#helpClose` (L3106)
- `#exportBtn` (L3118)
- `#exportNbBtn` (L3119)
- `#exportFullBtn` (L3120)
- `#importBtn` (L3121)
- `#importMode` (L3123)
- `#dataClose` (L3155)
- `.chrometab` (L8747)
- `#favPop .swatchbtn` (L13943)
- `#favPop eraser mode buttons` (L13984)
- `#favPop .eraserow ~ div button` (L14049)
- `#favPop label.check` (L14069)
- `#setDlg favourites tick rows (label.check)` (L13864)
- `#jumpPop .holditem` (L14302)
- `#holdMenu .holditem` (L17789)
- `#imgMenu .holditem` (L17099)
- `#calloutMenu button` (L15466)
- `#tagCloud .tagchip` (L15552)
- `.outrow` (L15600,15612)
- `#qsList button` (L15649)
- `#linkList button` (L12658)
- `#moveBody button (Unfiled, sections, notebooks)` (L9384,9395,9416)
- `#moveBody notebook buttons (bulk move)` (L19524)
- `#btnHideList label.check, #simpleGroupPick label.check, #simpleBarPick label.check` (L22399,22444)

## Only a useless inherited container name (effectively no help) (74)

- `#weakRow` (L2169): shows "Notebooks"
- `#pracAllRow` (L2174): shows "Notebooks"
- `#marksRow` (L2179): shows "Notebooks"
- `#starredRow` (L2184): shows "Notebooks"
- `#trashRow` (L2189): shows "Notebooks"
- `#pickStar` (L2237): shows "Notes"
- `#pickMove` (L2238): shows "Notes"
- `#pickDelete` (L2239): shows "Notes"
- `#pickCancel` (L2240): shows "Notes"
- `label.check:has(#searchPractice)` (L2243): shows "Notes"
- `label.check:has(#fltStar)` (L2244): shows "Notes"
- `label.check:has(#fltInk)` (L2245): shows "Notes"
- `label.check:has(#fltHere)` (L2246): shows "Notes"
- `#emptyTrash` (L2251): shows "Notes"
- `#homeAll` (L2261): shows "Note"
- `#homeAddGroup` (L2263): shows "Note"
- `#homeAddNb` (L2264): shows "Note"
- `#fmtItalic` (L2315): shows "Note"
- `#fmtUnder` (L2316): shows "Note"
- `#fmtStrike` (L2317): shows "Note"
- `#fmtH2` (L2323): shows "Note"
- `#fmtH3` (L2324): shows "Note"
- `#fmtBody` (L2325): shows "Note"
- `#fmtOl` (L2329): shows "Note"
- `#fmtTodo` (L2330): shows "Note"
- `#calloutBtn` (L2335): shows "Note"
- `#codeBtn` (L2336): shows "Note"
- `#linkBtn` (L2337): shows "Note"
- `#tagBtn` (L2338): shows "Note"
- `#quoteBtn` (L2344): shows "Note"
- `#ruleBtn` (L2345): shows "Note"
- `#fmtClear` (L2350): shows "Note"
- `#inkUndo` (L2372): shows "Note"
- `#inkRedo` (L2373): shows "Note"
- `#inkClear` (L2381): shows "Note"
- `#inkDone` (L2382): shows "Note"
- `#findGo` (L2389): shows "Note"
- `#findAll` (L2390): shows "Note"
- `#findClose` (L2392): shows "Note"
- `#lassoDone` (L2408): shows "Note"
- `#audioStop` (L2430): shows "Note"
- `#playPause` (L2434): shows "Note"
- `#playDelete` (L2439): shows "Note"
- `#imgSmaller` (L2444): shows "Note"
- `#imgBigger` (L2445): shows "Note"
- `#imgCaption` (L2450): shows "Note"
- `#imgRemove` (L2455): shows "Note"
- `#imgDone` (L2456): shows "Note"
- `#dupNoteBtn` (L2508): shows "Note"
- `#moveNoteBtn` (L2509): shows "Note"
- `#deleteNoteBtn` (L2510): shows "Note"
- `#pracAdd` (L2538): shows "Practice space"
- `#snap_half` (L2543): shows "Practice space"
- `#snap_full` (L2544): shows "Practice space"
- `#pracClose` (L2546): shows "Practice space"
- `#pracPeekAdd` (L2556): shows "Practice space"
- `.nbtab` (L8656): shows "Notes"
- `.row.grouprow` (L7437): shows "Notebooks"
- `#groupList .row:not(.grouprow), #nbList .row` (L7468): shows "Notebooks"
- `.homecard.folder` (L7522): shows "Note"
- `.homecard.book` (L7550): shows "Note"
- `#secList .row` (L7669): shows "Sections"
- `.row.drawerrow` (L7670): shows "Sections"
- `#noteList .row` (L7951): shows "Notes"
- `.chunkhead` (L8025): shows "Notes"
- `#noteList .rowacts button` (L7753): shows "Notes"
- `#noteList .rowacts button.gone` (L7758): shows "Notes"
- `#noteList .row (search / starred / bookmarks / rough working / weak topics results)` (L7789,7835,7882,17289,17325): shows "Notes"
- `#recentList .row` (L19431): shows "Notebooks"
- `#nbOpenList .row` (L8693): shows "Notes"
- `#noteTags .tagchip` (L15578,23587): shows "Note"
- `#audioList button` (L18887): shows "Note"
- `.cropbar .btn.primary` (L16681): shows "Note (by container)"
- `.cropbar .btn:not(.primary)` (L16684): shows "Note (by container)"

## Never a hover target (text/range/colour inputs) (34)

- `#searchBox` (L2151)
- `#filter` (L2228)
- `#trashFind` (L2249)
- `#noteTitle` (L2276)
- `#customColour` (L2361)
- `#findWhat` (L2385)
- `#findWith` (L2386)
- `#playPos` (L2437)
- `#nbName` (L2572)
- `#gpName` (L2599)
- `#secName` (L2627)
- `#linkLabel` (L2665)
- `#linkFind` (L2669)
- `#setEraser` (L2776)
- `#setHoldEraseMs` (L2783)
- `#setPenAway` (L2798)
- `#setSmooth` (L2822)
- `#setCurve` (L2827)
- `#setStabilise` (L2834)
- `#setGlide` (L2851)
- `#setGlideStop` (L2853)
- `#setZoomMin` (L2860)
- `#setZoomMax` (L2862)
- `#setFavSize` (L2884)
- `#setUIScale` (L2920)
- `#setFontSize` (L2946)
- `#setLineHeight` (L2948)
- `#setBackupGap` (L2956)
- `#syncUrl` (L2967)
- `#syncKey` (L2970)
- `#setHold` (L2979)
- `#mathTex` (L3018)
- `#tagInput` (L3048)
- `#qsInput` (L3064)

## Help longer than 60 characters (10)

- `#buildTag` (L2088): 63 chars
- `#syncChip` (L2090): 73 chars
- `#fullScrBtn` (L2091): 78 chars
- `#addChunkBtn` (L2224): 77 chars
- `#simpleBarBtn` (L2304): 81 chars
- `#tool_lasso` (L2358): 63 chars
- `#lassoShapeBtn` (L2360): 103 chars
- `#jumpFull` (L3183): 79 chars
- `#zoomPopFit` (L3199): 62 chars
- `.jumpnb` (L14262): 69 chars
