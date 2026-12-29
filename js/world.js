// Il "tavolo": coordinate condivise tra gli schermi, perimetro, rimbalzi e calibrazione.
// Unità = px CSS (circa 0,16 mm su quasi tutti i telefoni).
// Dispositivo d = {id, x, y, r, s, w, h, ins}: x,y angolo alto-sinistro nel mondo,
// r quarti di giro in senso orario, s scala, w,h viewport locale, ins margini nascosti dal browser.

export const GAP = 46;        // cornice + cover tra due schermi vicini
const VICINO = .33;            // parte del lato in comune per essere vicini
export const MAXGAP = 190;    // oltre questa distanza due schermi non comunicano
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const hyp = Math.hypot;

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

export function rect(d) {
  const W = d.w * d.s, H = d.h * d.s;
  return d.r % 2 ? { id: d.id, x: d.x, y: d.y, w: H, h: W } : { id: d.id, x: d.x, y: d.y, w: W, h: H };
}
export function toWorld(d, px, py) {
  const W = d.w * d.s, H = d.h * d.s; px *= d.s; py *= d.s;
  if (d.r === 1) return [d.x + H - py, d.y + px];
  if (d.r === 2) return [d.x + W - px, d.y + H - py];
  if (d.r === 3) return [d.x + py, d.y + W - px];
  return [d.x + px, d.y + py];
}
export function toLocal(d, X, Y) {
  const W = d.w * d.s, H = d.h * d.s, x = X - d.x, y = Y - d.y;
  const p = d.r === 1 ? [y, H - x] : d.r === 2 ? [W - x, H - y] : d.r === 3 ? [W - y, x] : [x, y];
  return [p[0] / d.s, p[1] / d.s];
}
export const dirToWorld = (d, x, y) => d.r === 1 ? [-y, x] : d.r === 2 ? [-x, -y] : d.r === 3 ? [y, -x] : [x, y];
export const dirToLocal = (d, x, y) => d.r === 1 ? [y, -x] : d.r === 2 ? [-x, -y] : d.r === 3 ? [-y, x] : [x, y];

export function applyWorld(ctx, d, dpr) {
  const k = dpr / d.s, W = d.w * d.s, H = d.h * d.s;
  if (d.r === 1) ctx.setTransform(0, -k, k, 0, -d.y * k, (d.x + H) * k);
  else if (d.r === 2) ctx.setTransform(-k, 0, 0, -k, (d.x + W) * k, (d.y + H) * k);
  else if (d.r === 3) ctx.setTransform(0, k, -k, 0, (d.y + W) * k, -d.x * k);
  else ctx.setTransform(k, 0, 0, k, -d.x * k, -d.y * k);
}

const uniq = a => [...new Set(a.map(v => Math.round(v * 100) / 100))].sort((p, q) => p - q);

export function makeWorld(devs) {
  const rects = devs.map(rect), W = { devs, rects, byId: {} };
  devs.forEach((d, i) => W.byId[d.id] = { d, r: rects[i], cx: rects[i].x + rects[i].w / 2, cy: rects[i].y + rects[i].h / 2 });
  const xs = uniq(rects.flatMap(r => [r.x, r.x + r.w])), ys = uniq(rects.flatMap(r => [r.y, r.y + r.h]));
  const nx = xs.length - 1, ny = ys.length - 1;
  const g = Array.from({ length: ny }, (_, j) => Array.from({ length: nx }, (_, i) => {
    const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
    return rects.some(r => cx > r.x && cx < r.x + r.w && cy > r.y && cy < r.y + r.h);
  }));
  // riempi le fessure strette (cornici dei telefoni) tra due zone interne
  for (let pass = 0, ch = true; ch && pass < 4; pass++) {
    ch = false;
    const fill = (len, get, set, pos) => {
      let last = -1;
      for (let i = 0; i < len; i++) if (get(i)) {
        if (last >= 0 && i - last > 1 && pos[i] - pos[last + 1] <= MAXGAP) { for (let k = last + 1; k < i; k++) set(k); ch = true; }
        last = i;
      }
    };
    for (let j = 0; j < ny; j++) fill(nx, i => g[j][i], i => { g[j][i] = true; }, xs);
    for (let i = 0; i < nx; i++) fill(ny, j => g[j][i], j => { g[j][i] = true; }, ys);
  }
  const at = (i, j) => i >= 0 && j >= 0 && i < nx && j < ny && g[j][i];
  const segs = [];
  for (let j = 0; j <= ny; j++) {
    let cur = null;
    for (let i = 0; i <= nx; i++) {
      const up = at(i, j - 1), dn = at(i, j), n = i < nx && up !== dn ? (dn ? 1 : -1) : 0;
      if (cur && cur.ny !== n) { cur.x2 = xs[i]; segs.push(cur); cur = null; }
      if (n && !cur) cur = { x1: xs[i], y1: ys[j], x2: 0, y2: ys[j], nx: 0, ny: n };
    }
  }
  for (let i = 0; i <= nx; i++) {
    let cur = null;
    for (let j = 0; j <= ny; j++) {
      const lf = at(i - 1, j), rt = at(i, j), n = j < ny && lf !== rt ? (rt ? 1 : -1) : 0;
      if (cur && cur.nx !== n) { cur.y2 = ys[j]; segs.push(cur); cur = null; }
      if (n && !cur) cur = { x1: xs[i], y1: ys[j], x2: xs[i], y2: 0, nx: n, ny: 0 };
    }
  }
  W.segs = segs;
  const find = (a, v) => { for (let i = 0; i < a.length - 1; i++) if (v >= a[i] && v <= a[i + 1]) return i; return -1; };
  W.inside = (x, y) => { const i = find(xs, x), j = find(ys, y); return i >= 0 && j >= 0 && g[j][i]; };
  W.bb = { x: xs[0], y: ys[0], w: xs[nx] - xs[0], h: ys[ny] - ys[0] };
  W.devAt = (x, y, m = 0) => rects.find(r => x >= r.x - m && x <= r.x + r.w + m && y >= r.y - m && y <= r.y + r.h + m)?.id ?? null;
  W.nearDev = (x, y) => {
    let b = null, bd = 1e9;
    for (const r of rects) { const d = hyp(x - clamp(x, r.x, r.x + r.w), y - clamp(y, r.y, r.y + r.h)); if (d < bd) { bd = d; b = r.id; } }
    return b;
  };
  W.randIn = (id, m = 40, rnd = Math.random) => { const r = W.byId[id].r; return [r.x + m + rnd() * (r.w - 2 * m), r.y + m + rnd() * (r.h - 2 * m)]; };
  W.rand = (m = 40, rnd = Math.random) => W.randIn(rects[Math.floor(rnd() * rects.length)].id, m, rnd);
  // raggiungibilità: tutti gli schermi devono formare un pezzo solo
  const seen = new Set(), key = (i, j) => i + ',' + j, stack = [];
  outer: for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (g[j][i]) { stack.push([i, j]); break outer; }
  while (stack.length) { const [i, j] = stack.pop(); if (!at(i, j) || seen.has(key(i, j))) continue; seen.add(key(i, j)); stack.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
  let tot = 0; for (const row of g) for (const c of row) if (c) tot++;
  W.connected = tot === seen.size;
  // vicinanze tra schermi, con il punto di passaggio
  // vicini = affacciati per una buona parte del lato: chi sta in diagonale si sovrappone solo di poco e non conta
  W.adj = {}; rects.forEach(r => W.adj[r.id] = []);
  for (const a of rects) for (const b of rects) if (a !== b) {
    const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (oy > VICINO * Math.min(a.h, b.h) && -ox <= MAXGAP && ox < 50) W.adj[a.id].push({ id: b.id, x: a.x < b.x ? (a.x + a.w + b.x) / 2 : (b.x + b.w + a.x) / 2, y: Math.max(a.y, b.y) + oy / 2 });
    else if (ox > VICINO * Math.min(a.w, b.w) && -oy <= MAXGAP && oy < 50) W.adj[a.id].push({ id: b.id, y: a.y < b.y ? (a.y + a.h + b.y) / 2 : (b.y + b.h + a.y) / 2, x: Math.max(a.x, b.x) + ox / 2 });
  }
  return W;
}

// Cerchio contro perimetro. rest=1 rimbalzo pieno, 0 scivola. Ritorna la normale dell'urto.
export function collide(W, b, rest = 1) {
  let hit = null;
  for (const s of W.segs) {
    const qx = clamp(b.x, s.x1, s.x2), qy = clamp(b.y, s.y1, s.y2);
    let dx = b.x - qx, dy = b.y - qy, d = hyp(dx, dy);
    if (d >= b.r) continue;
    const inner = s.nx ? (qy > s.y1 && qy < s.y2) : (qx > s.x1 && qx < s.x2);
    if (d < 1e-6 || (inner && dx * s.nx + dy * s.ny < 0)) { dx = s.nx; dy = s.ny; } else { dx /= d; dy /= d; }
    b.x = qx + dx * b.r; b.y = qy + dy * b.r;
    const vn = b.vx * dx + b.vy * dy;
    if (vn < 0) { b.vx -= (1 + rest) * vn * dx; b.vy -= (1 + rest) * vn * dy; hit = { nx: dx, ny: dy, v: -vn }; }
  }
  return hit;
}
export function moveBall(W, b, dt, rest = 1) {
  const n = Math.max(1, Math.ceil(hyp(b.vx, b.vy) * dt / (b.r * .5)));
  let hit = null;
  for (let i = 0; i < n; i++) { b.x += b.vx * dt / n; b.y += b.vy * dt / n; hit = collide(W, b, rest) || hit; }
  if (!W.inside(b.x, b.y)) {
    let bd = 1e9, B = null;
    for (const s of W.segs) { const qx = clamp(b.x, s.x1, s.x2), qy = clamp(b.y, s.y1, s.y2), d = hyp(b.x - qx, b.y - qy); if (d < bd) { bd = d; B = [qx + s.nx * (b.r + 1), qy + s.ny * (b.r + 1)]; } }
    if (B) { b.x = B[0]; b.y = B[1]; }
  }
  return hit;
}
export function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy, t = L ? clamp(((px - x1) * dx + (py - y1) * dy) / L, 0, 1) : 0;
  return hyp(px - x1 - t * dx, py - y1 - t * dy);
}

/* ---------- Calibrazione ---------- */
// bordi locali: 0 alto, 1 destra, 2 basso, 3 sinistra. Direzione nel mondo = (bordo + r) % 4
const insOf = (d, e) => (e === 0 ? d.ins?.t : e === 2 ? d.ins?.b : 0) || 0;
const NB = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const profondo = (d, p) => [p[1], d.w - p[0], d.h - p[1], p[0]]; // distanza da ciascun bordo
const vicino = (d, p) => { const D = profondo(d, p); return D.indexOf(Math.min(...D)); };
// Bordo attraversato dal dito nel punto p andando in direzione v: solo un bordo verso cui il dito si muove davvero.
function varco(d, p, v, max = 130) {
  const D = profondo(d, p), l = hyp(v[0], v[1]) || 1; let best = null, bs = 1e9;
  NB.forEach((n, e) => { const c = (v[0] * n[0] + v[1] * n[1]) / l; if (c < .35) return; const q = Math.max(0, D[e]) + (1 - c) * 60; if (q < bs) { bs = q; best = e; } });
  return best === null || D[best] > max ? null : best;
}
// Punto in cui la traiettoria taglia il bordo e.
function taglio(d, p, v, e) { const n = NB[e], q = v[0] * n[0] + v[1] * n[1], D = profondo(d, p)[e]; return Math.abs(q) < 1e-6 ? p : [p[0] + v[0] / q * D, p[1] + v[1] / q * D]; }

// Un gesto = {id, d:[x,y,t], u:[x,y,t], dv, uv} in coordinate locali e tempo comune.
// Conta quanto si muove il dito, non se i due tocchi si sovrappongono: passando sul bordo il dito tocca entrambi gli schermi.
// Strisciata = almeno un dito si sposta; pizzico = due dita ferme, una per telefono.
export function matchStrokes(a, b, devs) {
  const mossa = g => [g.u[0] - g.d[0], g.u[1] - g.d[1]], len = g => hyp(...mossa(g)), la = len(a), lb = len(b);
  if (la < 45 && lb < 45) {
    const ea = vicino(devs[a.id], a.u), eb = vicino(devs[b.id], b.u), insieme = Math.min(a.u[2], b.u[2]) - Math.max(a.d[2], b.d[2]), bordo = (g, p) => Math.min(...profondo(devs[g.id], p));
    if (insieme < 140) { const [p, q] = a.u[2] < b.u[2] ? [a, b] : [b, a], t = q.d[2] - p.u[2]; return Math.max(la, lb) >= 16 && t > -200 && t < 600 && bordo(p, p.u) < 70 && bordo(q, q.d) < 70 ? { no: true } : null; } // strisciata troppo corta: meglio dirlo che tacere
    if (insieme < 400 || bordo(a, a.u) > 70 || bordo(b, b.u) > 70 || Math.abs(a.u[2] - b.u[2]) > 350) return null; // pizzico: fermi insieme per 0,4 s, vicino al bordo, alzati insieme
    return { kind: 'pizzico', a: a.id, b: b.id, ea, eb, pa: a.u, pb: b.u, va: NB[ea], vb: NB[eb].map(v => -v), giri: [[(ea + 2 - eb + 4) % 4, 0]] };
  }
  const [f0, s0] = a.d[2] + a.u[2] < b.d[2] + b.u[2] ? [a, b] : [b, a], r = unVerso(f0, s0, devs); if (r && !r.no) return r;
  if (s0.u[2] - f0.d[2] < 500) { const q = unVerso(s0, f0, devs); if (q && !q.no && (!q.debole || q.ingresso)) return q; } // orologi sfasati: decide la geometria
  return r;
}
function unVerso(f, s, devs) {
  const mossa = g => [g.u[0] - g.d[0], g.u[1] - g.d[1]], len = g => hyp(...mossa(g)), F = devs[f.id], S = devs[s.id], wait = s.d[2] - f.u[2]; if (wait > 900 || wait < -1500) return null;
  const dura = g => Math.max(16, g.u[2] - g.d[2]), ferma = g => len(g) < 25; // corta: valida, ma la strisciata vera può ancora correggerla
  const vf = mossa(f), vs = mossa(s), lf = len(f), ls = len(s);
  // un tocco quasi fermo non dice da che parte andava il dito: meglio far ripetere che indovinare il verso
  // Il sistema può prendersi il dito che entra dal bordo (gesto "indietro" e simili): alla pagina arriva solo il primo contatto, poi l'annullo.
  // Basta quello: il bordo d'ingresso è quello toccato, la direzione è quella con cui il dito è uscito dall'altro telefono.
  if (s.x && ls < 45 && lf >= 45 && dura(s) < 500 && wait > -150 && wait < 450) { const D = profondo(S, s.d), eb = vicino(S, s.d), ea = varco(F, f.u, vf, 70);
    if (ea !== null && D[eb] < 60 && Math.min(...D.filter((_, i) => i !== eb)) > 70) { const q = (ea + 2 - eb + 4) % 4, va = vf.map(x => x / lf), c = Math.cos(-q * Math.PI / 2), z = Math.sin(-q * Math.PI / 2);
      return { kind: 'striscia', a: f.id, b: s.id, ea, eb, pa: taglio(F, f.u, vf, ea), pb: [s.d[0], s.d[1]], va, vb: [va[0] * c - va[1] * z, va[0] * z + va[1] * c], la: lf, lb: lf, giri: [[q, 0]], wait, debole: true, ingresso: true }; } }
  if (lf < 16 || ls < 16) { const [g, p] = lf < 16 ? [f, f.u] : [s, s.d]; return dura(g) < 500 && Math.min(...profondo(devs[g.id], p)) < 40 ? { no: true } : null; }
  // lo schermo sente il dito con un po' di ritardo: più è veloce, più lontano dal bordo comincia o finisce la traccia
  const vel = Math.max(ferma(f) ? 0 : len(f) / dura(f), ferma(s) ? 0 : len(s) / dura(s)), max = 130 + Math.min(130, vel * 60);
  // direzione: quella dell'intera strisciata, stabile anche se il dito rallenta sul bordo
  const ea = varco(F, f.u, vf, max), eb = varco(S, s.d, [-vs[0], -vs[1]], max);
  if (ea === null || eb === null) return { no: true };
  if (wait > 500 + 1.5 * (profondo(F, f.u)[ea] + profondo(S, s.d)[eb] + 150) / Math.max(vel, .1)) return null; // troppo tempo per essere lo stesso dito
  // verso: il dito va dritto, quindi l'angolo tra le due direzioni dice di quanti quarti è girato un telefono rispetto all'altro.
  // I bordi toccati sono solo un indizio in più: vicino a un angolo ingannano.
  const db = (ea + 2 - eb + 4) % 4, va = vf.map(x => x / lf), vb = vs.map(x => x / ls), an = (Math.atan2(va[1], va[0]) - Math.atan2(vb[1], vb[0])) * 2 / Math.PI, giri = [0, 1, 2, 3].map(q => { let e = Math.abs(an - q) % 4; e = Math.min(e, 4 - e); return [q, e * 2 * Math.min(1, Math.min(lf, ls) / 60) + (q === db ? 0 : .5)]; }).sort((x, y) => x[1] - y[1]);
  return { kind: 'striscia', a: f.id, b: s.id, ea, eb, pa: taglio(F, f.u, vf, ea), pb: taglio(S, s.d, vs, eb), va, vb, la: lf, lb: ls, giri, wait, debole: ferma(f) || ferma(s) || profondo(F, f.u)[ea] > 130 || profondo(S, s.d)[eb] > 130 };
}
// Il telefono è fermo sul tavolo ma cambia la pagina: ruota (q quarti di giro) o compaiono/spariscono le barre
// del browser. Resta fisso il centro dello schermo fisico, barre comprese.
export function adatta(d, n, q = 0) {
  const N = { ...d, ...n, x: 0, y: 0, r: ((d.r + q) % 4 + 4) % 4 }, I = d.ins || {}, J = N.ins || {};
  const a = toWorld(d, d.w / 2, (d.h + (I.b || 0) - (I.t || 0)) / 2), b = toWorld(N, N.w / 2, (N.h + (J.b || 0) - (J.t || 0)) / 2);
  N.x = a[0] - b[0]; N.y = a[1] - b[1]; return N;
}
// Posiziona B accanto ad A (A resta fermo).
// Il verso è quello del legame (m.gira = quarti di giro di m.b rispetto a m.a); la posizione si trova facendo proseguire
// dritta la linea del dito finché i due telefoni, cornici comprese, non si toccano più. Vale anche passando per un angolo.
export function attach(A, B, m) {
  const flip = m.a !== A.id, g = m.gira ?? m.giri[0][0], N = { ...B, x: 0, y: 0, r: ((A.r + (flip ? -g : g)) % 4 + 4) % 4 };
  const [pa, pb, va, vb, la, lb] = flip ? [m.pb, m.pa, m.vb.map(v => -v), m.va.map(v => -v), m.lb, m.la] : [m.pa, m.pb, m.va, m.vb, m.la, m.lb];
  const wa = dirToWorld(A, va[0], va[1]), wb = dirToWorld(N, vb[0], vb[1]), ka = (la || 60) + 1, kb = (lb || 60) + 1; let v = [wa[0] * ka + wb[0] * kb, wa[1] * ka + wb[1] * kb]; const l = hyp(v[0], v[1]); v = l < 1 ? wa : [v[0] / l, v[1] / l];
  const [ax, ay] = toWorld(A, pa[0], pa[1]), [bx, by] = toWorld(N, pb[0], pb[1]); N.x = ax - bx; N.y = ay - by;
  const a = fisico(A), b = fisico(N), tx = Math.abs(v[0]) < .02 ? 1e9 : ((v[0] > 0 ? a.x + a.w + GAP - b.x : a.x - GAP - b.x - b.w) / v[0]), ty = Math.abs(v[1]) < .02 ? 1e9 : ((v[1] > 0 ? a.y + a.h + GAP - b.y : a.y - GAP - b.y - b.h) / v[1]), t = Math.min(tx, ty);
  N.x += v[0] * t; N.y += v[1] * t; return N;
}
// La stessa linea, ma a partire da C: serve quando il dito è passato sopra C prima di arrivare al telefono N.
export function oltre(C, A, N, m) {
  const flip = m.a !== A.id, p = flip ? m.pb : m.pa, v = flip ? m.vb.map(x => -x) : m.va, w = toWorld(A, p[0], p[1]), d = dirToWorld(A, v[0], v[1]);
  return { ...m, a: C.id, b: N.id, pa: toLocal(C, w[0], w[1]), va: dirToLocal(C, d[0], d[1]), pb: flip ? m.pa : m.pb, vb: flip ? m.va.map(x => -x) : m.vb, la: flip ? m.lb : m.la, lb: flip ? m.la : m.lb, gira: (N.r - C.r + 4) % 4 };
}
// Rettangolo dello schermo intero, comprese le strisce coperte dalle barre del browser.
export const fisico = d => { const t = insOf(d, 0), b = insOf(d, 2); if (!t && !b) return rect(d); const p = toWorld(d, 0, -t), q = toWorld(d, d.w, d.h + b); return { id: d.id, x: Math.min(p[0], q[0]), y: Math.min(p[1], q[1]), w: Math.abs(p[0] - q[0]), h: Math.abs(p[1] - q[1]) }; };
// Quanta parte (0-1) del telefono più piccolo finisce sopra l'altro.
export const sopra = (A, B) => { const a = fisico(A), b = fisico(B), ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return ox > 0 && oy > 0 ? ox * oy / Math.min(a.w * a.h, b.w * b.h) : 0; };
// Dispone tutti i telefoni usando insieme tutte le strisciate. D = {id: telefono}, legami = esiti di matchStrokes, base = chi resta fermo.
// fissi = telefoni misurati con la foto: la loro posizione è già quella vera e non si tocca.
// Prima segue i legami a partire dalla base, poi distribuisce gli errori: rispetta le strisciate, chiude le fessure, evita sovrapposizioni.
export function disponi(D, legami, base, fissi = []) {
  const P = Object.fromEntries(Object.values(D).map(d => [d.id, { ...d }])), ids = Object.keys(P), L = legami.filter(m => P[m.a] && P[m.b]), fermo = new Set(fissi.filter(i => P[i])), visto = new Set(fermo), segui = (...q) => { q.forEach(i => visto.add(i)); while (q.length) { const a = q.shift(); for (const m of L) { const b = m.a === a ? m.b : m.b === a ? m.a : null; if (b === null || visto.has(b)) continue; const n = attach(P[a], P[b], m); Object.assign(P[b], { x: n.x, y: n.y, r: n.r }); visto.add(b); q.push(b); } } };
  if (P[base]) fermo.add(base); segui(...(fermo.size ? fermo : [base])); for (const i of ids) if (!visto.has(i)) segui(i);
  const legati = new Set(L.map(m => m.a + '|' + m.b).concat(L.map(m => m.b + '|' + m.a))), muovi = (a, b, dx, dy, k) => { if (fermo.has(a) && fermo.has(b)) return; const fa = fermo.has(a) ? 0 : fermo.has(b) ? 1 : .5; P[a].x -= dx * k * fa; P[a].y -= dy * k * fa; P[b].x += dx * k * (1 - fa); P[b].y += dy * k * (1 - fa); };
  for (let giro = 0; giro < 220; giro++) {
    for (const m of L) { const n = attach(P[m.a], P[m.b], m); if (n.r !== P[m.b].r) continue; const f = fisico(P[m.a]), e = fisico(n), w = Math.max(e.x - f.x - f.w, f.x - e.x - e.w) > Math.max(e.y - f.y - f.h, f.y - e.y - e.h), dx = n.x - P[m.b].x, dy = n.y - P[m.b].y; muovi(m.a, m.b, dx * (w ? .9 : .3), dy * (w ? .3 : .9), 1); }
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const legato = legati.has(ids[i] + '|' + ids[j]), a = fisico(P[ids[i]]), b = fisico(P[ids[j]]), ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y), sx = b.x + b.w / 2 > a.x + a.w / 2 ? 1 : -1, sy = b.y + b.h / 2 > a.y + a.h / 2 ? 1 : -1;
      if (ox > -GAP && oy > -GAP) { if (ox < oy) { if (ox > -GAP) muovi(ids[i], ids[j], sx * (ox + GAP), 0, .5); } else muovi(ids[i], ids[j], 0, sy * (oy + GAP), .5); } // troppo vicini: si separano sul lato più corto
      else if (legato) continue;
      else if (oy > .5 * Math.min(a.h, b.h) && -ox < 150) muovi(ids[i], ids[j], sx * (ox + GAP), 0, .25); // affiancati senza strisciata: si accostano
      else if (ox > .5 * Math.min(a.w, b.w) && -oy < 150) muovi(ids[i], ids[j], 0, sy * (oy + GAP), .25);
    }
  }
  return P;
}
// Il telefono ha girato la pagina o cambiato barre: lo stesso legame, riscritto nelle sue nuove coordinate.
export function riscrivi(m, prima, dopo) {
  const q = (dopo.r - prima.r + 4) % 4, p = x => toLocal(dopo, ...toWorld(prima, x[0], x[1])), v = x => dirToLocal(dopo, ...dirToWorld(prima, x[0], x[1]));
  if (m.a === prima.id) return { ...m, pa: p(m.pa), va: v(m.va), gira: (m.gira - q + 4) % 4 }; if (m.b === prima.id) return { ...m, pb: p(m.pb), vb: v(m.vb), gira: (m.gira + q) % 4 }; return m;
}
// Strada del dito secondo la disposizione calcolata: i punti sentiti dal primo telefono, poi dritto nel secondo.
// Non usa la traccia del secondo: se lì non coincide col tocco vero, il collegamento è sbagliato.
export function previsione(D, m, tr) {
  const A = D[m.a], B = D[m.b], a = (tr[m.a] || []).map(q => toWorld(A, q[0], q[1])), b = tr[m.b] || [], u = toWorld(A, m.pa[0], m.pa[1]), e = toWorld(B, m.pb[0], m.pb[1]);
  if (m.kind === 'pizzico' || !a.length) return [u, e];
  const lb = b.length > 1 ? hyp(b.at(-1)[0] - m.pb[0], b.at(-1)[1] - m.pb[1]) : 0, lungo = hyp(u[0] - a[0][0], u[1] - a[0][1]) > 45, v = lungo ? [u[0] - a[0][0], u[1] - a[0][1]] : [e[0] - u[0], e[1] - u[1]], l = hyp(v[0], v[1]) || 1, d = hyp(e[0] - u[0], e[1] - u[1]) + Math.max(60, lb);
  return [...a, u, [u[0] + v[0] / l * d, u[1] + v[1] / l * d]];
}
function croce(list) {
  const n = list.length, out = [], metti = (d, r, lato, x, y) => { // lato: da che parte del punto (x,y) sta il telefono: 0 sopra, 1 destra, 2 sotto, 3 sinistra
    const N = { ...d, r, x: 0, y: 0 }, f = fisico(N); N.x = (lato === 1 ? x : lato === 3 ? x - f.w : x - f.w / 2) - f.x; N.y = (lato === 2 ? y : lato === 0 ? y - f.h : y - f.h / 2) - f.y; out.push(N); return fisico(N); };
  if (n < 5) {
    const P = [2, 1, 0, 3], posti = n === 2 ? [0, 2] : n === 3 ? [0, 1, 3] : [0, 1, 2, 3], di = k => list[posti.indexOf(k)]; let m = 0;
    for (const k of [0, 2]) if (di(k)) m = Math.max(m, metti(di(k), k, P[k], 0, k ? -GAP / 2 : GAP / 2).w / 2);
    for (const k of [1, 3]) if (di(k)) metti(di(k), k === 1 ? 3 : 1, k, (k === 1 ? 1 : -1) * (m + GAP), 0);
    return list.map(d => out.find(o => o.id === d.id));
  }
  const c = metti(list[0], 0, 2, 0, 0), cy = c.y + c.h / 2, q = [c.y, c.x + c.w, c.y + c.h, c.x];
  list.slice(1).forEach((d, i) => { const l = [1, 0, 3, 2][i % 4], f = metti(d, [2, 3, 0, 1][l], l, l === 1 ? q[1] + GAP : l === 3 ? q[3] - GAP : 0, l === 0 ? q[0] - GAP : l === 2 ? q[2] + GAP : cy); q[l] = [f.y, f.x + f.w, f.y + f.h, f.x][l]; });
  return out;
}
// Disposizione automatica: una fila fino a 3, poi due file. faccia=true capovolge la fila di fronte.
// 'croce' = uno per lato del tavolo, ognuno girato verso chi siede lì; da 5 in su con un telefono al centro.
export function autoLayout(list, faccia) {
  if (faccia === 'croce') return croce(list);
  const n = list.length, cols = n <= 3 && !faccia ? n : Math.ceil(n / 2), out = [];
  const bottom = list.slice(0, cols), top = list.slice(cols);
  let x = 0;
  for (const d of bottom) { out.push({ ...d, r: 0, x, y: 0 }); x += d.w * d.s + GAP; }
  const tot = x - GAP, tw = top.reduce((a, d) => a + d.w * d.s + GAP, -GAP);
  x = tot > tw ? 0 : (tot - tw) / 2;
  for (const d of top) {
    const r = faccia ? 2 : 0, ins = r ? insOf(d, 0) : insOf(d, 2);
    out.push({ ...d, r, x, y: -(GAP + insOf(bottom[0], 0) + ins) - d.h * d.s }); x += d.w * d.s + GAP;
  }
  return out;
}
