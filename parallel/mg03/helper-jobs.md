# MG-03 helper jobs — started 27 Dec 2026, cut off by the usage limit, NOTHING delivered

Helpers never edit the repo. Test browsers use their own ports: `node parallel/mg03/rig.mjs <folder> <httpPort> <cdpPort>`
in the background, then run a suite with `MARGIN_PORT=<httpPort> MARGIN_CDP=http://127.0.0.1:<cdpPort>`. Not 8770 / 9222.
"Old build" = `git worktree add --detach <folder> 90f3851`.
Which are worth it: **H, M, J, F yes** (H needs the strong model). A, B cheap web lookups. D can be done while fixing
`deleteNote`. C, E, L, Q only if the work gets stuck there.

## H — the test, and the "before" numbers (becomes `tests/recfollow-browser.mjs`)
Black box, must run on old and new build. Fixture: 5 pages. Pages 1-4 no typing, 14 handwritten "words" each (3 short
strokes, ~90x30 page units, y 140 to 1400, x cycling 90/330/560) with `t` = startedAt + offset, one word every 5 s: page 1
0-70 s, page 2 70-140, page 3 140-210, page 4 210-280, back on page 2 three words near y 600 at 282/286/290, page 5
295-365 with 12 typed paragraphs carrying `data-at`. On page 1 also one marker and one pencil stroke at 65 s near the
top. Sound: a real WAV made in the page (8 kHz, 8 bit, 370 s), stored with `MarginCore.createAudio` and the page track.
Start: `MarginRec.play(id, 0)` if it exists, else the first button in `#audioList`. Seek: `#playPos` + "input" event.
Screen place of a page point: `window.__tf.inkLayer` (last canvas transform, device pixels).
1. SEEK, paused, 18 moments (first and last word of pages, the return to page 2): right page? word wholly on screen, inside
   6-94 % of the page area, not covered? still so 1.5 s later? -> "n of 18".
2. PLAY at 2x from 30 s for 26 s: share of frames with the word on screen; number of separate scroll movements; largest
   jump in one frame without a page change.
3. HANDS OFF: drag 500 px while playing: no scroll by the app for 5.5 s after the glide ends; following again by 10 s.
4. FADE: alpha of a past word against future pen, marker, pencil strokes; then scroll 60 px: frames in which a future
   word is painted at full strength.
5. TAP WITH NOTHING PLAYING: count real `play()` calls; a tap starts no sound; `#hearHere` appears near the word, starts
   at its moment (-4 s to +1 s); empty paper shows nothing; same for a typed paragraph.
Sizes: default and `MARGIN_W=779 MARGIN_H=1244 MARGIN_DPR=2.25`.

## M — pause, resume, lost microphone (measure in Chrome)
Is paused time left out of the file (5 s + 6 s pause + 5 s = 10 or 16 s)? Does a piece come at `pause()` or is
`requestData()` needed? Stop while paused; five quick pauses. Track ended from outside: events and their order, last piece?
Muted track: exact zeros in an AnalyserNode? Does the pretend microphone give exact zeros between beeps? Two recorders at
once. Names of the errors when refused or no device. Does reading the level change the file?

## J — jumping inside a one-hour recording
WebM as MediaRecorder writes it (Segment of unknown size, no index). Make 60 and 90 minutes with `ffmpeg -live 1`, a tone
that tells the minute, `MarginRec.withDuration`, then jump to 5, 20, 45, 59, 1, 30 min: time until "seeked", real place.
Same from IndexedDB, and with an index for comparison. Verdict: must the app write an index or not?

## F — the screen around the player
Three sizes; page with and without a recording, playing, recording, all also in Immerse: rectangles of every bar and
floating thing. Main question: by how many pixels does the page jump right after a turn when `#audioBar` comes or goes?

## A — microphone in the background (web): screen off, other app in front, other app recording, call, Samsung battery
settings: what happens and which event does the page get? Primary sources (Android "sharing audio input", Chromium).
## B — clear lecture sound (web): echo cancelling, noise removal, gain for a speaker 3-15 m away; 16 / 24 / 32 kbit/s.
## C — what people complain about in note replay (Notability, Goodnotes, Samsung Notes).
## D — every path of an audio row (export, import, sync, duplicate, delete, restore, purge) with the new fields; safest fix
for a page deleted while its recording covers other live pages; storage full at Stop.
## E — working sheets: where to note "this sheet is open now" while recording; showing it in playback.
## L — everything our own scrolling could fight with (list of guards is in `MG-03.md`).
## Q — icons in the b210 style: play, pause, back 10, forward 10, list, rename, bin, close, hear from here.
