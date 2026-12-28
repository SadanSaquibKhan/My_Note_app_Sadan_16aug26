# Settings window study: /home/claude/prev/index.html (read-only)

## Traps first
1. `#inkPinLeft` / `#inkPinRight` (2727-2728) have **no type="button"** inside `<form method="dialog">` (2681). They are the form's first submit buttons, so (a) tapping them closes the dialog, and (b) by the HTML implicit-submission rule, **Enter in any text field (new search box, syncUrl, syncKey) "clicks" inkPinLeft**, even while its row is hidden: if handwriting is pinned, all ink moves 4 px-units left, then the dialog closes. (From reading the code and the HTML rule; not run in a browser.) Fix: add type="button" to both; also preventDefault Enter in the search box.
2. `applySimpleSet()` (22356) sets `details.hidden` and runs on EVERY `saveCfg` (saveCfg 12918 -> applyCfg 12931). A search that unhides groups is undone by the next toggle. Search must use its own class + CSS override (`#setDlg.searching .setgroup[hidden]{display:block!important}`, and override `body.simpleSet #setDlg [data-adv]` line 706), or applySimpleSet must know about search.
3. `favEdit` handler (14154-14167) finds its group by **summary text** `/favourites/i`. No other summary may contain "favourites"; better switch it to `[data-group="fav"]`.
4. `openSyncSettings()` (24673) opens the `backup` group, which is **hidden in Simple** (default), so a new user tapping the Sync chip (24687) sees no password field. It also calls openSettings without buildSettings, so controls / Simple picks may be unbuilt. Existing bug.
5. Do not rename `data-group` keys: they are stored in `cfg.simpleGroups`. A new group key would be hidden for anyone with a saved custom list.

## 1. Opening, building, binding
- `openSettings()` 13022-13029: `cfgOpened = deep copy of cfg; cfgBeforeReset = null; setReset.textContent="Reset all"; paintCfgCount(); fillSyncFields(); setDlg.showModal()`. Does NOT call buildSettings.
- Top bar (13537): `$("setBtn") click -> buildSettings(); $("setDlg").showModal();` (never openSettings).
- Other callers: favEdit 14157/14165 (buildSettings then openSettings, correct), openSyncSettings 24674 (openSettings only).
- Close: setClose "OK" 13538, setX 13539 (`.close()`, nothing to save). Escape 19629-19632 closes the first `dialog[open]` in document order (with featDlg over setDlg, setDlg closes first). A search box should handle its own Escape.
- `buildSettings()` 13031-13113: one line per control, cfg -> `.checked/.value` + `<b id=...Out>` text; calls paintInkPin, buildFavPick (13854), paintEvenWidth, buildBtnHide (22439), buildSimplePicks (22391), applySimpleSet. Side effect: clamps cfg.smooth>50 and saveCfg (13070).
- `wireSettings()` 13312-13581, called once at boot 24830 (`buildPresets(); buildFavBar(); wireSettings(); applyFeatHelp(); ...`). Binding is by hand, one by one: helper `bindCheck(id,key)` 13331 (`change -> cfg[key]=this.checked; saveCfg()`), a small pair array for the three locks (13357), the rest individual listeners. Sliders use `input`, selects/checks `change`. Extra side effects (applyBars, buildFavBar, applyZoom, redrawAll, applyThemePref, applyHand, applySpell, paintNib, releaseWake) live in those listeners.
- Not through cfg: setInkPin -> `setInkPin()` 9674 (meta "inkPin"; nudge buttons 13350-13351); setInput 13534 (meta "inkInput", default "penmouse" 9584/24783); syncSave/syncNow listeners 24679-24686 outside wireSettings (`saveSyncCreds` 24335); fillSyncFields 24297; pressBtn 23932; screenBtn 23744.
- Writes: `saveCfg()` 12918: ink.hideLists, applyCfg() (12924-12948), noteCfgTouched() (13021, repaints count if dialog open), `C.setMeta("cfg",cfg)`. `loadCfg()` 12899-12911 copies saved keys in CFG_KEYS over defaults, migrateCfg (12888, CFG_REV=2). `cfg` literal 12786-12878; CFG_KEYS/CFG_DEFAULTS 12879-12881.
- Outside code also updates controls: paintInkPin 12912, paintEvenWidth 12971, syncBarChecks 22461, popover sets setEraser.value 14031, paintSync 24261 (#syncStat).

## 2. Count / Undo / Reset
- `cfgOpened, cfgBeforeReset` 13000; `countCfgChanges()` 13001-13009 (returns 0 if !cfgOpened; compares CFG_KEYS except cfgRev by JSON); `paintCfgCount()` 13010-13019 ("No changes yet" / "1 setting changed" / "N settings changed", class `changed`, disables #setUndo).
- Undo 13554-13560: `if(!cfgOpened) return; CFG_KEYS.forEach(k=>cfg[k]=cfgOpened[k]); saveCfg(); buildSettings(); paintCfgCount(); hint(...)`.
- Reset all 13561-13580: confirm("Put every setting back to how it arrived?"); `cfgBeforeReset = copy`; cfg[k]=CFG_DEFAULTS[k] except cfgRev; button text "Undo reset". Second press restores cfgBeforeReset.
- **Why dead from top bar:** the #setBtn path skips openSettings, so `cfgOpened` stays null -> count always 0, "Undo changes" stays disabled. If openSettings ran earlier in the session (favEdit / Sync chip) the snapshot is stale (counts/undoes against that older moment). `cfgBeforeReset` and the "Undo reset" label also survive close/reopen on this path.
- **Smallest fix (line 13537):** `$("setBtn").addEventListener("click", function(){ buildSettings(); openSettings(); });` Same order as favEdit; openSettings snapshots after buildSettings (so the smooth clamp is not counted). Optionally call buildSettings in openSyncSettings too (or inside openSettings before the snapshot, then drop it at both callers).
- Related limits (existing):
  * Undo/Reset assign object references (`cfg[k]=cfgOpened[k]` / `CFG_DEFAULTS[k]`). hideBtns is mutated in place (22450-22452), so after undo/reset later ticks also mutate the snapshot or the DEFAULTS (count misses them; defaults polluted). Fix: JSON deep copy per key (cfgBeforeReset restore is fine since it is nulled).
  * Count is keys, not controls: Simple/All toggle counts as a change (simpleSet); curve/shape/pressure can count 2; dragging fav bar or folding panes counts.
  * inkPin, inkInput, sync address/password are not in cfg: not counted, undone or reset.
  * Undo/Reset rely on applyCfg, which does not call applyThemePref, applyZoom, paintNib, releaseWake or redraw for curve; theme etc. may not visibly revert until later (inferred from applyCfg's body).

## 3. Simple / All
- cfg.simpleSet (default true); buttons #setSimple/#setAll 13540-13545 -> saveCfg + applySimpleSet.
- `applySimpleSet()` 22356-22367: `body.classList.toggle("simpleSet",on)`; each `#setDlg .setgroup[data-group]` gets `hidden = on && !show[k]`; aria-pressed on the two buttons.
- CSS 706: `body.simpleSet #setDlg [data-adv]{display:none !important}`. data-adv sits on single labels/selects (setCollapseType, Pinch, Hints, KeepFoot, Wake, TapType, Spell, Symbols, Markdown, Smart, setLassoContain label AND select) and whole `.field`s (eraser, hold-erase block incl. tap/side button, penAway, input, pressBtn, UIScale, screenBtn). Keep each control's new help line inside the same data-adv wrapper.
- SET_GROUPS 22321-22325 (write, pen, hand, scroll, jump, fav, bars, page, backup); SIMPLE_GROUPS 22326 = write, pen, hand, jump, fav, bars, page. So Simple hides **scroll, backup, simplepick** (simplepick is not in SET_GROUPS, so never shown in Simple).
- `simpleGroups()` 22350: cfg.simpleGroups array or the default. `buildSimplePicks()` 22391-22423 builds `label.check > input` rows into #simpleGroupPick (saves cfg.simpleGroups) and #simpleBarPick (cfg.simpleBarIds, applySimpleBars 22368; SIMPLE_BAR_BTNS 22327-22341).

## 4. Scroll-mistouch guard (keep)
- 13318-13330 inside wireSettings, on #setDlg, all capture phase: pointerdown stores x0,y0, moved=false; pointermove >10px sets moved; click: if moved -> preventDefault + stopPropagation; reset. It covers summaries, buttons and any new card/search control as long as they are inside #setDlg.
- CSS: `.dlg-body{touch-action:pan-y; overscroll-behavior:contain}` 1823-1824; `.settings input[type=range]` 1841 and `.settings select, .settings .check` 1842 pan-y. These need the `.settings` class on the body and `.check` on rows. New tappable card rows need pan-y too.
- Guard only covers click (not slider drags). After a drag that yields no click, `moved` stays true until the next pointerdown, so one keyboard-made click could be swallowed.

## 5. "What can I do here?"
- #featGuideBtn (2692) -> openFeatGuide 13308 (wired 13546). #featDlg markup 3006-3010; featClose/featX 13547-13548.
- `FEATURE_GUIDE` 13120-13247: array of {group, items:[{id|null, name, brief, more}]}.
- `paintFeatGuide()` 13268-13307 clears #featBody, adds p.featintro, div.feathead per group, then `button.featrow[data-feat]` with b(name), span(brief), div.featmore(more); click toggles `.on`, one open at a time (CSS 700-704).
- HELP_BY_ID / rebuildHelpIndex 13248-13257 and applyFeatHelp 13258 set data-help on matching ids for pen hover.
- The settings row text (13237) mentions "Simple is the short list. All is every setting... Undo changes at the foot"; 13235 mentions "All -> What is in Simple". Keep those names or update the guide. featguide.mjs limits: brief <=140, more <=420.

## Layout/CSS facts that a card redesign will hit
- `.setgroup > .field` padding rules 1846-1848 (direct child only; wrapping fields in cards breaks them). `.settings .field` 696; `.settings .check` 711; `.field > label` 1852 makes uppercase mono labels (direct child only); `.hint` 1861; `.btnhide` two-column grid 1129; `.pinrow[hidden]` 1863; `.setfoot` 1843.
- favPick, btnHideList, simple picks are rebuilt from JS (no ids, `.check` / `.favrow`, `.favmove`); a search box must cope with rebuilds.
- The top hint "Tap a row below for more in the guide" (2693) can go.

## 6. Every setting
Groups: write=While writing, pen=Pen and eraser, hand=How my handwriting looks, scroll=Scrolling and zoom, jump=The shortcuts bar, fav=The favourites bar, bars=Bars and screen, page=The page, backup=Backups and menus, simplepick=What is in Simple. New labels <=7 words, help <=14 words (checked by script). Test-pinned sentences are placed in the help column where they are too long for a label. Keep select option texts (test pins "Only if it is completely inside"). Extra safety text to keep: pin ("if older handwriting ends up to one side, Left/Right move all of it back"; "stays fixed on every screen"); pen button ("If the button never reacts, turn Air Actions off"); sync ("Class recordings stay on the device that made them").

| id | group | adv | current label | current help (short) | cfg key | default | NEW label | NEW help |
|---|---|---|---|---|---|---|---|---|
| setSimple / setAll | top | - | Simple / All | Simple is the short list. All is every setting. | simpleSet | true (Simple) | Simple or All settings | Simple shows everyday settings. All shows every one. |
| featGuideBtn | top | - | What can I do here? | (opens #featDlg) | - | - | What can I do here? | A list of every tool and gesture. |
| setCollapseWrite | write | - | Collapse the side panels when the pen starts | - | collapseOnWrite | true | Hide side lists while writing | Side lists fold away when your pen starts writing. |
| setLockList | write | - | Keep the page list open while I write | - | lockList | false | Keep page list open | The page list stays open while you write. |
| setLockSec | write | - | Keep the section list open while I write | - | lockSec | false | Keep section list open | The section list stays open while you write. |
| setLockRail | write | - | Keep the notebook list open while I write | - | lockRail | false | Keep notebook list open | The notebook list stays open while you write. |
| setCollapseType | write | adv | Collapse them when I start typing too | - | collapseOnType | false | Hide side lists while typing | Side lists also fold away when you start typing. |
| setShapeMode | write | - | Tidy shapes: rest nib / Always / Never | Straightens lines, circles, boxes; Always may catch a stray letter, undo fixes. | shapeMode (+shapes) | "hold" | Tidy up shapes | Neatens lines and shapes. Undo restores a letter changed by mistake. |
| setHover | write | - | Show where the nib will land | - | hoverDot | true | Show pen dot | A dot shows where your pen will touch. |
| setAutoScroll | write | - | Scroll on when I write near the bottom | - | autoScroll | true | Scroll as you write | The page moves up when you write near the bottom. |
| setTapGrow | write | - | Double-tap near the bottom to make the page longer | Adds half a page; writing near bottom no longer grows it. | tapGrow | true | Double-tap to lengthen page | Double-tap near the bottom to add half a page. |
| setInkPin (+inkPinLeft/Right, inkPinRow, inkPinOut) | write | - | Keep handwriting fixed to the paper | Otherwise ink slides sideways when width changes; switch on once on the writing device; Left/Right move all. | meta "inkPin" (NOT cfg) | off (null) | Fix handwriting to the paper | Stops writing sliding sideways. Switch on once, on your writing device. |
| setPinch | write | adv | Pinch with two fingers to zoom | - | pinchZoom | true | Pinch to zoom | Spread or pinch two fingers to zoom. |
| setPageFlow | write | - | Keep scrolling past the end to reach the next page | - | pageFlow | true | Scroll into the next page | Keep scrolling past the end to reach the next page. |
| setHints | write | adv | Show the small passing messages | ("Zoom unlocked", "Undo") | hints | true | Show small messages | Brief notes like "Undo" appear at the bottom. |
| setKeepFoot | write | adv | Keep the note footer on screen while writing | - | keepFoot | false | Keep note footer visible | The strip under the note stays while writing. |
| setWake | write | adv | Keep the screen awake | - | wakeLock | false | Keep screen on | The screen does not switch off by itself. |
| setRecKbps | write | - | Recording size | Applies to new recordings; old ones untouched. | recKbps | 32 | Recording file size | Smaller files, voice stays clear. Old recordings are not changed. |
| setTapType | write | adv | A single tap on blank page starts typing there | - | tapToType | false | Single tap starts typing | One tap on empty paper opens the keyboard. |
| setDblType | write | - | Two taps with a finger open the keyboard | - | dblType | true | Double-tap to type | Two finger taps open the keyboard. |
| setSpell | write | adv | Check spelling as I type | - | spellcheck | true | Check spelling | Underlines misspelt words as you type. |
| setSymbols | write | adv | Expand typed shortcuts (-> becomes an arrow) | - | symbols | true | Typing shortcuts | Typing -> turns into an arrow. |
| setMarkdown | write | adv | Inline markdown for bold, italic and code | - | markdown | true | Format with symbols | Typing **word** makes it bold. |
| setSmart | write | adv | Smart quotes | - | smartQuotes | true | Curly quote marks | Straight quote marks become curly ones. |
| setLeft | write | - | Left-handed layout | - | leftHand | false | Left-handed layout | Moves things to suit writing with your left hand. |
| setLassoContain | write | adv | Lasso: when it only covers part of something | Still select it / Only if it is completely inside | lassoContain | "partial" | Lasso half-covered items | Choose whether a partly circled item gets selected. |
| setEvenWidth | pen | - | Keep the same thickness no matter how hard I press | On: size you picked; off: press harder = thicker; speed used if no pressure. | pressure ("off"=ticked; pressureLast) | unticked | Same line thickness | Keep the same thickness no matter how hard I press. |
| setPressure | pen | - | How much pressure changes the line | (Always same/A little/Normal/A lot) | pressure | "normal" | Pressure effect | How much pressing harder thickens the line. |
| setEraser | pen | adv | Eraser size | Make bigger if it misses; wipe area uses double. | eraserSize | 22 | Eraser size | Make it bigger if the eraser misses your writing. |
| setHoldErase | pen | adv | Hold the nib still to turn the eraser on and off | - | holdErase | true | Hold still to erase | Rest the pen still to switch the eraser on. |
| setHoldEraseMs | pen | adv | ...after N s | - | holdEraseMs | 650 (0.65s) | Hold time for eraser | How long to rest the pen before erasing starts. |
| setSpringErase | pen | adv | ...and lift the pen to go straight back to it | On: erases only while held; off: stays until held again. | holdEraseMode spring/latch | ticked (spring) | Lift pen to stop erasing | Off: eraser stays on until you hold still again. |
| setTapErase | pen | adv | Double-tap with the pen ... (stays on) | - | tapErase | true | Double-tap eraser | Double-tap pen to turn the eraser on and off (stays on). |
| setPenBtnErase | pen | adv | The pen's side button turns the eraser on and off | No need to hold while touching; if no reaction turn Air Actions off. | penButtonErase | true | Pen button switches eraser | Press the side button to turn the eraser on; again for pen. |
| setPenAway | pen | adv | How long the pen stays present after it lifts | Meanwhile a finger neither draws nor scrolls. | penAway | 1600 (1.6s) | Ignore fingers after pen lifts | For this long, a finger cannot draw or scroll. |
| setInput | pen | adv | What may draw | Pen and mouse / Pen only / Anything | meta "inkInput" (NOT cfg) | "penmouse" | What can draw | Choose pen, mouse or finger for drawing. |
| pressBtn | pen | adv | Test what my pen reports | shows pressure and button | - | - | Test my pen | Shows whether the tablet senses pressure and the button. |
| setSmooth | hand | - | Handwriting smoothing | Higher neater but rounder; 0 = as drawn; new strokes only. | smooth | 20 | Smoothing | Neater, rounder letters. Changes new writing only; 0 is off. |
| setCurve | hand | - | Curve between points | Softens joins; display only, old writing too; 0 = straight. | curvePct (+curves) | 60 | Rounded joins | Softens corners, old writing too. Saved writing is not changed. |
| setStabilise | hand | - | Steady my hand | Line trails nib; keeps corners; 20-40 usually enough; try first. | stabilise | 30 | Steady my hand | Reduces shaky lines. Try this first; 20 to 40 works. |
| setGlide | scroll | - | Scrolling carries on after your finger lifts | one and two fingers; 0 = no glide | glideSpeed | 100 | Glide after scrolling | Page keeps moving after you lift; 0 turns it off. |
| setGlideStop | scroll | - | ...and takes this long to stop | - | glideStop | 50 (medium) | Glide stopping time | How long the moving page takes to stop. |
| setZoomMin | scroll | - | Smallest zoom | buttons and pinch stop here | zoomMin | 50 | Smallest zoom | Zooming out stops here. |
| setZoomMax | scroll | - | Largest zoom | buttons and pinch stop here | zoomMax | 300 | Largest zoom | Zooming in stops here. |
| setJumpBar | jump | - | Show the floating shortcuts bar | Drag/shrink; Home, Open, Places. | jumpBar | true | Show shortcuts bar | Small movable bar to jump between notebooks and places. |
| setFavBar | fav | - | Show the floating favourites bar (drag it) | - | favBar | false | Show favourites bar | A movable bar holding your chosen tools. |
| setPenHelp | fav | - | Rest the pen over any button for two seconds to see what it does | - | penHelp | true | Button help on hover | Hover the pen over a button to learn it. |
| setFavSize | fav | - | Button size | - | favSize | 42 px | Favourite button size | Makes the favourites bar buttons bigger or smaller. |
| favPick (dynamic) | fav | - | (tick list + up/down) | Order with arrows; tap held tool for colour/thickness. | favTools | ink,blue,red,amber hl,eraser,lasso,undo | Tools on the bar | Tick tools; use arrows to set their order. |
| setDocBar | bars | - | Note actions (star, practice, modes, zoom) | (under "Which bars to show"; Immerse hides all) | showDocBar | true | Note actions bar | Star, practice, modes and zoom buttons. |
| setFmtBar | bars | - | Typing and formatting | - | showFmtBar | true | Typing bar | Buttons for bold, headings and lists. |
| setInkBar | bars | - | Pen tools | - | showInkBar | true | Pen tools bar | Pens, colours and eraser. |
| setTagRow | bars | - | Tags | - | showTagRow | true | Tags row | The row of labels on each note. |
| btnHideList (dynamic) | bars | - | Buttons on the note bar | Untick to remove from bar. | hideBtns | {} (all shown) | Buttons on the note bar | Untick a button you never use. |
| setTheme | bars | - | Appearance | Match system / light / dark | theme | "system" | Light or dark | Follow the tablet, or pick one. |
| setUIScale | bars | adv | Interface size | - | uiScale | 100% | Button and text size | Makes menus and buttons bigger or smaller. |
| screenBtn | bars | adv | Check how the screen is being used | shows report | - | - | Check screen use | Shows whether the app uses your full screen. |
| setTemplate | page | - | Page | Blank/Lined/Grid/Dots/Graph/Cornell/Isometric | template | "lined" | Paper style | Lines, grid, dots or blank. |
| setFontSize | page | - | Text size | - | fontSize | 16px | Typed text size | Size of typed words. |
| setLineHeight | page | - | Line spacing | - | lineHeight | 28px | Line spacing | Gap between lines. |
| setBackupGap | backup | - | Ask me to back up every | Shown once on opening, Save backup / Later. | backupGap | 1 day | Backup reminder | Reminds you to save a copy when the app opens. |
| syncUrl | backup | - | Server address | can stay as is | meta "syncUrl" (not cfg) | "" | Server address | Usually leave this as it is. |
| syncKey | backup | - | Password | Stays on this device only, never in public app. Notes, handwriting, structure copy; class recordings stay. | meta "syncKey" (not cfg) | "" | Sync password | Stays on this device only; never in the public app. |
| syncSave / syncNow / syncStat | backup | - | Save and test / Sync now | "Sync is off until..." ; a Sync button appears at top. | - | off | Save and test / Sync now | Notes and handwriting copy across. Class recordings stay on their device. |
| setHold | backup | - | How long a press opens the spot menu | - | holdMs | 700 (0.7s) | Long-press time | How long to press before the menu opens. |
| simpleGroupPick (dynamic) | simplepick | - | Settings groups in Simple | Only apply in Simple. | simpleGroups | null = write,pen,hand,jump,fav,bars,page | Groups shown in Simple | Choose which setting groups Simple shows. |
| simpleBarPick (dynamic) | simplepick | - | Toolbar buttons in Simple | All view still has them. | simpleBarIds | null = SIMPLE_BAR_DEFAULTS | Toolbar buttons in Simple | Unticked buttons stay available in the All view. |
| setUndo / setReset / setClose / setX | foot | - | Undo changes / Reset all / OK / x | count: "N settings changed" | - | disabled/- | Undo changes / Reset all / OK | Changes apply at once; Undo takes them back. |

## 7. Tests that depend on the window
No test reads `details`, `.setgroup` class, summary text or `.field` structure from the markup, except as below. Checked by running the node tests against a copy with lines 2681-3003 removed and diffing.
| test | expects |
|---|---|
| simple.mjs | ids setSimple, setAll, simpleGroupPick, simpleBarPick, setSpell; literal `data-group="write"`, `"pen"`, `"simplepick"`; `data-adv="1"`; `SIMPLE_GROUPS` includes write, pen, page and excludes backup, simplepick, scroll; `setSimple"\)\.addEventListener("click"` same for setAll; `simpleSet: true` |
| ids.js | every `$("id")` has a matching id, no duplicate ids, list NEW (33-67) of ids present (setUndo, setReset, setCount, setInkPin, inkPin*, syncUrl..., featGuideBtn, etc.) |
| featguide.mjs | id featGuideBtn, featDlg, featBody, featX, featClose; `featGuideBtn")...addEventListener("click", openFeatGuide`; `wireSettings(); applyFeatHelp();` literal; FEATURE_GUIDE shape |
| pressure.mjs | id setEvenWidth; literal "Keep the same thickness no matter how hard I press" |
| eraser.mjs | literal "turn the eraser on and off (stays on)"; `id="setEraser" min="8" max="60"` (attribute order); `id="setFavSize" min="10" max="72"`; must NOT contain "Size is in Settings" |
| barrel.mjs | literal "Press the side button to turn the eraser on"; must NOT contain "Hold the side button with the nib close" |
| bars.mjs | id setInkBar; id btnHideList; literal "Buttons on the note bar"; exact handler source for setDocBar/setInkBar |
| lassopop.mjs | id setLassoContain; literal "Only if it is completely inside" |
| syncwire.mjs | id syncUrl; `type="password" id="syncKey"` (that attribute order) |
| batch90.mjs | id setLockList, setLockSec |
| pageheight.mjs / panew.mjs | id setTapGrow |
| scrollsim.mjs | id setPageFlow |
| sections.mjs | id setJumpBar |
| zoomfit.mjs 121-127 | `.hint{margin:8px 0 0; font-size:12.5px; line-height:1.5; color:var(--ink-2)}` unchanged; floating `#hint{` not `.hint{` position:fixed |
| setscroll-browser.mjs | #setBtn opens #setDlg; #setHover inside a `label` (closest("label")); `.setgroup[data-group="write"]` can be opened; drag (>10px) on label does not toggle, still tap does |
| zoom-browser.mjs 271/290 | `#setInkPin.click()` |
| recsafe-browser.mjs 27 | #setRecKbps value + change event |
| topbar.mjs / nolose.mjs | #setBtn in header (not the dialog) |
Browser tests were not run. shapes.js and chipseam-matrix differences in the blank-copy run are artifacts (error lines only my filter showed for the copy), not window dependencies.
