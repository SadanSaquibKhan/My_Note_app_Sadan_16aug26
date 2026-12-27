#!/bin/bash
# the simulation with a printout for pictures that differ and pages in the trash
cp /home/claude/my_note_app_sadan_16aug26/tests/syncsim.mjs /home/claude/work/rig/simdbg.mjs
python3 - <<'PYEOF'
p='/home/claude/work/rig/simdbg.mjs'
s=open(p).read()
R='/home/claude/my_note_app_sadan_16aug26'
s=s.replace('"./_idb.mjs"','"%s/tests/_idb.mjs"'%R).replace('"./_syncserver.mjs"','"%s/tests/_syncserver.mjs"'%R).replace('createRequire(import.meta.url)("../sync-client.js")','createRequire(import.meta.url)("%s/sync-client.js")'%R).replace('root = path.join(here, "..")','root = "%s"'%R)
s=s.replace('''say("the picture's bytes differ, " + k, b); }''','''{ say("the picture's bytes differ, " + k, b); await dbg(k.slice(7)); } }''')
s=s.replace('''  const versions = a0.filter''','''  if (hidden.length) { const pg = a0.filter(r => r.notebookId && typeof r.html === "string" && r.deletedAt && hidden.some(w => r.html.includes(w))); for (const g of pg) { console.log("  TRASH", seed, g.id, "deletedAt", g.deletedAt, "via", g.deletedVia, "editedOn", g.editedOn, "last", g.lastEdited, g.html.slice(0, 200)); console.log("   ", srv.stats.log.length, "story", (globalThis.TALE[g.id] || []).join("  ")); } }
  const versions = a0.filter''')
s=s.replace('''  const act = {''','''  globalThis.TALE = {}; const tale = (id, t) => { (TALE[id] = TALE[id] || []).push(t); };
  async function dbg(id) { console.log("  PICTURE", seed, id.slice(-6), "files:", !!srv.files); for (const d of D) { const g = async n => new Promise(r => { const o = d.idb.open("margin-sync"); o.onsuccess = () => { const q = o.result.transaction([n]).objectStore(n).get(n === "files" ? id : "assets/" + id); q.onsuccess = () => r(q.result); }; }); const f = await g("files"), e = await g("entries"); const sh = x => x && (x.blob ? x.blob.h.slice(0, 5) : "-") + "/" + (x.orig ? x.orig.h.slice(0, 5) : "-"); const rec = await d.C.getAsset(id); console.log("   ", d.name, "is", sh(f && f.is), "want", sh(f && f.want), "up", f && f.up ? Object.values(f.up).map(v => v.slice(0, 5)).join("/") : "", "miss", f && f.misses, "| entry", sh(e && e.b && e.b._f), "at", e && String(e.at).slice(-6), e && e.dev && e.dev.slice(-3), "| rec", rec && rec.w, rec && String(rec.lastEdited).slice(-6), rec && rec.editedOn.slice(-3), rec && rec.blob && rec.blob.size); }
    srv.db.prepare("SELECT id, updated_at, device, deleted, substr(body,1,230) AS b FROM records WHERE id LIKE ?").all("%" + id + "%").filter(r => /:0$/.test(r.id) || !/:/.test(r.id)).forEach(r => console.log("      srv", r.id.slice(-9), String(r.updated_at).slice(-6), (r.device || "").slice(-3), r.deleted, (/"slot":"(\\w+)"/.exec(r.b) || [])[1], (/"rev":"(\\w{6})/.exec(r.b) || [])[1])); console.log("    ", (TALE[id] || []).join("  ")); }
  const act = {''')
s=s.replace('''await d.C.deleteNote(p.id); },''','''await d.C.deleteNote(p.id); tale(p.id, d.name + " deletes"); },''')
s=s.replace('''if (t.length) await d.C.restoreNote(pick(t).id); },''','''if (t.length) { const q = pick(t).id; await d.C.restoreNote(q); tale(q, d.name + " restores"); } },''')
s=s.replace('''await d.C.deleteNotebook(b.id); } },''','''for (const p of await d.C.notesIn(b.id)) tale(p.id, d.name + " deletes its notebook"); await d.C.deleteNotebook(b.id); } },''')
s=s.replace('''await d.C.saveNote(p.id, { html: b.join(""), title: p.title, pinned: p.pinned }, was); },''','''await d.C.saveNote(p.id, { html: b.join(""), title: p.title, pinned: p.pinned }, was); tale(p.id, d.name + " types " + (inPage(b.join("")).slice(-1)[0] || "")); },''')
s=s.replace('''async sync(d) { await d.sync(); }''','''async sync(d) { await d.sync(); for (const k in TALE) tale(k, d.name + (d.offline ? " offline" : " syncs")); }''').replace('''async sync2(d) { await d.sync(); },''','''async sync2(d) { await act.sync(d); },''')
s=s.replace('''blob: a.orig, orig: null, w: 400, h: 300 });''','''blob: a.orig, orig: null, w: 400, h: 300 }).then(() => tale(a.id, d.name + " uncrops"));''').replace('''w: 100 + ri(200), h: 100 + ri(200) }); }''','''w: 100 + ri(200), h: 100 + ri(200) }).then(() => tale(a.id, d.name + " crops")); }''')
s=s.replace('''const p = pick(l), a = await d.C.createImage(p.id, mk(), 400, 300);''','''const p = pick(l), a = await d.C.createImage(p.id, mk(), 400, 300); tale(a.id, d.name + " adds");''')
open(p,'w').write(s)
PYEOF
