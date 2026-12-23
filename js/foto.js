// Calibrazione con una foto: ogni schermo mostra un simbolo diverso, un ospite fotografa il tavolo dall'alto e
// dalla foto si ricava dove sta ogni telefono, com'è girato e quanto è grande. La foto resta sul telefono che la scatta.
import { rng, rect, clamp, hyp } from './world.js';
const N = 5, B = N + 2; // 5x5 quadretti che distinguono i telefoni, più un bordo nero tutto attorno
const gira = k => { let o = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (k >> ((N - 1 - x) * N + y) & 1) o |= 1 << (y * N + x); return o; }; // lo stesso simbolo girato di un quarto in senso orario
const giri = k => { const o = [k]; while (o.length < 4) o.push(gira(o.at(-1))); return o; };
const uni = v => { let n = 0; for (; v; v &= v - 1) n++; return n; };
// 10 simboli che restano diversi tra loro anche girati e con qualche quadretto letto male
export const SIMBOLI = (() => { const R = rng(2027), o = []; while (o.length < 10) { const k = R() * (1 << N * N) | 0, g = giri(k), n = uni(k); if (n < 10 || n > 15 || g.slice(1).some(q => uni(q ^ k) < 10) || o.some(s => g.some(q => uni(q ^ s) < 9))) continue; o.push(k); } return o; })();
export const lato = (w, h) => Math.round(Math.min(w, h) * .74);
export const nero = (num, x, y) => x < 1 || y < 1 || x >= B - 1 || y >= B - 1 || !!(SIMBOLI[num] >> ((Math.floor(y) - 1) * N + Math.floor(x) - 1) & 1); // x,y da 0 a 7
export function simbolo(c, num, w, h) { // tutto lo schermo bianco col simbolo in mezzo
  c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); const L = lato(w, h), q = L / B, x0 = w / 2 - L / 2, y0 = h / 2 - L / 2; c.fillStyle = '#000';
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) if (nero(num, x + .5, y + .5)) c.fillRect(x0 + x * q - .3, y0 + y * q - .3, q + .6, q + .6);
}

/* --- algebra --- */
function risolvi(M, b) { // sistema lineare, eliminazione con pivot
  const n = b.length, A = M.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; [A[i], A[p]] = [A[p], A[i]]; if (Math.abs(A[i][i]) < 1e-14) return null; for (let j = i + 1; j < n; j++) { const f = A[j][i] / A[i][i]; if (f) for (let k = i; k <= n; k++) A[j][k] -= f * A[i][k]; } }
  const x = Array(n); for (let i = n - 1; i >= 0; i--) { let s = A[i][n]; for (let k = i + 1; k < n; k++) s -= A[i][k] * x[k]; x[i] = s / A[i][i]; } return x;
}
export function omografia(P, Q) { // porta i 4 punti P nei 4 punti Q
  const M = [], b = []; P.forEach(([x, y], i) => { const [u, v] = Q[i]; M.push([x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(u, v); }); const h = risolvi(M, b); return h && [...h, 1];
}
export const proietta = (h, x, y) => { const w = h[6] * x + h[7] * y + h[8]; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };
const area = q => { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a[0] * b[1] - a[1] * b[0]; } return s / 2; };
const croce = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

/* --- ricerca dei simboli nella foto --- */
function contorno(p) { // involucro convesso, in senso orario sullo schermo
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const m = l => { const o = []; for (const q of l) { while (o.length > 1 && croce(o.at(-2), o.at(-1), q) <= 0) o.pop(); o.push(q); } o.pop(); return o; }; return [...m(p), ...m([...p].reverse())];
}
function quattro(H) { // i 4 spigoli: la diagonale più lunga, poi il punto più lontano da ciascuna parte
  let d = 0, i0 = 0, j0 = 0; for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) { const l = hyp(H[i][0] - H[j][0], H[i][1] - H[j][1]); if (l > d) { d = l; i0 = i; j0 = j; } }
  const lontano = (a, b) => { let m = 0, k = -1; for (let i = (a + 1) % H.length; i !== b; i = (i + 1) % H.length) { const q = Math.abs(croce(H[a], H[b], H[i])); if (q > m) { m = q; k = i; } } return k; }, u = lontano(i0, j0), v = lontano(j0, i0); if (u < 0 || v < 0) return null;
  const q = [H[i0], H[u], H[j0], H[v]], A = area(H); return A > 0 && area(q) > .86 * A ? q : null;
}
export function trova(rgba, w, h, noti = SIMBOLI.map((_, i) => i)) { // → { numero: [alto-sx, alto-dx, basso-dx, basso-sx] } in pixel della foto
  const n = w * h, G = new Uint8Array(n), out = {}; for (let i = 0; i < n; i++) G[i] = (rgba[i * 4] * 77 + rgba[i * 4 + 1] * 150 + rgba[i * 4 + 2] * 29) >> 8;
  const I = new Float64Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) { r += G[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + r; } }
  const luce = (x, y) => { x = clamp(x, 0, w - 1.001); y = clamp(y, 0, h - 1.001); const a = x | 0, b = y | 0, f = x - a, g = y - b, i = b * w + a; return (G[i] * (1 - f) + G[i + 1] * f) * (1 - g) + (G[i + w] * (1 - f) + G[i + w + 1] * f) * g; };
  const S = new Uint8Array(n), coda = new Int32Array(n), sx = new Int32Array(h), dx = new Int32Array(h), voti = {}, manca = () => noti.some(k => !out[k]);
  function leggi(q) {
    const H = omografia([[0, 0], [B, 0], [B, B], [0, B]], q); if (!H) return; const m = (x, y) => { let s = 0; for (const [a, b] of [[0, 0], [-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) s += luce(...proietta(H, x + a, y + b)); return s / 5; };
    let bn = 0, bb = 0; const bordo = [], fuori = []; for (let i = 0; i < B; i++) for (const [x, y] of [[i + .5, .5], [i + .5, B - .5], [.5, i + .5], [B - .5, i + .5]]) bordo.push(m(x, y)); for (let i = 0; i < B; i++) for (const [x, y] of [[i + .5, -.55], [i + .5, B + .55], [-.55, i + .5], [B + .55, i + .5]]) fuori.push(m(x, y));
    bordo.sort((a, b) => a - b); fuori.sort((a, b) => a - b); bn = bordo[bordo.length >> 1]; bb = fuori[fuori.length >> 1]; if (bb - bn < 28) return; const soglia = (bn + bb) / 2; if (bordo.filter(v => v < soglia).length < bordo.length * .82 || fuori.filter(v => v > soglia).length < fuori.length * .8) return;
    let k = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (m(x + 1.5, y + 1.5) < soglia) k |= 1 << (y * N + x);
    let best = 9, num = -1, rot = 0; for (const j of noti) giri(SIMBOLI[j]).forEach((g, r) => { const e = uni(g ^ k); if (e < best) { best = e; num = j; rot = r; } }); if (best > 2) return;
    const p = affina([0, 1, 2, 3].map(i => q[(i + rot) % 4]), num, luce), voto = best + 1 / Math.sqrt(area(q)); if (!p || (out[num] && voti[num] <= voto)) return; voti[num] = voto; out[num] = p; // il primo spigolo è l'alto a sinistra del telefono, comunque sia girato
  }
  const M = Math.max(w, h);
  for (const [lat, k] of [[M / 7, .82], [M / 16, .85], [M / 34, .85], [M / 9, .62], [M / 20, .94]]) {
    if (!manca()) break; const R = Math.max(5, lat / 2 | 0); // più scuro della zona attorno
    for (let y = 0; y < h; y++) { const y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1), a = y0 * (w + 1), b = y1 * (w + 1); for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1); S[y * w + x] = G[y * w + x] * (x1 - x0) * (y1 - y0) < (I[b + x1] - I[b + x0] - I[a + x1] + I[a + x0]) * k ? 1 : 0; } }
    for (let s = 0; s < n; s++) {
      if (!S[s]) continue; let c = 0, t = 1, y0 = h, y1 = -1, x0 = w, x1 = -1; coda[0] = s; S[s] = 0; const primo = s / w | 0; for (; c < t; c++) { // macchia scura collegata
        const p = coda[c], y = p / w | 0, x = p - y * w; if (y < y0) y0 = y; if (y > y1) { for (let r = Math.max(y1 + 1, primo); r <= y; r++) { sx[r] = w; dx[r] = -1; } y1 = y; } if (x < x0) x0 = x; if (x > x1) x1 = x; if (x < sx[y]) sx[y] = x; if (x > dx[y]) dx[y] = x;
        if (x && S[p - 1]) { S[p - 1] = 0; coda[t++] = p - 1; } if (x < w - 1 && S[p + 1]) { S[p + 1] = 0; coda[t++] = p + 1; } if (y && S[p - w]) { S[p - w] = 0; coda[t++] = p - w; } if (y < h - 1 && S[p + w]) { S[p + w] = 0; coda[t++] = p + w; }
      }
      const W = x1 - x0 + 1, A = y1 - y0 + 1; if (W < 18 || A < 18 || W > w * .7 && A > h * .7 || W > 6 * A || A > 6 * W || t < W * A * .15) continue;
      const p = []; for (let y = y0; y <= y1; y++) if (dx[y] >= 0) p.push([sx[y], y], [dx[y], y]); const H = contorno(p); if (H.length < 4) continue; const q = quattro(H); if (q) leggi(q);
    }
  }
  return out;
}
// Raffina gli spigoli usando tutti i passaggi nero-bianco del simbolo, non solo i lati: un riflesso ne rovina alcuni, gli altri bastano.
const passaggi = SIMBOLI.map((_, k) => { const o = [], v = (x, y) => x >= 0 && y >= 0 && x < B && y < B && nero(k, x + .5, y + .5); for (let a = 0; a <= B; a++) for (let b = 0; b < B; b++) { const s = [.22, .5, .78]; if (v(a - 1, b) !== v(a, b)) for (const f of s) o.push([a, b + f, v(a, b) ? -1 : 1, 0]); if (v(b, a - 1) !== v(b, a)) for (const f of s) o.push([b + f, a, 0, v(b, a) ? -1 : 1]); } return o; }); // x, y, verso dal nero al bianco
function affina(q, num, luce) {
  const Q = [[0, 0], [B, 0], [B, B], [0, B]]; let H = omografia(Q, q), buoni = 0; const cella = Math.sqrt(area(q)) / B;
  for (let g = 0; g < 6; g++) {
    const O = []; for (const [x, y, nx, ny] of passaggi[num]) { // quanto è spostato il passaggio vero da quello previsto
      const p = proietta(H, x, y), e = proietta(H, x + nx * .1, y + ny * .1), l = hyp(e[0] - p[0], e[1] - p[1]) || 1, n = [(e[0] - p[0]) / l, (e[1] - p[1]) / l], R = clamp(cella * (g < 2 ? .42 : .3), 1.5, 9), st = Math.max(.5, R / 9), v = []; for (let d = -R - st; d <= R + st + 1e-6; d += st) v.push(luce(p[0] + n[0] * d, p[1] + n[1] * d));
      let m = 0, k = 0, s = 0; const D = v.map((_, i) => i && i < v.length - 1 ? Math.max(0, v[i + 1] - v[i - 1]) : 0); m = Math.max(...D); if (m < 12) continue; D.forEach((d, i) => { if (d > m * .4) { k += d * d * (-R - st + i * st); s += d * d; } }); O.push([x, y, n, k / s, p]);
    }
    if (O.length < 30) return null; const as = O.map(o => Math.abs(o[3])).sort((a, b) => a - b), sg = Math.max(.2, as[as.length >> 1] * 1.5), M = Array.from({ length: 8 }, () => Array(8).fill(0)), b = Array(8).fill(0); buoni = 0;
    for (const [x, y, n, d, p] of O) { const t = Math.abs(d) / (sg * 3); if (t >= 1) continue; buoni++; const w = (1 - t * t) ** 2, z = H[6] * x + H[7] * y + 1, a = n[0] / z, c = n[1] / z, r = -(n[0] * p[0] + n[1] * p[1]) / z, J = [a * x, a * y, a, c * x, c * y, c, r * x, r * y]; for (let i = 0; i < 8; i++) { b[i] += w * J[i] * d; for (let k = 0; k < 8; k++) M[i][k] += w * J[i] * J[k]; } }
    for (let i = 0; i < 8; i++) M[i][i] *= 1 + 1e-6; const d = risolvi(M, b); if (!d) return null; H = H.map((h, i) => i < 8 ? h + d[i] : 1);
  }
  const o = Q.map(p => proietta(H, ...p)); return buoni < passaggi[num].length * .4 || o.some((p, i) => !(hyp(p[0] - q[i][0], p[1] - q[i][1]) < Math.max(4, cella))) ? null : o;
}

/* --- dalla foto al tavolo --- */
// Quadrato che meglio passa per i 4 punti: centro, vettore del lato alto e scarto relativo.
function quadrato(p) { const cx = (p[0][0] + p[1][0] + p[2][0] + p[3][0]) / 4, cy = (p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4; let a = 0, b = 0; const U = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]; p.forEach(([x, y], i) => { const [u, v] = U[i]; a += (x - cx) * u + (y - cy) * v; b += (y - cy) * u - (x - cx) * v; }); a /= 2; b /= 2; const l = hyp(a, b) || 1e-9, e = p.flatMap(([x, y], i) => { const [u, v] = U[i]; return [(x - cx - a * u + b * v) / l, (y - cy - b * u - a * v) / l]; }); return { cx, cy, l, an: Math.atan2(b, a), e }; }
// La foto è storta e in prospettiva: si cerca la vista dall'alto in cui tutti i simboli tornano quadrati e di grandezza credibile.
function raddrizza(Q, L) {
  const vista = (v, [x, y]) => { const w = 1 + v[2] * x + v[3] * y; return w < .15 ? null : [(x + v[0] * y) / w, Math.exp(v[1]) * y / w]; };
  const scarti = v => { const o = [], l = []; for (let i = 0; i < Q.length; i++) { const p = Q[i].map(q => vista(v, q)); if (p.some(q => !q)) return null; const s = quadrato(p); for (const e of s.e) o.push(e / .004); l.push(Math.log(s.l / L[i])); } const m = l.reduce((a, b) => a + b, 0) / l.length; for (const x of l) o.push((x - m) / .07); return o; }, costo = r => r ? r.reduce((s, x) => s + (Math.abs(x) < 4 ? x * x : 8 * Math.abs(x) - 16), 0) : 1e12;
  const inizi = [[0, 0, 0, 0]]; for (const q of Q) { const G = omografia(q, [[0, 0], [1, 0], [1, 1], [0, 1]]); if (!G) continue; const [a, b, t, d, e, u, g, h] = G, A = a - t * g, C = d - u * g, D = b - t * h, E = e - u * h, z = A * A + C * C, det = (A * E - C * D) / z; if (det > .02) inizi.push([(A * D + C * E) / z, Math.log(det), g, h]); }
  let best = null; for (let v of inizi) {
    let r = scarti(v), k = costo(r), mu = .01; if (!r) continue;
    for (let g = 0; g < 60; g++) {
      const J = v.map((_, j) => { const q = v.slice(); q[j] += 1e-5; const s = scarti(q); return s ? s.map((x, i) => (x - r[i]) / 1e-5) : r.map(() => 0); }), pe = r.map(x => Math.abs(x) < 4 ? 1 : 4 / Math.abs(x)), M = J.map((a, i) => J.map((b, j) => a.reduce((s, x, m) => s + x * b[m] * pe[m], 0) * (i === j ? 1 + mu : 1) + (i === j ? 1e-9 : 0))), d = risolvi(M, J.map(a => -a.reduce((s, x, m) => s + x * r[m] * pe[m], 0))); if (!d) break;
      const q = v.map((x, i) => x + d[i]), s = scarti(q), c = costo(s); if (c < k) { const fine = k - c < 1e-7 * k; v = q; r = s; k = c; mu = Math.max(1e-7, mu / 5); if (fine) break; } else { mu *= 6; if (mu > 1e8) break; }
    }
    if (!best || k < best.k) best = { k, v };
  }
  return best && Q.map(q => quadrato(q.map(p => vista(best.v, p))));
}
// trovati = { id: 4 spigoli in foto }, tel = { id: { w, h } }, base = master: resta a (0,0), dritto e in scala 1.
// → { lay: { id: {x,y,r,s} }, storti: [id], persi: [id] }, oppure null se la foto non basta.
export function tavolo(trovati, tel, base) {
  let ids = Object.keys(trovati).filter(i => tel[i]); const persi = []; let T;
  for (; ;) {
    if (ids.length < 2 || !ids.includes(base)) return null; const X = ids.flatMap(i => trovati[i].map(p => p[0])), Y = ids.flatMap(i => trovati[i].map(p => p[1])), mx = (Math.min(...X) + Math.max(...X)) / 2, my = (Math.min(...Y) + Math.max(...Y)) / 2, z = Math.max(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)) / 2 || 1;
    T = raddrizza(ids.map(i => trovati[i].map(p => [(p[0] - mx) / z, (p[1] - my) / z])), ids.map(i => lato(tel[i].w, tel[i].h))); if (!T) return null;
    const e = T.map(q => Math.sqrt(q.e.reduce((s, x) => s + x * x, 0) / 8)), k = e.indexOf(Math.max(...e)); if (e[k] < .035 || ids.length < 3) break; persi.push(ids[k]); ids = ids.filter((_, i) => i !== k); // simbolo letto male: meglio dirlo che sbagliare posto
  }
  const b = ids.indexOf(base), u = T[b].l / lato(tel[base].w, tel[base].h), rel = T.map(q => { const a = (q.an - T[b].an) / (Math.PI / 2), r = Math.round(a); return { r: (r % 4 + 4) % 4, d: (a - r) * Math.PI / 2 }; }), ord = rel.map(q => q.d).sort((x, y) => x - y), med = (ord[ord.length - 1 >> 1] + ord[ord.length >> 1]) / 2, th = -(T[b].an + med), co = Math.cos(th), si = Math.sin(th); // il tavolo segue l'inclinazione della maggior parte dei telefoni
  const D = ids.map((id, i) => { const { w, h } = tel[id], s = id === base ? 1 : clamp(T[i].l / u / lato(w, h), .7, 1.45), x = (T[i].cx - T[b].cx) / u, y = (T[i].cy - T[b].cy) / u, R = rect({ id, x: 0, y: 0, r: rel[i].r, s, w, h }); return { id, r: rel[i].r, s, w, h, x: x * co - y * si - R.w / 2, y: x * si + y * co - R.h / 2 }; });
  for (let g = 0; g < 80; g++) for (let i = 0; i < D.length; i++) for (let j = i + 1; j < D.length; j++) { const a = rect(D[i]), c = rect(D[j]), ox = 14 - Math.max(c.x - a.x - a.w, a.x - c.x - c.w), oy = 14 - Math.max(c.y - a.y - a.h, a.y - c.y - c.h); if (ox <= 0 || oy <= 0) continue; const k = ox < oy ? 'x' : 'y', v = Math.min(ox, oy) / 2 * (a[k] + (k === 'x' ? a.w : a.h) / 2 < c[k] + (k === 'x' ? c.w : c.h) / 2 ? 1 : -1); D[i][k] -= v; D[j][k] += v; } // raddrizzando un telefono storto può toccare il vicino
  const o = D[b]; return { persi, storti: ids.filter((_, i) => Math.abs(rel[i].d - med) > .21), lay: Object.fromEntries(D.map(d => [d.id, { x: d.x - o.x, y: d.y - o.y, r: d.r, s: Math.round(d.s * 1000) / 1000 }])) };
}

