/* Speaking a change: is every word there? (b231)

   His fourth change, spoken into the icon on 28 Dec 2026: "it stops, I have to tap again … not as flawless as Claude's
   microphone". What he says is taken without a break, cut in the pauses, and written down by the speech model beside his own
   sync server. Here the "words" are tones, each of its own pitch: the real server program (sync-server/worker.js) runs on this
   machine, and in the place of Whisper stands something that says which tones it was given. So a word that is lost, doubled,
   cut in two or out of its order is seen. What Whisper makes of a real voice is not tested here.

   Since b243 the words also stand in grey in the box while he is still speaking ("it comes as text with a lot of delay", his change 15). The checks from
   before look at what goes to the model part by part, so they run with that switched off; the last ones look at the grey words themselves.

   For comparison the same speech goes to a recogniser that behaves as Chrome's does on Android: it ends 0.7 seconds after the
   last word and hears nothing for a quarter of a second after each new start (acted, not measured on his tablet).
   Run: node tests/browser-run.mjs speaking */
import { openTab, makeFixture, openNote, call, ev, sleep, kit, waitFor } from "./_browser.mjs";
import { startSyncServer } from "./_syncserver.mjs";
import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), dir = path.join(here, "../sync-server");
const T = kit(), tab = await openTab({ width: 876, height: 1351, dpr: 1, bars: true }), cdp = tab.cdp;
const srv = await startSyncServer({ workerPath: path.join(dir, "worker.js"), schemaPath: path.join(dir, "schema.sql") });

/* ---- the model's place: which tones are in this sound? ---- */
const F0 = 320, STEP = 1.07, MANY = 20, asked = []; let mood = null;          /* twenty pitches, seven hundredths apart; then they begin again */
const hear = b64 => {
  const b = Buffer.from(b64, "base64"); if (b.toString("latin1", 0, 4) !== "RIFF" || b.readUInt32LE(24) !== 16000 || b.readUInt16LE(34) !== 16 || b.readUInt32LE(40) !== b.length - 44) throw new Error("not a sound it knows");
  const n = (b.length - 44) / 2, x = i => b.readInt16LE(44 + i * 2) / 32768, out = []; let on = null, low = 0, top = 0; for (let i = 0; i < n; i += 7) top = Math.max(top, Math.abs(x(i))); const bar = Math.min(.035, Math.max(.0012, top * .25));
  for (let i = 0; i + 80 <= n; i += 80){ let e = 0; for (let k = 0; k < 80; k++) e += x(i + k) ** 2; const loud = Math.sqrt(e / 80) > bar;
    if (loud){ if (!on) on = { a: i }; on.b = i + 80; low = 0; } else if (on && ++low > 4){ out.push(on); on = null; } }
  if (on) out.push(on);
  /* the pitch, from where the wave goes through zero, in windows of 40 ms; the middle one counts (a busy test machine drops a few thousandths of a second now and then) */
  const pitch = (a, e) => { const l = []; for (let s = a; s + 640 <= e; s += 320){ let first = -1, last = -1, z = 0; for (let i = s + 1; i < s + 640; i++){ const p = x(i - 1), q = x(i); if ((q >= 0) !== (p >= 0)){ const at = i - 1 + p / (p - q); if (first < 0) first = at; last = at; z++; } } if (z > 4) l.push((z - 1) / 2 / ((last - first) / 16000)); } l.sort((p, q) => p - q); return l[l.length >> 1] || 0; };
  return { sec: n / 16000, words: out.map(w => ({ k: Math.round(Math.log(pitch(w.a + 160, w.b - 160) / F0) / Math.log(STEP)), ms: (w.b - w.a) / 16 })) };
};
const model = { run: async (m, q) => { const s = hear(q.audio); asked.push({ ...s, before: q.initial_prompt || "", lang: q.language, vad: !!q.vad_filter }); if (mood) return await mood(s, asked.length); return { text: s.words.map(w => w.ms < 110 ? "cut" : "w" + w.k).join(" ") + (s.words.length ? "." : "") }; } };
srv.env.AI = model;

/* ---- his voice, and Chrome's recogniser as it is on Android ---- */
await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `(function(){
  window.__ear = { asked: 0, stopped: 0, words: [], deny: "" };
  if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async function(c){ __ear.asked++; __ear.want = JSON.stringify(c); if (__ear.deny) throw new DOMException("no", __ear.deny);
    const A = new AudioContext(), d = A.createMediaStreamDestination(); await A.resume(); __ear.ac = A; __ear.d = d;
    const nb = A.createBuffer(1, A.sampleRate, A.sampleRate), q = nb.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = (Math.random() - .5) * .0012; const ns = A.createBufferSource(); ns.buffer = nb; ns.loop = true; ns.connect(d); ns.start();
    const t = d.stream.getAudioTracks()[0], stop = t.stop.bind(t); t.stop = () => { __ear.stopped++; stop(); }; return d.stream; };
  window.__speak = function(plan, vol = .22){ const A = __ear.ac, t0 = A ? A.currentTime + .03 : 0, p0 = performance.now() + 30;
    for (const [k, at, len] of plan){ __ear.words.push({ k, a: p0 + at * 1000, b: p0 + (at + len) * 1000 }); if (!A || A.state === "closed") continue;
      const o = A.createOscillator(), g = A.createGain(); o.frequency.value = ${F0} * Math.pow(${STEP}, k); g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(vol, t0 + at + .012); g.gain.setValueAtTime(vol, t0 + at + len - .015); g.gain.linearRampToValueAtTime(0, t0 + at + len); o.connect(g).connect(__ear.d); o.start(t0 + at); o.stop(t0 + at + len + .01); } };
  window.__rec = { starts: 0, dead: false };
  window.SpeechRecognition = window.webkitSpeechRecognition = function(){ const me = this; let from = 0, got = [], last = 0, timer = 0;
    const end = () => { clearInterval(timer); timer = 0; me.onend && me.onend({}); }, give = () => { if (got.length && me.onresult) me.onresult({ resultIndex: 0, results: got.map((_, i) => [{ transcript: got.slice(0, i + 1).map(k => "w" + k).join(" ") }]) }); };
    me.start = () => { __rec.starts++; from = last = performance.now(); got = []; if (__rec.dead){ __rec.dead = false; timer = -1; return; }
      timer = setInterval(() => { const now = performance.now(), l = __ear.words.filter(w => w.a >= from + 250 && w.b <= now).map(w => w.k); if (l.length > got.length){ got = l; last = Math.max(...__ear.words.filter(w => w.b <= now).map(w => w.b)); give(); } else if (now - last > (got.length ? 700 : 4000)) end(); }, 40); };
    me.stop = () => { if (!timer) return; clearInterval(timer); timer = 0; setTimeout(() => { const now = performance.now(); got = __ear.words.filter(w => w.a >= from + 250 && w.a <= now).map(w => w.k); give(); me.onend && me.onend({}); }, 350); };
    me.abort = () => { if (timer) setTimeout(end, 20); }; };
})();` });

const press = words => call(cdp, function(words){ const b = [...document.querySelectorAll("#cgDlg button")].find(b => b.offsetParent !== null && new RegExp(words, "i").test(b.textContent + " " + (b.getAttribute("aria-label") || ""))); if (!b || b.disabled) return false; b.click(); return true; }, words);
const open = async () => { await ev(cdp, `document.getElementById("cgBtn").click()`); await waitFor(cdp, `document.getElementById("cgDlg").open`, "the window"); await sleep(250); };
const win = () => call(cdp, function(){ const d = document.getElementById("cgDlg"), t = document.getElementById("cgText"), m = d.querySelector(".cgmic"); return { open: d.open, words: t ? t.value : "", mic: m ? m.textContent : "", on: m && m.classList.contains("on"), lvl: m ? +m.style.getPropertyValue("--lvl") || 0 : 0, say: (d.querySelector(".cgsay:not([hidden])") || {}).textContent || "", who: (d.querySelector(".cgwho") || {}).textContent || "", save: (d.querySelector(".tcgo") || {}).textContent || "", kept: localStorage.getItem("margin-change") || "" }; });
const got = t => (t.toLowerCase().match(/w\d+|cut/g) || []).join(" "), want = (a, n) => Array.from({ length: n }, (_, i) => "w" + (a + i) % MANY).join(" ");
const listening = () => waitFor(cdp, `(document.querySelector(".cgmic") || {}).classList && document.querySelector(".cgmic").classList.contains("on")`, "it listens", 6000);
const quiet = (t = 20000) => waitFor(cdp, `/^Speak$/.test(document.querySelector(".cgmic").textContent)`, "all written down", t);
const empty = () => call(cdp, function(){ localStorage.removeItem("margin-change"); const t = document.getElementById("cgText"); if (t) t.value = ""; __ear.words = []; });
/* words of 0.22 s, 0.09 s apart; after every seventh a pause */
const plan = (from, n, { every = 7, pause = .8 } = {}) => { const l = []; let t = 0; for (let i = 0; i < n; i++){ l.push([(from + i) % MANY, t, .22]); t += .31; if (every && i % every === every - 1) t += pause; } return { l, sec: t }; };
const speak = async p => { await call(cdp, function(l){ __speak(l); }, p.l); await sleep(p.sec * 1000 + 60); };

try {
  const fx = await makeFixture(cdp, { pages: 2, lines: 8 });
  T.head("the same speech, given to Chrome's recogniser (no server is set up yet):");
  await openNote(cdp, fx, 1, { immerse: false }); await sleep(500); await open();
  const w0 = await win(); await press("^Speak"); await sleep(400);
  const P = plan(0, 28); await speak(P); await sleep(200); await press("Listening"); await sleep(900);
  const old = await win(), lost = 28 - got(old.words).split(" ").length;
  console.log("       of 28 words " + (28 - lost) + " arrived, " + lost + " were lost in the pauses");
  T.eq("(it is said who writes it down)", /Chrome writes it down/.test(w0.who) && /no Claude tokens/.test(w0.who), w0.who);
  T.eq("the word said just before “Stop” arrives", /w7$/.test(got(old.words)), old.words);
  await empty(); await press("^Speak"); await sleep(500); await call(cdp, function(){ __speak([[1, 0, .2], [2, .3, .2]]); }); await sleep(700);
  await call(cdp, function(){ const t = document.getElementById("cgText"); t.value = "typed by hand"; t.dispatchEvent(new Event("input")); __speak([[3, 0, .2]]); }); await sleep(500); await press("Listening"); await sleep(700);
  const hand = await win(); T.eq("what he types meanwhile is not written over", /^typed by hand/i.test(hand.words) && /w3\b/i.test(hand.words), hand.words);
  await empty(); await call(cdp, function(){ __rec.dead = true; __rec.starts = 0; }); await press("^Speak"); await sleep(11500); const again = await ev(cdp, "__rec.starts");
  T.eq("a recogniser that has gone dead is begun anew by itself", again >= 2, again); await press("Listening"); await sleep(500); await empty(); await press("Not now"); await sleep(200);

  T.head("with his own server:");
  await call(cdp, async function(u){ await MarginCore.setMeta("syncUrl", u); await MarginCore.setMeta("syncKey", "test-key"); }, srv.url);
  await openNote(cdp, fx, 1, { immerse: false }); await sleep(1200); await open(); await sleep(500);
  const w1 = await win(); T.eq("it is asked by itself, and says who writes it down", /Whisper on your own server/.test(w1.who) && /no Claude tokens/.test(w1.who), w1.who);
  await ev(cdp, `MarginDiag.speech().live.on = false; 1`); await press("^Speak"); await listening();
  await call(cdp, function(l){ __speak(l); }, P.l); await sleep(1500); const during = await win(); await sleep(P.sec * 1000 - 1500 - 640); await press("Listening"); await quiet(); const w2 = await win();
  T.eq("28 words with pauses, “Stop” on the last one: every one is there, once, in its order", got(w2.words) === want(0, 28), [got(w2.words), asked.map(a => a.sec)]);
  T.eq("the button shows the time and swells with the voice", during.on && /0:0[1-9]/.test(during.mic) && during.lvl > .3, during);
  T.eq("it went in parts, cut in the pauses", asked.length >= 2 && asked.every(a => a.sec < 26), asked.map(a => a.sec));
  T.eq("each part is told what came before it, the first one what the app is about", /Nibleaf/.test(asked[0].before) && /w\d+/.test(asked[1].before) && asked.every(a => a.lang === "en"), asked.map(a => a.before.slice(-60)));
  T.eq("the microphone is free again", await ev(cdp, "__ear.stopped === __ear.asked && __ear.ac.state !== 'closed'"));
  T.eq("and his words are kept, in case he closes the window", got(w2.kept) === want(0, 28));

  T.head("without a pause for half a minute:");
  await empty(); asked.length = 0; await press("^Speak"); await listening(); const L = plan(0, 40, { every: 0 }), L2 = plan(0, 44, { every: 0 });
  await call(cdp, function(a, b, t){ __speak(a); __speak(b.map(x => [x[0], x[1] + t, x[2]])); }, L.l, L2.l, L.sec); await sleep((L.sec + L2.sec) * 1000 + 250); await press("Listening"); await quiet(); const w3 = await win();
  T.eq("84 words: all there, none cut in two", got(w3.words) === want(0, 40) + " " + want(0, 44), [got(w3.words), asked.map(a => a.sec)]);

  T.head("a soft voice, thirty times as quiet, from the first moment on:");
  await empty(); asked.length = 0; await press("^Speak"); await listening(); const S = plan(0, 14); await call(cdp, function(l){ __speak(l, .0075); }, S.l); await sleep(S.sec * 1000 + 60); await press("Listening"); await quiet(); const w3b = await win();
  T.eq("every word of it", got(w3b.words) === want(0, 14), [got(w3b.words), asked.map(a => a.sec)]);

  T.head("the net goes away, the server stumbles:");
  await empty(); asked.length = 0; let trips = 0; mood = async s => { if (++trips <= 2) throw new Error("3040: Capacity temporarily exceeded"); return { text: s.words.map(w => "w" + w.k).join(" ") + "." }; };
  await press("^Speak"); await listening(); await speak(plan(0, 5, { every: 0 })); await press("Listening"); await quiet(); const w4 = await win();
  T.eq("two stumbles are got over without a word about it", got(w4.words) === want(0, 5) && !w4.say && trips === 3, [w4.words, w4.say, trips]);
  mood = null; await empty(); await press("^Speak"); await listening(); await cdp.send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await speak(plan(0, 6, { every: 0 })); await sleep(1700); await speak(plan(6, 6, { every: 0 })); await press("Listening"); await sleep(1500); const w5 = await win();
  T.eq("without the net it says how much is still to come, and keeps it", /not written down yet: there is no connection/.test(w5.say) && /Try again/.test(w5.say) && !got(w5.words), w5);
  await press("^Save"); await sleep(400); const w6 = await win(); T.eq("Save does not throw it away", w6.open && /Save without them/.test(w6.save), w6);
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); await quiet(); const w7 = await win();
  T.eq("with the net again it is written down by itself, in its order", got(w7.words) === want(0, 12) && /^Save$/.test(w7.save) && !w7.say, w7);

  T.head("words while he speaks:");
  /* when was each word first to be seen, counted from the moment it had been said? */
  const watch = async (P, live) => {
    await empty(); asked.length = 0; await ev(cdp, `localStorage.removeItem("margin-live"); MarginDiag.speech().live.on = ${live}; MarginDiag.speech().live.next = 0; 1`); mood = async s => { await sleep(350 + s.sec * 60); return { text: s.words.filter(w => w.ms >= 110).map(w => "w" + w.k).join(" ") + "." }; };
    await press("^Speak"); await listening(); const seen = [], places = new Set(), t0 = Date.now(); await call(cdp, function(l){ __speak(l); }, P.l); let most = 0, twice = false, end = P.sec * 1000 + 60;
    while (Date.now() - t0 < end){ const w = await call(cdp, function(){ const t = document.getElementById("cgText").value, g = document.querySelector(".cglive"), m = document.querySelector(".cgmic").getBoundingClientRect(); return [t, g && !g.hidden ? g.textContent : "", Math.round(m.top)]; }), all = got(w[0] + " " + w[1]).split(" ").filter(Boolean), now = Date.now() - t0; places.add(w[2]); if (all.length > P.l.length) twice = true; for (; most < all.length; most++) seen.push(now - (P.l[most] ? (P.l[most][1] + P.l[most][2]) * 1000 : now)); await sleep(90); }
    await press("Listening"); await quiet(); const w = await win(), grey = await ev(cdp, `(function(){ const g = document.querySelector(".cglive"); return g.hidden ? "" : g.textContent; })()`), l = seen.slice().sort((a, b) => a - b); mood = null;
    return { words: got(w.words), seen: seen.length, half: Math.round(l[l.length >> 1] || 0), last: Math.round(l[l.length - 1] || 0), grey, places: places.size, twice, sec: Math.round(asked.reduce((a, b) => a + b.sec, 0)) }; };
  const V = plan(0, 40, { every: 9, pause: .7 }), off = await watch(V, false), on = await watch(V, true);
  console.log("       a word was to be seen " + (off.half / 1000).toFixed(1) + " s after it was said (b242), now " + (on.half / 1000).toFixed(1) + " s; the longest wait " + (off.last / 1000).toFixed(1) + " s, now " + (on.last / 1000).toFixed(1) + " s; sound sent: " + off.sec + " s, now " + on.sec + " s of " + Math.round(V.sec) + " spoken");
  T.eq("they are there about a second and a half after he has said them, at most four", on.half < 2400 && on.last < 4200 && on.seen >= 30 && on.half < off.half * .6, { off, on });
  T.eq("in the end every word stands in the box once, and nothing is grey any more", on.words === want(0, 40) && on.grey === "" && !on.twice, on);
  T.eq("the button under the box does not move away from his finger", on.places === 1, on.places);
  T.eq("it costs no more than four times the sound", on.sec <= V.sec * 4.2, [on.sec, V.sec]);
  T.eq("the model is told the app's own words with every part, and only what was said before that part", asked.every(a => /note-taking app/.test(a.before)) && asked.slice(1).some(a => /w\d+/.test(a.before)), asked.map(a => a.before.slice(-50)));
  await empty(); asked.length = 0; await ev(cdp, `localStorage.setItem("margin-live", Math.floor(Date.now() / 864e5) + " 2500"); 1`); await press("^Speak"); await listening(); await speak(plan(0, 14, { every: 0 })); await press("Listening"); await quiet(); T.eq("after forty minutes of it in a day only complete parts go", asked.length <= 2 && got((await win()).words) === want(0, 14), [asked.map(a => a.sec), (await win()).words]);
  await ev(cdp, `localStorage.removeItem("margin-live"); 1`); await empty(); let n5 = 0; mood = async s => { if (s.sec > 4) { const e = new Error("bad"); e.big = 1; throw e; } n5++; return { text: s.words.filter(w => w.ms >= 110).map(w => "w" + w.k).join(" ") }; };
  await press("^Speak"); await listening(); await speak(plan(0, 9, { every: 0 })); await cdp.send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); await speak(plan(9, 5, { every: 0 })); await press("Listening"); await sleep(1500); const w40 = await win(), g40 = await ev(cdp, `document.querySelector(".cglive").textContent`); await press("^Save"); await sleep(300); await press("Save without them"); await waitFor(cdp, `!document.getElementById("cgDlg").open`, "saved", 15000); await sleep(300);
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); mood = null; const page0 = await call(cdp, async function(){ const C = MarginCore, nb = (await C.allNotebooks()).filter(b => b.name === "Margin changes")[0], l = nb ? await C.notesIn(nb.id) : []; return l.map(n => n.html).join("\n"); });
  T.eq("the net goes away before the good text is there, and he saves without it: what stood in grey is on the page", got(g40).length > 5 && got(page0).indexOf(got(g40)) >= 0, [w40.say, g40, got(page0)]);
  await ev(cdp, `MarginDiag.speech().live.on = false; 1`); await open(); await sleep(300);

  T.head("saved in the middle of a sentence:");
  await empty(); mood = async s => { await sleep(900); return { text: s.words.map(w => "w" + w.k).join(" ") + "." }; };
  await press("^Speak"); await listening(); await speak(plan(3, 6, { every: 0 })); await press("^Save"); await waitFor(cdp, `!document.getElementById("cgDlg").open`, "saved", 15000); await sleep(300); mood = null;
  const page = await call(cdp, async function(){ const C = MarginCore, nb = (await C.allNotebooks()).filter(b => b.name === "Margin changes")[0], l = nb ? await C.notesIn(nb.id) : []; return l.map(n => n.html).join("\n"); });
  T.eq("the page has the last words too", got(page).indexOf(want(3, 6)) >= 0, page.slice(0, 200));

  T.head("closed while it listens:");
  await open(); await press("^Speak"); await listening(); await speak(plan(0, 4, { every: 0 })); await press("Not now"); await sleep(1200);
  T.eq("the microphone is let go", await ev(cdp, "__ear.stopped === __ear.asked")); await open(); const w8 = await win(); T.eq("and what he said stands there the next time", got(w8.words) === want(0, 4), w8.words);

  T.head("nothing said:");
  await empty(); asked.length = 0; await press("^Speak"); await listening(); await sleep(3500); await press("Listening"); await sleep(900); const w9 = await win();
  T.eq("silence is not sent, and it says that it heard nothing", asked.length === 0 && /heard nothing/.test(w9.say), [asked.length, w9.say]);
  mood = async () => ({ text: "Thank you." }); await press("^Speak"); await listening(); await call(cdp, function(){ __speak([[2, 0, .15]]); }); await sleep(500); await press("Listening"); await quiet(); const w10 = await win();
  T.eq("what such a model says to a mere noise is left out", w10.words === "", w10.words);
  mood = async () => ({ text: "Thank you for the eraser, it works." }); await press("^Speak"); await listening(); await speak(plan(0, 8, { every: 0 })); await press("Listening"); await quiet(); const w11 = await win();
  T.eq("but his own thanks stay", /Thank you for the eraser/.test(w11.words), w11.words); mood = null;

  T.head("the free amount of the day is used up:");
  await empty(); mood = async () => { throw new Error("4006: you have used up your daily free allocation of 10,000 neurons"); }; await press("^Speak"); await listening(); await speak(plan(0, 4, { every: 0 })); await press("Listening"); await sleep(900); const w12 = await win();
  T.eq("it says so, and when it begins anew; what he said is kept", /used up/.test(w12.say) && /5:30/.test(w12.say) && /Try again/.test(w12.say), w12.say);
  const n2 = await ev(cdp, "__ear.asked"); await press("^Speak"); await sleep(500); await call(cdp, function(){ __speak([[5, 0, .2], [6, .3, .2]]); }); await sleep(800); await press("Listening"); await sleep(700); const w17 = await win();
  T.eq("he can go on: Chrome listens until then, and the line says so", got(w17.words) === "w5 w6" && await ev(cdp, "__ear.asked") === n2 && /Chrome writes it down/.test(w17.who), w17);
  await call(cdp, function(){ const t = document.getElementById("cgText"); t.value = "only this"; t.dispatchEvent(new Event("input")); }); await press("^Save *$"); await sleep(600); await press("Save without them"); await waitFor(cdp, `!document.getElementById("cgDlg").open`, "saved", 15000); mood = null; await open(); await sleep(300);
  const w13 = await win(); T.eq("he can save without them; the next window begins empty", w13.words === "" && !w13.say && /^Speak$/.test(w13.mic), w13);
  await call(cdp, function(){ window.__now = Date.now; const n = Date.now; Date.now = () => n() + 864e5; }); await press("^Speak"); await listening(); await speak(plan(0, 4, { every: 0 })); await press("Listening"); await quiet(); const w18 = await win(); await call(cdp, function(){ Date.now = __now; });
  T.eq("and the next day it is his own server again", got(w18.words) === want(0, 4) && /Whisper/.test(w18.who), w18); await empty();

  T.head("a server that cannot do it after all:");
  mood = async () => { throw new Error("5007: No such model"); }; await press("^Speak"); await listening(); await speak(plan(0, 4, { every: 0 })); await press("Listening"); await waitFor(cdp, `/does not answer/.test((document.querySelector(".cgsay:not([hidden])") || {}).textContent || "")`, "it gives up", 20000); const w19 = await win(), n3 = await ev(cdp, "__ear.asked");
  await press("^Speak"); await sleep(400); const w20 = await win(); T.eq("after four tries it says so, and Chrome takes over", /Chrome writes down what you say/.test(w19.say) && w20.on && await ev(cdp, "__ear.asked") === n3, [w19.say, w20.mic]);
  mood = null; await press("Listening"); await sleep(600); await press("Try again"); await quiet(); const w21 = await win(); T.eq("“Try again” brings what was kept, and his own server is back", got(w21.words) === want(0, 4) && /Whisper/.test(w21.who) && !w21.say, w21); await empty();

  T.head("when it may not or must not listen:");
  await call(cdp, function(){ __ear.deny = "NotAllowedError"; }); await press("^Speak"); await sleep(400); const w14 = await win(); T.eq("the microphone is refused: it says so, and names the way out", /microphone of the keyboard/.test(w14.say) && /^Speak$/.test(w14.mic), w14.say);
  await call(cdp, function(){ __ear.deny = ""; }); delete srv.env.AI; await press("Not now"); await sleep(100); await open(); await sleep(400); const w15 = await win(), n0 = await ev(cdp, "__ear.asked"); await press("^Speak"); await sleep(300);
  T.eq("a server without the model: Chrome writes it down again", /Chrome writes it down/.test(w15.who) && await ev(cdp, "__ear.asked") === n0 && (await win()).on, w15.who); await press("Listening"); await sleep(500); srv.env.AI = model;
  await press("Not now"); await sleep(200);
  const n1 = await ev(cdp, "__ear.asked"); await ev(cdp, `document.getElementById("recBtn").click()`); await sleep(1200); const taping = await ev(cdp, "__ear.asked") > n1; await open(); await sleep(500); await press("^Speak"); await sleep(400); const w16 = await win();
  T.eq("while a recording runs the microphone stays with the recording", taping && /A recording is running/.test(w16.say) && !w16.on, [taping, w16.say]);
  await press("Not now"); await sleep(100); await ev(cdp, `document.getElementById("recBtn").click()`); await sleep(800);
} catch (e) { T.eq("the suite ran to the end", false, String(e && e.stack || e)); }
finally { await tab.close(); await srv.close(); T.done(); }
