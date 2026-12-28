# HANDOFF — the shared notebook for every AI working on Margin

This is the one file to read (and update) when you switch between AI tools.
Three tools take turns on this same project: **Claude Code**, **Grok Build**,
and **ChatGPT Codex**. They all edit the same repo. This file is how the next
one picks up cleanly where the last one left off.

> If you are an AI reading this: read this whole file, then read `AGENTS.md`
> for the deep technical rules. After you ship a build, **add one line to the
> Build log at the bottom** and update anything here that went stale. That is
> the deal — do it every time.

---

## PART 1 — Plain summary (for the human, read this first)

**What this project is.** A note-taking app called **Margin**, made to feel like
Samsung Notes, for your Galaxy Tab S10+ with the S Pen. The *entire* app is one
big file, `index.html`, plus a tiny helper `sw.js`. There is no server. Your
actual notes live only inside the browser on each device; the code lives on
GitHub and auto-publishes to the tablet.

**Who does what.**
- **Claude Code** and **Grok Build** and **Codex** — run inside the project
  folder on your Windows PC, can *edit the files and run the tests*. These are
  the ones that actually build.
- **Grok in Chrome** (the website) — can only *talk and plan*, it cannot touch
  the files. There's a separate note for it, `HANDOFF-GROK-CHROME.md`.

**How to switch from one AI to another.** Just tell the new one, in your first
message:
> "Read HANDOFF.md and AGENTS.md in this folder first, then continue."

That's it. Everything it needs to catch up is in those two files.

**Where things stand right now (keep this line honest — update it each build).**
- Current build: **b231 — live since 29 Dec 2026, 05:06** (chat MG-01; the other half of his change 4: "it stops catching my words, the last words, and I had to tap … not as flawless as Claude's mic … what model is it using").
  **What he says into the speech bubble arrives whole.** Chrome's recogniser ends at every pause and is deaf until it has begun again; so the sound is taken without a break now, parted in the pauses, and written down by Whisper on his own
  Cloudflare account, beside the sync server (`POST /words`, `sync-server/worker.js`, binding `AI`). Free up to about three and a half hours a day, no Claude tokens, neither sound nor words are kept there. Without the net the last words wait and
  are written down later; if the server cannot do it, Chrome does it as before. Tried with a made-up voice and the same model on this machine: 0 of 99 words wrong (`tests/realvoice.mjs`).
  *Not seen yet:* Whisper answering on Cloudflare itself. The server is online since 05:07 and refuses whoever has no password; the rest shows only on a device that has it. If it does not answer, Chrome takes over and the window says so.
  *Stored data: untouched, no migration (one mark of this device, `margin-words`).* **The way back to b230:** `git checkout defcb68 -- index.html sw.js`, `python tests/bump.py . <next number>`, commit those two files, push. The server can stay; its own way
  back: `git checkout 5f03bd9 -- sync-server`, commit, push.
- The build before it: **b230 — live since 29 Dec 2026, 04:08** (chat MG-01; his message of 28 Dec, 19:48: "try to make this eraser flawless … use your intelligence to decide, and keep working on without
  needing my inputs", and his changes 2, 3 and half of 4 from the icon). **1. The side button of the pen is an eraser as in Samsung Notes: held, it rubs out; let go, the pen writes.** Until now it was a guess what Chrome does with that
  button; now its source was read: with the button down Chrome gives the page no pen at all, it selects text with it, also text far away (his "that text gets selected"). The app now reads the pen's place from that very selection, on a sheet
  of tiny letters nobody sees. Press it before the nib touches; pressed later, no web page can know it. Resting the nib is judged by room, not by a perfectly still hand, and rubs out nothing until it moves.
  **2. Small circles and short lines** come clean when he holds them for three quarters of a second. **3. Home** shows the folders once, over the whole width; nothing of a page floats over it; the search keeps its field; three lists no longer open empty.
  *Not seen on the tablet: the real button, the real pen.* If rubbing does nothing: Settings, "What my pen reports", a screenshot of it. *Stored data: untouched, no migration; three small marks of this device (`margin-pensheet`, `margin-penbtn`,
  `margin-pen`), one new setting (`homeRail`), and once the button's setting goes to "while it is held" (`cfgRev` 4).* **The way back to b229:** `git checkout cf16afb -- index.html sw.js`, `python tests/bump.py . <next number>`, commit those two files, push.
- **b229 — live since 28 Dec 2026, 19:52** (chat MG-01; P019 to P023, asked for six times). **The two page chips are one scroll bar over all pages.** Dragged at one speed the paper goes at one speed, also over the
  joins and into typed pages (measured with `chipdrag-browser.mjs`: b228 12 to 33 times faster in some places than in others, b229 about 1.2). At one height the blue chip stands beside the grey one, never on it.
  *Stored data: untouched, no migration.* He left the decision to push to us on 28 Dec, 19:48 ("use your intelligence to decide, and keep working on without needing my inputs"). **The way back to b228:**
  `git checkout 8c0eafe -- index.html sw.js`, `python tests/bump.py . <next number>`, commit those two files, push.
- **b228 — live since 28 Dec 2026, 17:47** (chat MG-01, from the leftovers of MG-06; "maximum burden to be taken by you").
  **Pictures under the finger, and every page where he left it.** A finger resting on a picture opens the picture's own menu; the corner stays under the finger; Undo takes back what was done to a
  picture, and a file put on the page; a picture no longer flies off with the pen after a palm. A page opens where it was left, a section at its last page (he asked three times); scrolled through, or by "next", it opens
  at its top. A link to a spot stays at the spot. Full screen is remembered. His first change told through the icon (17:13) came without the picture of the screen; what went wrong on the tablet is not known, so the
  window now says it and writes the reason under his words. *Stored data: no migration; places and full screen are this device's own small marks, as before.* **The way back to b227:**
  `git checkout 34b42cb -- index.html sw.js`, `python tests/bump.py . <next number>`, commit those two files, push.
- **b227 — live since 28 Dec 2026, 16:29** (chat MG-01; his wish of 28 Dec, 14:41: "I will press that icon … speak that change I want … This is really
  important. Please do it"). **One icon for everything he wants changed.** A speech bubble in the top row (in the page-only view on the shortcuts bar, also in Settings): a tap opens a small
  window that has the picture of the screen in it already, drawn by the app itself; he can draw on it in red, add screenshots (picked, pasted, or through Android's "Share"),
  speak or type, and save. It becomes "Change 7" in the notebook "Margin changes", section "Open"; nothing is built by that. The same icon opens the builder chat, where he says "build my changes":
  see **"When he says: build my changes"** in Part 2. "Done in b…" comes back to the page, and the icon turns green. Also: the two floating bars no longer cover each other (seen in his picture).
  Not yet seen on the tablet: whether Chrome writes down what he says there, and whether the button opens the Claude app or Chrome. *Stored data: ordinary pages and pictures in an
  ordinary notebook, no new kind of record, no migration.* **The way back to b226:** `git checkout b4219cd -- index.html sw.js`, `python tests/bump.py . <next number>`,
  commit those two files, push. (The link: `git checkout a31e13b -- claude-link`.)
- **b226 — live since 28 Dec 2026, 15:20** (chat MG-01, after the plan of chat MG-03; he asked at 13:07 for "maximum burden to be taken by you").
  **The recording follows the handwriting.** While it plays, the page goes to the word that was being written, on whichever page; what comes later is faint. A finger on a
  word offers what was said then (a small button with the time; the tap alone never starts sound). One slim player with a slider that shows where he wrote, speed 0.5 to 2,
  ten seconds back and on. Behind the sound waves in the top row: all recordings of the notebook, to play, rename, save as a file, delete. A pause beside Stop.
  Margin says so when the microphone is refused, taken away or gives nothing. For a lecture nothing is filtered out of the sound (Settings, Recording). Not yet heard on the
  tablet: whether a far voice is clearer that way is his to judge. *Stored data: no migration. Two optional fields in a recording's record (`pauses`, `name`), which older
  builds pass over; a typed line keeps the moment it was begun.* **The way back to b225:** `git checkout c6e7316 -- index.html sw.js`, `python tests/bump.py . <next number>`,
  commit those two files, push.
- **b225 — live since 28 Dec 2026, 13:25** (chat MG-01, with his word; MG-04 built most of it). **The new sync: two devices on one page are joined, never
  replaced.** Words are joined block by block, handwriting stroke by stroke; where both changed the same words, both are kept and a bar over the page shows the other one.
  Writing wins against deleting. The page that is open takes in what arrives by itself. Also: a page made longer on one device is as long on the other; a
  recording over several pages is not lost with the page it was begun on; the last words typed before leaving a page can be undone; the backup file holds the sound and
  no longer the sync password. The server is `sync-server/worker.js`, version 2, online since 13:14 the same day; app and server work with each other's older version too. **Seen on his tablet: it copied with the new server at 14:37 and 15:59, all 32 notebooks with as many pages as before;** the laptop, and one page open on both, not yet.
  *Stored data: no migration, `DB_VERSION` still 6. New beside the old: two small databases (`margin-sync`, `margin-safety`), records `kind: "version"` (the version that lost
  a clash) and `px:<page>` (how long a page is). Older builds open everything.* **The way back to b224:** `git checkout 73e8089 -- index.html sw.js sync-client.js`,
  `python tests/bump.py . <next number>`, commit those three files, push. The server can stay; its own way back: Cloudflare, `margin-sync`, Deployments, the version `3c09d390` (four months old, put there by hand), three dots, Rollback.
  **A push to `main` that changes `sync-server/` is now a release of the server** (connected to this repo on 28 Dec, 13:12). Before one: `tests/realserver.mjs`.
- **b224 — live since 28 Dec 2026, 13:08** (chat MG-01; with his word). **Claude can put words or a figure at the foot of a page he has**, not
  only make new pages (he asked for that in another chat on 28 Dec, 10:19). The link (version 1.2, `to_page`) lays a record beside the page; the app puts
  it on the page, below everything that is there, says so in one line with *Show*, and Undo takes it out. Never while the pen or the keyboard is at work. If the page
  was last written on another device, the line asks first. Not yet seen on the tablet. *Stored data: a new kind of record in `assets` (`kind: "addition"`), added
  beside the page; no migration; an older build stores it and shows nothing. An edited record now always gets a later time than the version it was made
  on.* **The way back to b223:** `git checkout 302b8d0 -- index.html sw.js`, `python tests/bump.py . <next number>`, commit those two files, push. (The link:
  `git checkout bfad0ed -- claude-link`.)
- **b223 — live since 28 Dec 2026, 10:50** (chat MG-01). **Pages for Claude, and everything between Claude and Margin for as few tokens
  as possible** (his wishes of 28 Dec, 08:14: "I only download like 50 pages of it, and then I give to Claude. Claude should be able to
  read it really well"; 09:13: "try to make it least expensive in terms of usage of tokens"). **1.** Pages he picks become one file that
  Claude reads well, also without the internet: three dots, *Give pages to Claude* (in the page list too). Handwriting, pictures and typed words stand closely
  packed on few full sheets; less than a sheet goes as one picture. 14 pages like his: about 25,000 tokens before, 8,500 now; one
  page about 300 instead of 1,800 (made-up pages, reckoned with the published rule for pictures). **2.** Figures in TikZ, circuitikz and pgfplots,
  about a fifth as long as SVG, in pastes, files and through the link. **3.** The link is version 1.1: four tools instead of seven,
  small pictures of handwriting without the empty space, previews of photographs, words of handwriting kept as text. Not yet seen on
  the tablet. *Stored data: no migration, no new kind of record; a drawing in TikZ is stored as an ordinary picture (SVG). The link keeps the words of
  handwriting in a small table of its own.* **The way back to b222:** `git checkout deb9ef3 -- index.html sw.js`, `python tests/bump.py . <next
  number>`, commit those two files, push. (The link goes back by itself with `git checkout 2a15407 -- claude-link`.)
- **b222 — live since 28 Dec 2026, 09:57** (chat MG-01). **A file from Claude opens as real pages** (his wish of 28 Dec, 08:14:
  "files which should be compatible with Claude"): Markdown, Word, a web page, LaTeX, a table (.csv), a drawing (.svg), a Jupyter
  notebook, a .zip of these. Formulas, tables, lists and drawings keep their shape, long texts are cut into pages where a person would
  cut. Ways in: the paperclip, the dots of the page list, "Open a file" at home, a file dropped on Margin, "Share" from another
  app on the tablet (Margin stands in the list of apps once it is installed anew by Chrome, which can take a day). Undo takes the pages back. Also: a page called "S1P4 Loop"
  now stands between S1P3 and S1P5 (it stood behind all numbered pages). Not yet seen on the tablet, "Share" and his own files neither.
  *Stored data: new pages, pictures and at most one section, written as a paste or an import writes them; no new kind, no migration.*
  **The way back to b221:** `git checkout 3a8cbae -- index.html sw.js manifest.webmanifest`, `python tests/bump.py . <next number>`, commit
  those three files, push.
- **b221 — live since 28 Dec 2026, 09:01** (chat MG-01; chat MG-07 built the link). Two things, both with his word ("Do as you
  recommend. And yes", 28 Dec, 08:14): **1. the app's side of the Claude link**: what is pasted from Claude keeps its shape (tables,
  formulas, lists, code, drawings, web links that open on a tap), and the folder `claude-link/` holds the small program through which
  Claude reads the notes and adds pages (online at Cloudflare since 28 Dec, 08:58, as `margin-claude`; he connected it with Claude at 09:09, reading and adding work on his real notes). **2. Copied pictures are safe:** a picture
  or a file that was copied to another page before b219 is no longer lost when the first page is erased for good. Not yet seen on
  the tablet. *Stored data: no migration, no new kind of record; a page with a table opens in older builds too (the words in their place, no lines).
  Erasing for good now hands a shared picture to the page that still shows it; it never erases more than before.* **The way back to b220:**
  `git checkout 2191df2 -- index.html sw.js`, `python tests/bump.py . <next number>`, commit those two files, push.
- **The notes in the app are test notes for now** (the user, 28 Dec 2026, 08:40: "I have made those notes just to test this app ... I will
  let you know the data will be important"). So work does not wait for a backup at the moment. THE DATA RULE stays as it is: every change
  still says what it does to stored data, and when he says that the notes count, "Data, Save notes" comes first again.
- **b220 — live since 28 Dec 2026, 05:30** (chat MG-01), together with b216 to b219: b219 with three small gaps
  closed (a finger held on an empty spot offers Paste for a piece of a PDF too). Not yet seen on the tablet; the card is
  `Margin_TabletTestCard_b220_28dec26_v1.md`. *Stored data: not touched, no migration.* **The way back to b219:** `git checkout
  87713df -- index.html sw.js`, `python tests/bump.py . <next number>`, commit those two files, push.
- **b219 — went live together with b220** (chat MG-01). **A piece of the page.**
  Circle something, tap *Short note*: a copy stands in the short note of this page, still selected. On a PDF page the frame cuts
  the piece out. Out of a working page: *Main page*. In the pen's window: *Change writing that is there*, then touch a word and it
  gets the look of that pen. **Repaired, all of them old:** the bin of the lasso took the page of a PDF away with the writing on it
  (Undo brought it back); a picture pasted on another page was lost when the page it came from was erased for good; a picture
  moved with the lasso did not stay under the pen; "To note" put the working far below what can be seen. *Stored data: only what a paste
  stores; no new kind, no migration.* **The way back to b218:** `git checkout 87a0a9d -- index.html sw.js`, `python tests/bump.py .
  <next number>`, commit those two files, push.
- **b218 — went live together with b219** (chat MG-01). **Only reading.** Three dots, *Only
  read*: the pen, the fingers and the keyboard cannot change the page; scrolling, zoom, links and sound go on; one tap (*Write
  again*) and everything is back. Also: small pictures in search, starred, bookmarks and weak topics; Recently deleted says how
  many days a page can still come back. *Stored data: not touched, no migration.* **The way back to b217:** `git checkout 1202fa2
  -- index.html sw.js`, `python tests/bump.py . <next number>`, commit those two files, push.
- **b217 — went live together with b218** (chat MG-01). **A page is found by how it looks.** The page
  list, the pages opened lately and home show a small picture of every page: words, handwriting, pictures. The list: page order,
  large pictures or names only, "3 of 9", days in words, one head with everything rare behind the dots. Home: *Go on where you
  stopped*, calm folders, notebooks with their first page as cover. *Stored data: only read, no migration.* **The way back to
  b216:** `git checkout da81aee -- index.html sw.js`, `python tests/bump.py . <next number>`, commit those two files, push.
- **b216 — went live together with b217** (chat MG-01). **Pens of one's own.** As many as he likes (sixteen at most), each
  with its kind (pen, ballpoint, pencil, highlighter), colour and thickness in millimetres; a second tap changes that pen and
  it stays changed; the plus adds the pen in hand or a ready set (his six from StarNote, his eleven from Samsung Notes). The
  eraser can give the pen back by itself. *Stored data: not touched, no migration* (a ballpoint's line is an ordinary line).
  **The way back to b215:** the same three steps with `1ac82d7`.
- The build before them: **b215 — live since 28 Dec 2026, 03:30** (chat MG-01). **Settings is a short first page.** It was one list, eight
  screens long, 170 controls; now it is eleven rows, each says how it stands ("Lines, 28 px"), and a tap opens its own page. A
  search field finds any setting. "Backup and data" is the first row, *Sync and backup*. No setting was lost, none added. Learnt
  from his 39 pictures of Samsung Notes and 73 of StarNote (28 Dec, 02:06 to 02:46: "learn everything from those images ... the
  proper organization of those settings"). *Stored data: not touched, no migration.* **The way back to b214:**
  `git checkout f4eacd9 -- index.html sw.js`, `python tests/bump.py . <next number>`, commit those two files, push.
- **What was learnt from the two apps, thing by thing**, with what is taken, what stays and what comes next, is in his own file
  `Margin_Study_SamsungNotes_StarNote_28dec26_v1.md` (his folder and the Claude project, not in this repo). **Next in chat MG-01, in
  this order:** paper per notebook (waits for his word: one new field at the notebook); a panel with everything about this page; pages moved by hand in the large
  pictures; a whole notebook as one PDF; insert space and tape (his word: they change stored pages).
- The build before it: **b214 — live since 28 Dec 2026, 01:37** (chat MG-05 built it, MG-01 joined it with b213 and released both; the
  user: "Do as you recommend and push if you recommend it"). Not yet seen on the tablet; the card is
  `Margin_TabletTestCard_b214_28dec26_v1.md`. **The writing screen is new: two slim rows instead of seven.** Upright the
  page starts at 95 px (it was 351) and has 92 % of the screen (72 %). Row 1: lists, home, the notebooks' tabs, the page's name,
  undo, recording, sheets, search, three dots (everything else). Row 2: the tools, for the pen or for typing, whichever is in
  use; it can be carried to another place or folded. Repaired on the way: opening the LAST page of a notebook upright could
  leave the page above in hand, and what was written went there. *Stored data: not touched, no migration.* **The way back to
  b213:** `git checkout 1040509 -- index.html sw.js`, `python tests/bump.py . 215`, commit those two files, push.
  Side lists and home got theirs in b217.
- **b213 — went live together with b214** (chat MG-01, Claude app). Small things he asked for on 27 Dec, 22:05: the line between two pages is
  thin (12, was 26) and adjustable, also on the sheets; the blue bar of a new section stays; the short-notes shortcut looks
  the same beside the page in hand as in hand; a curve comes clean when the pen rests; both floating bars are up by default
  and each device keeps its own; both full screens on the shortcuts bar; the page chips keep off a sheet's Close button.
  *Stored data: not touched, no migration* (one new setting; b212 opens everything). **The way back to b212:**
  `git checkout a8cf7fc -- index.html sw.js`, `python tests/bump.py . 215`, commit those two files, push. (The `git revert`
  lines of the older builds below no longer work, because branches were merged in between. The same three steps do, with the
  commit of the build you want: b211 = `dfb2a3f`, b210 = `90f3851`.)
- **b212 — live since 27 Dec 2026, 21:03** (chats MG-01 and MG-02, Claude app; the user pressed Data → Save notes and
  said "you should push"). Two things, asked for on 27 Dec:
  1. **Short notes and working pages scroll like a notebook, and the main notes follow.** Every short note of the
     notebook lies on one sheet, one under the other (working pages too). Come to rest on the short note for pages
     6 to 8 and the main notes turn to page 6. What a page can do, a sheet page can do. See "Sheets" in `AGENTS.md`.
  2. **The pen (MG-02):** a line that stays where the pen went, drawn on whole screen pixels; shapes that turn clean
     when you rest at the end; an eraser that cuts part of a stroke; lasso undo that works. See "The pen" there.
  *Stored data: no migration, no record changes shape;* b211 and b210 read everything it writes. "Steady my hand"
  goes from 30 (the old default) to 0 once. **The way back:** `git revert --no-edit dfb2a3f..HEAD` and push.
  Not verifiable here: the real tablet and the real pen. The test card: `Margin_TabletTestCard_b212_27dec26_v1.md`.
- The build before it: **b211 — live since 27 Dec 2026.**
  One change, asked for on 27 Dec: **the S Pen's side button erases for as long as it is
  held**, and lets go of the eraser when you let go of it, as in Samsung Notes. It used to
  count presses, so every second hold wrote instead of erasing. The old way is one setting
  away (Settings → under "The pen’s side button erases": press on, press off). Holding the nib still and the
  double tap work as before. *Stored data: not touched, no migration* (one new setting,
  which b210 ignores). **The way back:** `git revert --no-edit 90f3851..HEAD` and push.
  Not verifiable here: the real pen. If holding fails on the tablet, ask for a picture of
  Settings → "What my pen reports".
- **Work goes on in parallel branches** (six chats, MG-01 to MG-06, 27 Dec 2026): see
  "Parked work" below. **Only MG-01 merges into `main` and releases.** Each branch has its
  own working note, `parallel/MG-0N.md`.
- The build before it: **b210 — live since 25 Dec 2026.** Claude, cloud session of
  the Claude app (chat "MG-01"). b209 went live the same day when the user said "push".
- **The first report from the tablet (b209):** scrolling and zoom are better. One fault:
  a word written on the first line of the page below, while that page was only partly on
  screen, vanished when that page took over and came back on scrolling back. He also asked
  for every problem in his prompts to be checked against the app (see "The audit" below).
- **What b210 is, in plain words** (three related faults, all "the wrong page" or "lost under you"):
  1. **A stroke is stored on the page the nib came down on — always.** b208 turned to the
     page under the nib first, but only while that page's handwriting was in memory; anything
     arriving from another window or device emptied that memory and nothing refilled it until
     the next page turn. With sync on, the turn was refused most of the time and the word went
     onto the page in hand, past its foot. The memory is now refilled at once, the turn no
     longer needs it, and the strip between two pages belongs to the nearer page.
     Measured (`tests/bandink-browser.mjs`): 14 failures on b209, 0 on b210, at three screen sizes.
  2. **A page that is opened is the page you are on.** A cold start on a page whose own zoom
     differed from the one in use landed on the page BEFORE it (the scroll was still at 0 —
     the top of the band above — when the zoom was applied, and the scroll-driven turn took
     it). Measured (`tests/openpage-browser.mjs`): opened page 6, was on page 5, on b209.
  3. **The app no longer reloads itself under your hands.** A new build taking over used to
     reload the page at once — mid-sentence, and at the cost of a whole recording, which lives
     in memory until Stop. It now waits until nothing is being recorded, played, written or
     saved, and you have left the app or not touched it for 20 seconds.
  4. **A recording is kept on disk as it goes.** It used to exist only in memory until Stop:
     a closed app, a reload or a full disk lost the lecture. The recorder now hands over a
     piece every 4 seconds and each is written at once to a database of its own (`margin-rec`);
     Stop saves as before and clears the pieces; a recording that never reached Stop is put
     together at the next start-up. New recordings ask for 32 kbit/s (Settings → Recording
     size): about 14 MB an hour instead of about 54. The file's length is written into its
     header so the player can show and seek it. (`tests/recsafe-browser.mjs`, 16 checks.)
  5. **A working sheet's handwriting can no longer be wiped by a save that arrives while it is
     still loading**, and **a short note's marker and tab open the short note** (they said
     "That working page is no longer there"). (`tests/sheetink-browser.mjs`: 5 failures on the
     earlier code, 0 now.)
  6. **The bars are icons, one row each.** Same buttons, same ids, same handlers — the words are
     still in the markup and simply not painted (so every script that renames a button still
     works). Hold the pen over one, or rest the mouse on it, for its name. The page bar and the
     top bar slide sideways instead of wrapping. The build tag shows `b210` alone.
     Measured at 779 x 1244 with the lists open: top bar 101 -> 55 px, page bar 175 -> 55 px,
     the page's own height 448 -> 616 px. Also: the grouped buttons (`.segmented button`:
     Auto/Write/Type, Pen/Pencil/Marker/Eraser/Lasso, B I U, H1 H2 Body) never had a style —
     the browser's grey box, no sign of which one is on, unreadable in dark mode. They are
     painted like the other buttons now and the pressed one is filled.
  The user asked for all of this in ONE build to test once (25 Dec 2026), which is why b210
  is larger than the 1–3 change rule; the three parts were built and tested separately first
  (branches `wip/claude-b210-wrong-page`, `wip/claude-b211-safety`, `wip/claude-b212-icons`,
  kept as records).
  **Does it touch stored data? Is there a migration? No stored record changes shape and nothing
  is converted.** New: a separate database `margin-rec` that holds a recording's pieces only
  while it is being made, and one setting (`cfg.recKbps`). b209 reads everything b210 writes;
  it simply ignores `margin-rec`.
- **Waiting on:** the user's try of b210 on the tablet (his test card:
  `Margin_TabletTestCard_b210_25dec26_v2.md`, in his coordinator folder). **The way back is
  one command:** `git revert --no-edit e6ea833..HEAD` on `main` and push — the app is b209
  again, label and all. (Back to b207: `git revert --no-edit 513f895..HEAD`.) A recording
  made with b210 plays in b209; nothing else b210 writes is new to it.
- **Decisions waiting on the user** (his `Margin_Reminders_<date>_vN.md`): (R9) whether to
  move strokes that builds before b210 stored on the page ABOVE the one they sit on — a
  repair of stored ink, so it needs his yes and a backup first; (R10) the order of the next
  builds: two devices on one page -> handwriting feel and hold-to-tidy shapes -> playback
  that follows the handwriting -> working area -> sound through R2.
- **The audit (25 Dec 2026).** All 24 tabs of the user's prompts were read again and turned
  into 146 numbered items; each was checked against the code, and the stubborn ones were
  driven in a real browser. The user keeps the result as `Margin_ProblemAudit_<date>_vN.md`
  in his coordinator folder (not in this repo). **Faults it found that are NOT fixed yet —
  read these before touching the area:**
  - *Working sheets:* closing a sheet before its handwriting has finished arriving writes an
    EMPTY ink list over the real one (`flushPractice` does not check `pracSurface.loading`).
    Reproduced in a browser. A short note's marker and tab say "That working page is no longer
    there" (`openPracticeById` refuses pages without `worksFor`). **Both fixed in b210.**
    Still open in sheets: no scrolling back up to the previous sheet page; B/I/U and headings
    act on the main page; pictures drag by the main page's measurements; `.sheet.prac` still
    has the pre-b209 width that depends on the zoom.
  - *Recording:* fixed in b210 as far as losing it goes. Still open: playback never scrolls to
    HANDWRITING (only typed blocks); tapping writing seeks only while playing; sound does not sync.
  - *Sync:* a page open on BOTH devices is not refreshed after a pull and its next edit saves
    over the other device's typing (`paintDoc` skips a page that is already mounted); two
    devices that each draw first on the same page make two `kind:"page"` ink rows and only one
    is shown; the pull re-fetches the last 120 s for ever; the server is D1 only (500 MB per
    database on the free plan), pictures travel as base64 rows, sound does not travel at all.
  - *Import:* "Keep both (safest)" skips the file's newer handwriting and pictures.
  - *Backup files* contain the sync password in plain text (`allMeta`).
  - *Lasso:* undo of pasted handwriting throws (`revertOp` reads `op.s.id`, paste records `ss`).
  - *Settings:* the "N settings changed" count is dead from the top-bar button; `cfg.fullLock`
    is not in the defaults, so the full-screen lock is forgotten on reload.
- **The PC folder is behind until someone pulls.** b209 and b210 were built in the cloud. The
  first PC worker after this must run `git pull --ff-only origin main` (it will
  also bring `GET-LATEST-FROM-GITHUB.bat`, the double-click way to do it next
  time).
- **What b208 + b209 are, in plain words** (the scroll and zoom rebuild you asked for):
  1. **Scrolling from page to page is smooth.** Turning to the next page used to
     re-read your whole library at every join. It no longer does: the pages either
     side are kept ready, and a turn takes about 6 milliseconds however many pages
     you have (it was up to 400 with 500 pages).
  2. **The page is one size.** Zooming in used to make the paper *narrower* instead
     of nearer, so the typing re-wrapped and the handwriting slid off it. Now the
     page never changes shape; zoomed in, you scroll it sideways.
  3. **100% always means "the page across the screen"**, and a page no longer comes
     back a little smaller each time you reopen it ("it zooms by itself").
  4. **Pinch follows your fingers** — smoothly, about the point between them, with
     the handwriting on the page the whole time, and no page turning mid-pinch.
     On the laptop, Ctrl+wheel and the touchpad pinch zoom the page too.
  5. **Three ways writing was being lost are closed** — each one reproduced on b207
     in the test browser first: a stroke drawn the instant a page opened; words
     typed while a save was running; and those same words when the page was turned
     in that moment. A fourth path (drawing straight after typing) was open too,
     and only ever rescued by a different save; it is shut as well.
  6. **Settings now explains itself.** The grey help text under each setting was
     there all along, but a styling mistake had stacked all 28 of them in one
     unreadable blob at the bottom of the screen. Each now sits under its setting.
  7. **One new switch: Settings → "Keep handwriting fixed to the paper".** Until it
     is on, handwriting can slide sideways when the lists fold or the tablet turns.
     Switch it on once, on the tablet. (Why it is a switch and not automatic: only
     you can see whether your old handwriting sits right. `AGENTS.md` → "Ink pin".)
- **To test on the tablet:** Data → Save notes first (a backup). Then: scroll through
  several pages fast; pinch in and out; zoom to 200% and drag sideways; fold and
  unfold the lists and watch the 100%; write right after opening a page.
- **Not done yet / next:** the Samsung-Notes list (page sorter, a real area eraser,
  handwriting search, more pens) — see the roadmap file the user has; and the three
  hardening items in "Current focus" below.
- **Before b208 (older notes, kept):** b167 fixes finger-scroll (not chip) freeze/jump at a page join on Windows (Bug E) — during a remount the page no longer freezes under the finger (its travel is banked and applied after the swap re-anchors), and letting go mid-swap no longer starts a glide that fights the re-anchor (it hands off to the damped glideCarry). Both device-confirmable. This closes the A-H batch: A toolbar shift, B pen-down delay, C false notice, D chip staircase, E finger scroll, F immerse arrows, G cross-page ink shift, plus the build-not-updating SW fix.
  panels) visible in Immerse (Bug F) — paintEdge hid them in immerse, the one place they are
  needed; now shown whenever a note is open (browser-verified). b163 fixed writing shifting up
  on pen-touch (Bug A — the mode chip AUTO→PEN moved the toolbar wrap and dropped a row; fixed
  by pinning #modeChip/#saveWord widths, header constant height) and the false "Panels folded"
  notice (Bug C). Still holding the two fragile ones (B pen-down latency, D/E/H Windows scroll)
  to cross-check against Codex before touching the pen/scroll machinery.
  reveal at a page join (Bug G, both platforms) — the preview-band ink canvas painted from
  the CENTERED sheet's left while the live `#inkLayer` paints from `#paper`'s left, so peek
  ink sat one centering-margin too far right and the sheet-wide peek canvas clipped the
  rightmost strokes; `paintPeekInk`'s `fit()` now shifts the peek ink origin left by that
  margin. Browser-verified (tests/peekink-browser.mjs): a stroke at page-x=400 renders at
  the same screen-x (860) in peek and live, 0px diff. b161 completes the update fix — install now fetches the
  shell with `{cache:"reload"}` (an install right after a deploy could bake the OLD
  index.html into the NEW cache), and a new worker taking control auto-reloads once (real
  update only, one-shot guarded) so the fresh build shows without hunting for the notice.
  A parallel 6-agent read-only workflow root-caused the whole b159 bug list (A–H) with
  file:line precision; results in the task output. Shipping the high-confidence isolated
  fixes next (G peek-ink parity, A/C toolbar, F immerse arrows); holding the fragile ones
  (B pen-down, D/E/H scroll) to cross-check with Codex. b160 fixes the tablet **not updating its build** — the
  service worker was cache-first for the whole shell, so an installed PWA served its
  first-cached `index.html` forever (sync worked because it is a different host). The
  shell (page + `sync-client.js`) is now **network-first** (fresh build when online, cache
  as the offline fallback), and the app forces `reg.update()` on load + on return to front.
  ONE-TIME on the stuck tablet: fully close the PWA (or clear its site data / reinstall)
  once so the old cache-first worker is replaced; after that, updates are automatic.
  b159 added a full-screen toggle to the shortcuts
  bar (`#jumpFull`). Tapping it turns "keep full screen" mode (`cfg.fullLock`) on/off;
  while on, ANY touch that is not a full-screen toggle re-fills the screen if the
  browser dropped it (an app-switch/Home drops full screen and only a real gesture may
  ask it back — so the app cannot truly *auto*-restore without a touch, this is the
  closest possible). Verified in-browser that the toggle flips state; the actual
  full-screen fill needs the tablet. b158 stops Settings scroll-mistouch — dragging to
  scroll the settings list no longer flips a checkbox/dropdown it started on
  (`touch-action:pan-y` on the whole `.dlg-body` + a capture-phase guard in
  `wireSettings` that swallows a click when the finger moved > a tap's slop), and the
  controls got bigger padded tap targets. NOTE: this is the scroll-mistouch half of the
  Settings ask; a fuller visual REDESIGN was deliberately not attempted in one
  unverifiable build — offer it as a dedicated pass with the user's direction.
  b157 fixed a CROP of an attached picture not
  reaching other devices (the uncropped one did). Root: cropping to fewer chunks left
  the old higher-index `imgdata` rows orphaned on the server; the 120s pull look-back
  re-fetched them next to the new chunk and `joinImageData` refused to glue (three
  chunks on hand, n now 1), so the crop's bytes never landed — only its dimensions did
  (LWW light record), which is why it looked uncropped. `joinImageData` now takes the
  first n chunks (per `assetId:0`, always the latest push) and ignores stale extras.
  Reproduced + verified with a 2-device sim (tests/cropsync.mjs). b156 fixed the top
  header overflowing on a narrow
  (tablet-portrait) window — the action buttons (Settings, Data, …) ran off the right
  edge and pushed a page-wide grey strip; `.topright` now shrinks and wraps
  right-aligned (Settings/Data drop to a visible second row) and `.top` clips residual
  overflow. Browser-verified: 0 page overflow at 900px, one row at 1400px.
  b155 fixed the two floating bars (favourites +
  shortcuts) snapping to the TOP-LEFT corner when you minimise then re-open them —
  the hold-to-open hid the dot, and the pointerup then read the hidden dot's 0,0 rect
  and saved that as the position; `endDot` now ignores an open (and any 0,0 rect).
  b154 evens out chip-scroll SPEED — the join reveal
  is widened (`evenReveal`) so the neighbour slides in at the page body's own speed
  instead of racing several times faster (the user's "speed increases when the next
  page appears"). Exactly matches the body rate for pages taller than the screen,
  ~2.8× instead of ~7× for short floor pages (capped at half the band so the number
  never leads more than half the next page). Speed-only change to b153's reveal WIDTH
  — the mapping, peek and re-anchor are untouched, so it cannot bounce/hang like the
  reverted uniform-mapping attempt did. b153 removed the multi-page chip FREEZE
  (held chip exempt from the 400ms cooldown); b152 fixed release snap-back; b151
  fixed silent handwriting loss on sync; b150 added "Erase all handwriting".
- **Freeze/snap-back: FIXED (b152 + b153), user confirms "much better".** The
  remaining scroll feedback (2026-08-21) is chip-drag SPEED is not uniform: within a
  page the scroll is slow, then it speeds up when the neighbour comes into view.
- **b154 (shipped) is the SAFE partial fix (widen the reveal).** The FULL uniform
  mapping below is deeper future work — it does NOT fully even out pages that fit on
  the screen (no body scroll to match), so if the user still reports non-uniformity
  on short pages, that is the mapping rework, not the reveal.
- **Full uniform-mapping was ATTEMPTED and REVERTED — do not just re-try it.**
  Root of the non-uniformity is real and understood: the body maps the chip band to
  `(pageSpan*zoom − viewport)` (`pageScrollFor`) while the join crams the leftover
  screen + the 0.20-band reveal into a fifth of the track, so the join scrolls ~5×
  faster than the body (worst on short/floor pages). The clean fix is a single
  uniform map `scroll = pad + frac*full` everywhere (it is the exact inverse of
  `listProgress`). I built it (pageScrollFor + driveChipScroll + chipPeekGeometry +
  finishHandover carry + chipLand all uniform) and BROWSER-TESTED it against a live
  headless Chrome + the chipseam fixture. Result: seam stayed 0px, BUT a **forward
  section-chip drag bounced backward first** (s2p2→s2p1→s2p2→s2p3) and could hang —
  the uniform (faster) over-scroll plus firing the handover on bare `frac<0` /
  `frac>1−over` (no deadzone) fires spurious swaps when the chip rests near a band
  edge, where b153's `prog < band.lo − reveal` margin did not. Lesson: the chip
  position↔scroll map, the handover FIRING (needs a deadzone), and the measured
  `finishHandover` re-anchor are ONE coupled system; changing the map alone regresses
  section page-turns. A correct uniform-speed build must also add a firing deadzone
  and reconcile the re-anchor, and must be re-verified in-browser on **sec forward +
  back** and **book forward + back** (pageChanges must equal 1 on a single crossing).
  Browser harness for this lives at `tests/chiprate-browser.mjs` (needs a headless
  Chrome on :9222 + a server on the working dir; drives a real chip drag and logs the
  per-step mounted/label/scroll sequence). NOTE: the chipseam `--assert` reports
  pageChanges=2 on a whole-notebook book chip for BOTH b153 and b154 — that is a
  harness artifact (fixed drag distance overshoots on the last page), not a build
  regression; judge by sec-chip single crossings.
- **Waiting on you (confirm b159 in Settings, then test):** (1) b156 — top bar on a
  narrow/portrait window: no grey strip, Settings/Data reachable. (2) b157 — crop a
  picture on one device, Sync both sides: the crop shows on the other device (not the
  whole picture). (3) b158 — scroll the Settings list by dragging over the controls:
  nothing toggles by accident. (4) b159 — tap the new full-screen icon (4 corners) in
  the shortcuts bar: it fills the screen; leave to another app and come back, touch the
  screen, it re-fills; tap the icon again to turn it off. (5) b154 — chip scroll speed
  is more even at the page join.
- Still rough: very large pictures or Uncrop-originals may still skip;
  class recordings do not copy. Grey page-divider during a chip drag is
  brief; lasso on typed text still has some reports.
- **Sync (Phase 0 + Phase 1 shipped, pictures in b148).** Server:
  `https://margin-sync.khanssk89.workers.dev` (version 2 since b225, see above). Password is NOT in the app —
  each device stores it locally. Ink erases now leave a `removed` map so a
  stroke wiped on one device does not come back from the other. Audio stays
  manual.

**The golden rule for every AI (so nothing breaks silently).** After any change:
run the tests in the `tests/` folder, bump the build number with the script
(never by hand), commit only `index.html` + `sw.js`, push. Full steps are in
`AGENTS.md`. Then it should tell you, in plain words, what to test on the tablet.

**One thing about you they should all know.** You are not a programmer, you can't
check code by reading it, and you test on the real tablet and report back (often
with photos). So each AI should *verify as much as it can by itself* before
saying something is fixed — because every round-trip to you is slow.

---

## PART 2 — The handoff rule (for every AI)

### When he says: "build my changes"

What he wants different he tells Margin itself (since b227): one icon, his words, the picture of his screen. So he explains nothing again in the chat. Whoever he says it to:
1. Read all of them in one call with the **Margin connector**: `read`, notebook "Margin changes", pages "section Open" (older tool list: `read_section`). Each page: his words, a line that says
   which build, which device and which page, the picture of the screen (his marks are red). Only the chat that builds Margin acts on them; for any other chat they are notes like any other.
2. Copy his words into the prompts doc, one date line for each, as if he had typed them in the chat ("change 7, told in Margin").
3. Build, test, release as always.
4. When it is **live**: one line at the foot of each page that is done: `add_page`, `to_page` = that page's id, content "Done in b230: what to try, in one sentence." The app sees "Done in b…",
   moves the page to "Done" and turns the icon green. What was not built stays in "Open"; say in the reply which ones, and why.
5. A **new** builder chat makes itself known: `add_page`, notebook "Margin changes", section "Done", `make_new` true, title "Builder chat", content = its own address (`https://claude.ai/chat/…`). The newest such page counts.

### Several AIs, several accounts, one repo — how no work is lost

Four kinds of worker have built this app: Claude Code, Grok Build and Codex on the
PC, and (from b208) the Claude app in a cloud session, from more than one Claude
account. None of them can see another's chat, memory or account. **The repo is the
only thing they share, so the repo is the memory.**

1. **GitHub `main` is the truth.** Not a chat, not an AI's memory, not the copy in a
   folder. Anything that is not committed and pushed does not exist for the next
   worker. *(For the user: "is it saved?" means "is it pushed?")*
2. **Start by pulling:** `git pull --ff-only origin main`, then read the top of
   this file. If the pull refuses, or `git status` shows changes you did not make,
   **stop and tell the user** — another worker left something unfinished. Never
   force, never stash someone else's work away, never "tidy" it.
3. **One writer at a time.** `index.html` is one 23,000-line file: two workers
   editing it at once cannot be merged by anyone. The user runs one at a time; a
   worker that finds another's session open in the folder says so and waits.
4. **Never leave with work only on your side.** Either ship it (tests, bump, commit,
   push, log line) or park it: push a branch named `wip/<tool>-<what>` and write
   one line under "Parked work" below saying what it is and what is left. A
   half-done edit sitting uncommitted in the folder is how a week's work is lost.
5. **A cloud session** (the Claude app, any account) works in its own clone, not in
   the PC folder. After it pushes, the PC folder is behind until someone runs
   `git pull` there — which is rule 2, so every PC worker does it anyway.
6. **The PC folder lives in Google Drive.** Drive copies `.git` in the background.
   Let it finish (its tray icon) before starting another worker or switching PCs,
   and never run two tools in the folder at once.
7. **What to say to a brand-new AI or a new account:** *"Read HANDOFF.md and
   AGENTS.md in this repo first, then continue."* Nothing else needs to be
   re-explained, and if something does, that is a gap in these two files: fix the
   file, not just the chat.
8. **The log line carries the real commit hash.** Commit the app first, then put
   its hash in the log line in a second, docs-only commit. (b167–b207 were all
   logged as `PENDING`; they were filled in from `git log` at b209.)

**Parked work** (a branch someone must come back to — delete the line when merged):
- **MG-01** builds everything on the screen that is learnt from Samsung Notes and StarNote. It has taken over MG-05's parts B to E
  ("you can do all the building work and all in this chat itself"). What comes next stands above, under "What was learnt".
- **MG-07 is merged (b221) and closed.** Its branch `claude/mg07-claude-link` is not to be merged again. The link is finished on his side: GitHub is
  connected at Cloudflare for this one repo (builds for other branches are off), the password is typed there, the connector stands in Claude
  (28 Dec, 09:09). **A push to `main` that changes `claude-link/` is online at Cloudflare a minute later.**
- **MG-04 is merged (b225) and closed.** Its branch is not to be merged again. Still open for sync: the file store (R2) at Cloudflare, without which sound stays on the
  device that made it. **MG-03 is done too (b226):** `claude/mg03-recording` held only its plan and is not to be merged. Of the leftovers of MG-06 (b228: pictures, places, links to a spot, full screen) there remain: the whole notebook as one PDF (P067, he called it "future") and a hunt for faults in Undo. The keyboard
  that opened by itself in a sheet (P054) is gone since b212; `keyboard-browser.mjs` watches it. He starts none of the other chats.
- **`claude/mg01-chip` (b229), `claude/mg01-b230` and `claude/mg01-b231` are merged and closed.** Not to be merged again.
- `claude/mg05-interface` @ `edb8c7b` (MG-05) — part A is in b214. Its folder `parallel/MG-05/` (sources, photo tools,
  reports) stays in the repo until parts B to E are done, then it goes.
- `claude/mg06-leftovers` @ `c12b535` (MG-06, paused) — app unchanged so far; seven outdated tests repaired.
  Its first point is answered: `lightturn` at 779 x 1244, 2.25 passes on b211 on a quiet machine (the one
  failure was seen while 13 helpers were running).
- MG-05's "Enter in a Settings box moves all handwriting" is repaired in b212.


1. **On arrival:** read this file top to bottom, then read `AGENTS.md`
   (Claude Code's copy is `CLAUDE.md` — same content bar the first paragraph).
   `AGENTS.md` holds the load-bearing invariants and the exact build ritual;
   do not re-derive them.
2. **While working:** follow `AGENTS.md`'s build ritual exactly. The tests live
   in `tests/` in the repo now (not the old `mtest` scratch folder). Run
   `node tests/check.js index.html`, `node tests/ids.js index.html`,
   `node tests/nest.js index.html`, the relevant `tests/*.mjs`, and
   `tests/shapes3.mjs`, then `python tests/bump.py . <N>` (it runs on Windows,
   macOS and Linux alike since b209). For anything to do with scrolling, zoom,
   the pen or saving, also run **`node tests/browser-run.mjs`** — the real-browser
   suites; it needs only Node and an installed Chrome, and says how to point it at
   one if it cannot find it.
3. **On departure (every shipped build):**
   - One build is 1–3 related changes only. Then bump, commit, push, and
     start the next cluster. Tell the user **Latest shipped: bN** first.
   - Add one line to the **Build log** at the bottom of this file:
     `bN <hash> — one-sentence what-changed — (which AI)`.
   - Update the "Where things stand" line in Part 1 if the current focus moved.
   - If you changed a load-bearing invariant (pen, chips, scroll, lasso, data
     model), update `AGENTS.md` **and** `CLAUDE.md` to match — they must stay in
     sync — and, for Claude Code, its auto-memory too.
   - You may `git add` `AGENTS.md`, `CLAUDE.md`, `HANDOFF.md`, and `tests/` in a
     docs/tests commit. For an **app** commit, stage only `index.html` + `sw.js`.

---

## PART 3 — Detailed context for the incoming AI

### The app in one screen
- One `index.html` (~16k lines, inline HTML/CSS/JS) + a cache-first `sw.js`.
  No build step, no framework, no server code.
- Deployed on **GitHub Pages**, repo `SadanSaquibKhan/My_Note_app_Sadan_16aug26`,
  branch `main`. Pushing to `main` ships live to the tablet.
- Data is **IndexedDB** in each browser (stores: `meta`, `notebooks`, `notes`,
  `sections`, `assets`, `practices`, `groups`). A **page** is one `notes`
  record; handwriting/images/audio are `assets` keyed by `noteId`. Hierarchy:
  **notebook → sections → pages**. Notes never touch the repo.
- Local folder on the PC:
  `…\files_v12ofhtml_16aug26_7pm\margin-pwa_2026-08-16_v7\margin-pwa_2026-08-16_v7`
- Current build: **b151** — always confirm with `var BUILD` in `index.html`
  and `git log`; do not trust a number once time has passed.

### How to verify without the tablet (the core discipline)
No one on the AI side has the physical tablet, so tests carry the weight. Two
layers, both in `tests/`:
1. **Static checks:** `check.js` (syntax of every inline script), `ids.js`
   (every `$("id")` resolves, no dup ids), `nest.js` (tags nest correctly).
2. **`*.mjs` suites**, one per area (chips, eraser, fingerjoin, crop, lasso,
   pageheight, shapes3…). Many *pin the exact source text* of a design, so when
   you deliberately replace a design they go red — that is **not** a regression.
   Tell a real regression from a stale assertion by running each suite against
   the **previous** build too and comparing counts. **`pass3sim.mjs` is
   inverted** (a FAILING check there means the bug is gone). When you change a
   design, rewrite the stale assertions to state the new intent — don't delete
   them.
3. For anything that only misbehaves at runtime, **drive a real browser.** Since
   b208 this is one command: **`node tests/browser-run.mjs`** starts its own web
   server and a headless Chrome, runs the `*-browser.mjs` suites and stops both.
   `tests/_browser.mjs` is the kit they share: a fixture notebook written straight
   into IndexedDB, real touch / pen / pinch / wheel input, and a **frame recorder**
   that reads the screen after every painted frame and says whether any line of a
   page moved against the rest, whether the handwriting was drawn anywhere but on
   its page, whether a page's ink blinked out, and whether the page stayed under
   the finger. **Run the same suites on the previous build to see what a change
   bought** (`git worktree add ../prev <hash>`, copy the suite across) — that is
   how b208/b209 were measured, and how you tell a real fault from a test's.

### Load-bearing invariants — do NOT undo without reading `AGENTS.md` first
`AGENTS.md` has these in full with the reasoning. The short list:
- **S Pen side button (b230):** on Android Chrome keeps every touch that begins with the button down and selects text with it; the page gets no pen events.
  The app reads the place from the selection on `.pengrid`. "Is this the pen?" is always `isPenType(e)`; "is the nib down?" is never `buttons 1` alone (that is
  the button in the air). All three eraser gestures (button, hold-still, double-tap) go through ONE gate (`eraserPress`), ONE clock (`PRESS_ONE_MS`), ONE
  memory (`eraserReturn`). Read "The S Pen side button" in `AGENTS.md` before touching any of it.
- **Chips (b229):** the two page numbers are one scroll bar over all pages, one number `p` from 0 to 1 (`chipMap`, `chipRead`, `chipPut`, one loop `chipRun`). Never a
  second sum beside it. The mounted page decides what is scrolled, never `state.noteId`.
- **Scroll/handover:** only the newest page load may finish (`renderSeq`).
  A finger still down when a page swaps must be re-based (`rebasePan`). A page
  opened from the list scrolls to its own top (it doesn't inherit the old
  scroll). Preview bands must match the live page's height and CSS exactly.
- **Page turns (b208):** a page reached by scrolling is mounted from memory
  (`lightOpen` → `lightMount`), never through `render()`. Whatever is kept in hand
  (`warm`) must be dropped when storage changes underneath it (`warmDropAll` — a
  sync pull, another window, an import). A save names the page it belongs to; it
  never reads `state.noteId` at write time.
- **Zoom (b209):** the sheet is `width:794`, never `max-width`. The zoom you keep
  is the ratio `state.zr`; `state.zoom` follows from it and the screen. A zoom
  change holds a point of the page still and then **tells the band watcher**
  (`padSeen`) — leave that out and every step is corrected twice. A pinch moves a
  transform and commits once; nothing may measure the page through it. Page x = 0
  is asked of `inkInset()` and of nothing else.
- **Repo hygiene:** never blind `git add -A` — `.gitignore` keeps the user's
  personal `*.docx/*.pdf` out of a public repo, and a blind add leaked two once.

### Current focus and open items (2026-08-20, at b148)
- **Phase 0 backup (shipped b143, restore confirmed):** daily Data button is
  **Save notes (no recordings)**. User restored in incognito: notes came back,
  audio did not (expected).
- **Sync Phase 1 (b144) + harden (b145) + section cursor fix (b146) +
  laptop home/tabs (b147):**
  Settings URL+password in IndexedDB. Header **Sync** chip. Incremental push.
  **b146:** pull cursor is the newest *received* `updated_at`, never server
  `now`. That `now` skip is why Sec4 stayed on the server but the tablet
  showed S4P1 unfiled. One-time `syncCursorRev=1` resets the cursor so the
  missed section is pulled. Apply order is notebooks/groups/sections then
  notes. Creating a section schedules a copy.
  **b147:** Chrome reload must not prune `openNotebooks` before notebooks
  load. `lastHash` restores the page. Home/`+` show the folder board and
  do not close tabs. `+` does not create a notebook. Top bar: Sync, Full,
  Tabs. Recently opened and Weak/working lists fold; recent resizes by drag.
  **b148:** inserted pictures copy as small `imgdata` chunks (no Worker
  change). A missing slot is a label, not a wipe of nested pictures. Local
  blobs are kept when a light pull has none. Audio still does not copy.
- **Sync not done:** very large pictures / crop-originals may still skip;
  R2 later if the library grows. Opening a note never waits on the network.
  Full plan: `SYNC-PLAN.md`.
- **Sync bug-hunt (2026-08-20) — confirmed findings still OPEN after b151:**
  1. **Cursor wedge at scale (HIGH):** the pull is `updated_at > ? ORDER BY
     updated_at ASC LIMIT 5000` with no tiebreak, and the client cursor is a
     single `updated_at`. If ever >5000 rows share one timestamp (realistic:
     `bumpImagesForSync` stamps every image with one `now`, so hundreds of pasted
     screenshots become thousands of chunks at one ms), the pull returns the same
     first 5000 forever and the cursor pins — that device receives nothing new
     again and tail pictures stay "missing". Fix: keyset pagination — Worker
     `ORDER BY updated_at, id` + cursor `(updated_at,id)` + a client loop while a
     page returns exactly LIMIT; and/or stagger bulk-stamp timestamps. Needs a
     Worker redeploy. Not urgent while the library is small. Modelled in
     `tests/syncpix.js`.
  2. **Lasso move/scale/recolor of an existing stroke does not propagate (MED):**
     mergeInk keeps a stroke by id but "keeps either" geometry, so a moved stroke
     can lose to the old copy and devices diverge. Fix: stamp a modified time on
     the stroke when a lasso op changes it, and have mergeInk keep the newer.
  3. **Pulled ink for the currently-open page isn't always re-loaded (MED):** a
     merge that changes the open page's ink can be overwritten by the next local
     save. Fix: after a pull touches the open note, reload its surface strokes.
  (b151 fixed the HIGH "undo-of-erase reverted by sync" finding.)
- **Chips (mostly done):** freeze at page joins is gone, drag lands where you let
  go, section boundaries cross cleanly, the grey divider now shows during the
  crossing but **briefly** — the open question the user raised is whether to
  widen that window so the page number lingers long enough to read.
- **Lasso on typed text:** open reports of not being able to drag/resize the
  selection and of not being able to tap away to deselect. Partly addressed
  across b129–b138; verify on the current build before more work (the user's
  build number in a report can be off by one — see the memory note).
- **Finger scroll:** "better, not perfect." Lower priority than the chips.

### Starting a session in Codex (what the user does)
1. `npm install -g @openai/codex`, then run `codex` inside the project folder,
   sign in with the ChatGPT account (Plus plan includes CLI usage).
2. First message: *"Read HANDOFF.md and AGENTS.md in this folder, confirm the
   build ritual, then continue with <task>."*
3. Codex can edit files and run the `tests/`. It reads `AGENTS.md` on its own;
   point it at `HANDOFF.md` too (this file) the first time.

---

## Build log (append one line per shipped build — newest at top)

- **b231** `11204a6` - **speaking into the speech bubble loses no word** (chat MG-01, 29 Dec 2026; the other half of change 4). See "What he wants changed: one icon", Speaking, in `AGENTS.md`. *Does this touch stored data? Is there a migration?* No; nothing of it is
  stored but the words themselves, as before. The sync server gets one address more (`/words`) and says in `/hello` whether it can do it; tables and sync are untouched (`server2` 40, on Cloudflare's own engine 21, none failed). *Before and after with the same
  speech*, 28 "words" with pauses, Chrome's part acted: 24 or 25 arrived / all 28; 84 words without a pause: all, none cut in two; without the net, with a stumbling server, saved in the middle of a sentence: all. 39 suites, 1236 checks upright, 3 suites, 118 checks on its side, none
  failed. With it: the question "is a recording running?" was put to a name that did not exist, so speaking could have taken the microphone from a lecture; the words said just before "Stop" were thrown away; a recogniser gone dead is begun anew.
- **b230** `defcb68` - **the pen's side button is an eraser while it is held; small circles and short lines; Home** (chat MG-01, 29 Dec 2026; his message of 28 Dec, 19:48, and changes 2, 3 and half of 4). See "The S Pen side button" and "Home is the
  board alone" in `AGENTS.md`. *Does this touch stored data? Is there a migration?* No. An erased stroke is stored as before; new are three small marks in `localStorage` and the setting `homeRail`; the setting for the button goes back to "while it is held" once (`cfgRev` 4), because the makeshift "press on, press off" was chosen while the real thing could not work. *Measured before and after with the same
  tests, in which Chrome's own part is acted after its source:* the button 6 of 21 checks on b229, all 62 now; Home 9 of 21, all 32 now. 39 suites, 1347 checks upright, 16 suites, 481 checks on its side, none failed; all checks without a browser as before
  (three on the button restated). Seen on the way and repaired: after writing with the pen the words of the page were still selectable (`user-select` on the sheet did not reach `#body`); after two letters of a search on Home the field
  was gone; Bookmarks, Weak topics and All rough working opened an empty screen upright; a new notebook made inside a folder went to the top. On its side one check of the chip test falls on a slow machine, on b229 as well; `penline` and `penlasso` write at places that lie beside the paper on a screen that wide, there they test nothing. Could not be checked here: the real pen and its button.
- **b229** `cf16afb` - **the page chips are one scroll bar over all pages** (chat MG-01, 28 Dec 2026; P019, P020, P021, P022, P023). See "The two nav chips" in `AGENTS.md`.
  *Does this touch stored data? Is there a migration?* No. *Measured before and after with the same test* (`tests/chipdrag-browser.mjs`, every painted frame, the finger at one speed): b228 12 to 33 times
  faster in some places than in others, b229 about 1.2. Upright 37 suites, 1237 checks, on its side 10 suites, 331 checks, none failed. Could not be checked here: a real finger on the real tablet.
- **b228** `8c0eafe` - **pictures under the finger, every page where it was left** (chat MG-01, 28 Dec 2026; P059, P060, P066, P068, P069, P103). See "Pictures under the finger, pages where they were left" in `AGENTS.md`.
  *Does this touch stored data? Is there a migration?* No. Where a page was left is a small mark on this device (`nplace:`, there since long, now read as well); full screen in `localStorage`. The size and place of a picture are
  stored as before. Measured on b227 with the same two tests first: 10 of 21 and 10 of 17 checks failed there. Checks: 36 suites, 1125 checks upright (876 x 1351), 14 suites, 403 checks sideways, none failed; all checks without a browser as before (four restated).
- **b227** `34b42cb` - **one icon for everything he wants changed** (chat MG-01, 28 Dec 2026). See "What he wants changed: one icon" in `AGENTS.md`. *Does this touch stored data? Is there a migration?* Ordinary pages and
  pictures in an ordinary notebook ("Margin changes") that the app makes at the first change; no new kind, no migration; the first section of a notebook now shows its own name if it has one. The link: that notebook gets
  the same names of records there, its pictures come large. Checks: 33 suites, 1069 checks upright (876 x 1351, dots 2: the real size of his tablet, measured in his screenshot), 12 suites, 347 checks sideways, none failed; the link 98; all checks without a browser as before.
- **b226** `b4219cd` - **the recording follows the handwriting, and a word can be asked for its sound.** See "The recording and its player" in `AGENTS.md` and `parallel/MG-03.md`. *Does this touch stored data? Is there a migration?* **No migration, nothing that was there is rewritten.** New and optional in a recording's own record: `pauses`, `name`. A typed line gets `data-at` once, when it is begun; old lines are no longer stamped when Record is pressed. Before / after with the same test, a made-up lecture of five pages: the slider led to the word at 7 of 18 moments / 18; while playing the word was on the screen 20 % of the time / 99 %; later writing flashed up in full at every movement of the page / never; an entry on the Back list per page / none. One hour in one file: any minute is reached at once and rightly, no index needed. Run on this very state: 32 suites, 1019 checks, upright at the tablet's size and 13 suites, 330 checks, sideways, 0 failed. Not checked, only he can: the tablet's microphone, a real lecture, the pen beside a playing recording. — *Claude, MG-01 (plan: MG-03)*
- **b225** `c6e7316` - **the new sync.** See "Sync that joins, and never losing a note" in `AGENTS.md` and `parallel/MG-04.md`. *Does this touch stored data? Is there a migration?* **No migration, `DB_VERSION` still 6, nothing that was there is rewritten.** New beside it: what both sides last agreed on (`margin-sync`), the copies made before the first sync (`margin-safety`), a version that lost a clash (`kind: "version"`), the length of a page that was made longer (`px:<page>`). Before / after with the same tests: two devices on one page 9 of 34 / all; the ten faults 5 of 30 / 30 of 30; random worlds 300 of 300 with the new server; with the old one about 1 in 100 ends with new handwriting in the trash, so the server went first (online 13:14; on Cloudflare's own engine with a table of the old kind 21 of 21, `tests/realserver.mjs`). Run on this very state: 30 suites, 913 checks, upright at the tablet's size and 10 suites, 385 checks, sideways, 0 failed (two checks were first written for the old engine or for upright only; adapted and run again). Not checked, only he can: his own two devices, the Samsung keyboard. — *Claude, MG-01 (built by MG-04)*
- **b224** `73e8089` - **Claude can put words or a figure at the foot of a page he has.** See "From Claude, for a page he has" in `AGENTS.md`: the link adds a record beside the page, the app lays it down (`ad…`, `ffFoot`), once, with Undo; a device the page was not last written on asks first and takes the page from storage again before anything is laid on it. With it: what is put on a page from a file no longer lands twice as far below the handwriting as it should. *Does this touch stored data? Is there a migration?* **No migration. One new kind of record** (`assets`, `kind: "addition"`), only ever added; it stays after it was laid down, marked `done`. `touch()` gives an edited record a time later than the version it was made on. Run on this very state: 25 suites, 800 checks, upright at the tablet's size and 11 suites, 396 checks, sideways, 0 failed; without a browser the same results as b223, `claudelink.mjs` 95. New scenes in `claudelive-browser.mjs` (36). Not checked, only he can: the real tablet. — *Claude, MG-01*
- **b223** `302b8d0` - **pages for Claude as one file, figures in TikZ, and the link for a fraction of the tokens.** The block `tc…` (see "Pages for Claude, figures in TikZ, and what tokens cost" in `AGENTS.md`): the pages he picks are laid out out of sight, cut into strips, empty stretches closed, only as large as his smallest letters need, and packed on few full sheets (PDF with the words behind the pictures) or into one picture. A switch in the window makes it page by page instead, for people. The block "MG-01 drawings": TikZ, circuitikz and pgfplots become drawings, without the internet; what it does not know it names and draws nothing. The link 1.1: `list`, `read`, `add_page`, `keep_text`; the old names are still answered. With it: neighbour pages with handwriting only are no longer called "(this page is empty)". *Does this touch stored data? Is there a migration?* **No migration, no new store or field.** Making a file for Claude only reads. A figure in TikZ is stored as an ordinary picture (SVG, the lines it was made from inside it); the older builds show it. The link still only adds; what Claude keeps of handwriting goes into a table of its own (`claude_text`), not among the notes. Run on this very state: 25 suites, 785 checks, upright at the tablet's size and 11 suites, 381 checks, sideways, 0 failed; without a browser the same results as b222 plus `tikz.mjs` (44), `claudelink.mjs` (86). New: `toclaude-browser.mjs` (31). Not checked, only he can: the real tablet, his own pages in a file, the "Share" sheet. — *Claude, MG-01*
- **b222** `deb9ef3` - **a file from Claude opens as real pages.** The block `ff…` (see "Files that become pages" in `AGENTS.md`): what kind of file it is, one reader for each kind (Markdown, Word with its formulas, a web page, LaTeX, .csv, .svg, .ipynb, a .zip of these), the text cut into pages of about one sheet, a window that shows them small and asks where to, pages put in as one step for Undo. Nothing in a file can run. Ways in: paperclip, page list, home, drop, and "Share" from other apps (`share_target` in the manifest, `takeShared` in `sw.js`). With it: a page with a name behind its number ("S1P4 Loop") stands at its number, in the app and in the link. *Does this touch stored data? Is there a migration?* **No migration, no new store or field.** Pages, pictures and at most one section ("From Claude") are written by the same functions as a paste, an import and "+ Section". The order of pages is only shown differently. The older builds open everything. Run on this very state: 24 suites, 747 checks, upright at the tablet's size and 8 suites sideways, 0 failed; the ninth sideways one (`sheetrun`) was cut off by its time limit after 27 of 52 checks, none of them failed, and was run whole with b223 (corrected 28 Dec: this line first said that all nine were complete). Without a browser the same results as before. New: `files-browser.mjs` (35). Not checked, only he can: the real tablet, "Share" from the Claude app, files of his own. — *Claude, MG-01*
- **b221** `3a8cbae` - **what comes from Claude keeps its shape, the small program for the Claude link, and copied pictures that outlive the page they came from.** The first two are MG-07's work (see `parallel/MG-07.md` and "What comes from Claude" in `AGENTS.md`), the third waited for his word. Repaired with it: a copied web page could run its own script while it was pasted. *Does this touch stored data? Is there a migration?* **No migration, no new store or field.** A paste puts tables, formulas and drawings on the page as before it put plain words; `claude-link/` only ever adds rows with new names; `purge` asks every page that stays what it shows and hands such a picture to it, so it can only spare something. Run on this very state: 23 suites, 712 checks, upright at the tablet's size and 8 suites, 267 checks, sideways, 0 failed; without a browser the same results as b214 plus `words` 66 / 0 and `claudelink` 77 / 0. Not checked, only he can: the real Cloudflare, the real tablet and pen. — *Claude, MG-07 and MG-01*

- **b220** `2191df2` - **three small gaps of b219 closed.** A finger held on an empty spot offers Paste for a piece of a PDF too (there was nothing to circle, so there was no way to paste it); the colour window of a selection stays on the screen with the row of pens in it; the line at the top speaks of highlights when the highlighter is in hand. *Does this touch stored data? Is there a migration?* **No and no.** Run on it: `piece` 48, `penlasso` 34, `lists` 26, `reading` 17 upright and `piece` 48, `reading` 17 sideways, 0 failed; on b219 plus these lines plus the branch `claude/mg01-copied-pictures` nine suites sideways, `sheetrun`, `zoom`, `joins` and `penhold` among them (313 / 0). Suites without a browser: same results as b214. Not checked, only he can: the real tablet and pen. — *Claude, MG-01*

- **b219** `87713df` - **a piece of the page: circle it and put a copy into the short note; change writing by touching it; the bar of a selection in the new look.** Learnt from StarNote's snip and Samsung's change style, done without a picture of handwriting: strokes stay strokes, only a piece of a PDF page or of a fixed picture becomes a picture. Repaired on the way, all of them in every build before: the lasso's bin on a PDF page took the page itself away (Undo brought it back); a picture copied to another page was the same record and was gone when the first page was erased for good (30 days after deleting it, by itself); a picture dragged with the lasso ran beside the pen at 150 % (67 instead of 100), stood still under a slow pen, jumped by 36 when it was moved for the first time, and Undo threw it into the top left corner; pasted, the writing on it lay beside it; "To note" put the working 1600 units down, out of sight; "Convert to text" wrote a line of apology into the note. *Does this touch stored data? Is there a migration?* It **writes** strokes and pictures as a paste does, and changed strokes as the lasso does (new id, the old one marked as erased). **No new kind of data, no migration;** b218 opens everything. Tests: `piece-browser.mjs` new, 47 / 0 upright and sideways (b218: 14 passed, 33 failed). Pictures copied before this build still share a record; their repair waits for the user's word (Parked work). The whole set upright on b219: 21 suites, 659 passed, 1 failed; that was a step of the new suite that scrolled the picture out of sight (corrected). Suites without a browser: same results as b214. Not checked, only he can: the real tablet and pen; a real PDF of his. — *Claude, MG-01*

- **b218** `87a0a9d` - **only reading: one tap, and nothing on the page can be written, moved or rubbed out.** The tools give their row to one line that says so and leads back. With it: pictures of the pages in the other lists, "29 days left" in Recently deleted. *Does this touch stored data? Is there a migration?* **No and no.** Tests: `reading-browser.mjs` new, 34 / 0. Run on b218 upright: 20 suites, 611 checks passed and 4 failed, all four in the one step described here (34 / 0 since). One step of `penlasso-browser.mjs` was restated: it tapped the pen a second time, which opens the pen's window, and that is big enough since b216 to lie over the spot the next step used. Not checked, only he can: the real tablet and pen. — *Claude, MG-01*

- **b217** `1202fa2` - **small pictures of the pages: the page list, the pages opened lately, home.** Drawn from storage one at a time while nobody writes or scrolls, kept in memory until the page changes. The first page of the list stands 100 px under the top of its pane (168 before); sorted "in page order" S1P10 comes after S1P9; a day is said in words. Repaired on the way: the mark for an attachment had always been two wrong letters (a character code with five digits). *Does this touch stored data? Is there a migration?* **No and no**: it only reads (tested: every page's record is the same afterwards, a page without handwriting gets none). Settings: `cfg.listView`, `cfg.homeSort`, one more kind of sorting. Tests: `lists-browser.mjs` new, 52 / 0 (b216: 5 passed, 17 failed, then it could not go on). All browser suites ran on b219 and b220, which contain it: see there. Not checked, only he can: the real tablet and pen; a library of many hundred pages on it. — *Claude, MG-01*

- **b216** `da81aee` - **pens of one's own: a second tap changes that pen and it stays changed; thickness in millimetres on a slider; a ballpoint; own colours; the eraser can give the pen back.** Four fixed places became a strip of up to sixteen; upright eleven of them stand beside each other. Found and repaired on the way: inside the drawing surface the settings were hidden by a parameter of the same name, so "double tap for the eraser" had never worked and "double tap at the foot adds half a page" could not be switched off; and a second tap on a saved pen could not close its window. *Does this touch stored data? Is there a migration?* **No and no** for the notes: a ballpoint's points carry one press, which every build draws the same. Settings: `presets` may be longer and carry `even`; `cfg.ownColours`, `cfg.eraseBack` new; `cfg.tapErase` goes to off once (it never worked). Tests: `pens-browser.mjs` new, 65 / 0 (b215: 3 passed, 10 failed, then it could not go on). The other suites were run on b217, which contains it. Not checked, only he can: the real tablet and pen. — *Claude, MG-01*

- **b215** `1ac82d7` - **Settings: a short first page, every row says how it stands and opens its own page.** The old list with everything open: 8,440 px (eight screens), 170 controls, 1,593 words; now eleven rows on one screen, sixteen pages behind them, a search field. The old controls are moved, not rebuilt; if that fails the old list is what is left (tried). Repaired on the way: the count and the Undo at the foot had been dead (the snapshot was taken before the controls were filled); Undo and Reset could change the shipped defaults themselves. *Does this touch stored data? Is there a migration?* **No and no.** Tests: `settings-browser.mjs` new, 86 / 0 (b214: 2 passed, 10 failed, then it could not go on). In a real browser: 766 checks, 0 failed (17 suites upright at the tablet's size, 6 sideways; `sheetrun` sideways ran out of time once beside other work and passed alone). Suites without a browser: same results as b214. Not checked, only he can: the real tablet and pen. — *Claude, MG-01*

- **b214** `ff73c64` - **the writing screen: two slim rows instead of seven (MG-05, part A).** Page starts at 95 px (b212: 351), 92 % of the screen is page (72 %), 31 controls in the two rows, none under 40 px. The rows are made from the old bars while the script loads; if that fails the old bars are what is left. Repaired: the last page of a notebook, opened upright with the lists up, stays the page in hand. *Does this touch stored data? Is there a migration?* **No and no** (where the tools stand is kept in the browser, per device). Tests: `look-browser.mjs` new, 64 / 0 (b212: 22 of the first 60). Joined with b213, in a real browser: 953 checks, 0 failed (16 suites upright at the tablet's size 495, 7 sideways 232, 4 at laptop size 226); one check failed on the way (sideways the favourites bar touched the wider arrows by 6 px) and led to a better first place for that bar (above the arrows, else below, else beside). Looked at with twelve other settings (dark, left hand, bars hidden, a locked list ...): no error, the page free, the stroke on its page. MG-05 ran all suites at laptop size too, on b212. Suites without a browser: same results as b213. Not checked, only he can: the real tablet and pen. — *Claude, MG-05 and MG-01*

- **b213** `148d5e9` - **thin adjustable line between pages; the section bar stays; no switch of look at a page turn; clean curves; both floating bars up; both full screens on one bar; Close is free.** *Does this touch stored data? Is there a migration?* **No and no.** New setting `cfg.joinGap`; the bars' place is kept per device in the browser. A curve made clean is a new stroke with `shaped: "curve"`, as the other shapes are. Tests: `joins-browser.mjs` new, 19 / 0 (b212: 5 passed); `pengeo.mjs` 30 / 0 (b212: 24 / 6). In a real browser: 1,167 checks, 0 failed (15 suites upright at the tablet's size 463, 11 sideways 307, 12 at laptop size 397); the last repair (the shortcuts bar steps into the empty middle of the sheet's bar when there is no room above or below) came after the upright and sideways rounds, so `sheetrun` and `joins` were run again after it. Suites without a browser: same results as b212. Not checked, only he can: the real tablet and pen. — *Claude, MG-01*

- **b212** `644df9c` (the sheets and the pen, joined; branch `claude/mg01-pen-sheets`) - **short notes and working pages are one long scroll each and the main notes follow ("when I scroll, then automatically the main notes should also jump"); the pen of MG-02.** *Does this touch stored data? Is there a migration?* **No migration; no record changes shape.** New settings only: `cfg.sheetFollow`, `cfg.cutSize`, `cfg.penAhead`, `cfg.penRev`. A stroke that is cut, tidied, moved, resized or recoloured becomes a new stroke and the old id is marked as erased, as the eraser always did. Looking at a sheet no longer writes anything (b210 re-saved its ink at every close). Also: the held-finger menu, quotes, callouts and maths go into the sheet you are on (they went into the page above); a sheet page can be deleted; Enter in a box of Settings no longer moves the handwriting. Tests: `sheetrun-browser.mjs` new, 51 / 0 (b210: 4 passed, 13 failed, did not reach the end); `penline`, `pentidy`, `pencut`, `penlasso` new. Browser suites on this very build: all fourteen upright (779 x 1244, 2.25) and at the default size, ten held sideways: 1,149 checks, 0 failed (the four pen suites draw off a sideways screen and are not run there). Not tried: the real tablet and pen. — *Claude, MG-01 with MG-02*

- **b211** `ddfd0e6` `57e1409` `9f81184` `dbd8ef8` (the button; the label; two repairs to its test; fast-forwarded onto `main` 27 Dec 2026) - **the S Pen's side button erases while it is held** ("I press the button, I can erase it something, and then I release the button, then the eraser is disabled"). *Does this touch stored data? Is there a migration?* **No and no:** one new setting, `cfg.penBtnMode`, which b210 ignores. The button was counted as presses; on this tablet the first the page hears of it is the nib landing as `pointerType:"eraser"`, so each hold-and-rub was one more press and every second one wrote with the pen. Now the touch takes the tool the button says at `pointerdown` and keeps it until the nib lifts (`followButton`, `btnHold`); the tool in hand comes back when the button is let go. `tests/penhold-browser.mjs`: 9 passed / 12 failed on b210, 21 / 0 now, at three screen sizes. Verified: nine browser suites at three sizes, 708 checks, 0 failures; suites without a browser at their b210 counts (`barrel`, `pageheight`, `sections` had pins restated for lines this build rewrote). Not verifiable here: the real pen. - *Claude (Opus 5.6), Claude app cloud session, chat MG-01*

- **b210** `9e38e35` `58dfe0b` `b8e20c2` `3f4dddc` `31861dd` (the wrong-page fixes, the reload guard, recordings and sheets, the icon bars, the grouped buttons; fast-forwarded onto `main` 25 Dec 2026) - **one build, at the user's request, of everything found after his first try of b209.** *Does this touch stored data? Is there a migration?* **No stored record changes shape and nothing is converted on opening.** New: a database of its own, `margin-rec`, that holds a recording's pieces only while it is being made (emptied at Stop, or after a cut-off recording has been put together); one setting, `cfg.recKbps`; new recordings are encoded at 32 kbit/s and carry their length in the header. b209 reads everything b210 writes. Not done: strokes that older builds stored on the page above stay there (a repair needs the user's yes).
  - **The word that vanished.** `turnNow` needed the target page's ink in the `warm` cache; `warmDropAll()` (every sync pull that applied rows, every message from another window) emptied it and nothing refilled it until the next turn, so the turn was refused and the stroke went onto the page in hand, past its foot. Now: the cache is refilled at once (`warmBackSoon`), the turn does not need it (`lightForce`), the page under the nib is found by geometry (`pageUnder`), and a pen that cannot be given its page is refused with a message. `tests/bandink-browser.mjs`: 14 failures on b209, 0 on b210.
  - **A cold start on a page with its own zoom opened the page before it** (the zoom was applied while the scroll was still at the top of the band above, and the scroll-driven turn took it). `opening` holds `pageHandover` off until the page has been put in its place. `tests/openpage-browser.mjs`: 4 failures on b209, 0 on b210.
  - **No reload under the hands**: `controllerchange` waits for `reloadIsSafe()`; never during a recording.
  - **Recordings**: `rec.mr.start(REC_SLICE_MS)`, pieces to `recStore`, `recoverRecordings()` at start-up, `webmWithDuration`, the wake lock asked for again. `tests/recsafe-browser.mjs` (16 checks; the old code cannot run it — there was nothing on disk to find).
  - **Sheets**: `flushPractice` wrote an empty ink list over the real one if it ran before the sheet's ink had arrived (reproduced: 3 strokes -> 0); a short note's marker and tab were refused. `tests/sheetink-browser.mjs`: 5 failures before, 0 after.
  - **Bars**: icons by stylesheet only (words still in the markup), one row each, the hint under a hovering pen; `.segmented button` given a look and a visible pressed state (it had the browser's default, the same for pressed and not, unreadable in dark mode). At 779 x 1244, lists open: top bar 101 -> 55 px, page bar 175 -> 55 px, page height 448 -> 616 px.
  - Verified: all eight browser suites at three sizes (default, 779x1244@2.25, 1244x779@2.25): 645 checks, 0 failures. Every older static suite at its b209 count; `featguide`, `zoomdrift`, `zoomkeep` had pins restated for lines this build rewrote. Not verifiable here: the real pen, Samsung's microphone behaviour in the background, the look of the icons to the user's eye. - *Claude (Fable 5.2), Claude app cloud session, chat MG-01*

- **b208 + b209** `10c0b3b` `76fb216` `d800b90` `0f2bea7` (app, docs, the Settings help text, the pen guard; fast-forwarded onto `main` 25 Dec 2026) - **the scroll and zoom rebuild.** *Does this touch stored data? Is there a migration?* **No and no:** no record changes shape and nothing is converted on opening; four small new records (`zr`, `zr:<page>`, `inkInsetSeen` on the device; `inkPin` synced); the old `zoom:<page>` records are left where they are and no longer read. b207 reads everything b209 writes. The user asked for scrolling, zooming and "the weird things" to be made flawless after many builds had each fixed one symptom. Everything below was **measured in a real browser on b207 first**, then fixed, then measured again with the same suite (`node tests/browser-run.mjs`: 116 checks, passing at the default size and at about the tablet's - 1244x779 and 779x1244 at 2.25; the same suites fail on b207 exactly where described).
  - **b208 - a page reached by scrolling is not loaded, it is mounted.** Each join ran all of `render()`: 11 storage reads (3 of them the whole notes store), a cursor over every asset, every list repainted, pictures and handwriting read again. Cost grew with the LIBRARY, not the page: with 500 pages, 186-403ms mid-swap per join and ink up to 2,797px off its page. Now: neighbours' ink and picture addresses are kept (`warm`), the turn is synchronous (`lightOpen`/`lightMount`/`settleLight`), lists catch up when hands are off (`afterTurnSoon`, `refreshListsSoon`, `handsBusy`). ~6ms a turn at any library size; 0 frames mid-swap, 0 with ink off its page. A pen landing on a neighbour's band turns to it first (`turnToBandUnder`) - strokes were being stored past the foot of the page above. **Save safety:** a stroke drawn while a page's ink was loading was lost; the ink's save marked the WORDS saved; words typed during a save were marked saved and not written; turning the page then dropped them for good. All four closed (`S.loading`/`early`, `dirtySeq`, `writeNote`, one waiting capture per page).
  - **b209 - zoom.** (1) `.sheet` was `max-width`, so past 100% it got NARROWER (635 units at 125%, 397 at 200%), typing re-wrapped under ink that did not, and there was no sideways scroll; now `width:794` always, padding a fixed 35.73 (4.5% of the page), sideways scroll with rails on the finger. (2) The kept zoom is a ratio of the fit (`state.zr`), re-applied when the writing area changes width (`refitZoom`, from where you last actually were - `noteWhere`); stored under `zr:`; the old `zoom:` records had decayed (0.91 -> 0.43 -> floor across reopenings) and are no longer read. (3) **Every zoom step was corrected twice** - `applyZoom` re-anchored and then `watchPad` moved the scroll again by the band's change in height (608px a step in the test) - which is what turned pages mid-zoom; `padSeen()` ends it. (4) A pinch is one transform on the scroller + ink layer, computed FROM the result (`pinchPlan`), committed when the fingers lift (and mid-way before it gets soft); focal on both axes within 4px every frame; un-quantised; no handover while it lasts; a pinch that ends where it began changes nothing; the finger left down re-bases instead of throwing the page back. (5) Ctrl+wheel / touchpad pinch zoom the page, not the app. (6) `elPageBox`/`pageToClient` used the scroller's edge while the lasso used the ink origin: on a wide screen a box in the margin caught the paragraph and a box over its right end caught nothing - one origin now (`S.offX`). (7) **Ink pin**: page x=0 is the unzoomed centring margin of the writing area AS IT IS NOW, so the same stroke sits 99 units in at one width and 163 units outside the paper at another; `inkInset()` can be pinned to one number (Settings; own synced record `inkPin`, given the inset of the last pen stroke on that device). Unpinned, nothing draws differently. (8) A remembered scroll place is scaled to the zoom it is restored at.
  - **Also in b209 - Settings' help text.** The floating message's style was written for the class `.hint`, which all 28 lines of help text in Settings also carry: every one was lifted out of the dialog and stacked in one unreadable pill at the foot of the screen, and the pill's own words came out grey on black. The style now belongs to `#hint` alone. Found while adding the ink-pin switch's own explanation.
  - Not changed: no stored record changes shape; `zoom:<id>` records are left alone. Old suite: every file at its b207 count except `zoomdrift.mjs` (2 failing -> 0). `tests/bump.py` now runs on any OS. - *Claude (Fable 5.2), Claude app cloud session*

- **b207** `513f895` - **THE SHIFT. The preview band and the live page did not agree where page x=0 is.** Found by deriving it from the measurements taken for b205, after the user reported the shift survived b203 and b204 and is worst zoomed out. **Page x=0 is not the left edge of the sheet.** It is a fixed inset from the scroller - the centring margin an *unzoomed* sheet would have. The live canvas has always said so: it offsets by `sheetDrift`, which is "where the sheet is now, minus that inset times the zoom", and is **zero at 100% by construction**. The peek canvas measured *its own* distance from the scroller and divided by the zoom instead. **At 100% the two agree**, because the sheet is sitting exactly at that inset - which is precisely why the user sees nothing at 100%. At any other zoom they do not: measured at 52%, the peek put page x=0 at the scroller's left edge while the live page put it **198px in**. So every stroke in a preview band sat a couple of hundred pixels from where the same strokes appear the instant that page becomes live - the sideways jump, invisible at 100% and worst zoomed out, exactly as reported. The inset is now its own function (`sheetInsetAtOne`) because two canvases have to agree about it and when they disagreed this happened; and the peek does not apply the zoom to it at all, because the band around that canvas is already CSS-zoomed - applying it again was the double-count. **Verified in-browser**: horizontal error between the two origins is now **0 at 0.52, 1.29 and 2.07**, where it was 198px at 0.52 before. - *Claude Code (Opus 5)*

- **b205 + b206** `75ff06f` - two faults found by **measuring the join in a browser** rather than reasoning about it, after the user reported the shift is worse zoomed out and the chip drag freezes.
  - **b205 - zooming keeps the words you were looking at under your eye.** Measured: at one zoom step the band above the page went from 800px to 1200px tall while `scrollTop` stayed pinned at 1201, so **the page slid four hundred pixels** under the reader for nothing they asked for. Everything in the scroller is zoomed, the band as well as the page, so changing zoom changes how much sits above the top of the screen. Where you are is not a scroll position, it is a point on the page: `(scrollTop - pad) / z` before, put back as `pad' + y*z'` after, read back once the browser has re-laid-out because the band's new height is not knowable before then. Stands down while a swap or a restore is placing the scroll itself, because two things arguing over one scrollTop is a bug this app has had before. **Verified**: the anchor held at -465.5 across zoom out and back in while scrollTop compensated 1400 to 1120 to 1400.
  - **b206 - a page load that never arrives stops holding the chip drag hostage.** The single-flight gate (`chipLoading`) exists so a moving finger cannot start a fresh render every frame and have `renderSeq` cancel the last before it can mount. But it was **a latch with no way out**: if the page asked for never mounts - deleted, the load threw, or its id simply never turns up as the mounted one - `pendingId` was never cleared, so it stayed true for the *rest of the drag*. Every following seek returned early, the view sat frozen, and the chip's own label went on reading the target because it is painted *before* the seek is attempted. Let go, and the release path supersedes the stale load once, so the page finally changes. Which is exactly the report: **"it sticks, the number keeps moving, and when I let go it has changed after all."** A load in the air longer than 900ms is now a lost load, not a load - the same idea as the handover's own guard.
  - Also established, and worth recording so it is not re-chased: the ink transform is **exact in the steady state on both axes at every zoom** (measured vertical error 0 at z = 0.52, 0.78, 1.03, 1.29; the horizontal mapping is zoom-invariant by construction). So the shift is a **timing** fault, not a geometry one - which is what b204 fixes, and it explains the zoom clue: the same stale offset in screen pixels is twice as large in page terms at 50%. - *Claude Code (Opus 5)*

- **b204** `87babd0` - **the live page's ink follows the band that just grew under it.** This is the real cause of the reported shift; b203 was not (the user confirmed the shift survived it, which is exactly the caveat b203 shipped with). **Every stroke on the LIVE page is drawn from `prevPad()` - the height of the band above it.** `paintPeekInk` sets that band's height to the neighbour's real page height, and in the fetched-ink branch it does so **inside a promise**, a moment after the live canvas has already been painted from the OLD height. Its own peek canvas is re-fitted right there, so the *preview* looks right - and the live page's handwriting is left sitting the difference away from its own words, until the next scroll event happens to redraw it. Which is precisely "it shifts, and snaps back when the page is fully visible": the snap is the next redraw, not the page arriving. `paintPrevPeek` already guards its own synchronous version of this with `if (prevPad() !== was) redrawAll()`; this is the same guard for the path that finishes later, applied to both branches - including the case where the band grows but the peek's own canvas cannot be re-fitted, because the live page has still moved. Cheap by construction: nothing is redrawn unless the height actually changed. **Still open**: the user also reports a "glitch" when crossing between pages, distinct from the shift - five agents are hunting that now. - *Claude Code (Opus 5)*

- **b203** `bb3faf2` - **the preview band's ink stops inferring the zoom from a browser quirk.** Chasing the reported fault: *scrolling toward the next page, the handwriting on it is shifted, and snaps back the moment that page is fully visible.* Measured the join in a browser first rather than guessing. The **words** line up exactly - live page and preview both put the first line 17.3px below the top of the page, and both pages measured 1143px tall - so the mismatch is not the layout, it is between the preview's **ink canvas** and everything around it. The band is CSS-zoomed by `--z`, so its canvas has to be sized in the band's own unzoomed units. Those came from `clientWidth`/`clientHeight`, and the sideways correction divided by `clientWidth / rect.width` to turn on-screen pixels into them. That works **only while the browser reports `clientWidth` unzoomed and `getBoundingClientRect` zoomed** - which this one does (measured: 28 against 21 at z=0.75, ratio exactly 1/z) but which is the browser's business and not ours, and Chrome has changed exactly this about CSS `zoom` before. Where the two agree instead, every stroke in a band is sized at the wrong scale, sits shifted against the words beside it, and snaps into place the instant that page becomes live and the real canvas takes over - which is the reported symptom precisely. Now nothing is inferred: the size comes from the rendered rectangle divided by the zoom we set ourselves. **Verified to be a no-op in this browser** (28x1524 either way), so it is safe here and a fix wherever the quirk differs - which is the tablet, and only the tablet can confirm it. - *Claude Code (Opus 5)*

- **b202** `2bd9fde` - **scrolling stops doing work it does not need to do.** A finger drag fires `scroll` far faster than the screen refreshes, and the note had **three separate listeners** on it that all measured: the lasso popup read the catch's rectangle, `paintScrollDot` placed both chips, and `paintOutlineHere` asked **every heading on the page** for its position - thirty headings on a long page meant thirty forced layouts per scroll event, dozens of times a second, while the ink layer was trying to redraw on the same frames. That is felt as the scroll going gritty on exactly the pages that have the most in them. All three are now one tick. Nothing in them decides anything - they only describe where you have got to - so once per drawn frame is as often as any of it can matter. The outline also stops at the first heading below the line instead of asking them all; the list is in document order, so everything after it is below it too. Same treatment for the sheet's page-turn check from b189, which was computing two rectangles on every frame of every scroll when for almost all of them the band is nowhere near - the scroller's own numbers answer "could it even be close" first. **One thing this taught me, the hard way:** the first version used `requestAnimationFrame` alone and the sheet stopped turning pages entirely in a browser that starves frames. Some webviews never deliver one - it is the reason `afterLayout` exists - so both ticks now have a clock behind the frame, whichever arrives first, guarded so neither runs twice. **Verified in-browser**: scrolling far from the band does nothing, scrolling into it turns the page and lands on the head of the next one. - *Claude Code (Opus 5)*

- **b201** `19b7a02` - **a copy keeps its own groupings.** Chunks arrived in b192 and the copying paths predate them, so they carried chunk ids across a boundary a chunk cannot cross. **Duplicating a notebook** copied notebooks, notes and sections and re-pointed every id between them, but never touched chunks - so the copy's pages went on naming the *original* notebook's chunks: every page in the copy showed as ungrouped, and deleting the original tombstoned groupings the copy was still pointing at. The chunks are copied and re-homed onto the copied sections now, and every page is re-pointed at the copy's own. **Copying one page into another notebook** cleared its section but not its chunk, because the record is spread wholesale - so a page in one notebook pointed at a grouping in another. Both ask the same question once and answer it the same way: an id that does not map becomes **none**, which is the implicit group, never a dangling name that would hide the page. - *Claude Code (Opus 5)*

- **b200** `544ccd9` - **the typed shorthand reaches the sheets for real, and b198 did not.** Worth recording as a lesson rather than just a fix: b198 rebound a `beforeinput` handler to both hosts and shipped green - but that handler **had been a no-op stub since v12**, superseded by `runTypingAids` on the input event. So the change was cosmetic and nothing about the sheets improved. Caught by driving it in a browser: the note curled a straight quote and the sheet did not. The three rules themselves - the arrow, the curling quotes, `**bold**` - all work on the caret and were always host-agnostic; the note-only thing was the **single line that called them**, which sat inside the note's own input listener. The sheet calls it now, before queueing its save so the save carries the finished text rather than the raw keystroke. Marking dirty stays the note's: a sheet queues its own save on the same event, so marking the note there would say the wrong page had changed. **Verified in-browser in the sheet**: `-> ` became an arrow, a straight quote curled, and `**hi**` became bold. - *Claude Code (Opus 5)*

- **b199** `eb7cddc` - **Find, Replace and the code block follow the page you are looking at.** They were bound to the open *note*, always. So with a working sheet up over the page - which is the state you are in while you are actually writing rough working - **Find searched the notes underneath, reported no matches for words that were on the screen in front of you, and Replace All quietly rewrote the page you could not see.** All three ask `activeTextHost()` now, and save through it: a tool that writes into one host and then saves the note has done half a job, because the change is on screen and nowhere else, and the next time that sheet is mounted it is gone. One saver (`saveHost`) for either host, so the next tool added cannot get this wrong on its own. One detail worth recording: the search marks are drawn in the host being searched, but **clearing them sweeps both** - `#body` is saved as innerHTML, so a forgotten `<mark>` is not decoration, it is written into the note and stays there. - *Claude Code (Opus 5)*

- **b198** `03e36db` - **four more note-only behaviours reach the sheets.** The editor grew up on the note, so a behaviour added there worked only there - and each of these is invisible until you type the exact keystroke that should have fired it. **Smart quotes and the rest of the typed shorthand** were bound to the note alone, so the same keystrokes in a working sheet or a short note produced plain straight quotes. **A typed web address** did not become a link. **The menu on a link** inside the page did not open. All three now go through `onEditHost`, which is the whole reason that exists. Fourth: **a sheet now saves when it loses focus**, as the note always has - a sheet only had its 700ms timer, so the last few letters of a line could still be in the air when you touched something else. - *Claude Code (Opus 5)*

- **b197** `02fcdc9` - **a sheet page turns its stored markup into a page you can actually use.** The two ways into a sheet - opening it, and turning to another of its pages - had drifted apart: one hydrated the pictures, the other hydrated the pictures and nothing else, and **neither one had ever rendered the maths**. A formula written in a working sheet or a short note stayed as the raw text you typed, on the page and in every reopening of it - b183 gave the sheets maths *editing* and nobody noticed the render was missing because the editing looks the same until you leave the page. Attachments had the same shape of fault one step down: turning a page inside a sheet never hydrated the chips, and the click that opens an attachment is attached during hydration, so a chip reached that way was a dead label. All of it is one function now, aimed at the sheet rather than the note underneath, called from both ways in. - *Claude Code (Opus 5)*

- **b196** `c31f2ca` - **the nav chips get out of the way, and an inserted page stays in its chunk.** A chip sits over the page you are writing on, so at rest it is now faint enough to read through and solid the moment you take hold of it. **Faint, not invisible**: it is also the only thing on screen saying where in the notebook you are, and something you cannot find is worse than something slightly in the way. Resting hangs off the tuck that already existed - "you have not touched me for a second" is exactly the right moment, and a second idea of resting would eventually disagree with the first. The chip actually under your finger says so itself rather than waiting for the wake timer, and only that one. Second: **inserting a page next to the open one dropped it out of the chunk it was inserted into**, splitting one heading into three - the sitting before it, the new page on its own, and the same sitting again underneath. That was a fault b193 introduced and b196 closes: an inserted page belongs to whatever it was put between, on both the numbered and unnumbered paths. The Insert button itself already existed, in the page-list header. - *Claude Code (Opus 5)*

- **b195** `14be1f4` - **the zoom you chose survives the page turn.** Reported twice, and b183 only fixed the half that almost never happens. Zoom is a property of a page, which is right when you go and open one - but **arriving by scrolling is not opening anything**: it is the same continuous movement you were already making, and having the whole screen resize halfway through it is the thing that feels broken. b183 made a page with *no* stored zoom inherit the zoom in use; but every page you have ever opened has a stored zoom, so the reported case never went near that branch. A page reached with the finger now keeps the zoom the finger was using whatever that page remembers, and writes it down for next time; opening a page from the list still uses that page's own zoom. Second, smaller, and quite separate: **tapping the 100% label stored a scale where a ratio was expected**. What is stored is a ratio of the fit and loading multiplies it by the fit again, so storing the fit itself squared it - on a screen whose fit is 130% that is 169%, which is why tapping 100% and coming back to the page later left it *larger* than it had ever been. - *Claude Code (Opus 5)*

- **b194** `c219216` - **the app offers a new chunk when you come back to a section after a long gap.** Four hours: long enough that a lecture and the reading afterwards stay together, short enough that yesterday's work and today's do not. **Offered, never taken** - declining changes nothing at all, because a grouping that appears without being asked for is one you then have to go and undo, and undoing it costs more than the tap that declines it. Two things had to be got right, and I got both wrong first. **The offer must not go quiet just because the page already joined a chunk on the way in** - that is precisely the case it exists for: coming back the next morning to a section whose last page is in Chunk 1 is exactly when you want to break out of it. My first version suppressed it there, which would have made the feature almost unreachable. **And the chunk a new page joins is the page you were last WRITING in, not the last page in the list** - the list is sorted, so taking whatever fell at the end of it picked the *oldest* page in the section, and a new page joined a sitting from weeks ago instead of the one from ten minutes ago. Caught both by driving it in a browser rather than by reading it. The gap is measured before the new page exists, or the page being made is the most recent thing in the section and the gap is always nothing. A chunk is numbered inside its own section, so two sections do not both call their second sitting Chunk 2. An offer belongs to the page it was made for and is withdrawn if you move. **Verified in-browser**: pages backdated 5 hours, a new page raised "Nothing has been written here since 5h ago. Is this a new chunk?", accepting made Chunk 1 holding only that page with the four earlier ones below; backdated 20 hours with a chunk already present, the offer still appeared and declining left the page exactly where it was; and a page made minutes after a chunk joined it silently with no offer. - *Claude Code (Opus 5)*

- **b193** `d2e832e` - **chunks you can see and make.** b192 built the store; this is the part on screen. The rule the whole build is arranged around: **a chunk arriving must add headings and move nothing.** Regrouping a list somebody is looking at moves pages under their finger, so the list asks a different question from the one the data layer answers - `chunkRuns` walks the pages in the order they are already in and starts a new heading wherever the chunk changes. A chunk whose pages are not together therefore shows up twice, which is honest: the sitting really was interrupted, and quietly gathering the pages back together would be a reshuffle. A notebook that has never made a chunk is painted exactly as before - no heading, no extra element, the same flat list. **A heading folds its own pages** rather than opening anything, and folded is never written down: it is about this device and this moment, and a chunk folded on the tablet must not arrive folded on the laptop. **Starting one**: a Chunk button next to Insert, born with the page you are on - there is no empty chunk waiting to be filled, because a grouping with nothing in it is only something to tidy up later. A working page or a short note cannot start one; a sheet is not in the reading order. **Keeping one**: a page written next joins the same sitting, or a chunk could never be more than the one page it was made from. **Undoing one**: long-press the heading and clear the name - the chunk goes and its pages stay exactly where they are. **Verified in-browser**: three pages flat with no headings; Chunk made "Tuesday session" over the open page with "Earlier pages" below it; a new page joined it and the count went 1 to 2; folding, renaming to "Week 2", and clearing the name left all four pages present and ungrouped. - *Claude Code (Opus 5)*

- **b192** `890f945` - **chunks: the store and the arithmetic, with nothing on screen changed yet.** A chunk is a chapter between the section and the page - Section, then Chunk, then Page - so a long section can be browsed by the sitting it was written in rather than as one run of forty pages. It is a **browsing layer and nothing else**: it must never rename a page, because a page's name is the user's and a grouping that renames things is a grouping you cannot undo by regrouping. **This build deliberately shows nothing.** It is a schema bump (5 to 6), and a schema bump wants to land on its own, where the only thing that can have gone wrong is the schema. The upgrade is purely additive - it creates the store and rewrites not one existing record, which is exactly where an upgrade turns into data loss. Every page that exists names no chunk, and that is the ordinary case rather than a missing value: pages naming none form **one implicit group**, so a notebook that has never heard of chunks goes on behaving precisely as it did. What is wired: the store with both indexes; `chunkId` and `navOrder` on pages, nullable; create / rename / delete, where **deleting a grouping never takes pages with it** - a chunk id naming nothing living is treated as no chunk at all, so the pages simply reappear in the implicit group; grouping (`notesByChunk`) with the older pages first, empty chunks hidden, and a page with no `navOrder` keeping exactly the place it already had; the address string `S2C4P5`, where **P counts within the section** so it agrees with the name written at the top of the page - an address that disagreed with the title would be worse than none. Backups carry chunks (format 9) and older backups still open; an import repairs a chunk whose section did not arrive and a page naming a chunk that did not, both toward the implicit group. Sync publishes them **before** the pages that name them, or a page lands filed under nothing and jumps a moment later. Deleting, restoring and erasing a notebook all take its chunks. **Verified in-browser**: the live database upgraded 5 to 6 with the chunks store and both indexes present and all 1 notebook / 7 pages / 3 sections / 8 assets intact, and the app opened its note and its working sheet afterwards with the attachment still there. Next: the panel column and chips, then the offer when a new page starts a new sitting. - *Claude Code (Opus 5)*

- **b191** `6bea145` - **three more places where a sheet was not quite a page yet**, all from the same root: a working page became a real page and the code around it kept assuming there was only one. **Attachments.** The file already belonged to the right page - the chip did not. It was written into the note whichever page you were actually typing on, so attaching something in a working sheet left the sheet owning a file that only the note had a way of opening: delete the sheet and the file went with it while the chip stayed behind pointing at nothing. The chip goes into the host you were typing in now, saves through that host's own save, and **both** hosts' chips are hydrated - an un-hydrated chip is a dead label, because the click that opens the file is attached during hydration. **Re-linking.** Moving a sheet to another page never took its marker off the old one, so that page kept a chip naming a working page that belongs somewhere else, which walks you off to another page without saying why. Removed now, aimed at the exact sheet; a page that happens to be open is changed on screen rather than behind its back, or the next save would write it straight back; and a page since deleted does not hold the move up. **Export.** A sheet re-linked into another notebook HAS been converted, but its converted self is not among the old notebook's pages - so the export asked that notebook whether the conversion had happened, answered no, and shipped the legacy row beside it. Import that file and you get the sheet twice. The question is asked of every page everywhere now, while a row still has to belong to the notebook to be carried at all. **Verified in-browser**: a text file attached with the caret in the sheet landed in the sheet and not the note, survived a page turn away and back, and came back hydrated with its name and type. Also confirmed while looking: the older open item about **selecting a picture raising the keyboard** is already fixed - `selectImage` turns typing off and blurs both hosts. - *Claude Code (Opus 5)*

- **b190** `38f21e3` - **search finds the short notes, and a sheet result opens the sheet it matched.** Two faults from the Codex audit, both real. When working pages became real pages they began answering every ordinary search, which buries the clean notes - so drawer pages were excluded. That went **one drawer too far and took the short notes with them**: a short note is the boiled-down version of a stretch of pages, the single most findable thing in a notebook, and it could not be found at all. The question is now *which* drawer rather than merely whether (`pageDrawer`), asked in one place and shared, with the page's own marks read before its filing so a sheet that arrived from another device ahead of its drawer still knows what it is. Second: a working hit stored the **parent** as the result, so tapping it opened the clean note and showed you everything except the words you had searched for. The hit is the page that matched now, with its parent kept beside it so the row can say "in rough working on S1P1"; and because a sheet is not in the reading order it cannot be gone *to* as a page - `openSheetPage` opens it as the sheet it lives in, at itself, for either kind. A short note opens over the first page it covers. Also named short notes properly in results: every one is stored titled "Summary", so the row is named by the stretch it was written about instead. Third fix, P2-11: the all-working list ranked pages from zero **inside each notebook** with nothing in the comparator saying which notebook a row belonged to, so page 1 of one subject sorted level with page 1 of another and the list alternated between books; the notebook is now the first thing compared, with its id to settle a tie. A parent in the bin counts as gone rather than sorting in among the live ones and claiming that page's title. **Verified in-browser**: "SHORT" finds both short notes and tapping one opens the short-note sheet at that page over the page it covers; "PAGE TWO" finds nothing until the working box is ticked, then finds S1P1w2 and opens the working sheet at 2/4. - *Claude Code (Opus 5)*

- **b189** `8c03d0e` - **the pages of a sheet became a run you can scroll through.** Reaching the foot of a working page stopped dead until you found the arrow at the top of the sheet, which is not how the pages of a notebook behave. There is a band below the page now, **inside the sheet's own scroller**, carrying the next page's words; scroll it more than 60% of the way up the sheet and the page turns. Sixty per cent is the same line the finger crosses between ordinary pages, on purpose, so the two feel like one thing. Three details decided it. **The band is below the page, never above**: a band above would move every ink coordinate in the sheet down by its own height, and strokes would land off where they were drawn - that is what `prevPad` exists for on the notes and it is not worth importing here. **Turning is counted on the crossing, never on the state**: a sheet page shorter than the sheet has its band in view the moment it mounts, and a rule that asked "is the band showing" each scroll event would turn that page the instant you touched it, and then the next, all the way to the end of the run. **At the end of the run the band offers, it never creates** - a stray blank working page every time you overscroll is far worse than reaching for a button once. A scrolled turn lands on the **head** of the next page rather than a remembered place, because that is where you were heading; a page picked from the rail still gets its place back. Fixed one thing found while testing: the run is fetched once when the sheet opens, so a page saved afterwards left the band previewing the version from then - write a line on the next page, come back one, and the band said it was empty. **Verified in a real browser, both kinds**: working w1 to w2 at coverage 0.83 landing at scrollTop 0, w2's band then showing w3's actual words, the end of the run offering "+ Add a page here" and creating nothing when scrolled past, the button making w4, and the same again in a short note (docked from the top) turning Short note 1 to 2. **And a five-build-old mystery is closed**: the reason sheet heights could never be verified in-browser is that this preview pane never advances CSS transitions, so a transitioned property reads a frozen intermediate value - `.pracsheet` transitions `height`, so it read 2px. With transitions off the three states measure 132 / 194 / 327, three distinct heights, arithmetic confirmed. That was never an app bug. - *Claude Code (Opus 5)*

- **b188** `f4b213e` - **undo works in the sheets, which was the last real gap in "everything should work like normal notes".** There was **one undo history for the whole app**, and it serialised the note whatever you had been typing in. So the working sheet had no undo at all - and b183 was right to hold it back, because sharing that one history would have been worse than none: every keystroke in a sheet would have pushed the *note's* unchanged markup onto the *note's* stack, snapshots of nothing taken because you typed somewhere else, with your real edits pushed off the end of an eighty-deep stack. A history belongs to a **page** now (`textHists` / `histFor`), and which one you are undoing follows from where the caret and the active surface actually are (`activeEditHost`). `setBodyHTML` takes the host to write into, so undoing in a sheet re-hydrates the sheet's pictures and maths, not the note's. Parking a page's undo names that page outright - by the time a page is being left, "the current history" can already be the sheet's. **Three things had to change beyond the history itself.** The undo *chooser* only ever asked the note's history, so a sheet's undo could never be selected however recently you had typed. It also would have tried to **navigate to the sheet as though it were a page**, which is not a thing that can happen - a sheet is not in the reading order. And the general chooser weighs document-level operations like "made a notebook", which outrank a couple of typed lines by sequence - so undo inside a sheet undid something invisible while the line you had just written stayed put. Inside a sheet, undo is now the sheet's own: its words or its ink, whichever came last, and nothing else. **Verified in-browser**: typed two lines in the sheet, undo took it back to one, redo restored it, and the note was untouched throughout. Worth recording that my first two attempts failed for a reason that was not the code - the undo button is hold-to-repeat and ignores a synthetic `.click()`; it needed real pointer events. Two stale pins restated (`imgundo` for the wider `setBodyHTML`, `toolparity` because undo is shared now and the comment explaining why it was not had to go). Zero regressions. - *Claude Code (Opus 5)*

- **b187** `376c051` - **rough working and short notes become one sheet with two names**, which is what the user asked for and what reverses the read-only-Strip call of b173. They were already the same underneath - a real page in a drawer - but a short note *navigated away* from the page you were summarising, taking the very thing you were writing about off the screen, while rough working opened over it in a sheet. Two mechanisms for one idea. Now the kind decides three things and nothing else: **the edge it arrives from** (working bottom, short note top, each leaving the way it came), **the colour of its paper**, and **which pages it lists**. That last is the interesting half. Rough working lists the sheets of the page you are on. A short note lists **every short note in the notebook**, ordered by what each covers - so one written on P2 about pages 2-4 and another on P5 about 5-8 are **one run**, and scrolling back from the second reaches the first. `summaryRun()` orders by the first covered page using the notebook's real page order rather than anything in a title, and a note whose covered pages are all gone keeps its writing and goes last, where it can be found and re-linked. **Verified in-browser end to end**: on S1P5, Sum up opened a sheet docked top labelled SHORT NOTE while the main page stayed S1P5 underneath; `pracPrev` reached "recap of 2 to 4" written on a different page entirely, and forward returned; `pracAdd` grew the run 2/2 to 3/3; the Practice button opened docked **bottom** as ROUGH WORKING; switching back and forth stayed clean. Also fixed while proving it: `prac.kind` is remembered so page-turning stays in its sheet, which meant **every button that did not name a kind inherited the last one** - pressing Practice after reading a short note opened another short note. Every caller names its kind now. A short note is no longer named `S1P5w2`, which was a working sheet's name and a lie for a note about pages 2-4; it is "Short note N" and points back at the first page it covers. Markers carry `data-kind` and are coloured warm or cool to match the sheet they open. New `tests/unifiedsheet.mjs`. Zero regressions. **Still open**: continuous *scrolling* between sheet pages (prev/next and add work; overscroll-to-add not built), sheet undo history, the image-sync backfill, `bringin.mjs`, and Chunks. - *Claude Code (Opus 5)*

- **b186** `e526f3d` - **Codex's six b177/b178 findings, all confirmed and all closed.** (1) **P0, the dock-tab path could open the wrong sheet and lose a stroke.** `openPracticeById` searched only the sheets of the page you happened to be on; when the id was not among them `i` stayed at **zero**, so a tab naming a sheet on another page silently opened that page's *first* sheet and you would write into it believing it was the one you asked for. It also skipped `captureSheetPlace()` and `flushPractice()`, so a stroke drawn a moment earlier could be written under the new owner. It resolves by the sheet's own id now, saves and keeps the place first, navigates to the owning page when the sheet belongs elsewhere, and reports a missing sheet instead of falling back. (2) **`usablePageViewport()` never returned `paperRect`**, yet two callers read it - so the sheet's four heights and the drag clamp had *always* measured `window.innerHeight` instead of the page. (3) **A non-overlapping overlay counted as covering the whole page**: the inset took the strip's bottom against the paper's top without intersecting both starts, so an overlay pushed clear of the page still reported covering it. Both edges now, and the pair is clamped so two overlays can never cover more than the page exists. (4) **Persisted tabs were neither validated nor opened by id** - a restart put back whatever was written last time, including tabs for deleted pages. They are checked against the database before the rail offers them. (5) **The 280ms close timer had no epoch**, so closing one sheet and opening another inside the animation let the first one's timer hide the second. (6) **`flush()` did not await the ink and sheet writes on the branch where the note is also dirty** - the one case that matters - so a fast close could outrun the drawing it had just been asked to save. **Also fixed a false-green of my own making**: `sheetstates.mjs` handed `sheetHeightFor` a fake viewport carrying `paperRect`, a field production never returned - green in the suite while production measured the whole window. The arithmetic is a pure `sheetHeight(state, paperHeight, oppositeInset, custom)` that takes its numbers and cannot reach out to be lied to; 15 assertions now cover insets, drag overrides and tiny screens. **The sheet's rendered height still cannot be verified in the preview pane** - inline `height`, inline `!important`, the attribute rule and flex overrides are all ignored there, every one computing exactly 52vh. That is the **fourth** independent anomaly in that pane after animation frames never firing, `position:fixed` resolving against an ancestor, and identical heights across states. It needs the tablet. Zero regressions; `chunks.mjs` and `layoutmath.mjs` (Codex) both green. - *Claude Code (Opus 5)*

- **b185** `ddd30ae` - **lighter papers, and every zoom control finally agreeing what 100% is.** (1) **The tints were too dark because they were mixed against the wrong colour.** A sheet is built on `--field`, which is plain **white**, not on `--ground` behind the page - so tinting toward the desk landed both papers far below the one they sit beside and they read as greyed-out rather than as different paper. Both are a whisper of white now: `#fffaf0` warm for working, `#f3f8ff` cool for a short note, white left alone for the note. (2) **The page was losing a seventh of itself to margins.** Side padding was `clamp(16px,4vw,44px)` - a slice of the **window**. With the side panels open the page is far narrower than the window, so the margins sat at their maximum and ate **88px of a 640px page**. A share of the page instead: 58px, and it scales properly. (3) **Several controls still reset to raw 1**, which after b184 is no longer 100% - the ladder rungs, the 100% preset, Ctrl+0 and the boot default. That is what "sometimes it zooms back on its own" was. Everything works in ratios of the fit now and converts once at the point of applying; a remembered zoom is stored as a ratio too, so a page zoomed on the tablet is the same size on the laptop. (4) **And a feedback loop that made zoom do nothing at all above 100%**: `fitWidthZoom()` measured the rendered sheet, but the sheet is capped at `--page-w` *and* constrained by the scroller, so whenever the scroller is narrower its rendered width is the scroller's width at **every** zoom. Dividing that by the zoom gave a natural width that shrank as you zoomed in, so the fit came out equal to the current zoom - the label read 100% at every level while the number underneath climbed and nothing on screen moved. Same clamped-rect trap as b182, fixed the same way: read `--page-w`. **Verified in-browser**: at 100% the sheet is 640px in a 640px writing area; the ladder now reads 125/150/200/75/50 with the sheet actually resizing; 50% survives a page change. **Also confirmed and worth telling the user plainly**: at 100% the page *does* fill the writing area - the remaining 460px of the tablet is the side panels, which the page cannot extend under. Zero regressions. **Next: the unified sheet**, confirmed by the user - short notes and working as one mechanism with two names, multi-page and continuous scrolling. - *Claude Code (Opus 5)*

- **b184** `c3596a0` - **zoom stops undoing itself, and 100% finally means something you can see.** Two more the user reported from the tablet. (1) **Zoom reset at every join.** Opening a page ran `applyZoom(z || cfg.defaultZoom || 1)`, so a page you had never zoomed fell back to 100% - scroll from a page you had zoomed out on into its neighbour and it snapped straight back in, unasked, every single time. A page with no stored zoom now **inherits the zoom you are already using**; a page you zoomed deliberately still keeps its own. (2) **"100%" was a number nobody could use.** A page is a fixed sheet in its own units - 794 of them - and those are not screen pixels on any device, so the percentage was the ratio between the page's internal width and a count of CSS pixels: on this tablet 100% was a page that did **not** fill the writing area, and no setting meant "the page, across the screen, as paper". `baseScale()` is the scale at which the page exactly fits, and the number is now a ratio to that - 100% is the page across the writing area whatever the screen, 200% is twice it, and the floor and ceiling are fractions of the fit too. Everything underneath still works in the real scale, so ink, joins and chips are untouched. Tapping the number returns to the fit. **Verified in-browser**: at 100% the sheet measured 640px in a 640px writing area; zooming to 50% and moving to the next page held at 50% where it used to snap back to 100%. `tests/zoomdrift.mjs` extended. Zero regressions. - *Claude Code (Opus 5)*

- **b183** `e2650fc` - **the working sheet stops being a poorer editor than the note.** The user reported that the tools do not behave the same in the three writing areas. Counted: **twenty handlers on the note, three on the sheet.** The editor grew up on the note, so each behaviour was wired straight to that one element and simply did nothing in the sheet - a to-do box that would not tick, `**bold**` that never expanded, Tab that jumped out of the page instead of indenting, pictures that could not be selected or put down, links that would not follow, maths that could not be reopened, attachments that could not be removed or renamed. It looked like a different, poorer editor because it was one. `editHosts()` / `onEditHost()` bind through one place, and **twelve behaviours** were converted, so a behaviour added once reaches both and the next cannot quietly become note-only. **Short notes needed nothing**: they are real pages using the note's own editor, so they already had every one of these - the gap was only ever the sheet, which is why closing it closes ten holes at once. **Two deliberately held back, with the reason in the code**: the text undo history, because `snapText` serialises `$("body")` whichever host the keystroke came from and sharing it would push the note's unchanged markup into the note's own undo stack - snapshots of nothing, taken because you typed somewhere else; and audio caret stamping, which walks up to `$("body")` and finds nothing from inside the sheet. The sheet needs an undo history of its own first. **Two must never be shared**: tapping and removing a working marker, since a marker inside a sheet would be a sheet hanging off a sheet. **Verified in-browser**: a to-do in the sheet went `todo` to `todo done` on tap, which did nothing before. New `tests/toolparity.mjs` pins the counts so they cannot drift apart again. Zero regressions. **Next**: zoom resetting to 100% when scrolling to another page, and making 100% mean the page fits the tablet width - both reported by the user mid-build. - *Claude Code (Opus 5)*

- **b182** `48e578d` - **the two zoom faults the user reported on the tablet.** (1) **Handwriting and typing drifted apart when zoomed out** - reproduced in a browser first: zooming 100% to 50% moved the sheet's left edge from 13px to 212px, because `margin:0 auto` re-centres it as it shrinks, and the text went with it. Page coordinates, though, are measured from the **scroller's** left edge and simply scaled, so ink drawn beside a word ended up about **200px away from it**. The same fault means ink already shifts with window width; zoom only made it obvious. `sheetDrift()` is the difference between where the sheet actually sits and where a straight scale would have put it - **zero at 100% by construction**, so every existing page draws exactly as before and nothing stored changes - and both the canvas transform and `toPage` go through it, so the nib lands where the ink will be drawn. The sheet's own width is read from `--page-w` rather than measured, because past 100% the sheet is wider than the scroller and its rect is no guide to where an unzoomed one would have sat. **Proven**: worst mismatch across 135% down to 50% is **0px**, against ~200px before. (2) **Page turning stopping mid-notebook** - not reproduced directly, so this is a defensible fix rather than a confirmed one, and the user should be told so. `finishHandover` returned early when a newer page had won the race, **leaving `handover.busy` set**; every page turn was then refused until the 2500ms guard fired. Crossing joins quickly - exactly what zooming out causes, since each page is fewer pixels tall - would make that fire repeatedly and feel like scrolling had stopped in the middle of a notebook. `abandonHandover()` now releases a doomed swap the moment it is known to be lost, and a lock with no pending swap behind it is treated as stale rather than waiting for the guard. New `tests/zoomdrift.mjs`. Zero regressions. **Still to come**: the tool-parity audit across main/working/short notes, and the unified sheet with multi-page and continuous scrolling. - *Claude Code (Opus 5)*

- **b181** `143a682` - **the page now sits on a desk, and zooming out is worth doing again.** This corrects b180. The user asked for "the page width fixed even when I zoom out", which b180 read as *stop zooming out*. Their clarification made the real complaint clear: zooming out was fine, but nothing said where the paper ended, so the space around it read as more page. **The cause was not zoom at all.** `.paper` was painting the same ruled lines the template already paints on `.sheet` - across the full width of the scroller - so the ruling simply ran on past the edge of the paper and zooming out produced more of the same surface. `.paper` is now a plain `--desk`, darker than any paper in both themes, and the sheet keeps the template's ruling untouched. The per-kind tint is applied by overriding **`--field`**, the colour each template already builds its ruling on, rather than by setting `background` - which would have tinted the paper and wiped every line with it. `cfg.fixedPageWidth` survives as an opt-in for anyone who does want the sheet pinned to the width, but it is **off by default** and `zoomFloor` behaves as it always did. **Verified in-browser at 50% zoom**: desk `rgb(10,12,11)` with no ruling, page `rgb(20,24,23)` ruled, sheet 397px inside a 820px scroller so the desk is plainly visible, and a short note still both tinted `rgb(19,26,32)` and ruled. Zero regressions. - *Claude Code (Opus 5)*

- **b180** `ea9b589` - **the page is a fixed sheet, and the three papers no longer look alike.** Two things the user asked for directly. (1) **The page stopped shrinking when you zoom out.** `.sheet` is `max-width:794px` with CSS `zoom`, so the sheet already reaches across the writing area at 100% and every step of zoom-out only pulled it into a narrower column in the middle of an empty desk - nothing was gained by any of it. `zoomFloor()` now measures `fitWidthZoom()` and stops there, clamped to at most 1 so actual size is always reachable however wide the screen is. Deliberately **not** reflow: the sheet must keep its page coordinates, because ink is stored in them and words are not, so reflowing would slide the handwriting against the typing. It costs the ability to shrink text to fit more lines on screen, so it is `cfg.fixedPageWidth`, on by default, rather than something quietly removed. (2) **Three papers you can tell apart before reading a label.** `.paper` and `.paper.prac` had been the *same* `--ground` - there was no visual difference at all, only the words. Now `--ground-work` (warm) and `--ground-short` (cool) join it, defined in both light and dark, applied through `body[data-pagekind]` set in `finishRender`, and the working sheet's own paper matches the working page. Kept close to `--ground` on purpose: enough to tell apart, not enough to read as a different app. **Verified in-browser**: six zoom-out taps left the sheet at 794px with the button disabled, zoom-in still worked to 115%/820px, and zooming back out returned to exactly 794px; the three page kinds resolved to three distinct backgrounds with the sheet matching its page. One window in `covers.mjs` widened from 200 to 600 characters - the ordering it checks is unchanged, but a few added lines pushed `landAnchor` out of a window cut close to how the code happened to look that day. Zero regressions. **Next (b181): merging short notes and working into one sheet** - the user is right that they should be one mechanism with two names, which reverses the read-only-Strip call made in b173. b178 already built the machinery for it. - *Claude Code (Opus 5)*

- **b179** `49f7183` - **the pristine bytes an Uncrop needs now reach the other device, and a repair can no longer overwrite newer writing.** Two things, the first urgent. (1) **P0, and mine from b174**: `repairMigratedWorking` and `repairMigratedInk` called `touch()`. Repair is this device rebuilding what an earlier build dropped on the way in - it is not an edit you made, and stamping it as one loses real writing. A device switched off for a week would boot, copy one missing field into its stale copy, and walk away with the newest clock on the whole record; last-writer-wins would then hand that stale copy to every other device and take the newer writing with it. Neither repair stamps a clock now. Nothing needs to travel, because each device repairs from its own legacy rows. (2) **Two-slot picture sync.** Only `asset.blob` was ever sent, so a crop reached the other device and **Uncrop there had nothing to restore** - silently, discovered only by someone trying it. A picture now travels as two independent generations. Display bytes keep their exact old row ids, so nothing already uploaded is stranded and older builds still understand them. Pristine bytes live in a reserved `:orig:` namespace and deliberately carry **no `assetId` in the body**: an older build resolves the owner as `assetId || id.split(":")[0]`, which for these rows gives an empty string, so it **ignores** them rather than mistaking pristine bytes for display bytes and overwriting the picture. Index zero is the generation header: only parts carrying its revision may join, so recropping smaller cannot glue a new short image onto the old long tail, and a missing part leaves the slot unfinished rather than wrong. One fixed head tombstone speaks for a whole slot, because a client cannot know how many stale tail rows a server still holds; **absence is never a tombstone**, so an older build sending only display bytes cannot clear a newer build's original. Pull groups by `(picture, slot)` and keeps a durable accumulator per pair, importing the single old one into the display slot once. `setSyncedImageSlot` writes one slot without `putSynced`, whose `keepLocalBytes` restores a local original whenever an incoming light row lacks one - right for a light row, exactly wrong for a tombstone that means it is genuinely gone - and without touching the clock, since receiving someone else's bytes is not an edit. **Verified in the running app**: two streams; blob ids unchanged; an older build resolves an orig row's owner to `""` and ignores it; both slots assemble; recropping smaller yields the new image and refuses the stale tail; a tombstone clears; old slot-less rows still decode as display bytes. `tests/origsync.mjs` (Codex) fully green, model checks and live wiring both. Zero regressions. **Still open**: the one-time backfill for pictures cropped by an older build - their existing original is not considered changed, so it will not leave that device until it is next edited. Deferred rather than rushed, because a clock bump is exactly the LWW hazard fixed in (1) and it wants a resend list instead. - *Claude Code (Opus 5)*

- **b178** `6cf77dc` - **four sheet states, and the sheets you have open remember where you were.** State moved off `body` and onto the sheet itself as `data-dock` + `data-state`, so a top dock and a bottom dock can both be open without the selectors multiplying - which is what `body[data-prac]` made impossible. Up to **three named dock tabs** in a rail along the bottom, each holding its page, its scroll position, its state and its folded-ness, persisted through `dockTabs` so a restart puts the same three back. The switch is one transaction in the order that actually matters: capture the outgoing place **before** anything asynchronous starts, flush, mount, then restore the place **only after** the ink load resolves and the browser has laid it out - restoring earlier is worse than not restoring, because an empty host is short and clamps a saved place to nearly nothing that no later hydration puts back. **Three real bugs found while building it.** (1) **`afterLayout()`**: the sheet's slide-in waited on two animation frames, and some webviews never deliver one - the sheet then stayed off-screen for ever. It has a timeout fallback now, and the immediate proof was that the sheet **opened in the preview browser for the first time all session**, which had silently blocked every attempt to verify sheet behaviour up to this point. (2) **The old Tab CSS had been inside `@media print`** - so that state had never applied on screen at all, for as long as it had existed, and a sheet set to Tab simply stayed the height it already was. (3) The grip clamped to the whole window rather than the dock's room, and only ended on `pointerup`, so a gesture the browser took away left the drag armed. **Verified in-browser**: the sheet slides in; a sheet scrolled to 420, turned to a second sheet that opened at 0, and came back to **exactly 420**; both tabs persisted with their own places; the header folds itself at Strip. **Not verified in-browser**: the four pixel heights. The pane reports the same height in all four states even against an inline `!important`, with no ancestor breaking containment - the third layout anomaly this pane has shown, alongside the missing animation frames and `position:fixed` resolving against an ancestor. The calculation was therefore moved into one pure function and **unit-tested directly** (hidden null, strip 132, half 520, full 954 on a 1000px viewport, ordered, drag-override applying to half only, small screens still usable). Worth a real look on the tablet. Two spans in `sheetstates.mjs` retargeted because they searched a JavaScript window for rules that live in CSS thousands of lines earlier, one restated as the ordering it was reaching for, and a stale pin in `workpages.mjs` updated after `gotoPracPage` began capturing its id first. Zero regressions. - *Claude Code (Opus 5)*

- **b177** `9ac2540` - **three ways the working sheet could lose what you had just drawn.** All three from Codex's final sheet/bring-in audit, all confirmed in the code first. (1) **The Strip stole the pen.** `setStripState` assigned `ink.active = "note"` on every state change - and my own comment directly above it claimed the opposite. It read as harmless because the Strip is usually raised while the main page is being written on, so the assignment looks like a no-op. It is not one when a working sheet is open: showing, resizing or expanding the Strip handed the pen back to the main page, and the next stroke landed on the lecture instead of the working page you were reading. A read-only band owns no surface, so the right number of times for it to assign `ink.active` is **zero**. (2) **A delayed ink save did not know which page it belonged to.** The practice surface saves 600ms after a stroke and read `prac.rec` *at fire time*, so drawing on sheet A and immediately switching to B wrote A's ink onto B. The save is bound to an owner captured when the sheet was mounted, cleared on close so a stray late save has nowhere to write; and `flushPractice` clears **both** clocks - the words' and the surface's - where it used to clear only the first, leaving a stroke save in flight across the very switch it was meant to prevent. (3) **The sheet took the pen before its ink had loaded.** Since ink became a record of its own, opening a sheet enabled drawing while the fetch was still in the air; on a slow tablet a stroke drawn straight away appeared and then vanished for good when the fetch resolved and replaced the array underneath it. The surface is held shut until the ink is installed, and a failed fetch releases it rather than leaving the sheet permanently unwritable. Also: `flush()` started `flushInk` and `flushPractice` and then forgot them, so a caller awaiting it could navigate away mid-write - it returns one ordered promise now. **Verified in-browser**: the working sheet and the Strip dock together, the sheet stays open while the Strip is raised and resized, which is exactly the case that used to move the pen. Three assertions in `strip.mjs` restated - two because the correct behaviour is now *no* assignment rather than the right one, and one re-anchored on `stripTop` after a comment pushed it out of a sliding window. `tests/sheetgeom.mjs` (Codex) green. Zero regressions. **Ten builds b168-b176 pushed to GitHub this session** once the cause of the outage was found: the laptop's DNS resolves github.com to a dead edge address while api.github.com and everything else works, so the push went out with a working IP pinned. - *Claude Code (Opus 5)*

- **b176** `11e2152` - **the last of the Codex audit's medium findings: things that read wrong once working pages became real pages.** (1) **Rough working answered every ordinary search.** `allNotes()` includes drawer pages now, so searching buried the clean notes you were looking for under the scribbles you had already discarded. Search excludes drawer pages by default and finds working pages only when asked - and when asked it reads the **current** working pages rather than the legacy store, which is read once at boot to be converted and holds nothing afterwards. (2) **A notebook export carried both halves of every sheet**, its legacy row beside the page it had become, so importing that file gave you each sheet twice; only a genuinely unconverted row still travels, and after boot there are none. (3) **The all-working list sorted by parsing `SxPy` out of the title.** That holds only while every page is auto-named: rename one page, or reorder the notebook, and the sheets sort by a number that no longer means anything. It builds a real page-order index the same way the page list does, with sheets whose page is gone last. (4) **`SecN` suggestions skipped numbers** - a notebook with a Working and a Summary drawer offered `Sec4` when you had two sections, which reads like something has been deleted. Only visible sections are counted. **Verified in-browser** on a notebook whose pages were deliberately renamed away from `SxPy`: a plain search returned only the clean note; the same search with working included also found the sheet, marked `[practice]`; the next section name came back `Sec2` not `Sec4`; and the working list ordered by real page position rather than title. Zero regressions. **Note on the ritual**: b175's bump failed with a Google Drive permission error and the commit went ahead regardless, shipping b175's code still calling itself b174 - fixed in `96697fc`. From now on the bump is verified against both files before anything is staged. - *Claude Code (Opus 5)*

- **b175** `96697fc` - **what a copy quietly lost, and what re-linking forgot to move.** Four more from the Codex audit, all confirmed then proven in a browser. (1) **Copying a page rebuilt it from a list of fields**, so Covers, the bookmark and anything added later were dropped - a copied short note came back having forgotten what it was a summary of. It spreads the source now and overrides only what identifies the copy; Covers are deep-copied so the two pages do not share one array. (2) **A copied page still named the ORIGINAL working sheets in its markers**, so every marker on the copy opened the original's sheets - two pages quietly sharing one set of working pages, and you would edit one believing you were editing the other. Markers are repointed at the copy's own sheets. (3) **A copied notebook had the same fault twice over**: its markers named the original's sheets and its summaries pointed at the original's pages. Both are remapped through the new page-id map; a reference that does *not* resolve inside the copy is deliberately left alone, because it genuinely points somewhere else. (4) **A picture dropped into a working sheet belonged to the parent page**, because insertion always took `state.note.id` regardless of which surface was active - duplicating the sheet could miss it, two copies could share one asset, and erasing either page for good could take the other's picture. One `activeNoteId()` now answers it, used by pictures and attachments alike. (5) **Re-linking a working page only repointed it.** Changing `worksFor` alone left the sheet filed in the old notebook's Working drawer, so it vanished from the drawer of the notebook it now belonged to and its name still claimed a page it had nothing to do with; it now moves notebook, drawer, order and name together and leaves a marker on the page it has moved to. **Verified in-browser**: a page with two sheets and a summary was copied and its markers pointed at the copies with none naming the originals, the copied summary kept its Covers as a separate array; a whole notebook was duplicated - 9 pages, every marker and every Cover landing inside the copy, none at the original, both drawers still drawers; and a relink moved a sheet across notebooks, into that notebook's Working drawer, renamed `S1P1w3`. Fifteen new assertions in `workpages.mjs`. Zero regressions. Still open from the audit for b176: `orig` bytes lost in image sync, `exportNotebook` legacy rows, search including working notes, `practiceAll` parent ordering, `suggestSectionName` counting drawers, unread `nplace:`. - *Claude Code (Opus 5)*

- **b174** `e887d21` - **two ways a permanently deleted page could come back, and damage no restart could ever repair.** Both from an independent Codex audit, both confirmed in the code before touching anything, both proven fixed by driving a real browser. (1) **The hardened migration never repaired what the first one broke.** b169 fixed the conversion mapping but only ran on rows that had no page yet - `old.filter(p => !byId[p.id])` - so anything the thinner b168 mapping had already converted kept its damage for good: unknown fields dropped, a null deletion date written over a tombstone, no ink record at all where the strokes had been rubbed out, and a minted rather than derived ink id. The scan now has **two jobs**: rows with no page are moved, rows that already have one are **repaired in place**. Repair merges only what is absent and overwrites nothing - the page is the newer copy of the words, the legacy row the more complete copy of everything else - erasure maps are unioned with the page's own entry winning, the taller height is kept, and **an old tombstone is applied only when nothing has happened to the page since**, because a delete that predates real writing would take that writing away. **Proven in-browser**: a deliberately damaged page got back its unknown field (`futureField: "must survive"`), gained the ink record it never had, recovered its erasure map `{s1,s2}` and its 2400px height, kept its words untouched, and a second boot changed nothing. (2) **A working page's legacy row survived being erased for good.** `purge` deleted notes by id but cleared legacy rows through `by_note` - and a working page's row is keyed by the page's *own* id while its `noteId` names its parent. So erasing a working page left its row behind and **the next boot built the page straight back out of it**, and erasing an ordinary page took the rows of every working page hanging off it, including ones deliberately kept alive. Legacy rows now go by primary key; assets still clear by the page they belong to. **Proven in-browser**: erased, reloaded, and it stayed erased. Also hardened while there: one bad id in the purge list used to abort the whole transaction, so nothing at all was erased and the trash quietly stayed full. Fourteen new assertions in `workpages.mjs` covering both, including reference models for the tombstone rule and the erasure merge. Zero regressions. Still open from that audit and queued for b175: image ownership on sheets, `orig` bytes lost in sync, duplicated pins keeping old child ids, Covers dropped by duplication, and cross-notebook Relink. - *Claude Code (Opus 5)*

- **b173** `be91db1` - **the Strip: reading a short note without opening anything.** This answers the original complaint exactly as it was put - *"we should be able to read short notes only, without needing to open and close the worksheet again and again"*. A toggle does not answer it, because a toggle is still opening and closing. A band across the top does: you glance up, you read, and your pen has never left the page underneath. `#sstrip` is a **fixed sibling overlay**, deliberately not content inside `#body` - anything living in the page would become part of the page's own height and every join measurement would then have to reason about it. Its body carries **`class="prevpeek-body shortstrip-body"`**, so all 62 existing peek rules reach it by construction rather than by being copied a third time; copying is what makes it look right the day it is written and then drift the first time a heading or picture rule changes only two of the three. Content is rendered through `previewHtml(html, "live")` - the interactive mode added in b171, where links stay followable because you are reading this on purpose, unlike a peek band where a stray finger must not navigate you away mid-scroll. **It registers no drawing surface**: there are two in this app and a third would be a third thing to keep in step; reading needs none. `stripTop()` anchors to `#paper`'s own top rather than measuring the docbar and applying an offset - that breaks the moment the toolbar folds, is hidden from Settings, or wraps to a second row. The badge now **raises the Strip instead of navigating**, because reading the short note should not cost you the page you are writing on, and an open Strip **follows you from page to page** rather than shutting, since a summary covers several pages and walking between exactly those is when you want it up. Two real fixes fell out: `listProgress` now asks `pageFracNow` instead of recomputing the within-page fraction a second, nearly identical way - landing is `pageScrollFor`, that function's exact inverse, so the two sums drifting meant a chip drag did not round-trip and the page settled slightly away from where the chip had been; and `jumpTop` measured "am I at the top" with raw `prevPad()`, so with the Strip up the first lines sat behind it and a second tap turned the page instead. **Verified in a browser, and this is the case b172 could not reach**: the Strip renders at 132px sitting exactly on the paper's top edge, header reading "For S1P2", body carrying both peek classes - and with it up the page head lands at 537 against 405 with it away, a difference of **exactly the 132px inset**. So the shared viewport helper genuinely moves every measurement by the height of what is covering the page. **One deliberate deviation from the audit, recorded in `tests/strip.mjs` with its reasoning**: it expected Half/Full to become a second writable editor with its own `ink.active`. Four lines above, the same suite forbids registering another writable ink surface - and this app has exactly two, so handing `ink.active` a third name owning no surface would be a lie the drawing code eventually trips over. More importantly it contradicts the keystone: a short note is a real page, so writing in one means **opening it**, with the whole editor, undo and tools - not a cut-down copy floating over the page you came from. The Strip reads; **Open** navigates; the Back chip and Go to main carry you between the two. The assertion was replaced by two that pin what must stay true: no state of the Strip ever takes the pen, and Open navigates rather than floating a second editor. `tests/strip.mjs` and `tests/viewport.mjs` both fully green. Zero regressions; the only reds left are `bringin.mjs` and `sheetstates.mjs`, still unbuilt. - *Claude Code (Opus 5)*

- **b172** `8c7f6fb` - **one shared answer to "how much of the page can you actually see".** Groundwork for the Strip, and deliberately a no-op on its own. Every part of the app that measures the screen - both chips, the hand-over at a page join, where a page fraction sits, what a remembered place means, where a reveal lands - was reading `#paper`'s own rectangle. That is correct only while nothing is docked over the page. A short-note Strip across the top and the working sheet across the bottom make every one of those measurements wrong by the height of whatever is covering it, which shows up as clipping at a join, a chip that lies about where you are, a place that comes back somewhere else, and a page that turns itself when you did not ask. Correcting them one at a time is how the next one gets missed, so `effectivePageViewport()` now answers once - `{top, bottom, height, topInset, bottomInset}` - and **22 call sites plus 6 reveals** go through it: `savePlace`, `restoreScroll`, the paintDoc chip landing, `listProgress`, `chipTrack`, `pageScrollFor`, `pageFracNow`, `chipPeekReady`, `chipPeekGeometry`, `driveChipScroll`, `armChipHandover`, `pageHandover`, `finishHandover`, `pageBottom`/`atPageEnd`, `flowTo`, `visibleStrokes`, `autoScroll`, `revealBounds`, the top/bottom jump buttons, `lassoPromote`, plus `revealInPageViewport()` replacing `scrollIntoView` for the outline, anchor landing, audio follow, find results, the current-heading probe and the caret - `scrollIntoView` centres against the browser's viewport, which knows nothing about a Strip, so "centred" parks the thing you asked for underneath it. `pageTopBase()` is the matching pair: the head of the page, less whatever is docked over it, so fraction 0 still means "head at the top of what you can see". **The seven page-space invariants stay page-space**: `startGlide`, `fingerPanMove`, `rebasePan`, `nearPageFoot`, `growForInk`, `pageHeightFor` and the peek band sizing must NOT acquire a viewport dependency - adding Strip height to a stored page height changes `scrollHeight` and recreates the very join jump this exists to prevent. Also: the anchor flash now fades on a CSS animation rather than a timer, so nothing waits on a clock that can outlive the page. **With nothing docked every inset is zero and the helper returns exactly what `clientHeight` did**, which is the whole safety argument - proven in a browser: `jumpBottom` produced an identical `scrollTop` (6852) and identical foot position with and without the sheet. Two pane limits stopped a non-zero inset being exercised in-browser and are worth knowing for next time: `requestAnimationFrame` never fires in the preview pane (so the sheet's slide-in never completes there), and an ancestor transform makes `position:fixed` resolve against it, so the sheet renders below the page rather than over it. That case gets its real test in b173. Five stale source-text pins rewritten to the new intent, each keeping the sentence describing the old bug: `chips.mjs`, `joinflaw.mjs` 55, `scrollsim.mjs` 8/9/18 (plus a new 18b for the shared base). Three spans in Codex's `viewport.mjs` pointed at functions this file does not have - `paintBacklinks`, `paintCurrentHeading`, `performUndoJump` - so one span was empty and could never pass and two ran to the end of the file; retargeted at `paintTags`, `paintOutlineHere` and the per-tool-colour marker, and reported. Zero regressions; the only reds left are the three unbuilt forward specs. - *Claude Code (Opus 5)*

- **b171** `17b6d11` - **short notes exist, and they link both ways.** A short note is an ordinary page in a per-notebook **Summary** drawer; what makes it a short note is `covers`, a list of `{noteId, anchorId, notebookId}`. **Ids, deliberately never the label.** `S2P3` is recomputed the moment pages move, so a link stored against it breaks the first time a page is inserted - and breaks silently, which is the worst way. The chip resolves its label fresh on every paint, so moving, renaming or re-filing a page leaves the link landing exactly where it should. `anchorId` means a Cover points at a **spot**, not the top of a three-screen page; `notebookId` rides along so a summary can point into another notebook with no extra feature - that is the class-notebook/my-notebook case working for free. **Nothing is ever tagged**: `Sum up` stamps the page you were standing on, and `+` adds wherever you last came from. Landing rewritten: `scrollToAnchor` used to wait a flat 260ms then look once, so on a slow mount it never landed and you arrived at the top with nothing to explain why; the id is parked in `pendingAnchor` and whichever render actually wins consumes it via `landAnchor()`. `nearestAnchor` now counts sideways as well as down (weighted 0.25, since a page is far taller than wide) - vertical-only made an anchor at the far edge of the same line look nearer than the one under your finger. `copySpotLink` **makes** an anchor when none is within reach instead of silently falling back to the top of the page. `previewHtml(html, mode)`: "peek" keeps links inert (a stray finger on the band below must not navigate you away mid-scroll), "live" keeps them and keeps `sp_` anchors so a link inside a preview can find its place; the two link-stripping paths were merged into one, because two places deciding the same thing is how they come to disagree. The way back is `backTrail`, held **in memory only** - the old design wrote a permanent "back to X" link into the page you landed on, editing a note you never asked to edit and leaving dead links behind once pages moved. `conflicting()` now compares Covers, so two copies whose words match but whose sources differ are treated as a real conflict rather than silently last-writer-wins. New UI: `#coverBand` (COVERS, chips, `+`, `Go to main`), `#sumBtn`, `#srcBadge` (reads "1 summary . 3 working", or doubles as the Back chip). Verified end to end in a real browser: Sum up made a summary in the Summary drawer holding `[{noteId:nt_T, anchorId:sp_..., notebookId:nb_T}]` with **no label stored**; Go to main returned to the source; the badge read "1 summary . 3 working"; tapping it went back to the summary and offered a Back chip. `tests/covers.mjs` (Codex) fully green. Two harness fixes, both reported: `covers.mjs` measured its no-timeout assertion over a 500-line span that swept in the audio follow and two canvas redraws - tightened to the landing path, with a new assertion pinning the park-and-land design; `peek.mjs` extracted `previewHtml(html)` by exact signature - updated, plus four assertions for the new peek/live split. Zero regressions. - *Claude Code (Opus 5)*

- **b170** `1bbdb8d` - **the drawers stay out of the way, through one predicate rather than ten filters.** `isDrawerPage(n, drawerIds)` / `ordinaryPages(notes, sections)` / `ordinarySections(sections)` now answer "is this a page you write on, or one of the drawers" in a single place, and `pageOrder`, `paintNotes`, `paintSections`, `counts`, `notesSnapshot`, `planSecPageNames` and `ensureDefaultSection` all ask it. The Codex spec was right that fixing each painter on its own terms is how the next consumer added gets missed. `worksFor` is checked before the section id so a working page is still one even before its drawer has arrived from another device. Specifics: `pageOrder` (which every page turn, both chips and the whole hand-over walk) no longer yields drawer pages, so a working sheet cannot land in the middle of the lecture you were scrolling; `paintNotes` filters **before** sorting and matching; `counts`/`notesSnapshot` exclude drawers from notebook length while **keeping** stars and bookmarks on working pages in their own lists, because you put them there deliberately; `planSecPageNames` numbers sections by their place among the **ordinary** ones (counting a drawer in would have shifted every section number, renaming every page after it, the first time a notebook grew a Working drawer) and a skipped page no longer eats a page number, so P3 is not followed by P5 for no visible reason; `ensureDefaultSection` will not sweep an unfiled working page into sec0; `deleteSection` refuses a drawer, since moving its pages to sec0 would tip every working page into the ordinary list at once. New: **Source missing - Relink** in the sheet header. A working page whose source page was deleted is not broken and is not hidden - it often holds the only copy of a derivation, worth more than the page it came from - so it says what happened and offers to hang itself off whatever page is open. Verified in a real browser against a notebook holding 1 ordinary page and 3 working pages: the page list shows only the ordinary page, the section list shows `Sec1 (1)` and `Working (3)` with the drawer marked, the drawer is named `Working` and not `Sec 2`, and the notebook badge reads **1**, not 4. `tests/drawers.mjs` (Codex) fully green; `secpage.mjs` and `workpages.mjs` updated for the new intent rather than deleted. Zero regressions - the only reds are the forward specs for b171-b179. - *Claude Code (Opus 5)*

- **b169** `2ea49a2` — **hardening b168 against an adversarial Codex audit. Six real data-loss paths, every one confirmed in the code before fixing and every one re-verified by driving a real browser.** (1) The migration filtered `live` and wrote `deletedAt: null`, so a **tombstoned working page was resurrected** — and would be again on every device the old row reached; tombstones now migrate as tombstones, ink included. (2) It built the new record field by field, so **any field it did not know about was dropped**; it spreads the old record first and overlays the page's own fields. (3) It only wrote an ink asset `if (p.strokes.length)`, so a page whose strokes had all been **rubbed out lost its erasure map** and would un-erase the lot on next read; the test is now "is there any ink data at all". (4) The ink asset took `newId("ink")`; the id is derived (`ink_<pracId>`) so a second pass cannot leave two. (5) **The `workingMigrated` flag was a trap** — it stopped the scan, and the scan is the only thing that catches an old row arriving late from sync or a restored backup. Flag removed; the scan is cheap because a row that already has a page is skipped on sight. **Proven in-browser: a row seeded after migration had already run was picked up on the next boot with nothing duplicated.** (6) `practicesFor()` returns notes now, so `deleteNote`/`deleteNotebook`/`restoreNote`/`restoreNotebook` were **writing page records into the old `practices` store**; none of the four touches it any more, and one pass over the notes suffices because a working page is one of them. Also: boot and old-backup import share **one** converter (`practiceToNote`/`practiceToInk`); import converts legacy `practices` rows and format-1 `scratch` into pages instead of a dead store; `exportBundle` no longer ships legacy rows beside the pages they became (a backup carried both halves of every sheet); `practices` dropped from `SYNC_STORES`; `serializeBody` split into `serializeHost(el)` so the sheet saves **scrubbed** markup instead of raw innerHTML with dead object-URL `<img>`s and rendered KaTeX; `cloneAsset` keeps the **blob and crop original** the old field-by-field copy silently dropped (duplicating a page lost its pictures); `duplicateNote` clones working children with `worksFor` remapped plus their assets; `duplicateNotebook` preserves section `kind` (a copied Working drawer came back ordinary and emptied into the page list); the sheet **Copy** button read `src.strokes`, which no longer exists, so it copied nothing — it reads the live surface now; `practiceAll` orders by parent page then sheet number, orphans last. `tests/working.mjs` (Codex) fully green; `workpages.mjs` updated. Zero regressions; the only new reds are the five forward-spec suites for b170-b179. — *Claude Code (Opus 5)*

- **b169** `2ea49a2` — **hardening b168 against the Codex audit. Six real data-loss paths, all confirmed in the code before fixing and all re-verified in a real browser.** (1) The migration filtered `live`, so a **tombstoned working page was resurrected** on every device the old row reached; it now migrates `deletedAt`/`deletedVia` as they are. (2) It built the new record field by field, so **any field it did not know about was dropped**; it now spreads the old record first and overlays the page's own fields. (3) It only wrote an ink asset `if (p.strokes.length)`, so a page whose strokes had all been **rubbed out lost its erasure map** and would un-erase the lot; the test is now "is there any ink data at all" (strokes, removed, restored or h). (4) The ink asset used `newId("ink")`; the id is now derived (`ink_<pracId>`) so a second pass cannot leave two. (5) **The `workingMigrated` flag was a trap** — it stopped the scan, and the scan is the only thing that catches an old row arriving late from sync or a restored backup. The flag is gone; the scan is cheap because a row that already has a page is skipped on sight. **Proven in-browser: a row seeded after migration was picked up on the next boot with nothing duplicated.** (6) `practicesFor()` returns notes now, so `deleteNote`/`deleteNotebook`/`restoreNote`/`restoreNotebook` were **writing note objects into the old `practices` store**; all four no longer touch it, and one pass over the notes is enough because a working page is one of them. Also: boot and old-backup import now share **one** converter (`practiceToNote`/`practiceToInk`) — import converts legacy `practices` rows and format-1 `scratch` into pages instead of routing them to a dead store; `exportBundle` no longer ships the legacy rows beside the pages they became (a backup carried both halves of every sheet); `practices` dropped from `SYNC_STORES`; `serializeBody` split into `serializeHost(el)` so the working sheet saves **scrubbed** markup like a note instead of raw innerHTML with dead object-URL `<img>`s and rendered KaTeX; `cloneAsset` keeps the **blob and the crop original**, which the old field-by-field copy silently dropped — duplicating a page lost its pictures; `duplicateNote` clones working children with `worksFor` remapped and their own assets; `duplicateNotebook` preserves section `kind` (a copied Working drawer came back as an ordinary section) and remaps internal `worksFor`; the sheet **Copy** button read `src.strokes`, which no longer exists, so it copied nothing — it now reads the live surface and clones pictures; `practiceAll` orders by parent page then sheet number, orphans last. `tests/working.mjs` (Codex) fully green; `workpages.mjs` updated. Zero regressions — the only new reds are the five forward-spec suites for b170-b179. — *Claude Code (Opus 5)*

- **b168** `55d05ee` — **working pages are ordinary pages now.** They used to be records in a `practices` store of their own, which kept them second class for ever: no scrolling from one into the next, invisible to search, no bookmark, no tag, no recording. They are now notes in a per-notebook **Working** drawer (a section carrying `kind:"working"`, made on demand, ordered `9e14` so it settles at the foot of the list) and point back at the page they were started from through the new `worksFor` field. **Ids are preserved exactly** — `span.pracpin[data-pracid]` still resolves, so every working marker already sitting in the notes keeps opening its sheet untouched. Ink moved out of the record into a `kind:"page"` asset, where an ordinary page keeps its ink, so `openPractice`/`gotoPracPage` now fetch it (blank-then-fill, guarded by `pracSeq` + a record-id check, or the sheet you closed paints over the one you opened). `savePractice` sequences the words and the ink deliberately — run side by side they both read-modify-write the same note and the second undoes the first. `DB_VERSION` 4→5 for the `notes.by_works` index (an ordinary page has no `worksFor`, so the index holds working pages and nothing else). `migrateWorkingToNotes()` runs once at boot, before anything paints, guarded by the `workingMigrated` meta flag and by an id-already-present check; it **leaves the old records in place** rather than erasing them — they are what an old backup still expects and they are the way back. `counts()` and `planSecPageNames` now skip the drawer, so a notebook does not read as twice its length and a working page is never renumbered out of its `S1P3w1` name. Verified in a real browser: two seeded old-format records became pages with the same ids, ink intact (2 and 1 strokes), named `S1P3w1`/`S1P3w2`, filed in the drawer, found via the index, and a second boot changed nothing. `tests/workpages.mjs` new; `secpage.mjs` + `sections.mjs` updated for the new intent. Zero regressions against b167. — *Claude Code (Opus 5)*

- **b167** `495f428` — finger-scroll freeze/jump at a page join on Windows (Bug E). Two causes, both flagged by the Claude workflow and Codex. (1) While a page remounted, `fingerPanMove` held the page DEAD STILL (to dodge the 900px absolute-pan throw) — on a slow/cold Windows mount that still window is a visible freeze under the finger, then a jump. It now BANKS the finger travel (`handover.fingerPanY/X += clientY-prevY`), keeps tracking velocity, and `finishHandover` adds the bank in ONE write after it has re-anchored (per-frame writes during the swap would fight the re-anchor into a shiver, which is why the old code froze instead). `tests/fingerbank.mjs` proves the banked total moves the page identically to the normal branch. (2) Lifting the finger mid-swap called `startGlide()` immediately, and that glide fought `finishHandover` for scrollTop = the shiver/jump on release at a join; it now hands the throw to `handover.glideCarry`, which `finishHandover` already starts as a damped (x0.7) glide once the page is settled. Non-busy finger scroll is untouched. scrollstones/joinflaw/fingerjoin/scrollsim/scrollfreeze-sim + fingerbank green. Device-confirmable on the Windows tablet. — *Claude Code (Opus 4.8)*
- **b166** `b3882bf` — chip freeze/jump staircase on Windows (Bug D; P0 for both Claude-workflow and Codex). The `force || gap>=2` far-seek in `chipSeek` called `openPage()` gated only against the SAME target; a moving finger changes the target each frame, so it overwrote `pendingId` and started a new render every time, and `renderSeq` cancels the previous before it mounts — the page froze while the label counted 6->8->11, then jumped when the finger paused (worst on Windows: one mouse-move per frame + throttled frames on an occluded/second-screen window make the finger skip >=2 pages between seeks, staying in this branch). Now single-flight: `if (chipLoading()){ if(pending===target) return; if(!force) return; }` BEFORE the openPage, so one load lands at a time and the chase heads for the latest target once it mounts; release supersedes a stale in-flight load ONCE (also stops the release restarting a nearly-done render = the snap-back). Mapping/handover/re-anchor untouched. tests/chipsingleflight.mjs (decision transcription + source) + all scroll suites green. Real Windows-throttle benefit is device-confirmable. — *Claude Code (Opus 4.8)*
- **b165** `efbdc11` — Windows pen-down delay (Bug B). No hover pre-roll on Windows means the contact `pointerdown` was the first pen event, and it ran the panel fold (`setFocus`+`applyPanes`+`buildFavBar`) synchronously before the first paint — trapping the ink and the AUTO→PEN switch behind it. Once folded (the common case; a pen leaving does not unfold), that is no-op churn: now the whole fold block is skipped when `panelsHidden()` (guarded so pinned panes still work). A GENUINE fold stays synchronous (Codex: never fold mid-stroke — it changes #paper width and would jump the stroke coordinates). Plus a `fullReqPending` single-flight guard on `enterFull()` so the b159 keep-full listener + `maybeAutoFull` do not both fire requestFullscreen on one nib-down. Cross-checked Claude-workflow + Codex (both high/med-high). tests/penfold.mjs pins it. Verify latency on the tablet (headless cannot time pen hover). — *Claude Code (Opus 4.8)*
- **b164** `76da69a` — the three left-edge arrows (`#edgeStack`: edgeList/edgeSec/edgeRail,
  the handle that expands a folded rail) stay visible in Immerse (Bug F, both platforms).
  `paintEdge()` hid them with `stack.hidden = !(state.note && immerse !== "1")`, so entering
  Immerse — the one place every bar is gone and these arrows are the only way back — removed
  them. Now `stack.hidden = !state.note`, matching Focus mode; Immerse still hides bars/panes
  via untouched CSS. Browser-verified: note open + immerse on → edgeStack.hidden===false, all
  three arrows present. tests/edgearrows.mjs pins it. — *Claude Code (Opus 4.8)*
- **b163** `b77b939` — writing no longer jumps up when the pen touches (Bug A, Windows) and the "Panels folded" notice stops crying wolf (Bug C, both). A: `#modeChip` (`.chip`, no fixed width) changed "AUTO"(4ch)->"PEN"(3ch) on pen-approach, narrowing `.topright` ~7px, moving the flex-wrap break so on a narrow window "Data" dropped from row 2 to row 1, `.top` lost a row and the writing shifted up (Android buttons are narrower so row 2 just went 3->2 items, row count unchanged -> no shift). Fix (CSS only): `#modeChip{min-width:52px;text-align:center;box-sizing:border-box}` + `#saveWord{min-width:66px}` so both keep constant width whatever the pen/save state -> constant header height/row-count. Browser-verified at 900px: `.top` height = 101px for AUTO/PEN/WRITE/TYPE and ready/unsaved/saved. C: penDetected re-fires on every hover-return, so `hint("Panels folded")` popped even when already folded; now captured `wasFolded = panelsHidden()` before the fold and gated `if (allFree && !wasFolded)`. tests/topbar.mjs pins both. — *Claude Code (Opus 4.8)*
- **b162** `073cb74` — cross-page ink SHIFT + phantom line reveal at a join (Bug G, both platforms) is gone. The preview-band ink canvas (`.peekink` inside `.peekpage`, a centered max-width:794 sheet) painted page-x=0 at the SHEET left, while the live `#inkLayer` (full pane) paints page-x=0 at `#paper` left — so peek ink was one centering-margin too far right (the sideways jump at the join) and the sheet-wide canvas clipped the rightmost strokes (the "5th line reappears when it goes live"). `paintPeekInk` `fit()` now translates the peek ink origin left by that margin: offX = (peekpage.left - paper.left) * (clientWidth/rectWidth) (the ratio converts to the canvas pre-zoom units, so it holds at any zoom). Height parity was already correct. Browser-verified end-to-end (tests/peekink-browser.mjs): a page-x=400 stroke renders at screen-x 860 in BOTH peek and live (0px; would be 1033 unfixed). NOTE for other tools: a stale SW in the headless Chrome serves old builds — unregister SW + clear caches at test start. — *Claude Code (Opus 4.8)*
- **b161** `2192b5b` — completes the tablet-update fix (with b160). install now fetches the
  shell via `new Request(u, {cache:"reload"})` so a worker installing right after a deploy
  cannot bake the OLD index.html into the NEW cache (GitHub Pages holds HTML ~10 min);
  index.html adds a one-shot `controllerchange` auto-reload (guarded by `hadController` +
  `window.__swReloaded`, so only a real update reloads, never first install, never a loop),
  so a freshly-activated worker's build shows without the user finding the notice.
  tests/swshell.mjs pins both. — *Claude Code (Opus 4.8)*
- **b160** `677d3e9` — the tablet now actually updates to new builds. `sw.js` served the
  whole shell CACHE-FIRST, so an installed Android PWA kept serving the `index.html` it
  first cached (sync still worked because it hits a different origin, which is why "sync
  works but the build won't update"). A browser TAB updated because it re-checks the SW on
  every reload; an installed PWA checks rarely. Fix: the shell (navigate / `index.html` /
  `sync-client.js` / manifest) is **network-first** (fresh when online → GitHub Pages 304s
  make it cheap; cache is the offline fallback), static assets stay cache-first, and
  `index.html` now forces `reg.update()` on load and on visibility→visible. One-time: the
  currently-stuck tablet must fully close/clear-site-data/reinstall the PWA once to drop the
  old cache-first worker. tests/swshell.mjs pins it. This is the BASELINE for the b159 bug
  batch (A–H) — the tablet must reach new builds before the rest can be tested.
  A parallel read-only workflow (Claude Code) + Codex are diagnosing A–H. — *Claude Code (Opus 4.8)*
- **b159** `fe9cae5` — a full-screen toggle now lives in the shortcuts bar (`#jumpFull`,
  4-corner icon). It owns "keep full screen" mode (`cfg.fullLock`, which already made
  writing fill the screen). Tapping: on → enterFull + fullLock=true; off → exitFull +
  fullLock=false, reflected in the top Full button too. While the mode is on, a
  capture-phase document `pointerdown` (skipping `#jumpFull`/`#fullScrBtn`) calls
  `enterFull()` whenever the browser has dropped full screen — because an app-switch or
  Home drops it and the Fullscreen API only re-grants from a real gesture, so a page
  genuinely cannot auto-restore on its own; the next touch is the earliest it can. This
  is the honest ceiling of "always full screen even after returning". Browser-verified
  the toggle flips aria-pressed/cfg state (tests/fullscreen.mjs source-pins it); the
  actual full-screen FILL is device-only (headless Chrome can't real-fullscreen). NOTE
  for testing: the app must be an installed PWA or a normal Chrome tab for
  requestFullscreen to hide the chrome. — *Claude Code (Opus 4.8)*
- **b158** `3e4e055` — Settings no longer mistouches while you scroll. Dragging to scroll
  the list used to flip a checkbox/dropdown the finger started on. Fix: `touch-action:pan-y`
  on the whole `.dlg-body` (a vertical drag scrolls, never toggles) + a capture-phase guard
  in `wireSettings` that swallows the click if the finger moved > 10px between press and
  release (a still tap still toggles). Controls also got bigger padded tap targets
  (`.settings .check` padding + `:active` feedback). Browser-verified
  (tests/setscroll-browser.mjs): drag-on-checkbox does not toggle, tap does. Only the
  scroll-mistouch half of the Settings ask is done; a full visual redesign is deferred to
  a dedicated pass (too big/subjective to ship blind). — *Claude Code (Opus 4.8)*
- **b157** `3a6eb01` — cropping an attached picture now reaches other devices (before, the
  uncropped one synced but the crop did not). A picture travels as `imgdata` chunks
  keyed `assetId:i`; cropping to FEWER chunks overwrote `assetId:0` but left the old
  higher-index chunks orphaned on the server, and the 120s pull look-back re-fetched
  them next to the new chunk. `joinImageData`'s old "chunk count must equal n" test then
  refused to glue (three on hand, n=1), so the crop's bytes never landed — only its
  width/height did (LWW light record), which is exactly "it still looks uncropped".
  `joinImageData` now reads n from `assetId:0` (always the latest push) and glues just
  the first n chunks, ignoring stale extras. Reproduced and verified end-to-end with a
  real 2-device sim over sync-client.js (tests/cropsync.mjs); syncpics/sync still green.
  NOTE (future cleanup, not shipped): the orphan chunks still linger on the server and
  get re-pulled within the look-back — harmless now, but a push-side tombstone of
  indices ≥ new-n would save the bandwidth. — *Claude Code (Opus 4.8)*
- **b156** `10e8eab` — the top header no longer overflows on a narrow window. The action
  buttons (`.topright`: Settings, Data, Sync, Full, Tabs, Jump, Quick, Dark, …) were a
  single non-shrinking row (flex:none), so on tablet-portrait width they ran off the
  right and the overflow pushed a page-wide grey strip. Now `.topright` is
  `flex:0 1 auto; min-width:0; flex-wrap:wrap; justify-content:flex-end` (shrinks, wraps
  right-aligned so the last buttons drop to a visible second row) and `.top` has
  `overflow:hidden` (residual never becomes a sideways page scroll). Browser-verified in
  headless Chrome (tests/topbar.mjs source-pins it): at 900px page overflow=0 and
  Settings+Data are on-screen (row 2); at 1400px it stays one row. — *Claude Code (Opus 4.8)*
- **b155** `0a6d987` — the two floating bars (favourites `#favDot`, shortcuts `#jumpDot`)
  no longer jump to the top-left corner when you minimise then re-open them. Root: the
  dot opens on a ~400ms hold (`onTap` → `favMin=false` → `buildFavBar` HIDES the dot,
  shows the bar); the `pointerup` that followed ran `endDot`, which read the now-hidden
  dot's `getBoundingClientRect()` (0,0 for a hidden element) and saved it as the bar's
  position — and `setPos` even moved the just-shown bar straight to 0,0. Fix: `endDot`
  records a position only for a real drag — skips a hold-to-open (`wasOpen`) and any
  0,0/hidden rect. One fix covers both bars (shared `bindDotDrag`). Browser-verified
  (tests/bardot-browser.mjs: minimise → hold-open → bar returns to 240,360, not 0,0)
  + tests/bardot.mjs. — *Claude Code (Opus 4.8)*
- **b154** `6ec559d` — chip-scroll SPEED is more even. User feedback on b153: dragging a
  chip, the scroll is slow inside a page then speeds up when the neighbour appears.
  Cause: the body maps the band to `(pageSpan*zoom − viewport)` while the join crammed
  the leftover screen + a fifth-of-the-band reveal into a tiny slice, so the join ran
  ~5–7× faster than the body (worst on short pages). Fix widens the reveal to
  `evenReveal = 0.70*view*bw/(full−view)` (capped at 0.5·bw, floored at the old 0.20),
  so the neighbour slides in at the body's own speed. Speed-only tweak to b153's reveal
  WIDTH — mapping/peek/re-anchor untouched, so no bounce/hang. VERIFIED in headless
  Chrome (tests/chiprate-browser.mjs + chipseam-browser): seam 0px, sec fwd/back +
  book fwd cross cleanly (pageChanges=1), steady body+join rate ~uniform. The FULL
  uniform-mapping rework (needed for pages that fit on the screen) is deferred, see
  Part 1. — *Claude Code (Opus 4.8)*
- **b153** `eedcef0` — the multi-page chip FREEZE is gone (Grok F3 / Codex "S1 400ms
  stall"). A held chip is not `pan.on`, so it wrongly inherited the full 400ms fling
  anti-bounce cooldown (`handover.until`) and stalled at every second join while its
  number ran on ahead; b152's far-seek then jumped to catch up. Fix is one gate in
  pageHandover: `if (!chipDrag && Date.now() < (handover.until||0)) return;` — a
  chip has no momentum to bounce with, and `handover.busy` (cleared one rAF later in
  finishHandover for a held chip) is the real single-flight lock, so it crosses each
  join promptly. `chipDrag.join` still carries the scroll so the opposite direction
  cannot re-trigger. Slow drag = every page shows; fast drag = still direct-seeks to
  the finger's page and lands there on release (no snap-back). Rewrote the three
  proof suites (scrollsim #4, scrollfreeze-sim, pagetag) + scrollstones F to the
  fixed intent, keeping the old-bug sentence. STILL OPEN from the 3-tool synthesis:
  S1 join-slope clamp, S2 chipLand-vs-seam, S3/S8 sec-chip neighbour list,
  S5 dual-seek, Codex flush-before-direct-openPage safety. — *Claude Code (Opus 4.8)*
- **b152** `62a85cf` — chip drag no longer freezes on one page or snaps back on
  release. Root causes: chipSeek ignored its `force` arg (release seek was skipped
  → snap-back), and multi-page moves relied on the gated per-page handover cascade
  (froze). Fix: on release OR when the chip points >1 page away, seek straight to
  that page past the cooldown/busy gate; the one-page-neighbour peek path (grey
  join) is untouched. Still refining: a fast multi-page drag jumps ~2 pages at a
  time — near-neighbour scroll continuity is the next target (3-tool synthesis with
  CODEX/GROK-SCROLL-FINDINGS). — *Claude Code*
- **b151** `a1e180a` — un-erasing (Undo of an erase) no longer vanishes after sync:
  each un-erase records a `restored` stamp that beats the erase tombstone, per
  stroke id, in both the app and sync-client.js mergeInk. Found by a sync bug-hunt
  (silent handwriting loss). tests/sync.js covers erase→undo→re-erase. — *Claude Code*
- **b150** `01a1517` — "Erase all handwriting" button in the eraser options
  (reuses the undoable S.clear; one Undo restores). Opens from the floating
  favourites bar's eraser. — *Claude Code*
- **b149** `75847fa` — Full button gains a long-press lock (highlights when locked);
  only while locked, writing/typing auto-enters real Chrome full screen; short tap
  still toggles, "Exit" comes back, second long-press unlocks. cfg-guarded (cfg is
  defined below the button code). — *Claude Code*
- **b148** `a062d2c` — Pictures copy between devices; a tablet picture no longer
  vanishes on reload; missing slot no longer eats the next picture. — *Grok Build*
- **b147** `3233b3e` — Home folder grid, top Sync/Full/Tabs, tab-strip Home/+, keep open
  notebooks and place on Chrome reload, collapsible recent/lists. — *Grok Build*
- **b146** `fafc823` — pull cursor no longer uses server "now", so a new section is not
  skipped while its page arrives unfiled (Sec4). One re-pull on upgrade. — *Grok Build*
- **b145** `44f958d` — sync hardening: visible Sync chip, retry backoff, incremental
  push, don't yank the page while writing. — *Grok Build*
- **b144** `a3cd605` — wire light sync: Settings URL+password (never in the public app),
  pull/push via the live Worker, ink erase tombstones. User pastes the
  password on each device. — *Grok Build*
- **b143** `c90bce0` — audio-less daily backup (notes + handwriting + pictures;
  class recordings left out so a ~15GB library can still be saved). Restore
  keeps recordings already on the device. Confirm restore on the tablet before
  wiring sync. — *Grok Build*
- **b142** `3b265a5` — measured real chip-join geometry and preserved the same
  screen seam through both-direction remounts; native-touch browser regression — *Codex*
- **b141** `d3f5b4f` — chip drag crosses a join like a finger (peek band + normal
  handover): no freeze, grey divider shows during the crossing — *Claude Code*
- **b140** `3a9d275` — chip drag seeks straight to the finger via a frame loop:
  killed the freeze/count/jump staircase, no page skip — *Claude Code*
- b139 `ae23ba4` — hold-to-open dots, folder vs book icons, Chrome-like notebook
  tabs — *Grok Build*
- b138 `9a07514` — lasso corners keep aspect, small boxes drag, undo covers lasso
  edits — *Grok Build*
- b137 `73a68af` — chip and finger show the page join; lasso corners work without
  minus — *Grok Build*
- b136 `c268f43` — working sheets fold over the page again, with a named chip — *Grok Build*
- b135 `21454bf` — rough working is a real page in the notebook flow — *Grok Build*
- b134 `d7f47c2` — chip drag shows the page join instead of jumping over it — *Grok Build*
- b133 `d340300` — keep scroll momentum through a page join, hide empty-page hint — *Grok Build*
- b132 `44ba643` — chips sit on the edge, overlap, and tuck after a second — *Grok Build*
- b131 `5378bde` — lasso typed blocks can be dragged, and a tap away drops them — *Grok Build*
- b125–b130 — S Pen side button rebuilt (pointer renamed "eraser" was the root
  cause), one eraser gate/clock/memory; finger-fling and chip join fixes; page
  opens at its own top; tests moved into `tests/` — *Claude Code + Grok*
- b119–b124 — earlier chip/lasso/eraser/scroll fixes — *mixed*

> Older history and the full reasoning behind each invariant live in `AGENTS.md`
> and in git commit messages (they explain *why*, not just *what*).
