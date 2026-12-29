# Margin — project context for any AI coding assistant

This file follows the open `AGENTS.md` convention read by many coding
agents (Grok, Cursor, etc.). An identical copy lives at `CLAUDE.md`, which
Claude Code reads automatically. **Keep the two in sync — edit one, copy to
the other.**

Its purpose: if you are a fresh AI session with no memory of this project,
this file plus the code itself should be enough to keep working exactly the
way it has been worked on so far, without the user having to re-explain
anything.

**Also read `HANDOFF.md`** in this folder — it is the shared running log for
the three tools that take turns on this repo (Claude Code, Grok Build, Codex):
a plain-English summary for the user, the current state, and a build-by-build
history. **After you ship a build, add one line to its Build log** and update
its "Where things stand" note. This file (`AGENTS.md`) holds the deep, durable
invariants; `HANDOFF.md` holds the live state and who-did-what.

**You need not read this file through** (30,000 tokens, and they are dear to the user). Read down to "Architecture, by the numbers", then the sections of the
part you work on: `grep -n "^### " AGENTS.md`. **Before you change a function: `grep -n "<its name>" AGENTS.md`** — the rules name the functions they are about.

## What this is

**Margin** — a single-file, offline-first note-taking PWA built for a
Samsung Galaxy Tab S10+ with S Pen, styled after Samsung Notes. Everything —
markup, CSS, JavaScript — lives in one ~1.8MB `index.html` (about 24,000
lines at b209). There is no build step, no bundler, no framework, no server code.
`sw.js` is a small cache-first service worker. That's the whole app.

- **Deployed**: GitHub Pages, repo `SadanSaquibKhan/My_Note_app_Sadan_16aug26`,
  branch `main`, folder `/root`. Pushing to `main` ships to production
  immediately — the tablet fetches whatever is on GitHub Pages.
- **Storage**: IndexedDB in the browser (`DB_VERSION` — see `index.html`,
  search `var DB_VERSION`). Notes never touch the repo; only the app code
  does. Uploading a new `index.html` never affects a user's existing notes.
  Hierarchy inside a notebook is **notebooks → sections → pages**. Pages
  with no `sectionId` stay unfiled and still belong to the notebook.
- **Install**: see `READ-ME-FIRST.txt` for how the user gets it onto the
  tablet (GitHub Pages → "Add to Home screen").

## The user

Not a programmer. Wants explanations **short, plain, and ending with what to
do next** — no jargon, no essay. This is a standing instruction (see the auto
memory system if you have access to it; otherwise just follow this rule).

Critical constraint: **the user cannot verify code by reading it.** All
verification happens by (a) automated tests you write and run, and (b) the
user manually testing on their physical tablet and reporting back — often
with several annotated photos, sometimes with pen-drawn line numbers pointing
at exactly where something goes wrong. Take these reports literally and
precisely; the user is very good at pinpointing symptoms even when their
wording is imprecise. Round-trips with the user are expensive (they have to
close the app, reopen, retest, describe results) — so **verify as much as
possible yourself before calling something fixed.**

The user has, in the past, granted blanket permission to proceed through a
bounded batch of feature work without asking each time ("you have full
permission till all 80% are done, don't ask again"). That was scoped to that
one batch, not a permanent override of normal judgment about risky actions.

**How much usage Margin may take (27 Dec 2026).** His words: "consuming roughly say 50-60% usage of the 5 hour,
then that work I can do … But work more than that, I will not do it in this account." So: **one Margin chat at
a time**, a push after every step, and stop at a finished point instead of starting the next big thing. What is
left waits for his other account or for spare usage; because it is pushed, either account can go on.

**Helpers (29 Dec 2026, 19:43).** "Similar work, tokens consumption should not increase too much compared to doing
without parallel agents. That is most important." So: usually none. One, seldom two, when the job is large, stands on its
own and reports little: a lighter model (Sonnet) for lists and bulk reading, the strong one for a hard part. Never two on
one file; a helper gets the few lines it needs, not the whole story. (13 to 15 started together hit his limit in five minutes.)

**Never stuck (29 Dec 2026, 19:43).** He is often away for hours. A website, a sign-in or a permission that does not come
is asked for once; then it goes on a list "Waits for him" and the work goes on with the next thing that needs nobody. Not
waiting, not trying again and again: that costs him tokens while nothing happens. And never around a "no" or a block.

## How to verify a change without a device

This is the most important working pattern in this project. Since no one on
the AI side has the physical tablet, an extensive Node.js test discipline
compensates:

- Test scripts live in **`tests/`** in this repo (next to `index.html`).
  Run them from the repo root, e.g. `node tests/check.js index.html`.
  An old scratch copy may still exist at
  `C:\Users\khans\AppData\Local\Temp\mtest\` on this PC — do not commit that
  folder; `tests/` is the shared suite every tool must use.
- **`node tests/check.js index.html`** — syntax-checks every inline `<script>` block.
  Run this after every edit, no exceptions.
- **`node tests/ids.js index.html`** — confirms every `$("someId")` call in the JS
  resolves to a real element in the markup, and flags duplicate ids. Has a
  running list of "newly added elements" to extend when you add ids.
- **`node tests/nest.js index.html`** — confirms every HTML tag opens and closes in the
  right order (catches a dangling `</div>` before it ships as a visual bug —
  this exact thing caused a "grey half-screen" bug once).
- A growing family of **`*.mjs` unit-test files**, one per feature area
  (`coords.mjs`, `peek.mjs`, `handover.mjs`, `taptype.mjs`, `handwriting.mjs`,
  `settings.mjs`, `shapes3.mjs`, `crop.mjs`, `bars.mjs`, `visib.mjs`,
  `pageheight.mjs`, `eraser.mjs`, and more). Two techniques, mixed as needed:
  1. Extract a pure function's source out of `index.html` with a regex and
     eval it via `new Function(...)`, then assert against hand-computed
     expected values.
  2. Transcribe an algorithm line-for-line into the test file (when the real
     function isn't cleanly extractable — e.g. it closes over DOM globals)
     and assert the transcription matches intent. Cheaper but weaker: keep
     these in sync with the real code by hand.
  Also common: regex/string assertions against the raw HTML source, checking
  that a specific line of logic is present, in the right function, wired to
  the right event.
- For anything DOM-dependent (does an element actually get the right
  height/class/visibility at runtime), don't trust a source-text assertion
  alone — **drive a real browser**. This project has used a local
  `python -m http.server` plus a browser automation tool to: load the page,
  inject test fixtures directly into IndexedDB (see the schema below), read
  computed styles / `getBoundingClientRect()`, and confirm the number came
  out right. This caught real bugs that string-matching missed (e.g.
  confirming the scroll-preview band actually grows to match the live page's
  height, in pixels, with real ink data).
- **Since b208 the browser run is one command: `node tests/browser-run.mjs`.**
  It starts its own static server and a headless Chrome (found in the usual
  places on Windows, macOS and Linux, or from the `CHROME` environment
  variable), runs every `tests/*-browser.mjs` suite listed in it, and stops
  both. Nothing to install beyond Node. `node tests/browser-run.mjs zoom` runs
  only the suites whose name contains "zoom".
  - `tests/_browser.mjs` is the shared kit: `makeFixture` (a notebook of
    numbered pages written straight into IndexedDB, every paragraph tagged
    `data-lm="<page>-<line>"`, known ink on every page), `makeBallast` (hundreds
    of filler pages, because some costs only show in a big library), real input
    (`touchDrag`, `pinch`, `penStroke`, `wheel` — through the browser's own
    input pipeline, not synthetic events) and the **frame recorder**.
  - The recorder samples the page after each frame's own callbacks have run,
    so what it reads is what was painted. `analyse()` turns the frames into
    faults: `rigid` (a line moved against the rest of the page), `twice` (a line
    drawn in two places), `inkOff` (the ink layer has the page somewhere the
    page is not), `inkGone` (a page's handwriting blinked out), `held` (how far
    the page slid under a finger that was holding it), `mid` (frames painted
    with a page turn still in the air).
  - **Measure the previous build with the same suite before changing anything**
    (`git worktree add ../prev <hash>`, copy the suite and `_browser.mjs`
    across, run it there). A suite that passes on the old build proves nothing
    about your fix; b208 and b209 were each written against a suite that had
    first been seen to fail on b207 in the place the user described.
  - **Run them at the tablet's size as well as the default:**
    `MARGIN_W=1244 MARGIN_H=779 MARGIN_DPR=2.25 node tests/browser-run.mjs`
    (about a Tab S10+ on its side) and `MARGIN_W=779 MARGIN_H=1244 …` (upright —
    narrower than the 794-unit page, which is its own case: the fit is below 1
    and the ink inset is 0). b209 passed all four suites at all three sizes.
    Write suites so they survive that: measure the page, do not assume how
    many screens tall it is.
  - Headless Chrome paints in software, so absolute frame *times* there mean
    little; counts, positions and "which frame" are exact.
- Before calling a build done: run all of the above, then ship.

## Build / release ritual

Every shipped change follows this exact sequence:

1. Make the edit(s) in `index.html` (and `sw.js` if needed).
2. Run `node tests/check.js index.html`, `node tests/ids.js index.html`,
   `node tests/nest.js index.html`, and every relevant `tests/*.mjs` suite
   (including `tests/shapes3.mjs` as a general regression check — shape
   recognition is easy to break silently).
3. Bump the build number: `python tests/bump.py . <N>` (run from the repo
   root; it works on any OS since b209) sets
   `BUILD = "v12 · 2026-08-16 · bN"` inside `index.html` and
   `CACHE = "margin-2026-08-16-vN"` inside `sw.js`, and verifies the two
   match. **Never hand-edit these — they drifted out of sync repeatedly
   before this script existed**, which meant the tablet kept serving a stale
   cached copy after a "fix" that never actually reached it.
4. For an **app** change: `git add index.html sw.js` only. For a **docs/tests**
   change you may also add `AGENTS.md`, `CLAUDE.md`, and `tests/`. Never a
   blind `git add -A` of everything. See "Do not touch" below for why.
5. Commit with a message that explains *why*, ending
   `Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>` (or whichever
   model actually made the change).
6. `git push origin main` — this is a live deploy to GitHub Pages.
7. Tell the user, in short plain language: what changed, why it should fix
   what they reported, and what to test next on the tablet (confirm the new
   build number in Settings first, since the service worker can lag).

As of the last edit to this file the build was **b210** (b208/b209 are the
commits from `10c0b3b` on; b210 is the next commits on `main`). Check `index.html`'s `BUILD` constant and `git log` for
the real current state — don't trust this number once time has passed.

**The test folder is shared ground.** Several `*.mjs` suites carry assertions
that pin the *exact source text* of a design. When you deliberately replace a
design, those go red — that is not a regression, but you must not just delete
them either: rewrite each one to state the new intent, and keep the sentence
describing what the old bug was. The reliable way to tell a real regression
from a stale assertion is to run every suite against the **previous** build as
well and compare the counts; only a suite that got worse is a regression.
`pass3sim.mjs` is **inverted** — it was written by the Grok agent so that a
FAILING check means the bug it describes is gone. Its count going *up* is good.

## Do not touch / repo hygiene

- `.gitignore` excludes `*.docx`, `*.doc`, `*.pdf`, and a specific personal
  test-results file — these are the user's private documents that must never
  reach the public GitHub Pages repo. Early in the project a blind
  `git add -A` **did** accidentally commit two personal documents; they were
  untracked and ignore rules added, but they are still in git history. A
  history rewrite was offered and never actioned — ask the user before doing
  one, it's destructive to shared history.
- `pdf.min.js` / `pdf.worker.min.js` are vendored pdf.js, loaded lazily and
  cached via the service worker's `EXTRA` list (best-effort — a failure to
  cache them must not break install).
- Never commit the Windows Temp `mtest` scratch folder. The real suite is
  `tests/` in this repo. Do not commit `node_modules`, `*.bak`, or personal
  documents.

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
    pull that applied a row and every "changed" message from another window, and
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
3. **`.peekink` lies above pictures that were dragged** (z-index 6), as `#inkLayer` lies above the live page's.
4. **A stroke gets the page it lies on** (block "handwriting goes over to the page it lies on"). Dragged across the join with the lasso: to the page its middle lies
   on (`lassoCross`), one step for Undo (`op.over`). Eraser and lasso take hold of a neighbour's stroke that lies here (`takeGuests`). Writing under the end of the last
   page makes a new page there and goes on to it (`underEnd`, `pageAtEnd`). Beside the paper (more than 16 px) nothing is written (`offPaper`), and a line says so.
   The page it goes to is saved first; then the stroke is marked erased on the old one. **Never call the bin's button for this**: from five things on it asks.
   `inkHoldSave` asks again who holds the page (live surface or warm one) at the moment of saving.
5. **No grey frame while the fingers close.** `pinchRoom(on)` makes the scroller larger than the window (`PINCH_ROOM` on every side where the page goes on) for as long as
   two fingers are down. `watchPad`'s observer and the scroll tick stand down meanwhile (`pinchLive.on`): measured through the scale they moved the page.
6. **The tablet fixes the handwriting to the paper by itself, once** (`pinByItself`; Android only; mark `margin-autopin`, record `inkPin`). A pin he set or took away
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
`reloadIsSafe()`.**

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
- **Two devices, one page: joined, never replaced.** `sync-client.js` (`REV 2`; `index.html` loads `sync-client.js?r=2` and refuses any other) keeps, in a small database of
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
- The bar without notebook tabs (`cfg.chromeTabs` off: that is how his tablet is set) has other rules (`.chrometabs[hidden] ~ …`): look at both when the top row changes.
- `cgCopy` keeps the bare name of what is hidden (no content, `display:none`): rules about neighbours decide by it, and without it his picture showed the buttons on the wrong side.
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

### A button that repeats, and a tap of two fingers (b239)
- `holdRepeat(el, fn)` watches the end of the press at the **window**. Never at the button alone: bars are rebuilt (`buildFavBar` on every page, `paintEdge`, `setMode`), a removed element gets no `pointerup` and no `lostpointercapture`, and Undo then went on for ever: the whole session, and every new stroke 0.28 seconds after it was written. Any other thing that goes on while something is pressed has to end the same five ways: lifted, cancelled, seen hovering (`pointermove` without `buttons`), another press, window out of sight.
- `globalUndo` / `globalRedo` answer `false` when there is nothing to go on with or the page is being changed; the repeating stops there. While the page Undo asked for is on its way (`jumpPending`), further presses do nothing.
- Two fingers undo, three redo (`tapG`): only on the page, none broader than `TAP_BROAD` (76 CSS pixels), no pen near; a tap that ends in `pointercancel` waits 280 ms for a pen, because that is what Android does with a hand when the pen comes.
- Test: `undohold-browser.mjs`.

### Pictures in the hand, and Undo that goes there (b240)

- **The page stands still while a picture is pulled** (`figStill`): no scroll anchoring (`body.figbusy`), and `#body` keeps the height it has until the page is laid out again. A picture between the lines had made its page longer than a sheet; pulled smaller, it drew the next page up.
- **Where a new one goes** (`picLook`, asked when the file window opens, not when the file comes): to the page he looks at, at a free place in sight (`picRoom`), laid freely, in his hand. Only while he types it goes in at the caret. A second page may have come meanwhile: `picPageBack`. Anything else that is put on a page from outside asks `picLook` too.
- **Over the join** (`imgTo`, `imgEdge`, `figCross`): dropped with its middle on the other page it becomes that page's own; near the edge the page rolls. Two or more steps that are one act go through `asOne(fn)`: they carry the same `chain`, and Undo takes them together (`chainOn`). The lasso does it too.
- `picSet` is the only way a picture's bytes change (crop, turn, the whole picture again): the untouched picture stays in `orig`, one step for Undo with its place.
- **A step knows its place** (`noteId`, `nbId`, `sectionId`, `atX`, `atY`, for big steps as well). `undoStep` goes there first (`jumpTo`), and `paintDoc` holds the page-turning off (`handover.until`) until the eye is on it; `spotShow` draws the ring. So does `revealBounds` while it scrolls within a page (b244): the neighbour that fills more of the screen took over at the first step, and the scroll ended there. A step without a place only shows the caret.
- `imgBar`: seven buttons, everything else under More; the old buttons are still there, hidden, because the shortcuts and the tests press them. Lifting the finger that opened a hold menu is not a tap on it (`menuUnderFinger`).
- **One name, one thing.** Nearly everything lives in one function; a second `var x` or `function x` silently takes the first one's place. `tests/names.mjs` finds it. That is how the lists came to be read after every word from b226 to b239 (`handsBusy`, now `followBusy` for the player).
- Tests: `picmove-browser.mjs`, `quiet-browser.mjs`, `names.mjs`.

### A PDF, two ways; pages that come and go (b241)

- **One window** (`ffAsk`) for every PDF, whichever way it comes: `#anyFile`, `#pdfFile`, dropped, shared, in a zip. `pdfOpen` reads it first (a locked or broken one gets only the icon, with the reason). `pdfPut` makes the pages through `pagesPut`, the same road Word and Markdown take (`ffPut`): behind a page, at the end of a section or notebook, or into the empty first page of a new notebook.
- A PDF's page is a picture (`figure.pdfpage`, locked, `data-ratio`), WebP, `PDF_WIDTH` 2000, one after the other: several at once do not fit into a tablet's memory. What it says is kept in the note as `words` and looked through by `matchNote`. Never show `words` as text of the page: it lies under the picture already.
- **`pagesStep`** makes one step for Undo of pages that come or go: they go to Recently deleted and come back, page numbers move with them, except those renamed since. Every new way to add or remove a page calls it.
- An attached file stands where he looks (`picLook`, `placeAt`), not behind the last typed word. It is still a `span.filechip` in the text.
- **A new builder chat** (`cgFoot`, `cgFirst`, `cgAway`): the pages called "Builder chat" in "Margin changes" name the chat (the newest that has a chat's address counts) and the project (`https://claude.ai/project/…`, may stand on an older one). The words "time for a new chat" on such a page colour the line. No address of his is in the code.
- Tests: `pdfpages-browser.mjs`, `changes-browser.mjs`.

### The look of what floats, and nothing at the foot (b242)

- `BAR_LOOKS`: the two bars and the three side tabs, each with a size and a see-through (0 to 85 %), `barLookRows` draws the sliders anywhere. `--op` on the element is what he chose; under a finger, a mouse or a hovering pen it is 1; while the pen writes `min(.22, var(--op))`. A new floating thing gets a line there. All of it in `BAR_KEYS` (belongs to the device).
- A tap on a grip (moved less than 7 points) opens that window; it does not nail the bar to its place.
- `paintDockRail`: the tabs of put-away sheets show only if neither the icons at the top nor the shortcuts bar are on the screen (`sheetsInReach`), or if he has switched them on (`cfg.dockTabs`).
- Test: `barlook-browser.mjs`.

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
- A second floating **shortcuts bar** (`jumpBar`) sits on the opposite side
  of the screen: Home (notebook list, current notebook stays open), Open
  (notebooks already open), Places (this notebook's sections + every
  bookmark). It minimises to a dot that can be dragged, same as the
  favourites dot. Default is on (`cfg.jumpBar`).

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

## Known gotchas (don't reintroduce these)

- **A width that depends on the screen, on anything inside the page.** The
  sheet as `max-width`, a margin as a percentage: both made the page's layout a
  function of the zoom and the window (b209).
- **Two things correcting one scroll.** `applyZoom` + `watchPad` each put the
  scroll right for the same change, for many builds. Whenever code sets the
  scroll because a height changed, find out who else reacts to that height.
- **Reading the page through a transform.** During a pinch `#paper` is scaled;
  `getBoundingClientRect` on anything inside it returns scaled numbers.
- **Holding still a place the browser already moved.** When a box grows, the
  browser clamps its scroll before any observer runs. Anchor to where the
  reader was (`noteWhere`), not to what you find.
- **`CanvasRenderingContext2D.setTransform` is what the test recorder listens
  to.** Clear with `resetTransform()` inside `save()`/`restore()` (`S.wipe`),
  or the recorder takes the identity matrix for where the page was drawn.
- **CDP touch input:** `touchStart`/`touchMove` list every finger that is down;
  `touchEnd` lists the fingers that are *lifting*; an empty `touchEnd` lifts
  the rest. A finger drag sent right after a pen stroke is ignored as a palm.
- **`saveNote`, `bumpNote` and `markRevised` are not atomic** (get, then put).
- **A cache that is emptied and not refilled.** `warmDropAll()` was correct and
  the app still broke: everything that *depended* on the cache being warm (the
  pen-down turn) silently stopped working until something else happened to fill
  it. When you invalidate, say who refills, and make the dependants work cold.
- **Two browsers on one port.** The browser suites share one Chrome (9222) and one
  origin's storage. A second run started meanwhile — a helper agent running
  `chipseam-matrix.mjs`, which launches a browser — navigates the same tabs and
  writes the same database; the first run then fails in ways that look like app
  faults (strokes "not stored": the page under test was no longer on screen).
  One browser run at a time; a debugging rig needs its own ports and profile
  (`MARGIN_CDP`, `MARGIN_PORT`).
- **A pen that never approaches.** On the tablet the pen hovers before it
  touches, and that hover is when the lists fold and the pen's tools appear
  (`penDetected`). A test that stabs the glass with no approach writes on a page
  that is being laid out under the nib. Hover first (`approach()` in
  `bandink-browser.mjs`).

- `nbsp` (U+00A0) vs a regular space: Android's soft keyboard inserts nbsp
  as trailing whitespace, not U+0020. Markdown-expansion rules must accept
  both.
- Bold (`**x**`) vs italic (`*x*`): the italic rule must not fire first and
  consume the asterisks before the bold rule gets a chance — guard the
  *opening* side, not just the closing side.
- `git add -A` can accidentally stage the user's personal documents; always
  add named files.
- Hand-editing `BUILD` or `CACHE` instead of using `bump.py` lets them drift
  out of sync, and the tablet then serves a stale cached copy indefinitely.
- A permanent "latch" flag that's only cleared on note-change (rather than
  measured fresh) tends to cause "worked once, stuck the second time" bugs —
  this exact pattern bit the panel-focus-override and the pen-button-eraser
  logic more than once. Prefer measuring current state over remembering a
  flag, where practical.
- IndexedDB version upgrades blocked by multiple open tabs looked like data
  loss to the user the first time it happened — there's now a
  `db.onversionchange` handler and a persistent "Your notes are safe" cover
  while blocked; don't remove it.
- An over-wide toolbar row used to make the *entire page* shrink (the
  browser scaling everything down to fit an overflowing child) rather than
  just that row overflowing — needs `flex-wrap` plus `overflow:hidden` on
  the shell to stay contained.
- A preview pane (peek band, or any other place that renders another page's
  saved HTML for display) must mirror the live page's CSS rules and height
  formula block-for-block, or the join between "preview" and "live" glitches
  visibly the moment they swap.
- Daily backup is **audio-less** (`exportBundle({ skipAudio: true })`).
  Encoding every recording into one JSON file crashed at ~15GB. Import of a
  notes-only file must not overwrite a local audio/image blob with emptiness
  (`keepLocalBytes`). Never `JSON.stringify` the whole bundle for download —
  use `bundleToFileBlob`. Since b225 the file is written piece by piece
  (`exportFile`), with recordings too: it is as large as the sound, about 14 MB an hour.

## Open items as of the last session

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

## Working style expected of you (Claude Code, Grok, or otherwise)

- **You are one of several workers who cannot see each other.** Claude Code,
  Grok Build, Codex, and the Claude app from more than one account all build
  this. The rules that keep them from losing each other's work are in
  `HANDOFF.md`, Part 2 ("Several AIs, several accounts, one repo"): pull first,
  one writer at a time, never leave with work only on your side, the log line
  carries the real hash.
- **Does this touch stored data? Is there a migration?** Ask it of every
  change, out loud, in the build's log line. The user's notes exist only in
  IndexedDB on their devices; a build that reads old records differently is a
  build that can lose them. Prefer a new key beside the old one (b209's `zr:`
  next to `zoom:`) over rewriting what is there.

- **Small builds.** One shipped build is 1–3 *related* changes (same bug or
  same feature), then bump, commit, push. Then start the next cluster without
  waiting for a reply when the user already gave a list. Do not pile Home +
  sync + pictures + settings into one update — the tablet cannot tell which
  change broke.
- **Latest build first.** Every message to the user starts with
  **Latest shipped: bN — one plain sentence of what to test.** Name any older
  build they should still try. They test on the tablet while the next build
  is being written.
- Explanations to the user: short, plain, concrete "what to do next."
- Prefer fixing root causes over patching symptoms — several of the bugs
  above (the scroll jump especially) went through multiple shallow fixes
  before the real cause was found; when a bug resists a fix, look one level
  deeper before trying another patch on top.
- Verify everything you can without the user, using the test discipline
  above, before telling them something is fixed.
- Follow the existing code's voice in comments: plain English explaining
  *why*, not restating *what* the code obviously does. Match it rather than
  reverting to conventional terse dev comments.
- Never `git push` behavior changes without running the full verification
  pass first — a broken push is a broken tablet app until the next fix
  round-trips through the user.
