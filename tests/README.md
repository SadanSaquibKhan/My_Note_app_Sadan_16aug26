# Margin tests

**Everything with one command, from the repo root:**

```
node tests/all.mjs            all of it: 121 plain checks (30 s), 60 browser suites (about 45 minutes, two at a time)
node tests/all.mjs plain      after every edit
node tests/all.mjs lasso pic  only suites with one of these words in their name
node tests/all.mjs server     the sync server, also on Cloudflare's own engine
```

`--side` his tablet on its side, `--size=390x844x3` any other screen, `--fresh` forget earlier results. The head of `all.mjs` says the rest.
Needs Node 22 and an installed Chrome (`CHROME=<path>` if it is not found), nothing else.

- `*-browser.mjs` drive a real Chrome (kit: `_browser.mjs`, two devices: `_twodev.mjs`, the server: `_syncserver.mjs`). A new one goes into the list in `browser-run.mjs`.
- `check.js`, `ids.js`, `nest.js`, `names.mjs`: syntax, ids, tags, no name used twice. `news.mjs`: the list "What is new".
- `MARGIN_FAULTS=1 node tests/all.mjs <words>`: at the end of each suite's log stands what the app itself did wrong meanwhile (errors, promises that failed, what it wrote to the console).
- `known.txt`: lines that fail because the test is out of date.
- `python3 tests/bump.py . <N>`: the build number (the folder that contains `index.html` and `sw.js`).
