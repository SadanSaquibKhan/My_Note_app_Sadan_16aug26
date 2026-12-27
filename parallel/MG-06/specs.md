# MG-06: designs, and the jobs that still have to be done

Written 27 Dec 2026 at the pause. Line numbers are those of `index.html` at b210. "Suspect" = found by reading,
not yet seen in a browser. Seven helper jobs were cut off by the usage limit before they wrote anything: they are
marked **START AGAIN**. The user's rule for helpers: simple jobs on Sonnet, difficult ones on Opus, no two on the
same thing.

## 1. The page chip: one speed all the way (P019 to P023)

**Cause.** The body of a page and the join are moved by two different sums. Inside a page the chip scrolls
`height x zoom - screen` (`pageScrollFor` 20021); the rest, one screen height, is squeezed into a small slice at the
join (`driveChipScroll` 20212, `driveChipPeek` 20196). So the speed is uneven. Both sums take a page to be
`pageHeightOf` (22536: 1500 + what was added), while a page with long typed text is taller; and the join strip is
counted by nobody. That is where lines are skipped.

**Design.** One reading position G: how far the top of the screen is down the whole list, as if all pages were laid
under each other (page heights x zoom, plus the join strips).
- chip position p -> G = p x (total - screen) -> page i and offset o in it.
- the mounted page is i: scrollTop = top of the live sheet + o x (real height / height used).
- the mounted page is i+1: the same with the real box of the band above. i-1: the band below.
- further away: open page i directly and land on o.
- freeze the table of heights when the finger comes down (measured ones where known: the live sheet, both bands, pages
  seen in this session; otherwise `pageHeightOf`).
- let the ordinary `pageHandover` (21077) turn the page at its 40/60 lines. The turn keeps the picture still and G does
  not depend on which page is mounted, so nothing can bounce.
- at rest the chip's place is the same sum backwards, so letting go moves nothing.
- the label names the page in the middle of the screen.
- maybe: ease the view towards the target; in a book of 50 pages one pixel of chip is about 75 pixels of page.

**Read first:** HANDOFF.md near line 229: an even mapping was tried and taken back. The reason then: every page turn
was a slow load with a pause after it, so resting near an edge fired needless turns. Since b208 a turn is immediate,
which is why it is worth trying again. Prove it with the test below before believing it.

**Static checks that pin the old design** and must be restated with it: `chips`, `chipsingleflight`, `chipstuck`,
`joinflaw`; `scrollsim`, `scrollstones`, `scrollfreeze-sim`, `strip` and `viewport` name the same functions.

### START AGAIN (Opus): `tests/chipdrag-browser.mjs`
Slow and brisk drag, down and up, each chip. For every painted frame: the finger's y, the label, the mounted page, and
the reading position 40% down the writing area, in page units, independent of which page is mounted.
- frozen: finger moved over 12 px, view under 2 units. back: over 6 units against the finger. jump: one frame over
  3 times the median step and over 60 units. uneven: fastest tenth / slowest tenth of the drag. skipped: a stretch over
  60 units never on screen. label: wrong page for over 250 ms. release: moved over 20 units 600 ms after letting go.
- four notebooks: six ordinary pages; pages with up to 90 typed lines; a section join; ordinary pages at 50% zoom.
- run it on b210 first, at 876 x 1300 and at 779 x 1244 (density 2.25).
- older suites for the chip are on disk but not in the runner's list: `chiprate-browser.mjs`, `chipseam-browser.mjs`. Look at them
  first; they may already hold half of this.

## 2. The section bar must stay at the join (P011)
Before the turn the blue label is the first thing in the band below: right place. After it, `markSectionJoin` (21947)
puts it at the TOP of the band above: a whole page too high, with the name of the section before. So it vanishes at the
turn, and the page above moves by its height (about 28 px): a leftover of P003 at section joins.
- Put it at the END of the band above, after the strip, and name the section of the LOWER page on both sides.
- Same height on both sides, `min-width:var(--page-w)`, and no blue frame round the whole band (it jumps from the lower
  page to the upper one).
- `paintPrevPeek`'s "no page before" branch leaves an old label behind. Patches: `links-search.md`, points 2 and 3.

## 3. A page made longer on one device is short on the other (L1)
`pageExtra` stays on the device (`localMetaKey` 6258). A page lengthened on the tablet and written on below 1500 units is
1500 long on the laptop: that writing lies under the next page, or is cut in the preview band. Nothing is lost, but it
cannot be seen. Design: a NEW small synced record per page, `px:<noteId>`, beside the old one; read again after a pull;
an older build ignores it. Stored data: one new record, no migration.

## 4. Undo and redo (P071)
**A real fault, found by the repaired check** (`tests/undojump.mjs`, the one red line): when a page is left within half a
second of typing, `parkPageUndo` (22981) calls `snapText` (19207), which files the change under `state.noteId`. That
already names the NEW page. So the last typed words cannot be undone after coming back. Ask what is mounted
(`$("body").dataset.noteId`) or hand the id over.
**Suspects:**
- a) `textUndo` (19247) shows the spot, then `globalUndo` (23203) calls `revealCaret` (23144): the caret is gone because the
  page's HTML was replaced, so the page may be thrown to its top.
- b) An undo on another page skips the "opening" guard (8189 leaves out the whole block when `undoReveal` is set): the page
  arrives with the scroll of the page before, and the scroll may turn to its neighbour.
- c) `revealBounds` (23124) scrolls smoothly and is called two or three times; passing a join may turn the page.
- d) Moving, resizing, aligning, locking or cropping a picture is not recorded: undo takes back something older.
- e) `restorePageUndo` (23004) puts back `textLast` from before a sync: an undo could then put old words over newer ones
  from the other device. If the page's words differ from `textLast`, drop that page's text history.
**START AGAIN (Opus):** confirm or clear a) to e) in the browser, and make the table "action -> undo -> redo -> goes to the
spot" for every action that changes a page.

## 5. Pictures (P059, P060, P026)
**Suspects:**
- a) `armHold` (17748) opens the PAGE's menu when a finger rests on a picture; on a selected one both menus open. In
  `armHold`: a finger on `figure.imgblock` opens the picture's menu and selects it.
- b) `imgAct` / `imgPend` (16898 to 17052) end only on `pointerup`: no `pointercancel`, no pointer id. After a cancel the
  picture may follow the next pointer, even a hovering pen.
- c) The corner grip (17008) moves at twice the finger's speed (`* 200`) on a left-aligned or free picture, and the
  left-hand grips do not hold the opposite corner still.
- d) In a working sheet, dragging measures against the main page.
- e) A picture dragged below the foot, above the top or off the right edge: can it still be reached?
- f) Crop at other zooms, with a caption, on a free picture, and when the page is scrolled or turned meanwhile.
- g) `insertImageFile` (16323): where the picture lands, and what happens if the page is turned while it is prepared.
- h) A transparent screenshot saved as JPEG: black background?
- A PDF attached as an icon cannot be undone (P066).
**START AGAIN (Opus):** confirm or clear them in the browser with finger, pen and mouse.

## 6. START AGAIN (Opus): ways writing can be hidden or lost
Page length on the other device (3 above); typed text longer than the sheet; a stroke that runs over the foot or is under
way during a sync, a resize or a turn; typing followed at once by a page turn, a tab, Home, a reload or leaving the app;
`runAfterTurn` putting an older text over a newer one; `checkDraft` (about 23647) replacing newer text; deleting, moving or
duplicating a page with unsaved strokes.

## 7. START AGAIN (Sonnet): floating bars, full screen, keyboard (P092, P103, P054)
- P103, cause known: `cfg.fullLock` is not in the `cfg` defaults, so `loadCfg` never reads it back. `cfg` travels to the other
  device, so keep it in a record of its own that stays on the device (one line in `localMetaKey`). The browser allows full
  screen only at a touch, so it returns at the first touch after opening.
- P092: `tests/bardot-browser.mjs` exists but is not in the runner's list: run it first.
- P054: every way that calls `setTypingEnabled(true)`, `.focus()` or `setMode("type")` without a double tap; in a working
  sheet one tap still opens the keyboard.
- P106: the grey hint on an empty page (`#body:empty::before`, 1738): he does not want it.

## 8. The whole notebook as PDF (P067)
His order: S2P1, S2P2, S2P2w1, S2P2w2, S2P3 (w = working page, right after the page it belongs to).
- **File writer:** `pdfwriter/pdfwriter.js`, a finished draft. `node test.mjs` there: everything passes (3 and 300 pages, order,
  sizes, search in Latin, Greek, maths and Hindi) except that one reader drops the invisible joiner inside a family emoji.
- **START AGAIN (Opus): drawing a page.** Clone the page's HTML with its styles and pictures as data URLs into an SVG
  `foreignObject`, draw it on a canvas twice as large, draw the strokes on top with `drawStroke` in the light colours, save as
  JPEG, `pdfAddPage`. The search text comes from `Range.getClientRects()` in a hidden box of the real width.
- Order: `pageOrder` (21630), then each page's working pages (`worksFor`, `workOrder`), names from `workingName` (5378).
- Height = the largest of the sheet, the typed text and the ink: nothing written may be cut.
- Check in the made file: pictures, handwriting, typed text. `fullInkImage` (17188) places ink by an old sum: do not copy it.
- Short notes are not in his order: leave them out and say so.

## 9. START AGAIN (Opus): `tests/faulthunt-browser.mjs`, ten minutes of random actions
Options `--minutes`, `--seed`; the same seed gives the same actions. Two sections, eight pages, pictures, a long typed page,
a lengthened page. Actions: pen strokes on this page, on a neighbour, during a glide; erase; type; finger and two-finger
scroll; pinch; both chips; open pages; bursts of undo and redo; working sheet opened, written in, closed at once; a sync
arriving at any moment (`outsideChange()` in `bandink-browser.mjs`); lists folded; tablet turned; picture dragged; page added;
reload. After EACH step: every stroke exists once, on the page that was under the nib; the first strokes are unchanged; typed
words are on their page only; ink and page lie on each other; the page on screen, the address and the chip agree; one finger
still scrolls; no error. A failure prints the seed, the step and the last 12 actions.

## 10. Tabs, last place, sections, links, search
Findings with patches: `tabs-places.md` and `links-search.md`. The ones he will notice:
- a page opened again starts at its top: `nplace:` is written and never read (P068);
- a section does not remember its last page unless it was left by tapping a section (P068);
- a title with an ending ("S1P2_alpha") falls to the end of its section and blocks "insert page" there (P070, P073);
- a search result opens the page but not the word;
- a pasted link's way back points to the old caret, not to the link (P069);
- small: the paper clip in the page list prints two odd letters (22145: `"\u1F4CE"` should be `"\uD83D\uDCCE"`).
