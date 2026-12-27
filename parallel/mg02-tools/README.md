# MG-02's measuring tools (not part of the app; may be left out at the merge)

Saved 27 dec26 by chat "MG-02 · handwriting feel and hold-to-tidy shapes · 27 dec26", so that the pen can be measured
again from any account. They were written for a Linux cloud session with `/usr/bin/google-chrome`.
`<root>` is a folder with the app in it: this repo, or b210 taken out beside it with `git worktree add ../b210 90f3851`.

- `rig.mjs`: a Chrome of its own (ports 9333 and 8791), a real window at the tablet's 2.25; the others use it.
- `line.mjs <root> <name> '{"heavy":700}'`: writes small letters at 100 % and 75 %, prints the distance from the pen's
  path and the time per pen move and per lift, saves screenshots (folder: `OUT`, else /tmp).
- `perf.mjs <root> <name> 2000`: a frame of scrolling on a full page, and one very long scribble.
- `turn.mjs <root> <name> 700`: a finger across the join between two full pages: work done, pauses over 50 ms.
- `look.mjs`, `look2.mjs`: photographs of the eraser's ring, its menu and the handwriting settings.
- `suites.sh`, `quick_all.sh`: run many suites one after another, and compare the quick tests with an older build. The
  paths at their top have to be changed first.
- `quick_tests_on_b210.txt`: which quick tests already failed on b210 (first number not 0).
