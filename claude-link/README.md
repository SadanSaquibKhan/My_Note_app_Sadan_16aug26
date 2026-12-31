# Margin for Claude (MG-07)

A small Cloudflare Worker, `margin-claude`, through which Claude reads the notes and adds new pages.
It stands beside the sync server (`../sync-server`) and uses **the same database**. It is a program of
its own on purpose: if it breaks, sync does not notice.

    tablet, laptop  <->  margin-sync  <->  database (D1 "margin")  <->  margin-claude  <->  Claude

## What it may do

Four tools (1.0 had seven; their names are still answered, `BEFORE` in `worker.js`):

- `list`: the notebooks; the pages of one (`notebook`, `section`); the pages changed last (`recent`); pages with
  certain words (`find`: typed words, titles, tags, kept handwriting).
- `read`: one page or several: `last`, a name (`S2P3`), a number, a list with commas, a run (`3-9`), a section.
  Typed text comes as Markdown, handwriting as a picture (Claude reads it by looking), photos as small previews.
- `add_page`: a new page from Markdown, with formulas, tables and drawings (TikZ or SVG). New rows with new names,
  in the shape the app itself writes. The page says "From Claude" and the date, and goes into the section named,
  or into "From Claude" (made if it is not there).
  With `to_page` (1.2) it goes to the foot of a page that exists: not into the page, but beside it, as a record of its own
  (`assets`, kind `addition`). The app lays it down below everything that is there; Undo takes it out.
- `keep_text`: what Claude has read in a page's handwriting, kept as text beside the notes. It is used instead of the
  picture until a stroke is added, and `find` looks through it.
- Never: change or delete a note. There is no UPDATE, REPLACE or DELETE on the table `records` in `worker.js`,
  and `tests/claudelink.mjs` fails if one appears. It keeps three small tables of its own: `claude_info`, `claude_map`,
  `claude_text`.

## What an answer costs

Every answer is paid for by the user, in tokens, and is read again with every question that follows in the same
chat. A picture costs one token for each square of 28 x 28 dots, whatever is on it. So (1.1):

- Handwriting is drawn only as large as it must be to be read: `fitInk` measures how large he writes, 10 dots for a
  small letter (`READABLE`), empty stretches of the page are closed up. `closer=true` draws it at 18.
- Photographs come 392 dots long (`PREVIEW`), a PDF page or a page that is only one picture 1,092 (`PAPER`);
  `picture=2` shows one large. A drawing comes as words, or as the TikZ it was made from.
- Lists carry no long ids, empty pages stand in one line, the instructions to Claude have an upper limit
  (`tests/claudelink.mjs`).
- A figure in TikZ is about a fifth of the same figure in SVG.

## Who gets in

Claude signs in the way it does for Google Docs (OAuth). The user types his Margin sync password on this
Worker's own page; Claude never sees it. The password is the **secret `SYNC_KEY`** of this Worker and is
nowhere in this repo. A pass lasts a day and renews itself, for up to half a year without use. "Switch off" on the Worker's page
(its address without `/mcp`) makes every pass worthless at once.

## Put it online (once)

From GitHub, so that later versions go online by themselves with a push to `main`:

1. dash.cloudflare.com, Workers & Pages, Create application, GitHub, this repo.
2. Name `margin-claude` (it must be the name in `wrangler.toml`), root directory `claude-link`, Save and Deploy.
   The database, the photo helper and the rest are read from `wrangler.toml`.
3. The Worker, Settings, Variables and Secrets: add the **secret** `SYNC_KEY`, the same password as in Margin.
4. Open `https://margin-claude.<name>.workers.dev/`. It must say "Ready".
5. Claude: Customize, Connectors, Add, Add custom connector, the address with `/mcp` at the end, Connect.

Or with the command line: `npx wrangler deploy`, then `npx wrangler secret put SYNC_KEY`, in this folder.
Or by hand in the dashboard: a new Worker, paste `worker.js`, bind the D1 database `margin` as `DB`, add the secret.
It works without `nodejs_compat` and without the `IMAGES` binding too (a little slower; big photos are not shown).

Optional plain variables: `READ` = `0` or `ADD` = `0` (or `false`, `no`, `off`) switch one half off; `UTC_OFFSET` = minutes (330 = India).

## Limits

- What is on the server is what Claude sees: a page is there after the app has synced.
- Handwriting is found by looking at pages, or by `find` once its words were kept with `keep_text`.
- Recordings are named, not heard. Pictures on the web are not fetched, on purpose: a page that asks for
  one could carry notes out.
- The free plan gives a request 10 ms of processor time. Measured on Cloudflare's runtime (workerd), first call
  after a pause / later: lists 5 to 12 / 2 to 6 ms, a typed page 12 / 4, a page of handwriting 19 / 12, adding a page
  10 to 16 / 4 to 9. That is why the database does the searching and the drawing code warms up at the start.

## Tests

    node --no-warnings tests/claudelink.mjs         the Worker beside the sync server, on one database
    node tests/words.mjs index.html                 Markdown in and out, drawings; the two copies are the same
    node tests/tikz.mjs index.html                  drawings written in TikZ
    node tests/browser-run.mjs claudelive           the real app: he writes, Claude reads; Claude adds, he sees it
    node tests/browser-run.mjs fromclaude           what is pasted from Claude keeps its shape

The blocks "MG-07 words" and "MG-01 drawings" in `worker.js` are the same, letter for letter, as those in `index.html`.
Change `parallel/MG-07/src/words.js` or `tikz.js` and run `node parallel/MG-07/build.mjs`; it puts them into both.
The order of pages and sections is taken over from the app (`splitSeries`, `sortPages`, `coverSpans` ...): if the
app changes it, change it here too; `tests/claudelink.mjs` compares the two on 200 made-up notebooks.
