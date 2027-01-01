# Small faults found by the big reading and still open

Written 31 Dec 2026 by chat MG-01, out of the reading of b246 in the night before. The numbers of lines are those of **b246** (`git show 37bf0f3:index.html`). Most of the 219 finds are repaired in b247;
these are left. Nobody has looked at each of them again on b247: **look first whether it is still there**, then a test that fails, then the repair, then take the line out here.
Four of them change how the pen or the scrolling feels (09-2, 17-4, 18-1, 18-2): only with the owner's yes and his tablet.


## could lose something

| nr | where in b246 | what happens |
|---|---|---|
| 02-12 | 5532-5545, 6054-6066 | ensureDefaultSection and deleteSection read whole page records and write them back later (not modify): what is typed and saved on such a page in between |
| 11-6 | 36006 | "A new notebook" in the window for a file: newBook(newName).then(put) |
| 14-9 | 23019 | pictures and files: insertImageFile, insertAtCaret, attachFile say the error (good) |

## blocks writing

| nr | where in b246 | what happens |
|---|---|---|
| 04-4 | 12764 and 12768 (Pen.outline) | L = L.concat(...) copies the whole outline at every sharp point: the time grows with the square of the length. Measured in Node (this machine, not a tablet) |
| 09-2 | 29723-29738 | the swipe from the left edge remembers a finger or the ball of the hand that came down within 26 px of the left edge, but it is cleared only by pointerup (not pointercancel) and never asks WHICH pointer moves |

## bothers daily

| nr | where in b246 | what happens |
|---|---|---|
| 02-6 | 6699 (Markdown in, block shared with claude- | a pasted heading "## Learning C#" loses its last sign and becomes "Learning C": the closing #s need a blank before them. |
| 02-7 | 6717 (shared block, For A) | a table row with more cells than its head loses the extra cells on pasting, without a word (what other Markdown readers do too, but here it is his text). |
| 17-4 | 14146 (loop of the lasso), 21185 (lassoMove) | each report while the loop is drawn draws the whole page again at once (S.redraw, not queueRedraw): 4,967 fills each, 198,680 in 40 reports. |
| 17-6 | 8235 saveInk | 600 ms after each stroke the whole page is read from storage and written back, 2.19 million characters for one stroke of 20 points, with 15,001 signatures (strokeSig |
| 17-7 | 11310 refreshLists | after the first pause (2.5 s) every list is built anew, also when it is folded away (Immerse): 2,428 elements and 615 listeners for 300 pages, 6 whole tables read measured open |
| 18-1 | 28043 (fit(); "something on screen at once") | he looks at two pages at once (a join on the screen, or zoomed out), and something arrives by sync or from another window: the whole handwriting of the page above and the page below goes away and comes back. |
| 22-2 | 11706 paintChromeTabs | the notebook tabs at the top are div role=button without tabindex: Tab never reaches them, only their ×. measured, Tab walk open |
| 03-8 | 10262 (blockRetry) | Start-up stopped because another window held the storage. "Try again" only paints |
| 04-3 | 12070 (fixNamesBtn, "Number the pages S1P1, | The open page keeps its old name in the title line until something on it is saved or it is opened again; renameNote sets the title line, this one (and its Undo) does not. Nothing is lost |
| 04-6 | 12107 (secSave) | Renaming or recolouring a section also makes it the chosen section (updateSection gives the section back, state.sectionId = s.id) |
| 06-12 | 21463 (lassoCut) | Cut of five strokes or more asks "Delete n things from this page?" |
| 07-8 | 25087 nearestAnchor | "Copy a link to this spot" takes any named spot up to 400 points away and says "Link copied" as if it were the held place. |
| 11-21 | 37223, 37248-37249 | "3 changes are done. Tap to see what to try": the tap opens the first and marks all three as seen |

## rare

| nr | where in b246 | what happens |
|---|---|---|
| 31-1 | `lineHeight` of the join, page made small (b249 to b251) | a line written with the pen just under the last page at a small zoom lands about 7 px (the height of the line between two pages) higher than the nib. |
| 02-10 | 5227 (sectionNumber) | a section called "EE2024 lectures" gives pages "S2024P1", "3D printing" gives "S3P1". Any figure in the name counts. proved open (a wish, not a fault) |
| 02-8 | 6576 (shared block, For A) | a pasted link to anything that is not http or mailto ([notes](./a.pdf)) keeps only its words, the address is gone. |
| 17-5 | 21165, 21290, 30978 dropBounds(S.strokes) | dragging or pulling something caught throws away the frames of ALL strokes at every report, though the moved ones are new objects; 5,000 are measured again for the 12 that moved. |
| 22-3 | #body | Tab goes into the page and stays: 43 of 90 presses ended in #body (Tab indents). No Tab way out. measured; typing behaviour, not changed |
| 22-4 | #cgDlg .ffbody is focus target without tabin | measured, probably harmless |
| 22-5 | 2448 .favpop slides in, :1588/:1625/:1655 sh | read, not yet |
| 22-6 | text below 4.5:1: chips #secChip 2.37 light | #homeQuick dark REPAIRED (a150036, tests/big-22-quick-browser.mjs; old 2.59 proved failing); chips and × |
| 22-7 | measured |  |
| 02-13 | 5690, 5712, 5784 (summariesFor, summaryRun, | each reads every page of every notebook to answer for one; by_notebook is there. |
| 02-2 | 4456 (open, deviceId) | the first transaction listens to oncomplete and onerror, not onabort: with a full disk on the very first start open() never answers and the app stays empty |
| 03-10 | 10149-10166 | Words were saved, but re-reading the lists afterwards fails: he is told "Could not save". The catch stands behind both. |
| 03-11 | 8874 (purge) | erasing for good listens for onerror, not onabort: if the browser takes the step back (disk full), the promise never ends; "Empty trash" then does nothing and says nothing. |
| 03-12 | 8783 (restoreNote) | Every deleted record of the page comes back, also a recording or file he had thrown away from the page on purpose long before the page was deleted. keepAlive looks at the moment (t), this does not. |
| 03-13 | 8727 (deleteNote), 8485 (tombstoneAssets), 9 | read first, write later (not modify): what another window or a save writes between the two steps is put back. |
| 03-14 | 7859, 7852 | Working sheets are numbered by how many there are: three sheets, the first deleted, a new one is again "…w3" with the same place in the order as the one that is there. |
| 06-3 | 18595 | Whoever had chosen "two taps = eraser" should have kept it in b246 (if (cfg.tapErase === true) cfg.penTwice = "eraser"), but loadCfg copies only keys that stand in cfg, and tapErase does not any more |
| 06-4 | 19449 | requestWake is called at every applyCfg (every step of a slider); two calls before the first answer make two locks, only the last is remembered |
| 07-10 | 23629 picTurn, 23583 Uncrop | No check that the page is still the same when the turned picture is ready (the crop has one, crop.seq): the Undo step is then filed under the page in hand by now |
| 07-11 | 25851 and 25840 | A cut-off recording that cannot be saved (disk full), or whose pages are all erased, stays in margin-rec without a word, at every start again. Same for one made with no page open |
| 07-14 | 24212 "[[" | It waits for a keyup with the key "[". Android's keyboard sends "Unidentified", so on the tablet it cannot work with the keyboard on the screen |
| 08-10 | 26080 (soundMore) | Renaming a recording: when the list of recordings is read again meanwhile (sync, a page turn), loadAudio fills the menu anew and the half-typed name is gone. |
| 08-8 | 27047 | Esc closes any open dialog itself, also "pages for Claude" while it works, although that dialog refuses to be closed then (cancel is prevented at 36516). |
| 08-9 | 27020-27026 | Double tap on an attachment takes it out without a step of its own for Undo: Undo right after it takes the previous typing back together with it. |
| 09-14 | 30075, called only from 10159 | only typed words are announced to another window; handwriting alone (13765) is not, so the other window goes on showing the page without it until it is opened again. Nothing is lost (saveInk joins). |
| 11-10 | 35943 | files dropped or shared while another file is being read (ff.busy) are ignored without a word; shared ones are already out of their box, so they are gone |
| 11-17 | 36577 | adFresh empties body.dataset.noteId before render(); if render() fails it stays empty, and nothing puts it back |
| 11-22 | 37196, 36879 | a picture that needs longer than 8 s to get ready is left out of the saved change without a word |
| 11-23 | 37186-37190, 37264 | "Open the builder chat" while his last spoken words cannot be written down (no net): the saving stands down ("Save without them"), but the chat is opened all the same, without that change |
| 11-8 | 36065, 35971 | PDF opened, then "Not now" (or "as an icon", or an error) |
| 14-11 | 30097 (beforeunload) | words typed on a sheet never set state.dirty: closing the window within 0.7 s of the last letter does not ask, and a read-then-write begun in pagehide does not finish |
| 14-13 | 10168 | "No note <id>": the page was erased for good in another window while it is open here: the write is refused for ever and the notice comes back every 5 s; what he writes goes nowhere. |
| 14-14 | 8876 (purge), 4460 (open, second transaction | only onerror, no onabort: on a full device the browser takes the step back with "abort" alone and the promise never answers (emptying the trash, exactly what he would do then, stands still |
| 14-15 | 4437 (onversionchange) | a newer build in another window takes the storage away at once |
| 14-8 | 25972 | Stop with no page: "Open a page and it will be offered again the next time Margin starts". recoverRecordings needs the session's own page (if (!noteId) return;) |
| 16-8 | 14252, 14277 | Two taps that add half a sheet (or switch to the eraser): both dots are taken off the page, but the first one's step stays in Undo |
| 17-8 | 30489 parkPageUndo | Undo keeps up to 80 whole copies of the words for every page visited, and all handwriting steps, until the app is closed; a page is let go only when it no longer exists (30777). |
| 18-2 | 27162 (savePlace: Math.max(0, p.scrollTop - | he stops where the foot of the page above is still in sight (the head of his page up to 40 % down the screen), goes to another page and comes back, or the app starts again |
| 20-12 | 35988, 36011 | "A new notebook": the notebook is made while the window is still open and the button still works: a second tap makes a second notebook and brings the pages in twice. |
| 20-14 | 35575 (ffDocx) | A picture of a Word file that is broken in the file is left out without a note (.catch(function(){})); an ipynb cell is cut at 20,000 letters without a note only read state |
| 20-15 | 8415 (blobToData), 9103 | One attached file of about 400 MB or more: its base64 is longer than the longest string Chrome allows (536 million letters). |
| 24-1 | 8790 (restoreNotebook) | a section or page group he deleted earlier comes back (empty) when the notebook is deleted and restored |

## found on 31 Dec, after the reading

- **The very foot of a page.** "Type" is on and he taps on the last centimetre of a page, below the end of `#body` (the element there is `.sheet`): no typing line, no keyboard. Rare. (`keyboard-browser` on its side, last check.)
- **Found, 1 Jan 2027: why `big-19-nothingruns` stood still** (three times in two days, at "names and tags:"). Not the app: Chrome had begun to open the next page and never went on. Seen from outside while it happened: no connection to the server, no question open, the old page alive; stopped and asked for once more, it opened at once.
  `tests/_browser.mjs` does that by itself now after twenty seconds and says so in the log; a page that does not answer a question for four minutes is asked what it is busy with, and the suite goes on with an error instead of standing still.
