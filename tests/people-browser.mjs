/* Several people, each with a closed place of their own (parallel/ACCOUNTS.md, steps 3 and 4): the app's side.

   The owner: Settings, "People", a link for somebody, a new link, off and on again. The link on an empty device, on one with notes, on
   one that copies with somebody else already (refused, and not a byte of its storage different), in a window that is open already. A
   member sees the name and nothing of the owner's. An older server: nothing of all this is there.

   The real server program with its shelves stands behind it (tests/_syncserver.mjs); every device is a browser of its own (tests/_twodev.mjs).
   Nothing is called inside the app: what is pressed is pressed with a real tap, what is asked is asked of the screen and of the storage.
   Run: node tests/browser-run.mjs people     (SHOT=<folder> also writes down a picture of every window) */
import { fileURLToPath } from "node:url";
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path"; import { tmpdir } from "node:os";
import { APP, kit, sleep } from "./_browser.mjs";
import { dumpAll, openDevice } from "./_twodev.mjs";
import { startSyncServer } from "./_syncserver.mjs";
const T = kit(), SIZE = { width: 876, height: 1351 }, SHOT = process.env.SHOT, worker = fileURLToPath(new URL("../sync-server/worker.js", import.meta.url));
const srv = await startSyncServer({ workerPath: worker, key: "owners-word" });
const until = async (f, ms = 12000) => { const t = Date.now(); for (;;) { let v; try { v = await f(); } catch (e) { v = null; } if (v || Date.now() - t > ms) return v; await sleep(80); } };
const snap = async (d, n) => { if (SHOT) { await sleep(250); writeFileSync(`${SHOT}/pp_${n}.png`, Buffer.from((await d.cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64")); } };
/* a tap in the middle of the first thing that can be seen and has these words (or none) */
const tap = async (d, css, words) => {
  const at = await until(() => d.call(function (css, words) {
    const e = [...document.querySelectorAll(css)].find(e => e.getBoundingClientRect().width > 0 && !e.disabled && (!words || e.textContent.indexOf(words) >= 0)); if (!e) return null;
    const box = e.closest(".sxview, .sxfront"); let r = e.getBoundingClientRect(); if (box) { const b = box.getBoundingClientRect(); if (r.top < b.top || r.bottom > b.bottom) { e.scrollIntoView({ block: "center" }); r = e.getBoundingClientRect(); } }
    const p = [r.left + r.width / 2, r.top + r.height / 2], hit = document.elementFromPoint(p[0], p[1]); return hit && (e === hit || e.contains(hit) || hit.contains(e)) ? p : null; }, css, words || ""), 5000);
  if (!at) throw new Error(d.name + ": nothing to tap: " + css + " " + (words || ""));
  const m = (type, o) => d.cdp.send("Input.dispatchMouseEvent", { type, x: at[0], y: at[1], button: "left", clickCount: 1, ...o });
  await d.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: at[0], y: at[1] }); await m("mousePressed", { buttons: 1 }); await sleep(20); await m("mouseReleased"); await sleep(160);
};
const page = d => d.call(() => document.getElementById("setDlg").open ? document.getElementById("setDlg").dataset.sx : "");
const ask = d => d.call(() => { const D = document.getElementById("ppDlg"); return D && D.open ? { title: D.querySelector("h3").textContent, words: [...D.querySelectorAll("p")].map(p => p.textContent).join(" "), buttons: [...D.querySelectorAll("button")].map(b => b.textContent) } : null; });
const asked = (d, re) => until(async () => { const a = await ask(d); return a && a.buttons.length && (!re || re.test(a.title + " " + a.words)) ? a : null; });
const rows = d => d.call(() => [...document.querySelectorAll("#ppBox .pprow")].map(r => ({ n: +r.dataset.n, name: r.querySelector(".sxname").textContent, how: r.querySelector(".sxnow").textContent, buttons: [...r.querySelectorAll("button")].map(b => b.textContent) })));
const settings = async (d, to) => { await d.ev(`(document.getElementById("setDlg").open || document.getElementById("setBtn").click(), true)`); await sleep(350); if (to) { await tap(d, '.sxfront [data-go="sync"]'); await sleep(250); } };
const people = async d => { await shut(d); await settings(d, "sync"); await tap(d, '.sxpage[data-page="sync"] button.sxrow', "People"); await sleep(500); };
const shut = async d => { await d.ev(`(document.getElementById("setDlg").open && document.getElementById("setClose").click(), true)`); await sleep(250); };
const creds = d => d.call(async () => [await MarginCore.getMeta("syncUrl", ""), await MarginCore.getMeta("syncKey", "")]);
const code = o => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url"), inside = link => JSON.parse(Buffer.from(link.split("#join=")[1], "base64url").toString());
/* everywhere these words could have been left behind */
const traces = (d, words) => d.call(async function (words) {
  const out = [], look = (where, x) => { let s = ""; try { s = JSON.stringify(x) || ""; } catch (e) {} words.forEach(w => { if (s.indexOf(w) >= 0) out.push(where + ": " + w.slice(0, 8)); }); };
  look("address", location.href); look("localStorage", Object.assign({}, localStorage)); look("sessionStorage", Object.assign({}, sessionStorage)); look("state", history.state);
  for (const { name } of await indexedDB.databases()) { const db = await new Promise((a, b) => { const r = indexedDB.open(name); r.onsuccess = () => a(r.result); r.onerror = () => b(r.error); });
    for (const s of Array.from(db.objectStoreNames)) look(name + "/" + s, await new Promise((a, b) => { const q = db.transaction([s]).objectStore(s).getAll(); q.onsuccess = () => a(q.result); q.onerror = () => b(q.error); })); db.close(); }
  for (const c of await caches.keys()) look("cache " + c, (await (await caches.open(c)).keys()).map(r => r.url));
  return out; }, words);
const back = async d => (await d.cdp.send("Page.getNavigationHistory")).entries.map(e => e.url);
const visit = async (d, link) => { await d.cdp.send("Page.navigate", { url: link }); await sleep(150); await d.wait(`document.readyState === "complete" && typeof MarginCore === "object"`, "the link to open"); };
const open = (d, link) => d.ev(`location.hash = ${JSON.stringify("#join=" + link)}`), tail = link => link.split("#join=")[1];                   /* into a window that is open already */
const note = (d, book, words) => d.call(async function (book, words) { const C = MarginCore, nb = await C.createNotebook(book, "blue"), n = (await C.notesIn(nb.id))[0]; await C.saveNote(n.id, { html: "<p>" + words + "</p>" }); return n.id; }, book, words);
const has = (d, words) => d.call(async words => (await MarginCore.allNotes()).some(n => (n.html || "").indexOf(words) >= 0), words);
const quiet = `window.__asked = 0; window.confirm = function(){ window.__asked++; return false; };`, all = [];
const device = async name => { const d = await openDevice(name, SIZE); await d.cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: quiet }); await d.boot(); all.push(d); return d; };
const shelf = n => srv.shelf(srv.db.prepare("SELECT room FROM people WHERE n = ?").get(n).room).prepare("SELECT body FROM records").all().map(r => String(r.body)).join("\n"), table = () => srv.db.prepare("SELECT body FROM records").all().map(r => String(r.body)).join("\n");
let old = null, dir = "";

try {
  /* ---------------- the owner ---------------- */
  T.head("the owner, Settings:");
  const O = await device("owner"); await note(O, "Physics", "OWNERWORDS the owner's own page"); const seesRow = d => d.call(() => [...document.querySelectorAll('.sxpage[data-page="sync"] button.sxrow')].some(b => /People/.test(b.textContent) && b.offsetWidth > 0));
  await settings(O, "sync"); T.eq("a device that does not copy: no row \u201cPeople\u201d", !(await seesRow(O))); await shut(O);
  await O.syncOn(srv.url, "owners-word"); await O.sync();
  await settings(O, "sync"); T.eq("it copies with the owner\u2019s password: the row is there", await seesRow(O)); await snap(O, "01_row"); await people(O);
  T.eq("it opens the page; nobody in it yet, nothing went wrong", (await page(O)) === "people" && (await rows(O)).length === 0 && (await O.ev(`document.querySelector("#ppBox .ppmsg").textContent`)) === "", await page(O)); await snap(O, "02_empty");
  const msg = () => O.ev(`document.querySelector("#ppBox .ppmsg").textContent`);
  await tap(O, "#ppAdd"); T.eq("no name: one sentence, nobody is made", /name first/.test(await msg()) && srv.db.prepare("SELECT COUNT(*) AS n FROM people").get().n === 0, await msg());
  await tap(O, "#ppName"); await O.type("Asha", 0); await tap(O, "#ppAdd");
  const link1 = await until(() => O.ev(`(document.getElementById("ppUrl") || {}).value`)), said = link1 ? inside(link1) : {};
  T.eq("a link comes: this app, the server, a key, the name", link1 && link1.startsWith(APP + "#join=") && said.u === srv.url && /^[A-Za-z0-9_-]{43}$/.test(said.k) && said.n === "Asha", [link1, said]);
  const card = await O.ev(`document.querySelector("#ppBox .pplink").textContent`); T.eq("with what it is worth, in plain words", /^Send this link to Asha\. Whoever has it can read and write Asha\u2019s notes\./.test(card), card);
  T.eq("and Asha stands in the list", !!(await until(async () => (await rows(O)).length === 1)) && (await rows(O))[0].how === "Has not opened the link yet", await rows(O)); await snap(O, "03_link");
  await O.call(() => { window.__copied = ""; navigator.clipboard.writeText = t => { window.__copied = t; return Promise.resolve(); }; }); await tap(O, "#ppCopy");
  { const { qrFromPath } = await import("./_qrread.mjs"), q = await O.ev(`(function(){ var g = document.querySelector("#ppSquare svg"); return g && [g.firstChild.getAttribute("d"), +g.getAttribute("viewBox").split(" ")[2], g.getBoundingClientRect().width]; })()`); let said = ""; try { said = qrFromPath(q[0], q[1]).text; } catch (e) { said = e.message; }
    T.eq("the same link stands there as a square for a camera, for somebody who sits beside him", said === link1 && q[2] / q[1] >= 2.4, [said.slice(0, 60), q && q.slice(1)]); }
  T.eq("Copy takes the whole link", (await O.ev("window.__copied")) === link1 && (await O.ev(`document.getElementById("ppCopy").textContent`)) === "Copied");
  if (!(await O.ev("!!navigator.share"))) T.eq("no \u201cSend\u201d where the browser has no window for it", !(await O.ev(`!!document.getElementById("ppSend")`)));
  await O.call(() => { window.__shared = null; navigator.share = o => { window.__shared = o; return Promise.resolve(); }; });
  await tap(O, "#ppName"); await O.type("asha ", 0); await tap(O, "#ppAdd"); T.eq("the same name twice is refused", /already/.test(await msg()) && (await rows(O)).length === 1, await msg());
  await O.call(() => { document.getElementById("ppName").value = ""; }); const bad = "<img src=x onerror=window.__pwn=1><b>\u0628\u0627\u0628\u0631"; await tap(O, "#ppName"); await O.type(bad, 0); await tap(O, "#ppAdd"); await until(async () => (await rows(O)).length === 2);
  const link2 = await O.ev(`document.getElementById("ppUrl").value`); await snap(O, "04_two");
  T.eq("a name that is markup stands there as letters", (await rows(O))[1].name === bad && !(await O.ev(`window.__pwn || document.querySelectorAll("#ppBox img, #ppBox b").length`)), await rows(O));
  await tap(O, "#ppSend"); T.eq("Android\u2019s own window gets the link", (await O.ev("window.__shared && window.__shared.url")) === link2);
  await people(O); T.eq("closed and opened again: the list is there, the link is not", (await rows(O)).length === 2 && !(await O.ev(`!!document.getElementById("ppUrl")`)));
  T.eq("the key was left nowhere on the owner\u2019s device", (await traces(O, [said.k, "join="])).length === 0, await traces(O, [said.k, "join="])); await shut(O);

  /* ---------------- joining: an empty device ---------------- */
  T.head("the link on an empty device:");
  const A = await device("ashas tablet"); await visit(A, link1); let q = await asked(A);
  T.eq("it asks, with the name and what will happen", q && q.title === "Nibleaf for Asha" && /^The notes on this device become Asha\u2019s notes and are copied between Asha\u2019s devices, over the server of the person who invited you\./.test(q.words) && q.buttons.length === 2, q); await snap(A, "05_ask");
  T.eq("the link is gone from the address, the way back and everything stored, before any answer", !(await back(A)).some(u => /join=/.test(u)) && !(await traces(A, [said.k, "join="])).length, [await back(A), await traces(A, [said.k, "join="])]);
  await tap(A, "#ppDlg button", "No"); await sleep(300); T.eq("No: nothing is stored", (await creds(A)).join("") === "" && !(await ask(A)) && !(await traces(A, [said.k, srv.url])).length, await creds(A));
  await A.reload(); await sleep(1200); T.eq("and it does not ask again by itself", !(await ask(A)));
  await visit(A, link1.replace("#", "?again=1#")); await asked(A); await tap(A, "#ppDlg button", "Yes"); q = await asked(A, /now/);
  T.eq("Yes: it says that it is done", q && /You use Nibleaf as Asha now/.test(q.title), q); await snap(A, "06_done"); await tap(A, "#ppDlg button", "OK");
  T.eq("address and key are stored like typed ones", (await creds(A)).join() === [srv.url, said.k].join(), await creds(A));
  await note(A, "Biology", "ASHASWORDS a page of Asha's"); await A.sync(); T.eq("it copies: Asha\u2019s words are on Asha\u2019s shelf", shelf(1).includes("ASHASWORDS"));
  T.eq("not in the owner\u2019s table, and none of the owner\u2019s with Asha", !table().includes("ASHASWORDS") && table().includes("OWNERWORDS") && !shelf(1).includes("OWNERWORDS") && !(await has(A, "OWNERWORDS")));
  await open(A, tail(link1)); q = await asked(A); T.eq("the same link once more: nothing to do, and it says so", q && /exactly this link already/.test(q.words) && q.buttons.length === 1, q); await tap(A, "#ppDlg button", "OK");

  /* ---------------- what a member sees ---------------- */
  T.head("a member\u2019s Nibleaf:");
  const mine = d => d.call(async () => ({ who: (e => e && e.offsetWidth ? e.textContent : "")(document.getElementById("ppWho")), bubbles: [...document.querySelectorAll(".cgbtn")].filter(b => b.offsetWidth).length, books: (await MarginCore.allNotebooks()).map(b => b.name) }));
  await settings(A); let m = await mine(A); await snap(A, "07_member");
  T.eq("Settings: \u201cYou use Nibleaf as Asha\u201d", m.who === "You use Nibleaf as Asha", m); T.eq("no speech bubble anywhere", m.bubbles === 0, m); await tap(A, '.sxfront [data-go="sync"]'); T.eq("no row \u201cPeople\u201d", !(await seesRow(A))); await shut(A);
  await A.home(); await A.ev(`document.body.dataset.immerse = "1"`); await sleep(100); T.eq("nor on the shortcuts bar when only the page is there", (await mine(A)).bubbles === 0); await A.ev(`delete document.body.dataset.immerse`);
  await A.call(() => { document.getElementById("cgBtn").click(); document.getElementById("jumpWish").click(); }); await sleep(300); T.eq("and nothing opens it", !(await A.ev(`document.getElementById("cgDlg").open`)));
  await A.sync(); await sleep(2600); T.eq("no notebook \u201cMargin changes\u201d was made", !(await mine(A)).books.includes("Margin changes"), (await mine(A)).books);
  await A.call(() => { [...document.querySelectorAll(".m5btn")].find(b => b.title === "More").click(); }); await A.call(() => { const b = document.getElementById("wnBtn"); if (b) b.click(); }); const news = await until(() => A.call(() => { const D = document.getElementById("wnDlg"); return D.open && D.querySelectorAll(".wnrow").length > 3 ? D.textContent : ""; }));
  T.eq("\u201cWhat is new\u201d without the owner\u2019s wishes, the builder chat and the link to Claude", !!news && !/You asked|builder chat|speech bubble|are connected/i.test(news), String(news).slice(0, 200)); await A.call(() => document.getElementById("wnDlg").close());
  srv.faults.offline = true; await A.reload(); await settings(A); m = await mine(A); T.eq("after a new start without the server: the same", m.who === "You use Nibleaf as Asha" && m.bubbles === 0, m); srv.faults.offline = false; await shut(A);
  await settings(O); T.eq("the owner still has the bubble, and no such line", await O.call(() => [...document.querySelectorAll(".cgbtn")].some(b => b.offsetWidth > 0) && !document.getElementById("ppWho").offsetWidth)); await shut(O);

  /* ---------------- a device with notes ---------------- */
  T.head("the link on a device that has notes and never copied:");
  const B = await device("ashas phone"); await note(B, "Old notes", "PHONEWORDS written before"); await B.boot(); const before = JSON.stringify((await dumpAll(B)).notes);
  await open(B, tail(link1)); q = await asked(B); T.eq("in a window that is open already: it asks, and says what is here and goes along", q && /become Asha\u2019s notes/.test(q.words) && /On this device there (is|are) .*(goes|go) along\./.test(q.words), q); await snap(B, "08_notes");
  T.eq("the link is gone here as well, also from the last address the app keeps", !(await back(B)).some(u => /join=/.test(u)) && !(await traces(B, [said.k, "join="])).length, [await back(B), await traces(B, [said.k, "join="])]);
  await B.key("Escape", "Escape", 27); await sleep(250); T.eq("Escape is a No", !(await ask(B)) && (await creds(B)).join("") === "" && JSON.stringify((await dumpAll(B)).notes) === before);
  await open(B, tail(link1)); await asked(B); await tap(B, "#ppDlg button", "Yes"); await asked(B, /now/); await tap(B, "#ppDlg button", "OK"); for (const d of [B, A, B, A]) await d.sync();
  T.eq("Yes: the notes of both devices are on both", await has(A, "PHONEWORDS") && await has(B, "ASHASWORDS") && await has(B, "PHONEWORDS") && await has(A, "ASHASWORDS")); await O.sync();
  T.eq("and still nothing of the owner\u2019s, nor of theirs with the owner", !(await has(A, "OWNERWORDS")) && !(await has(B, "OWNERWORDS")) && !(await has(O, "PHONEWORDS")));

  /* ---------------- never two people's notes ---------------- */
  T.head("a device that belongs to somebody already:");
  const whole = async d => { const x = await dumpAll(d); for (const k of Object.keys(x.meta)) if (/^sync(LastOk|P)|^draft$|^lastRoute$|^secPlace$|^place:/.test(k)) delete x.meta[k]; return JSON.stringify(x); };
  const refused = async (d, link, what) => { const c0 = await creds(d), s0 = await whole(d); await open(d, tail(link)); const q = await asked(d, /mixed/); T.eq(what + ": refused in plain words", q && /two people must never be mixed/.test(q.words) && /Nothing was changed/.test(q.words) && q.buttons.length === 1, q || await ask(d));
    if (d === O) await snap(O, "09_refused"); await tap(d, "#ppDlg button", "OK"); const s1 = await whole(d); T.eq("  and nothing in its storage is different", (await creds(d)).join() === c0.join() && s1 === s0, s1 === s0 ? await creds(d) : "different"); };
  await O.sync(); await A.sync(); await sleep(500); await refused(O, link1, "the owner\u2019s own, with Asha\u2019s link"); await refused(A, link2, "Asha\u2019s, with the link of somebody else"); await refused(A, APP + "#join=" + code({ u: "https://somewhere-else.example", k: said.k, n: "Asha" }), "Asha\u2019s, with another server");
  await B.call(async () => { await MarginCore.setMeta("syncUrl", ""); await MarginCore.setMeta("syncKey", ""); }); await B.reload(); await sleep(400); await refused(B, link2, "Asha\u2019s phone, copying switched off, with the link of somebody else");
  await open(B, tail(link1)); q = await asked(B, /become/); T.eq("but Asha\u2019s own link is welcome there again", !!q, await ask(B)); await tap(B, "#ppDlg button", "Yes"); await asked(B, /now/); await tap(B, "#ppDlg button", "OK"); await B.sync();
  T.eq("nobody\u2019s words have wandered", !(await has(O, "ASHASWORDS")) && !(await has(A, "OWNERWORDS")) && !/WORDS/.test(shelf(2)) && !/ASHAS|PHONE/.test(table()) && !/OWNERWORDS/.test(shelf(1)));

  /* ---------------- links that are no good ---------------- */
  T.head("a link that is no good: one plain sentence, nothing changed");
  const E = await device("empty"), dead = async (what, h, re) => { await open(E, h); const a = await asked(E, re); T.eq(what, !!a && /Nothing was changed/.test(a.words) && (await creds(E)).join("") === "" && !/join=/.test(await E.ev("location.href")), a || await ask(E)); if (a) await tap(E, "#ppDlg button", a.buttons[0]); await sleep(200); };
  await dead("cut in the middle", tail(link1).slice(0, 60), /missing/); await dead("empty", "", /missing/); await dead("letters that mean nothing", "%%%", /missing/); await dead("no name in it", code({ u: srv.url, k: said.k }), /missing/);
  await dead("an address that is not https", code({ u: "http://example.com", k: said.k, n: "Asha" }), /safe/); await dead("an address that is a program", code({ u: "javascript:alert(1)", k: said.k, n: "Asha" }), /safe/);
  await open(E, code({ u: srv.url, k: "", n: "Asha" })); await asked(E, /key/); await snap(E, "10_none"); await tap(E, "#ppDlg button", "OK"); await dead("an empty key", code({ u: srv.url, k: "", n: "Asha" }), /key in it is missing/);
  await dead("a key the server does not know", code({ u: srv.url, k: "x".repeat(43), n: "Asha" }), /does not take this link/); await dead("the owner\u2019s own password is no invitation", code({ u: srv.url, k: "owners-word", n: "Asha" }), /somebody who was invited/);
  srv.faults.offline = true; await open(E, tail(link1)); q = await asked(E, /could not be reached/); await snap(E, "11_away"); T.eq("the server cannot be reached: it says so and stores nothing", q && q.buttons.join() === "Not now,Try again" && (await creds(E)).join("") === "", q);
  srv.faults.offline = false; await tap(E, "#ppDlg button", "Try again"); q = await asked(E, /become/); T.eq("\u201cTry again\u201d goes on without the link being opened anew", !!q, await ask(E)); await tap(E, "#ppDlg button", "No");
  await open(E, code({ u: srv.url, k: said.k, n: "Somebody quite different" })); q = await asked(E, /become/); T.eq("the name that counts is the one the server knows", q && q.title === "Nibleaf for Asha", q); await tap(E, "#ppDlg button", "No");
  await open(E, tail(link2)); q = await asked(E, /become/); T.eq("a name that is markup is letters in the question too", q && q.title === "Nibleaf for " + bad && !(await E.ev(`window.__pwn || document.querySelectorAll("#ppDlg img, #ppDlg b").length`)), q); await snap(E, "12_letters"); await tap(E, "#ppDlg button", "No");

  /* ---------------- a new link, off, on ---------------- */
  T.head("a new link:");
  const press = (n, words) => tap(O, `#ppBox .pprow[data-n="${n}"] button`, words);
  await people(O); const r1 = (await rows(O))[0]; T.eq("the list says when Asha was last seen, and how much room", /^Last seen just now \u00b7 less than 1 of 300 MB$/.test(r1.how), r1); await snap(O, "13_list");
  await press(1, "New link"); q = await asked(O); T.eq("it asks first, in its own window", q && /new link for Asha/i.test(q.title) && /old link stops working/.test(q.words), q); await snap(O, "14_anew");
  await O.key("Escape", "Escape", 27); await sleep(250); T.eq("Escape: nothing happens, and the page under it stays", !(await ask(O)) && (await page(O)) === "people" && !(await O.ev(`!!document.getElementById("ppUrl")`)), await page(O));
  await press(1, "New link"); await asked(O); await tap(O, "#ppDlg button", "Make a new link"); const link3 = await until(() => O.ev(`(document.getElementById("ppUrl") || {}).value`)), key3 = inside(link3).k;
  T.eq("a link with another key", key3 && key3 !== said.k); await note(A, "Later", "LATERWORDS written while the old key was dead"); let c = await A.sync({ quiet: true });
  T.eq("the tablet with the old one says in plain words what to do", c.state === "err" && /does not take the link of this device any more\. Ask the person who invited you/.test(c.title), c);
  await open(A, tail(link3)); q = await asked(A); T.eq("the new link there: the same person, so it is taken", q && /A new link for Asha/.test(q.title) && q.buttons.length === 2, q); await snap(A, "15_newlink"); await tap(A, "#ppDlg button", "Use it"); await asked(A, /in use/); await tap(A, "#ppDlg button", "OK"); await A.sync();
  T.eq("it copies again, what was written meanwhile too", (await creds(A))[1] === key3 && shelf(1).includes("LATERWORDS"));
  T.head("switched off, and on again:");
  await people(O); await press(1, "Switch off"); q = await asked(O); T.eq("it asks first and says that nothing is deleted", q && /Switch Asha off/.test(q.title) && /nothing is deleted/.test(q.words), q); await snap(O, "16_off"); const off = () => srv.db.prepare("SELECT off FROM people WHERE n = 1").get().off;
  await tap(O, "#ppDlg button", "Not now"); T.eq("Not now: still on", off() === 0); await press(1, "Switch off"); await asked(O); await tap(O, "#ppDlg button", "Switch off");
  T.eq("the row says so, with one way back", !!(await until(async () => { const r = (await rows(O))[0]; return /^Switched off/.test(r.how) && r.buttons.join() === "Switch on"; })) && off() === 1, await rows(O)); await snap(O, "17_isoff");
  c = await A.sync({ quiet: true }); T.eq("Asha\u2019s tablet stops copying, its notes stay", c.state === "err" && await has(A, "ASHASWORDS"), c);
  await press(1, "Switch on"); await asked(O); await tap(O, "#ppDlg button", "Switch on"); await until(async () => /^Last seen/.test((await rows(O))[0].how)); c = await A.sync({ quiet: true }); T.eq("on again: it copies as before", c.state === "ok" && off() === 0, c);
  srv.faults.offline = true; await people(O); T.eq("without the server the page says so, with a way to try again", !!(await until(() => O.call(() => /could not be reached/.test(document.querySelector("#ppBox .ppmsg").textContent) && [...document.querySelectorAll("#ppBox button")].some(b => b.textContent === "Try again"))))); await snap(O, "18_away");
  srv.faults.offline = false; await tap(O, "#ppBox button", "Try again"); T.eq("and then the list is there", !!(await until(async () => (await rows(O)).length === 2))); await shut(O);

  /* ---------------- the worker that keeps the app for when there is no net ---------------- */
  T.head("with the service worker at work, as on a tablet:");
  await E.cdp.send("Network.setBypassServiceWorker", { bypass: false }); await visit(E, APP + "?w=0");
  await E.call(async () => { await navigator.serviceWorker.register("sw.js"); await navigator.serviceWorker.ready; return true; }); await sleep(500); await visit(E, APP + "?w=1"); await sleep(700);
  const works = await E.ev(`!!navigator.serviceWorker.controller`); await visit(E, link3.replace("#", "?w=2#")); q = await asked(E); await sleep(500);
  T.eq("the link is asked, and the worker keeps nothing of it either", works && !!q && !(await traces(E, [key3, "join="])).length, [works, q, await traces(E, [key3, "join="])]); await tap(E, "#ppDlg button", "No"); await E.cdp.send("Network.setBypassServiceWorker", { bypass: true });

  /* ---------------- a server from before ---------------- */
  T.head("a server that knows nothing of people:");
  dir = mkdtempSync(join(tmpdir(), "people-old-")); copyFileSync(worker, join(dir, "now.mjs")); copyFileSync(worker.replace("worker.js", "schema.sql"), join(dir, "schema.sql"));
  writeFileSync(join(dir, "worker.mjs"), `import now from "./now.mjs"; export default { async fetch(req, env, ctx) { const p = new URL(req.url).pathname, r = await now.fetch(req, env, ctx); if (p !== "/hello" || req.method !== "GET" || !r.ok) return r; const h = await r.json(); for (const k of ["owner", "people", "pass"]) delete h[k]; return new Response(JSON.stringify(h), { status: 200, headers: r.headers }); } };`);
  old = await startSyncServer({ workerPath: join(dir, "worker.mjs"), key: "owners-word" });
  const L = await device("old server"); await L.syncOn(old.url, "owners-word"); await L.sync(); await settings(L, "sync"); m = await mine(L);
  T.eq("no row, no line, the bubble as ever, and nobody asks for people", !(await seesRow(L)) && !m.who && m.bubbles > 0 && !old.stats.log.some(e => /people/.test(e.path)), m); await snap(L, "19_old");
  await shut(L); T.eq("and nothing about it is remembered", !(await L.ev(`localStorage.getItem("margin-people")`)));

  T.eq("the browser\u2019s own question was never used", (await Promise.all(all.map(d => d.ev("window.__asked || 0")))).every(n => n === 0));
  T.eq("no errors in any window", all.every(d => !d.errors.length), all.flatMap(d => d.errors).slice(0, 3));
} catch (e) { T.eq("the suite ran to its end", false, e.stack || String(e)); }
finally { for (const d of all) try { await d.close(); } catch (e) {} await srv.close(); if (old) await old.close(); if (dir) rmSync(dir, { recursive: true, force: true }); T.done(); process.exit(process.exitCode || 0); }
