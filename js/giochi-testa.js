// Giochi di testa e di precisione.
import * as A from './art.js';
import { clamp, hyp, moveBall, dirToLocal, dirToWorld } from './world.js';
import { r1, r2, zero, AZIONE, prova } from './giochi-azione.js';
import { DOMANDE } from './testi.js';
const TAU = Math.PI * 2;

// Mappa del tavolo orientata come la vede chi la guarda.
export function mappa(E, box) {
  const b = E.W.bb, r = E.dev.r % 2, bw = r ? b.h : b.w, bh = r ? b.w : b.h, k = Math.min(box.w / bw, box.h / bh), X = box.x + box.w / 2, Y = box.y + box.h / 2, ox = b.x + b.w / 2, oy = b.y + b.h / 2;
  const M = { k, to(x, y) { const l = dirToLocal(E.dev, x - ox, y - oy); return [X + l[0] * k, Y + l[1] * k]; }, from(x, y) { const w = dirToWorld(E.dev, (x - X) / k, (y - Y) / k); return [w[0] + ox, w[1] + oy]; } };
  M.draw = c => { for (const q of E.W.rects) { const p = M.to(q.x, q.y), z = M.to(q.x + q.w, q.y + q.h), x = Math.min(p[0], z[0]), y = Math.min(p[1], z[1]); c.fillStyle = q.id === E.me ? '#1d5c43' : '#12382c'; c.strokeStyle = E.P[q.id]?.color || '#fff'; c.lineWidth = 3; c.beginPath(); c.roundRect(x + 1.5, y + 1.5, Math.abs(p[0] - z[0]) - 3, Math.abs(p[1] - z[1]) - 3, 8); c.fill(); c.stroke(); } };
  return M;
}
const velo = (E, titolo, sotto) => { const { c, w, h } = E; c.fillStyle = 'rgba(6,22,18,.86)'; c.fillRect(0, 0, w, h); A.text(c, titolo, w / 2, 78, Math.min(34, w / 11), A.C.oro); if (sotto) A.text(c, sotto, w / 2, 112, 16, A.C.crema, { f: A.BODY, w: 500, s: 3 }); };
const cartello = (E, s, y = 78) => A.text(E.c, s, E.w / 2, y, Math.min(32, E.w / 12), A.C.oro);
const box = E => ({ x: 20, y: 140, w: E.w - 40, h: E.h - 200 });

/* 7. PROFEZIA DELLA PALLA (logica) */
const RB = 14, VB = 430;
const oracolo = {
  id: 'oracolo', nome: 'Profezia della Palla', cat: 'Logica', tema: 'ghiaccio',
  desc: 'Conta i rimbalzi e indovina dove si fermerà la palla.', come: 'Guarda tutto il tavolo: freccia, ostacoli e numero di rimbalzi. Poi segna sulla mappa il punto esatto dove si fermerà. Più sei vicino, più punti prendi.',
  init(G) { return this.giro({ i: 0, n: 4, sc: zero(G.ids) }, G); },
  giro(S, G) {
    S.i++; S.gs = {}; S.ph = 'guarda'; S.tm = 7; S.nb = 2 + S.i; const W = G.W; let best = null;
    for (let k = 0; k < 160 && !best; k++) {
      const obs = []; for (const r of W.rects) for (let q = 0; q < (r.w * r.h > 260000 || G.rnd() < .5 ? 2 : 1); q++) { const p = W.randIn(r.id, 70, G.rnd), z = 26 + G.rnd() * 16; if (obs.every(o => hyp(o[0] - p[0], o[1] - p[1]) > o[2] + z + 60)) obs.push([Math.round(p[0]), Math.round(p[1]), Math.round(z)]); }
      const s = W.rand(50, G.rnd), a = G.rnd() * TAU; if (Math.min(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) < .2 || obs.some(o => hyp(o[0] - s[0], o[1] - s[1]) < o[2] + 70)) continue;
      const P = this.traccia(W, obs, s, a, S.nb); if (P && P.at(-1)[2] > 700 && P.at(-1)[2] < 4200 && W.devAt(P.at(-1)[0], P.at(-1)[1])) best = { obs, s: [r1(s[0]), r1(s[1]), r2(a)], P };
    }
    if (!best) { const s = W.rand(50, G.rnd), a = .8; best = { obs: [], s: [s[0], s[1], a], P: this.traccia(W, [], s, a, S.nb) || [[s[0], s[1], 0], [s[0], s[1], 1]] }; }
    Object.assign(S, best); return S;
  },
  traccia(W, obs, s, a, nb) {
    const b = { x: s[0], y: s[1], vx: Math.cos(a) * VB, vy: Math.sin(a) * VB, r: RB }, P = [[s[0], s[1], 0]], dt = 1 / 200; let l = 0, last = -9;
    for (let i = 0; i < 3000; i++) {
      let h = moveBall(W, b, dt); l += VB * dt;
      for (const o of obs) { const dx = b.x - o[0], dy = b.y - o[1], d = hyp(dx, dy); if (d < o[2] + RB) { const nx = dx / d, ny = dy / d, v = b.vx * nx + b.vy * ny; b.x = o[0] + nx * (o[2] + RB); b.y = o[1] + ny * (o[2] + RB); if (v < 0) { b.vx -= 2 * v * nx; b.vy -= 2 * v * ny; h = true; } } }
      if (h) { if (i - last < 5) return null; last = i; P.push([r1(b.x), r1(b.y), Math.round(l)]); if (P.length > nb) return P; }
    }
    return null;
  },
  step(S, dt, G) {
    if (S.ph === 'mira' && G.ids.every(i => S.gs[i]?.ok)) S.tm = Math.min(S.tm, .4);
    S.tm -= dt; if (S.ph === 'corri') { const l = (S.P.at(-1)[2] / VB) - S.tm; const k = S.P.findIndex(p => p[2] / VB > l) - 1; if (k > (S.hit || 0) && S.tm > 0) { S.hit = k; G.emit({ k: 'boing', b: 'neve', x: S.P[k][0], y: S.P[k][1], s: '' + k, c: '#fff' }); } }
    if (S.tm > 0) return;
    if (S.ph === 'guarda') { S.ph = 'mira'; S.tm = 16; }
    else if (S.ph === 'mira') { S.ph = 'corri'; S.tm = S.P.at(-1)[2] / VB; S.T0 = G.now(); S.hit = 0; G.emit({ k: 'via', all: 1 }); }
    else if (S.ph === 'corri') {
      S.ph = 'punti'; S.tm = 4; const e = S.P.at(-1), D = hyp(G.W.bb.w, G.W.bb.h) * .17; let bi = null, bd = 1e9; G.emit({ k: 'splat', b: 'boom', x: e[0], y: e[1], all: 1 });
      for (const i of G.ids) { const g = S.gs[i]; if (!g) continue; const d = hyp(g.x - e[0], g.y - e[1]), p = Math.round(10 * Math.exp(-((d / D) ** 2))); g.p = p; S.sc[i] += p; if (d < bd) { bd = d; bi = i; } }
      if (bi && G.ids.length > 1) { S.gs[bi].p += 3; S.sc[bi] += 3; } for (const i of G.ids) { const g = S.gs[i]; if (g) G.emit({ s: '+' + g.p, c: G.P[i].color, x: g.x, y: g.y - 20 }); }
    } else if (S.i >= S.n) S.over = true; else this.giro(S, G);
  },
  input(S, id, m, G) { if (S.ph !== 'mira' || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return; S.gs[id] = { x: clamp(m.x, G.W.bb.x, G.W.bb.x + G.W.bb.w), y: clamp(m.y, G.W.bb.y, G.W.bb.y + G.W.bb.h), ok: !!m.ok }; },
  snap: S => ({ e: [], ph: S.ph, o: S.obs, s: S.s, nb: S.nb, P: S.ph === 'corri' || S.ph === 'punti' ? S.P : null, T0: S.T0, tm: r1(S.tm), gs: S.ph === 'corri' || S.ph === 'punti' ? S.gs : null, si: Object.keys(S.gs).filter(i => S.gs[i].ok), hud: `Giro ${S.i} di ${S.n}`, i: S.i }),
  pos(P, l) { for (let i = 1; i < P.length; i++) if (l < P[i][2]) { const a = P[i - 1], b = P[i], k = (l - a[2]) / (b[2] - a[2] || 1); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, i - 1]; } return [...P.at(-1).slice(0, 2), P.length - 1]; },
  draw(E) {
    const { c, v } = E; if (E.L.i !== v.i) { E.L.i = v.i; E.L.g = null; E.L.ok = false; }
    for (const o of v.o) A.peg(c, o[0], o[1], o[2]); const [x, y, a] = v.s;
    if (!v.P) { c.setLineDash([3, 14]); c.lineCap = 'round'; A.line(c, [[x, y], [x + Math.cos(a) * 190, y + Math.sin(a) * 190]], '#fff', 5); c.setLineDash([]); A.arrow(c, x + Math.cos(a) * 24, y + Math.sin(a) * 24, a, 46, 9, A.C.oro); A.snowball(c, x, y, RB + 6); E.up(x, y, () => A.text(c, v.nb, 0, 1, 26, '#d7263d', { s: 0 })); }
    else {
      const l = v.ph === 'punti' ? 1e9 : Math.max(0, (E.now - v.T0) / 1000 * VB), p = this.pos(v.P, l); A.line(c, [...v.P.slice(0, p[2] + 1), p], 'rgba(255,210,74,.55)', 4);
      for (const [i, g] of Object.entries(v.gs || {})) { const q = E.P[i]; A.line(c, [[g.x - 12, g.y - 12], [g.x + 12, g.y + 12]], q.color, 7); A.line(c, [[g.x + 12, g.y - 12], [g.x - 12, g.y + 12]], q.color, 7); E.up(g.x, g.y, () => A.text(c, q.name, 0, 28, 17, q.color, { f: A.BODY })); }
      if (v.ph === 'punti') A.star(c, p[0], p[1], 34, A.C.oro, E.t); A.snowball(c, p[0], p[1], RB + 3);
    }
  },
  drawLocal(E) {
    const { c, v } = E; if (v.ph === 'guarda') cartello(E, `Osserva il tavolo: ${v.nb} rimbalzi`);
    if (v.ph !== 'mira') return; velo(E, `Dove si ferma dopo ${v.nb}?`, `Tocca la mappa · ${Math.ceil(v.tm)} s · pronti ${v.si.length}/${E.ids.length}`);
    const M = mappa(E, box(E)); M.draw(c); for (const o of v.o) { const p = M.to(o[0], o[1]); A.peg(c, p[0], p[1], o[2] * M.k); }
    const s = M.to(v.s[0], v.s[1]), d = dirToLocal(E.dev, Math.cos(v.s[2]), Math.sin(v.s[2])); A.circ(c, s[0], s[1], 5, '#fff'); A.arrow(c, s[0], s[1], Math.atan2(d[1], d[0]), 24, 4, A.C.oro);
    if (E.L.g) { const g = M.to(...E.L.g), q = E.P[E.me].color; c.strokeStyle = q; c.lineWidth = 4; A.circ(c, g[0], g[1], 15); c.stroke(); A.circ(c, g[0], g[1], 4, q); }
  },
  down(E, p) { if (E.v?.ph !== 'mira') return; const M = mappa(E, box(E)); E.L.g = M.from(p.lx, p.ly); }, move(E, p) { if (E.L.g) this.down(E, p); },
  up(E) { if (E.v?.ph === 'mira' && E.L.g) E.send({ x: r1(E.L.g[0]), y: r1(E.L.g[1]), ok: true }); },
};

/* 8. LUCINE IMPAZZITE (memoria) */
const lucine = {
  id: 'lucine', nome: 'Lucine Impazzite', cat: 'Memoria', tema: 'notte',
  desc: 'La sequenza corre su tutti i telefoni. Rifalla sul tuo.', come: 'Guarda l’ordine in cui si accendono le lampadine su tutto il tavolo, poi ripetilo sulla mappa. Un punto per ogni lampadina giusta, +2 se la finisci, +1 al più veloce.',
  init(G) {
    const n = G.ids.length, k = n === 1 ? 6 : n === 2 ? 4 : n <= 5 ? 2 : 1, B = [];
    for (const r of G.W.rects) { const land = r.w > r.h; for (let i = 0; i < k; i++) { const f = (i + .5) / Math.ceil(k > 2 ? k / 2 : k), row = k > 2 ? i % 2 : .5, q = k > 2 ? (Math.floor(i / 2) + .5) / (k / 2) : f, u = k > 2 ? .27 + row * .46 : .5; B.push([Math.round(r.x + r.w * (land ? q : u)), Math.round(r.y + r.h * (land ? u : q)), B.length % 7]); } }
    const S = { i: 0, n: 5, sc: zero(G.ids), B, static: { B } }; return this.giro(S, G);
  },
  giro(S, G) { S.i++; S.pr = zero(G.ids); S.out = {}; S.done = 0; const L = 2 + S.i; S.q = []; while (S.q.length < L) { const b = G.rnd() * S.B.length | 0; if (b !== S.q.at(-1)) S.q.push(b); } S.ms = 720 - S.i * 50; S.ph = 'mostra'; S.T0 = null; S.tm = 1.4 + L * S.ms / 1000 + .5; S.k = 0; return S; },
  step(S, dt, G) {
    S.tm -= dt; if (S.ph === 'mostra') { S.T0 ??= G.now() + 1400; const k = Math.floor((G.now() - S.T0) / S.ms); if (k >= S.k && S.k < S.q.length) { const b = S.B[S.q[S.k++]]; G.emit({ k: 'nota', a: S.q[S.k - 1], x: b[0], y: b[1] }); } }
    if (S.ph === 'ripeti' && G.ids.every(i => S.out[i])) S.tm = Math.min(S.tm, .5);
    if (S.tm > 0) return; if (S.ph === 'mostra') { S.ph = 'ripeti'; S.tm = 5 + S.q.length * 1.5; } else if (S.ph === 'ripeti') { S.ph = 'fine'; S.tm = 2; } else if (S.i >= S.n) S.over = true; else this.giro(S, G);
  },
  input(S, id, m, G) {
    if (S.ph !== 'ripeti' || S.out[id]) return; const o = G.W.byId[id];
    if (S.q[S.pr[id]] === m.b) { S.pr[id]++; S.sc[id]++; if (S.pr[id] === S.q.length) { S.out[id] = 2; S.sc[id] += 2 + (S.done++ ? 0 : G.ids.length > 1 ? 1 : 0); G.emit({ k: 'bene', x: o.cx, y: o.cy, b: 'stelle' }); } }
    else { S.out[id] = 1; G.emit({ k: 'male', x: o.cx, y: o.cy, sh: id }); }
  },
  snap: S => ({ e: [], ph: S.ph, q: S.q, T0: S.T0, ms: S.ms, pr: S.pr, out: S.out, tm: r1(S.tm), hud: `Giro ${S.i} di ${S.n}`, i: S.i }),
  lit(E) { const v = E.v; if (v.ph !== 'mostra') return -1; const f = (E.now - v.T0) / v.ms, k = Math.floor(f); return k >= 0 && k < v.q.length && f - k < .72 ? v.q[k] : -1; },
  draw(E) {
    const { c } = E, on = this.lit(E); c.lineCap = 'round'; const P = [...E.st.B].sort((a, b) => a[0] - b[0]); A.line(c, P, 'rgba(10,30,24,.7)', 4);
    E.st.B.forEach((b, i) => E.up(b[0], b[1], () => A.bulb(c, 0, 0, i === on ? 46 : 36, A.COL[b[2]], i === on)));
  },
  drawLocal(E) {
    const { c, v } = E; if (v.ph === 'mostra') return cartello(E, 'Guarda le lucine…');
    if (E.L.i !== v.i) { E.L.i = v.i; E.L.n = 0; E.L.x = false; } const fin = v.out[E.me];
    velo(E, v.ph === 'fine' ? 'Fine giro' : fin === 2 ? 'Perfetto!' : fin ? 'Sbagliato!' : 'Ripeti la sequenza', v.ph === 'fine' ? '' : `${E.L.n || 0} di ${v.q.length} · ${Math.ceil(v.tm)} s`);
    const M = mappa(E, box(E)); M.draw(c); const r = clamp(M.k * 60, 13, 30);
    E.st.B.forEach((b, i) => { const p = M.to(b[0], b[1]), f = E.L.f && E.L.f[0] === i && E.now - E.L.f[1] < 260; A.bulb(c, p[0], p[1], f ? r * 1.2 : r, A.COL[b[2]], f); });
  },
  down(E, p) {
    const v = E.v; if (v?.ph !== 'ripeti' || v.out[E.me] || E.L.x) return; const M = mappa(E, box(E)); let b = -1, m = 60;
    E.st.B.forEach((q, i) => { const z = M.to(q[0], q[1]), d = hyp(z[0] - p.lx, z[1] - p.ly); if (d < m) { m = d; b = i; } }); if (b < 0) return;
    E.L.f = [b, E.now]; E.play('nota', b); if (v.q[E.L.n || 0] === b) E.L.n = (E.L.n || 0) + 1; else E.L.x = true; if (E.L.n >= v.q.length) E.L.x = true; E.send({ b });
  },
};

/* 9. QUIZ IN SLITTA (trivia) */
const quiz = {
  id: 'quiz', nome: 'Quiz in Slitta', cat: 'Trivia', tema: 'notte',
  desc: 'Domande di feste e cultura varia. Chi sa corre per tutto il tavolo.', come: 'Rispondi sul tuo telefono: più sei veloce, più la tua slitta avanza lungo la pista che attraversa tutti gli schermi.',
  init(G) {
    const seen = new Set(), P = [], W = G.W; const go = i => { seen.add(i); const o = W.byId[i]; P.push([o.cx, o.cy]); for (const a of W.adj[i]) if (!seen.has(a.id)) { P.push([a.x, a.y]); go(a.id); P.push([a.x, a.y], [o.cx, o.cy]); } }; go(W.rects.reduce((a, b) => a.x + a.y < b.x + b.y ? a : b).id);
    let last = 0; const all = new Set(); for (let i = 0; i < P.length; i++) { const d = W.devAt(P[i][0], P[i][1]); if (d && !all.has(d)) { all.add(d); last = i; } } P.length = last + 1;
    const a = P[0], o = W.rects.find(r => a[0] > r.x && a[0] < r.x + r.w && a[1] > r.y && a[1] < r.y + r.h); P.unshift([o.x + 60, o.y + o.h - 110]); const z = W.byId[W.devAt(...P.at(-1))].r; P.push([z.x + z.w - 60, z.y + 110]);
    const S = { i: 0, n: 8, sc: zero(G.ids), static: { P: P.map(p => p.map(Math.round)) } }; return this.giro(S, G);
  },
  giro(S, G) { S.i++; let L = DOMANDE.map((_, i) => i).filter(i => !G.usate.includes(i)); if (!L.length) { G.usate.length = 0; L = DOMANDE.map((_, i) => i); } const k = L[G.rnd() * L.length | 0]; G.usate.push(k); const [d, ...o] = DOMANDE[k], giusta = o[0]; for (let i = 3; i > 0; i--) { const j = G.rnd() * (i + 1) | 0;[o[i], o[j]] = [o[j], o[i]]; } S.d = d; S.o = o; S.ok = o.indexOf(giusta); S.an = {}; S.ph = 'domanda'; S.tm = 15; return S; },
  step(S, dt, G) {
    if (S.ph === 'domanda' && G.ids.every(i => S.an[i])) S.tm = 0; S.tm -= dt; if (S.tm > 0) return;
    if (S.ph === 'domanda') { S.ph = 'risposta'; S.tm = 2.6; for (const i of G.ids) { const a = S.an[i], o = G.W.byId[i], g = a && a[0] === S.ok; if (g) S.sc[i] += 60 + Math.round(a[1] * 40 / 15); G.emit({ k: g ? 'bene' : 'male', x: o.cx, y: o.cy }); } }
    else if (S.ph === 'risposta') { S.ph = 'corsa'; S.tm = 3.2; G.emit({ k: 'lancio', all: 1 }); } else if (S.i >= S.n) S.over = true; else this.giro(S, G);
  },
  input(S, id, m) { if (S.ph === 'domanda' && !S.an[id] && m.r >= 0 && m.r < 4) S.an[id] = [m.r, S.tm]; },
  snap: S => ({ e: [], ph: S.ph, i: S.i, n: S.n, d: S.d, o: S.o, ok: S.ph === 'domanda' ? null : S.ok, tm: r1(S.tm), ha: Object.keys(S.an), an: S.ph === 'risposta' ? Object.fromEntries(Object.entries(S.an).map(([k, a]) => [k, a[0]])) : null, hud: `Domanda ${S.i} di ${S.n}` }),
  at(P, f) { let L = 0; const q = P.slice(1).map((p, i) => { const l = hyp(p[0] - P[i][0], p[1] - P[i][1]); L += l; return l; }); let l = clamp(f, 0, 1) * L; for (let i = 0; i < q.length; i++) { if (l <= q[i] || i === q.length - 1) { const k = q[i] ? Math.min(1, l / q[i]) : 0, a = P[i], b = P[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, b[0] - a[0], b[1] - a[1]]; } l -= q[i]; } return P[0]; },
  draw(E) {
    const { c, v } = E, P = E.st.P; c.lineCap = c.lineJoin = 'round'; A.line(c, P, 'rgba(255,255,255,.75)', 92); A.line(c, P, '#b9dbe0', 80); c.setLineDash([16, 22]); A.line(c, P, '#fff', 4); c.setLineDash([]);
    const z = P.at(-1); E.up(z[0], z[1], () => { for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : '#d7263d'; c.fillRect(-45 + i * 18, -18 + j * 18, 18, 18); } A.text(c, 'ARRIVO', 0, -34, 22, A.C.oro); });
    const goal = v.n * 82, max = E.L.p ??= {}; [...E.ids].sort((a, b) => (max[a] || 0) - (max[b] || 0)).forEach((i, k) => { const t = Math.min(1, (v.sc[i] || 0) / goal); max[i] = (max[i] ?? t) + (t - (max[i] ?? t)) * .035; const p = this.at(P, max[i]), l = hyp(p[2], p[3]) || 1, off = (k % 3 - 1) * 18; E.up(p[0] - p[3] / l * off, p[1] + p[2] / l * off, () => A.sleigh(c, 0, Math.sin(E.t * 9 + k) * 1.5, 26, E.P[i], dirToLocal(E.dev, p[2], p[3])[0] < -1 ? -1 : 1)); });
  },
  panel(E) { // pannello DOM
    const v = E.v; if (v.ph === 'corsa') return ''; const mia = v.an ? v.an[E.me] : E.L.q === v.i ? E.L.r : null, esc = E.esc;
    return `<div class="quiz"><p class="q">${esc(v.d)}</p><div class="opz">${v.o.map((o, i) => `<button data-q="${i}" class="${v.ok !== null ? (i === v.ok ? 'ok' : i === mia ? 'no' : 'off') : i === mia ? 'mia' : ''}" ${v.ok !== null || (mia !== null && mia !== undefined) ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div><p class="nota">${v.ok !== null ? (mia === v.ok ? 'Giusto!' : 'Il Grugno ride di te') : `${Math.ceil(v.tm)} s · hanno risposto ${v.ha.length} su ${E.ids.length}`}</p></div>`;
  },
  click(E, el) { const r = +el.dataset.q; if (E.v.ph !== 'domanda' || E.L.q === E.v.i) return; E.L.q = E.v.i; E.L.r = r; E.play('tic'); E.send({ r }); },
};

/* 10. CURLING DI MEZZANOTTE (precisione) */
const curling = {
  id: 'curling', nome: 'Curling di Mezzanotte', cat: 'Precisione', tema: 'ghiaccio',
  desc: 'Tutti tirano insieme. Il centro è uno, gli spintoni sono gratis.', come: 'Trascina il dito all’indietro dalla tua pietra, come una fionda. Quando siete tutti pronti partono insieme. Anelli: 5, 3 e 1 punto; +2 alla pietra più vicina.',
  init(G) {
    const W = G.W, b = W.bb; let t = [b.x + b.w / 2, b.y + b.h / 2]; if (!W.inside(...t)) { const o = W.byId[W.nearDev(...t)]; t = [o.cx, o.cy]; } if (G.ids.length === 1) t = [W.byId[G.ids[0]].cx, W.byId[G.ids[0]].r.y + 160];
    const R = Math.min(170, Math.min(...W.rects.map(r => Math.min(r.w, r.h))) * .42), st = {}; for (const i of G.ids) { const r = W.byId[i].r; let bd = -1; for (const x of [r.x + 90, r.x + r.w / 2, r.x + r.w - 90]) for (const y of [r.y + 100, r.y + r.h / 2, r.y + r.h - 100]) { const d = hyp(x - t[0], y - t[1]) + (x === r.x + r.w / 2 ? 25 : 0); if (d > bd) { bd = d; st[i] = [Math.round(x), Math.round(y)]; } } }
    const S = { i: 0, n: 4, sc: zero(G.ids), t: 0, tg: t, R, st, static: { tg: t.map(Math.round), R: Math.round(R), st } }; return this.giro(S, G);
  },
  giro(S, G) { S.i++; S.aim = {}; S.ph = 'mira'; S.tm = 14; S.b = G.ids.map(i => ({ id: i, x: S.st[i][0], y: S.st[i][1], vx: 0, vy: 0, r: 23, a: 0 })); return S; },
  step(S, dt, G) {
    if (S.ph === 'mira' && G.ids.every(i => S.aim[i])) S.tm = Math.min(S.tm, .5); S.tm -= dt;
    if (S.ph === 'mira' && S.tm <= 0) { S.ph = 'corre'; S.tm = 9; for (const b of S.b) if (S.aim[b.id]) [b.vx, b.vy] = S.aim[b.id]; G.emit({ k: 'lancio', all: 1 }); }
    else if (S.ph === 'corre') {
      for (let q = 0; q < 2; q++) {
        for (const b of S.b) { const v = hyp(b.vx, b.vy); if (!v) continue; const n = Math.max(0, v - 330 * dt / 2); b.vx *= n / v; b.vy *= n / v; b.a += n * dt * .004; const h = moveBall(G.W, b, dt / 2, .75); if (h && h.v > 40) G.emit({ k: 'boing', b: 'botta', x: b.x - h.nx * b.r, y: b.y - h.ny * b.r }); }
        for (let i = 0; i < S.b.length; i++) for (let j = i + 1; j < S.b.length; j++) { const a = S.b[i], b = S.b[j], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy); if (d >= 46 || !d) continue; const nx = dx / d, ny = dy / d, o = (46 - d) / 2, v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o; if (v > 0) { const k = v * .97; a.vx -= k * nx; a.vy -= k * ny; b.vx += k * nx; b.vy += k * ny; if (v > 25) G.emit({ k: 'sasso', b: 'botta', x: a.x + dx / 2, y: a.y + dy / 2 }); } }
      }
      if (S.tm <= 0 || S.b.every(b => !b.vx && !b.vy)) {
        S.ph = 'punti'; S.tm = 3; let bi = null, bd = 1e9; const P = {}; for (const b of S.b) { const d = hyp(b.x - S.tg[0], b.y - S.tg[1]); b.vx = b.vy = 0; if (!S.aim[b.id]) continue; P[b.id] = d < S.R * .34 ? 5 : d < S.R * .67 ? 3 : d < S.R ? 1 : 0; if (d < bd) { bd = d; bi = b.id; } }
        if (bi && G.ids.length > 1) P[bi] += 2; for (const b of S.b) if (P[b.id]) { S.sc[b.id] += P[b.id]; G.emit({ s: '+' + P[b.id], c: G.P[b.id].color, x: b.x, y: b.y - 26, k: 'moneta', b: 'stelle' }); }
      }
    } else if (S.ph === 'punti' && S.tm <= 0) { if (S.i >= S.n) S.over = true; else this.giro(S, G); }
  },
  input(S, id, m) { if (S.ph !== 'mira' || !Array.isArray(m.v)) return; const l = hyp(...m.v); if (!(l > 30)) return; const k = Math.min(1, 1500 / l); S.aim[id] = [m.v[0] * k, m.v[1] * k]; },
  snap: S => ({ e: S.b.map(b => [b.id, r1(b.x), r1(b.y), r2(b.a)]), ph: S.ph, tm: r1(S.tm), si: Object.keys(S.aim), hud: `Tiro ${S.i} di ${S.n}`, i: S.i }),
  draw(E) {
    const { c, v } = E, { tg, R } = E.st; [[R, '#d7263d'], [R * .67, '#fbf3dc'], [R * .34, '#4f8a1f']].forEach(([r, f]) => { c.globalAlpha = .85; A.circ(c, tg[0], tg[1], r, f); c.globalAlpha = 1; }); A.star(c, tg[0], tg[1], 13, A.C.oro, E.t * .4);
    if (E.L.i !== v.i) { E.L.i = v.i; E.L.v = null; } const me = v.e.find(e => e[0] === E.me);
    if (v.ph === 'mira' && me && E.L.v) { const l = hyp(...E.L.v); if (l > 30) A.arrow(c, me[1], me[2], Math.atan2(E.L.v[1], E.L.v[0]), 30 + l * .13, 9, E.P[E.me].color); }
    for (const e of v.e) { A.stone(c, e[1], e[2], 23, E.P[e[0]]); if (v.ph === 'mira' && v.si.includes(e[0])) E.up(e[1], e[2], () => A.text(c, 'Pronto', 0, 38, 17, A.C.verde, { f: A.BODY })); }
  },
  drawLocal(E) { if (E.v.ph === 'mira') cartello(E, E.v.si.includes(E.me) ? 'Pronto! Puoi correggere' : `Mira come una fionda · ${Math.ceil(E.v.tm)}`); },
  down(E, p) { if (E.v?.ph === 'mira') E.L.s = p; }, move(E, p) { if (E.L.s && E.v?.ph === 'mira') E.L.v = [(E.L.s.x - p.x) * 6.5, (E.L.s.y - p.y) * 6.5]; }, up(E) { if (E.L.s && E.L.v && E.v?.ph === 'mira') E.send({ v: E.L.v.map(Math.round) }); E.L.s = null; },
};

export const GIOCHI = [...AZIONE, oracolo, lucine, quiz, curling];
export const G = Object.fromEntries([...GIOCHI.map(g => [g.id, g]), ['prova', prova]]);
