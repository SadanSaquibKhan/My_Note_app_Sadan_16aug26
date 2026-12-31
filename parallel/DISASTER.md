# When something is lost: what to do

Each device has all your notes. The server has them, too. A backup file is the third copy.
As long as one of the three is left, your notes are there. So: no hurry, and do not clear or "reset" anything.
Everything below begins in Margin under Settings, "Sync and backup".

## The server is empty, or somebody made it new

1. Open Margin on the laptop. Leave it open for ten minutes, on Wi-Fi.
2. Do the same on the tablet. All notes go up again by themselves.
3. Ready when both say "all saved on both".
4. If it says "the table 'records' is missing": ask Claude to run `schema.sql` once. Then go on with 1.

## The tablet is lost, broken or new

1. Open Margin on the new tablet. "Address and password": type in the sync password. "Save and test".
2. Leave it open on Wi-Fi. "fetching … so far" counts. Your settings come along.
3. Recordings come from the laptop: leave Margin open there as well.
4. Gone is only what was on the old tablet alone: written without internet, or recorded and never copied.
5. If it was stolen: ask Claude to change the sync password. Then type the new one in on each device.

## An old tablet comes out of the drawer

Just open it. It catches up by itself. What you had written on it back then is put together with the rest.

## A note is gone

1. Look in "Recently deleted". It stays there for at least 30 days. "Restore" brings it back on both devices.
2. The page is there and words are missing: Undo. Then look under "Versions kept beside a page".
3. Still nothing: "Safety copies". Save the one from before as a file. Open it with "Open a backup file".
4. Leave the choice on "Keep both, side by side". Then nothing newer is written over.
5. Had you thrown the page away? Then it lies in "Recently deleted" again a minute after you opened the file.
   Press "Restore" there. After that it stays.

## The backup is needed

1. "Open a backup file". Take the newest file first.
2. The typed pages come in first, then handwriting, then pictures, then recordings.
3. The message says what is missing. "Cut off" or "damaged": what is whole is in. Open an older file as well.
4. "No room": make room, then open the same file again. It goes on where it stopped.
5. The small daily file has no pictures. Open the one "with pictures" after it.

## A clock was wrong

Set it right and go on. Nothing is lost by it. Some pages stand at the top of the list for a while.

## Putting the server back to an earlier day (Cloudflare calls it "Time Travel")

NOT TRIED OUT. The names of the buttons may differ. Seven days back on the free plan, thirty on the paid one.
You will hardly ever need it. It is not the way to one lost note (see above).

1. First save a backup on the laptop: "Save everything with recordings".
   **Have you invited other people?** Then do this step together with Claude: the list of people goes back to that day as well,
   and whoever came after it would stand before a closed door. The way round is at the end of this page.
2. Go to dash.cloudflare.com, "Storage & Databases", "D1", and open the database "margin".
3. "Time Travel" or "Restore": choose the day and the hour. If there is no such button, on the PC:
   `npx wrangler d1 time-travel restore margin --timestamp=2026-12-24T18:00:00Z`
4. It shows a "bookmark" of how it was before. Copy it: with it this step can be taken back.
5. Open Margin on both devices, ten minutes each. What is newer there goes up again by itself.
   Pages you erased for good after that day can come back. Throw them away once more.

### For Claude: the list of people around such a step (tried out on 31 Dec with wrangler's own local database)

The notes of invited people lie on shelves of their own and do not go back. Only the table `people` (who, which key, which shelf) lies in the owner's database.

```
npx wrangler d1 export margin --remote --table=people --no-schema --output=people.sql     (before the restore)
sed 's/^INSERT INTO/INSERT OR REPLACE INTO/' people.sql > back.sql
npx wrangler d1 execute margin --remote --file=back.sql                                   (after it, before anybody is invited)
```

- `people.sql` holds names. It does not go into the repo.
- A restore that was done without this can be taken back with the "bookmark" and done again with it.
