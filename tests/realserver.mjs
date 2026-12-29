/* The sync server on Cloudflare's own engine (workerd with D1): the old version, then this one on the same table, then back.
   A push to `main` that changes `sync-server/` puts the server online, so run this before every such push:
     mkdir ../mini && cd ../mini && npm init -y && npm install miniflare@4      (once, outside the repo)
     MINIFLARE=../mini OLDWORKER=<b210 folder>/sync-server/worker.js node --no-warnings tests/realserver.mjs
   Without the engine or the old version it says so and tests nothing. */
import { createRequire } from "node:module";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "sync-server");
let Miniflare; try { ({ Miniflare } = createRequire(path.resolve(process.env.MINIFLARE || "../mini", "x.js"))("miniflare")); } catch (e) {}
if (!Miniflare || !process.env.OLDWORKER){ console.log("skipped: needs MINIFLARE and OLDWORKER, see the head of this file"); process.exit(0); }
const NEW = path.join(HERE, "worker.js"), OLD = process.env.OLDWORKER, SCHEMA = path.join(HERE, "schema.sql"), D1 = path.join(os.tmpdir(), "margin-d1-" + process.pid);
fs.rmSync(D1,{recursive:true,force:true});
let ok=0,bad=0; const c=(w,b,x="")=>{ if(b){ok++;console.log("  OK   "+w+(x!==""?"  ["+x+"]":""));}else{bad++;console.log("  BAD  "+w+"  "+x);} };
const start=async(p)=>{ const mf=new Miniflare({modules:true,script:fs.readFileSync(p,"utf8"),compatibilityDate:"2026-08-06",bindings:{SYNC_KEY:"k"},d1Databases:{DB:"margin"},d1Persist:D1}); await mf.ready; return mf; };
const H={"x-margin-key":"k","content-type":"application/json"};
const call=async(mf,m,path,body,txt)=>{ const t=Date.now(); const r=await mf.dispatchFetch("http://s"+path,{method:m,headers:H,body:body==null?undefined:(typeof body==="string"?body:JSON.stringify(body))}); const s=await r.text(); return {st:r.status,t:Date.now()-t,s,j:txt?null:JSON.parse(s)}; };
const env=(o,rows)=>{ const l=JSON.stringify({...o,rows:rows.map(({body,...r})=>({...r,n:body.length}))}); return l.length+"\n"+l+rows.map(r=>r.body).join(""); };
const un=(t)=>{ const i=t.indexOf("\n"),n=+t.slice(0,i),h=JSON.parse(t.slice(i+1,i+1+n)); let p=i+1+n; for(const r of h.rows){r.body=t.slice(p,(p+=r.n));} if(p!==t.length) throw new Error("envelope"); return h; };

let mf=await start(OLD); let db=await mf.getD1Database("DB");
for(const s of fs.readFileSync(SCHEMA,"utf8").replace(/--.*$/gm,"").split(";").map(s=>s.trim()).filter(Boolean)) await db.prepare(s).run();
const T0=Date.now()-1e7, recs=[];
for(let i=0;i<32;i++) recs.push({store:"notebooks",id:"nb_"+i,updated_at:T0+i,deleted:0,device:"tab",body:{id:"nb_"+i,name:"NB "+i}});
for(let i=0;i<260;i++) recs.push({store:"notes",id:"nt_"+i,updated_at:T0+100+i,deleted:0,device:i%2?"tab":"lap",body:{id:"nt_"+i,html:"<p>Wörter ✓ "+"x".repeat(900+i)+"</p>"}});
for(let i=0;i<260;i++) recs.push({store:"assets",id:"ink_nt_"+i,updated_at:T0+500+i,deleted:0,device:i%2?"tab":"lap",body:{id:"ink_nt_"+i,strokes:"y".repeat(20000+i*50)}});
for(let i=0;i<recs.length;i+=40){ const r=await call(mf,"POST","/push",{records:recs.slice(i,i+40)}); if(r.st!==200) console.log("old push",r.st,r.s.slice(0,200)); }
let r=await call(mf,"GET","/pull?since=0&device=tab"); const oldPull=r.j.records.length; c("old server: filled and answers",r.st===200&&oldPull>0,oldPull+" rows, "+r.s.length+" letters");
await mf.dispose();

mf=await start(NEW); db=await mf.getD1Database("DB");
const cols=async()=>(await db.prepare("PRAGMA table_info(records)").all()).results.map(x=>x.name).join(",");
c("before the first call the table is as it was",!/seq/.test(await cols()),await cols());
r=await mf.dispatchFetch("http://s/hello"); c("without the password: refused",r.status===401); await r.text();
r=await call(mf,"GET","/pull?since=0&device=tab"); c("old app, first call, reading: the same rows as before",r.st===200&&r.j.records.length===oldPull,r.j.records.length+" rows, "+r.t+" ms");
r=await call(mf,"POST","/push",{records:[{store:"notes",id:"nt_1",updated_at:Date.now(),deleted:0,device:"tab",body:{id:"nt_1",html:"neu"}},{store:"notes",id:"nt_new",updated_at:Date.now(),deleted:0,device:"tab",body:{id:"nt_new",html:"frisch"}}]});
c("old app, writing: taken, and the table brings itself up to date",r.st===200&&r.j.count===2,r.t+" ms "+r.s.slice(0,120));
c("the table now has the number",/seq/.test(await cols()),await cols());
let n=(await db.prepare("SELECT COUNT(*) a, COUNT(seq) b, COUNT(DISTINCT seq) d, MAX(seq) m FROM records").all()).results[0]; c("every row has its own number",n.a===n.b&&n.b===n.d&&n.a===recs.length+1,JSON.stringify(n));
const trig=(await db.prepare("SELECT name FROM sqlite_master WHERE type='trigger'").all()).results.map(x=>x.name); c("the two helpers for a way back are there",trig.length===2,trig.join(","));
r=await call(mf,"GET","/pull?since=0&device=lap"); const p1=r.j.records.find(x=>x.id==="nt_1"); c("the other old device sees the new words",p1&&/neu/.test(p1.body)&&r.j.records.some(x=>x.id==="nt_new"));
r=await call(mf,"POST","/push",{records:[{store:"notes",id:"nt_1",updated_at:T0,deleted:0,device:"lap",body:{id:"nt_1",html:"alt"}}]}); r=await call(mf,"GET","/pull?since=0"); c("an older version never writes over a newer one",/neu/.test(r.j.records.find(x=>x.id==="nt_1").body));

r=await call(mf,"GET","/hello"); c("new app: hello",r.j.v===2&&r.j.files===false,r.s);
let after=0,all=0,big=0,calls=0,tmax=0; for(;;){ const q=await call(mf,"GET","/changes?after="+after+"&device=neu",null,true); if(q.st!==200){console.log(q.s.slice(0,300));break;} const h=un(q.s); all+=h.rows.length; big=Math.max(big,q.s.length); tmax=Math.max(tmax,q.t); calls++; after=h.next; if(!h.more) break; }
c("new app: everything arrives, in portions",all===recs.length+1,all+" rows in "+calls+" calls, largest "+big+", slowest "+tmax+" ms");
r=await call(mf,"GET","/index?after=0"); c("new app: the list",r.j.list.length===recs.length+1&&!r.j.more);
const was=r.j.list.find(x=>x[1]==="nt_2")[2];
r=await call(mf,"POST","/rows",env({device:"neu"},[{store:"notes",id:"nt_2",was,deleted:0,body:'{"id":"nt_2","html":"ä€😀 zwei"}'},{store:"notes",id:"nt_3",was:5,deleted:0,body:'{"id":"nt_3","html":"zu alt"}'},{store:"notes",id:"nt_x",was:0,deleted:0,body:'{"id":"nt_x"}'}]),true); let h=un(r.s);
c("new app: writes what it has seen, gets the other row back",r.st===200&&h.took.length===2&&h.rows.length===1&&h.rows[0].id==="nt_3"&&/xxx/.test(h.rows[0].body),JSON.stringify(h.took));
r=await call(mf,"POST","/get",{keys:["notes/nt_2","assets/ink_nt_7"]},true); h=un(r.s); c("new app: asks for two, unusual letters intact",h.rows.length===2&&JSON.parse(h.rows.find(x=>x.id==="nt_2").body).html==="ä€😀 zwei");
const many=[]; for(let i=0;i<100;i++) many.push({store:"assets",id:"ink_nt_"+i,was:-1,deleted:0,body:JSON.stringify({id:"ink_nt_"+i,strokes:"z".repeat(9000)})});
r=await call(mf,"POST","/rows",env({device:"neu"},many),true); c("a hundred pieces in one go",r.st===200&&un(r.s).took.length===100,r.t+" ms");
r=await call(mf,"GET","/files/"+"a".repeat(64)+"?n=5"); c("no file store connected: says so",r.st===501);
/* the tray (b244): recordings passed on in pieces of half a megabyte */
{ const name="7".repeat(64), text="A".repeat(699052), post=(device,o={})=>call(mf,"POST","/tray",{device,want:[],...o}), put=async(i,t)=>{ const t0=Date.now(), q=await mf.dispatchFetch("http://s/tray/"+name+"/"+i,{method:"PUT",headers:{"x-margin-key":"k"},body:t}); await q.text(); return {st:q.status,t:Date.now()-t0}; };
  r=await call(mf,"GET","/hello"); c("the tray: hello says that there is one, and how much the database weighs",r.j.tray===true&&r.j.size>1000000,r.j.size);
  r=await post("tab",{ahead:[{h:name,n:5*524288,to:["lap"]}]}); c("the tray: put ready for the laptop",r.st===200&&r.j.asks.length===1&&r.j.asks[0].need==="0-4"&&r.j.early>70e6,r.s.slice(0,200));
  const w=[]; for(let i=0;i<5;i++) w.push(await put(i,text)); c("the tray: five pieces of 700,000 letters are taken",w.every(x=>x.st===200),w.map(x=>x.t+" ms").join(", "));
  r=await call(mf,"GET","/changes?after=99999999&device=lap",null,true); const g=un(r.s); c("the tray: the laptop's ordinary question tells it",g.here===5&&g.asks===0,JSON.stringify({here:g.here,asks:g.asks}));
  r=await post("lap",{want:[{h:name,n:5*524288,need:"0-4"}]}); c("the tray: it takes the question over and hears what is there",r.j.here.length===5&&r.j.ready.length===0);
  const t0=Date.now(), b=await mf.dispatchFetch("http://s/tray/"+name+"/3",{headers:{"x-margin-key":"k"}}), bt=await b.text(); c("the tray: a piece comes back whole",bt===text,(Date.now()-t0)+" ms");
  const before=(await call(mf,"GET","/hello")).j.size; await post("lap",{want:[{h:name,n:5*524288,need:"4"}]}); let l=(await db.prepare("SELECT i FROM tray ORDER BY i").all()).results.map(x=>x.i); c("the tray: what has arrived goes",l.join()==="4",l.join());
  await post("lap"); l=(await db.prepare("SELECT (SELECT COUNT(*) FROM tray)+(SELECT COUNT(*) FROM asks) AS n").all()).results[0].n; c("the tray: empty at the end",l===0); for(let k=0;k<3;k++){ await post("lap",{want:[{h:name,n:5*524288,need:"0-4"}]}); for(let i=0;i<5;i++) await put(i,text); await post("lap"); }
  const later=(await call(mf,"GET","/hello")).j.size; c("the tray: its room is used again and again, the database does not grow",later<=before+800000,before+" -> "+later); }
r=await mf.dispatchFetch("http://s/changes",{method:"OPTIONS"}); c("the browser may ask first",r.status===200&&/PUT/.test(r.headers.get("access-control-allow-methods"))); await r.text();
await mf.dispose();

mf=await start(OLD); db=await mf.getD1Database("DB");
r=await call(mf,"POST","/push",{records:[{store:"notes",id:"nt_back",updated_at:Date.now(),deleted:0,device:"tab",body:{id:"nt_back"}},{store:"notes",id:"nt_4",updated_at:Date.now(),deleted:0,device:"tab",body:{id:"nt_4",html:"vier"}}]}); c("way back: the old server still writes on the new table",r.st===200&&r.j.count===2,r.s.slice(0,160));
r=await call(mf,"GET","/pull?since=0"); c("way back: and reads",r.j.records.some(x=>x.id==="nt_back"));
n=(await db.prepare("SELECT COUNT(*) a, COUNT(seq) b, COUNT(DISTINCT seq) d FROM records").all()).results[0]; c("and its rows get a number",n.a===n.b&&n.b===n.d,JSON.stringify(n));
await mf.dispose();
console.log("\n== real engine: "+ok+" ok, "+bad+" failed"); process.exit(bad?1:0);
