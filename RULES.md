# RULES — how Margin works inside, part by part, and what must never be undone

**Do not read this file through** (28,000 tokens, and they are dear to the user). `grep -n "^### " RULES.md` shows its parts: read those you work on.
**Before you change a function: `grep -n "<its name>" RULES.md`.** The rules name the functions they are about.
Until 30 Dec 2026 all this stood in `AGENTS.md` and `CLAUDE.md`; where an older note says "see … in `AGENTS.md`", it means this file.
Whoever changes something a rule describes changes the rule here, in the same commit. A new part of the app gets a part here: short, with the names of its functions, what must never be undone and why, its tests.

## Architecture, by the numbers

- `DB_VERSION` (IndexedDB schema version) — stores: `meta`, `notebooks`,
  `notes`, `assets`, `practices`, `groups`. Indexes: `by_notebook`, `by_tag`,
  `by_edited` (notes), `by_note` (assets, practices), `by_order`
  (notebooks), `by_parent` (groups).
- `CFG_REV` — one-time settings migrations, run once per rev bump via
  `migrateCfg()`. The full `cfg` defaults object (search `var cfg = {` in
  `index.html`) is the single most useful place to see every user-facing
  toggle that currently exists — it's self-documenting with inline comments.
- The file is organized into clearly numbered/titled comment sections
  (search for `/* ----`) — there are roughly 150 of them, covering
  everything from `the page is a page` and `the favourites bar` near the top
  to `boot` at the very end. **Grep for `/* ----` before assuming a feature
  doesn't exist** — it very likely does, under a section header that
  describes it in plain English rather than a technical name.

### Ink / drawing

- Pointer Events throughout, `touch-action: none` on drawing surfaces,
  capture-phase document listeners so a barrel-button press or long-press
  reaches the app even when the pointer started over a toolbar.
- Canvas rendering via `ctx.setTransform(dpr*zoom, 0, 0, dpr*zoom,
  -scrollLeft*dpr, (pad-scrollTop)*dpr)` — every stroke coordinate is in
  page space, converted to screen space at paint time.
- Stroke smoothing: a cardinal/Catmull-Rom spline through every recorded
  point (not between them — early versions cut corners literally, which the
  user rejected), tension controlled by `cfg.curvePct`. A separate
  stabiliser (`cfg.stabilise`) lags the drawn line toward the nib
  exponentially, converging by construction (see `handwriting.mjs` for the
  math proof).
- Shape auto-correction (`cfg.shapes`): resample the closed path to N
  points, detect corners by turning angle, classify by corner count +
  shoelace-area/bounding-box ratio into square/rect/rhombus/triangle/circle/
  line. Verified against wobbly, gapped synthetic input in `shapes3.mjs` —
  this went through several complete rewrites before it matched Samsung
  Notes' behavior; don't simplify it without re-running that suite.
- Even thickness (`cfg.pressure === "off"`): the chosen nib size stays put.
  Reached from the **Even** button next to the thickness dots, from the
  checkbox on the pen popover, and from Settings. New strokes store a flat
  `0.5` so they stay even later if pressure is turned back on; speed-for-
  pressure is also skipped. Turning Even off restores `cfg.pressureLast`
  (the last light/normal/firm feel).
- **The S Pen side button — read this before touching it again.** Rewritten in
  b230 from Chrome's own source, after a dozen builds on guesses ("Samsung takes
  the button", "the pointer is renamed to eraser"; neither is what happens on his
  tablet). What Chrome on Android does while the button is held:
  - *In the air:* `pointermove`, `pointerType "pen"`, **`buttons 1`, pressure 0**
    (Android's stylus button is mapped to the left mouse button). It is not a
    nib on the glass: `airButton(e)`. Some tablets send nothing at all.
  - *The nib lands with the button down:* `StylusTextSelector` keeps the whole
    touch and **selects text** from the landing place to the pen. No
    `pointerdown`, no move, no lift reaches the page. Where nothing can be
    selected Chrome takes the nearest text that can, however far away ("the
    text gets selected although I am away from it"). The lift is a `contextmenu`
    of a *mouse*; a tap without moving gives a long-press `contextmenu` only.
  - *The button pressed when the nib is already down:* a touch always says
    `buttons 1`. No web page can see it. Do not promise it.
  **The way round:** `.pengrid`, one for the page and one for the sheet, is a
  sheet of tiny letters of one size inside a box whose *clip* hides it. Chrome
  looks for a selection's place without minding clips (`kIgnoreClipping`); a tap,
  a finger, hover, the reader and print all mind them, so nothing else ever meets
  it. Each `selectionchange` in it is a place on the glass (`pbPlace`), which goes
  into the app as a synthetic pen event with the eraser end down (`pbFire`,
  `buttons 32`): rings, cutting, page joins, Undo and saving are the ordinary
  eraser's. The selection is collapsed after every step, so nothing is ever
  marked. `contextmenu` is the lift (`pbMenu`); a tap with the button erases what
  is under the nib; a rub that stands still for 1.5 s is written down. If a
  Chrome minds the clip after all, the sheet is laid open while the button is
  held, and the device remembers it (`margin-pensheet`).
  **Never:** give `#body` or `#pracText` selectable text while `body.penning` is on
  (they say `user-select:text` themselves, so a rule on the sheet around them does
  not reach them: that was the marked word); put the sheet into the page's own
  markup, its copies or its print; turn `penNibOnGlass()` back to "buttons 1 is
  contact"; narrow `isPenType(e)` to the string `"pen"` (Windows does rename the
  pointer); count width/height as contact.
  Android only (`pb.on`; `openTab({ android: true })` in a test). `tests/_chromepen.mjs`
  acts Chrome's side of it (air, landing, selection, menu) and
  `sidebutton-browser.mjs` uses it; `penhold-browser.mjs` is the pen of a Windows
  machine, which does send its button to the page. On the device: Settings → "What my pen reports" counts rubs,
  places and lost ones (`penNote`, `penTrail`): ask for that picture first.
  **Resting the nib** is the other way (hold still ≈ half a second): judged by the
  room the mark takes (≤ 6 px), not by how many points came in, because a hand
  trembles; nothing goes until the nib moves 5 px, and lifting without moving
  costs nothing.
  **Since b211 the button is a STATE, not a press** (`cfg.penBtnMode`, "hold" by
  default, "toggle" in Settings for the old way): it erases for as long as it is
  held, as in Samsung Notes. `followButton(e)` is called from `applyPenButton` on
  every pen event; at `pointerdown` the touch takes the tool the button says and
  **keeps it until the nib lifts**. While hovering, the tool follows the button
  (40/60 ms to confirm); a pen that goes out of sight is the pen again after
  900 ms. What comes back is the tool that was in hand, and an eraser picked from
  the bar is never switched off by the button.
  The older design, which "toggle" still uses: entering "erase mode" (the renamed pointer, or
  `buttons & 32`) is the *press*, counted once on the transition — it must
  never be tested per-event, or every nib-down reads as another press, which
  is the old "press it then touch the screen and it flips back". `buttons`
  bits 2/4 are the button proper; a bit that lasts one sample while hovering
  is noise and is confirmed ~40ms later. A `contextmenu` while the nib is on
  the glass is *never* the button — `penHold` already knows whether the pen
  actually stayed still, and if it moved that contextmenu is Android being
  noisy about a slow letter. `keydown "Unidentified"` is not the button
  either (Android's IME emits it constantly).
  All three eraser gestures — side button, hold-the-nib-still, double-tap —
  go through **one** gate (`eraserPress`), **one** clock (`PRESS_ONE_MS`),
  and **one** memory of the tool to come back to (`eraserReturn`). They used
  to be three machines with three memories and two clocks, and they undid
  each other; a single physical press could get through two doors and cancel
  itself, which looks exactly like a button that does nothing.
  `penNibOnGlass()` must not count `width`/`height` as contact — a hovering
  pen reports a 1x1 patch too — nor `buttons 1` with pressure 0, which is the
  side button in the air.

### Continuous page scroll (the hardest, most-iterated feature)

The user wants scrolling between pages to feel exactly like Samsung Notes:
both neighboring pages partially visible while you scroll across the
boundary, no jump, no clipping, in both directions. This took many rounds to
get right; the root causes, in order of discovery:

1. A page's real height is `max(inkDepth + 400, pageFloor)` — a page is as
   tall as its **handwriting** reaches (`growForInk()`), not as tall as its
   typed words. The **preview band** that shows the neighboring page while
   you scroll toward it only measured the neighboring page's *words*, so a
   handwriting-heavy page's preview was far shorter than the real page —
   clipped at the bottom while scrolling toward it, then springing to full
   height the instant it became the live page. This was the core cause of
   the "sudden jump," worst going backward (up) because the whole page sits
   above the eye at that point. Fixed by giving the preview band the exact
   same height formula as the live page (`pageHeightFor()`, shared by both).
2. An empty/new page must not collapse below the sheet floor
   (`--page-h`, 1500px — taller than A4, A4's width) — it briefly did,
   producing a tiny stub page instead of a full sheet like Samsung Notes.
3. A remaining once-per-transition micro-glitch is reduced by caching each
   page's measured ink depth (`pageInkDepth`) as it's seen, so a page you've
   already visited this session is pre-sized instantly when it re-enters a
   preview band, instead of sizing correctly only after its strokes finish
   loading a frame later. The first time you ever see an unvisited page,
   this cache is empty, so a small settle may still show there — flagged to
   the user as a possible next thing to chase if it persists.
4. The scroll-position handoff when a page swap actually happens
   (`handover.pending` → `finishHandover()`) re-anchors to the specific
   on-screen block the user was actually looking at (not just "the top of
   the new page"), settles over several animation frames rather than one,
   and no longer waits on the IndexedDB save + list refresh before turning
   the page (the save now happens in the background instead of blocking the
   swap).
5. Both preview bands (`prevPeekBody` / `nextPeekBody`) render the real
   neighboring page's real HTML through `previewHtml()`, with ~55 CSS rules
   deliberately duplicated so the preview shares the exact same layout rules
   as the live page (headings, lists, code blocks, callouts, todo items,
   rules) — a preview that lays out even slightly differently than the real
   page reintroduces the jump at the join.

If the user reports a scroll jump again: don't assume it's back to square
one. Ask (or infer from their description) which direction, and whether it's
the very first time crossing into that particular neighboring page this
session (cache-cold) or a page they've already been to (cache-warm) — the
fix should be complete for the warm case.

**The two nav chips (`#secChip` blue = this section, `#bookChip` grey = the
whole notebook) are one scroll bar over all pages (b229).** Asked for six times.
Until b228 the body of a page and the join were moved by two different sums, so
the page crawled, raced over the join and stood still at both ends of it, and each
repair left another fault. Now there is **one number, `p` from 0 to 1**: how far
down all the pages of the list, laid under each other with the lines between them
(`chipMap`). The place of the chip on its track is `p` and nothing else; the spot of
the screen it speaks of goes along with it (top edge at 0, middle at a half, bottom
edge at 1), so 0 is the head of the first page at the top and 1 the foot of the last
one at the foot.
- `chipRead` reads `p` from what is **drawn** (`pagesHere`: the page in hand and the two
  bands), `chipPut` puts the view there with a scroll. The same sum forwards and backwards:
  never add a second one beside it.
- **One loop moves the view** (`chipRun`, `chipTick`), some forty milliseconds behind the
  finger, or a slow hand would move the page in jerks (one pixel of the finger can be seventy of
  the page). While it runs `pageHandover` turns nothing by itself, only when `chipStep` asks, in the
  same frame, with the view in its place, by the same 40 / 60 lines as under a finger, and always
  as a light turn. A page turn keeps the picture still, so `p` does not even know about it.
- A page that is not next door is opened (`chipFar`), one at a time, and lands where the finger is
  **by then** (`chipLand = { id, map, p }`, `chipLanded`). One that never comes is written off after
  `CHIP_LOAD_LOST_MS`, or one failed read would freeze the rest of the drag.
- While a chip is held its table stays as it was when it was taken (`map.len`); a typed page that turns
  out longer (`pageSeen`, `chipLong`) goes by whole, a little faster, and nothing shifts under the finger.
- A typed page not seen yet is taken for as long as its lines say (`typedUnits`, `pageGuess`; how tall a line is, is learnt from the long pages seen: `guessed.k`). Without that it
  counted as one sheet and went by at double speed the first time.
- At the same height (always on the first and the last page) the folded blue chip stays out (`chipTuckX`): it left a strip of ten pixels of the grey one to take hold of.
- Which page is scrolled is decided by what is **mounted** (`$("body").dataset.noteId`), never by
  `state.noteId`: those disagree for a few hundred ms after a page is asked for.
- `listProgress` returns **-1** for "this page is not in this list", which is not the same as 0
  ("you are at the top"). `sectionPageList` follows the open page's own section, not whichever section
  the panel happens to show.
- A drag that never gets its `pointerup` is ended by `lostpointercapture` and by a document-level listener.
- Test: `chipdrag-browser.mjs` looks at every painted frame: never still under a moving finger, never
  backwards, one speed, no line passed over, the number names the page in the middle of the screen, the
  handwriting lies on its page, letting go moves nothing.
- Lasso hit-tests (`elPageBox`, `lassoInCatch`, `lassoHitHandle`,
  `pageToClient`) must call a file-scope `zoom()` / `zoomOf()`. The only
  `zoom()` used to live inside `makeSurface`, so a corner tap threw and
  nothing moved — minus then "unlocked" resize by shrinking the box. The
  popup bar must sit **beside** the catch (right, then left, then below),
  never on the north handles. `lasso.drawn` travels with move/scale or the
  old words stay a ghost hit-zone.
- The two chips **overlap by about half** when they share a row (blue at
  `right:40px`, grey at `right:8px`) so they can sit on the screen edge
  instead of out in the writing. Labels are short: `"S2  3/6"` and `"3/12"`.
  After `CHIP_TUCK_MS` (1100ms) of not touching either, both tuck toward the
  edge by `CHIP_TUCK_FRAC` of their own width (~half still showing). Touching
  a tucked chip wakes **only that one**; a tap on a tucked chip must not also
  jump to the start/end of the list (that jump is for a tap on one already
  out). `placeChip` composes tuck X with `translateY(-50%)` via
  `applyChipXform`. Left-handed layout mirrors to the left edge.

**The finger crossing a join.** `fingerPanMove` scrolls to `pan.top` minus how
far the finger has travelled; the swap rewrites `scrollTop`, so that sum then
describes a page that is gone and the next twitch throws the page ~900px. Any
code that moves the scroll under a finger that is still down **must rebase the
pan** (`rebasePan()`). Do not zero `pan.vx`/`vy` or set `pan.noGlide` there —
that is the "momentum dies at the join". A running fling is stopped only so
its frame can be restarted after the re-anchor (`handover.glideCarry` at 0.7).
The old dump-to-the-heading was stale `pan.top`, not the leftover speed.
The backward target is computed **once** before the settle loop: `pageBottom`
keeps moving for several frames as bands hydrate, so re-reading it each frame
moved the target ~200px under the correction chasing it.

**Opening a page never scrolled it anywhere** until b128. Nothing in the
opening path writes the scroll, so a page opened from the list inherited the
previous page's offset (measured: 3502px instead of the top), which from a
short page lands inside the *following* page's band and turns the page for you.

**Only the newest render may finish** (`renderSeq`). `state.noteId` moves
synchronously, `state.note` asynchronously; without the guard an older render
lands after a newer one and the app is split across two pages.

### The light page turn (b208) — a scrolled-to page is mounted, not loaded

Until b208 every join ran the whole of `render()`: eleven reads of storage
(three of them `getAll("notes")`), a cursor over every asset, every list
repainted, every picture revoked and re-read, the handwriting set to `[]` and
read back. The cost grew with the **library**, not the page — measured with 500
pages: 186–403ms with the screen mid-swap at every join and the ink up to
2,797px off its page. No amount of care in re-anchoring the scroll afterwards
could hide that, which is why so many earlier builds each fixed one symptom of
it.

- **`warm`** holds the pages near you: `warm.ink[id]` (strokes + erasures) and
  `warm.img[assetId]` (an object URL, with its size). `warmNeighbourInk` fills
  it for ±2 pages whenever a page settles; `warmTrim` keeps ±3.
- **`openPage(n, true)` → `lightOpen(n)` → `lightMount(rec, mine)`**: the note
  record comes from the list already in memory, the ink and pictures from
  `warm`, and `paintDoc()` runs with `lightOn = true` (which keeps pictures by
  address and skips the bookkeeping). It is **synchronous** when the ink is in
  hand — no frame is painted between leaving one page and standing on the
  next — and `finishHandover` finishes it in a single pass (`settleLight`).
  Anything that throws falls back to `render()`.
- The slow work still happens, **afterwards, when hands are off the page**:
  `afterTurnSoon` / `runAfterTurn` (recents, lists, cover band, `markRevised`
  after checking storage), `refreshListsSoon` (the re-read of the library after
  a save), both gated by `handsBusy()`.
- `warmDropAll()` must be called whenever storage changes underneath: a sync
  pull that applied rows, another window's "changed" broadcast, an import.
  **A new path that writes notes or ink from outside the open page must call
  it too**, or a turn will mount a stale copy.
- **`turnToBandUnder(e)`** runs on pen-down before the stroke begins: a nib that
  lands on a neighbour's band makes that page the live one first. Without it
  the stroke is stored on the page above, past its foot — it shows while that
  page is in hand, vanishes when the other page takes over, and comes back on
  scrolling back (the user's exact report, twice). **b210 made it unconditional**,
  because b208's version was refused without a word in three cases:
  - *The neighbour's ink was not in `warm`.* `warmDropAll()` runs on every sync
    pull that applied a row (a "wrote" message from another window drops the ink of the pages it names), and
    nothing refilled the cache until the next page turn — so with sync on, the
    turn was refused most of the time. Now `warmDropAll()` → `warmBackSoon()`
    reads ±2 pages back (after `whenInkWritten()`: this window's own ink writes
    are counted by `inkWriteBegin/End`, because reading a page back before its
    write lands would install the older copy) and repaints both bands' ink; and
    `turnNow` mounts the page **even when its ink is not in hand** (`lightForce`
    → `lightOpen` → `lightMount`; the ink follows through `loadNoteInk`'s
    waiting path, and a stroke begun meanwhile is kept as `early`).
  - *The nib hit the strip between pages, its label, or the band's heading.*
    Which page is under the nib is asked of the screen (`pageUnder(y)`), never of
    `e.target`. The strip is shared: the half nearer each page is that page's.
  - *A turn was in the air.* A light one is overtaken (`renderSeq`). A page being
    opened the long way is half-built: `turnToBandUnder` returns **-1** and the
    pen-down **starts no stroke** (and says so) rather than storing it somewhere
    it was not written. Keep that: a refused stroke is rewritten in a second; a
    misplaced one is found weeks later.
  - The target page is the one the band is *showing* (`data-for` on the band's
    ink canvas), not "the neighbour of `state.noteId`" — the latter has already
    moved on while a turn is waiting for its ink.
  `tests/bandink-browser.mjs` writes on the neighbour in every one of those ways
  and reads storage. Its `outsideChange()` (a BroadcastChannel message) is the
  cheap way to reproduce "something arrived from sync" in any suite.
- `MarginDiag` (`window.MarginDiag`) counts `lightTurns` / `fullTurns` and
  times them; the browser suites read it. It is read-only — never make the app
  depend on it.

### What is written is always seen, once, where it was written (b232)

His fifth change (29 Dec 2026): something is there while he scrolls and gone when he scrolls on, "this is just one example … try to solve all of such bugs …
scrolling, zooming out, zooming in … should be flawless". A test that does things at random (`monkey-browser.mjs`, below) found six causes; keep all six closed:

1. **A band without a page has no ink.** `#prevPeekInk` / `#nextPeekInk` are canvases with a size of their own and do not shrink with their band. Wherever there
   is no neighbour, call `emptyPeekInk(id)`. Without it the first page's handwriting stood twice, 13 px apart, after every return to it.
2. **A neighbour's canvas is as large as its handwriting, not as its page** (`paintPeekInk` → `fit` with `inkReach(strokes, r, z, below)`). A stroke belongs to one page
   and may lie past its edge; the page in hand draws all of it, so the band must too, or it is gone when the page turns.
   Its picture stays until the new one is there when only its strokes are fetched anew (`cv._shows`, b264): cleared first, both neighbours went away for up to half a second whenever something came by sync (`big-18-blink-browser.mjs`).
3. **`.peekink` lies above pictures that were dragged** (z-index 6), as `#inkLayer` lies above the live page's.
4. **A stroke gets the page it lies on** (block "handwriting goes over to the page it lies on"). Dragged across the join with the lasso: to the page its middle lies
   on (`lassoCross`), one step for Undo (`op.over`). Eraser and lasso take hold of a neighbour's stroke that lies here (`takeGuests`). Writing under the end of the last
   page makes a new page there and goes on to it (`underEnd`, `pageAtEnd`). Beside the paper (more than 16 px) nothing is written (`offPaper`), and a line says so; the same beside a sheet since b265 (`besidePaper`): lying down it has the desk on both sides, and what was written there was out of sight when the tablet was held upright.
   The page it goes to is saved first; then the stroke is marked erased on the old one. **Never call the bin's button for this**: from five things on it asks.
   `inkHoldSave` asks again who holds the page (live surface or warm one) at the moment of saving.
5. **No grey frame while the fingers close.** `pinchRoom(on)` makes the scroller larger than the window (`PINCH_ROOM` on every side where the page goes on) for as long as
   two fingers are down. `watchPad`'s observer and the scroll tick stand down meanwhile (`pinchLive.on`): measured through the scale they moved the page.
6. **An empty Margin has its place from the first start** (`pinFresh`, b249: `inkPin` = 41, `lastEdited` 1, so that it loses against every other device's number; only while `C.anyInk()` finds nothing). So every library a test makes is fixed: a test that needs one from before calls `forgetPlace(cdp)`. For the older ones:
   **the tablet fixes the handwriting to the paper by itself, once** (`pinByItself`; Android only; mark `margin-autopin`, record `inkPin`). A pin he set or took away
   is left alone. Without a pin, turning the tablet moved all handwriting by a quarter of a page.

`creepStop()` runs at every touch: the page used to creep on under a finger after writing at its foot.

**Small shapes** (`shapeOf`, `roundOne`): every kind but the free curve is tidied from 14 px on, after 750 ms of rest. A small drawing is looked at from farther off
first (a hand trembles as much in a small triangle as in a large one); that look may find corners, never an ellipse, or an "a" becomes an egg.

**`tests/monkey-browser.mjs`** writes, erases, drags, scrolls, pinches, turns pages and types at random, and after every step compares what is on the screen with what
is stored: each stroke is seen, once, at its place. Same seed, same run: `SEED=7,8 STEPS=45 SAY=1 OUT=<folder> node tests/browser-run.mjs monkey`. Run it with
three or four new seeds after every change to scrolling, zoom, the ink layers or the page turn; it finds what nobody thought of.
At double density take pictures with `clip: {…, scale: 1 / DPR}`, or places on the picture are not places on the page.

### Words stand where he taps; the end of the last page; names of the buttons (b233)

- **A double tap with the finger types there.** `caretAtPoint` → `placeAt(x, y, host)`: on empty paper a paragraph is made with its own height on the page
  (`data-top`, snapped to the ruled lines, and inline margins). `keepTops(host)` holds every such paragraph at its height when words above it grow or shrink: call
  it after anything that changes typed words by script. Lists and headings made from it inherit the place. An abandoned empty one is taken out again. Near the foot
  its margin is worked out so that the page does not grow. Older builds show the paragraph at its place, by the margins alone.
  In "Type" one tap does it (`blankPage`, `canTapType`). The finger's two taps at the foot no longer lengthen the page; the pen's still do (`tapGrow`).
- **The last page pulled up past its end brings a new one** (block `pull…`, `#pullNew`; `pan.fromEnd`: only a pull that began at the end). `pullTake()` makes the
  page and slides it in; the button at the end of the last page uses the same. A throw that ends there makes none.
  **Where the page gets shorter at its end, move the view first and shorten then** (`pullShow`, b244). If the browser has to cut the scroll short itself, it keeps the old
  place as its anchor and jumps there as soon as there is room again: 70 points under the nib, when he pulled there and at once wrote under the page.
- **The page he took stays in hand until HE moves the view** (`handKept`, `handover.mine`, b244): the pen or two taps take the next page while the one above still fills most of the screen, and
  then the view moves by itself (with the typing line, a little near the foot, for Undo). `pageHandover` turns the page only for a finger, a throw, the wheel, the scroll bar, the page chips and the
  pull at the end while he types, or while the view stands about where he took the page. A new way to move the view by hand has to be added to `movedByHand`, or it turns no page while he types.
- `chipTrack()` keeps the page chips clear of the lower corner, where "+ page" stands.
- **Names of buttons** (`hintOver`, `hintNow`, `hintShort`, `HINT_SHORT`): the name and nothing else, never more than thirty letters. Any sign of the pen above a
  button starts the wait (380 ms, mouse 600); "gone" counts only if nothing follows within 260 ms, and when the time is up it is asked what is under the nib then:
  a pen in the air reports less steadily than a mouse. A button held for 650 ms says its name and is not pressed (`holdMeans` lists where holding means something).
- Tests: `typehere-browser.mjs`, `pullnew-browser.mjs`.

### The open notebooks, bars pulled to size, one lasso (b234)

- **Under 1100 px of width the notebook tabs are one button** (`#nbPill`: name and how many are open; `body.nbone`), and behind it stands the list (`nbRows`: name, last page,
  a cross). Wider, the tabs stay tabs. The same list opens from the shortcuts bar. `nbMarks` gives the round buttons there one to three letters that tell them apart.
- **Both floating bars are pulled larger and smaller by their lower end** (`barSizer`; `cfg.favSize`, `cfg.jumpSize`, 20 to 72 px, down to 10 in Settings). Everything on a
  bar is reckoned from `--fav-size`: give nothing on it a size in pixels. Size and place belong to the device (`BAR_KEYS`).
- **One lasso.** `ink.lassoShape` (`free` or `rect`) is chosen in its window; the button shows which of the two it is (`paintLassoShape`). `oneLasso()` turns an old
  `lassobox` on the favourites bar into `lasso`.
- A window opened from an upright bar stands beside it (`m5Place`).
- Tests: `barsize-browser.mjs`.

### A page that has just been opened is put in its place first (b210)

Opening a page (from the list, a link, a cold start — not by scrolling) has to
read two things from storage before the page can be put where it opens: its own
zoom (`zr:<id>`) and the place it was left at. Until b210 nothing protected that
gap: the scroller was still wherever the last page had left it (at a cold start:
0, the very top of the band above), and anything that moved the scroll in it —
the page's own zoom being applied was enough — found "the page above fills the
screen" and `pageHandover` turned to it. **You opened page 6 and were on page 5.**
- `opening = { id, until }` is raised where `paintDoc` starts the opening
  placement and lowered when `restoreScroll` has finished (or the opening is
  overtaken). `pageHandover` returns at once while `openingNow()`. It is a
  **clock as well as a flag** (1.5 s), so it can never be left standing — see the
  gotcha about latches.
- In the same `paintDoc`, once the band above has been painted, the scroll is
  set to the page's own head (`prevPad() - topInset`), so the first frame of an
  opened page shows that page. The remembered place follows a moment later.
- A place may be less than nothing (b264): the foot of the page above is in sight, and the head of this one stands up to `PLACE_UP` of the screen down. It comes back so; on a smaller screen it is cut to what does not turn to the page above. Its foot may stand as high as `PLACE_UP`, too (the next page takes over at 40 in a hundred): it was cut at 55 until b264, and came back lower.
- `tests/openpage-browser.mjs`. Left as found: on a narrow screen the head can
  sit some tens of pixels off for a frame or two while the page's zoom lands.

### The app does not reload itself under your hands (b210)

`controllerchange` (a new build's service worker taking over) used to call
`location.reload()` at once: mid-sentence, and at the cost of a whole recording,
which lives in memory until Stop. `reloadIsSafe()` now gates it: nothing being
recorded or played, nothing dirty, saving, loading or being drawn, no finger
panning — and the app hidden, or untouched for 20 seconds. The notice's own
Reload button refuses during a recording and flushes first otherwise.
**Any new kind of work that lives only in memory must be added to
`reloadIsSafe()`.** Added on 31 Dec 2026: letters that arrive without a key or a
touch (`input`), an open window or a small field with something typed in it
(`halfTyped`), saves of sheets and handwriting still in the air, a recording that
is not on disk (`recOnlyHere`). The notice waits until no other sentence stands
there (`newIsHere`). `say(msg, word, deed, no, pageId)`: the button belongs to its sentence, and with `pageId` to that page: on another one the offer goes.

### Bad moments: two windows, the microphone, a week offline (31 Dec 2026)

- **Never read a record and put it back whole.** One record: `modify`; several: `modifyAll([[store, id, fn], …])`,
  read and changed inside one step. Get, then put wrote an old copy over what another window had just saved.
- **Every write is told to the other windows** (`C.onAny` → "wrote" → `takeHeard` → `syncApplied`), 250 ms later, only which
  records; a hidden window reads nothing until it is looked at. `light` = only a page's clock moved, nobody is told.
  Something kept in memory for the whole run (settings, pens) must be read again in `syncApplied` (it hears the other windows and the other device), or its next save is an old copy.
- `bases[id].rec` is the page as this window knows it: a page erased for good elsewhere is put back from it when he writes on it
  (`saveNote`, `pagePutBack`). Pages whose notebook came back without them are listed in Recently deleted (`left`) and never erase themselves.
- **A recording is let go only when it is on its page.** Refused pieces wait in `rec.owed` and are offered before the next one
  (`payPieces`); after Stop it waits in `rec.waits` and is offered every six seconds. The window that records holds the lock
  `margin-rec-<sid>` until then; `recoverRecordings` never touches a recording whose lock is held.
- Chrome ends the sound (`ended` on the track) when the permission or the plug goes, and does NOT stop the recorder: the app does.
- **Dates:** a time that lies ahead was written by a wrong clock and counts as "long ago" (`since`). `clockSteady()` stands before
  `purgeExpired`: after a jump of the clock Recently deleted is left alone for three days.
- `sw.js`: an answer of 400 or more is never shown nor kept in place of the app; a net that does not answer in four seconds is
  not waited for.
- Tests: `badrun-browser.mjs` (`BADRUN_ONLY=windows,update,offline`), `badrun-mic-browser.mjs`.

### Recordings and working sheets: nothing lives only in memory (b210)

- **A recording is on disk within 4 seconds of being spoken.** `rec.mr.start(REC_SLICE_MS)`;
  every piece goes to `recStore` — a database of its own, `margin-rec` (`sessions`, `parts`),
  deliberately outside the notes' database so that sync, backup and older builds never see
  it. Stop builds the file from memory as before, saves it (`C.createAudio`), and only then
  drops the pieces. `recoverRecordings()` runs 2.5 s after start-up: any session left behind
  is assembled and saved the ordinary way — unless its last piece is younger than 15 s (a
  recording being made in another window), or the same `startedAt` is already saved.
- **`webmWithDuration`** writes the length into the WebM header (a recorder that writes in
  pieces never does). It only touches the layout Chrome writes — a Segment with no stated
  size — and hands anything else back untouched. Do not "simplify" it to always patch.
- `cfg.recKbps` (32) is what the recorder is asked for; Chrome honours it (measured: 23 at
  the 24 setting, ~121 when left alone). Old recordings are not touched.
- **`flushPractice` writes a sheet's ink only when `!pracSurface.loading` and
  `pracSurface.owner === id`** (and, from b212, only when it changed). A sheet opens with an
  empty list and its ink arrives a moment later; the save used to write that empty list over
  the real one. A failed read is retried and then leaves the pen refused — never an open sheet
  with an empty list.
- A short note has `covers`, not `worksFor`: anything that asks "is this a sheet page" must
  accept `C.isSummaryPage(rec)` too (`openPracticeById`, `loadDockTabs`).

### The recording and its player (b226, by MG-03's plan)

Everything stands in one block of `index.html`, "a recording, and hearing it again"; the pieces on disk are still those of b210 (above).
- **One clock.** What is written has the time of the clock: a stroke in `t`, a typed line or a point of a list in `data-at`. A recording has its start on the
  same clock, the pages that were open (`pages`), and its pauses (`pauses: [{ at, ms }]`, only where there were any). The file holds no pause, the clock does:
  **always go through `C.offsetInAudio` and `C.momentInAudio`**, never reckon with `startedAt` by hand. `name` is optional too. Older builds pass both fields over.
- `data-at` is the moment a line was BEGUN, set by `stampCaretBlock` while recording, never on lines that were there before. (Builds up to b225 stamped every
  old line when Record was pressed: lines sharing one moment are therefore not taken for writing, `playLine`.)
- **The page follows** (`followAudio`, `playTurn`, `playReveal`): newest stroke or line not later than now, on the page of `playTrack`: pages open for less than two
  seconds with nothing written there were only passed. It turns with `chipLand` + `openPage(id, true)`, the light turn, so nothing goes on the Back list, and moves only
  when the words leave 22 to 72 hundredths of the view, never so far that `pageHandover` would turn (45 / 55 against its 40 / 60).
- **A hand comes first.** Six seconds after the last touch or wheel (input events, never `scroll` events: the app makes those itself); after a page turn of his own until
  the sound comes to that page or he presses "Back to the sound" (`follow.away`). `asked` = he asked for the place (slider, ten seconds, a word): then at once, also when paused.
- **What comes later is faint** in `S.redraw` itself (`playLate`), so a scroll never shows it in full for a moment. Nothing of that is stored.
- **A tap never starts sound.** It shows `#hearHere` beside the word; the button plays. While something plays the tap itself goes there. Only a real tap counts (`hearTap`:
  350 ms, 12 px); a tap that meant a word does not raise the keyboard (`hear.eat`).
- The player is ONE row over the whole width, there only while something is open. Nothing about recordings may appear or vanish with a page turn: that made the page jump.
- `recListen` reads the level: Android gives the microphone to the app in front and lets the other one record silence without any event.
  For a lecture echo cancelling and noise removal are off (`recSound`, `cfg.recFar`): they are made for a mouth close by.
- Tests: `recfollow-browser.mjs` (a made-up lecture, `_lecture.mjs`), `recplayer-browser.mjs`, `recsafe-browser.mjs`, `soundstays.mjs`, `audio.js`.

### A recording made shorter, sent, forgotten (b253, his change 28)

- **`cut` in the record** (optional, `[[from, to], …]` in seconds of the FILE) says what is passed over. The sound stays whole: "The whole recording again" is one tap, nothing travels to the other device, a build before b253 plays all of it.
  Two measures, never mix them: a place in the file (`currentTime`, `C.offsetInAudio`, `C.momentInAudio`) and the place shown, without what is cut away (`C.soundShown`, `C.soundPlace`, `C.soundKept`). `C.soundGone(a, sec)`: is it cut away, and where does it go on.
  The player asks in `playSkip`; `C.audioAt` gives nothing for a word whose sound is gone.
- **Whatever leaves Margin is really cut** (`C.soundMade`): sending, saving as a file, a notebook for somebody else. What cannot be cut (not Chrome's WebM) does not go at all, and that is said: what he cut away never leaves by accident.
- **The file** (`soundParse`, `soundTake`, `soundWebm`, `soundOgg`): packets of Opus are left out and the rest counted anew; nothing is decoded. Out it goes as Ogg: WhatsApp, phones and Windows play that, WebM is taken for a film.
  `soundClock` turns a part taken out into a pause, so that every word is found at its sound again.
- **The window** (`cutOpen`, `ct`; b255, his change 29: "I should be able to listen to it while shortening"; b258, his change 30: "it is not very clear, like which I want to select, which I want to remove"). **Two handles mark a part, two buttons say what happens to it:** "Remove the marked part", "Keep only the marked part",
  each with the length that is left then. The recorders of Google, Samsung, Huawei and Apple do it so (looked up on 1 Jan 2027). Until b257 the handles stood around what STAYS, and nothing said so; he put them around what should go, and the wrong half was taken out. **Never again a picture of parts without the word for each:** marked (amber), removed (crossed out, red), stays (blue), in a lane above the strip and in one sentence.
  It works on what is left, in shown time: `keep` the parts that stay, `mark` the part between the handles or null while he looks at what has come of it, `head` the place he hears, `steps` for Undo.
  The end is marked by itself from where the talking stops, as long as he has marked nothing himself (`mine`, `why`). Marks by ear: "Mark from here", "Mark up to here".
  Two strips: the whole length, and a minute around `head` (from 150 seconds on) where a point is a seventh of a second. A tap or a drag goes there **and plays on**, unless he has pressed Pause (`hush`); a handle that is let go plays from two seconds before it. What is removed is passed over (`follow`); a tap into it plays it all the same (`inside`) and offers "Bring back".
  **What he has removed is removed, whichever way the window closes** (`ct.leave`): he has said it with a button, and it can be brought back. On a phone the sentence and the buttons stay in sight (`.ctact`).
  A jump takes 10 to 100 ms, also in three and a half hours (measured): no index is needed in the file. `cutLevels` decodes a minute at a time at 8 kHz (a whole lecture at once is more than a gigabyte) and is kept while the app is open, never stored. `cutQuiet` offers where the talking stops, `soundWrote` where he wrote last.
- **Forgotten to stop** (`recHand`, `alone`, `cfg.recAlone`, 40 minutes): it says so, buzzes, and offers "Stop and shorten". **It never stops a recording by itself:** a lecture during which nobody touches the tablet would lose its end.
- Delete has Undo: the record stays thirty days like everything thrown away.

**What was written on the sheets** while it ran belongs to a recording as well (b264; "everything that is working in normal notes should also work in short notes and working pages", 27 Dec 2026). `soundWrote` reads the working sheets and short notes of the notebook too, and says which they are (`kinds`); `playRuns` makes of it the few moments at which he changed between page and sheet, `playSheet(now)` asks it.
`followSheet` opens the sheet at that page and `playSheetReveal` brings the words into sight, never so far that the next page of the sheet would be the one in hand. He puts the sheet away while the sound is on it: it stays away (`follow.noSheet`) until he presses "Back to the sound". A tap on a word of a sheet: `hearTap(e, pracSurface)`, all recordings of the notebook.
Never ask a sheet's `createdAt`: a copied notebook has new dates and old strokes. Test: `sheetsound-browser.mjs`.
- Tests: `reccut.mjs` (the reckoning, the clock, the file), `recshort-browser.mjs` (forty minutes out of Chrome's own recorder; `SHOT=<folder>`).

### What comes in from outside is kept as good as it is of use (b253)

- **Pictures** (`picFit`, `shrink`, `cvBlob`): the WIDTH counts, 2,000 points as for a PDF page (`PDF_WIDTH`); at most 8,000 high (more Claude cannot look at) and ten million points in all. Until b252 the longer side was cut to 1,600: a tablet's screenshot
  lost almost half of its sharpness, a long one made by scrolling could not be read. What is thrown away when something comes in never comes back, so think twice before making such a number smaller.
- They are stored as WebP (JPEG where the browser cannot write it) and always written anew: the place and the time that a camera puts into a photograph do not come along.
- **What leaves goes as JPEG** (`picPlain`): WebP is a sticker to WhatsApp and nothing at all to some others.
- Tests: `picsharp-browser.mjs`, `badfiles-browser.mjs`.

### What he wants changed: one icon (b227)

His words of 28 Dec 2026, 14:41: "I will press that icon … speak that change I want, or I can type … it will not implement or execute that change … it will
save it well … add screenshots … from that same icon … open the main builder chat … this will reduce the inertia". The block "What he wants changed" (`cg…`),
before "boot"; the icon (`.cgbtn`) stands in the top row, in the head of Settings, and on the shortcuts bar while the top row is away (`#jumpWish`).
- **A change is an ordinary page** ("Change 7") of an ordinary notebook ("Margin changes", sections "Open" and "Done"). Nothing new is stored, an older build shows
  them like any page. Notebook and sections have fixed names of records (`nb_marginchanges`, `sc_marginchangesopen`, `…done`, `C.ownNotebook`), so tablet, laptop and the
  link make one and the same; one that was thrown away stays thrown away and the next one gets a new name.
- **The picture of the screen is drawn by the app itself** (`cgCopy`, `cgCss`, `cgDraw`): a web app is not given the screen. What can be seen is copied when the finger comes
  down (a listener on `window` BEFORE the menus' own, so that an open menu is on it), canvases and pictures as the part of them that shows, and the browser draws the
  copy through an SVG. `changes-browser.mjs` holds it against the browser's own screenshot. A new kind of layer (popover, video) has to be taught to `cgCopy`.
  If it cannot be drawn the window says so, and the reason stands in the line under his words ("no picture of the screen: …", `cg.why`): his first change (28 Dec, b227) came without one, and
  nothing said why.
- **Speaking (b231; his fourth change: "not as flawless as Claude's microphone")**: Chrome's recogniser on Android ends at every pause and is deaf until it has begun again; no page can change
  that. So `spHear` takes the sound without a break (an AudioWorklet, 16,000 numbers a second), parts it in the pauses, never in a word (`split`), and `spPump` sends the parts one after the
  other to `POST /words` of the sync server, where Whisper writes them down (Cloudflare Workers AI, binding `AI`; free up to about three and a half hours a day; no Claude tokens, nothing kept).
  Rules: a part leaves the queue (`SP.q`) only when it is written down; what waits is said, kept and tried again (`cgStuck`, `online`); Save and closing wait for the last words; only silence and
  steady noise may be left out here. Whether a server can do it stands in `localStorage["margin-words"]` (`spAsk`, asked when the window opens). Without one Chrome writes it down (`cgTalkChrome`).
  Never while a recording has the microphone (`rec.mr`; until b230 the question was put to a name that did not exist, `rec.on`). What is typed or said is kept in
  `localStorage["margin-change"]` until it is saved.
- **Words while he speaks (b243).** `spHear` hands over the part it is still collecting (`o.live`), `spLive` sends it (at most every 1.2 s, less often the longer it is) and `SP.live.said[gen]` holds what came back; it stands in grey in the box (`.cglive`) and never in the text field. A part has a number (`gen`); when its good text arrives (`SP.done`) everything grey up to it goes. An answer that comes too late is thrown away. The box keeps its height (`.cgbox`, `cgGrow`): the button under it must not move away from the finger.
- **"Build my changes"** (what he says in the builder chat): with the Margin connector read notebook "Margin changes", section "Open" (one call for all of them: `pages="section Open"`; the pictures
  come large there). Build; copy his words into the prompts doc like a message; and **when a build with it is live, add one line to that page**: `add_page` with `to_page` = the
  page's id, content "Done in b230: what to try, in one sentence". By that line (`CG_DONE`) the app moves the page to "Done" and turns the icon green. What is not built stays open; say so.
- **Which chat is the builder chat** stands on a page whose title contains "Builder chat" in that notebook (section "Done"): its first `https://claude.ai/…` address, the newest page counts. A new
  builder chat adds such a page for itself (`add_page`, `make_new`), nothing else is needed; without one the button opens a new chat with the sentence in it.
- A browser lets a page open another one only for five seconds after a tap. If the copying took longer, the row asks for a second tap (`cg.go`) instead of nothing happening. The window
  may still stand open when he comes back from the chat: that does not hold a new build back (`cg.went`, asked by `cgOpenWork` in `reloadIsSafe`).
- Two floating bars never lie on one another any more (`barsApart`): one moves aside by the shortest way, its remembered place stays.
- Tests: `changes-browser.mjs`; `speaking-browser.mjs` (the words are tones, the real server program, something that knows tones in the place of Whisper: lost, doubled or cut words show).

### Pictures under the finger, pages where they were left (b228)

His points P059, P060, P066, P068 (three times), P069, P103 (three times).
- **A finger resting on a picture means the picture** (`armHold`, `figOf`): its own menu, picked up before or not. A page of a PDF (`data-pdfpage`) is the page. `imgPend` and `imgAct` carry the
  pointer's `id`, and `pointercancel` ends them (`imgUp`): without that a picture stayed in the hand after a palm or a call and flew off with the pen that came by next.
- **The corner stays under the finger**: a percentage of the width counts double only for a centred picture, which grows to both sides. A placed one (`data-free`) keeps the opposite corner.
- **Undo knows pictures**: `imgBefore` / `imgStep` around every change (moved, sized, locked, back into the text) and around a file put on the page; `snapText(at)` takes the place on the page, so Undo shows it.
- **Every page opens where it was left** (`nplace:<page>`, this device only). `savePlace` had always written that and nothing ever read it; opening a page even set it to 0. Three exceptions, and they matter:
  a page he scrolled THROUGH opens at its top (`pagePassed`, called where scrolling or the pen turns a page, not while the chip is held); "next" always goes to the top of the next page
  (`chipLand`); a link to a spot stays at the spot (`spotLanded`, `onSpot`: until b227 the page was put back to its top a moment after the spot was found).
  `placeNow` writes the place down when he leaves within the 400 ms of `queueSavePlace`.
- **A section opens at the page last used in it** (`secPlace`), whichever way that page was reached.
- **Full screen is remembered** in `localStorage["margin-full"]`, not in `cfg`, which did not know the name and dropped it. A browser gives full screen only to a LIFT of a finger or pen, or the press of a mouse.
- Tests: `pictures-browser.mjs`, `places-browser.mjs`. And `keyboard-browser.mjs`: the keyboard never comes by itself (P054, three times), on a page or on a sheet: solved since b212, asked for good since b228.

### Sheets: one run of pages, and the main notes follow (b212)

A sheet (`#pracSheet`, "Working" or "Short notes") is a fixed overlay that rises from the
bottom. It holds **every** page of its kind in the notebook, one under the other, in the
order of the main pages they are about: `C.summaryRun`, `C.workingRun`. Asked for by the
user in these words: "short note 1 covers main pages 3, 4, 5, short note 2 covers 6, 7, 8 …
when I scroll, then automatically the main notes should also jump".

- **One page is in hand (`#pracLive` with `#pracText`, `pracSurface`); the others are stills**
  (`stillOf`: `.peekpage` + `.prevpeek-body` + a canvas). `sheetTakeUp(i)` exchanges them in
  place, `sheetPutDown()` is the **only** way a page stops being in hand: it notes the place,
  captures words and strokes under the page's own name and parks its undo, all in one turn of
  the script. The live element is one and the same for good, only moved (`parkLive`).
  `#pracText` carries `.prevpeek-body` so that still and live lay out by the same rules:
  **never style one of them alone**, or the exchange moves the page.
- **Which page is in hand:** the one a little above the middle of the sheet (`checkSheetPage`,
  with slack), the one the pen or a tap lands on (`sheetTurnUnder`, before the stroke begins),
  or the one asked for (`sheetGoTo`). Never while a stroke, a lasso catch or a pinch is on.
- **The sheet has a scale of its own** (`sheetZoom`, `--z` on `#pracPaper`): 794 units across,
  fitted to the sheet, never larger than life unless pinched (`prac.zr`). `S.pad()`,
  `S.offX()`, `zoomOf(S)` answer for both surfaces. **Never write the main page's zoom onto
  `#pracPaper`.** Stored strokes keep the meaning they had at 100 %, so there is no migration.
  The ink pin applies to a sheet as it does to the page (`inkInset`).
- **What a short note stands for is worked out, not stored:** `C.coverSpans(run, order)`, from
  the page it was started on up to where the next one was started. The last one stands for the
  pages it names. `sheetAbout(rec)` = { home, words, has(id) }.
- **The main notes follow only the user's own scrolling of the sheet** (or its arrows), once it
  rests (`followSoon`/`followNow`), and not if the page showing is already one it is about.
  `prac.quiet` marks scrolls the app makes. Switch: `cfg.sheetFollow` (the sheet's three dots).
- **Turning the main page leaves the sheet open** (`sheetMainTurned`), so `lightOk` no longer
  refuses while a sheet is up. It closes with the notebook, or when there is no page.
- **Saving:** `sheetWrite` is a queue (words and ink of one record are both read-change-write);
  `flushPractice` writes only what changed (`prac.base`, `S.dirty`): looking at a page must
  leave storage alone, or every look re-sends its ink. Reads (`sheetInkLoad`) wait for the
  queue. While a page's ink is on its way (`S.loading` = its id) strokes are kept and joined
  on; a read that fails for good refuses the pen (`S.refused`). `sheetStale()` (from
  `warmDropAll`) re-reads the run when something arrives from outside, unless you are busy
  (`sheetBusy`): the same pages → `sheetFreshen` puts in only what is different; a page came
  or went → the run is laid out again around the page you are on.
- **In the page list** the two drawers ("Short notes", "Working") open their sheet over the
  page you are on; they never put a sheet page in place of your notes. `noteName(n)` names a
  short note by its number and pages; the stored title is still "Summary".
- Blank pages are left out of the run (`sheetPages`), never out of the notebook, except the
  one asked for and those of the page you are on. The end of the run is an offer, never a page.
- `#paper::after` (`--under-sheet`) lets the foot of the last page be scrolled clear of the
  sheet. `clearHead()` keeps the floating bars off the sheet's own bar (by margin, so their
  saved places are not touched). A thing a finger must hit needs a `click` listener: Chrome
  moves a touch to the nearest element that takes clicks (the grip lost its touches that way).
- **A page action asks which page it is for.** Anything that puts something into a page uses
  `activeTextHost()` and saves with `saveHost(host)` (`insertBlock`, callouts, maths, links,
  pictures, files, the held-finger menu). Never write `$("body")` into a new insert. What takes
  a moment (a picture, a file) calls `backOnPage(host, id)` before it goes in: the sheet's one
  text element moves from page to page. `goNote(n)` opens a page from a list, link or search,
  a sheet page as its sheet. `ownMenu` keeps the browser's menu away on both.
- Tests: `sheetrun-browser.mjs` (51 checks; b210: 4 passed, 13 failed, did not reach the end),
  `sheetink-browser.mjs`, `sheetturn.mjs`, `unifiedsheet.mjs` (runs `coverSpans`).

### The line between two pages, and the floating bars (b213)

- **`--join` is the only thickness.** `cfg.joinGap` (2 to 40, 12 by default; it was 26, and 30 on a sheet) sets it in
  `applyCfg` for the main notes, the working pages and the short notes. Nothing in the scrolling code may count on a
  number: everything is measured from the page. Under 10 the line carries no page number (`body.thinjoin`).
- **A new section's blue bar IS that line** (`.pageend-line.secjoin`, never under 24), in both bands
  (`markSectionJoin(line, above, below)`). It used to hang at the head of a band and went with the band at every turn.
- **A page looks the same beside the page in hand as it does in hand.** Every `#body X{...}` rule needs its
  `.prevpeek-body X, .nextpeek-body X` in the same line; a missing one is a jump or a sudden change of look at the turn
  (the short-notes shortcut was one, and pages of an imported PDF were another).
- **Whether `#favBar` and `#jumpBar` are up, and where, belongs to the device** (`BAR_KEYS`, `localStorage["margin-bars"]`,
  read in `loadCfg`, written in `saveCfg`). `cfg` is one record for all devices, so a bar put away on the laptop used to
  vanish from the tablet at the next sync. A device that has no such record starts with both up.
- **Both ways to fill the screen are on the shortcuts bar** (`#jumpPage` = only the page, `#jumpFull` = the browser's full
  screen). The favourites bar carries tools only.
- Tests: `joins-browser.mjs` (19 checks; b212 passes 5).

### The pen (b212, by MG-02)

The geometry is one block of pure functions, `Pen`, between "MG-02 pen geometry: begin" and "end";
what sits between the pen's reports and it is "MG-02 the pen at work". `tests/pengeo.mjs` runs the first on its own.
- **A stroke never changes once it is written.** Cutting, tidying, moving, resizing, recolouring make new strokes with
  new ids and mark the old ids as erased (`cutAt`, `putShape`, `lassoRename`): the sync joins pages by id and takes one id
  to be one stroke. Never write into a stroke that is in `S.strokes`; copy it (`changedStroke`).
- **The stroke in hand is on a layer of its own** (`S.live`, canvas `noteLive`), drawn whole and in its final look at every
  move. Lifting adds that one stroke to the page's layer; nothing else is redrawn. `S.redraw` leaves the stroke in hand out.
- **The ink layers lie on whole screen pixels** (`S.ctx`, `paintPeekInk`). Never size them in CSS pixels again.
- `Pen.settle` takes out what is finer than the nib; `C.simplify` then drops only points the eye would not miss (0.26 of a
  screen pixel). The old 0.6 units was more than a pixel and is why small letters looked angular.
- Outlines are kept beside the stroke in a WeakMap (`strokePath`), keyed on the points array itself: give a changed stroke
  a new `pts` array. The neighbours' are worked out in the quiet (`outlineAhead`).
- **Curves (b213):** an open drawing of 64 px or more that bends softly comes out as one clean curve (`curveOf` in the
  pen geometry: part of a circle if it is one, otherwise the fewest pieces of a smooth line that still go where the hand
  went). A real corner, a line that crosses itself, or more than three and a half turns is writing and stays as drawn.
- Resting at the START of a touch is the eraser (`armPenHold`); resting at the END of a drawing of 42 px or more on the
  glass tidies it (`restAtEnd`), after half a second. A smaller one, down to 14 px (his small circles and short lines, b230),
  is asked at three quarters of a second and only for a line, a circle or an ellipse, so that a letter he rests on stays a letter. Undo steps: `swap` (strokes give way to others), `add` with `ss` (several at once).
- A touch that lifts may not end what the pen writes (`S.drawing.by`). Saves wait for the lift (`flushWhenUp`).

### The writing screen: two rows (b214, by MG-05)

Two blocks in `index.html`, both marked `MG-05`: one at the end of the main `<style>`, one just before "boot" in the main
script. **From b215 on those two blocks are the truth: change them where they stand.** (`parallel/MG-05/src/` is how they were
first made; do not run its `build.py` again, it would put the old blocks back.)
- **No markup was moved in the file.** `m5Start()` runs while the script loads, before the first paint: it makes `.m5top`
  (row 1) and `#m5Tools` (row 2) and moves `#chromeTabs`, `header.top`, `.docbar`, `#fmtBar` and `#inkTools` into them. If it
  throws, the class `m5` comes off and the old bars are what is left. So the old bars must go on working.
- **A new button:** make it in its old bar as before, then give it an icon and a name in `M5_NAMES`; `M5_ROW` says what stands in
  the rows. Everything else in those bars is hidden there and has a stand-in in a menu (`m5Item(id)` presses the real button).
- **Functions of the app are wrapped, not changed,** at the end of `m5Start()`: `openFavPop`, `buildPresets`, `paintInkTools`,
  `setTypingEnabled`, `setMode`, `setImmerse`, `applyBars`, `penDetected`, `paintChromeTabs`, `setChromeTabs`, `hint`.
  Rename one of them and the row stops following it.
- Body classes: `m5` on, `m5nopage` no page open, `m5type` the typing face, `m5float` the tools carried somewhere, `m5up` upright
  along a side, `m5small` one dot, `m5fold` row folded, `m5tabs` tabs called while only the page shows.
- Where the tools stand: `localStorage["margin-m5"]`, this device only.
- **`#paper::after` always leaves room below the last page.** Without it a last page that is shorter than the screen (drawn small
  beside the lists) cannot come to the top, the page above is taken for the one in hand, and what is written goes there.
- Tests: `look-browser.mjs` (three sizes; b212 passes 22 of the first 60).

### What comes from Claude (b221, by MG-07)

- **One translator, standing twice.** The block "MG-07 words" (`C.Md`: `toHtml`, `fromHtml`, `looks`, `svg`, `picture`, `esc`) is the same,
  letter for letter, in `index.html` and in `claude-link/worker.js`. Change `parallel/MG-07/src/words.js`, then `node parallel/MG-07/build.mjs`.
  Everything that turns Markdown into a page or back goes through it: a paste, the link, a file, "Save as text". Never write a second one.
- **The program for the link copies two things of the app:** the order of pages and sections (`splitSeries`, `sortPages`, `sectionsIn`,
  `coverSpans`) and the shape of a page, section and picture record (`createNote`, `createSection`, `createImage`, `imageSlotChunks`). Change
  one of them in the app and change it there too; `tests/claudelink.mjs` compares the order on 200 made-up notebooks.
- **It never changes or deletes.** There is no UPDATE, REPLACE or DELETE on the table `records` in `worker.js`, and a test fails if one appears.
- What is pasted is read as a document of its own (DOMParser), where nothing runs; a drawing is taken apart and written anew (`Md.svg`).
  Pictures on the web are not fetched by the link: a hostile text could make Claude carry notes out that way.
- A push to `main` that changes `claude-link/` goes online by itself once he has connected the repo at Cloudflare.
- Tests: `words.mjs`, `claudelink.mjs`, `fromclaude-browser.mjs`, `claudelive-browser.mjs`.

### Sync that joins, and never losing a note (b225, by MG-04; repaired by MG-01)

`parallel/MG-04.md` has all of it, with the ten faults that were found and repaired. What must never be undone:
- **Two devices, one page: joined, never replaced.** `sync-client.js` (`REV 3` since b247; `index.html` loads `sync-client.js?r=3` and refuses any other. **When the way of joining changes, raise it in all three places**: the tablet may have the old file in its cache for ten minutes, and the first start with a new number makes a safety copy first, `startSync`; `MARGIN_OLDDIR=<the build before, whole> node tests/browser-run.mjs swupdate update` before such a release: the old worker, the ten minutes of cache, there and back) keeps, in a small database of
  its own (`margin-sync`), what both sides last agreed on for every record (an *entry*). What came in is held against that, not against a clock: `mergeHtml` (blocks,
  then words), `mergeInk3` (strokes). `covers(v, w)` says who is newer. Losing that database loses no note: everything is compared again.
- **Writing wins against deleting**, typed or by hand, also when the page or its whole notebook was erased for good on the other side (`revive`, `reborn`, `homes`).
  Deletions are sent pages first, notebook last (`place`).
- **"Not here" never means "emptied".** A record erased for good is `goneOf`: never a base for a merge. What is erased before its deletion was sent waits in the store `graves`.
- **The order inside `one()`** (one row against what is here): what loses a clash is put aside first, the entry is written last. The app can be gone after any step.
- **Storage tells sync what was written** (`C.onWrote`, from `putOne`, `putMany`, `modify`; `C.onPurge` before something is erased). New code that writes with a
  transaction of its own must call `wrote(store, records)`, or the other device hears of it only after the next start.
- **The page in hand takes in what arrives** (`takeIn`, `bases`, `syncApplied`) and a save says what it was made from (`saveNote(id, patch, was)`,
  `saveInk(noteId, data, known)`). A save without `was`/`known` is a plain overwrite: do not add one.
- Undo steps move along with what came in (`histMoved`, `histCatchUp`), so an Undo never takes the other device's words away.
- **What travels beside the pages:** settings in `meta` except `localMetaKey`; the length of a page that was made longer, `px:<page>` (`pagesLonger`); the longer one counts.
- **A recording belongs to all pages it went on over:** `soundStays` and `purge` hand it to the next one that stays.
- **A push to `main` that changes `sync-server/` puts the server online by itself** (Cloudflare, since 28 Dec 2026), like `claude-link/`. Run `server2.mjs` and
  `realserver.mjs` (Cloudflare's own engine) before one. The server (`sync-server/worker.js`, version 2) and the app can be updated in either order. Private rows are `store: "meta"` with an id beginning `sync`; a new `store` name
  would make older builds throw.
- Tests: `syncfaults.mjs`, `syncsim.mjs` (random worlds; run 300 after any change of the engine, with `WORKER=` the old server too), `merge3`, `server2`, `backupall`,
  `soundstays`; in the browser `twodevices`, `syncfiles`, `badmoments`, `update` (needs `MARGIN_OLDDIR`), `backup-browser`.

### Several people, each with a closed place (accounts, night of 30 Dec 2026)

The plan and the design: `parallel/ACCOUNTS.md`. What must never be undone:
- **One program, many databases.** `answer(req, env)` in `sync-server/worker.js` answers everybody; who it is decides only which database lies in `env.DB`: the owner's D1, or the member's own (a Durable Object,
  class `Shelf`). So nothing in `answer` may be remembered in the program itself, only in `env.once` or in the database. And nothing of the owner's goes into the shelf's `env` (`constructor` of `Shelf` names what does).
- **Only the door knows people** (`door`, `member`, `visit`, `people`). The headers between door and shelf (`WHO`, `WEIGHT`) are set by them and taken away from what comes from outside. A new inner header: delete it in `visit` too.
- **A device keeps to the place it once copied with** (`whose` in the engine's own table: "owner" or "member <n>"). Another password with somebody else's notes behind it: nothing goes out, nothing comes in. Never call `forget()` to get past that.
- **Wrong keys** (`tries`, counted for each address at both doors, sync server and Claude link): ten are forgiven, then a pause that doubles. While somebody is held up, a right password from that address looks exactly like a wrong one; a device
  that was let in before shows `pass` (from `/hello`). A member's key is 32 random bytes and is never held up.
- **What a fault may say:** `told(e)`. The engine quotes from a text it cannot read (`JSON.parse`), and that would be a line of a note in an answer or in Cloudflare's log. No `console.…` in the sync server at all.
- **Which page may read the answers:** `APP` in `worker.js` (the app's own address), localhost for the tests; another address goes into the variable `APP` in the dashboard, or the app at a new address cannot copy any more.
- **A full shelf** (`full`): words and deletions still go in for a while, or nobody could make room again. The app looks for what is in the way, as with a 500.
- **The way back of the server is a push, not "Rollback" in the dashboard:** Cloudflare does not go back behind the version that made the class `Shelf`. Old `worker.js` plus one line `export class Shelf { fetch() { return new Response("", { status: 503 }); } }`, `wrangler.toml` stays.
- Tests: `server2.mjs` (everything twice, over both kinds of database), `people.mjs` (an attacker, written without knowing the code), `whose.mjs` (five devices of three people), `quietservers.mjs`, `realserver.mjs` (Cloudflare's own engine), `people-browser.mjs`.
- **After the thirty days of "Delete my account"** the shelf empties itself; a day later the name, the key and the room go out of the owner's table too (`forgotten`, b255, looked at when he opens People). Only the number stays used. The shelf is told once more before its name is thrown away.

### The way back after a disaster (`tests/disaster.mjs`, `tests/disaster-browser.mjs`; for the owner: `parallel/DISASTER.md`)

- **The server can go back in time** (new database, or Cloudflare's Time Travel): its numbers begin again further down. `look()` in `sync-client.js` asks at every start, every ten
  minutes and after a failed round whether the numbers are still as high and what came or went since (`K.stones`) is still there, one row of it unchanged; if not, `compare()`. After a `compare()` the place is
  what the server says (`seq = top`), never "the higher of the two".
- **A row with an earlier stamp than the known one is from the past** (`reconcile`, `past`): what is here goes there again; it is never joined.
- **A device can go back in time** (dead battery, restored profile, copied browser data): the server leaves out a device's own rows, `look()` does not. The count in `_s.v` goes by the clock,
  under a name of its own for each record (`forked`): two different versions with one number, or a page that seemed to know more than it did, meant that words went without a
  sound. What the server has lost is sent again as the same version (`E.re`).
- **`K.me`**: sync's notes about a device whose notes' database is another one are thrown away, not believed.
- **First meeting of two settings** (`born`, `cfgBorn`): what both began with are the settings the app is born with. Without that a new tablet resets everything everywhere.
- **Times are not trusted where something is lost by it:** `purgeExpired` wants thirty days that this device has lived through (`syncBin`); "rubbed out" and "back again" are each later than the
  other (`markGone`, `markBack`, `inkChange`); "lately" is never a time that lies ahead.
- **What the app copies by itself must be within reach** (Settings, "Sync and backup": the daily folder, the safety copies, the kept versions). It was made every day and could not be found.
- **Nobody writes for long without a second copy, and nobody who has one is nagged** (`backupCheck`, `backupAsk`, b256). Asked when a page is older than the gap between two backups, and then: with a folder that works, never (it is written a minute after the start, and says so when it cannot); while the
  server has everything (`copiedAt`, not older than two days), once a week; otherwise daily, and after three times "Later" every third day, then weekly (`laters` in the safety copies' own store, so it stays on this device). The folder is the first button where the browser can write into one
  (`folderChoose`, also for "Allow it again"): then nobody has to be asked again. Red only when the last copy, or the oldest page without one, is more than a week old.
  `paintCopyLine`: one quiet line at the foot of Home says where the second copy is. Every place that makes one calls `backupMade`. Test: `secondcopy-browser.mjs`.
- **Opening a backup:** the typed pages first (`onWords`), before any attachment; whole attachments one by one after a damaged place or without room; the report says what is missing. A file
  that is refused has written nothing. Backup files have handwriting before pictures before sound: what is cut off is cut off at the end.
- **Damaged among its pages, or cut off there, it gives everything that can still be read** (b265; it was refused whole). `savedWords` takes the records one by one: each begins with `{"id":"`, and a text has a `\` before its quotation marks, so that beginning is never inside one (the same for attachments: `NEXT_ANY`). `tornRecord` mends the one that was hit: its number before all, because the handwriting
  hangs on it, its name, its notebook, the words before and behind the hole, and a line that says so (`TORN_SAYS`). `tornInk`: every stroke that stands whole; one bad letter used to cost the page. Handwriting whose page is gone gets a page in "Recovered notes".
  A mended record carries `torn` and a clock one tick behind: the whole one, from a better file or another device, takes its place (`importBundle`), as long as nobody has written on it. It never goes over a page that is here (`whole` in `importFile`), and "Take the one from the file" is refused as for every broken file.
  `tests/tornbackup.mjs`: holes, lost marks, noise and cuts at random (`SEED=… N=…`, the same numbers give the same file); every page, word and stroke outside the damaged place must be there. 20,000 of them on 2 Jan 2027.

### Packed handwriting on its way, and how a form of the data is changed (b252)

A written page is 700 KB as it was sent until now; packed it is 190 KB, and the server's free space and the largest row both count.
- **`packInk` / `unpackInk`** (`sync-client.js`): `strokes` becomes `pk: { v: 1, n, k, c, s, x }`: `s` the numbers as steps to the one before, two decimals, six bits a letter; `k` the kinds of stroke that occur; `c` a sum; `x` whatever does not fit the form,
  as it is. Every stroke comes out letter by letter as it went in, or the page is sent unpacked. Only on the way and on the server: **in storage on the device nothing is packed.** `readBody` opens it, so everything behind it never sees a `pk`.
- **Reading is in every program since b252 (app, server tests, Claude link); sending is OFF** (`packs` is not set in `SyncCore.makeEngine({…})`). To switch it on: when all his devices have run b252 or later for some days, `packs: true` there. `mayPack()` then still
  waits until no device below `PACKS` (252) was seen for 26 hours (the `syncSeen:` rows carry `a`, the number of the build).
- **This is the way to change any form of the data** when several devices, or many people, are not on the same build: (1) every program learns to read the new form; (2) some builds later one starts to write it, and says so with `min=N` to `/hello`; (3) the server keeps the
  highest `min` (`needOf`, row `oldest` of the table `info`) and tells an older app to load itself anew (426) instead of giving it what it cannot read. The number never goes down. From (2) on the way back leads only to a build that can read the form.
- A damaged packed row is replaced by the page as it is on the device (`damaged(row, info)`), never the other way round.
- Tests: `packed.mjs`, `packgate.mjs`; `MARGIN_PACKS=1` before `syncsim`, `syncfaults`, `joint`, `disaster`, `big-12-sync` runs them with packing on.

### Asking the server less often (B3)

100,000 requests and 100,000 written rows a day are free, for all people together. `tests/askless.mjs` counts a made-up day with the app's own rule: until b246 32,000
requests and 15,000 rows for one person, now 8,000 and 5,400. Run it after any change of when something is asked or sent (`BEFORE=1`: the old way too).
- **Who is there.** `/changes` says `other`: how long ago another device was *in use* (-1: never). A device that is hidden, or was not touched for two minutes, asks with `rest=1` and does not count.
  The server writes a visit down once a minute at most (table `visits`, no index: one written row). An old server does not say it: then everything as before.
- **The rule is `SyncCore.pace`** (pure): the other one there within ten minutes, or a recording on its way (`eng.passing()`): as before, 4 s, 15 s, 45 s. Alone: 30 s, untouched 60 s. Coming to the
  front, the first touch after a minute and the internet coming back ask at once; the other device notices with its next question.
- **What is written goes through `syncSoon`**, two seconds after the last stroke; writing on without a pause, after 5 s (alone 20 s) at the latest. Everything else goes through `scheduleSync` ("not later than").
- **No `cache: "no-store"` on what is asked often.** With it the browser asks "may I?" (OPTIONS) before every request, and each counts. The permission holds for one address only: hence `/changes` as a
  POST once the server has said `other`. Its answer carries `cache-control: no-store`.
- **After a failed try** nothing asks before `syncPause()` is over (8 s, growing to five minutes); writing does not shorten it. A tap on Sync, "online" and coming back to the app end it (`syncForgive`).
- **The free amount used up** (`SyncCore.usedUp`: Cloudflare's page 1027, the database's "free tier" error) is no error to him: "paused until …". Cloudflare's own page may not be read by the app, the
  question just fails; a knock without an answer (`syncKnock`) then tells "somebody is there" from "no net". When only writing is used up, `/changes` still answers.
- Tests: `askless.mjs`, `askless-browser.mjs`, the part "is there anybody at the other end?" of `server2.mjs`. The stand-in server can play it: `faults.spent` (true, or "seen"), `faults.noWrites`.

### Near the nib: two taps of the pen (b246)

His change 21. `cfg.penTwice`: "window" (usual), "eraser" (the old way), "none". Block "Near the nib", names `nk…`.
- **Two quick dots are also writing** (a colon, the dots of an "ï"). So the window takes nothing away by coming: the dots stay on the page until something in it is used or he taps beside it (`nkDrop`: out of the page,
  out of Undo, marked gone for the other device). Same place means 7 points; two taps, each shorter than 260 ms, 450 ms apart at most.
- **He writes on where the window lies** (after a colon the next letter begins there): a pen that moves 12 points on it is writing. `nkThrough` closes the window and says the pen's down and way again to the page, which
  takes the pointer over (`setPointerCapture`). So `touch-action:none` on every button in it, and no button acts on `pointerdown`.
- **The tool before** (`nkTrack`, from `paintInkTools`, a moment later so that a half-changed tool is never remembered): one of his pens by its place, or a tool with colour and thickness. The eraser held by the pen's button is no change.
- The last tool lies exactly under the nib; near an edge the window moves in, whole. A hand on the glass does not close it, a scroll does; after nine seconds it goes by itself.
- What stands in it is what stands on his favourites bar; there is no second list to keep. Tests: `nibpal-browser.mjs`.

### The shelf: favourites, several at once, what is new (b245)

His changes 20, 22, 23. Block "The shelf", names `sh…` and `wn…`.
- **A favourite** is a notebook with `fav`, the time it became one; `favBooks()` gives them in that order, everywhere the same, so each keeps its place.
- **Holding** a notebook or folder (the `contextmenu` event, caught before the old handlers) takes it; the window for name and colour is a button in the bar now. While `sh.on`, a tap is caught at the document and only takes.
- Whatever the bar does runs through `shDo` (one job at a time) and says itself in `shSaid` with Undo for ten seconds. **Not** a step of the page's Undo: that one is about what is on the page in front of him.
- A folder cannot go into itself or into what is in it (`C.wouldCycle`). A copy in another folder keeps its name; a folder is copied with everything in it.
- **`news.json`** is a file of its own, kept by the worker (`EXTRA`), fetched when he opens the list; after an update one line says what has come, once, never while he writes (`wnTell`, `margin.build` in `localStorage`).
- Tests: `shelf-browser.mjs`, `news.mjs`.

### A notebook for somebody else, and one that comes back (b252, his change 26)

- **The button** Share stands in the bar of the selection (`#shBar`) and behind the dots (`shFavItem`): `nsOpen(books)`. "Margin notebook" or "PDF"; "Send…" makes the file and opens the list of apps if his tap still counts (`userActivation`), else it asks for one more; "Save on this device".
- **A Margin notebook travels inside a PDF**: Chrome hands other apps only kinds of files it knows. The first object is `<</Type/MarginNotebook/V 1/Length n/Filter/FlateDecode>>`, so `nsInside` finds it in the first line; then the sheet that says how to open it (`nsCover`), then the
  pages for whoever has no Margin. Another form of the inside is `V 2`: an older app then says "made with a newer Margin".
- **What is in it** (`C.shareNotebook`): a backup of one notebook with `shared: { v, name, pages, all, sound, at }`, written one attachment at a time. **Never in it:** deleted pages, rubbed-out strokes and the list of them, `orig` (what a crop cut away), pictures on no page, kept
  versions, stars, bookmarks, revision dates, the folder, the name of the device, the sound unless he says so. A new field that is private has to be taken out there (and in `share-browser.mjs`).
- **Opening it** (`ffRead` → `nsAsk` → `C.openShared`, `C.takeShared`): the file is read to its end before anything is asked. Not here: "new". Here already: "join" (`importBundle`, "both"; a safety copy first) or "copy" (new names for everything, links and all).
  In the trash, or "Margin changes": always a copy. Undo takes a taken-in notebook away again.
- **A file from somebody else is not trusted.** It may only touch the notebook it is about; it rubs nothing out (`removed` is emptied); its clock is cut to ours; `safeHtml` before it is stored; a name of another form gets a new one; what swells beyond 3 GB is refused.
- Test: `share-browser.mjs` (`SHOT=<folder>` keeps the files too: `qpdf --check` them after a change of `tcPdf`).

### The tray: recordings and files without a file store (b244)

His change 19. The free database at Cloudflare (500 MB) holds the notes; 35 hours of sound would fill it. So sound only passes through.
- **Who misses what.** A record (`assets`) names its bytes (`_f`, a SHA-256); `files.want` says that they are not here. `misses` lists recordings and files (pictures travel as rows), `round` tells the
  server which halves of a megabyte are missing (`POST /tray`), `take` fetches what lies there, `give` puts down what others miss, `whole` joins the pieces, **compares the SHA-256 and only then** puts them
  into the record. Pieces that have arrived wait in the sync's own store `parts` (`t/<name>/<i>`), so a cut connection or a closed app costs one piece.
- **Put ready for the one who will come** (`offers`): tablet and laptop are hardly ever open together. What was made here in the last two days is announced once for every device seen in the last ten
  (`files.ahead`), and put down. It lives four days there and may fill three quarters of the tray. The other device takes it over as its own question, or says no (`noMore`): it has it, or he wants
  recordings only by a tap. What came from another device is never offered again (`ahead = 1`).
- **The server deletes only pieces of the tray, and only those nobody asks for any more.** No other row. `TRAY_MB` 100; near 440 MB of database the notes come first (`trayLeft`).
- **Quiet when there is nothing to do.** `/changes` says how many ask just now and how many pieces lie here for this device; when that changes, the next look comes at once, otherwise ever more rarely
  (`pace`). 4,000 pieces a day at most: the free plan has 100,000 requests a day, and the notes need some of them. Larger than 5 MB only on Wi-Fi. Room on the device is looked at first (`o.free`).
- **The PDF that pages were made from goes last** (`role`, b254): see "The PDF itself is kept with its pages".
- Which ones come by themselves: `soundFrom` (new: those of the last 30 days before b244 and all later ones; all; only by a tap, `bringBytes` → `wantNow`). With a file store (R2) all this is off (`st.tray`).
- Old builds and an old server pass over it: without `tray` in `/hello` nothing changes.
- Tests: `tray-browser.mjs` (two devices, the real server program), `server2.mjs`, and before a release of the server `realserver.mjs` (Cloudflare's own engine). Names in `sync-client.js` are taken quickly: `names.mjs` looks there too.

### From Claude, for a page he has (b224)

The link can put something at the foot of a page that exists (`add_page` with `to_page`). **Neither the link nor the server ever changes a page.**
- The link only adds: a record in `assets` with `kind: "addition"` (`{ noteId, html, createdAt }`), and the pictures in it as ordinary ones of that page.
  An older build stores the record and shows nothing; nothing gets lost by going back.
- The app lays it down (`ad…`, the block after "Pages for Claude"; `ffFoot` finds the place, below the lowest stroke and the last word; the same
  function serves "On this page, below what is there" for files). Order: page saved first, then `C.additionDone` puts `done` on the record.
  Switched off in between, the next look finds `data-add="<id>"` in the page and only marks it. The record keeps its markup for good.
- **A device lays something down by itself only if the page was last written on it** (`note.editedOn`), because typed text knows one version
  only, the newest: a laptop with an older copy that wrote by itself would push out words typed on the tablet. Every other device asks with one line
  (`#adPill`, "Show"), and so does a page open for reading only. Never while hands are at work (`adBusy`).
- Before a tap on "Show" lays anything down, the page is taken from storage again (`adFresh`): the page on the screen can be older than the one in storage.
- `touch()` gives an edited record a time that is always later than the version it was made on, also when the other device's clock runs ahead.
  Before, such an edit could lose against the very version it had changed.
- Looked for when a page is opened, when a flick has come to rest, when something has arrived, and when Margin is seen again (`adSoon`).
- Tests: the last part of `claudelive-browser.mjs`; `claudelink.mjs`.

### Pages for Claude, figures in TikZ, and what tokens cost (b223)

- **Everything that goes to Claude is paid for by the user, in tokens** (his wish of 28 Dec 2026, 09:13: "make it least expensive in terms of
  usage of tokens"). What was measured or read in Anthropic's documents: a picture costs one token for each square of 28 x 28 dots, whatever is on it; a
  sheet of a PDF is always looked at in full size, about 1,560 tokens, plus its text; an answer is read again with every question that
  follows; what Claude writes costs about five times what it reads. So: small pictures, full sheets, no empty space, no long ids, short instructions.
- **Pages for Claude** (`tc…`, the block after "Files that become pages"): `tcLay` lays a page out out of sight, exactly as it stands in the
  notebook (`.tcstage`: its head room too, or the typed words lie beside the handwriting). Then two ways:
  - `tcTight`, for Claude: each page is a strip (`tcStrips`), empty stretches closed up, only as large as his smallest letters need
    (`tcLetter` reckons how high he writes; `TT.READ`), in two columns or over the whole width (`tcFill`); a few lines on top say what it
    is and how to write back (`tcHead`). What fits on less than a sheet goes as a **picture** (.png), which costs only as much as it is large.
  - `tcPlain`, for anybody: page by page with the lines of the paper.
  `tcPdf` writes the PDF by hand: a picture for each sheet, the typed words over it as unseen text (formulas as LaTeX). Claude looks at the
  pictures of at most 100 sheets in one PDF, hence `tc.sheets`. Nothing is stored, no page is changed.
- **Drawings in TikZ** (block "MG-01 drawings", `Tikz.is`, `Tikz.svg`): a translator for the part of TikZ, circuitikz and pgfplots that notes need. It stands
  twice, letter for letter the same, in `index.html` and `claude-link/worker.js`: change `parallel/MG-07/src/tikz.js`, then `node
  parallel/MG-07/build.mjs`. The page keeps an ordinary SVG picture; what it was made from stands in its `<desc>`, so Claude reads five lines
  instead of a picture. **What it does not know it says by name, and draws nothing** (never something that is only nearly right); options
  without effect come back as `left`. A battery and a source have their plus where the line begins, as circuitikz without options.
  A figure in TikZ is about a fifth as long as the same figure in SVG. Ways in: "```tikz caption", "```latex" with a tikzpicture in it, a bare
  `\begin{tikzpicture}` in a paste, a .tex file, the link.
- **The link, version 1.1** (`claude-link/README.md`, "What an answer costs"): four tools instead of seven, the old names are still answered. It reads
  handwriting at 10 dots a letter without the empty space, photographs as previews, kept text (`claude_text`) instead of the picture until a stroke is added.
- `.peekempty` keeps the place of a line and says nothing: a neighbour with handwriting only has no typed word and was called "(this page is empty)".
- Tests: `toclaude-browser.mjs`, `tikz.mjs`, `claudelink.mjs`.

### Files that become pages (b222)

The block after "From Claude" (`Files that become pages`, names in `ff…`). Sources of one build stand only in `index.html`; change them there.
- **Three steps, kept apart:** `ffRead(file)` makes documents (`{ title, html, pics }`), one reader for each kind; `ffCut(doc)` cuts a document into pages
  (laid out for real, out of sight, `ff.full` units high; a heading is never left alone at the foot, a long table goes on with its head on
  the next page); `ffPut(pages, to)` writes them, all of it one step for Undo. A new kind of file needs a reader and nothing else.
- **Every reader ends in `C.Md.toHtml` or in the page's own small set of tags.** Never put markup of a file on a page as it came. A web page is
  shown to a frame without scripts and without a way to the web (`ffHtml`), only to ask what its drawings look like.
- **What another app shares** comes as a form to `./share`. GitHub cannot take a form, so `sw.js` does (`takeShared`): it lays the files into
  the cache `margin-shared` and opens the app, which takes the box empty (`ffShared`). The clean-up of old caches must spare that box.
  The list of kinds in `manifest.webmanifest` is what makes Margin appear in the "Share" list.
- **A page that has a name behind its number stands at its number** ("S1P4 Loop", `sortPages`). The link has the same rule in `claude-link/worker.js`;
  `tests/claudelink.mjs` compares the two.
- Tests: `files-browser.mjs`.

### A piece of the page (b219)

The block after the lists (`A piece of the page`, names in `pc…`): what can be done with something circled, or touched.
- **`pcTake()` reads the piece at once** (strokes, typed blocks, pictures), **`pcDrop(S, piece, x, y)` puts it down** on either surface:
  still selected, one step for Undo. "Short note" in the selection's bar goes to the short note `sheetBest` would show, below
  what is there; "Main page" out of a sheet. They store what a paste stores, nothing else.
- **A picture that is fixed to the page is never caught** (`data-lock`; every page of a PDF is one). It stands in `lasso.under`, not
  in `lasso.pickedEls`: until b218 the bin took the page of the PDF along with the writing on it. What the frame shows of it can
  be copied: that piece becomes a picture of its own.
- **A pasted picture or file is a copy that belongs to its page** (`pcOwn`). `purge` erases assets by `noteId`: two pages with one
  record means that erasing one for good empties the other. Never let two pages share an asset. **Copies made before b219 still
  share one.** That is why `purge` (since b221) first asks every page that stays what it shows (`data-img`, `data-file`) and hands such a
  record to it (`noteId`) instead of erasing it, and why several things are erased in one call (`purgeItems`): one by one, a
  picture two of them shared would be handed on to the second. It may only ever spare something, never erase more.
- **A picture's place is counted from the page's words, in page units: `pcPut(fig, host, S, x, y)`.** The words begin 36 units inside
  the page, and a width read off the screen is right at 100 % only. `data-y` is not rounded while something is being dragged: a
  slow pen did not move it at all. A figure without `data-free="1"` stands in the text: Undo has to put it back there
  (`Number(null)` is 0, and that is the top left corner).
- **The look of a pen** (`pcLook`): writing stays writing, a highlight a highlight; the press of a ballpoint is written into the
  points as in b216. "Change writing that is there" (`pc.on`) wraps `begin`, `extend`, `end` of both surfaces and leaves a `swap` for
  Undo, with new ids, as every changed stroke must have. The eraser, the lasso, typing and a restart end it.
- Test: `piece-browser.mjs`.

### Only reading (b218)

`ink.reading`, switched by `m5Read(on)` (three dots, "Only read"). Learnt from both apps he uses: nothing on the page can be
written, moved or rubbed out by accident, and the way back is one tap, always in sight (`.m5readbar`, where the tools stood).
- **One question, asked at four doors**: `mayDraw`, `setTypingEnabled`, `penDetected`, `setMode`. Clicks that would change the page
  (tick boxes, pictures, folds) are stopped in the capture phase; links, sound and the page chips go on. **A new way to change a
  page has to ask `ink.reading` too.**
- It is never remembered: after a restart one can write.
- Test: `reading-browser.mjs`.

### The lists and home: small pictures of the pages (b217)

The block after the Settings one (`The lists and home`), style and script. The rows are made where they always were (`paintNotes`,
`paintRecent`, `paintHomeBoard`); `lhList`, `lhRecent`, `lhHome` dress them right afterwards, in the same task, so the list keeps
its scroll. They find a row's page by `data-note` (home: `data-nb`, `data-group`): **a new kind of row that should get a picture
needs that one attribute.** If the block throws, the lists are what they were.
- **The order of the pages** (`sort` in `meta`): somebody new gets "pages", the order of the notebook (b252, asked once at the first start). A library from before has what it had: the last written first, unless he chose.
- **A picture** (`lhPic(id, big, far)`): a box whose size comes from the style alone. `lhDraw` reads `getPageInk` and the page's words
  and pictures from storage, one page at a time, only when `handsBusy()` says no and no list slides, only for boxes in sight, and
  keeps it in memory under `lastEdited` + light or dark + paper. **It only reads. Never call `getPageInk(id, {create:true})` here,
  and never `warmInkLoad`: that memory belongs to the pages beside the open one.**
- 400 small and 60 large pictures are kept; a large one lets go of its dots when it leaves the screen.
- `cfg.listView` "rows", "grid", "names"; `cfg.homeSort` "own", "last", "name"; `state.sort` may be "pages" (by the numbers in the
  names, so S1P10 comes after S1P9; pinned pages stay in their place).
- The old buttons of the heads (Select, Insert, Chunk, S#P#, Edit, fold, New folder) are hidden and pressed by the menus behind the dots.
- Inside the left list, the sections, home and the tabs the `--hl-*` colours are redefined: folders and notebooks need strong
  colours, the words' highlighters pale ones.
- Test: `lists-browser.mjs`.

### Home is the board alone (b230)

His changes 3 and 4 (28 Dec 2026): the shortcuts bar lay over the notebooks, and "on the left there are folders and on the right also".
- **The list on the left is away on Home** (`cfg.homeRail`, default off; body class `homerail`). The button at the top left brings it back and is remembered; on a page the lists are what they were.
  What stood only in that list stands on the board while it is away: the search field (`#homeFind`) and the five lists at the foot (`#railFoot`). `lhPlace()` carries the real elements over and back,
  there are no copies. A setting that is not named in the `cfg` object with its default is dropped at the next start (`homeRail` was, at first).
- **What floats over a page belongs to a page**: one rule hides all of it where no page is open (`body:not([data-view="note"]) :is(.favbar, …)`). A new floating thing goes into that list. A recording and its player stay.
- **The search keeps its field**: from the first letter the search page takes over focus and caret (`searchField`, `searchFor(q, true)`). Upright the old field was gone after two letters and the keyboard with it.
- The lists Bookmarks, Weak topics and All rough working opened an EMPTY screen upright (the narrow layout knew only three of the views). A new view needs its line in the narrow layout too.
- **In a folder** the arrow goes one folder up, the house to the top, and a new notebook or folder is offered for that folder (`homeFolder()`).
- **Folded lists, "Focus" and "Only the page" count only while a page is open** (`body[data-view="note"][data-focus="1"]`, b265). Search, Starred, Bookmarks, Weak topics, All rough working and Recently deleted ARE lists: from a page with the lists folded away, the state one writes in, they came up
  with no size at all and "No note open. Pick a note on the left". Lying down (from 1,000 points) such a list has the room of the page that is not there. A new view of this kind needs nothing: the rules name the page, not the lists. Test: `foundlists-browser.mjs`.
- The bar without notebook tabs (`cfg.chromeTabs` off: that is how his tablet is set) has other rules (`.chrometabs[hidden] ~ …`): look at both when the top row changes.
- `cgCopy` keeps the bare name of what is hidden (no content, `display:none`): rules about neighbours decide by it, and without it his picture showed the buttons on the wrong side.
- The five lists have drawn signs (`--fi`), and "All rough working" a number only when it has been counted (`pracKnown`: that reads the handwriting of every sheet; until b264 it said 0).
- Test: `home-browser.mjs`.

### The pens of one's own (b216)

`presets` (meta "presets", settings, never a note): 0 to 16 pens `{tool, colour, width, even, ...}` (all fields: next section). Learnt from StarNote's pen box: one
tap takes a pen up (`m5Take`), a second tap or holding it opens that pen's settings (`m5PenSet`), and what is changed there is
changed on that pen. Opened from the tool's button the same window changes the pen in hand and offers "Keep it among my pens".
- **`even` = ballpoint: one thickness, however hard it is pressed.** Nothing new is stored: every point is given the press that
  draws exactly the chosen thickness (`samePress()`), so an old build and another device draw the same line.
- **Millimetres** (`m5Mm`, `m5Wide`): a page is A4, 794 units = 210 mm. A pen that feels the press draws about a third of `width`
  at an ordinary press, a ballpoint all of it, the highlighter four times it.
- `cfg.ownColours` = the last seven colours picked by hand. The six named colours follow the light and dark paper, own ones do not.
- The pencil has no button of its own any more: `#tool_pen` stands for the one of the two last used. Only a real finger or pen gets
  that; `.click()` from the app (favourites bar, tests) means the pen.
- When the pens need the room the thicknesses and then the six colours leave the row (`m5Room`, classes `m5tight`, `m5tighter`).
- **In `makeSurface` the settings were hidden by a parameter called `cfg`** (now `parts`): "double tap for the eraser" had never
  worked and "double tap near the foot adds half a page" could not be switched off. Both read their switch now; the double tap is
  off until it is asked for (config revision 3), because a small colon is two quick dots.
- Test: `pens-browser.mjs` (b215 passes 3 of its first 13).

### Kinds of pen, kinds of line, tape, the pointer (b235, b236)

His changes 7 and 11 (29 Dec 2026, eight pictures of Samsung Notes): "all those pens, all those options … leave no stone unturned".

- **Old handwriting is drawn as it was, for ever** (`penforever.mjs`, b253): a stroke is stored as points, so a changed curve, pressure rule or colour name would change every page ever written. A new way of drawing gets a field of its own on NEW strokes; a stroke without the
  field goes through the old code untouched. The test holds for all builds from b247 on.
- **A stroke may carry three more fields**, each only when it is not the usual: `nib` ("cal", "brush"; on a highlighter "round", "tape"), `dash` ("taper", "dash", "dot"),
  `see` (opacity, 0.1 to 1). x, y and press are stored as ever; the look is worked out while drawing (`oddPath`, from `Pen.middle`, `taper`, `broad`, `dashes`,
  `dots`). A build before b235 passes over the fields and draws an ordinary line at the same place. Whatever makes a stroke out of a stroke must copy **every** key.
- **A pen is** tool, colour, width and `PEN_BITS` (`even, nib, dash, see, line, fit`). Move them only with `takeBits`, compare with `sameBits`, hand them to a stroke with `dress`:
  a field forgotten in one place is a pen that changes when it is taken up again. `M5_KINDS` is the one list of kinds (name, range and step in mm).
- `line` = straight lines only (`straightNow()`, with the ruler); a line all but level or upright becomes so (`straightOf`). `fit` = a highlighter as tall as the words
  (`fitWords`, `wordsUnder`): a level line over typed words or handwriting is laid straight on them.
- A brush stores the whole swing of the press (`strokePressure`); every other pen the narrowed one.
- **One set of pens, on both bars.** `presets` fills the row (`m5Favs`) and the favourites bar (entry `pens`; `favFace`, `m5PenSide`: lying, tip to the page). `m5Faces(i)`
  repaints pen i in both; `buildPresets` makes both anew. The seven fixed pens the bar had are only known to be carried over (`favPensOver`, once both the settings and the pens are read).
- **What the bar carries** is chosen beside it (`favChoose`, `buildFavPick`: tap = on or off, drag = order); the same tiles stand in Settings.
- **Colours**: `m5Palette` is the one colour window (pages one swipes; the first is his: the six that turn with dark paper, and the last seven used). The colours in the row are
  `cfg.rowColours` (`rowColours()`; a second tap or holding one changes it).
- **Tape** (`nib: "tape"`, tool "marker"): opaque until it is tapped. Which strips are lifted is only in memory (`tapeOpen`). In a PDF, a picture or a page for Claude it is always
  see-through (`tapeLook`: drawn with `once` and an id), or what is under it would be lost to the reader. The finger's tap is read in `tapeTaps`, the pen's in `S.end`.
- **The pointer** (`ink.tool === "laser"`): not a drawing tool, not in `toolMem`; it draws on a canvas of its own and stores nothing. Any pen ends it (`penAgain`).
- The eraser: `cfg.eraseFelt` = false, true (highlighter only) or "tape"; `eraseTakes(s)` decides, for whole strokes and for parts.
- **Save as a PDF** (P067): `tcOpen({ pdf: true, book })` is the plain way of "Pages for Claude", with a door of its own; working pages stand behind their page.
- Tests: `penkinds-browser.mjs`, `tape-browser.mjs`, and `undoall-browser.mjs`: things done at random, then Undo to the very beginning and Redo to the very end (`SEED=1,2 STEPS=16`).

### A corner under the nib, and two fingers that always zoom (b237)

His change 12 (29 Dec 2026): "they start with the corner, but when I keep increasing the size, it deviates from my pen nib … any image, any text … while zooming out, zooming in … think of more such problems".

- **The lasso's corner** (`lassoBeginScale`, `lassoBoxFromHandle`, `lassoScaleTo`): handwriting goes where the nib goes, wide or high. Within 7 px of the line from corner to corner it keeps its shape; that line is
  drawn dotted (`scaleOrig.guide`), the frame thicker. A picture or typed words in the box, or `cfg.lassoKeep`, keep the shape always: the corner is the nearest place on that line. Never take the larger of two growths: over a flat
  piece of writing the corner ran 200 px ahead of the pen. The nib rarely lands on the very corner: the rest melts away on the first 40 px (`off`, `far`).
- **A catch is never thinner than 20** (`lassoSnapBox`): a straight line had no height, its corners lay on one spot and it leapt to eight times its size.
- **A picture's corners** (`figStart`, `figPull`) have one rule for the finger's grips and for the lasso. A picture that stands in the text stays in it (`scaleOrig.fig`); it used to fall out and cover the words below.
- **What is in hand has the pen's layer** (`S.inHand`, `S.handLayer`, `S.handMoved`; b264): the loop while it is drawn, and the piece that is moved or pulled. The page is drawn once without the piece (`S.drawing.lifted`), then only the layer. Each report used to draw the whole page again: 96,000 shapes for one loop on a page of 2,400 strokes. When the drag ends, `S.redraw()` puts the piece back: every new way out of a drag has to do that. Test: `lassolayer-browser.mjs`.
- **Typed words count where they stand** (`lassoWordsIn`, `lassoWordsBox`, `lasso.words`): a paragraph is as wide as the page, and a box round a picture on the right took words on the left along. The frame hugs the words that were caught;
  the block grows as a whole, its `line-height` by whole lines of the paper, and never out of the page on the left (`lassoScaleWords`).
- **A second finger means zoom or scroll** (`touchGesture`, first lines): what the first finger had begun goes back (`fingerYields` for writing and the lasso, `imgYields` for a picture). A finger on a selected picture counts as a finger
  (it did not: two fingers moved the picture, tore it out of the text and opened its menu). Scrolling and zooming leave a picture selected; a tap beside it puts it down (`imgAway`).
- **The little window with the zoom stands at the top of the page**, never where the fingers were: the second of two pinches at the same spot did nothing. A finger or the pen on the paper takes it away.
- Whatever lies in the zoomed page and is meant for a finger is divided by the zoom (`--g:calc(24px / var(--z, 1))`), and so is what the canvas draws for the hand (`drawLasso`).
- `MarginDiag.lassoBox()` gives the frame on the screen. Test: `corner-browser.mjs` (his build b231 passes 8 of the first 28).

### A notebook's own paper, and more room in between (b238)

- **Paper** (`paperOf(nbId)`, `paperNow()`, `paperWindow`): two optional fields in the notebook's record, `paper` (one of `C.TEMPLATES`) and `ground` (`GROUNDS`: cream, grey, green, blue, rose). Without them the notebook has `cfg.template` on white.
  Never read `cfg.template` for a page: ask `paperOf(note.notebookId)`; the page pictures, the PDF and the pages for Claude do. The colours are `--g-cream` … (light and dark); `#paper[data-ground]` hands them to `--field`, working pages and
  short notes keep their own ground. `paperNow()` runs wherever `state.nbId` or `state.notebooks` changes. The window writes through `C.updateNotebook` and always takes the record from `state.notebooks` anew: the lists are read again after every tap.
- **More room** (`sp`, `spaceUse`, `spaceWire`): armed under the paperclip or on the favourites bar (`space`), good for one drag of pen, finger or mouse (`mayDraw` says yes while `sp.on`). What has its middle below the pen moves by whole lines (`leadOf()`):
  strokes, free pictures, and the typed words, whose first block gets `margin-top` (the room between two blocks is the larger of the two margins, not their sum). It borrows the lasso's Undo: `lassoCapture`, `lassoCommit`, with `marginTop` in the shot.
  Up closes only empty room (`least`). The page gets longer when the last stroke needs it (`pageExtra`). A second finger takes it back (`fingerYields`).
- **Signs are not text:** `button` and the bars (`header.top`, `.chrometabs`, `.inktools`, `.favbar`, `.fmtbar`, `.lassobar`, `.trashbar`) carry `user-select: none`. A new bar gets it too: a drag that begins on it would mark its signs and the words of the page. Fields inside stay usable (Chrome lets what one types in be marked).
- Test: `paper-browser.mjs`.

### The look of a page: the same letters and lines on every device (b252)

Until b251 typed words stood in whatever font the device had, 16 px, and "Size of the words" never reached the page in hand. So a line broke at another word on the laptop than on the tablet, and handwriting beside
the words stood beside other words. Since b252 a page says itself how it looks.
- **`look` in the page's record** (`{ f, s, l }`, optional): `f` 1 = the letters that are in the file itself; none = the device's own font, as before. `s` size of the words, `l` height of the lines: written down with the first stroke that is
  saved on the page (`bumpNote`, `_lookFor`), because from then on they must not move any more. `bornLook()` gives it to every new page, short note and working page; `LOOKS = 1` is the number of today's letters.
  **A page without `look` is never changed by the app itself.** He can: Settings, Paper and text, `#lookHere` ("Same lines on every device"), one step of Undo.
- **The letters** are in `<script type="text/plain" id="pagefont">`: lines `key|family|weight|style|base64` (Roboto, cut down; Noto for signs; OFL, see `licences.html`). `fontIn(keys)` makes `FontFace`s out of bytes: they are there at once. As a
  `data:` address in the CSS they came one painted picture late, and every page jumped. `fontNeeds(html)` says which are needed. Other letters (Hindi, emoji) come from the device as always.
  **Never change these letters or their widths.** Another font is `f: 2` with keys of its own, or every line on every page breaks anew under its handwriting.
- **`lookOn(box, record, lines)`** dresses whatever shows a page (class `look1`, `--body-size`, `--lead`), and has to be called BEFORE the words are put in: page in hand, both bands (`bandIs.*.look`), working sheet, short strip, small pictures, PDF
  and pictures (`tcLay`, `tcSheet`), `ffStage`. `leadOf(host)` is the height of a line of that page; never read `--lead` of the root for a page. Pages from Claude get `f: 1` (`claude-link/worker.js`).
- Test: `onefont-browser.mjs` (line breaks at 251 zooms and six densities).

### A button that repeats, and a tap of two fingers (b239)
- `holdRepeat(el, fn)` watches the end of the press at the **window**. Never at the button alone: bars are rebuilt (`buildFavBar` on every page, `paintEdge`, `setMode`), a removed element gets no `pointerup` and no `lostpointercapture`, and Undo then went on for ever: the whole session, and every new stroke 0.28 seconds after it was written. Any other thing that goes on while something is pressed has to end the same five ways: lifted, cancelled, seen hovering (`pointermove` without `buttons`), another press, window out of sight.
- `globalUndo` / `globalRedo` answer `false` when there is nothing to go on with or the page is being changed; the repeating stops there. While the page Undo asked for is on its way (`jumpPending`), further presses do nothing.
- Two fingers undo, three redo (`tapG`): only on the page, none broader than `TAP_BROAD` (76 CSS pixels), no pen near; a tap that ends in `pointercancel` waits 280 ms for a pen, because that is what Android does with a hand when the pen comes.
- Words just typed are `hist.due` until `snapText` has noted them; `undoStep` notes them first. A lasso step that moves typed words or a picture tells the words' list (`lassoNoted`). A page gets its own steps the moment it is opened (`loadNoteInk`), and Undo waits while its handwriting is on its way.
- Tests: `undohold-browser.mjs`, `big-16-undo-browser.mjs`, `big-16-everything-browser.mjs` (`SEED=1,2 STEPS=25`).

### Pictures in the hand, and Undo that goes there (b240)

- **The page stands still while a picture is pulled** (`figStill`): no scroll anchoring (`body.figbusy`), and `#body` keeps the height it has until the page is laid out again. A picture between the lines had made its page longer than a sheet; pulled smaller, it drew the next page up.
- **Where a new one goes** (`picLook`, asked when the file window opens, not when the file comes): to the page he looks at, at a free place in sight (`picRoom`), laid freely, in his hand. Only while he types it goes in at the caret. A second page may have come meanwhile: `picPageBack`. Anything else that is put on a page from outside asks `picLook` too.
- **Over the join** (`imgTo`, `imgEdge`, `figCross`): dropped with its middle on the other page it becomes that page's own; near the edge the page rolls. Two or more steps that are one act go through `asOne(fn)`: they carry the same `chain`, and Undo takes them together (`chainOn`). The lasso does it too.
- `picSet` is the only way a picture's bytes change (crop, turn, the whole picture again): the untouched picture stays in `orig`, one step for Undo with its place.
- **A step knows its place** (`noteId`, `nbId`, `sectionId`, `atX`, `atY`, for big steps as well). `undoStep` goes there first (`jumpTo`), and `paintDoc` holds the page-turning off (`handover.until`) until the eye is on it; `spotShow` draws the ring. So does `revealBounds` while it scrolls within a page (b244): the neighbour that fills more of the screen took over at the first step, and the scroll ended there. A step without a place only shows the caret.
- `imgBar`: seven buttons, everything else under More; the old buttons are still there, hidden, because the shortcuts and the tests press them. Lifting the finger that opened a hold menu is not a tap on it (`menuUnderFinger`).
- **One name, one thing.** Nearly everything lives in one function; a second `var x` or `function x` silently takes the first one's place. `tests/names.mjs` finds it. That is how the lists came to be read after every word from b226 to b239 (`handsBusy`, now `followBusy` for the player).
- Tests: `picmove-browser.mjs`, `quiet-browser.mjs`, `names.mjs`.
- **Whatever is put in at the typing line: `lineAfter(node, into)` right after `insertNode` (b248).** The live range grows around what comes in, so it counts as marked, and the next letter he types takes its place. `into`: the part that waits for his words (the
  empty line behind a picture, the first box of a checklist, the inside of a quote); without it the line stands behind the thing. A line across the page brings an empty line along (`insertBlock`). Watched by `typeon-browser.mjs`.

### A PDF, two ways; pages that come and go (b241)

- **One window** (`ffAsk`) for every PDF, whichever way it comes: `#anyFile`, `#pdfFile`, dropped, shared, in a zip. `pdfOpen` reads it first (a locked or broken one gets only the icon, with the reason). `pdfPut` makes the pages through `pagesPut`, the same road Word and Markdown take (`ffPut`): behind a page, at the end of a section or notebook, or into the empty first page of a new notebook.
- A PDF's page is a picture (`figure.pdfpage`, locked, `data-ratio`), WebP, `PDF_WIDTH` 2000, one after the other: several at once do not fit into a tablet's memory. What it says is kept in the note as `words` and looked through by `matchNote`. Never show `words` as text of the page: it lies under the picture already.
- **`pagesStep`** makes one step for Undo of pages that come or go: they go to Recently deleted and come back, page numbers move with them, except those renamed since. Every new way to add or remove a page calls it.
- An attached file stands where he looks (`picLook`, `placeAt`), not behind the last typed word. It is still a `span.filechip` in the text.
- **A new builder chat** (`cgFoot`, `cgFirst`, `cgAway`): the pages called "Builder chat" in "Margin changes" name the chat (the newest that has a chat's address counts) and the project (`https://claude.ai/project/…`, may stand on an older one). The words "time for a new chat" on such a page colour the line. No address of his is in the code.
- Tests: `pdfpages-browser.mjs`, `changes-browser.mjs`.

**Room beside a PDF (31 Dec 2026).** A tick in the window (`#ffRoom`): the PDF's page takes 68 % of the width, the rest is free paper (on the left for a left-handed layout). The free part is drawn INTO the picture (`pdfRoom`), so no place that shows,
prints, copies or sends a page has to know of it, nor an older build. Not remembered from one file to the next. Open: the same for pages that are there already.

### The PDF itself is kept with its pages (b254)

Up to b253 the file was thrown away once its pages were pictures. What it could still have given (sharp at any size, words to mark, links, a PDF that goes out as good as it came in) cannot be made good later, so since b254 it stays. What uses it: one line in the three dots, "The PDF as it came" (`srcItem`, `srcOpen`), and the lens (b257, below).
- **Two records.** The file: `kind: "file"`, `role: "source"`, `n` pages, up to 60 MB (`SOURCE_MOST`; a backup writes it as one text). Each picture made from it: `src: { f: the file, p: which page }`, and with room beside the PDF `x`, `w`: where in the picture the page begins and how wide it is
  (`pdfRoom`; nobody could tell later). A picture with `orig` was cut or turned since: `src` is still true, `x` and `w` are about `orig`.
- **A file with a `role` is not a file of a page** (`isSource`, `goesAlong`). It stands in no page's words, so chips, clippings, printing and `shareNotebook` never meet it. `filesFor`, `pageMarks`, every copy of a page, `takeShared` and the Claude link pass over it. **Whatever new lists, counts, copies or gives away files asks `goesAlong` or `!a.role`.**
- **Never give it out with a page:** it holds the pages he left out or erased. A PDF made from it one day may only hold the pages that are there.
- **It is written once and moved seldom.** A record with a Blob is written anew as a whole at every change. So `deleteNote` does not touch it (200 pages taken back would have written it 200 times), nothing dates it, and only `purge` hands it on (`sourceHeirs`: to a page that stays and has a picture with this `src`, a living one first; the pictures are only looked through when such a file is due).
- **Kept once.** `sourceFor` compares the bytes with the files that are here; a book comes in two hundred pages at a time. It also says no: too large, or less than 300 MB would be left. `keepSource` comes after the last page (`about.last` in `pagesPut`, before the step for Undo): pages matter more, and a refusal of the browser is not a fault that he hears of. A `src` whose file is not there is harmless everywhere.
- **On its way to the other device it is the last** (`sync-client.js`, `role`): never put ready ahead, Wi-Fi only, after every recording and attached file, at most `LAST` = 16 halves of a megabyte of all such files on the tray, and no word when there is no room for it. With the rule for attached files one PDF would have filled the tray for four days.
- An older Margin beside it keeps it like an attached file; if it erases the first page there, the file comes back from here.
- Tests: `pdfsource.mjs` (storage), `pdftwo.mjs` (two devices, and b253 on one of them), `pdfkeep-browser.mjs`, the end of `tray-browser.mjs`, `museum-browser.mjs` (b254).

### A lens over a PDF's page, and a page as tall as its sheet (b257)

**The lens** (`lens…`, behind `pdfPut`). The picture of a PDF's page is 2,000 points across: soft as soon as he goes nearer than the width of his tablet. When the page stands still (180 ms) and the picture is stretched by more than 12 %, the part in sight is drawn anew
from the kept file, point for point, on a canvas over the picture. Measured at 300 %: the edge of a black field takes 0 points instead of 4; there after 0.35 to 1 s, a scanned sheet of 2,480 x 3,508 as well; with the processor four times slower 0.7 to 1.1 s, a drawing of 60,000 lines 2.9 s.
- **The picture stays** underneath and stays what is printed, sent, shown small and read by an older build. No file here, a picture with `orig`, a damaged file: as before, and not a word about it (`lens.none`).
- **It lies beside `#body`, never in it**, or it would be saved with the page: in a `.lensbed` without height, the first thing in `.sheet` / `.peekpage`. Not without the bed: a thing with `position:absolute` and no `top` stands somewhere else in Chrome when its box is zoomed and the parent is not. Height in the pile: picture, lens 1, a dragged picture 2, handwriting 6.
- **Its place is a share of the picture** (`x0` … `y1`), not points of the screen. A page that is turned takes it along in the same moment (`lensMoved`, a MutationObserver on the three bodies): never a lens over another page's picture.
- **The pen comes first:** nothing is drawn while `pageMoving()`; pdf.js goes on in slices of 15 ms (`onContinue`).
- **Memory:** eight million points for everything in sight together (four on a device with less than 4 GB), one file at a time, read in pieces (`PDFDataRangeTransport`), let go 30 s after it was needed and at once when the app goes behind another one.
- Not there yet: on working sheets and short notes. Tests: `pdflens-browser.mjs`.

**As tall as its sheet.** "… the same size as the PDF pages" (his change 16): the pictures had the right shape since b241, the pages were 1,500 units long like every other one, so each sheet of A4 had a quarter of a page of lines under it, a slide two thirds. Since b257 a page made from a PDF has
`look.t`, its own height (`pdfTall`: the picture and one line; at least 900). `pageHeightOf` is still the only place that says how tall a page is; it asks `pageTall`, which `tallKnow` fills from the lists, from `lookOn` and from `patchListRecord`.
- **Only pages that come in from now on.** A page keeps the look it was written with: what stands under an older sheet would lie under the next page.
- **At least 900**, because above and below the page in hand only one other page is drawn: two slides of 447 would leave a third of his screen empty. Pages as small as slides need more neighbours first.
- An older build passes `t` over and shows 1,500. What is written there wholly below the foot makes the page longer here when it arrives (`inkFits`, `px:`). `t` is a share of `look`, so it travels, is copied and shared with it.
- `--last-h` on `#paper` (`roomBelow`) is the height that the room under the last page counts with; with `--page-h` a short last page could not come up and the page above took over.
- The bands had 20vh of padding under a PDF's page that the page in hand has not (`.peekpage:has(figure.pdfpage)`): nobody saw it while 1,500 was longer than everything.
- Tests: `pdfsize-browser.mjs` (every frame of a pull through all pages, both ways: no picture moves against another, no hole).

### The words of a PDF's page, to copy (b262)

"Copy words of this PDF..." in the menu of a held finger (or the mouse held down) on such a page, and in the three dots (`pwOpen`). No layer of invisible words over the page: it would stand between the finger and the page (scrolling, holding, the two-finger tap) and between the pen and the ink.
- The words come from the kept file, through the same reader as the lens (`lensPage`), always upright (`rotation: 0`); the place of the finger is turned back with the page. `pwPars`: pieces, lines, paragraphs (a gap, another size, the top of the next column, a line that is set in). A word cut by a hyphen keeps it: nobody can know whether it belongs there.
- The paragraph that was held is marked, and what is marked is copied. The marking is read at `pointerdown` of the button, before the tap takes it away.
- No file on this device: the words kept with the note (`words`, for the search), in one piece. None at all: a scanned page, and it says so.
- `rowSays`: the line under a page's name in the lists; a PDF's page says what stands on it. Test: `pdfwords-browser.mjs`.

### A link in a PDF (b266)

A tap of a finger or a click of the mouse on a link of a PDF's page brings the small button that also offers a recording (`#hearHere`, `hearOffer({ says, go, box })`), with the place it leads to: "example.org/paper", "Page 12". The button opens it; the tap alone never does, because a PDF can say one thing and lead to another.
- The links are asked of the kept file at the tap (`plTap`, `plLinks`, through the reader of the lens, `lensPage`), and the answer stays in memory (`pl.of`). Nothing is stored, and the file of a page that nobody taps is never opened. No file here, or a picture that was cut: nothing, as before.
- Only `https`, `http`, `mailto`, `tel`. pdf.js leaves `url` empty for a program or a file on the computer; `new URL` writes a foreign alphabet in plain letters, so a look-alike name is seen. The end of the name is never cut off: that is where one sees whose it is.
- Inside the PDF: `plNote` looks for the page that was made from that page (`src.f`, `src.p` of its picture), first as many pages on as in the PDF, then in the whole notebook.
- A word with a recording behind it comes first (`hearTap`). The pen never follows a link, except in "Only read". A tap on a link brings no cursor and no keyboard (`hear.eat`); at the first link of a page that is known only when the file has answered, and the cursor is taken away again.
- The button is as long as the paper allows, also beside open lists (`plSays`, `room`). Test: `pdflinks-browser.mjs`.

### "Save as a PDF": lines, and the PDF's own pages (b260)

Until b259 every sheet was one picture with 200 dots to the inch. A page out of a PDF went out as a photograph of itself: no word in it could be marked, and a lecture became five times as heavy.
- **Handwriting as lines** (`tcLines`, `tcCtx`, `TcPath`, `tcCurves`). The strokes are drawn by `drawStroke`, the code of the screen; here it draws into something that writes down what a PDF calls it. `Path2D` is exchanged for ours while that runs (nothing waits in between). Outlines become curves that stay within a tenth of a unit, less for something as small as a full stop:
  a page of 260 written words takes 300 KB instead of 650. What it does not know (a colour that is no `#rrggbb`, another path) is an error, and that sheet is a picture as before. **A new kind of pen has to be looked at in a PDF** (`KEEP=<folder>` with `pdfout`).
- **The pages of a PDF come out of the kept file** (`tcOwnPage`, `tcBare`, `tcMerge`; pdf-lib 1.17.1, fetched when it is needed and then kept by `sw.js`). `tcPdf` leaves an empty page, `tcMerge` fills it, so the list of pages beside the PDF still leads to it. The box of the page is the PDF's own; it grows where there is writing beside or below, or room for notes.
- **Never more than the pages that are there.** `tcBare` takes the page apart before it is copied: no link to another page (it would bring that page along), only links to the internet; of the store of pictures, drawings and fonts only what this page uses, also inside drawings; of a note stuck on it only how it looks. The erased sheet is looked for in the finished file by the test.
- A picture as before, without a word: locked, damaged, over 40 MB, with layers, cut or turned, typed words or another picture on the page, no net when the program was never fetched, a notebook that travels in the file (`inside`). If putting it together fails at the end, the whole file is made once more that way (`tc.noSrc`).
- Printing and the sheets for Claude are pictures as before.
- **The programs of others are taken over from the build before** (`SAME` in `sw.js`: the PDF reader, its worker, pdf-lib): an update fetched 1.4 MB of them once more, and pdf-lib would have been gone after each. So none of them may ever change under its name: a newer one gets a new file name (`tests/same.mjs` holds their fingerprints).
- Compared on 1 Jan 2027: 154 pages out of 110 PDFs of a TeX system and others, taken out with `tcBare`: the same picture, the same words, all but one file, which cannot be opened. Tests: `pdfout-browser.mjs`.

### What a page from somebody else may not do (F5 and F8, b261)

A page comes from a shared notebook, a backup, the sync, Claude. That nothing in it runs was looked after before (big-19). What was left needs no script at all, and because the page of last time opens by itself, each of these would have met him at every start:
- **Names.** A part of a page with the name of a part of the app is found in its place; `<img name="getElementById">` takes that function away from the whole document, and the app did not start any more. `safeHtml` gives such a part another name (`pg-…`), together with what points to it inside the page (the arrow head of a drawing), and takes `name` away. `safeMine` knows our
  names by itself: those in the file, and every `.id = "…"` in the program.
- **Places.** `position: fixed` or `sticky`, written in any way, and the looks of ours that are fastened to the screen: `SAFE_OVER`. **A new look with `position: fixed` has to be added there; `tests/doors.mjs` says so.**
- `SAFE_MORE` decides on the raw text whether a page has to be taken apart at all. It may ask too often, never too seldom. An ordinary page still comes back letter by letter.
- **The second wall** is the last line of `index.html`: from there on the browser refuses every script in the markup, every `on…=`, every `javascript:`, every `eval`, and every program from another address. **So: `addEventListener`, never `onclick="…"`; a library lies beside `index.html` and in the lists `EXTRA` and `SAME` of `sw.js`.**
  It is set at the end and not in the head with the prints of our scripts: one wrong print after a hurried change, and the app would start nowhere. `big-19` switches it off (`Page.setBypassCSP`), because it asks whether the first wall holds alone.
- **A page that takes the app down with it** (`doorLook`): a picture the memory cannot hold, a drawing that repeats itself without end. A mark in `localStorage` (`margin.door`) from the start until the first page has stood for four seconds; the browser that dies leaves it there, and the next start shows Home with the way in. Laying the app aside or loading it again takes the mark away. A mark younger than that counts only the second time in a row: it may belong to a second window that opens the same page just now (b262).
- **A packed file is counted while it unpacks** (`FF_MOST`, `nsFlow`): what it says of its own size need not be true.
Tests: `doors.mjs`, `doors-browser.mjs` (on b260 seven of its checks fail; the first page of it leaves an app that does not start).

### Files from outside that are not what they should be (night of 30 Dec 2026)

- **A backup file is read twice only for "Take the one from the file"** (`importFile`); with the other ways what is whole in a broken file comes in (`readBackupFile`), words first, and the rest is counted.
  **It is written only over what it was compared with** (`putCompared`): what the copying or another window put there meanwhile is compared once more (joint.mjs). A new kind of record gets
  its line in `normalise`: what has the wrong type is put right or left out and counted (`odd`), an attachment with damaged bytes keeps its record (`blobOmitted`, `hurt`) so that a better file fills it in.
- **What can be closed in the middle leaves a note** in `margin-safety` (`opening` for a backup, `coming` for pages) and the next start says so (`openingCut`, `comingCut`). The work holds a lock (`ffAlone`)
  and clearing up waits for it (`ffAfter`): without it a second window takes work that is still going on for something left behind, and clears it away.
- **Pages come into a notebook one by one** (`pagesPut` makes a page when it is its turn, never all of them ahead). Anything long goes through `run.until(…)`, or "Stop" does not reach it. An error meant for him
  is made with `ffPlain`; every other one is put into words by `whyNot`.
- **`say()` is seen over an open window** (`sayOver`): the strip on the page lies behind Settings.
- **A picture is read with `picBits`**, never with `new Image()` alone: an `<img>` says "loaded" for a damaged file and gives a black square. A JPEG gets white under it before anything is drawn.
- One listener for "paste" on the page. Two of them took the same picture.
- Tests: `badfiles-browser.mjs` (`BADFILES=backup,pdf,picture`).

### The look of what floats, and nothing at the foot (b242)

- `BAR_LOOKS`: the two bars and the three side tabs, each with a size and a see-through (0 to 85 %), `barLookRows` draws the sliders anywhere. `--op` on the element is what he chose; under a finger, a mouse or a hovering pen it is 1; while the pen writes `min(.22, var(--op))`. A new floating thing gets a line there. All of it in `BAR_KEYS` (belongs to the device).
- A tap on a grip (moved less than 7 points) opens that window; it does not nail the bar to its place.
- `paintDockRail`: the tabs of put-away sheets show only if neither the icons at the top nor the shortcuts bar are on the screen (`sheetsInReach`), or if he has switched them on (`cfg.dockTabs`).
- Test: `barlook-browser.mjs`.

### The app's side of several people: the window, the link, what a member sees (accounts)

The block "people (accounts)" in `index.html`, names `pp…`, before "boot"; the server's side stands under "Several people, each with a closed place".
- **The link** `<app>#join=<base64url of {u,k,n}>` is the key to somebody's notes. `ppEarly` takes it out of the address in the first line of the app, before anything can store it, and hears `hashchange` before all
  others. `sw.js` keeps a page without what stands behind the "#" for the same reason: a cache keeps whole addresses (seen in `people-browser.mjs`).
- **Never two people's notes on one device.** Whose notes it has, the engine knows (`sync.eng.kv("whose")`), also while copying is switched off. `ppCome` refuses everything else; only the same person's new
  key is taken, and without `forget()`. `forget()` wipes `whose`: never call it on a device that has somebody's notes unless the same person comes back (`ppCome` looks first).
- The server is asked before the question is put (`ppTry`), so a dead link changes nothing and the name is the one the server knows. In `ppStart` address and key are stored last: gone in between, nothing copies.
- **What a member does not see** hangs on `ppGuest()`: `body.ppguest .cgbtn`, `cg.on` off, `ppNews`, the words of `syncWords`. Something new that is between the owner and Claude has to ask it too.
- `localStorage["margin-people"]` is a print of what /hello said (`ppHeard`), right before the first paint and without the net. An older server says nothing of people: then it is empty and nothing is different.
- Names go in with `textContent` only. Questions come from `ppSure`/`ppSay` (a window of its own, Escape is "no"), not from `confirm()`.
- **"Delete my account"** (`ppMine`, `ppLeave`, `/account`; b252, with his yes of 31 Dec 2026): it only marks (`people.gone`), the app asks twice, and nothing is copied from then on (410). For thirty days one tap brings everything back;
  then the shelf empties itself by its own alarm (`EMPTY`). The shelf is told first, then the list, so that nothing can be emptied while the door is still open. The notes on the devices are never touched. The owner has no such button.
- Tests: `people-browser.mjs`, `whose.mjs`, `server2.mjs`, `settings-browser.mjs`, `leaving.mjs`, `leaving-browser.mjs`.

### Settings: a short first page (b215)

The block after MG-05's (`Settings: a short first page`), style and script. Learnt from Samsung Notes and StarNote: Settings is
a page of a few rows; every row says how it stands now; a tap opens that row's own page; choices are shown, not described.
- **`SX_FRONT` is the first page, `SX` every page** (name, icon, `up`, `now()`, `rows`). Row types: `sw` switch, `sl` slider,
  `ch` one of a few, `pic` pictures, `go` a deeper page, `do` a button, `put` something the app builds itself, `field`, `line`,
  `say`, `note`. A plain text starts a new card; `"more"` folds the rest under "Rarely needed". `SX_WORDS` = more search words.
- **A new setting: make its control in the old Settings markup as before (id, wiring), then add one row to `SX`.** No control was
  made anew: the script moves the old ones at start-up. If anything throws, every control goes back and the old list is what is
  left, so the old markup must go on working.
- **`openSettings(page)` is the only way in** (`openSettings("sync")` = "Backup and data"). It fills the controls first and takes
  the snapshot for Undo after that. `cfgFrom()` copies: Undo and Reset must never hand out the defaults themselves.
- Two panes from 900 px of width. Escape and Android's Back go one page back, then close.
- Test: `settings-browser.mjs` (b214 passes 2 of its first 12).

### The app's own faults, and "Report a problem" (night of 30 Dec)

- **The script block `faults` stands before the core**, so that it hears a fault of the start too: `error`, `unhandledrejection`, and every `console.error` / `console.warn`
  that is given an error. So a place that catches something and goes on needs nothing but its `console.error("words", e)`.
- **No text of an error is ever copied.** What is kept are sentences of the block's own list (`FAULT_SAYS`) that were recognised in it, a kind from `FAULT_KINDS`, places in the
  app's own files, a word for the part of the app. A new sentence worth knowing: add it to the list. Never store the message, a title, a file's name, an address, an id.
- `localStorage["margin-faults"]`, this device only, at most 50; never synced, never in a backup, no store in IndexedDB. No banner for a small fault.
- The window (`rp…`, after the shelf) shows in the grey box the whole of what is copied, saved or shared. The app sends nothing. A row of Settings with `press` opens a window instead of a page.
- Escape closes the window on top (where he is, else the last in the file), not the first one that is open.
- Tests: `faults.mjs`, `faults-browser.mjs`. `MARGIN_FAULTS=1 node tests/all.mjs <words>` prints under each suite's log what the app did wrong meanwhile.

### The bars are icons (b210)

The buttons were not rebuilt. Each still holds its word as text (scripts write
"Stop 12:40", "Panels", "Light" into them and tests read them); the stylesheet block
"b212: the bars are icons" sets `font-size:0` on a fixed list of ids and paints
`::before` with a mask (`--ico`). So: **to add an icon button, add its id to that block;
to change a label, change the text as before.** A state that used to be a different word
is a different picture keyed on `aria-pressed`, `.on`, `body.dark` or `data-state`
(`paintSync` sets `data-state` on `#syncChip`). `.topright` and `.docbar` are one row with
sideways scroll — never give them `flex-wrap:wrap` again; the order in the page bar is set
with `order`, not by moving markup. The hint (`#penTip`) appears when the pen or mouse stays
over the same control (`helpHost`, since b233 `hintOver`), whatever it wanders; the words come from `title`
(moved to `data-help` on first show so the browser's own tooltip does not double it).
A button inside `.segmented` is painted by one rule and is FILLED when `aria-pressed="true"`
(or `.on`): that is the only thing that shows which tool or mode is on, so a new grouped
button must set `aria-pressed`, not a class of its own.

### Saving: what you wrote reaches storage, on its own page (b208)

- **A save names its page.** `S.flush` hands `S.owner` to `noteSurface.save`;
  nothing reads `state.noteId` at write time (a save that ran just after a page
  turn used to write one page's ink into the next page's record).
- **A page whose ink is still loading is not saved in that state** (`S.loading`);
  strokes drawn in that gap are kept (`early`) and joined on when it arrives.
- **`markSaved()` only if nothing was typed since the copy was taken**
  (`state.dirtySeq`, compared in `writeNote`). The ink's save never calls
  `markSaved` — it used to, and took the dirty flag down under unsaved typing.
- **`flush()` always captures the words now.** If a write is already in the
  air the capture waits its turn in `state.saveNext[id]` — one per page, newest
  wins — and `writeNote` drains it. It used to stand down, and a page turn in
  that moment lost the words for good.
- Still open (not changed, noted honestly): `C.saveNote` / `C.bumpNote` /
  `C.markRevised` are get-then-put and not atomic, so two writers of one record
  can still lose an update to each other.

**When storage refuses** (night of 30 Dec 2026; `tests/badsave-browser.mjs`, sections broken, full, closed, emptied, big):

- **A full device closes the connection.** Measured with Chrome 159 on a disk filled to the brim: the write is taken back
  (`QuotaExceededError`), everything else in the air is cut off (`AbortError`, `UnknownError`, `InvalidStateError`), some 50 ms later the
  connection is closed, for reading too, and stays closed when there is room again. So **no code keeps a connection**: everything goes through
  `ask(work)` in the core (forgets a closed one, asks again on a new one); `db.onclose` forgets it. A new database of its own needs `onclose` too.
- **What was refused is kept by page** in `owed` (words, ink, sheets; a recording waits in `rec.waits`) and offered again by `pay()` until it is in. `leftWords`/`asLeft`/`inkAsLeft`
  lay it over whatever is read from storage meanwhile: a new way to open a page must do the same, or the page comes up without his words and is
  saved like that. `owe()` is the only place that speaks about it, once. `reloadIsSafe` and `beforeunload` ask `owing()`.
- **A read-then-write save does not survive the end of the page.** `goodbye()` (hidden, pagehide, beforeunload) saves, and puts what is not in yet
  down blind in one row (`meta`, `draft:<window>`, `putDraft`: put and commit, nothing read). The next start puts it on its pages (`takeDrafts`), with the ordinary joins.
- **At most 5 seconds without a save**, also when he writes without a pause (`saveWait`; 3 ms more for each stroke on the page).
- **Chrome clears a full device by itself**, everything, some 20 seconds later, with the app open, unless the storage is marked as to be kept
  (`navigator.storage.persist()`, asked at every start). `C.onEmptied`: what is in memory goes back in before anybody asks for anything,
  with the address of the copying, and the copying is told (`emptied`), or it takes the handwriting that is missing for erased on purpose (joint.mjs).

### Zoom, the page's width and the pinch (b209)

**The page is one size.** `.sheet` and `.peekpage` are `width:var(--page-w)`
(794 units) with `padding:0 var(--page-pad)` (35.73 = 4.5% of the page). They
were `max-width` and `clamp(14px,4.5%,44px)`, both measured in the sheet's own
zoomed units against the *writing area* — so past 100% the sheet got narrower
as it got nearer (635 units at 125%, 397 at 200%), the margin changed with the
zoom and the window, the typing re-wrapped and the ink did not. **Never give
the sheet a width that depends on the screen again.** Past 100% it is simply
wider than `#paper`, which scrolls it sideways.

**Two numbers.** `state.zoom` is the real scale (page units → CSS pixels, the
`--z` on `#paper`). `state.zr` is the same thing as a share of the fit
(`baseScale()` = writing-area width ÷ 794): 1 is "the page across the screen".
**The share is what is chosen and what is kept**; the real scale follows from
it and from the screen.
- `applyZoom(z, how)` sets both, holds a point of the page still on both axes
  (`zoomHold` → `zoomRelease`), then redraws the ink in the same turn.
  `how.at` = the screen point to hold (pinch, cursor); default the middle of
  what you can see; `how.refit` = the writing area changed, keep the share.
- `refitZoom()` runs when `#paper` changes width (`watchPageBoxes`) and puts
  the page back to its share, anchored to **where you last actually were**
  (`noteWhere`, taken at real scrolls and when a page settles) — not to the
  scroll position it finds, which the browser may already have clamped because
  the box grew. It waits while `swapping()` or `placeRestoring`, and while a
  stroke is being drawn (the lists can fold *because* the pen came down; the
  page must not change size under a stroke that has begun).
- Per-page memory is `zr:<noteId>`, the global one `zr`; both stay on the
  device (`localMetaKey`). **The old `zoom:<id>` records are never read**: they
  drifted (the fit differed between save and load: 0.91 → 0.43 → the floor over
  a few reopenings — "it zooms by itself") and a drifted record cannot be told
  from a deliberate one. They are not deleted.
- **`padSeen()` after every zoom-driven scroll write.** `watchPad` holds the
  page still when the band above changes height, and a zoom changes that
  height. Without `padSeen` it corrects the scroll a second time by the whole
  difference — 608px a step in the test — which is what slid the page and
  turned pages mid-zoom for many builds.
- A remembered place (`place:<nb>`) is in pixels at the zoom it was saved at:
  it is scaled by `state.zoom / place.zoom` when restored.

**The pinch moves a picture.** `touchGesture` → two fingers travelling
together scroll (unchanged); a spread that changes by more than 4.5% starts
`pinchStart`. From then on each frame only sets **one transform on `#paper`
and `#inkLayer`** (`pinchFrame`). The transform is worked out *from the result*:
`pinchPlan` computes the zoom and scroll the page will have for those fingers,
and the transform is whatever shows exactly that from the layout that exists
now — so when `pinchCommit` swaps the picture for a real layout, nothing moves.
Commit happens when the fingers lift (`pinchEnd`) and mid-gesture before the
picture gets soft or shows its edge.
- While `pinchLive.frozen`, `S.redraw` does nothing and nothing may measure the
  page (every rectangle is read through the transform). `pageHandover`,
  `watchPageBoxes`, `noteWhere` and `refitZoom` all stand down while
  `pinchLive.on`.
- At release: a gesture whose spread ended within 3.5% of where it began puts
  the zoom back exactly (it was a scroll); within 3.5% of 100% it settles on
  100%.
- The finger left down after a pinch has its pan re-based to where the page is
  now; if it is that first finger which lifts, its pan simply ends. A finger
  that came to rest before lifting throws nothing (`pan.t` older than 100ms).
- `wheelZoom` drives the same engine for Ctrl+wheel and a touchpad pinch.
- One-finger pan has **rails** (`pan.rail`): mostly-vertical moves only
  vertically, so a zoomed page does not wander sideways under a thumb.

### Where page x = 0 is, and the ink pin (b209)

A stroke's x is "this far from page x = 0", and page x = 0 has **never been
the edge of the paper**: it is `sheetInsetAtOne()`, the centring margin an
unzoomed sheet would have in the writing area *as it is right now*. So the same
stroke is a different distance from the paper's edge in a different writing
area — measured, 99 units inside the edge at one width and 163 units outside
the paper at another. Fold the lists, turn the tablet, open the page on the
laptop: the handwriting slides across the typing. Nothing stored says which
writing area each old stroke was drawn in, so **this cannot be migrated by
guessing**.

- **`inkInset(scroller)` is the only thing that may answer "where is page
  x = 0".** `sheetDrift`, `S.offX`, `paintPeekInk`, `elPageBox` and
  `pageToClient` all go through it. Never compute it locally again; when two
  places each worked it out, they disagreed (b207's "THE SHIFT", and the lasso
  missing typed blocks on a wide screen until b209).
- `S.offX()` is the screen x of page x = 0 from the scroller's left edge. It
  comes from the sheet's own rectangle, so **sideways scroll is already in it —
  do not subtract `scrollLeft` as well.**
- **The pin**: `ink.pin`, a number, makes `inkInset` return that number in
  every layout on every device. It is stored as its own synced meta record
  **`inkPin`** — deliberately *not* in `cfg`, where "Reset all" would let every
  page's ink slide again — and re-read by `loadInkPin()` at boot and whenever a
  sync or another window delivers anything. The Settings switch gives it
  `ink.insetSeen`: the inset at the last pen-down on that device (kept in the
  device-local `inkInsetSeen`), i.e. the layout the user actually writes in.
  Unpinned, `inkInset` returns exactly what it always did.
- The ink layer's box is set from the scroller's own offset box in `S.ctx()`
  (it was stretched over the whole `.pagewrap`, which is a different box as
  soon as the outline pane is open beside the page).

### Images

- Free placement: `data-free="1"` + `data-x`/`data-y` percentages, drawn via
  absolute positioning against `#body` (`position:relative`). A dragged
  image counts toward the page's required height via `growForInk()` exactly
  like handwriting does, or it would hang off the end of the page with
  nothing to scroll to.
- Cropping is **in-place on the page**, not a separate view — this was
  explicitly requested after an earlier full-screen-dialog version was
  rejected twice. Eight handles (`.crophandle`, `data-crop="nw|n|ne|e|se|s|
  sw|w"`) sit directly on the selected `figure.imgblock`; corner handles
  trim two sides at once, edge handles trim one; a dimmed shade
  (`clip-path: polygon(...)`) shows what will remain; nothing is cut until
  "Crop" is tapped; the original bytes are kept exactly once
  (`asset.orig`) so "Uncrop" is always exact, never cumulative.
- Resize/drag/crop overlays all defend against fighting the page scroll —
  look for `closest("figure.imgblock")` bails in the pan/gesture handlers if
  you see a new "drag scrolls the page instead" bug; it's the same class of
  bug every time.

### Toolbars

Three bars in the note editor — `docbar` (note actions: star, practice,
modes, undo, zoom...), `fmtbar` (typing/formatting), `inktools` (pen) — plus
a floating, draggable, resizable favourites bar (`favBar`) for quick access
to a user-chosen subset of tools. All bars:
- Can be individually hidden from Settings (`cfg.showDocBar` /
  `showFmtBar` / `showInkBar` / `showTagRow`), with a small "chip" rail
  (`barRail`) to bring a hidden one back.
- `fmtbar` and `inktools` scroll horizontally in a single row (with a fade
  hinting there's more) rather than wrapping into several rows — wrapping
  was eating a third of the screen.
- Individual buttons on the note bar (Draw, Lock, Focus, Outline, Record,
  Pin, etc.) can be hidden one-by-one via a checkbox grid in Settings
  (`HIDEABLE_BTNS`).
- "Show the tools" (exiting Immerse mode) intentionally lands with typing
  and pen folded (`barMin`, a transient fold separate from the permanent
  Settings one) — the user wants to land on the small bar and open the big
  ones only when wanted.
- The favourites bar and the note's bottom footer/details bar are each
  visible under **opposite** conditions on purpose: favourites only when a
  note page is open AND the side panel is collapsed; the footer only when
  the side panel is actually on screen (measured via `offsetParent`/
  `offsetWidth`, never inferred from mode flags — flag-based guesses caused
  repeated bugs where the bar showed or hid in the wrong place).
- Side panels when open are three columns: **notebooks | sections | pages**.
  Notebooks start collapsed (`cfg.railMin`) to a thin strip with `railTog`;
  sections have `secTog`. Every notebook has a default **sec0**; unfiled
  pages are moved into it. New sections auto-name `sec1`, `sec2`, …
- S Pen side-button eraser: a single `buttons` flash then `0` must NOT
  release (that was the “button does nothing” bug). Release only after
  the bit has been seen several times, or the pen leaves the glass, or a
  real mouseup/keyup. Ten listener routes coexist (bits, coalesced,
  pointerrawupdate, auxclick, contextmenu, mousedown, mouseup, keydown).
- Finger-scroll over an unselected picture must scroll: `touch-action:pan-y`
  plus a pending-tap (`imgPend`) that cancels on vertical move.
- Rough working uses the same page ruling and can take pasted pictures.
- **Working sheets must rise from the bottom of the screen and slide
  back down out of sight when closed** — that motion is wanted, not a
  leftover. `#pracSheet` is a fixed bottom overlay (`openSheet` /
  `closePractice`), not a page in `pageOrder`. Do not put working areas
  back into the main notebook scroll. Pen, lasso, pictures and scroll
  inside the sheet stay the same as a normal page. Named chips on the
  parent page (`span.pracpin`, e.g. S1P2w3) open and hide that overlay.
  A page with a title of its own gives "Try it here w1" (`workingName`, b265).
  **A chip from before b265 keeps its old name and its size to the pixel**: it
  stands between typed words, and another width could turn a line over under
  the handwriting. New ones carry `data-look="2"` and do not stretch their
  line. Test: `sheetsign-browser.mjs` (it draws the old chip beside it).
- A second floating **shortcuts bar** (`jumpBar`) sits on the opposite side
  of the screen: Home (notebook list, current notebook stays open), Open
  (notebooks already open), Places (this notebook's sections + every
  bookmark). It minimises to a dot that can be dragged, same as the
  favourites dot. Default is on (`cfg.jumpBar`).

### Beside the page: the strip (b251)

- **`#sideStrip` is a child of `.shell`**, so lists and page are laid out next to it and nothing in the code reckons with its width. What is fixed to the window keeps off it by `--side-l` / `--side-r` (sheets, chips, tabs at the foot, "+ page"). A new thing with `position:fixed; left:0` needs them too.
- `sideNow()` puts `edgeStack`, `favBar`, `jumpBar` into it (always in this order) or back to `body`, from `cfg.favSide`, `cfg.jumpSide`, `cfg.sideAt` ("" = by the hand he writes with), only where the shorter side of the window has 600 points. It shows by CSS (`body.side[data-view="note"]`), so it is there in the same breath as the page; never tie it to `state.note`, or the page is laid out twice.
- **The width never changes by itself** (`cfg.sideSize`): the page beside it would jump. `sideFit()` only makes the rows flatter, first leaves out the open notebooks where the tabs show them (`.short`), and then lets it scroll. The rows have to give way: `--fav-size` is `!important` there, because the size of the floating bar stands on the bar itself (until b264 it held them at 42 on a low screen, and the last buttons stood below its edge).
- A bar that is pulled out stays a child of the strip until it is let go (`.pulled`, `position:fixed`): taken out of its parent under a finger, it loses the finger. `sideDrop` decides by the finger, not by the bar.
- `sideIn(el)` is the question "does it stand in the strip?"; everything that moves floating things aside asks it (`barsApart`, `clearHead`, `m5Clear`, `placeFavBar`, `placeJumpBar`). In the strip a bar is up whatever is open: **`favBar.hidden` is no sign any more that the lists are open**, `body.panelsoff` is.
- No swipe from the edge opens the lists where the strip stands (09-2: the ball of the hand did it).
- Tests: `sidestrip-browser`. `openTab({ float: true })` for a suite about bars that float. In the others the page begins 45 points further in: places on the page are asked, never counted from the edge of the window.

### The first look, and a screen with room for one thing (b255)

- **Somebody new begins with the page and nothing beside it** (`firstEver`: no settings, no `margin-bars`, no notes; `simpleLook`): no bar, no tabs, and the lists folded where a finger works or the window is narrower than 1,100. `margin-bars` says `fresh` until one of the three has been asked for:
  if settings of another device come in by then and want the bars, they come up (`barsOfThisDevice`; `cfgBorn` starts from the same look, so the joining sees what was really chosen). A device with notes in it is never touched by this.
- **The three tabs can be switched off** (`cfg.edgeTabs`, this device only), never with only the page on the screen: there they are the way back (`paintEdge`).
- **On 700 points or less the row at the top loses what the three dots can hold** (`m5Away` puts it there, in this order). The three dots are never pushed out of sight: until b254 they were, on every phone.
- **At a computer the first page is a sheet on a desk** (`deskSize`, b265): about 1,200 points wide with the lists away, where the window gives more than 1,300 and the pointer is not a finger. As wide as the window it had typed letters 36 points high. It is only the size one begins with (`zr`, this device); every page keeps its own, and where there are notes already nothing changes.
- **Nothing here and nothing in the trash: one card** (`body.newhere`, b265), no empty shelves, no five lists with a 0. Its second button opens **the example** (`exampleOpen`): `example.json` beside `index.html`, a notebook in the form in which one is shared, taken in as a copy. It is fetched when it is asked for (not in the service worker's list: 645 KB),
  a second press opens the one that is there. It is made by `tests/_example-make.mjs`, never by hand; its handwriting comes from `tests/_penhand.mjs`, nobody's hand. Test: `example-browser.mjs`.
- **On a phone every button of a row must be on the screen** (b265): a row of its own for what does not fit is better than one that runs out. The sheet's row (`.prachead`) had its cross outside. "Open a file" stands behind the three dots of the notebooks there (`lhHomeMenu`). Test: `phone-browser.mjs`, 390 and 360 points.
- **Below 700 points there is one pane at a time** (`onePane`): folded lists and pulled widths have no meaning there. The button for the lists goes to the notebook's list, and from there back to the page one came from (`m5Phone`); sections stand beside the pages, and a tap on a section only changes the list.
- **Typing on a phone** brings the words to fifteen points, with the place he tapped under his finger (`typeNear`), and back with the pen or another page (`typeFar`). It is not his zoom: no page remembers it (`loadNoteZoom` takes it back first).
- `firstlook-browser` opens windows with nothing in them (a browser context of their own). Every other suite: `openTab` with `bars: true` has both bars, as a device with notes in it has.

### Other browsers, the app among one's apps, a net under the start (b259)

**Which browsers.** Chrome, Edge and everything built on them from 105 (2022) on; Safari's engine; Firefox from 126, which nobody has tried. Tried for real: Chromium 111, 126, 131 (`@sparticuz/chromium` on npm has them as one file each; `CHROME=<file> node tests/all.mjs core`) and WebKit 2.52
(`tests/webkit.mjs`, 31 checks; `_webkit.mjs` says what to install). Not tried by anybody: an iPad with its pencil, a Mac, Firefox, Samsung Internet.
- **How a zoomed page is measured changed in Chrome 128** (summer 2024): before, `getBoundingClientRect` and `getClientRects` of anything inside `zoom` answered in the page's own units, since then in points of the screen. Everything here counts in points of the screen; on an older browser strokes lay
  up to 212 points beside their place, and that is how they were KEPT. `<script id="anybrowser">`, before all other code, measures which way the browser has and turns the old answer into the new one, for elements and ranges. Nothing else differs (offset, client and scroll sizes, events, `elementFromPoint`: compared one by one).
  **Never read a place from anything else than these two.**
- **No `max-height:100%` (or any share of a height) on what stands in a box whose height comes from its content:** Safari takes it as nothing. Every window was a thin line there, and somebody with an iPad would have been stuck at "New notebook".
- `color-mix` is not there before Chrome 111 (Windows 7 and 8 end at 109): a colour made with it gets a plain one under `@supports not`.
- **Safari and the last saving:** going to another address of the app in the same tab, Safari lays the old page aside with its last write half done, and the new page waits for the storage until the old one is thrown away. Nothing in the app leads there, reloading does not do it, an installed app has no tabs. Keep it so: no link from the app to itself with another `?…`.
- In a private window Safari keeps no Blob: words only.
- **Too old** (`MarginBrowser.runs`): said over everything, and `ui` does not start. What cannot be measured is taken for new, never for too old: this check may not lock out anybody it does not understand.
- **Not started** (`MarginBrowser.up`, called at the end of the start): fifteen seconds after the page is there, only while somebody looks at it, the words "has not started yet" with three ways on: again; fetch the app's files anew (asks first whether the net is there, or the only copy would be gone); all notes as a file, written by `core` alone. They go away by themselves when it was only slow.
  This is the net for a release that is broken: **keep `exportFile` in `core`, without any window.**
- Chrome's "Desktop site" is only looked for in Chrome on Android: every Windows window smaller than the screen was told about it.

**As an app** (`inst…`). `beforeinstallprompt` is kept and asked with one press (the first card on Home; Settings, About; since b263 the three dots, where he had looked for it, as long as this is a tab: `instItem`); where the browser offers nothing, or it was asked once already, `instOpen` shows the way, step by step, for this device and for every other kind (Android, Windows, iPad, Mac),
with the address as a square for the camera of that device. Once, after two days of writing in a tab, it is offered by itself (`instOffer`, meta `instSaid`). On an iPad and a Mac with the reason: Safari empties the store of a website after seven days without a visit, not that of an app on the Home Screen, and that app begins
with an empty store of its own, so first install, then write. `instSafari` says it once a day to somebody who writes in a tab there. `file_handlers` in the manifest and `launchQueue`: "Open with" on a computer; no `launch_handler`, because with `focus-existing` a file shared from another app on Android would never arrive.
**The square** (`qrOf`, `qrPic`) is a QR code made here: bytes, level M, up to version 20; always dark on white, four empty rows around it. An invitation has one too (`ppCard`): it is the key itself, so it stands only where the link stands. `tests/qr.mjs` reads it back with a reader written apart from it.
**The manifest** has `screenshots` (made-up notes, `pictures/`, JPEG, one shape for each `form_factor`; the browser shows them when it asks; `sw.js` leaves them alone), `shortcuts` and `note_taking`: `?do=note|record|search`. The word goes out of the address before anything is done, or a reload would make another note. Its `id` never changes: another one is another app, with a second icon.
Tests: `install-browser.mjs`; `anybrowser-browser.mjs` (makes today's browser answer like an old one, a browser without `PointerEvent`, an app broken on purpose).

### The name and the icon of the app (b256)

- **The app is called Nibleaf for now** (his word of 1 Jan 2027: "tentatively"). The project, its code and its papers go on saying Margin. `python3 tests/name.py . "New Name"` changes the name wherever a person can read it, in the app and in what the tests expect; without a name it only counts.
- **What the notes hang on never gets another name:** the database `margin`, everything in `localStorage` (`margin-…`), the caches, `{"app":"margin"}` and the names of saved files, `margin-sync`, the notebook "Margin changes", and the app's own letters ("Margin Text" …). In a sentence that has to keep the first name it is written `\u004dargin`.
- **A new icon is a new file name** (`icon-leaf-*.png`): since version 144 Chrome compares the addresses in the manifest, not the pictures, and asks the person before it shows a new name or icon. The old files stay where they are, older builds ask for them. `id` in the manifest never changes: another one would be another app.

### What must outlive every change (31 Dec 2026)

- **The museum.** `tests/museum/*.json` is the storage of old builds as they left it, made by those builds themselves (`tests/_museum-make.mjs <commit>`), from the first commit on. `museum-browser` puts each into an empty browser and opens today's app on it. A build that stores something new gets a sample of its own. Never change a sample.
  `tests/museum/files/*.json` is the second way in (b253): the backup file that each of these builds wrote, forms 7, 8 and 9. What somebody has saved on a stick has to open in every later Margin.
- **A stroke's `ms`** is how long the pen was down; pieces cut by the eraser keep the number of the whole. Nothing reads it yet.
- **An app that is too old.** `/hello?app=<build>` since b251. `OLDEST` (or the variable `OLDEST_APP` in the dashboard) turns older ones away with 426 before anything is copied, those of b210 and before at `/pull` and `/push` too. To be raised only together with something an older app would damage, and some days after the build that knows it. Tests: `server2`, `syncwhy`.

### A push, one Paste, made small (b250)

- **The run after a push** is Android's own (OverScroller): distance 194.3·v^1.7364 points, time 458.2·v^0.7364 ms, v in points per ms, taken from the last 60 ms of the finger **by the events' own time** (`trackVel`), never by the clock of the code: on a busy tablet that made pushes half as strong. `glide` holds one run; it may be cut at a page turn and goes on there
  (`glideMore` waits up to 500 ms for the next page, then 0.85 of the speed). One push at most 8 points a ms, several quick ones add up to 14. `cfg.scrollRun` in hundredths, null = 100; the old `glideSpeed` 0 still means none.
- **While the finger moves the ink is drawn in the same frame** (`fingerPanMove` calls `S.redraw()`), or it lags one to three frames behind the words.
- **A new page by a pull:** the slow pull as before (100 points past the end); the quick one (`pullQuick`: 20 past the end and faster than 0.35) only if the finger came down at the end with the page at rest (`pan.calm`). A push that merely arrives there makes none: that would be a page for every fast scroll.
- **One Paste.** `pasteHere(x, y)` and the page's own `paste` event both go through `clipPut`. What the lasso copies is also given to the system's clipboard (`clipOut`), and `clipMark` keeps a fingerprint of it on this device: if what comes back is the same, the handwriting itself is pasted, not its picture. The fingerprint of a picture is always taken from the
  finished picture (`clipLook`): a canvas and a picture are made small differently. Never bring back a second Paste in the menu; "Paste what the lasso copied" stands there only where the system's clipboard did not take it.
- **What a page is never given** (b252, his change 27; looked up, and he tried it): a Samsung puts its screenshots into a clipboard of its own. `navigator.clipboard.read()` then says "No valid data on clipboard" or gives what was copied before,
  the tablet's own Paste brings an empty event, and a picture tapped in the keyboard's clipboard makes no event at all (Chrome's switch "enable-android-media-insertion"; when it is on, it comes as an ordinary paste with a file). So where Paste finds nothing,
  `clipNone` opens his pictures (`picAsk`: `#imgFile`, and `picWish` gets the place of the finger), if his tap still counts, else it offers them in the notice. "Screenshot or photo…" is the second line of the finger's menu.
  `clipSaid` holds which KINDS the last Paste found, never the contents; `cgWhere` writes it under a spoken change for half an hour.
- `body.zoomout` (`madeSmall()`, below 0.97) is set in `applyZoom` **and** in `pinchCommit`. With the lists folded the room under the last page is smaller there, but never so small that this page could not come past 40 % of the screen (`pageHandover`). With the lists open it stays as large as ever: the last page has to come all the way up, or it is not the one in hand when they fold.
- **A new width never turns the page:** if the page above is still in sight at the top, `refitZoom` keeps the join where it is on the screen, not a point of the page above. Test: `samehand-browser`.
- Tests: `onepaste-browser`, `push-browser`, `pullnew-browser`, `glide.js`.

### A very large library: the lists look, they do not read (31 Dec 2026)

He expects 30 notebooks with thousands of pages. Until b246 one opened page read every page of the library five times and one saved word three times more, and after both a
cursor walked through ALL handwriting and ALL pictures for three small marks in the list (`indexAssets`). 3,300 pages: 4.2 s to the first page instead of 0.6.
- **Two ways to ask for pages.** `lookNotes()` (`lookLive()`: without the trash) = the list in hand, copies, for whatever only SHOWS something: lists, counts, trash, search, backlinks. `getAll("notes")`,
  `modify()`, `C.allNotes()` = storage itself, for whatever changes, erases, copies, exports or sends. Never erase or write by what `lookNotes` said: `emptyTrash` and `purgeExpired` ask `trash(true)`.
- **Every way of writing goes past `noted()`** (`putOne`, `putMany`, `modify`, also quietly from sync, `saveInk`, `purge` through `gone()`). A new way of writing that does not is a list that lies: `tests/kept.mjs` finds it.
- A question waits for the saves that were asked for before it (`writing`), as storage itself does it. A second window of the app says on the channel "margin-store" which records it wrote (never the words); an older build does not, then all is read again (`forgetRead`).
- **Marks in the list** (`pageMarks`): only for pages that are shown, one page at a time while nothing else happens, again only when something on that page was written.
- **Recordings** are found by their name (`aud_`), never by reading all assets. So the id of a recording always begins like that.
- Tests: `kept`, `large-browser` (counts what each action reads: a count is the same on every machine), `lists-browser`, `home-browser`, `shelf-browser`, `twodevices-browser`.

### Without a pen: finger and mouse (31 Dec 2026)

- `mayDraw` in the mode "auto" (since b214 the only one) let nothing but a pen draw; "Finger too" and "Pen and mouse" were dead words. Now `handDraws` asks what was chosen **on this device** (`setHand`, localStorage "margin-draws").
  Never in the settings that all devices share: a yes on a phone would make the resting hand write on the tablet. Nothing chosen = only the pen, on his tablet as ever.
- One finger draws, two move the page (`touchGesture` takes the first finger's beginning back). Never while he types (`m5.type`), and not for ten seconds after a pen was near: that is the ball of the hand.
- It is offered once (`handTried`): somebody draws over an EMPTY page with a finger or the mouse, on a device that never saw a pen ("margin-pen-seen"). No is remembered.
- The first minute: no line about a backup before there is a page a day old; on a phone the two floating bars begin as small buttons.
- Tests: `hand-browser` upright, `--size=390x844x3`, `--size=1366x768x1`.

### Pages moved by hand (31 Dec 2026)

Hold a page in the page list, drag it (with the mouse without holding); ticked ones go together. Held and let go = a new name, as before.
- The order is made by the numbers in the names, so a move renames the pages between. `planPageMove` (core) works it out: the numbers the section has are given out anew, what he added to a name stays, a page with a name only gets a number before it, the
  section it came from closes up, the chunk is its neighbour's. The plan is read once more by `sortPages`; does it not come out as asked, nothing is written (`why: "names"`). Then one single step in storage (`modifyAll`), and one step for Undo (`putMoves`).
- Links, short notes, rough working go by the page's id: untouched. Only while the list stands in page order; otherwise he is asked whether to put it so.
- Tests: `movepages` (at random), `movepages-browser`, `lists-browser`.

### Everything else

Shape/handwriting appearance, markdown shorthand (`->` → arrow, `**bold**`,
smart quotes — bold-before-italic precedence matters, and `nbsp` vs regular
space matters for arrow expansion on an Android soft keyboard), tags,
backlinks, outline, find & replace, PDF-to-pages import (via vendored
pdf.js), audio recording pinned to what was written, practice/rough-working
spaces, notebook groups & auto-naming series, duplicate/tombstone delete,
markdown/PNG/PDF export, crash-recovery draft timer, left-handed layout,
light/dark theme following the system, and more — **grep the numbered
section comments in `index.html` before assuming something needs to be
built from scratch.**


## Old open items (Aug to Dec 2026; most are done, what is open now stands in `parallel/NEXT.md`)

- **(b209) Not yet seen on the real tablet.** b208/b209 were verified in
  headless Chrome only. The first report from the tablet outranks anything in
  this file; ask for the build number shown in Settings, the zoom on the
  button, and whether the lists were open.
- **(b209) The ink pin is off until the user switches it on.** If they report
  handwriting sliding sideways when the lists fold or the tablet turns, that is
  the unpinned behaviour, not a new bug: Settings → "Keep handwriting fixed to
  the paper".
- **(b209) Hardening found on the way and not done:** atomic read-modify-write
  for `saveNote` / `bumpNote` / `markRevised` / `saveAsset`; the slow path of
  `finishHandover` mixes `usablePageViewport().top` with
  `p.getBoundingClientRect().top` (off by the Strip's inset); peek-band ink is
  drawn at screen resolution and goes soft when zoomed far in; the native
  mouse-wheel scroll is not JS-driven, so on a desktop the ink can trail the
  page by a frame; printing still places the ink by the old scroller-edge sum.
- **(b209) Samsung Notes parity** — the user wants "all the good things of
  Samsung Notes". The gap list and its order are in the roadmap file they keep
  (`Margin_SamsungNotes_Parity_<date>_vN.md`); the top of it: an eraser that
  rubs out part of a stroke, a page sorter with thumbnails, more pens and pen
  favourites, insert/remove space, reading mode, handwriting search.

- **Selecting a picture must not raise the keyboard or jump the caret.**
  User report (do not ignore next time this file is touched): tapping a
  picture turns typing on and dumps the caret at the first line of a blank
  page — on a normal page and in a working area. `selectImage` must not go
  through `handOverToTyping` / `setTypingEnabled(true)` / `typeAt`. Not
  started; user said remember, not now (b135+).
- **Working sheet motion:** coming up from the bottom, and going back
  down until it disappears, is the wanted open/close. Do not replace
  that with a hard show/hide or with a page in the notebook list. User
  said remember, not now (b136). If the slide ever feels missing, restore
  the bottom-sheet animation on `#pracSheet`, do not rebuild working as
  in-flow pages.

- Attachments/recordings/maths currently render as a small placeholder
  label (`peekstub`) inside page previews rather than being fully rendered
  — only pictures and handwriting are hydrated for real in a preview band.
  Known limitation, not yet built.
- A background adversarial code-review workflow was launched against the
  in-place crop feature (build b36) and never completed/resumed — its run
  id was `wf_5295f04b-b71` if that's ever resumable, otherwise it should
  just be re-run fresh if the crop code is touched again.
- The original PDF-attached feature request listed 24 items; most are done,
  but this file does not track which specific ones remain — reconcile
  against user conversation / the `cfg` defaults / the numbered section
  comments rather than trusting any older summary of "what's left."
- Git history still contains two personal documents committed early on by
  accident (see "Do not touch" above) — a history rewrite was offered, never
  requested.
- Scroll-jump fix (see above) is believed complete for pages already
  visited this session. Neighbour pages now have their ink depth measured
  as soon as the current page opens (`warmNeighbourInk`), so the first
  crossing should no longer start short. Ask the user to confirm on the
  tablet.
- **Sync (see `SYNC-PLAN.md` + `HANDOFF.md`).** Phase 0 backup is b143.
  Phase 1 wiring is b144, harden b145, section cursor fix b146, laptop home/tabs
  b147: Settings URL+password in
  IndexedDB, never in the repo; header Sync chip; incremental push + retry
  backoff; `sync-client.js` is loaded by the app (commit it with
  `index.html` + `sw.js` when it changes); erases write `removed`; opening a
  note never waits on the network. Pictures copy as small `imgdata` chunks
  (b148). Since b225 see "Sync that joins"; sound travels over the tray (b244), or through a file store if there is one.
  Device-local meta (`openNotebooks`, `lastHash`, `place:*`, `sync*`) must
  not LWW across devices. `pruneOpenNbs` must not run until notebooks have
  loaded, or a Chrome reload wipes the open tabs. Home (`go({})`) does not
  close open notebooks. Tab-strip `+` opens Home, it does not create a notebook.

### Joined from the big reading (30 Dec 2026)

- **Stored words are shown only through `safeHtml`** (big-19): a backup, the sync and Claude bring markup too. A new place that puts a page on the screen uses it. Tests: big-19-nothingruns.
- **A recording that is being made holds a browser lock** (`margin-rec-<sid>`, `recHold`; big-07-1); a second window takes over pieces only when that lock is free, not after 15 seconds of silence. Tests: big-07-recpause, recsafe.
- **Two saves of a sheet close together:** the second is made on top of the first (`was.after` in `sheetWrite`). Without it a line stands on the sheet twice. Tests: big-06-undo.
- **What storage refused** waits in `owed` and `rec.waits` (Saving, "When storage refuses"); whoever asks "is all of it in?" asks `notYetIn()`. The lamp says "not saved yet" until then. A refused save keeps the moment it was
  refused (`at`): a page thrown away here after that stays thrown away when the words come in. Of a sheet page the newest words and strokes have a number (`what.nr`, `what.sn`): a refused older save that comes in late brings only
  what the newer one does not have. Tests: big-14-words, big-14-ink, big-08-recfull, big-05-kept, badsave.
