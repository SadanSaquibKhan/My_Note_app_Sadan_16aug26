# Test pins, files m-z + ids.js nest.js check.js (against /home/claude/prev/index.html)
R = breaks on pure restyle, M = on moved element, L = on renamed label. "no" = safe. Lines are test-file lines.

## Already red BEFORE any change (don't count against redesign)
topbar:33-34 (panels-folded notice) | unifiedsheet "named as a short note" (~107) | sections:50,55 | syncwire "sections before notes" | undojump 2 | working "all-working order" | workpages 2 | peek.js (MISSING previewHtml) | shapes.js (ReferenceError) | pass3sim prints 8 FAIL lines, exit 0. ids.js, nest.js, check.js, nolose, origsync pass.

| file:line | expects | R | M | L |
|---|---|---|---|---|
| ids.js:1-45 | every $("x") has static id="x"; no duplicate ids | no | only if id lost/duplicated (e.g. copy in two bars) | no |
| ids.js:47-71 | ~150 listed ids exist (jumpBar, railPane/secPane ids, sec/rail grips, homeBoard.., recent*, railFoot*, syncChip, fullScrBtn, topTabsBtn, sumBtn, sstrip*, prac*, inkPin*, ...) | no | yes if removed | no |
| nest.js | all body tags nest/close | no | yes if a stray/unclosed tag | no |
| check.js | scripts parse | no | no | no |
| nolose:~46 | 20 ids (syncChip fullScrBtn topTabsBtn themeBtn captureBtn switchBtn setBtn dataBtn starBtn markBtn pracBtn sumBtn drawBtn lockBtn focusBtn outlineBtn recBtn immerseBtn simpleBarBtn pinBtn) keep id="x" AND CSS `#x{--ico:url(` | yes if icon set as other syntax/selector | no | no |
| nolose:49 | `.docbar{ flex-wrap:nowrap; overflow-x:auto` and `.topright{ flex-wrap:nowrap;` (exact spacing) | YES | no | no |
| nolose:51 | `.segmented button[aria-pressed="true"], .segmented button.on{ background:var(--ink); color:var(--panel)` and `.segmented button{ background:transparent; color:var(--ink)` | YES | yes if segmented dropped | no |
| nolose:52 | `#recBtn.on, .docbar #recBtn.on{` + `font-size:10.5px` | YES | yes if recBtn leaves .docbar and selector edited | no |
| nolose:50 | JS penHelp host check | no | no | no |
| topbar:15 | `.topright{` containing in order flex:0 1 auto, min-width:0, flex-wrap:wrap, justify-content:flex-end | YES | no | no |
| topbar:17 | `.top{` ... `overflow:hidden;` ... comment "a too-wide action row wraps" | YES (keep comment) | no | no |
| topbar:19 | id setBtn, dataBtn, `<div class="topright">` exactly | yes if class list changes | yes | no |
| topbar:27-29 | `#modeChip{box-sizing:border-box; min-width:52px; text-align:center}` and `#saveWord{display:inline-block; min-width:66px}` verbatim | YES | no | no |
| panew:9-22 | id railGrip secGrip listGrip setTapGrow; JS applyPaneWidths, `el.style.flex = ""`, comment texts | no | yes if grips removed | no |
| sections:57 | id secPane, sectionList | no | yes | no |
| sections:66-72 | id jumpBar jumpHome jumpOpen jumpPlaces jumpDot setJumpBar; text "This notebook stays open" | no | yes | that text |
| sections:58,73 | railMin: true; id secDlg | no | yes | no |
| pagetag:8-9 | `.scrolldot{display:none !important}`; id secChip bookChip | YES for rule | yes | no |
| scrollsim:74-77 | `.paper::-webkit-scrollbar{display:none}`, scrollbar-width:none, overscroll-behavior:contain | yes | no | no |
| scrollsim:319-348 | secChip/bookChip ids; `.pagetag{display:none !important}`; `.scrolldot{...}`; `body.lefty .secchip`, `body.lefty .bookchip`; "The blue chip is this section" | yes | yes | that sentence |
| scrollsim:358 | id setPageFlow; pageFlow: true | no | yes | no |
| visib:13 | NOT `<button class="ghost" id="imgDone">Done</button></div></div>` (two closers right after) | no | yes (image bar markup) | no |
| visib:29 | `body.panelsoff:not(.keepfoot) .docfoot{display:none !important}` | YES | yes | no |
| visib:66-69 | >=45 `.prevpeek-body ` selectors in the block from comment "a previewed page lays out exactly like the page" to first blank line | yes (blank line/comment/merge of rules) | no | no |
| visib:72-78 | `.prevpeek-body h1, .nextpeek-body h1{font-size:24px`; ul/ol `{margin:0 0 var(--lead); padding-left:26px}`; pre, blockquote, .callout, li.todo, hr pairs `.prevpeek-body X, .nextpeek-body X{` | YES (page typography) | no | no |
| visib:111 | `.cropwrap, .imggrip{display:none !important}` | yes | no | no |
| visib:17-25 | JS favBarWanted / favBar fold code | no | no | no |
| strip:36-50 | first match of `function paintShortStrip` or id="shortStrip"/"summaryStrip" anchors a -2000/+12000 window that must hold previewHtml( | no | YES if such id added to static markup | no |
| strip:104 | (shortStrip|summaryStrip|sheetStrip) within 500 chars before `position:fixed` | yes (.shortstrip rule) | no | no |
| strip:99,110-120 | sstripOpen...go(); .prevpeek-body shared wording; function stripTop reads $("paper").getBoundingClientRect().top; "docbar..offset|fold" | low | no | no |
| sheetstates:29-97 | first match of dockTabs/sheetTabs/prac.tabs/summarySheet/shortSheet (now JS l.11807) anchors -1200/+14000 window for many checks | yes if those words added earlier (CSS comment, ids) | yes | no |
| sheetstates:43 | `.pracsheet{` ... bottom:0 | yes | no | no |
| sheetstates:54,56 | `.shortstrip[data-dock="top"].off{..translateY(-110%)`, `.pracsheet.off{..translateY(110%)` | yes | no | no |
| sheetstates:37 | NOT body[data-prac="tab"] | no | no | no |
| sheetstates:93 | class="foldchev" (or words fold/chevron in window) | no | low | no |
| sheetturn:18-26 | `<div class="paper prac" id="pracPaper">` then within 600 chars `<div class="pracpeek" id="pracPeek" hidden>`, after #pracText; `class="prevpeek-body pracpeek-body" id="pracPeekBody"` | yes if classes added/reordered | yes | no |
| sheetturn:49,55 | `<button class="ghost pracpeek-add" id="pracPeekAdd" hidden>`; "End of the short notes in this notebook", "End of the working for this page" | yes | yes | yes |
| unifiedsheet:27-31 | `.pracsheet[data-dock="top"].off{transform:translateY(-110%)}`, `.pracsheet.off{transform:translateY(110%)`, `.pracsheet[data-kind="summary"]`... `--field:var(--ground-short)` on one line | YES | no | no |
| unifiedsheet:101-102 | `span.pracpin[data-kind="working"]{color:` / "summary" (color first) | yes | no | no |
| unifiedsheet:85-110 | openPractice(0,"working") calls; ("Short note " + ...) ; classList.add("goback") | no | no | yes "Short note" |
| searchdrawers:53-57 | JS `" on " + C.displayTitle`, ("Short note" ... | no | no | yes |
| pageheight:20 | `--page-w:794px; --page-h:1500px` | yes | no | no |
| pageheight:54 | id setTapGrow | no | yes | no |
| zoomfit:19-24 | `.sheet{width:var(--page-w); max-width:none;`; bands `position:relative; width:var(--page-w); max-width:none; margin:0 auto;`; no `.sheet{...clamp...zoom`; `.sheet.prac{width:auto}`; print `@media print{ .sheet{width:auto; max-width:var(--page-w);`; min-width:var(--page-w) | YES | no | no |
| zoomfit:126-128 | `\n  #hint{` then newline `position:fixed;`; no `\n  .hint{ position:fixed`; `.hint{margin:8px 0 0; font-size:12.5px; line-height:1.5; color:var(--ink-2)}` | YES (incl. 2-space indent) | no | no |
| zoomfit:41,119 | JS zoomPopNow text; cv.style.left | no | no | no |
| zoomdrift:145-147 | `--page-pad:35.73px`; `.sheet{width:var(--page-w); max-width:none; margin:0 auto; padding:0 var(--page-pad) 24px;`; `padding:0 var(--page-pad) 24px;` newline `min-height:var(--page-h);`; no `clamp(16px,4vw,44px)` anywhere | YES | no | no |
| zoomdrift:90 | JS $("zoomLabel").textContent = zoomPct | no | no | no |
| simple:7-21 | id setSimple setAll simpleBarBtn simpleGroupPick simpleBarPick setSpell; data-group="write"/"pen"/"simplepick"; data-adv="1"; SIMPLE_GROUPS array literal (no simplepick/backup/scroll; has write,pen,page) | no | yes if Settings groups renamed/merged | group keys |
| simple:24-31 | setSimple/setAll/simpleBarBtn click wiring; text "Simple / All toolbars" | no | no | yes |
| simple:43-48 | "tool_pen" "tool_lasso" "fmtBold"; SIMPLE_BAR_ALL = SIMPLE_BAR_DEFAULTS.concat([... printBtn | no | yes if ids dropped | no |
| settings.mjs | `\n  var cfg = {…\n  };` literal + countCfgChanges; defaults (favTools length 7) | no | no | no |
| pressure:52-67 | id evenWidthBtn, setEvenWidth; strings "Keep the same thickness (ignore pressure)", "Keep the same thickness no matter how hard I press" | no | yes | YES |
| secpage:47-48 | id fixNamesBtn; "Renumber to S#P#" | no | yes | yes |
| syncwire:26,52 | id syncUrl syncKey syncChip; literal `type="password" id="syncKey"` (attribute order) | yes if class inserted between | yes | no |
| swshell:35 | "A newer version of Margin is ready" | no | no | yes |
| penscroll/penbutton/penfold/scroll*/undojump/toolparity/sheetfiles/sheetfind/sheetrender/sheetshorthand/workpages/working/zoomkeep/viewport | JS function bodies only; unaffected unless JS edited (holdRepeat($("textUndo"/"gUndo"/"inkUndo")), inkRedo ids) | no | yes if those ids removed | no |

Skip (data/geometry/merge/maths only): merge.js, pages.js, series.js, pick.js, peek.js/.mjs, peekinkscale, pagechunks, secnums, shapes*.{js,mjs}, sheetgeom, smooth, sync.js, synclive, syncpics, syncpix, taptype, pass3sim, scrollcost/freeze/stones, sections (rest), origsync, check.

## Browser tests (not run; DOM hooks they use)
setscroll: #setBtn #setDlg #setHover `.setgroup[data-group="write"]` (measures scroll position) | recsafe: #recBtn #setRecKbps | sheetink: #pracBtn #pracClose #sumBtn #pracSheet #pracPaper .pracmark #hint #noticeText `#body span.pracpin` | zoom: #paper .sheet #body #inkLayer #zoomLabel #zoomIn #immerseBtn #setInkPin #inkPinLeft/Right #tool_lasso(aria-pressed) #lassoDone #lassoCount; geometry of sheet inside paper (bar height/side lists affect numbers) | openpage/peekink: #paper #body #nextPeek* #prevPeek | scrollfeel: #paper #zoomLabel #zoomIn
