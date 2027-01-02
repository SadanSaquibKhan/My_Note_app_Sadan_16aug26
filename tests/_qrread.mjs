/* Reads a QR code back from its rows (1 is dark), for tests only. Written apart from the one that makes them (qrOf in index.html) and the other way round: what it does not understand is a fault of the maker.
   Bytes only, level M, as Nibleaf makes them. Gives { text, version, mask }, or throws with what is wrong. */
const PER = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26], BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16];
const LOG = [], EXP = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 285; } const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
export function qrRead(M) {
  const S = M.length, v = (S - 17) / 4; if (v !== Math.floor(v) || v < 1 || v > 20 || M.some(l => l.length !== S)) throw new Error("not a size there is: " + S);
  const eye = (X, Y) => { for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) { const m = Math.max(Math.abs(x - 3), Math.abs(y - 3)); if (M[Y + y][X + x] !== (m === 2 ? 0 : 1)) return false; } return true; };
  if (!eye(0, 0) || !eye(S - 7, 0) || !eye(0, S - 7)) throw new Error("a corner is wrong"); for (let i = 8; i < S - 8; i++) if (M[6][i] !== 1 - i % 2 || M[i][6] !== 1 - i % 2) throw new Error("a dotted line is wrong");
  /* how to read it: written twice, and both must say the same */
  const A = [], B = []; for (let i = 0; i < 15; i++) { A.push(i < 6 ? M[i][8] : i === 6 ? M[7][8] : i === 7 ? M[8][8] : i === 8 ? M[8][7] : M[8][14 - i]); B.push(i < 8 ? M[8][S - 1 - i] : M[S - 15 + i][8]); }
  const num = l => l.reduce((n, b, i) => n | b << i, 0) ^ 0x5412; if (num(A) !== num(B)) throw new Error("the two notes on how to read it differ"); let f = num(A); for (let i = 14, r = f; i >= 0; i--) { if (i >= 10 && r >> i & 1) r ^= 0x537 << (i - 10); if (!i && r) throw new Error("the note on how to read it is damaged"); }
  if (f >> 13) throw new Error("not level M"); const mask = f >> 10 & 7;
  /* which places are figures and not words */
  const n = Math.floor(v / 7) + 2, pos = [6]; if (v > 1) { const step = Math.ceil((S - 13) / (n * 2 - 2)) * 2; for (let i = n - 2; i >= 0; i--) pos.push(S - 7 - i * step); } else pos.length = 0;
  const fig = (x, y) => x === 6 || y === 6 || (x < 9 && y < 9) || (x > S - 9 && y < 9) || (x < 9 && y > S - 9) || (v > 6 && ((x > S - 12 && y < 6) || (y > S - 12 && x < 6)))
    || pos.some((a, i) => pos.some((b, j) => !((!i && !j) || (!i && j === n - 1) || (i === n - 1 && !j)) && Math.abs(x - a) < 3 && Math.abs(y - b) < 3));
  const over = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => (x * y) % 2 + (x * y) % 3, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2][mask];
  const bits = []; for (let c = S - 1, up = true; c > 0; c -= 2, up = !up) { if (c === 6) c--; for (let k = 0; k < S; k++) for (const x of [c, c - 1]) { const y = up ? S - 1 - k : k; if (!fig(x, y)) bits.push(M[y][x] ^ (over(x, y) ? 0 : 1)); } }
  const all = bits.length >> 3, words = Array.from({ length: all }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((a, b) => a << 1 | b, 0)), e = PER[v], q = BLOCKS[v], short = Math.floor(all / q) - e, few = q - all % q;
  const blocks = Array.from({ length: q }, () => []); let at = 0; for (let j = 0; j <= short; j++) for (let i = 0; i < q; i++) if (j < short || i >= few) blocks[i].push(words[at++]); const data = blocks.flatMap(b => b.slice()); for (let j = 0; j < e; j++) for (let i = 0; i < q; i++) blocks[i].push(words[at++]);
  blocks.forEach((b, i) => { for (let r = 0; r < e; r++) if (b.reduce((s, w) => mul(s, EXP[r]) ^ w, 0)) throw new Error("part " + i + " does not add up"); });
  const stream = data.flatMap(w => Array.from({ length: 8 }, (_, i) => w >> (7 - i) & 1)); let p = 0; const take = k => { let x = 0; while (k--) x = x * 2 + stream[p++]; return x; };
  if (take(4) !== 4) throw new Error("not bytes"); const len = take(v < 10 ? 8 : 16), out = new Uint8Array(len); for (let i = 0; i < len; i++) out[i] = take(8); return { text: new TextDecoder("utf-8", { fatal: true }).decode(out), version: v, mask };
}
/* the same from the path the app draws: "M4 4h7v1h-7z…", with four empty rows around it */
export function qrFromPath(d, side) { const S = side - 8, M = Array.from({ length: S }, () => new Array(S).fill(0)); for (const m of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) for (let i = 0; i < +m[3]; i++) M[+m[2] - 4][+m[1] - 4 + i] = 1; return qrRead(M); }
