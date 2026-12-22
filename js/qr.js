// Generatore di QR (byte, correzione M, versioni 1-6: fino a 106 caratteri).
const SPEC = [[10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27]]; // ecc, blocchi, dati per blocco
const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;

function ecc(data, n) {
  let g = [1];
  for (let i = 0; i < n; i++) { const q = Array(g.length + 1).fill(0); g.forEach((c, j) => { q[j] ^= c; q[j + 1] ^= mul(c, EXP[i]); }); g = q; }
  const r = [...data, ...Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) g.forEach((c, j) => { r[i + j] ^= mul(c, f); }); }
  return r.slice(data.length);
}

export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const v = SPEC.findIndex(([, b, d]) => b * d - 2 >= bytes.length) + 1;
  if (!v) throw new Error('testo troppo lungo per il QR');
  const [en, nb, nd] = SPEC[v - 1], cap = nb * nd, bits = [];
  const put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >> i & 1); };
  put(4, 4); put(bytes.length, 8); bytes.forEach(b => put(b, 8));
  for (let i = 0; i < 4 && bits.length < cap * 8; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0xEC; cw.length < cap; p ^= 0xFD) cw.push(p);
  const D = Array.from({ length: nb }, (_, i) => cw.slice(i * nd, (i + 1) * nd)), E = D.map(d => ecc(d, en)), all = [];
  for (let i = 0; i < nd; i++) D.forEach(d => all.push(d[i]));
  for (let i = 0; i < en; i++) E.forEach(e => all.push(e[i]));

  const N = 17 + 4 * v, base = Array.from({ length: N }, () => Array(N).fill(null));
  const set = (r, c, x) => { if (r >= 0 && c >= 0 && r < N && c < N) base[r][c] = x; };
  for (const [r0, c0] of [[0, 0], [0, N - 7], [N - 7, 0]]) for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) {
    const m = Math.max(Math.abs(r - 3), Math.abs(c - 3)); set(r0 + r, c0 + c, m === 3 || m < 2 ? 1 : 0);
  }
  if (v > 1) { const p = 10 + 4 * v; for (let r = -2; r < 3; r++) for (let c = -2; c < 3; c++) set(p + r, p + c, Math.max(Math.abs(r), Math.abs(c)) === 1 ? 0 : 1); }
  for (let i = 8; i < N - 8; i++) base[6][i] = base[i][6] = i % 2 ? 0 : 1;
  for (let i = 0; i < 9; i++) { base[8][i] ??= 0; base[i][8] ??= 0; if (i < 8) { base[8][N - 1 - i] ??= 0; base[N - 1 - i][8] ??= 0; } }
  base[N - 8][8] = 1;
  const free = base.map(r => r.map(x => x === null));
  const stream = all.flatMap(b => [7, 6, 5, 4, 3, 2, 1, 0].map(i => b >> i & 1));
  let k = 0, up = true;
  for (let c = N - 1; c > 0; c -= 2) {
    if (c === 6) c--;
    for (let i = 0; i < N; i++) { const r = up ? N - 1 - i : i; for (const cc of [c, c - 1]) if (free[r][cc]) base[r][cc] = stream[k++] ?? 0; }
    up = !up;
  }
  const MASK = [(r, c) => (r + c) % 2, r => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2, (r, c) => r * c % 2 + r * c % 3, (r, c) => (r * c % 2 + r * c % 3) % 2, (r, c) => ((r + c) % 2 + r * c % 3) % 2];
  let best = null, bs = 1e9;
  MASK.forEach((f, m) => {
    const q = base.map((row, r) => row.map((x, c) => free[r][c] && f(r, c) === 0 ? x ^ 1 : x));
    let d = m << 10; for (let i = 14; i >= 10; i--) if (d >> i & 1) d ^= 0x537 << (i - 10);
    const fmt = (m << 10 | d) ^ 0x5412; // livello M = 00
    for (let i = 0; i < 15; i++) {
      const b = fmt >> i & 1;
      if (i < 6) q[i][8] = b; else if (i < 8) q[i + 1][8] = b; else q[N - 15 + i][8] = b;
      if (i < 8) q[8][N - 1 - i] = b; else if (i === 8) q[8][7] = b; else q[8][14 - i] = b;
    }
    q[N - 8][8] = 1;
    let s = 0, dark = 0;
    const line = g => { let run = 1; for (let i = 1; i <= N; i++) { if (i < N && g(i) === g(i - 1)) run++; else { if (run > 4) s += run - 2; run = 1; } } for (let i = 0; i + 10 < N; i++) { const w = Array.from({ length: 11 }, (_, j) => g(i + j)).join(''); if (w === '10111010000' || w === '00001011101') s += 40; } };
    for (let i = 0; i < N; i++) { line(j => q[i][j]); line(j => q[j][i]); for (let j = 0; j < N; j++) { dark += q[i][j]; if (i && j && q[i][j] === q[i - 1][j] && q[i][j] === q[i][j - 1] && q[i][j] === q[i - 1][j - 1]) s += 3; } }
    s += Math.floor(Math.abs(dark * 20 / (N * N) - 10)) * 10;
    if (s < bs) { bs = s; best = q; }
  });
  return best;
}
export function qrSvg(text) {
  const m = qr(text), N = m.length + 8; let p = '';
  m.forEach((r, y) => r.forEach((x, c) => { if (x) p += `M${c + 4} ${y + 4}h1v1h-1z`; }));
  return `<svg viewBox="0 0 ${N} ${N}" role="img" aria-label="Codice QR per entrare al tavolo"><rect width="${N}" height="${N}" fill="#fff"/><path d="${p}" fill="#0b2419" shape-rendering="crispEdges"/></svg>`;
}
