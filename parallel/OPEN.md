# Small faults found by the big reading and still open

Written 31 Dec 2026 by chat MG-01, out of the reading of b246 in the night before. The numbers of lines are those of **b246** (`git show 37bf0f3:index.html`). Most of the 219 finds are repaired in b247;
these were left. **Looked at again one by one on 2 Jan 2027 (b261), by reading:** 17 had gone by themselves, ten are repaired in b262 (`smallfaults-browser`, `outline`), one was no fault (14-11: closing takes the sheet along, `flush` calls `flushPractice`). What is left stands below, and under the tables the
place as it is now with the smallest repair that was seen; nobody has tried those. First a test that fails, then the repair, then take the line out here.
Four of them change how the pen or the scrolling feels (09-2, 17-4, 18-1, 18-2): only with the owner's yes and his tablet.


## could lose something

| nr | where in b246 | what happens |
|---|---|---|

## blocks writing

| nr | where in b246 | what happens |
|---|---|---|
| 09-2 | 29723-29738 | the swipe from the left edge remembers a finger or the ball of the hand that came down within 26 px of the left edge, but it is cleared only by pointerup (not pointercancel) and never asks WHICH pointer moves |

## bothers daily

| nr | where in b246 | what happens |
|---|---|---|
| 17-4 | 14146 (loop of the lasso), 21185 (lassoMove) | each report while the loop is drawn draws the whole page again at once (S.redraw, not queueRedraw): 4,967 fills each, 198,680 in 40 reports. |
| 17-6 | 8235 saveInk | 600 ms after each stroke the whole page is read from storage and written back, 2.19 million characters for one stroke of 20 points, with 15,001 signatures (strokeSig |
| 17-7 | 11310 refreshLists | after the first pause (2.5 s) every list is built anew, also when it is folded away (Immerse): 2,428 elements and 615 listeners for 300 pages, 6 whole tables read measured open |
| 18-1 | 28043 (fit(); "something on screen at once") | he looks at two pages at once (a join on the screen, or zoomed out), and something arrives by sync or from another window: the whole handwriting of the page above and the page below goes away and comes back. |
| 22-2 | 11706 paintChromeTabs | the notebook tabs at the top are div role=button without tabindex: Tab never reaches them, only their ×. measured, Tab walk open |
| 03-8 | 10262 (blockRetry) | Start-up stopped because another window held the storage. "Try again" only paints |
| 06-12 | 21463 (lassoCut) | Cut of five strokes or more asks "Delete n things from this page?" |
| 07-8 | 25087 nearestAnchor | "Copy a link to this spot" takes any named spot up to 400 points away and says "Link copied" as if it were the held place. |
| 11-21 | 37223, 37248-37249 | "3 changes are done. Tap to see what to try": the tap opens the first and marks all three as seen |

## rare

| nr | where in b246 | what happens |
|---|---|---|
| 31-1 | `lineHeight` of the join, page made small (b249 to b251) | a line written with the pen just under the last page at a small zoom lands about 7 px (the height of the line between two pages) higher than the nib. |
| 02-10 | 5227 (sectionNumber) | a section called "EE2024 lectures" gives pages "S2024P1", "3D printing" gives "S3P1". Any figure in the name counts. proved open (a wish, not a fault) |
| 17-5 | 21165, 21290, 30978 dropBounds(S.strokes) | dragging or pulling something caught throws away the frames of ALL strokes at every report, though the moved ones are new objects; 5,000 are measured again for the 12 that moved. |
| 22-3 | #body | Tab goes into the page and stays: 43 of 90 presses ended in #body (Tab indents). No Tab way out. measured; typing behaviour, not changed |
| 22-4 | #cgDlg .ffbody is focus target without tabin | measured, probably harmless |
| 22-5 | 2448 .favpop slides in, :1588/:1625/:1655 sh | read, not yet |
| 22-6 | text below 4.5:1: chips #secChip 2.37 light | #homeQuick dark REPAIRED (a150036, tests/big-22-quick-browser.mjs; old 2.59 proved failing); chips and × |
| 22-7 | measured |  |
| 03-12 | 8783 (restoreNote) | Every deleted record of the page comes back, also a recording or file he had thrown away from the page on purpose long before the page was deleted. keepAlive looks at the moment (t), this does not. |
| 03-14 | 7859, 7852 | Working sheets are numbered by how many there are: three sheets, the first deleted, a new one is again "…w3" with the same place in the order as the one that is there. |
| 06-3 | 18595 | Whoever had chosen "two taps = eraser" should have kept it in b246 (if (cfg.tapErase === true) cfg.penTwice = "eraser"), but loadCfg copies only keys that stand in cfg, and tapErase does not any more |
| 06-4 | 19449 | requestWake is called at every applyCfg (every step of a slider); two calls before the first answer make two locks, only the last is remembered |
| 07-10 | 23629 picTurn, 23583 Uncrop | No check that the page is still the same when the turned picture is ready (the crop has one, crop.seq): the Undo step is then filed under the page in hand by now |
| 07-14 | 24212 "[[" | It waits for a keyup with the key "[". Android's keyboard sends "Unidentified", so on the tablet it cannot work with the keyboard on the screen |
| 08-8 | 27047 | Esc closes any open dialog itself, also "pages for Claude" while it works, although that dialog refuses to be closed then (cancel is prevented at 36516). |
| 11-17 | 36577 | adFresh empties body.dataset.noteId before render(); if render() fails it stays empty, and nothing puts it back |
| 11-22 | 37196, 36879 | a picture that needs longer than 8 s to get ready is left out of the saved change without a word |
| 14-15 | 4437 (onversionchange) | a newer build in another window takes the storage away at once |
| 16-8 | 14252, 14277 | Two taps that add half a sheet (or switch to the eraser): both dots are taken off the page, but the first one's step stays in Undo |
| 17-8 | 30489 parkPageUndo | Undo keeps up to 80 whole copies of the words for every page visited, and all handwriting steps, until the app is closed; a page is let go only when it no longer exists (30777). |
| 18-2 | 27162 (savePlace: Math.max(0, p.scrollTop - | he stops where the foot of the page above is still in sight (the head of his page up to 40 % down the screen), goes to another page and comes back, or the app starts again |
| 20-14 | 35575 (ffDocx) | A picture of a Word file that is broken in the file is left out without a note (.catch(function(){})); an ipynb cell is cut at 20,000 letters without a note only read state |
| 24-1 | 8790 (restoreNotebook) | a section or page group he deleted earlier comes back (empty) when the notebook is deleted and restored |

## found on 31 Dec, after the reading

- **The very foot of a page.** "Type" is on and he taps on the last centimetre of a page, below the end of `#body` (the element there is `.sheet`): no typing line, no keyboard. Rare. (`keyboard-browser` on its side, last check.)
- **Found, 1 Jan 2027: why `big-19-nothingruns` stood still** (three times in two days, at "names and tags:"). Not the app: Chrome had begun to open the next page and never went on. Seen from outside while it happened: no connection to the server, no question open, the old page alive; stopped and asked for once more, it opened at once.
  `tests/_browser.mjs` does that by itself now after twenty seconds and says so in the log; a page that does not answer a question for four minutes is asked what it is busy with, and the suite goes on with an error instead of standing still.

## The places now (line numbers of b261), and the smallest repair that was seen. Read only, nothing of it was tried

- **17-6** saveInk 8992: reads all of the page's asset records, joins and writes the whole ink row after each stroke; a design matter, no small repair. Risk real. Browser to measure.
- **17-7** refreshLists 12947 / paintNotes 12380 build all lists also when folded away. Repair = defer painting until unfolded; risk real. Browser.
- **22-2** 13347-13351 paintChromeTabs: div role=button without tabindex or key handler.
  fix: after `tab.setAttribute("role", "button");` add `tab.tabIndex = 0; tab.addEventListener("keydown", function(e){ if (e.target === tab && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); if (id !== state.nbId) go({ nbId: id }); } });` Risk none. Browser.
- **03-8** 11782-11785 blockRetry: only hideBlocked + render(); a blocked start-up skips loadCfg, tools, settings wiring etc.
  fix: set `booted = true` in the last then of start-up; in blockRetry first line `if (!booted){ location.reload(); return; }`. Risk small. Browser.
- **06-12** 23564 lassoCut clicks lassoDelete, which asks "Delete n things?" at 5+ (23409), although all was just copied.
  fix: `$("lassoDelete").click();` -> `if (lasso.surface) lassoRemove(lasso.surface);` Risk none. Browser.
- **07-8** 27448-27456 nearestAnchor takes a spot up to 400 px away; and anchorHere (20157) makes a new spot at the caret / end of text, not at the held place.
  fix: `bestD < 400` -> `bestD < 60`, and in copySpotLink before anchorHere("spot"): put the selection on caretAtPoint(x, y, $("body")). Risk small (handwritten pages). Browser.
- **11-21** 41079 + 41104-41105: cgSee marks ALL fresh changes seen, also when "waiting" is tapped.
  fix: cgSeen() -> cgSeen(n): push only n.n.id-equivalent (`n.id`) if it is in s.fresh; `s.fresh = s.fresh.filter(function(x){ return x.n.id !== n.id; })`. Risk small. Node with stubs.
- **31-1** UNCLEAR - needs browser: small zoom, pen stroke just under the last page, compare nib y with stored y.
- **17-5** 23257 (lassoMove) and 23382 (scale) dropBounds(S.strokes).
  fix: -> `dropBounds(lasso.picked);` (moved ones are new objects). Risk small. Node (count) / browser.
- **22-3** Tab in #body indents (29582); no keyboard way out. Typing behaviour; owner's choice.
- **22-4** UNCLEAR - measured harmless; not re-looked.
- **03-12** 9746/9757 restoreNote brings back every deleted asset of the page, also ones thrown away earlier on purpose.
  fix: before 9746 `var was = n.deletedAt;`; `if (a.deletedAt)` -> `if (a.deletedAt && (!was || a.deletedAt >= was))`. Risk small (same `now` is used by deleteNote; check synced records). Node.
- **03-14** 8603, 8605, 8615: order = number of sheets, so a name/order repeats after one is deleted.
  fix: `l.length` / `list.length` -> `l.reduce(function(m,x){ return Math.max(m, (x.workOrder||0)+1); }, 0)`. Risk none. Node.
- **06-3** 20430 migrateCfg reads cfg.tapErase, which loadCfg never copies. Only devices still below cfgRev 6 can be helped.
  fix: `if (cfg.tapErase === true)` -> `if (rev >= 3 && saved && saved.tapErase === true)`. Risk none. Node.
- **06-4** 21443 requestWake: two calls before the answer make two locks; one is never released.
  fix: `if (!navigator.wakeLock || wakeRef) return;` -> `... || wakeRef || requestWake.asking) return; requestWake.asking = true;` and reset it in then and catch. Risk none. Node.
- **07-10** 25960-25985 picTurn (and Uncrop 25914) do not check the page is still the same when ready; Undo step filed under the page now in hand.
  fix: `var page = activeNoteId();` before picSize; first line of `.then(function(to){` (25973): `if (activeNoteId() !== page || !fig.isConnected) return;` (same in uncrop). Risk small. Browser.
- **07-14** 26557 "[[" waits for keyup "["; Android keyboard sends Unidentified.
  fix: onEditHost("input", ...) with `if (!e.data || e.data.slice(-1) !== "[") return;`. Risk small (composition). Needs browser/tablet.
- **08-8** 29862: Escape calls open.close() and skips each dialog's "cancel" refusal (pages for Claude while working).
  fix: `open.close()` -> `{ if (open.dispatchEvent(new Event("cancel", {cancelable:true}))) open.close(); }` inside the same if (setDlg case unchanged). Risk small. Browser.
- **11-17** 40422 adFresh empties body.dataset.noteId; a failed render() leaves it empty. Putting it back blindly could let partial content be saved: risk real, leave. Browser.
- **11-22** 41047: waits 8 s (`++waits > 80`), then drops unready pictures silently.
  fix: `> 80` -> `> 600`, and if still `cg.pics.some(wait)` say so and do not save. Risk small. Browser.
- **14-15** UNCLEAR - onversionchange still closes at once (4865); try: second window upgrades while words are unsaved, then reload; does the draft bring them back?
- **16-8** 15934-15940 (half sheet) and 15956-15962 (eraser): both dots removed, first one's step stays in Undo (not in default "window" mode).
  fix: after the filter, splice from S.undo the op with t==="add" && s.id === tapGrow.id / tapErase.id (as nkDrop does). Risk small. Browser.
- **17-8** parkPageUndo 33390: up to 80 copies per page, pages never capped. Repair = evict old pages; risk real.
- **20-14** THERE (docx half) - 38874: `.catch(function(){});` drops a broken picture without a note (ipynb cut now has a note).
  fix: `.catch(function(){ if (!d.picSaid){ d.picSaid = 1; d.notes.push("A damaged picture in this file was left out."); } });` Risk none. Browser (or Node with stub zip).
- **24-1** 9773-9775 restoreNotebook restores every deleted section/group, also ones deleted earlier.
  fix: before 9769 `var was = r[0].deletedAt || 0;` add to both filters `&& (s.deletedAt >= was - 60000 || notes.some(function(n){ return n.sectionId === s.id; }))` (chunks: n.chunkId). Risk small. Node.
- **foot-of-page** UNCLEAR - typeAt 24797 / blankPage 26680 accept .sheet; run keyboard-browser's last check.
