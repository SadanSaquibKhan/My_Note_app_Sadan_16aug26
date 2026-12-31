# Several people use Margin, each with a closed place of their own

**Released with b247 on 31 Dec 2026.** Steps 1 to 6 are done (the ticks and proofs below); what is left stands in `parallel/NEXT.md`, part A. How to invite somebody: `INVITE.md`; when something is lost: `DISASTER.md`.
This file stays as the design: who may see what, how a key works, what the tests prove. **Switch: OFF** (it was the switch of a nightly task that worked through these steps; a nightly run that reads this ends here, without a commit).

## Rules of a run

1. `git fetch`; check out `claude/accounts`; `git merge origin/main`. A conflict in a file this plan does not name: undo the merge, write it down under "Waits for him", stop.
2. Stop at once, without reading more, if: the switch above says OFF; or "In work" below is younger than 3 hours and not yours; or no step is open; or `main` has moved in a way that breaks the step.
3. Write "In work: <step>, <date time>, <which account or tool>" below, commit, push. That is the lock, and the time you began: begin nothing new after 45 minutes, be finished after 60.
4. Do the **first open part of the first open step, only that one.** Read what it names, not `HANDOFF.md` or `AGENTS.md` as a whole (what is a rule for the part you touch: `grep -n "<name of the function>" RULES.md`).
5. Tests as the step says, and always `node tests/all.mjs server` (since 30 Dec 2026: `server2`, `syncsim`, `syncfaults`, `claudelink`, `people` as soon as it exists, and Cloudflare's own engine, which it installs by
   itself, once, outside the repo). Of a test read only what failed.
6. Commit named files, push to **`claude/accounts` only. Never to `main`, no build number, no release, nothing deleted.** The builder chat releases.
7. Tick the part, add one line to the log (what, commit, tests, what the next one must know), clear "In work", push, end. No helpers, no web search. Not finished in time: push what there is, say in the log exactly where to go on, end. If a whole run got nothing done, write why; after two such runs in a row set the switch to OFF.
8. Nothing waits for an answer or a permission. What needs him goes under "Waits for him", and the step goes on without it, or the next step is taken.
9. This repo is public: no names of people, no addresses, no keys, nothing about prices.

## What it will be

- **The owner** keeps everything as it is: his password (`SYNC_KEY`), his database (D1 `margin`), the same answers byte for byte. No row of his is touched, no migration.
- **A member** is somebody he has invited. Every member has a **shelf**: a Durable Object with its own SQLite database (class `Shelf`, made by itself at the first visit; free plan: 5 GB for all, 1 GB each, 100,000 requests a day; looked up 29 Dec 2026). A shelf runs the very same server code over another database, so there is one program, and nobody's request can reach another shelf.
- **Invitation:** he types a name in Settings, Margin shows a link, he sends it. The link opened on the member's device sets Margin up there. No password to type, no page at Cloudflare.
- One device without an invitation goes on working as today: notes on that device only.

## Design (decided; change it only with a reason in the log)

**Server, `sync-server/worker.js`**
- Split `fetch` into the **door** (`fetch`: OPTIONS, key check) and `answer(req, env)` (everything after the key check, unchanged).
- Door: key equal to `env.SYNC_KEY` → `answer(req, env)` as today. Otherwise SHA-256 of the key → table `people` in the owner's D1 (kept in memory for 60 s) → not found or off: 401. Found: `env.SHELF.get(env.SHELF.idFromName(room)).fetch(...)` with a header that says who (strip that header from outside requests). `/people` is for the owner only.
- `people (n INTEGER PRIMARY KEY, name TEXT, k TEXT UNIQUE, room TEXT, at INTEGER, seen INTEGER, off INTEGER DEFAULT 0, mb INTEGER DEFAULT 300)`; `k` is the hash, the key itself (32 random bytes, base64url) is shown once and never stored.
- `POST /people {name}` → `{ n, name, key }`; `GET /people` → the list with `seen`, `off`, `size`; `POST /people/<n> { off } | { name } | { newkey: true }`. Nothing here deletes a shelf.
- `export class Shelf { constructor(ctx, env); fetch(req) }`, no import from `cloudflare:workers` (the tests load the file in Node). Its `env.DB` is a small stand-in for D1 over `ctx.storage.sql.exec(sql, ...values)`: `prepare().bind().all()/run()/first()`, `batch()` inside `ctx.storage.transactionSync`, `meta.size_after` from `sql.databaseSize`, `meta.changes`. A new shelf makes `records` and its index first (`schema.sql`, the text copied into the program), then `prepare(env)` as always.
- `/hello` says besides what it says now: `owner: true|false`, and for a member `name` and `mb`.
- Limits for members: rows and pieces are refused with 507 when the shelf is larger than `mb`; speech (`/words`) at most 20 minutes a day each (counted in `info`), because the free amount is shared.
- `wrangler.toml`: `[[durable_objects.bindings]] name = "SHELF" class_name = "Shelf"` and `[[migrations]] tag = "v1" new_sqlite_classes = ["Shelf"]`.

**App, `index.html`** (one block "people (accounts)", as few lines elsewhere as possible; look for `loadSyncCreds`, `syncpw`, `SX = {`, `openSyncSettings`)
- Settings, "Sync and backup", row "People", only when `/hello` says `owner`. The page: who, last seen, how much room; "Add a person" (name) → "Send this link to <name>. Whoever has it can read and write <name>'s notes." Copy, and Android's share window (`navigator.share`). "New link" and "Switch off" per person, both with a question first.
- The link: `<address of the app>#join=<base64url of {u,k,n}>`. At the start of the app: read it, take it out of the address (`history.replaceState`) before anything else, ask once "Margin for <name>. The notes on this device become <name>'s notes and are copied between <name>'s devices, over the server of the person who invited you.", then store address and key like typed ones.
- If this device already copies with another place: do not join; say so. Never mix two people's notes.
- A member sees "You use Margin as <name>" in Settings; the button that opens the builder chat is not there for members.

## Steps

**1. The shelf**
- [x] 1a. Split `fetch` in `sync-server/worker.js` into the door and `answer(req, env)`; nothing else changes. `server2.mjs` and `syncsim.mjs` as before.
- [x] 1b. `Shelf` with the stand-in for D1 over `ctx.storage.sql`, and a small Durable Object made of `node:sqlite` in `tests/_syncserver.mjs`; the first ten checks of `server2.mjs` over a shelf.
- [x] 1c. All checks of `server2.mjs` twice: over the owner's table and over a shelf; the owner's answers unchanged.
- [x] 1d. On Cloudflare's own engine (`realserver.mjs`, miniflare has Durable Objects): a shelf made at the first visit, triggers, numbers, sizes.

**2. People**
- [x] 2a. The table `people`, the key check at the door, `POST` and `GET /people`, `/hello` with `owner`, `name`, `mb`.
- [x] 2b. Switch off, new key, new name; the limits (507, speech 20 minutes a day).
- [x] 2c. `tests/people.mjs`: two members and the owner, 300 random requests: never a row, a file piece or a count of somebody else; a wrong key, a key switched off, a new key; the owner's table untouched except `people`.

**3. The window for the owner**
- [x] 3a. Settings, "People": the list, "Add a person", the link to copy or share.
- [x] 3b. "New link", "Switch off"; browser suite `people-browser.mjs` (upright 876 x 1351).

**4. Joining by the link**
- [x] 4a. The link on an empty device.
- [x] 4b. On a device with notes and no sync; on one that copies with somebody else (refused).
- [x] 4c. (as `tests/whose.mjs`, with the real engine and storage, without a browser) Two devices of one member against the owner's two (`tests/_twodev.mjs`).

**5. and 6.**
- [ ] (lane B of the night, `claude/night-b`) **5. First start for somebody new.** One notebook "Start here" with one page: pen, finger, new page, undo, search. Defaults that suit a tablet without a pen and a phone. No wish of the owner's own shows up at other people's.
- [x] **6. All suites about sync and settings** on the branch; the text for the release and a card for the owner: how to invite somebody in one minute. Then write "READY FOR RELEASE" at the top.

After that, in this order, each worked out here before it is begun: 7. asking the server less often (**done 31 Dec**, a quarter of the requests); 8. a copy of every shelf each night, and "take my notes with me"; 9. "delete my account" (**built, `claude/a-leave`, waits for his yes**); 10. Margin on other tablets, phones and on an iPad: what breaks.

## Waits for him

(nothing yet)

## In work

(nobody)

## Log (newest first)

- 31 Dec 2026, 02:10 · steps 2c to 4b, 6 and 7 (the night, lane A): in one night, by a chat in the owner's other Claude account. `people.mjs` 143, `people-browser.mjs` 79, `whose.mjs` 24, `askless.mjs`, `quietservers.mjs`, `disaster.mjs`.
- 30 Dec 2026, 23:40 · night, lane A · **1b to 2b and 4c done** · `0b2404d`, `2dc2825` and after · server2 67 + 60 (over a shelf), realserver 46, whose 20, claudelink 104, quietservers 19. Differences from the design, with the reason: the table has
  `size` (written with `seen`, every ten minutes, so the owner's list asks no shelf) and `gone` (for step 9); `/hello` says `n` too, so that an app can tell a new key for the same shelf from somebody else's; a full shelf still takes words and deletions,
  or nobody could make room again; wrong keys are counted for each address, together with the Claude link; the engine itself refuses another person's password (`whose`). "Delete my account" stands on `claude/a-leave` and waits for his yes.
- 30 Dec 2026 · **1a done** · `ebbfe95` · server2 67, syncsim, syncfaults 30, claudelink 98, realserver 30: all as before; no stored data touched. The body of `answer` keeps its old indentation on purpose (12 changed lines, merges from `main` stay easy). **For 1b, the next:** (1) `let ready` (worker.js, line 71) remembers once for the whole program that the tables are made; several shelves share one program, so it has to be remembered per database (a WeakMap by `env.DB`), or the second shelf never gets its tables. (2) The test's own stand-in for D1 is `fakeD1` in `tests/_syncserver.mjs`; `startSyncServer` loads only `.default` of the program, 1b needs `Shelf` too. (3) realserver takes seconds: `npm install miniflare@4` in a folder outside the repo, the old program is `git show origin/claude/b210-all-in-one:sync-server/worker.js`. (4) A push to this branch puts nothing online: Cloudflare builds only what is pushed to `main` (looked up in its reports).
- 30 Dec 2026, 19:25 · MG-01 · switch OFF, the work goes on in the other account; `main` (rules in `RULES.md`, `tests/all.mjs`) merged in.
- 29 Dec 2026 · MG-01 · plan written; free limits of Durable Objects looked up at Cloudflare.

## Changing the Claude account

Only one account does the night work. Here: switch the scheduled task "Margin night work" off. There: a new chat in its Margin project: *"Read parallel/ACCOUNTS.md on the branch claude/accounts of my repo SadanSaquibKhan/My_Note_app_Sadan_16aug26 and set up the nightly task that stands at its end."*

**The nightly task** (once a night at 3:10 in the morning, Indian time; name "Margin night work"):

> One small piece of work for the note app Margin. The owner allows 45 to 60 minutes a day for this and no more, because his tokens are dear: note the time with `date` at the start, look at it now and then, begin nothing new after 45 minutes, and be finished after 60, whatever the state. Repository: SadanSaquibKhan/My_Note_app_Sadan_16aug26. If it is not attached to this session, attach it with push access (tool add_repo) and clone it. Check out the branch `claude/accounts`, read `parallel/ACCOUNTS.md` and nothing else first, and follow its rules exactly: they say when to stop at once, which one piece to do, how to test, and where to push. No helpers, no web search, no reading of long files: only the lines you need, and of a test only what failed. Push after every finished part, and keep the last minutes for the log line that tells the next run where to go on. Never push to `main`, never release, never delete anything, never ask a question or wait for a permission: write what needs the owner under "Waits for him" in that file and go on or end. End with two sentences in easy words: what was done, what comes next.
