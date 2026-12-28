/* A real voice, the whole way: the app, the real server program and a real Whisper (b231).

   Not one of the ordinary suites: it needs a speech model, half a gigabyte, which is not in this repo. Without it, it says so.
     python3 -m venv v && v/bin/pip install "sherpa-onnx<1.13" soundfile numpy
     get sherpa-onnx-whisper-turbo.tar.bz2 from https://github.com/k2-fsa/sherpa-onnx/releases/tag/asr-models  (the model Cloudflare runs, made smaller)
     v/bin/python tests/realvoice_ears.py <the unpacked folder>          listens on 127.0.0.1:8899
     node tests/realvoice.mjs [how loud, 1] [how noisy, 0]              with a headless Chrome on MARGIN_CDP and a server on MARGIN_PORT, as browser-run.mjs starts them
   The voice (voice.ogg, 32 seconds, his own points in ten sentences with pauses of 0.4 to 2.2 seconds) is made by a machine: Piper, en_US-libritts_r-medium, CC BY 4.0.
   29 Dec 2026: 0 of 99 words wrong; at a sixteenth of the loudness 1; in a noisy room 0. */
import { readFileSync } from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { openTab, makeFixture, openNote, call, ev, sleep, waitFor } from "./_browser.mjs"; import { startSyncServer } from "./_syncserver.mjs";
const here = path.dirname(fileURLToPath(import.meta.url)), gain = Number(process.argv[2] || 1), noise = Number(process.argv[3] || 0), EARS = "http://127.0.0.1:8899/";
try { await fetch(EARS); } catch (e) { console.log("skipped: no speech model is listening, see the head of this file"); process.exit(0); }
const SAID = "As you can see on this page, when I am trying to make small circles, it is not correcting them by itself. But the larger circles, it is correcting. Also one more thing. When I press the side button of the pen, the eraser should turn on, and when I release it, the pen should write again. On the home page, there are folders on the left, and also on the right. Maybe the left side should fold away by itself. And while I am speaking, it sometimes stops catching the last words. Please solve all of these issues.";
const srv = await startSyncServer({ workerPath: path.join(here, "../sync-server/worker.js"), schemaPath: path.join(here, "../sync-server/schema.sql") }), parts = [];
srv.env.AI = { run: async (m, q) => { const b = Buffer.from(q.audio, "base64"), r = await (await fetch(EARS, { method: "POST", body: b })).json(); parts.push(`   ${((b.length - 44) / 32000).toFixed(1)} s: ${r.text}`); return r; } };
const tab = await openTab({ width: 876, height: 1351, dpr: 1, bars: true }), cdp = tab.cdp;
await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `navigator.mediaDevices.getUserMedia = async () => { const A = window.__A = new AudioContext(); await A.resume(); const d = window.__D = A.createMediaStreamDestination(); if (window.__noise){ const nb = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), q = nb.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = (Math.random() - .5) * 3.46 * __noise; const n = A.createBufferSource(); n.buffer = nb; n.loop = true; n.connect(d); n.start(); } return d.stream; };` });
const words = t => t.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean);
const wrong = (a, b) => { const x = words(a), y = words(b), D = Array.from({ length: x.length + 1 }, (_, i) => [i]); for (let j = 0; j <= y.length; j++) D[0][j] = j; for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1)); return [D[x.length][y.length], x.length]; };
let bad = 1;
try {
  const fx = await makeFixture(cdp, { pages: 2, lines: 8 }); await call(cdp, async function(u){ await MarginCore.setMeta("syncUrl", u); await MarginCore.setMeta("syncKey", "test-key"); }, srv.url);
  await openNote(cdp, fx, 1, { immerse: false }); await sleep(1200); await ev(cdp, `document.getElementById("cgBtn").click()`); await sleep(1200);
  const sec = await call(cdp, async function(b64, g, n){ window.__noise = n; window.__g = g; const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); window.__B = await new AudioContext().decodeAudioData(a.buffer); return __B.duration; }, readFileSync(path.join(here, "voice.ogg")).toString("base64"), gain, noise);
  await ev(cdp, `document.querySelector(".cgmic").click()`); await waitFor(cdp, `document.querySelector(".cgmic").classList.contains("on")`, "it listens", 6000);
  await call(cdp, function(){ const s = __A.createBufferSource(), g = __A.createGain(); g.gain.value = __g; s.buffer = __B; s.connect(g).connect(__D); s.start(); }); await sleep(sec * 1000 - 80); await ev(cdp, `document.querySelector(".cgmic").click()`);
  await waitFor(cdp, `/^Speak$/.test(document.querySelector(".cgmic").textContent)`, "all written down", 180000);
  const t = await ev(cdp, `document.getElementById("cgText").value`), w = wrong(SAID, t); bad = w[0] > 6 ? 1 : 0; console.log(parts.join("\n") + `\n${w[0]} of ${w[1]} words wrong (loudness ${gain}, noise ${noise})`);
} catch (e) { console.log("FAIL", e.stack || e); } finally { await tab.close(); await srv.close(); process.exit(bad); }
