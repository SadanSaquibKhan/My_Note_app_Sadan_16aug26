# Review of the new sync, saving and backup (MG-04): what was found up to the pause

v1 · 27 dec26 · written by the independent review agent for the MG-04 sync work · project folder "ssk Margin Notes"

**State:** stopped half-way because the user paused the work. 8 defects are proven, 14 more are only suspected.
**No fix has been written or tried.** No app code was changed: `index.html`, `sync-client.js`, `sync-server/worker.js` and `tests/` in `/home/claude/work/review` are as I got them. Everything I made is in `/home/claude/work/review/proof/`.

**How to run a proof:** `cd /home/claude/work/review/proof && node --no-warnings 01-delete-vs-pen.mjs`. They need no browser and no packages. They use the app's real storage code, the real sync engine and the real Worker, and the old build in `/home/claude/work/b210` (old server, old merge code).

"New server" = the new Worker (version 2). "Old server" = b210's Worker, which is still supported. "Entry" = what the small database `margin-sync` remembers about one record.

---

## Part 1. Proven

Ordered by danger to the notes. All fixes below are suggestions, **not tried**.

### 1. Undo deletes what the other device added to a page that was closed at the time
- **Proven**, with one limit: the editor's functions were cut out of `index.html` and run on a stand-in for the page. Storage, sync and server were real. Not seen in a real browser.
- **Proof:** `05-undo-closed-page.mjs`. The tablet looks at page P and goes on to Q. The laptop adds a paragraph and a picture to P. The tablet opens P again, types one line, taps Undo once:
  ```
  evening, the tablet opens P:       <p>heading</p><p>a long paragraph typed on the laptop</p><figure ... data-img="img_photo"></figure>
  types one line, taps Undo once:    <p>heading</p>
  the page on the laptop after sync: <p>heading</p>
  versions kept beside the page: 0
  ```
  Redo on the tablet does bring it back, if it is noticed in the same session.
- **Cause:** `index.html`. `paintDoc` calls `resetTextHist()`, then `loadNoteInk()` calls `restorePageUndo()`, which puts back the undo steps **and** `hist.last` from when the page was left. `histMoved()` is only called from `takeWords`, so only for a page that is open when something arrives. The save then compares with the new page (`bases[id]`), so the missing words look like a deletion made here.
- **How bad:** DATA LOSS on both devices, without a sign and without a kept version. The likeliest of all to happen in daily use, in either direction (Ctrl+Z on the laptop removes photos added on the tablet). Handwriting is not affected.
- **Fix:** in `restorePageUndo(id)`, if the page now differs from `p.textLast`, call `histMoved(id, p.textLast, <page now>)`. Let `parkPageUndo` keep `hist.moves` and put it back, because `resetTextHist` empties it.

### 2. A page written on BY HAND goes to the trash if the other device deleted it meanwhile
- **Proven**, on both servers, for a deleted page and for a deleted notebook.
- **Proof:** `01-delete-vs-pen.mjs` (the tablet is offline and draws 50 strokes, the laptop deletes, both sync):
  ```
  new server, page deleted on laptop, pen on tablet: tablet=IN THE TRASH laptop=IN THE TRASH strokes kept in record: 53
  new server, page deleted on laptop, typing on tablet: tablet=alive laptop=alive strokes kept in record: 3
  ```
  The same for "notebook deleted" and for the old server.
- **Cause:** `sync-client.js`, `wrote("notes", ...)` looks only at words, title and covers. Drawing changes the handwriting record and only the note's clock, so the note counts as "not written on" and the deletion wins. The handwriting record itself does stay alive (`res.kept`), but nothing brings its page back. The existing simulation does not notice, because it counts strokes in trashed pages as present.
- **How bad:** breaks the rule "deleting loses against writing" for the way this user mostly writes. The page can be restored from the trash until the trash is emptied, or empties itself (`purgeExpired`). Realistic case: a page looks blank on the laptop because the tablet has not synced yet, and is deleted as empty.
- **Fix:** in `one()`, when a handwriting record (`kind: "page"`) survives a deletion (`res.kept`), also bring its note back (`deletedAt = null`, new clock), store the time in `K.kept` and add the note to `info.check` so that `settle()` runs `keepAlive`.

### 3. Delete a page and empty the trash before that was sent: later one stroke replaces the whole page
- **Proven**, on both servers.
- **Proof:** `02-purge-then-write.mjs`:
  ```
  new server: after delete + empty trash on the tablet: laptop still has it alive: true; tablet waiting: 0
     laptop types a word -> page is back on the tablet: true, strokes on tablet: 0, on laptop: 200
     tablet draws ONE stroke -> strokes on tablet: 1, on laptop: 1   (were 200)
  ```
- **Cause:** `purge()` in `index.html` tells sync nothing. `prepare()` in `sync-client.js` finds no record and only takes the mark off, so the deletion never leaves. The old entry stays. When the page returns, its handwriting does not, because that row did not change. A new stroke makes a record with the same name (`ink_<page>`), and the stale entry makes it look like the next version of the full page, so it replaces the full page everywhere.
- **How bad:** DATA LOSS on both devices, no version kept. Rare: it needs offline (or a few seconds), then typing on that page on the other device, then drawing on it here.
- **Fix:** forget the entries of everything `purge()` erases, or treat an entry as unknown when `rec.createdAt` differs from the entry's `b.createdAt`. When a note arrives that is not here although an entry exists, fetch its handwriting and pictures again.

### 4. The first round after the update can remove handwriting that only one device has
- **Proven**, on both servers, for a library left behind by b210 in a special state. b210's sync loop was copied by hand into `_old.mjs` (pictures left out); its storage and merge code are the real ones.
- **Proof:** `04-first-round-after-update.mjs`, lines b):
  ```
  b) new server: a day later under b210 the tablet still had 63 strokes, the laptop 3. After the first round of the new build: tablet 3, laptop 3, versions kept 0
  ```
- **Cause:** `seedEntry()` in `scan()` takes everything older than b210's `syncPushSince` for "agreed with the server". In `reconcile()`, `E.v = {}` makes `covers()` true, so `knows` is true, the page here counts as unchanged, and the server's **older** row replaces it. For words a quiet copy is kept; for handwriting nothing is.
- **How bad:** DATA LOSS, once, in the very first round. It needs a page where b210's push was silently turned down by the server. My case used a laptop clock ten minutes fast; from reading, more than about two minutes is needed. The safety copy made before the first round would still hold the strokes.
- **Fix:** in `reconcile()`, do not trust a seeded entry: if `E.sd` and the record is handwriting, or the clock here is newer than the server's, set `E = null`. It then merges without a base, and all strokes of both stay.

### 5. Handwriting pages above 1.5 MB: parts overwrite each other
- **Proven.** Being stuck happens on the new server; the lost server copy happens on both.
- **Proof:** `03-big-page.mjs` (the laptop's round falls between the tablet's parts):
  ```
  new server: after 10 more rounds each: tablet 905, laptop 905 (should be 910 both); waiting: tablet 1, laptop 0; sent meanwhile 155 MB in 163 requests; error shown: ""
     a fresh device gets 0 strokes of that page (the server had them all)
  new server, net lost between the parts: a fresh device gets 0 of the 900 strokes that were safely on the server before
  old server, net lost between the parts: a fresh device gets 0 of the 900 strokes that were safely on the server before
  ```
  Also found by the random worlds: `09-more-worlds.mjs 60 1 big` fails 1 of 60 (seed 44: two devices wait for ever). That run uses a copy of the client with the part size lowered to 700.
- **Cause:** `send()` writes the tails first and always (`was: -1`), under fixed names (`<id>~1`), and the head afterwards. If the head is refused or never sent, the server holds the head of one version and the tails of another, and `joinRows()` can never put them together. `push()` then sends everything again up to seven times a round.
- **How bad:** each device keeps its own strokes, but they never meet, megabytes are sent without end, and the server's copy of the page is unreadable for a new device. Rare: a full page is about half a megabyte.
- **Fix:** put the version into the tail's name (`<id>~<version>~<i>`) so that tails never overwrite older ones, and fetch the tails that belong to a refused head.

### 6. The app is killed in the middle of a round: a page kept against a deletion loses its handwriting, a picture stays different
- **Proven** that it goes wrong. The cause is read from the code and fits the positions, but was not confirmed by a fix.
- **Proof:** `08-power-cut.mjs` cuts the power after the n-th write, for every n: `147 power cuts, 66 left something wrong`. `node --no-warnings 08-power-cut.mjs 9` tries one position. Kinds I saw: `page 3 lost its handwriting`, `picture orig`, `picture blob; picture orig`. I saw only the first 12 failures of that run and positions 1, 2, 3, 9, 13 and 30 on their own. Positions shift a little from run to run. The complete list was still being made when I was stopped; the script prints only at its end, so nothing of that run exists.
- **Cause:** `one()` in `sync-client.js` writes the entry ("this row is dealt with") **before** the follow-up steps: the marks, `kept`, the bytes that are wanted, the kept version. After a restart the row is passed over ("skip") and those steps never happen. `settle()`, which gives a kept page its handwriting back, runs only after the whole batch and its list is only in memory.
- **How bad:** the page is alive but its handwriting is marked deleted (the strokes still exist in storage). For pictures, the two devices keep different bytes. It needs a deletion meeting an edit, or a crop, and a kill within that same round. 60 random worlds with random kills (`09 ... kill`) did not hit it.
- **Fix:** in `one()` write the entry last. On the first round after a start, put the pages listed in `K.kept` into `info.check`.

### 7. Pages brought in from a backup file under b210 are never sent, and nothing says so
- **Proven**, on the old server and after switching the same table to the new one.
- **Proof:** `04-first-round-after-update.mjs`, lines a):
  ```
  a) old server: page from the backup on tablet: true, on laptop: false; tablet waiting: 0, error: ""
     new server on the same table: on laptop: false, strokes there: 0; on the server: 0 of 3 rows; tablet waiting: 0
  ```
- **Cause:** an import keeps the old dates, so b210 never pushed those records. `scan()` seeds them as already sent. `compare()` looks for lost rows with `!there[k] && known[k][0]`, and a seeded entry has `at: 0`, so it is left out. From reading, working sheets turned into pages by `migrateWorkingToNotes` keep old dates too and could be in the same state (not run).
- **How bad:** stuck, not lost. But the page exists on one device only, while nothing is shown as waiting.
- **Fix:** in `compare()`, also count a seeded entry (`sd`) that the server does not have as lost, so that it is sent.

### 8. Old server only: what takes more than about two minutes to upload is never seen by a device that is open
- **Proven** with a moved clock.
- **Proof:** `06-old-server-late.mjs`:
  ```
  old server, upload took 1 min, laptop left open for 7 hours: laptop has the page's words: true; after restarting the app: true; tablet waiting: 0
  old server, upload took 3 min, laptop left open for 7 hours: laptop has the page's words: false; after restarting the app: false; tablet waiting: 0
  old server, upload took 3 min, laptop restarted soon after: laptop has the page's words: false; after restarting the app: true; tablet waiting: 0
  ```
- **Cause:** `prepare()` stamps up to 40 records at once, before the first is sent. `pull1()` looks back only 10 seconds, or 2 minutes once a minute, or 6 hours at a start of the app.
- **How bad:** stuck: the devices disagree until the page is edited again. It needs a slow connection and much to send, for instance many photos.
- **Fix:** put the new server in place before or together with the new build. Otherwise stamp each row just before its own request.

---

## Part 2. Suspected only (from reading the code; nothing run)

1. **Old server, first round:** `pull1()` starts from 0 because `K.cur1` is empty, although b210's `syncPullSince` is there. The whole library comes in one answer, and `syncFetch` gives up after 60 seconds. With a large library the first round might never finish, and sending comes after it. I also remember a 128 MB memory limit for a Worker; not looked up.
2. **Clash copy written last:** a kill between the entry and the version record would lose the words that lost a clash for good. Same cause as finding 6; my power-cut test had no clash in it.
3. **Undo, second way:** something arrives while the page is open, then you leave it and come back. `resetTextHist` empties `hist.moves` but the restored steps still point into it, so the arrival is not worked in.
4. **`parkPageUndo`** calls `snapText()`, which asks for the page now open. By then that may already be the next page, so the last half second of typing may be missing from the old page's undo.
5. **Failed write after leaving a page:** `writeNote` tries again only if the page is still open. A working sheet's failed save is swallowed (`flushPractice`, empty `catch`) and not put into `owedInk`.
6. **Picture restored after the other device emptied its trash, no file store:** the picture's rows on the server did not change, so that device never fetches them again.
7. **New server address:** `forget()` seems to clear `entries`, `kv` and `parts` but not `files`, which remembers what was uploaded. Pictures and recordings might never go to the new file store. I saw only the beginning of that line; read the rest first.
8. **Server table set back or made new under the same address:** `K.seq` is then higher than the server's numbers, so changes stay unseen until the daily `compare()`, which runs once per start of the app (`dayAt`).
9. **Settings:** `whenFree(loadCfg)` gives up after about 60 seconds of a busy hand. The next `saveCfg()` writes the whole old set and undoes the other device's change.
10. **Page moved out of a notebook here, notebook deleted there:** a move does not count as writing, so the page would go to the trash.
11. **"Promote" from a working sheet** keeps the stroke names. Promoted, erased on the page and promoted again, `joinDrawn` would drop them. The originals stay in the sheet.
12. **An answer that is not JSON** counts as an empty success in `syncFetch`, so everything would be taken for sent. Unlikely over https.
13. **The same picture cropped on both devices at the same moment, no file store:** the rows of the two versions could mix on the server.
14. **Clock set back between an erase and its Undo:** `restored` is then older than `removed`, and the stroke is dropped again. Tiny window.

---

## Part 3. Checked and found in order

**By running:**
- The existing random worlds, unchanged: 60 of 60 fine. With random kills added: 60 of 60 fine (but see finding 6).
- A page deleted on one device and **typed** on at the other: stays, with its handwriting, on both servers, in both orders, with and without a restart (`01b-delete-vs-typing-ink.mjs`). With the net lost for a moment in the middle: 0 of 60 wrong (`01c-debug.mjs`).
- The old server with both devices writing on the same page above 1.5 MB: ends with all 910 strokes on both.
- With the trash emptied at random (`09-more-worlds.mjs 60 1 purge`): 49 of 60 fine. The 11 others were **not sorted**. Some are harmless (in the trash on one device, erased on the other).

**By reading only:**
- Worker: numbering, `/changes` paging with own rows, the compare-and-write in `/rows`, the triggers for going back to the old code.
- Engine: marks set while a round runs, lost answers (`pe`), choice of the base among the kept versions.
- Page editor: `known`, `was`, `bases`, the copies kept in hand; eraser, lasso delete, cut, paste, clear, undo and redo of strokes.
- Backup: export, import, settings. The device's identity and the sync password stay out of the file. The same file opened with "keep both" on both devices before a sync would give each its own twin: doubled once, not endlessly.

I did not test the word-by-word merge again; `tests/merge3.mjs` covers it.

## Part 4. Still planned when I was stopped

1. Finish `08-power-cut.mjs` for the complete list, then see whether "entry last" cures it. Add a clash of the same words to it.
2. Sort the 11 failing worlds with an emptied trash.
3. Measure the first round against the old server with a large library (suspicion 1).
4. Run `05` with b210's page (`HTML=/home/claude/work/b210/index.html`) to see whether finding 1 is old, and add suspicion 3 to it.
5. Run `01` with the pen used **after** the deletion, and `09` with `PENBIN=1`, which turns on a check for handwriting that ends in the trash.
6. Random worlds with one device still on b210; new server to old and back; the daily compare; a server table set back.
7. `margin-sync` lost or older than the notes; a device back after months; importing a backup with sync on; both devices changing `presets` or other settings that are lists.

**Files in `proof/`:** `_kit.mjs` and `_old.mjs` are helpers. `_b210-sync-client.cjs`, `_sync-client-big.cjs` and `_worlds.mjs` are made by the scripts. The rest are the proofs named above.
