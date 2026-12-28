/* Handwriting -> a small PNG, in plain JavaScript that a Cloudflare Worker can run
   (no canvas there). 2 bits per pixel: white, light, grey, black. Proof for MG-07. */
export async function inkPng(strokes, { w = 794, h = 1123, scale = 1.25 } = {}){
  const W = Math.round(w * scale), H = Math.round(h * scale), row = 1 + ((W * 2 + 7) >> 3), g = new Uint8Array(W * H);
  for (const s of strokes){ const p = s.pts, n = p.length, base = Math.max(1.1, (s.width || 2) * scale * .5);
    for (let i = 0; i < n; i += 3){ const x1 = p[i] * scale, y1 = p[i + 1] * scale, x0 = i ? p[i - 3] * scale : x1, y0 = i ? p[i - 2] * scale : y1, r = base, L = Math.hypot(x1 - x0, y1 - y0), k = Math.max(1, Math.ceil(L / Math.max(.8, r * .6)));
      for (let q = i ? 1 : 0; q <= k; q++){ const cx = x0 + (x1 - x0) * q / k, cy = y0 + (y1 - y0) * q / k, a = Math.max(0, Math.floor(cx - r - .5)), b = Math.min(W - 1, Math.ceil(cx + r + .5)), c = Math.max(0, Math.floor(cy - r - .5)), d = Math.min(H - 1, Math.ceil(cy + r + .5));
        for (let y = c; y <= d; y++) for (let x = a; x <= b; x++){ const t = r + .5 - Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)); if (t > 0){ const v = t >= 1 ? 3 : (t * 3 + .5) | 0, o = y * W + x; if (v > g[o]) g[o] = v; } } } } }
  const raw = new Uint8Array(row * H);
  for (let y = 0; y < H; y++){ const o = y * row; for (let x = 0; x < W; x++){ const v = 3 - g[y * W + x]; raw[o + 1 + (x >> 2)] |= v << (6 - 2 * (x & 3)); } }
  const z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
  const T = []; for (let n = 0; n < 256; n++){ let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  const crc = u => { let c = 0xFFFFFFFF; for (const b of u) c = T[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const chunk = (t, d) => { const o = new Uint8Array(12 + d.length), v = new DataView(o.buffer); v.setUint32(0, d.length); for (let i = 0; i < 4; i++) o[4 + i] = t.charCodeAt(i); o.set(d, 8); v.setUint32(8 + d.length, crc(o.subarray(4, 8 + d.length))); return o; };
  const head = new Uint8Array(13), hv = new DataView(head.buffer); hv.setUint32(0, W); hv.setUint32(4, H); head[8] = 2; head[9] = 0;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", z), chunk("IEND", new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let at = 0; for (const p of parts){ out.set(p, at); at += p.length; } return out;
}
