# What is open, piece by piece: one list for every chat, in every Claude account

State: 2 Jan 2027, 20:36, written by chat MG-01. `main` is **b265**. Read this after `AGENTS.md` and Part 1 and 2 of `HANDOFF.md`; nothing else is needed to begin.
This repo is public: no names of people, no private addresses, no keys, nothing about prices in here.

**Who builds now.** Whichever chat the owner says. The four chats of that night are finished; chat MG-01 has joined and released their work. Their whole history (380 commits, all papers, the 219 finds of the big reading) lies as `git bundle` files and
a `.zip` in his own Drive folder `1_2_Margin_night_bundles_30dec26`; nothing of it has to be fetched to go on. One part of the night is not in this repo on purpose: ask chat MG-01.

**Night work: ON** (a scheduled task, one and a half to two and a half hours a day, since 31 Dec 2026). It takes the next piece from this list, first what the owner has spoken into Margin, then Part F. To stop it: the owner says so in any chat, and that chat writes OFF here.

## How a chat works through this list

1. **Begin.** `git fetch`, newest `main`. Take the first open piece that nobody has in hand (Part F, then A, then B). **The branch is the lock**, and its last commit says how it stands: `git log -1 --format='%cr | %s' origin/<its branch>`.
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

## Part F: foundations. What cannot be changed any more once other people's notes hang on it (31 Dec 2026)

Before any piece that stores, sends or shows something in a new way, three questions: What would we regret in a year? What does a Margin of last month do with it on the other device? What does an old page look like afterwards?
Standing rules: every old note opens in every new build (`museum-browser`, storage of old builds from the first day on; a build that stores something new gives the museum a sample: `tests/_museum-make.mjs <commit>`) · new things are new optional fields, and what an app
does not know it passes on untouched · a page keeps the look it was written with · names of databases, caches and keys never change · the server can turn away an app that is too old (`OLDEST` in `sync-server/worker.js`; the app says its number since b251).

- [x] **F1. Typed words break their lines at the same place on every device**: b252 (`look`, `pagefont`, `onefont-browser`). Rules: "The look of a page".
- [ ] **F2. Handwriting packed before it is sent** (level: must before other people write a lot; he said yes on 31 Dec 2026). Reading is in every program since b252. **What is left: switch the sending on.** Not before 5 January 2027, and only when tablet, laptop and the other PCs have run b252 or later (Settings, Sync and backup says which build a device has): `packs: true` in the
  `SyncCore.makeEngine({…})` call of `index.html`; `MARGIN_PACKS=1` with `syncsim`, `syncfaults`, `joint`, `disaster`, `big-12-sync`; `realserver`. From then on the way back leads only to b252 or later: say so in the log line. Rules: "Packed handwriting on its way".
- [x] **F3. Nobody writes for long without a second copy**: b256 (`secondcopy-browser`, rules: "The way back after a disaster"). Open, and only he can try it: whether Chrome on his tablet lets a folder be chosen ("Waits for him").
- [x] **F4. Five screens and a slow processor**: b255 (`firstlook-browser`, rules: "The first look, and a screen with room for one thing"). Walked through as a stranger at 360 x 740, 740 x 340, 800 x 1230, 1280 x 750, 1366 x 660 and 1536 x 760; the worst things are repaired (on every phone the three dots were out of sight, and the pages of all sections but one).
  Speed, with a library of 400 pages, the processor 1, 4 and 6 times slower (milliseconds): the first ink after 142 / 424 / 624 · a page turn 60 / 267 / 335 · Home 59 / 172 / 204 · back to the page 90 / 383 / 574 · longest block while writing 69 / 299 / 467, nearly all of it painting, which this machine does without a graphics chip; Margin's own work for one movement of the pen is 2.8 at six times slower.
  Nothing in it asks for a repair. It needs Chrome 111 (March 2023) or a browser built on it. Samsung Internet and Edge were not to be had here: open.
- [ ] **F6. Notes of other apps can come in one day** (his wish of 31 Dec 2026: "not now, but in future"). Looked at that evening: how Samsung Notes (.sdocx) and Goodnotes (.goodnotes) keep their notes has been taken apart and published by others, with programs that run in a browser (`leivorn/sdocx`, `twangodev/sdocx`; `franzthiemann/goodparse`): strokes with width and
  press, typed text, pictures, shapes, PDF backgrounds, sound. Our records have room for all of it; what we have no place of our own for (sticky notes, text boxes that float, formulas) can come in as a picture or as words. When he says so: look at the licences first, then a reader for one kind of file in `ffRead`, with files he makes himself as samples (never into this repo).
- [x] **F7. The PDF itself stays beside its pages**: b254. Rules: "The PDF itself is kept with its pages". What can be made of it: F9.
- [ ] **F9. Use the PDF that is kept** (level: should; one of these in a night, in this order). (a) Sharp at any size: **done, b257** (`pdflens-browser`, rules: "A lens over a PDF's page"); not there yet on working sheets and short notes.
  (b) "Save as a PDF" as good as it came in: **done, b260** (`pdfout-browser`, rules: '"Save as a PDF": lines, and the PDF's own pages'); not for a page with typed words on the PDF's own page, and not for the sheets for Claude. (c) Words of the PDF that can be marked and copied: **done, b262**, in a window of their own (`pdfwords-browser`). (d) **Links in it: built, 2 Jan 2027, on the branch `claude/f9d-pdf-links`** (b266, number and news line set; its own suite `pdflinks` 24 and the neighbours `recfollow`, `sheetsound`, `pdfwords`, `pdflens` pass, plain too). What is left: bring it onto the newest `main`, the whole run, the hour in `news.json`, release.
- [ ] **F10. Pages shorter than half a screen** (level: consider). A slide's page is 900 units since b257, half of it lines, because only one page above and one below the page in hand is drawn: with slides at their real 447 a third of his screen would be empty. Two pages below the one in hand, as a still picture, would be enough. And: pages of PDFs from before b257 could be given the height of their sheet
  if he wants that, page by page, where nothing is written below.
- [x] **F8. A strict rule in the page about what may run**: b261, and without the danger that was seen here: it is set by the last line of `index.html`, when every script of ours has been read, so no print of a script can be wrong. The new home sends its own, stricter one as well.
- [ ] **F5. One evening of attacks a month** (level: should). First evening 2 Jan 2027 (b261): what a page can do without running anything, packed files that swell, a page that closes the app. Next: an old or stolen link, filling the server, the Claude link (`people`, `whose`, `realserver` hold what was tried in December). Every attack becomes a test, also the ones that fail.

## Part A: before the first person is invited

Inviting people is built and released (b247): Settings, Sync and backup, People. The design is `parallel/ACCOUNTS.md`, the way to invite somebody `parallel/INVITE.md`, what to do when something is lost `parallel/DISASTER.md`.

- [x] **A7. "Delete my account"** for an invited person: b252. (How it was: level must.) Built and tested (marks at once, empties that person's place on the server after 30 days, can be taken back until then). **He has said yes (31 Dec 2026, 20:51).** It lies ready on the branch **`claude/leave-account`**, on top of b249: join it, whole run, number, news line, push. (New columns in the table `people` have to come by themselves, `addGone`: the server of b247 has made that table without them. The same holds for everything else that wants a column there.)
- [ ] **A8. Handwriting packed before it is sent** (level: must before somebody writes a lot). Measured: a page written full takes about 600 KB on the server, so the 300 MB of one person are full after some 500 pages; packed it would be a third.
  It changes how a page is written down on the server: old and new devices beside each other, an old row is read as before, `tests/syncsim.mjs` and `whose.mjs` with both kinds. First for the shelves of invited people, where nothing is stored yet.
- [ ] **A9. A page erased for good comes back** if the server's database is ever put back to an earlier day: into the trash, not onto the shelf (level: should).
- [x] **A10. A backup file that is damaged in the middle** gives everything that is whole in it, and says what is missing: b265 (`tornbackup`, rules: "The way back after a disaster").
- [ ] **A11. The contents of pages erased long ago** stay on the server for ever, only marked (level: consider; it deletes: his yes; proposal: after 90 days).

## Part B: the app

- [ ] **B0. Suites for a wide screen** (level: consider). Run on their side (1400 x 827) with `--side`. What fails there was looked at one by one on 31 Dec: b248 and b249 came out of it, two real faults (a picture that vanished with the next letter; handwriting of a new person that slid when the tablet was turned).
  What is left are places given for an upright screen: `penlasso` 4 and `pencut` 1 (below the foot of the screen), `pentidy` 11 (letters 28 units tall are 49 pixels there, that is a shape by the app's own rule), `askless` 4 (five strokes begin on the favourites bar), `recfollow` 2 (a lower window has to move more often), `keyboard` 1 (see `OPEN.md`, "the very foot").

- [ ] **B1. What he finds on the tablet with b247** comes before everything else here.
- [ ] **B2. The small faults that are left:** `parallel/OPEN.md`, one line each. The first ones could lose something. One or two in an evening, each with a test that fails before.
- [x] **B3. Three things that change how the pen or the scrolling feels** (17-4, 18-1, 18-2): b264 (`lassolayer`, `big-18-blink`, `openpage`, `places`).
- [ ] **B4. Room beside a PDF for pages that are there already** (a PDF that comes in has it since b247): in the page's three dots, with Undo, the handwriting on the PDF going along (level: should).
- [x] **B5. Pictures of the app in `manifest.webmanifest`**, and a way to install it where one looks for it: b263 (`install-browser`).
- [ ] **B6. An interactive web page opened from its icon stands still since b247**, for safety. A safe way to let it move: a window of its own without access to Margin (level: only if he misses it).
- [ ] **B10. Recordings, what is left** (level: only if he asks): quiet parts skipped while playing · the room of what was cut away given back (it deletes: his yes) · a recording cut in two.
- [ ] **B7. Small wishes left over** (level: only if there is room): the length of a recording on the page's card · taking a colour from the page · turning what the lasso holds · choosing what two and three fingers do.
- [ ] **B8. Three rare histories of two devices** that are written down, not repaired: a page duplicated before its picture has arrived stays without it · a rubbed-out stroke comes back if the page was erased for good before copying and the other device
  writes on it · two quick saves of a sheet with an arrival exactly between might double a line.
- [ ] **B9. Name and icon**: for now Nibleaf and the nib that is a leaf (b256). The final name waits for him. How it is done: rules, "The name and the icon of the app". What was written here before: `manifest.webmanifest`, the three icon files, `<title>`, the words "Margin" that he sees. Never the names of the databases, the caches, the keys in `localStorage`, the notebook
  "Margin changes" or the two servers: his notes hang on them.

**Later, not now:** the pictures of PDF pages fill the free 500 MB of the database in time (about 2,000 pages; Settings says how full it is). Going over the tray is no way out: the Claude link reads them from the rows.

**Decided, not to be built** (his two model apps have it): a shop for stickers and themes, AI buttons in the app (the Claude link does that), layers, a password for one note, fifty ready-made shapes.

## Waits for him

- **One minute on the tablet (F3, b256):** Settings, Sync and backup, "A backup file every day, into a folder", "Choose a folder…". Does a window open in which a folder can be chosen, and does a file lie in it afterwards? If not, the button goes away there and only "Save backup" stays.
- The name for the shop. On the screen it is called Nibleaf for now; another one is one command (`tests/name.py`).
- Which devices the first people he invites have. Nothing was ever tried on an iPhone or an iPad.
- The two draft pages (Settings, About): who can see the notes, and what the app is made with. One yes, and the word "Draft" goes.
- One word for one thing: "Sync" or "Copy", "Page" or "Note"? · "Delete n things?" after the lasso: keep asking although Undo is there?
- Words written on "the page below" before b210 stand on the page above: move them, or leave them?

## Never tried by anybody

The real tablet with the real pen (only he can), a second real person, a real iPhone or iPad with its pencil and a real Mac (their engine was, b259: `tests/webkit.mjs`), Firefox, Samsung Internet, a real printer, putting Cloudflare's database back to an earlier day.

## Log (newest first)

- 2 Jan 2027, 20:36 · MG-01 · b265 (lists that are always seen; an example; A10; lying down; the phone). Looked at on his own laptop, Chrome 159: the browser lets itself be asked to install, one press in the three dots. **Next:** his own findings first (B1), then release F9 (d) from `claude/f9d-pdf-links` (built and tested, its whole run is the next step), then B4, F5, and F2 from 5 January on.
- 2 Jan 2027, 17:53 · MG-01 · b263 and b264 (installing; B3; recordings on the sheets). **Next:** b265 stands on `claude/mg01-b265` (lists that are always seen, an example, a phone, A10), its whole run is the next step; then F9 (d), B4, F5, and F2 from 5 January on.
- 2 Jan 2027, 04:09 · MG-01 · b262 (F9 c; thirteen faults out of `OPEN.md`, which is up to date again). **Next:** his own findings first (B1), then F9 (d), F10, and F2 from 5 January on.
- 2 Jan 2027, 02:38 · MG-01 · b261 (F8, the first evening of F5). **Next: F9 (c)**, then F10.
- 2 Jan 2027, 02:30 · MG-01 · b260 (F9 b). b261 (F5 and F8: the locks against foreign pages) stands on `claude/mg01-doors`; its whole run is the next step.
- 2 Jan 2027, 01:13 · MG-01 · b259 (other browsers, an app among one's apps, a net under the start). b260 (F9 b) stands on `claude/f9b-pdf-out`, built and tested, its whole run is the next step; then F5 and F8. MG-01 works through this night: the nightly run finds a young commit here and stops.
- 1 Jan 2027, 22:23 · MG-01 · b258 (his change 30: the window for shortening). Nothing of his is open. **Next: F9 (b)**, then F5.
- 1 Jan 2027, 20:59 · MG-01 · b257 (F9 a; a PDF's page as tall as its sheet). **Next: F9 (b)**, then F5.
- 1 Jan 2027, 18:31 · MG-01 · b256 (F3; called Nibleaf for now, new icon). **Next: F9**, then F5.
- 1 Jan 2027, 16:52 · MG-01 · b255 (his change 29; F4). On `claude/mg01-b256`, built and not released yet: F3 (the second copy), and the name and icon for now. **Next: release b256**, then F9.
- 1 Jan 2027, 04:50 · nightly run · b254 (F7: the PDF itself stays) built and tested on `claude/f7-original-pdf`, not released: the push to `main` was stopped by the session's permission check. F9 is new: what can be made of it. **Next: release F7**, then F4, then F8.
- 1 Jan 2027, 01:23 · MG-01 · b253 (his change 28; pictures sharp; `penforever`; the museum with backup files). **Next: F7.**
- 31 Dec 2026, night · MG-01 · b252 (his changes 26 and 27; F1; F2 as far as reading; A7). F6 looked at, F7 and F8 are new. b253 (his change 28, recordings; pictures kept sharp) stands on `claude/mg01-b253`.
- 31 Dec 2026, evening · MG-01 · b250 (his change 25, first half: one Paste, a push that carries on, a page by a quick push) and b251 (second half: nothing stands over the page; the museum; the server can turn away an old app; a stroke keeps how long the pen was down). Part F is new. Night work one and a half to two and a half hours a day. In the evening he said yes to A7 and A8, and asked for one more round of "what would we regret".
- 31 Dec 2026 · MG-01 · b249 (the first handwriting of somebody new).
- 31 Dec 2026, 14:10 · MG-01 · b248 (what comes in at the typing line stays); `claude/leave-account` is ready; the run on its side looked through.
- 31 Dec 2026 · MG-01 · b247: the night's work of three chats joined and released. This list written anew; `parallel/OPEN.md` is new.
- 30 Dec 2026, 23:00 · MG-01 · the plan for the night; the tests run in a folder with a space in its name, on Windows line ends, on a copy, several at once, and have a set `core`; `.gitattributes`.
- 30 Dec 2026, 19:25 · MG-01 · this file; `tests/all.mjs` (every test with one command) and `tests/known.txt`; the long rules moved from `AGENTS.md` to `RULES.md`. No change to the app.
