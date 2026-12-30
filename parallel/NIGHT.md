# The night of 30 Dec 2026: two sessions side by side, until Margin is ready for other people

> **Changed at 23:20 on 30 Dec:** the three (A, B, C) run as chats in the cloud, **without write access to GitHub**. Their prompt counts before this file: instead of pushing, they save `git bundle` files in the owner's Google Drive (folder `1_2_Margin_night_bundles_30dec26` in his coordinator folder), nothing is released in the night, there is no lock, and what this file says about Windows and folders on his PC does not apply. Chat MG-01 joins and releases everything on 31 Dec.

> **Until 23:50 on 30 Dec there are three (his wish, 23:08):** he wants the window that ends then used completely, speed and quality before tokens. **Session C** reads the whole code with 24 helpers (`parallel/BIG.md`), folder `1_2_Margin_code_30dec26\C`, branch `claude/night-c`; after 23:50 it only finishes, releases and stops (about 02:00).
> Until 23:50 A and B may each have **up to four helpers at once**, for pieces that do not touch each other: A for example the server (step 1b), an attacker's tests written only from the design by somebody who has not seen the code, point 3 (wrong attempts), point 8 (disasters). B the bad moments of point 12, three for each helper.
> **B leaves points 11, 15, 17 and 18 to C at first** and begins with 10, 12, 16, 13, 14. When `parallel/BIG-RESULT.md` is there, its lines "For B" and "For A" go into the plans of the two, the ones that could lose something first.
> **After 23:50, his words (23:12): "the quality and tokens optimisation and speed all equally prioritised".** That means: as a rule one helper at a time in each lane, two when the pieces do not touch each other and it costs hardly more than one after the other · the strongest model for finding causes, saving, sync, the pen; Sonnet for searching, lists, texts and simple tests, Haiku only for watching test runs and collecting results, never for judging code; effort High, not Max · a helper gets exactly what it needs (file, lines, question) and answers in at most 15 lines · `grep` and line ranges instead of whole files · never wait for a long test: it runs in the background while the next piece goes on.

Written 30 Dec 2026, 23:00, by chat MG-01. Both sessions run in Claude Code on the owner's Windows PC, in his other Claude account. He sleeps: **nobody answers.**
Public repo: no names, no private addresses, no keys, no prices. The pieces A1, B3 … are described in `parallel/NEXT.md`; steps 1b to 6 in `parallel/ACCOUNTS.md` on `claude/accounts`.

His words for this night: "make everything perfect in my app and make it production ready" · "really useful, important work, not just working to reach the target" · "leave no stone unturned" ·
"while working the sessions should be able to keep updating their plan for better work".

## The clock

The usage comes in windows of five hours. **Seen on his usage page at 23:06 on 30 Dec, so do not ask him again:**

| | when | what |
|---|---|---|
| **R1** | 30 Dec, **23:50** | the present window ends, hardly anything of it was used; the work simply goes on |
| **R2** | 31 Dec, **04:50** | second reset, the work goes on by itself |
| **the end** | 31 Dec, **09:30** | **his week of usage ends.** Whatever R3 says: at 09:30 nobody works any more. What is used later comes out of the next week, and that one he needs himself |
| **R3** | 31 Dec, **09:50** | third reset; at **10:00** one single message, nothing else |

(Did the sessions start only after 23:50? Then the window began with the first message: R2 = that + 5 h, R3 = + 10 h, the message ten minutes later. The end stays 09:30.)

- At the limit of a window the app waits and goes on by itself after the reset. As a second safety each session wakes itself every hour (`CronCreate`, recurring, any minute but :00 and :30): "Night work: if you are idle and it is before 09:30 on 31 Dec,
  go on with the first open piece of your lane. After that: delete this wake-up and stop."
- **The week can run out before the night does, and then nothing goes on by itself.** So nothing important waits for the end: push after every step, and the page for him (see "Handing back") begins with the first release and is brought up to date after each one.
- **From R2 on: first the handing back**, then further pieces.
- **At 09:30** both have deleted their wake-up. A session that finds itself awake after that does nothing but delete the wake-up and write "Night over."
- At 10:00 one single message goes out by itself, placed by session A at the start as a one-time scheduled task of the desktop app, exactly in his words and nothing else: `hi dont autoresume`. It only opens the next window.

## Two lanes, so that nobody stands in the other's way

| | **Session A: other people, server, safety of the notes** | **Session B: the app itself, seen by a stranger** |
|---|---|---|
| Folder | `1_2_Margin_code_30dec26\A` | `1_2_Margin_code_30dec26\B` |
| Branch | `claude/accounts` until part A is out, then `claude/night-a` | `claude/night-b` |
| Own plan and log, written only by it | `parallel/NIGHT-A.md` | `parallel/NIGHT-B.md` |
| Its part of the code | `sync-server/`, `claude-link/`, `sync-client.js`; in `index.html` sync, "Backup and data", the new "People" | everything else in `index.html`, `sw.js`, `manifest.webmanifest`, new pages of text, all other tests |

Needs one of them something in the other's part: a line in its own log, "For A: …", and the other one looks there after each piece (`git fetch`, `git show origin/claude/night-b:parallel/NIGHT-B.md`).
After 23:50 no new third session; helpers as in the frame at the top.

## How a piece goes

1. Shortest sensible plan (what, why, how it is proved) in the own log. Read the parts of `RULES.md` it touches (`grep`).
2. A test that fails on the build before. Build. `node tests/all.mjs plain` and the suites of the piece. Look at pictures of what can be seen.
3. **Push after every step that works.** Long test runs in the background: they work on a copy, go on building meanwhile.
4. **Five minutes for the plan, after every piece.** What have I learnt? Is the next piece still the most useful one? Order: could lose notes, before blocks writing, before what he meets every day, before other people, before looks.
   Move, add, drop pieces, and say why in one line of the log. At R1 and R2 a longer look, also at the other lane: is one far ahead, it takes a piece from the other.
5. **Nothing for the sake of being busy.** No rewriting of what works, no new feature nobody asked for, no change that cannot be proved. If nothing useful is left: hand back and stop. Unused usage is no loss.
6. Stuck for 30 minutes: write down what was tried, take the next piece. A question for him goes on the list "Waits for him" in the own log, with your recommendation, and the work goes on without the answer.

## Releasing (both may)

One at a time, by a lock on GitHub: branch `claude/release`. Its last commit says "FREE …" or is older than 90 minutes (or the branch does not exist): take it with an empty commit "TAKEN by A, 02:10", pushed without force; if the push is refused, the other one was faster.
1. Before: everything has passed on the own branch (`node tests/all.mjs`; `--side` for what has to do with pages, bars, windows; `server` for lane A).
2. Merge the newest `main`, then `plain`, `core`, and the suites of what the merge touched.
3. `news.json` (one line, his words), `python tests/bump.py . <main + 1>`, push to `main`, `HANDOFF.md` log line with the hash and the answer to the data question. Is it online? Server changed: did "Workers Builds: margin-sync" succeed?
4. Free the lock. Then the complete run once more on what is on `main`, in the background. Something new fails: repair at once, or put the build before back (`git checkout <hash> -- <files>`, next number).
Not more than 8 builds in the night (two of them for C), each 1 to 3 related changes. Nothing that changes stored notes, and nothing that deletes: that is built, tested, and waits on its branch for his yes.

## What "production ready" means here: 24 points, each with a proof

`parallel/READY.md` (made by A, B sends its lines through its log): point · state (done / open / needs him) · proof (name of the test, picture, or commit). **Perfect for this night = every point has a proof, and no fault is known that loses something or bothers him daily.**

**Session A**
1. Every person has a closed place of their own (A1 to A5). An independent helper tries for a while to read, count or change somebody else's things; what it finds is repaired.
2. Joining by a link, on an empty device, on one with notes, on one that belongs to somebody else already.
3. **Nobody can guess a key:** today the servers count no wrong attempts. After 10 wrong ones from one address a growing pause; compared in constant time. The owner's own devices never locked out by somebody else.
4. The servers talk to the app only: `Access-Control-Allow-Origin` is `*` today ("tighten later"). Only the app's own address, the link's address for Claude, and localhost in tests. The app must go on working with a server that is older or newer.
5. Asking less often (B3 in `NEXT.md`); a made-up day of five people with two devices each stays under half of the free amount. When the free amount is used up: the app says so in plain words, goes on without the server, sends everything later.
6. What an invited person does not see: the owner's builder chat, his notebook of changes, his link to Claude, his voice contingent beyond the share. Nothing of the owner's is named anywhere in their app.
7. "Take my notes with me" (one file with everything) and "Delete my account" for an invited person: the deletion only marks, the shelf empties after 30 days, the notes on the device stay. **Built and tested, not released: it deletes, so it waits for his yes.**
8. The way back after a disaster, tried out: server empty, device empty, wrong clock, half a backup file. Cloudflare's own way to go back in time for the database: written down in five steps for him, not carried out.
9. No secret, no address and no content of a note in any log or error text of the servers.

**Session B**
10. Base line on this PC (`--baseline`, first thing, in the background).
11. B1, fresh eyes: at random with new seeds, half an hour of study with pictures, his changes 1 to 24, the old wishes. Every fault with its steps; what loses something or bothers daily is repaired.
12. **Bad moments, one test each:** device full while writing · storage error in the middle · tab closed while saving · two windows · a week offline · update while a recording runs · a broken backup file · a PDF with 500 pages and a locked one · a picture of 40 MB · microphone refused ·
    a page with 5,000 strokes. Each time: nothing lost, one plain sentence, a way on.
13. B2, a very large library: nothing he does daily takes longer than on a small one.
14. B6, other screens, without a pen, with the finger, with a keyboard only.
15. The first five minutes of somebody who has never seen it: empty app, "What can I do here?" with small pictures and today's features.
16. **Its own faults:** a promise that fails is caught nowhere today (`unhandledrejection`). A small local list of what went wrong (time, place in the code, build; never a word of a note), and "Report a problem" that shows what would be sent before anything is.
17. Nothing from outside can run in the app: whatever is pasted, imported, shared, typed as a title or name, or comes over the sync. 60 known tricks as a test against every one of the 78 places where markup goes in.
18. For everybody: names on all buttons, contrast of at least 4.5 to 1 in light and dark, everything reachable by keyboard, text at 200 %, less motion.
19. The app as an app: `manifest.webmanifest` complete (`id` exactly as the present start address, or the tablet takes it for a new app), screenshots with made-up notes, offline start, update without surprises.
20. Papers: `privacy.html` (what is stored where, nobody looks, no advertising), `licences.html` (every part that is not ours), "About". Plain words, marked "draft" until he has read them; no name, no address.
21. B4, pages moved by hand. 22. B5, room beside a PDF. 23. B7, small wishes.
24. B8: no test out of date, `known.txt` empty; dead code that is proved to be unused comes out.

Order in the lanes: as numbered, unless point 4 above ("Five minutes for the plan") says otherwise.

## Windows

- Git Bash is the shell; `python` may be called `py`. The line ends stay as they are (`.gitattributes`). Git's own files lie outside the Google Drive folder (`--separate-git-dir`), only the working copies lie inside.
- "EBUSY", "EPERM", "being used by another process": Google Drive is reading the file. Wait three seconds, try again; after five times take a copy in the temporary folder and go on there.
- Never touch anything in `1_3_Notes_app` except the two working copies and new files in the coordinator folder. Nothing there is deleted, moved or renamed.

## Handing back (from R2 on; the page for him and `READY.md` from the first release on)

1. Everything pushed; the lock free; branches end with a commit "FREE: …".
2. A: `READY.md`, `HANDOFF.md` ("Who builds": both accounts again), `NEXT.md` with ticks, `ACCOUNTS.md` ("Switch: ON" only if steps for the nights are left).
3. For him, in the coordinator folder, with date and version in the names: **one page "What this night has brought"** (first the five things he should try, each with what he sees; then what waits for his yes, each with a recommendation; then what is not ready and why),
   a new test list, new reminders. B writes its half into its log, A makes the page.
4. The last message in each session: "Latest shipped: bN …" and the way back.
