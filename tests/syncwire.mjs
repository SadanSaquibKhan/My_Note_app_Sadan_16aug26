/* Wiring of light sync into the app. The merge brain lives in sync-client.js;
   this file pins that the app actually calls it, that the password is not in
   the public page, that erases leave a tombstone, and that opening a note
   never waits on the network.

   Run: node tests/syncwire.mjs index.html
*/
import fs from "fs";
const html = fs.readFileSync(process.argv[2], "utf8");
const sw = fs.readFileSync("sw.js", "utf8");
/* MG-04: the round itself (what is waiting, what arrived, merging) moved into the
   helper, next to the merge it uses, so that it can be tested without a browser.
   The assertions below that used to look for it in the page look for it there. */
const client = fs.readFileSync("sync-client.js", "utf8");

let bad = 0;
const eq = (l, c) => { console.log((c ? "  ok   " : "  FAIL ") + l); if (!c) bad++; };

function grab(name){
  const m = html.match(new RegExp("\\n  function " + name + "\\([\\s\\S]*?\\n  \\}"));
  if (!m) { console.log("MISSING " + name); process.exit(1); }
  return m[0];
}

console.log("the key must never be in the public app:");
eq("no hardcoded SYNC_KEY", !/SYNC_KEY\s*=/.test(html) && !/khanssk89\.txt/.test(html));
eq("header uses the saved password, not a literal",
   /headers: \{ "x-margin-key": sync\.key/.test(html));
eq("Settings has URL + password fields",
   /id="syncUrl"/.test(html) && /id="syncKey"/.test(html) && /type="password" id="syncKey"/.test(html));
eq("sync stays off until both are saved",
   /function syncReady\(\)\{[\s\S]*?sync\.url && sync\.key/.test(html));

console.log("reuse the proven merge, do not reinvent it:");
eq("loads sync-client.js, by the revision it was written for (half of a new version must not run)",
   /<script src="sync-client\.js(\?r=(\d+))?">/.test(html) &&
   RegExp("var SYNC_REV = " + /sync-client\.js\?r=(\d+)/.exec(html)[1] + ";").test(html) &&
   RegExp("var REV = " + /sync-client\.js\?r=(\d+)/.exec(html)[1] + ";").test(client) &&
   /SyncCore\.REV === SYNC_REV/.test(html));
/* it used to be last-writer-wins by the clock (mergeRecord); now against the version
   both sides last agreed on, inside the one transaction that writes it */
eq("what arrives is folded in with reconcile, in one storage step",
   /return C\.modify\(store, id, function \(cur\) \{\s*res = look\(cur\); if \(res\.act !== "put"\) return null;/.test(client) &&
   /function look\(cur\) \{\s*var r = reconcile\(\{ store: store, entry: E,/.test(client));
eq("push sends what was written, not a full dump every time",
   /function mark\(store, recs\)/.test(client) && /C\.onWrote\(function\(store, recs\)\{/.test(html) &&
   !/dumpLightMap/.test(client));
eq("a record is only sent if it says something new",
   /E\.h === print\(store, rec\)/.test(client));
eq("dumps local stores through dumpLightMap", /function dumpLightMap\(/.test(html));
eq("service worker caches the helper as extra, not shell",
   /sync-client\.js/.test(sw) && /const EXTRA[\s\S]*sync-client\.js/.test(sw));
eq("service worker does not intercept the sync host",
   /origin !== self\.location\.origin/.test(sw));

console.log("offline-first:");
eq("opening a note is not gated on syncOnce",
   !/function openPage[\s\S]{0,400}syncOnce/.test(html));
eq("a failed sync does not throw into boot",
   /function \(e\) \{ st\.err = \(e && e\.message\) \? e\.message : String\(e\);/.test(client));
eq("ordinary cadence is ~45s", /if \(n <= 0\) return 45000;/.test(html));
eq("failed tries wait longer, capped",
   /Math\.min\(ms \* 2, 300000\)/.test(html));
eq("a header chip shows sync state", /id="syncChip"/.test(html));
eq("password-only fill uses the public server address, not a baked secret",
   /if \(!url && key\) url = SYNC_HINT_URL;/.test(html) &&
   !/SYNC_KEY\s*=/.test(html));
/* The cursor was a time once, and a section stamped a little earlier than the newest
   row was skipped for good (Sec4). The new server numbers its rows; with the old one
   a stretch is read again now and then, and what is known already is passed over. */
eq("the new server's rows are read by number, not by time",
   /"\/changes\?after=" \+ num\(K\.seq\)/.test(client));
eq("with the old server a stretch is read again, so nothing stamped early is skipped",
   /look = st\.first \? 6 \* 3600000 : t - deepAt > 300000 \? 900000 : t - lookAt > 60000 \? 120000 : 10000;/.test(client) &&
   /E\.at === Number\(row\.updated_at\)[^\n]*return \{ act: "skip" \};/.test(client));
eq("once a day the two lists are compared whole", /function compare\(info\)/.test(client) && /since\(K\.day, 86400000\)/.test(client));
eq("sections are applied before notes",
   /var ORDER = \{ notebooks: 0, groups: 1, sections: 2, chunks: 3, notes: 4/.test(client));
eq("creating a section schedules a copy",
   /secSave"\)\.addEventListener[\s\S]{0,900}scheduleSync\(800\)/.test(html));
eq("picture bytes ride as imgdata chunks while there is no file store",
   /function textRows\(a, f\)/.test(client) && /C\.imageSlotChunks/.test(client) && /store: "imgdata"/.test(html));
/* pictures once went as empty slots; a one-time bump repaired that. Now the daily
   comparison finds any picture whose bytes the server does not have. */
eq("a picture the server has no bytes of is sent again", /"imgdata\/" \+ a\.id \+ ":0"/.test(client));

console.log("ink tombstones:");
eq("eraseAt records gone ids",
   /function\(x, y\)\{[\s\S]*?S\.markGone\(Object\.keys\(gone\)\)/.test(html));
eq("lasso delete records gone ids",
   /S\.markGone\(Object\.keys\(ids\)\)/.test(html));
eq("page save writes removed",
   /saveDrawn\(nid, \{ strokes: strokes, removed: removed \|\| \{\}/.test(html));
eq("page load reads removed",
   /* b208: the read goes through the pages kept in hand; the erasure map
      still travels with the strokes on both halves of that */
   /removed: \(a && a\.removed\) \|\| \{\}/.test(html) &&
   /noteSurface\.removed = got\.removed \|\| \{\};/.test(html));
eq("pages with no removed still work (missing means {})",
   /S\.removed = S\.removed \|\| \{\}/.test(html));

{
  const src = ["localMetaKey", "inkHasLocalExtras", "stripBlobs"].map(grab).join("\n");
  const A = new Function(src + "\n return { localMetaKey, inkHasLocalExtras, stripBlobs };")();
  eq("password meta is device-local", A.localMetaKey("syncKey") === true);
  eq("cursor meta is device-local", A.localMetaKey("syncPullSince") === true);
  eq("device id is device-local", A.localMetaKey("deviceId") === true);
eq("open notebooks are device-local (reload must not fight the other device)",
   A.localMetaKey("openNotebooks") === true);
eq("where you were is device-local", A.localMetaKey("lastHash") === true &&
   A.localMetaKey("place:nb1") === true);
  eq("cfg is allowed to sync", A.localMetaKey("cfg") === false);
  const stripped = A.stripBlobs({ id: "a", kind: "audio", blob: "HUGE", dur: 9, orig: "x" });
  eq("stripBlobs drops audio bytes", stripped.blob == null && stripped.orig == null && stripped.dur === 9);
  const merged = { strokes: [{ id: "s1" }, { id: "s2" }], removed: { e1: 1 } };
  const incoming = { strokes: [{ id: "s1" }], removed: {} };
  eq("local extra strokes must be pushed", A.inkHasLocalExtras(merged, incoming) === true);
  eq("identical ink does not bump", A.inkHasLocalExtras(incoming, incoming) === false);
}

{
  const src = grab("syncRetryWait");
  const A = new Function(src + "\n return { syncRetryWait };")();
  eq("first failure retries in 8s", A.syncRetryWait(1) === 8000);
  eq("second failure doubles", A.syncRetryWait(2) === 16000);
  eq("success cadence is 45s", A.syncRetryWait(0) === 45000);
  eq("wait is capped at five minutes", A.syncRetryWait(20) === 300000);
}

if (bad) console.log("\n" + bad + " failed");
process.exitCode = bad ? 1 : 0;
