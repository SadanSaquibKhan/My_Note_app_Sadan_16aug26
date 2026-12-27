/* the old build b210: its real storage code and merge code, and its sync loop copied from syncOnce / applyPulledRows (pictures left out) */
import fs from "node:fs"; import { createRequire } from "node:module"; import { FakeIDB, loadCore } from "../tests/_idb.mjs";
const B = "/home/claude/work/b210/", html = fs.readFileSync(B + "index.html", "utf8"); fs.copyFileSync(B + "sync-client.js", new URL("./_b210-sync-client.cjs", import.meta.url)); const S = createRequire(import.meta.url)("./_b210-sync-client.cjs");
export async function oldDevice(name, srv, o = {}) {
  const d = { name, idb: o.idb || new FakeIDB(), skew: o.skew || 0, S }; d.C = loadCore(html, { idb: d.idb, SyncCore: S, skew: () => d.skew }); await d.C.open();
  const now = () => Date.now() + d.skew, call = async (p, b) => (await fetch(d.url + p, { method: b ? "POST" : "GET", headers: { "x-margin-key": "test-key", "content-type": "application/json" }, body: b ? JSON.stringify(b) : undefined })).json(); d.url = srv.url;
  d.sync = async () => { const C = d.C, marked = now(); let since = Number(await C.getMeta("syncPullSince", 0)) || 0; const got = (await call("/pull?since=" + Math.max(0, since - 120000) + "&device=" + C.deviceId())).records;
    for (const r of got) { const inc = JSON.parse(r.body); if (r.store === "imgdata") continue; if (!inc.id) inc.id = r.id; if (inc.lastEdited == null && !r.deleted) inc.lastEdited = r.updated_at; if (r.deleted && inc.deletedAt == null) inc.deletedAt = r.updated_at;
      let mine = await C.getSynced(r.store, r.id); if (r.store === "meta" && mine) mine = { id: mine.k, k: mine.k, v: mine.v, lastEdited: mine.lastEdited || 0, editedOn: mine.editedOn };
      const m = S.mergeRecord(mine, inc); if (C.inkHasLocalExtras(m, inc)) { m.lastEdited = now(); m.editedOn = C.deviceId(); } await C.putSynced(r.store, m); since = Math.max(since, Number(r.updated_at)); }
    await C.setMeta("syncPullSince", since); const recs = S.changedSince(await C.dumpLightMap(), Number(await C.getMeta("syncPushSince", 0)) || 0); if (!recs.length) return 0;
    for (let i = 0; i < recs.length; i += 40) await call("/push", { records: recs.slice(i, i + 40) }); await C.setMeta("syncPushSince", marked); return recs.length; };
  return d;
}
