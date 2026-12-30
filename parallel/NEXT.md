# What is open, piece by piece: one list for every chat, in every Claude account

State: 30 Dec 2026, 19:25, written by chat MG-01. `main` is **b246**. Read this after `AGENTS.md` and Part 1 and 2 of `HANDOFF.md`; nothing else is needed to begin.
This repo is public: no names of people, no private addresses, no keys, nothing about prices in here.

**Who builds now.** In the night of 30 to 31 Dec 2026 two sessions of Claude Code in the owner's **other Claude account**, after **`parallel/NIGHT.md`**: where it says something else than this file, it counts (two lanes with one branch
each, the release lock). Chat MG-01 rests and pushes nothing to `main` until he says there that it goes on. The nightly task of the first account stands still as long as `parallel/ACCOUNTS.md` says "Switch: OFF".

## How a chat works through this list

1. **Begin.** `git fetch`, newest `main`. Take the first open piece that nobody has in hand. **The branch is the lock**, and its last commit says how it stands: `git log -1 --format='%cr | %s' origin/<its branch>`.
   - It begins with "FREE", or is older than 60 minutes, or the branch does not exist: the piece is free. (All branches were free when this was written, `claude/accounts` too.)
   - Otherwise another chat is on it: take the next piece.
   - Yours begins with an empty commit, `git commit --allow-empty -m "B3 begun by MG-10, 31 Dec 01:10"`, pushed. When you stop, the last one is `git commit --allow-empty -m "FREE: B3 stands at …"`.
2. **One branch for each piece**, from the newest `main`: `claude/accounts` for part A, `claude/b3-ask-less` and so on for part B. **Push after every step that works.** What is not pushed is lost
   when the usage ends in the middle, and it ends without a warning.
3. **Read little.** `grep -n "^### " RULES.md`, then only the parts that belong to your piece. Of a test only what failed. No long file into the chat.
4. **Test** with `node tests/all.mjs` (its head explains everything). While you build: `plain` and the suites of your piece. Before a release: everything upright, and on its side what has to do
   with pages, bars and windows. A suite for what is new, seen to fail on the build before.
5. **Release** as `AGENTS.md` says, when everything passes: 1 to 3 related changes are one build. The owner has given his go-ahead for that (29 Dec 2026: "keep doing work without needing my inputs …
   you can make the builds updates"). Say honestly what could not be tried. Has `main` moved meanwhile: merge it, and run again what the merge touched. **One release at a time**, and never two chats at once:
   the last commit on `main` younger than 30 minutes and not yours = wait with yours until its log line stands in `HANDOFF.md`, and take another piece in that time.
6. **Tick it here** and write one line: what, commit, build, what the next one must know. Then the next piece.
7. **Never stand still.** What needs the owner goes under "Waits for him" below, and you go on with the next piece. Never around a "no", a block or a sign-in.
8. **Data.** Prefer a new optional field beside the old ones. A change in how notes are stored, merged or sent: `RULES.md`, "Sync that joins", first; and what the build before does with the new data.

## Part A: several people, each with a closed place of their own (level: must)

His wish of 29 Dec 2026: people he invites use Margin too, "they should have their separate accounts, so that you should implement". The whole plan, the design and the log stand in
**`parallel/ACCOUNTS.md` on the branch `claude/accounts`**. Done: 1a. Open, in this order:

- [ ] A1 = steps 1b, 1c, 1d: the shelf (a Durable Object with the same server program), all checks over both, Cloudflare's own engine.
- [ ] A2 = steps 2a, 2b, 2c: the people, the key check, `/people`, limits, `tests/people.mjs`.
- [ ] A3 = steps 3a, 3b: Settings, "People", for the owner.
- [ ] A4 = steps 4a, 4b, 4c: joining by the link.
- [ ] A5 = steps 5, 6: the first start for somebody new; all suites; **release as a build of its own.** After it: is the server online? (check run "Workers Builds: margin-sync" on the commit; the deployment)
  If Cloudflare refuses the new version, the old one stays online and the app must go on working with it: test that beforehand (`/hello` without the new fields = no row "People").
- [ ] A6. Before the first person is invited: **B3 below** (three people with two devices each would use half of the free 100,000 questions a day).

**The "Rules of a run" in `ACCOUNTS.md` bind the nightly task only** (45 to 60 minutes, no helpers, never to `main`, the line "In work"). A builder chat keeps to the rules above; what waits for him goes into the list at the foot of THIS
file. One or two helpers are fine in the other account (Opus for a hard part or an independent look, Sonnet for lists), never two on one file.

## Part B: pieces that stand on their own

"Beside A: yes" = can be done while another chat is on part A.

- [ ] **B1. A pair of fresh eyes** (level: must; beside A: yes; branch `claude/b1-eyes`). Nobody has gone through the whole app since b210, and 36 builds have come since. Three ways, in this order:
  - *At random:* `SEED=31,32,33,34 STEPS=60 node tests/browser-run.mjs monkey`, `SEED=11,12,13,14 STEPS=25 … undoall`, `syncsim.mjs` with 300 worlds, all with new seeds, upright and on its side.
  - *As he would:* a script that studies for half an hour with the real pen and finger events at 876 x 1351: new notebook, write, colon, two taps of the pen, lasso, picture pulled and dragged over the join,
    a PDF as pages, record and play, short note, working page, search, favourites, move a notebook, Undo through all of it. A picture after every step. **Look at the pictures** and ask what he would complain about.
  - *By his list:* his wishes "Change 1" to "Change 24" (Margin connector, notebook "Margin changes"; or his prompts document): do exactly what he asked and look whether that is what happens.
  Every fault: steps, picture, how bad. Data risk and what he meets daily is repaired, with a test. The rest goes to the list at the foot of this file. Of the 146 older wishes these were never looked at again:
  P051 (smoothing up to 100 %, today "Steady my hand" and the curve have two sliders), P083 (a page in a chunk shows a name like S2C4P5), P099 (the guide "What can I do here?", `FEATURE_GUIDE`, has no pictures and does not know anything since b210),
  P116 (a short note says which topics it covers, not only which pages).
- [ ] **B2. A very large library** (level: should; beside A: yes; `claude/b2-large`). He expects 10 to 15 GB in 30 notebooks, mostly sound, then many pasted pictures (P130, asked twice). Never measured beyond 500 pages. A made-up
  library (`makeBallast` in `tests/_browser.mjs`): 30 notebooks, 3,000 pages with handwriting, 600 pictures, 60 recordings. Measure on b246: from the start to the first page, Home, opening a notebook with 400 pages, a page turn,
  a search, the first copy to a new device, memory after ten minutes. Whatever takes longer than a second on this machine or grows with the library: find out why. Known before: whoever reads all notes after every word (b226 to b239).
- [ ] **B3. Asking the server less often** (level: must before somebody is invited; beside A: no, same files; `claude/b3-ask-less`). `syncNextWait()` in `index.html` asks every 4 seconds for five minutes after the last touch, then every 15.
  Two devices, ten hours a day: 18,000 questions of the free 100,000. Mostly there is nobody at the other end. Let `/changes` (`sync-server/worker.js`, `sync-client.js`) say how long ago another device of the same person was last there;
  nobody for ten minutes: every 30 seconds while he works (what he writes still goes out two seconds after the last stroke, `scheduleSync(2000)`), at once when the app comes to the front, every 4 seconds again as soon as the other one is there.
  An old server does not say it: then as today. Tests: `syncsim`, `twodevices-browser`, `server2`, and a count of the questions in a made-up day.
- [ ] **B4. Pages moved by hand** (level: should; beside A: yes; `claude/b4-move-pages`). In the large pictures of the page list (`lhList`, `cfg.listView` "grid"): hold a page, drag it to its place; several at once. The order is made by the names
  S1P3 …, so moving renames the pages between: one step for Undo (`pagesStep`), names he gave himself stay, links and short notes go on meaning the same page (they go by id). Both apps he learnt from have it.
- [ ] **B5. Room to write beside a PDF** (level: should; beside A: yes; `claude/b5-pdf-room`). In the window for a PDF (`ffAsk`, `pdfPut`) a third choice, "As pages, with room beside": the PDF's page at about 68 % of the width, the rest free.
  Nothing new is stored: it is only the width of the picture. Best idea in StarNote for reading papers. For pages that are there already: the same in the page's three dots, with Undo, the handwriting on the PDF going along.
- [ ] **B6. Other screens** (level: should, before somebody is invited; beside A: no; `claude/b6-screens`). `node tests/all.mjs --size=390x844x3` (a phone), `800x1280x1.5` (a small tablet), `1180x820x2` (an iPad on its side), without a pen. What
  cannot be read, reached or closed? Typing and reading must work on a phone; drawing with the finger must be offered at the first start where no pen was ever seen. Safari cannot be tried here: say so.
- [ ] **B7. Small wishes left over** (level: only if there is room; beside A: yes; `claude/b7-small`): the length of a recording on the page's card · taking a colour from the page · turning what the lasso holds · choosing what two and three fingers do.
- [ ] **B8. Tests that are out of date** (level: only if there is room, good for a light model; beside A: yes; `claude/b8-tests`). The 52 lines in `tests/known.txt`: rewrite each check to today's design (`RULES.md` says what it is) or, where the
  feature is gone, say so in one line and take the check out. `pass3sim.mjs` is inverted; `shapes.js` looks for functions that no longer exist.
- [ ] **B9. Name and icon** (waits for his number, 1 to 5; `claude/b9-name`): `manifest.webmanifest`, the three icon files, `<title>`, the words "Margin" that he sees. Never the names of the databases, the caches, the keys in `localStorage`, the notebook
  "Margin changes" or the two servers: his notes hang on them.

**Later, not now:** the pictures of PDF pages fill the free 500 MB of the database in time (about 2,000 pages; Settings says how full it is). Going over the tray is no way out: the Claude link reads them from the rows. ·
A nightly copy of every shelf, "take my notes with me", "delete my account" (`ACCOUNTS.md`, 8 and 9) · everything about selling: only in a chat of its own, when he says so.

**Decided, not to be built** (his two model apps have it): a shop for stickers and themes, AI buttons in the app (the Claude link does that), layers, a password for one note, fifty ready-made shapes.

## Waits for him

- The number of a name and icon (B9).
- Words written on "the page below" before b210 stand on the page above: move them, or leave them?
- What he finds with the test list (steps a to f first): **a fault he reports comes before everything in this file.**
- Which devices the first people he invites have (B6, A5).

## Faults found and left (newest first)

(none yet)

## Log (newest first)

- 30 Dec 2026, 23:00 · MG-01 · `parallel/NIGHT.md`, the plan for two sessions in one night; the tests run in a folder with a space in its name, on Windows line ends, on a copy, several at once, and have a set `core`; `.gitattributes`.
- 30 Dec 2026, 19:25 · MG-01 · this file; `tests/all.mjs` (every test with one command) and `tests/known.txt`; the long rules moved from `AGENTS.md` to `RULES.md`. No change to the app.
