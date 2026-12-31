# Margin sync server (Cloudflare Worker + D1, and R2 if it is connected)

The small always-on service that carries notes between the user's devices.
`worker.js` is the whole of it. **Since 28 Dec 2026 a push to `main` that changes this folder is a release of the server:** `margin-sync` is connected
to this repo at Cloudflare (Settings, Builds: branch `main`, root directory `/sync-server`, watched `sync-server/*`, no builds of other branches),
the way `margin-claude` is. The password stays where it is, in the dashboard (`keep_vars` in `wrangler.toml`).

- **D1** (database `margin`, binding `DB`): notes, sections, notebooks, handwriting,
  settings, and small pictures as text.
- **R2** (bucket `margin-files`, binding `FILES`, optional): sound, pictures, files,
  in pieces of one megabyte named after their contents. Without it (that is how it is
  today) recordings and files pass over **the tray** (b244): a device names what it misses,
  the other one puts pieces of half a megabyte down, and what has arrived is taken away.
  Never more than `TRAY_MB` (a plain variable, optional, default 100) lie there, and less when the
  database comes near its 500 MB: the notes come first.
- **Workers AI** (binding `AI`, in `wrangler.toml`): the speech model. Without it `/words` answers 501 and the app
  lets Chrome write down what is said. Neither sound nor words are stored.
- **`SYNC_KEY`** (a secret): the owner's password, which every request of his devices carries. Never in this repo.
- **Durable Objects** (binding `SHELF`, class `Shelf`, in `wrangler.toml`): the closed places of the people he has invited, each a small
  database of its own that makes itself at the first visit. Free plan: 5 GB for all of them together; one may fill 300 MB (`mb` in the
  table `people`). Without the binding everything works for the owner alone, and `/people` answers 501.
- `APP` (a plain variable, optional): the address of the app, or several with commas between them. Only pages from there may read the answers.
- `FILES_LIMIT_GB` (a plain variable, optional, default 9): the store refuses new files
  before the free 10 GB are used up.

## Version 2 (MG-04, 27 dec26)
Older app builds go on working: `/push` and `/pull` answer as they always did.
A new app build works with an older Worker too (it asks `/hello`, gets a 404, and
uses the old way), so the app and the Worker can be updated in either order.

The table brings itself up to date on the first request: one column (`seq`, a number
the server gives every write), one index, four small tables (`files`, `info`, and since b244
`tray` and `asks`), and two triggers. No SQL has to be typed. No note is ever deleted or
rewritten; only the pieces on the tray go, when they have arrived.

| Address | What it does |
|---|---|
| `GET /hello` | version, whether there is a file store, how full it is |
| `GET /changes?after=<seq>&device=<id>` | everything written after that number, not the caller's own |
| `GET /index?after=<seq>` | the list of all rows without their contents |
| `POST /get {keys}` | the contents of those rows |
| `POST /rows` | writes a row only if it is still the one the device last saw; otherwise gives the present one back |
| `/files/<sha>` , `/files/<sha>/<i>` | the file store: see the comment above `files()` |
| `/tray`, `/tray/<sha>/<i>` | recordings and files passed on in pieces, without a file store (b244): see the comment above `tray()` |
| `POST /words` | what is said into the app, written down by Whisper (b231): see the comment above `words()` |
| `GET /people`, `POST /people {name}`, `POST /people/<n> {off \| name \| newkey \| mb}` | only for the owner: whom he has invited. A key is shown once and kept only as its SHA-256 |

`/changes`, `/get` and `/rows` use an envelope (a small list, then the contents one
after the other) so that a page is never unpacked in the Worker: the free plan gives a
request 10 ms of thinking time.

**Going back, to a version before the shelves:** by a push, not in the dashboard (Cloudflare does not go back behind the version that made
the class `Shelf`): the old `worker.js` with one line more, `export class Shelf { fetch() { return new Response("", { status: 503 }); } }`, and
`wrangler.toml` as it is. The shelves stay where they are. **Between later versions:** dashboard, Workers & Pages, margin-sync, Deployments, the three dots
beside the earlier version, Rollback. What the old code writes meanwhile gets its
number from the triggers, so nothing is overlooked when version 2 returns.

## Tests
`node tests/server2.mjs` (this file alone), `node tests/syncsim.mjs` (random worlds with
the app's own storage code), and the two-device browser suites. `tests/_syncserver.mjs`
runs this very file on the PC, with a small stand-in for D1 and R2.

## Setting it up from nothing
Needs `schema.sql` once (dashboard: D1, margin, Console), the binding `DB`, the secret
`SYNC_KEY`, and the code of `worker.js`. With the command line: `wrangler d1 create
margin`, `wrangler d1 execute margin --file=schema.sql --remote`, `wrangler secret put
SYNC_KEY`, `wrangler deploy`.

## Cost
One person with two devices stays far inside the free plan: about 8,000 of 100,000
requests and 5,400 of 100,000 written rows in a day of ten hours with both open and three
hours of writing (counted by `tests/askless.mjs`; until b246 it was 32,000 and 15,000).
When the free amount is used up, the app waits until midnight UTC and says so. R2 is free up to 10 GB. Speech: 10,000
"neurons" a day are free, Whisper large v3 turbo takes 46.6 for a minute of sound (read
at Cloudflare on 29 Dec 2026), so about 3 hours 35 minutes a day. After that the free plan
says no until midnight UTC; it never charges.
