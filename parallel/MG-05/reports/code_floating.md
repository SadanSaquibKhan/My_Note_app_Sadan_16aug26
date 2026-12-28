# Floating things over the page — /home/claude/prev/index.html (read-only study; nothing run in a browser)

Sizes/overlaps at 779x1244 are computed from CSS, NOT measured.

## Inventory
Format: markup / CSS / JS; visible when; position stored; z; pen events; measured by; overlap.

- #favBar: 3165-3169 / 869-933 / favClamp 13744, placeFavBar 13751, favBarWanted 13766, buildFavBar 13772-13848, paintFavBar 13915, drag 14100-14132, resize 14133.
  Visible: cfg.favBar (DEFAULT FALSE, 12836) && state.note && view=="note" && (panelsHidden() || any lock*) && !cfg.favMin. Pos cfg.favPos (default x8, y=28%h). z76. Takes pen. Self-measured only. Overlaps #edgeStack (x0-28,y≈540-704 vs bar x8-62,y348-~780); bar on top.
- #favDot: 3170 / 936-941 / buildFavBar 13780-85, bindDotDrag 14174-14229 (bound 14145). Visible when wanted && favMin. cfg.favPos, z76, takes pen (hold 400ms opens).
- #favPop: 3189 / 942(.favpop z81),1354 / openFavPop 13937-14091, closeFavPop 14092, outside-pointerdown 14093. Visible on 2nd tap of a held tool. Position computed, not stored.
- #jumpBar: 3171-3186 / 869-955 (z76 945) / jumpClamp 14230, defaultJumpPos 14237, jumpBarWanted 14241, paintJumpNbs 14245, placeJumpBar 14268, buildJumpBar 14275, drag 14362 (shares favDrag).
  Visible: cfg.jumpBar!==false (DEFAULT TRUE) && (state.nbId||openNbs.length) && !cfg.jumpMin. NOT tied to note view, fold or pen. cfg.jumpPos (default x=vw-62=717, y=348). Takes pen. Box x717-771, y348 to ~700 (1 open nb) / ~790 (3).
- #jumpDot: 3187 / 936-946 / 14281-86, 14411. Visible when jumpMin. cfg.jumpPos. z76.
- #jumpPop: 3188 / 956-958 + .favpop z81 / openJumpPop 14291-14361, closeJumpPop 14290, outside 14420.
- #secChip / #bookChip (.navchip): 3193-94 / 970-1005 / chipTrack 19902, tuck 19912-19951, placeChip 19952, paintNavChips 19959-20002, wireNavChip 20472-20572.
  Visible: state.note && view=="note" (no cfg off-switch found). After 1100ms idle .tuck: opacity .42, slid 52% off edge. y = progress along page viewport (not stored). z74 book / 75 sec (.on 76). Takes pen (pointer-events:auto, ns-resize drag turns pages). Uses usablePageViewport 20655. Right:8 / right:40 (body.lefty: left). OVERLAPS #jumpBar in x (~675-771) whenever chip y is in the bar's span; jumpBar (z76) covers them.
- #endKit: 3201-04 / 1014-1026 / paintEndKit 21041-21055. Visible: note view && atPageEnd(paper,90) (21996); CSS hidden in immerse. Fixed right16 bottom16, z74, takes pen.
- #edgeStack (3 arrows): 2134-38 / 1170-1181 / paintEdge 22197-22226, wireEdge 22258 (tap toggle, hold 550ms pins). Visible: state.note (ALWAYS while a note is open, folded or not, immerse too). left:0 top:50% (lefty right), z75, takes pen. Overlaps favBar; under lefty overlaps jumpBar (x751-771).
- #edgeTab: 2133 / 1162-1169 / hidden=true every paintEdge (22199). Never visible (only .click() by edge swipe 22291).
- #dockRail: 2515 / 1582-1593 / paintDockRail 11901-11920. Visible: prac.tabs non-empty. bottom:0 full width, z39. Takes pen. Not measured by usablePageViewport. jumpBar/chips/endKit/hint are higher z and sit over it.
- #sstrip: 2517-27 / 1500-1520,1565,1579 / setStripState 18433, paintShortStrip 18467, stripTop 18417. Visible when opened and the page has a short note. z38. Takes pen. MEASURED (usablePageViewport 20663).
- #pracSheet: 2529+ / 1537-1567 / open 11956, close 12012-23, drag 22108-22122. Visible when a working sheet is open. z40. Takes pen (writing surface). MEASURED (20674).
- #zoomPop: 3196-3200 / 882-899 / showZoomPop 11612, hide 11628, keep 11634. During/2.2s after pinch. At fingers, z79. Takes pointer.
- #immerseOut: 3207 / 1424-1430, 2052-54 (46px circle) / setImmerse 19002-19012. Only immerse. right14 bottom14 (lefty left), z70. Takes pen.
- #hint: 2139 / 1190-1195 / hint() 22509-22517. cfg.hints!==false (default on), 2.6s. centre bottom18, z78. NO pointer-events:none, so it eats pen. Can collide with endKit (long "next" title) and tabUndo (same spot).
- #tabUndo: 2071-74 / 808-819 / showTabUndo 8583 (8s), hideTabUndo 8593. z85, bottom18 centre, takes pen.
- #notice: 2111-14 / 1785-1792 / say() 7354, ok 7358, PDF 16190/16220/16251, draft 23665, 23761. IN FLOW above header area (pushes page, not floating). Stays until OK.
- #penTip: 3195 / 902-909, 2057 / showPenHelp 17398, hidePenHelp 17410, hover 17426-17451. cfg.penHelp (default on), pen hover 550ms over a button/.navchip. z82. pointer-events:none.
- #hoverNib: 2132 / 719-728 / move 10499-10502, paintNib 19374. CSS shows on body.penning/pennear; moved only if cfg.hoverDot (default on). z60 (61 erasing), pointer-events:none.
- #flowCue: 3190 / 1029-1038 / showFlowCue 21972 (~1.1s on page handover). top14% centre, z55, pointer-events:none.
- #pageTag: 3192 / 971 display:none!important. Never visible.
- #lassoBar: 2394-2410 / 345-390, 357 (z90) / show 14847, 15250; hide 9913, 14592; placeLassoPop 14597-14666; drag 14667-14709 (offset cfg.lassoPopOff); busy 14470 (.busy = pointer-events:none). Visible with a catch. Self-measured.
- #imgBar: 2441-57 / 383-386 (z91) / show 16480, deselectImage 16485, placeImgBar 16549, drag 16565 (imgBarOff, not persisted). Picture selected.
- #player 2432 (paintPlayer 19577), #audioBar 2426 (18881-84: recordings touch the page), #coverBand 2459 (paintCoverBand 18258: summary page), #noteTags 2458 (host.hidden 15588; body.notags), .docfoot 2501 (1754-1775): all IN FLOW, not floating; they change paper height. docfoot hidden when panelsoff/focus/immerse unless cfg.keepFoot. coverBand is measured (20339, 21193).
- #holdMenu: 3206 / 1354 (z80) / openHoldMenu 17765, close 17804. Long press.
- #imgMenu: 3205 / 1354 (z80) / ~17080, closeImageMenu 17113.
- #chromeTabs: 2066-70 / 773-778 (40px, z77) / paintChromeTabs 8732. cfg.chromeTabs DEFAULT TRUE. In flow, shows while writing.

## (1) On screen while writing, lists folded, default cfg (12786-12878)
In flow: chrome tab strip; header .top; docbar (showDocBar), fmtbar (showFmtBar), inktools (penDetected forces hidden=false 10400); tag row only if tags; audio bar only if recordings. (barMin 22301 starts all false, so nothing is folded "for now". simpleBars only trims buttons.) docfoot hidden (panelsoff).
Floating: jumpBar (right, y348+); secChip + bookChip (faint after 1.1s); edgeStack (left middle); hoverNib ring.
Conditional: endKit at page end; hint ("Panels folded..." on the fold 10435); flowCue on page change; penTip if pen hovers a control; lasso/img/pop menus when used.
NOT by default: favBar (cfg.favBar false). If the user's saved cfg has it on, it shows too.
Nothing listed fades or hides because the pen is writing, except chips' idle tuck (which is chip-touch based, not pen based).

## (2) "Pen writing / near" signals
- body.drawing: add 10489 (after mayDraw; pen, also finger/mouse drawing), remove 10540 (up, only if S.drawing). CSS only cursor (1479).
  TRAP: up() returns at 10536 if S.drawing was nulled mid-stroke (14750, 15296, 15883, 17700), so the class can STICK until the next stroke ends. (S.end 10004 is fine.)
- body.pennear: add 10371 in penDetected 10364; removed ONLY by its timer 10374 after cfg.penAway (1600ms).
  TRAP: handOverToTyping 16088-16093 clearTimeout(ink.penTimer) and sets penNear=false but does NOT remove pennear -> class stuck after a finger touch (>=150ms after pen), until the next pen event. It early-returns in write mode (16069). hoverNib stays visible then too.
- body.penning: toggle 10449 in updateTouchAction from ink.penNear; only refreshed when something calls it (first detection 10398, timeout 10375, setMode 11298, handover 16091).
- penDetected is fired only from wireSurface: pointerdown 10469, pointermove 10496, pointerover 10548 on paper / practice paper. Pen over a floating bar does not refresh it.
- ink.penNear, ink.lastPenAt, ink.lastPenX/Y (10366-68). penBlockingPalm(e) 23782: penNear && age<=penAway+400 && within 100px.
- handsBusy() 7325-7338: pan, glide, chipDrag, swapping(), body.drawing, pinchLive, penNear && <2500ms, lastEdit<1500, lastScroll<350, lastTurn<450. Only used for list refresh (7340, 21787). No class, no event.
- Other body classes: pinching 10673/10773, chipdrag 20486/20527-65, swapping (20335, 21146...), erasing 19392, panelsoff 22223, lefty 23695, keepfoot 12929. No "typing" or "handsbusy" class.
Recommendation: drive fading from a new class set/cleared in one place (stroke start / end + idle timer), not from pennear/drawing as they stand.
Design trap: if a faded bar gets pointer-events:none, pen events fall to the page, keep pennear alive and the bar stays unreachable while the pen hovers near.

## (3) Clamps and overlap
- favClamp 13744 / jumpClamp 14230: x in [4, vw-w-4], y in [4, vh-h-4]; fallback sizes 54x220 / 54x180. Dots: same style (13783, 14284 use 52; bindDotDrag 14203).
- No avoidance at all: not between favBar and jumpBar, not with chips, edge arrows, endKit, header or tool bars. Only the default positions are on opposite sides (x8 vs vw-62).
- Why they can cover the pen bar: clamp floor is y=4 (whole window, not the paper); position:fixed z76 above the in-flow .inktools/fmtbar/docbar/tabs. A dragged or saved position (cfg.favPos/jumpPos, re-clamped to window only) lands on the bars. Default y=28%h=348 may itself fall on the tool bars if header+tabs+docbar+fmtbar+inktools (wrapping at 779px) exceed ~348px: UNVERIFIED, needs a measurement.
- Height: .favbar max-height calc(100dvh - 80px), scrolls (912).
- Traps: buildJumpBar places (14287) BEFORE paintJumpNbs (14288), so the clamp uses the height without notebook buttons; bar can hang past the bottom when dragged low. buildFavBar does call placeFavBar (13846). Resize re-places after 80ms (14133); no re-place when in-flow bars change height.
- buildFavBar is called from paintEdge (22225) and setMode (11297): rebuilds buttons often; any fade state must be on the host element or body, not on buttons.
- lassoOnChrome selector list 14715-14717 names floating things; new floating UI must be added there.
