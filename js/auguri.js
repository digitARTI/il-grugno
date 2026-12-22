// Il filmato di mezzanotte: una scena sola, larga quanto tutto il tavolo; ogni telefono ne mostra il suo pezzo.
// Niente file video: tutto è calcolato dall'orologio comune, quindi i telefoni restano a tempo da soli.
// L'idea delle sfere che si cercano da una finestra all'altra viene da multipleWindow3dScene di Bjørn Staal.
import * as A from './art.js';
import { clamp, hyp, rng } from './world.js';
export const ANTICIPO = 60000, CHIUSO = 11000; // il conto comincia un minuto prima; negli ultimi 11 secondi non si aggiungono più telefoni
const TAU = Math.PI * 2, dolce = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, elastico = k => k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2 ** (-9 * k) * Math.sin((k * 9 - .75) * TAU / 3);
const vede = (v, x, y, m) => x > v.x - m && x < v.x + v.w + m && y > v.y - m && y < v.y + v.h + m;
// punti sparsi in modo uniforme su una sfera
const SFERA = Array.from({ length: 150 }, (_, i) => { const y = 1 - (i + .5) / 75, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
function sfera(c, v, x, y, r, t, cols, forza = 1) {
  if (!vede(v, x, y, r * 2.4)) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r * 2.1); g.addColorStop(0, cols[0] + 'cc'); g.addColorStop(.3, cols[0] + '55'); g.addColorStop(1, cols[0] + '00'); c.globalAlpha = .75 * forza; c.fillStyle = g; c.fillRect(x - r * 2.1, y - r * 2.1, r * 4.2, r * 4.2);
  const ca = Math.cos(t * .7), sa = Math.sin(t * .7), cb = Math.cos(t * .43), sb = Math.sin(t * .43);
  for (let i = 0; i < SFERA.length; i++) {
    const [a, b, d] = SFERA[i], X = a * ca + d * sa, Z = d * ca - a * sa, Y = b * cb - Z * sb, z = b * sb + Z * cb, q = r * (1 + .09 * Math.sin(t * 3 + i * 1.3));
    c.globalAlpha = (.35 + .32 * (z + 1)) * forza; c.fillStyle = i % 5 ? cols[i % cols.length] : '#fff6d0'; c.beginPath(); c.arc(x + X * q, y + Y * q, clamp(r * .022 * (1.6 + z), 1, 11), 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
}
// filamenti di luce tra due telefoni vicini, che passano dal bordo comune
function filo(c, v, a, p, b, ca, cb, t, k) {
  const x0 = Math.min(a[0], p[0], b[0]) - 60, y0 = Math.min(a[1], p[1], b[1]) - 60; if (x0 > v.x + v.w || y0 > v.y + v.h || Math.max(a[0], p[0], b[0]) + 60 < v.x || Math.max(a[1], p[1], b[1]) + 60 < v.y) return;
  const L = hyp(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, P = (f, o) => { const u = 1 - f, w = Math.sin(f * Math.PI) * o; return [u * u * a[0] + 2 * u * f * p[0] + f * f * b[0] + nx * w, u * u * a[1] + 2 * u * f * p[1] + f * f * b[1] + ny * w]; };
  c.lineCap = 'round';
  for (let j = 0; j < 5; j++) for (const [da, col] of [[0, ca], [1, cb]]) { // i due capi crescono e si incontrano a metà
    const o = q => Math.sin(q * 5 + t * (1.3 + j * .3) + j * 1.9) * 26 + (j - 2) * 9; c.beginPath(); for (let i = 0; i <= 12; i++) { const f = i / 24 * k, q = da ? 1 - f : f, [x, y] = P(q, o(q)); i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.strokeStyle = col; c.globalAlpha = .16; c.lineWidth = 9; c.stroke(); c.globalAlpha = .75; c.lineWidth = 1.8; c.stroke();
  }
  if (k >= 1) for (let i = 0; i < 16; i++) { const f = (t * .32 + i / 16) % 1, q = i % 2 ? f : 1 - f, [x, y] = P(q, Math.sin(q * 5 + t * 1.6 + i) * 24); c.globalAlpha = Math.sin(f * Math.PI); A.circ(c, x, y, 3.4, i % 2 ? ca : cb); }
  c.globalAlpha = 1;
}
let nati = {}; // da quando si vede ogni legame: serve solo a farlo crescere
function legami(o, dove, forza) {
  const { c, W, P, t } = o, v = W.byId[o.me].r;
  for (const r of W.rects) for (const n of W.adj[r.id]) if (r.id < n.id) { const k = r.id + n.id; nati[k] ??= t; if (t < nati[k]) nati[k] = t; c.save(); filo(c, v, dove(r.id), forza ? [n.x, n.y] : [(dove(r.id)[0] + dove(n.id)[0]) / 2, (dove(r.id)[1] + dove(n.id)[1]) / 2], dove(n.id), P[r.id]?.color || A.C.oro, P[n.id]?.color || A.C.oro, t, dolce((t - nati[k]) / 1.2)); c.restore(); }
}
// centro del tavolo, spostato sullo schermo più vicino se lì in mezzo non c'è un telefono
function fuoco(W) { const b = W.bb, x = b.x + b.w / 2, y = b.y + b.h / 2; if (W.inside(x, y)) return [x, y]; let m = null, d = 1e9; for (const r of W.rects) { const q = [clamp(x, r.x + r.w * .3, r.x + r.w * .7), clamp(y, r.y + r.h * .3, r.y + r.h * .7)], e = hyp(q[0] - x, q[1] - y); if (e < d) { d = e; m = q; } } return m; }
const scritta = (c, s, x, y, max, w, col) => { c.font = `700 ${max}px ${A.FONT}`; A.text(c, s, x, y, Math.min(max, max * w / Math.max(1, c.measureText(s).width)), col); };

/* o = { c, W, me, P, t (secondi), s (secondi a mezzanotte), w, h (schermo), anno, solo, err, locale (passa ai pixel dello schermo) } */
export function conto(o) {
  const { c, W, P, t, s, w, h } = o, v = W.byId[o.me].r, F = fuoco(W), u = dolce((10.5 - s) / 8.5), b = W.bb, k = Math.ceil(s), S = Math.min(b.w, b.h), cols = W.rects.map(r => P[r.id]?.color || A.C.oro);
  const dove = id => { const q = W.byId[id], a = t * .9 + q.cx; return [q.cx + Math.cos(a) * 14 + (F[0] - q.cx) * u, q.cy + Math.sin(a * 1.3) * 14 + (F[1] - q.cy) * u]; };
  A.snow(c, W, t, v, 50);
  if (s <= 10) { const f = k - s; A.text(c, k, b.x + b.w / 2, b.y + b.h / 2, Math.min(b.h * .9, b.w * 1.1) * (1.08 - f * .16), k <= 3 ? '#ff5a5a' : A.C.oro, { s: S * .018 }); }
  if (u < 1) legami(o, dove, u < .02);
  W.rects.forEach((r, i) => { const [x, y] = dove(r.id); sfera(c, v, x, y, Math.min(r.w, r.h) * (.25 + .02 * Math.sin(t * 2 + i)) * (1 + u * .35), t + i, [cols[i], cols[i], cols[(i + 1) % cols.length]], 1 - u * .35); });
  if (u > .75) sfera(c, v, F[0], F[1], S * .32 * (1 + .1 * Math.sin(t * 9)) * dolce((u - .75) * 4), t * 2, ['#ffd24a', ...cols], 1);
  A.walls(c, W, t * (s < 11 ? 3 : 1)); o.locale();
  if (s > 10) {
    A.text(c, `${Math.floor(k / 60)}:${String(k % 60).padStart(2, '0')}`, w / 2, h * .2, 84, A.C.oro);
    const righe = o.err ? ['Non ho capito la strisciata:', 'riprova, andando dritto'] : s <= CHIUSO / 1000 ? ['Tutti pronti…'] : o.solo ? ['Avvicina il telefono agli altri', 'e striscia il dito', 'da uno all’altro'] : o.mancano ? [`Mancano ${o.mancano === 1 ? 'un telefono' : o.mancano + ' telefoni'}:`, 'strisciate per unirli'] : ['Tutti uniti.', 'Alzate i bicchieri!'];
    righe.forEach((q, i) => scritta(c, q, w / 2, h * .78 + i * 36, 31, w * .86, o.err ? '#ff8a80' : A.C.crema));
  } else { A.text(c, k, w / 2, h - 88, 62, k <= 3 ? '#ff5a5a' : A.C.oro); A.text(c, 'Tutti insieme!', w / 2, h - 40, 30, A.C.crema); }
}

/* La slitta: un giro che passa da tutti gli schermi, sempre da un telefono a uno vicino */
let giroK = null, giroP = null;
function giro(W) {
  if (giroK === W) return giroP; giroK = W;
  const visti = new Set(), p = [], va = id => { visti.add(id); const q = W.byId[id]; p.push([q.cx, q.cy]); for (const n of W.adj[id]) if (!visti.has(n.id)) { p.push([n.x, n.y]); va(n.id); p.push([n.x, n.y]); if (visti.size < W.rects.length) p.push([q.cx, q.cy]); } };
  const primo = W.rects.reduce((a, r) => r.x < a.x ? r : a); va(primo.id); for (const r of W.rects) if (!visti.has(r.id)) va(r.id);
  let i = p.length - 1; const ultimo = W.byId[[...visti].at(-1)]; while (i > 0 && hyp(p[i][0] - ultimo.cx, p[i][1] - ultimo.cy) > 1) i--; p.length = i + 1; // finito l'ultimo telefono si esce
  const z = p.at(-1), b = W.bb, fuori = z[0] > b.x + b.w / 2 || W.rects.length === 1 ? b.x + b.w + 900 : b.x - 900; p.unshift([b.x - 260, p[0][1] + 120]); p.push([fuori, z[1] - 160]);
  const q = []; for (let i = 0; i < p.length - 1; i++) { const [a, d, e, f] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]]; for (let j = 0; j < 16; j++) { const t = j / 16, g = n => .5 * (2 * d[n] + (e[n] - a[n]) * t + (2 * a[n] - 5 * d[n] + 4 * e[n] - f[n]) * t * t + (3 * d[n] - a[n] - 3 * e[n] + f[n]) * t ** 3); q.push([g(0), g(1)]); } } q.push(p.at(-1));
  const L = [0]; for (let i = 1; i < q.length; i++) L.push(L[i - 1] + hyp(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
  const tot = L.at(-1), punto = d => { d = clamp(d, 0, tot); let a = 0, z = L.length - 1; while (z - a > 1) { const m = a + z >> 1; L[m] <= d ? a = m : z = m; } const f = (d - L[a]) / (L[z] - L[a] || 1); return [q[a][0] + (q[z][0] - q[a][0]) * f, q[a][1] + (q[z][1] - q[a][1]) * f, Math.atan2(q[z][1] - q[a][1], q[z][0] - q[a][0])]; };
  return giroP = { tot, punto };
}
function slitta(o, d) {
  const { c, W, P, t } = o, v = W.byId[o.me].r, G = giro(W), passo = 74, gente = W.rects.map(r => P[r.id]).filter(Boolean), nel = (x, y, a, r, f) => { if (!vede(v, x, y, r * 2)) return; const m = Math.cos(a) < 0; c.save(); c.translate(x, y); c.rotate(m ? a - Math.PI : a); if (m) c.scale(-1, 1); f(); c.restore(); };
  for (let i = 0; i < 90; i++) { const q = d - 40 - i * 13; if (q < 0) break; const [x, y] = G.punto(q), R = rng(i + 5), k = 1 - i / 90, X = x + (R() - .5) * 90 * (1 - k * .7), Y = y + (R() - .5) * 90 * (1 - k * .7); if (!vede(v, X, Y, 20)) continue; c.globalAlpha = k * .9; A.star(c, X, Y, 4 + k * 9, i % 3 ? '#ffd24a' : '#fff6d0', t * 3 + i); } c.globalAlpha = 1;
  for (let i = 1; i * 330 < d; i++) { const eta = (d - i * 330) / 420; if (eta > 2.6) continue; const [x, y] = G.punto(i * 330); if (vede(v, x, y, 420)) { c.globalAlpha = clamp((2.6 - eta) * 2, 0, 1); A.gift(c, x + Math.sin(i * 5) * 50 * eta, y + 34 + 70 * eta * eta, 24, { col: A.COL[i % 7], rot: Math.sin(i * 3 + eta * 4) }); c.globalAlpha = 1; } }
  const fila = [...gente.keys()].map(i => G.punto(d + 100 + i * passo)); c.beginPath(); for (let q = 0; q <= 100 + (gente.length - 1) * passo; q += 24) { const [x, y] = G.punto(d + q); q ? c.lineTo(x, y + 8) : c.moveTo(x, y + 8); } c.strokeStyle = '#8a5a33'; c.lineWidth = 4; c.stroke();
  fila.forEach(([x, y, a], i) => nel(x, y, a, 40, () => A.imp(c, 0, -Math.abs(Math.sin(t * 9 + i)) * 14, 25, gente[i], { t })));
  const [x, y, a] = G.punto(d); nel(x, y, a, 80, () => { A.grugno(c, -8, -44, 34, { t, sack: true }); A.sleigh(c, 0, 0, 58, { color: '#d7263d', av: 0 }, 1); A.grugno(c, -4, -30, 33, { t }); });
}

const ATTO1 = 14, ATTO3 = 16, durata = W => clamp((giro(W).tot + 300) / 420, 9, 26);
export const atto = (W, e) => { const v = durata(W), T = ATTO1 + v + ATTO3, q = e % T; return q < ATTO1 ? [1, q, ATTO1] : q < ATTO1 + v ? [2, q - ATTO1, v] : [3, q - ATTO1 - v, ATTO3]; };
export function film(o) {
  const { c, W, P, t, w, h } = o, e = -o.s, v = W.byId[o.me].r, b = W.bb, S = Math.min(b.w, b.h), F = fuoco(W), [n, q, T] = atto(W, e), entra = dolce(q / .8) * dolce((T - q) / .8);
  A.snow(c, W, t, v, 50); A.fireworks(c, W, e + .7, n === 1 ? 1.5 : .5);
  if (e < 3) { const r = e * 950; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(F[0], F[1], Math.max(0, r - i * 34), 0, TAU); c.strokeStyle = ['#fff6d0', '#ffd24a', '#ff8f33', '#ec3a45'][i]; c.globalAlpha = (1 - e / 3) * (1 - i * .2); c.lineWidth = 20 - i * 4; c.stroke(); } c.globalAlpha = 1; }
  if (n === 1) A.text(c, o.anno, b.x + b.w / 2, b.y + b.h / 2, Math.max(1, Math.min(b.h * .7, b.w * .48) * elastico(q / 1.4) * dolce((T - q) / .6) * (1 + Math.sin(t * 3) * .02)), A.C.oro, { s: S * .018 });
  if (n === 2) slitta(o, q / T * (giro(W).tot + 300));
  if (n === 3) { c.save(); c.globalAlpha = entra; legami(o, id => [W.byId[id].cx, W.byId[id].cy], true); c.restore(); sfera(c, v, W.byId[o.me].cx, W.byId[o.me].cy, Math.min(w, h) * .4, t, [P[o.me]?.color || A.C.oro], entra * .8); }
  A.walls(c, W, t * 3); o.locale();
  if (n === 1) { c.globalAlpha = entra; A.text(c, 'Buon anno!', w / 2, h * .62, 52, '#fff'); A.grugno(c, w / 2, h - 74, 42, { t, sad: e < 6 }); }
  if (n === 3) { c.globalAlpha = entra; A.imp(c, w / 2, h * .48 - Math.abs(Math.sin(t * 5)) * 30, Math.min(w, h) * .19, P[o.me] || { color: A.COL[0], av: 0 }, { t }); scritta(c, 'Buon anno,', w / 2, h * .2, 50, w * .86, '#fff'); scritta(c, (P[o.me]?.name || '') + '!', w / 2, h * .2 + 58, 60, w * .86, A.C.oro); }
  c.globalAlpha = 1; if (e < .9) { c.globalAlpha = (1 - e / .9) ** 2; c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.globalAlpha = 1; }
}
// la slitta è sopra questo schermo?
export function passa(W, me, e) { const [n, q, T] = atto(W, e); if (n !== 2) return false; const [x, y] = giro(W).punto(q / T * (giro(W).tot + 300)); return vede(W.byId[me].r, x, y, 0); }
