/* A lecture that was recorded while somebody wrote, made up (b226, by MG-03's plan).

   Five pages, 370 seconds. Pages 1 to 4 hold fourteen handwritten "words" each (three short strokes,
   about 90 x 30 page units), one every five seconds; then back on page 2 for three more words near its
   middle; then page 5 with twelve typed lines. Turning back from page 4 to 2 passes page 3 for a moment,
   and going on from 2 to 5 passes 3 and 4, as a finger does. Page 1 also has old writing from before the
   recording, a marker stroke and a pencil stroke. The sound is a real WAV file made in the page. */
import { call } from "./_browser.mjs";
export const WORDS = [];
for (let p = 1; p <= 4; p++) for (let k = 0; k < 14; k++) WORDS.push({ page: p, t: (p - 1) * 70 + k * 5 + 0.5, x: [90, 330, 560][k % 3], y: 140 + k * 97 });
[282, 286, 290].forEach((t, i) => WORDS.push({ page: 2, t, x: 430, y: 588 + i * 42 }));
export const LINES = Array.from({ length: 12 }, (_, i) => ({ page: 5, t: 296 + i * 6, i }));
export const TRACK = [[0, 1], [70, 2], [140, 3], [210, 4], [280, 3], [280.4, 2], [294, 3], [294.3, 4], [294.6, 5]];
export const LONG = 370;
/* what is being written at this second: a word, or a typed line */
export function writingAt(t){ let f = null; for (const w of WORDS.concat(LINES)) if (w.t <= t && (!f || w.t >= f.t)) f = w; return f; }
export async function makeLecture(cdp, { ago = 3600, pages = 5, sound = true } = {}){
  return await call(cdp, async function(WORDS, LINES, TRACK, LONG, ago, pages, sound){
    const C = MarginCore, t0 = Date.now() - ago * 1000;
    await C.setMeta("inkPin", 0);        /* counted from the edge of the paper, or on a wide screen the first words lie left of it (b209) */
    const nb = await C.createNotebook("__lecture " + Date.now(), "slate");
    const s1 = (await C.sectionsIn(nb.id))[0], first = (await C.notesIn(nb.id))[0], made = [];
    const word = (x, y, t, tool, colour, w) => [0, 1, 2].map(i => { const s = C.newStroke(tool || "pen", colour || "ink", w || 3), a = x + i * 32, pts = [];
      for (let k = 0; k <= 12; k++) pts.push(a + k * 2, y + 15 + Math.sin(k / 12 * 6.28 + i) * 13, .6);
      s.pts = pts; s.t = Math.round(t0 + t * 1000 + i * 700); return s; });
    for (let pn = 1; pn <= pages; pn++){
      const n = pn === 1 ? first : await C.createNote(nb.id, "S1P" + pn, s1.id);
      let html = "";
      if (pn === 5) html = LINES.map(l => `<p data-at="${Math.round(t0 + l.t * 1000)}" data-line="${l.i}">Typed line ${l.i + 1}, said at second ${l.t}</p>`).join("");
      await C.saveNote(n.id, { title: "S1P" + pn, sectionId: s1.id, html });
      const a = await C.getPageInk(n.id, { create: true }); let strokes = [];
      WORDS.filter(w => w.page === pn).forEach(w => { strokes = strokes.concat(word(w.x, w.y, w.t)); });
      if (pn === 1){
        strokes = strokes.concat(word(90, 60, -86400));                                 /* yesterday's writing */
        strokes = strokes.concat(word(330, 60, 3, "marker", "yellow", 4).slice(0, 1), word(560, 60, 3, "pencil", "ink", 3).slice(0, 1));
      }
      if (strokes.length) await C.saveAsset(a.id, { strokes });
      made.push({ id: n.id, n: pn });
    }
    let aud = null;
    if (sound){
      const rate = 8000, N = rate * LONG, buf = new ArrayBuffer(44 + N), v = new DataView(buf), str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      str(0, "RIFF"); v.setUint32(4, 36 + N, true); str(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); str(36, "data"); v.setUint32(40, N, true);
      const u = new Uint8Array(buf, 44); for (let i = 0; i < N; i++) u[i] = 128 + 40 * Math.sin(i / rate * 6.283 * (220 + 20 * Math.floor(i / rate / 10)));
      aud = await C.createAudio(made[0].id, new Blob([buf], { type: "audio/wav" }), t0, LONG, TRACK.map(q => ({ at: Math.round(t0 + q[0] * 1000), noteId: made[q[1] - 1].id })));
    }
    return { nbId: nb.id, secId: s1.id, pages: made, t0, audio: aud && aud.id };
  }, WORDS, LINES, TRACK, LONG, ago, pages, sound);
}
