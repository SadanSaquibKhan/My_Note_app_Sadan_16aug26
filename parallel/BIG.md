# The big reading: 24 helpers at once, until 23:50 on 30 Dec 2026

> **Changed at 23:20 on 30 Dec:** the three (A, B, C) run as chats in the cloud, **without write access to GitHub**. Their prompt counts before this file: instead of pushing, they save `git bundle` files in the owner's Google Drive (folder `1_2_Margin_night_bundles_30dec26` in his coordinator folder), nothing is released in the night, there is no lock, and what this file says about Windows and folders on his PC does not apply. Chat MG-01 joins and releases everything on 31 Dec.

Written 30 Dec 2026, 23:15, by chat MG-01. **Session C** does this, beside A and B (`parallel/NIGHT.md`). The owner wants the window that ends at **23:50** used completely, with work that is worth it:
until then **speed and quality come first, tokens last**. After 23:50, his words: **"the quality and tokens optimisation and speed all equally prioritised"**: C finishes what is open, releases, hands over and stops.
Public repo: no names, no private addresses, no keys.

**The aim:** somebody has read every line of Margin, every fault found has a proof, the small sure ones are repaired by 23:50, and A and B get a list in the right order.

## Session C, step by step

1. **At once (3 minutes):** working copy `1_2_Margin_code_30dec26/C`, branch `claude/night-c` from `main`. A copy for every helper outside Google Drive:
   `for n in 01 02 … 24; do git worktree add -q "$HOME/.margin_big_30dec26/$n" -b claude/big-$n origin/main; done` (writing there is refused: `1_2_Margin_code_30dec26/C-copies/`). Read only this file; not the whole repo first.
2. **Start all helpers in one message, in the background** (as many at once as the app allows, the rest as soon as one is done; 01 to 13 first). **Models (his word, 23:16):** Opus for 02 to 20 and 23, for every repair and every doubter that looks at code; Sonnet for 01, 21, 22, 24, for searching, lists, texts and simple tests; Haiku only for watching test runs and collecting results, never for judging code. Effort High, not Max. Each gets: its number, its copy, its row from the tables below, and "Rules for a helper" word for word.
3. **While they work:** `node tests/all.mjs --baseline plain` on this PC. As each helper returns: a **doubter** (a fresh helper) reads the change and tries to break it: is the fault real? does the test really fail on b246? what else uses this code?
   Only what survives is merged into `claude/night-c`, one branch after the other, `plain` after every merge.
4. **At 23:50** the app may stop in the middle and go on by itself. Everything is on GitHub by then, because helpers push after every finding. Afterwards start again only helpers that were cut off, at most four at a time.
5. **Then:** `parallel/BIG-RESULT.md`: one table of all findings (number, severity, place, one sentence, proof, state), sorted: could lose something, blocks writing, bothers daily, rare. Lines "For A", "For B", "Waits for him".
   Complete run (`node tests/all.mjs`, then `--side`), release as in `NIGHT.md` (lock; **at most two builds**), list handed to A and B, wake-up deleted, last message, **stop, by about 02:00.** C starts nothing new.

## Rules for a helper (give them word for word)

- You read one part of Margin, a handwriting note app in one file, `index.html`. The user writes by hand every day, on a Galaxy Tab S10+, upright (876 x 1351), S Pen; also on Windows. His notes exist only on his devices: **a fault that can lose or change something he wrote counts more than all others together.**
- First `AGENTS.md` (short). Then **your part completely, every line** (`Read` with offset and limit; the lines 2981 and 2983 are libraries, never open them). When something looks wrong: read who calls it, and `grep` in `RULES.md`, because many strange lines are there on purpose.
- Look for: a way to lose or double something · an error that nobody sees (an empty `catch`, a promise without `catch`) · a state that never ends (a flag, a timer, a hidden window that still catches the pen) · two things at once (pen and scroll, sync and writing, two windows, a slow disk) ·
  the empty, the very large, the strange (no page, 5,000 strokes, a title of 300 letters, emoji, Hindi, another year, another time zone) · work repeated at every move of the pen · something made and never given back (canvas, listener, object URL, timer) · words on the screen that are wrong or hard to understand.
- **Write every finding down at once**, in your copy, `parallel/big/NN.md`, and push (`git push origin HEAD:claude/big-NN`):
  `NN-1 · could lose something / blocks writing / bothers daily / rare · index.html:12345 · what he does, what happens, what should happen · proof · state`.
  Honest: "proved by tests/big-NN-….mjs" or "only read, not proved". Better five sure ones than thirty guesses. Leave out style and taste.
- **Then prove and repair the best ones, three at the most:** a test `tests/big-NN-name.mjs` that **fails on b246**, the smallest possible change inside your part, the test passes, `node tests/all.mjs plain` as before, commit, push. For a browser test look at a small existing one (`tests/README.md`). One browser at a time for each helper; a test that fails only because the PC is busy: once more, alone.
- **Never:** change how notes are stored, merged or deleted · change how the pen, scrolling or zoom feel (write it down with its proof instead) · touch `BUILD`, `CACHE`, `news.json`, `HANDOFF.md`, `tests/known.txt` · force a push · touch anything in the owner's other folders · put private things into the repo.
- **`sync-server/`, `sync-client.js`, `claude-link/` belong to session A tonight:** findings only, marked "For A".
- Last line of your file: `READ COMPLETELY: <from>-<to>`, or honestly how far you got. Your answer to session C: at most 15 lines.

## The parts: everything is read once, line by line

| | lines of `index.html` (b246) | what stands there |
|---|---|---|
| 01 | 1-4247 | the looks (CSS) and the skeleton of the page |
| 02 | 4248-7399 | the core: notebooks, sections, pages, short notes, versions, page to Markdown, figures (first half) |
| 03 | 7400-10273 | figures (second half), ink on the disk, deletion marks, export and import, the lamp for saving, a storage that does not open |
| 04 | 10274-14455 | folders and windows for notebooks, full screen, the pen's geometry, tidying of shapes, cutting strokes |
| 05 | 14456-18453 | pens, tape, eraser, scrolling, zoom, pages one under the other, main notes that follow |
| 06 | 18454-22107 | settings, a notebook's paper, one step back, bar of favourites, bar of shortcuts, lasso, outline |
| 07 | 22108-25873 | the pen's side button, typing at a place, pictures, crop, printing, links, the beginning of recording |
| 08 | 25874-29498 | recording and hearing it again, search, checklists, zoom of a page, the page in hand |
| 09 | 29499-33109 | the sheet of short notes, folding bars, ruler, find, one history for text and ink, typed shorthand, status in words |
| 10 | 33110-35384 | the newer interface: tools, open notebooks, settings' first page, page list, shelf, a piece of the page |
| 11 | 35385-37428 | files that become pages, giving pages to Claude, speaking, "What he wants changed", start of the app |
| 12 | `sync-client.js`, `sync-server/worker.js`, `sw.js` | the way between two devices; offline and updates |
| 13 | `claude-link/worker.js` | the link for Claude: may it really only read and add? what does it answer to a wrong key, a huge page, a strange name? |

## The questions that run through everything

| | question | how |
|---|---|---|
| 14 | **How can something he wrote get lost?** | follow a stroke, a word, a picture, a recording from the hand to the disk; at every step: what if the device is full, the tab closes, the disk answers late or with an error, a second window is open? Every place gets a test or a finding |
| 15 | **Two devices** | made-up histories at random (1,000 runs, seed printed): two devices change, delete, move, are offline, have wrong clocks; at the end both have the same, nothing is missing that nobody deleted. Findings only |
| 16 | **One step back** | 300 random actions of all kinds (write, erase, move, type, picture, tape, new page, delete page, short note), then everything back, then everything forward: every state exactly as it was |
| 17 | **Pen and speed** | a page with 5,000 strokes, a notebook with 300 pages: what runs at every move of the pen, what takes longer than 16 ms, what grows during an hour of use (canvases, listeners, timers, object URLs). Numbers |
| 18 | **Scrolling and zoom** | at random, upright and sideways, with new seeds, longer than the old tests: jumps, white areas, writing that is missing for a moment, a place that is lost. Findings only |
| 19 | **Nothing from outside may run** | every place where markup goes in (`innerHTML`, `insertAdjacentHTML`, `document.write`, `srcdoc`, links with `javascript:`), 60 known tricks through paste, file, title, tag, sync, shared text |
| 20 | **Every file** | md, html, svg, csv, docx, zip, pdf, pictures, a backup: broken, empty, 300 MB, wrong ending, locked. Nothing lost, one plain sentence, a way on |
| 21 | **The words on the screen** | every text the app shows, also the rare messages: simple English, one word for one thing everywhere, no word of programmers, no wrong spelling. Repair them (texts only; a test that looks for the old words moves with them) |
| 22 | **For everybody** | names on all buttons, contrast 4.5 to 1 in light and dark, reachable by keyboard, places to touch at least 40 px, text at 200 %, less motion |
| 23 | **The first five minutes of a stranger** | empty app at 876 x 1351 and on a laptop, with pictures of every step: what is not understood, what is in the way, where does somebody get lost? |
| 24 | **What does no test ever run?** | Chrome's own coverage (`Profiler.startPreciseCoverage`) over the complete run: which functions never run? First the ones that touch notes: tests for the five most important |
