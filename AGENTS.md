# Margin — project context for any AI coding assistant

This file follows the open `AGENTS.md` convention read by many coding agents (Grok, Codex, Cursor). An identical copy lives at `CLAUDE.md`, which
Claude Code reads automatically. **Keep the two in sync: edit one, copy to the other** (only this paragraph differs).

If you are a fresh session with no memory of this project, three files make you fully able to go on, without the user explaining anything again:
1. **this file** (4,000 tokens): who he is, how a change is tested and released, what never to do;
2. **`HANDOFF.md`, only to the end of its Part 2** (4,000): what is live, who is building, how several AIs and accounts share this repo;
3. **`parallel/NEXT.md`** (3,000): everything that is open, piece by piece, with the places in the code.

**The rules for each part of the app stand in `RULES.md`. Do not read it through.** `grep -n "^### " RULES.md` shows its parts; read those you work on.
**Before you change a function: `grep -n "<its name>" RULES.md`.** `index.html` has lines of a megabyte: always `| cut -c1-200`.

## What this is

**Margin** is a single-file, offline-first note-taking web app for a Samsung Galaxy Tab S10+ with S Pen, styled after Samsung Notes; he also opens it on a
Windows laptop. Markup, CSS and JavaScript stand in one `index.html` (37,000 lines, 3 MB), with `sync-client.js` and `sw.js` (a small cache-first service worker)
beside it. No build step, no bundler, no framework.

- **Deployed** by GitHub Pages from `main`: **a push to `main` is a release**, his tablet runs it a minute later.
- **Two small programs at Cloudflare**, both put online by a push to `main` that changes their folder: `sync-server/` (copies the notes between his devices) and
  `claude-link/` (the connector through which Claude reads his notes and adds pages).
- **Storage**: IndexedDB in the browser on each device (`DB_VERSION`). The notes never touch this repo. Inside a notebook: sections, then pages.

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
left waits for his other account or for spare usage; because it is pushed, either account can go on. (That is his first
account. In the other one he says how much: three whole windows on 30 Dec 2026, and there he may start two chats on two pieces himself.)

**Helpers (29 Dec 2026, 19:43).** "Similar work, tokens consumption should not increase too much compared to doing
without parallel agents. That is most important." So: usually none. One, seldom two, when the job is large, stands on its
own and reports little: a lighter model (Sonnet) for lists and bulk reading, the strong one for a hard part. Never two on
one file; a helper gets the few lines it needs, not the whole story. (13 to 15 started together hit his limit in five minutes.)

**Never stuck (29 Dec 2026, 19:43).** He is often away for hours. A website, a sign-in or a permission that does not come
is asked for once; then it goes on a list "Waits for him" and the work goes on with the next thing that needs nobody. Not
waiting, not trying again and again: that costs him tokens while nothing happens. And never around a "no" or a block.

## How to verify a change without a device

Nobody on the AI side has the tablet, and he cannot check code by reading it. So the tests carry the weight, and every round trip to him is slow and dear.

- **Everything with one command: `node tests/all.mjs`** (since 30 Dec 2026). First the 121 plain checks (30 seconds), then 60 browser suites, two at a time, in a real
  Chrome at the size of his tablet (about 45 minutes: run it in the background). It prints one line for each suite and only what is NEW in full, keeps what has passed for exactly
  this state of the code (after a break call it again, it goes on), and runs a failed suite once more alone: a busy machine makes false failures.
  - It works on a copy of the files as they are at the start: go on building while it runs. Several at once, in several working copies, do not disturb each other.
  - `node tests/all.mjs core` the dozen suites that watch over what he meets every day (15 minutes): after a merge. `--baseline` once on a new kind of computer, on untouched code.
  - `node tests/all.mjs plain` after every edit · `node tests/all.mjs shelf nibpal` only suites with these words in their name · `--side` his tablet on its side ·
    `--size=390x844x3` any other screen · `node tests/all.mjs server` the sync server, also on Cloudflare's own engine (before every release of `sync-server/`).
  - `tests/known.txt`: lines that fail because the TEST is out of date. Never add one to silence something new.
- **Which suites belong to your change** stands at the end of each part of `RULES.md` ("Tests: …"). While you work, run those; before a release, everything upright, and on its side what
  has to do with the page, the bars or windows.
- **A new behaviour gets its own suite**, `tests/<name>-browser.mjs`, and its name in the list in `tests/browser-run.mjs`. The kit is `tests/_browser.mjs` (its head says what it can do:
  a made-up notebook, real touch, pen and mouse, a recorder that looks at every painted frame), `tests/_twodev.mjs` two devices and the real server program, `tests/_syncserver.mjs` the server alone.
- **Measure the build before with the same suite first** (`git worktree add ../prev <hash>`, copy the suite there). A suite that passes on the old build proves nothing about your change.
- **Look at it**: take a picture of what you built (`MARGIN_SHOT`, or `Page.captureScreenshot` in the suite), and look at the picture before he does.
- **Things done at random find what nobody thought of**: `monkey-browser.mjs` (`SEED=7,8 STEPS=45`), `undoall-browser.mjs`, `syncsim.mjs`. New seeds after every change to scrolling, zoom, ink, Undo or sync.
- Headless Chrome paints in software: times there mean little; counts, places and "which frame" are exact.

## Build / release ritual

1. Make the edit in `index.html` (and `sync-client.js`, `sw.js` if needed).
2. Tests as above. Until everything passes nothing goes to `main`; a branch may hold anything.
3. **One line on top of `news.json`** (he reads it behind the three dots): number, day and time, one sentence of at most 90 letters, what he had asked, what changed, how to try it, in
   his words, no names of functions. `tests/news.mjs` fails without it.
4. `python3 tests/bump.py . <N>` sets the number in `index.html` and `sw.js`. **Never by hand:** they drifted apart, and the tablet went on serving an old copy.
5. Commit **named files only** (`index.html sw.js sync-client.js news.json tests/<…>`), never a blind `git add -A`. The message says why. Name and address as in the last commits
   (`git log -1 --format='%an <%ae>'`), and a `Co-Authored-By:` line for the model that made it.
6. `git push origin <branch>:main`. Then look whether it is online: `gh api "repos/SadanSaquibKhan/My_Note_app_Sadan_16aug26/deployments?per_page=1"`, or the page's own `sw.js`.
7. `HANDOFF.md`: "Where things stand", and one line in the build log with the real hash, with **"Does this touch stored data? Is there a migration?"**, the answer, and the way back.
   `RULES.md` if a rule changed. `parallel/NEXT.md`: tick what is done. A second commit, docs only.
8. Tell him in short plain words: the number, what changed, what to try on the tablet.

Several `tests/*.mjs` pin the exact text of a design. When you replace a design on purpose they go red: rewrite the check so that it says the new intent, do not delete it.
`pass3sim.mjs` is inverted: there a FAIL means that the old fault is gone.

## Do not touch / repo hygiene

- `.gitignore` excludes `*.docx`, `*.doc`, `*.pdf`, and a specific personal
  test-results file — these are the user's private documents that must never
  reach the public GitHub Pages repo. Early in the project a blind
  `git add -A` **did** accidentally commit two personal documents; they were
  untracked and ignore rules added, but they are still in git history. A
  history rewrite was offered and never actioned — ask the user before doing
  one, it's destructive to shared history.
- `pdf.min.js` / `pdf.worker.min.js` are vendored pdf.js, `pdf-lib.min.js` is
  pdf-lib (b260); loaded lazily and cached via the service worker's `EXTRA`
  list (best-effort — a failure to cache them must not break install). They
  never change without a new name: an update takes them over from the build
  before (`SAME` in `sw.js`, prints in `tests/same.mjs`).
- **Since b261 the browser refuses scripts in markup** (last line of
  `index.html`): no `onclick="…"`, no `javascript:`, no `eval`, no program from
  another address. Use `addEventListener`; a library lies beside `index.html`.
- Never commit the Windows Temp `mtest` scratch folder. The real suite is
  `tests/` in this repo. Do not commit `node_modules`, `*.bak`, or personal
  documents.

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
  `tests/all.mjs` gives every suite a Chrome, a port and a profile of its own; `tests/browser-run.mjs` does not: only one
  of those at a time (`MARGIN_CDP`, `MARGIN_PORT` for a rig of your own).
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
