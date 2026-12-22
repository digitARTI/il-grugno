// Giochi d'azione. Ogni gioco ha una parte "arbitro" (init/step/input/snap, solo sul master)
// e una parte "schermo" (draw e tocchi, su ogni telefono).
import * as A from './art.js';
import { clamp, hyp, moveBall, collide, segDist, dirToLocal, toWorld, dirToWorld } from './world.js';
export const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
export const zero = ids => Object.fromEntries(ids.map(i => [i, 0]));
const TAU = Math.PI * 2, adiff = (a, b) => ((a - b + Math.PI) % TAU + TAU) % TAU - Math.PI;
const ball = b => [b.id, r1(b.x), r1(b.y), r2(b.a || 0)];

/* Palla di prova usata durante la calibrazione */
export const prova = {
  init(G) { const n = G.ids.length > 3 ? 2 : 1; return { left: 1e9, sc: {}, b: Array.from({ length: n }, (_, i) => { const [x, y] = G.W.rand(60); return { id: i, x, y, vx: 290, vy: i ? -330 : 330, r: 26, a: 0 }; }) }; },
  step(S, dt, G) { for (const b of S.b) { b.a += dt * 3; const h = moveBall(G.W, b, dt); if (h) G.emit({ k: 'boing', b: 'botta', x: b.x - h.nx * b.r, y: b.y - h.ny * b.r }); } },
  input() { }, snap: S => ({ e: S.b.map(ball) }),
  draw(E) {
    const { c, W } = E, b = W.bb; c.lineWidth = 3;
    c.strokeStyle = 'rgba(155,209,60,.35)'; c.beginPath(); for (let k = -b.h; k < b.w; k += 120) { c.moveTo(b.x + k, b.y); c.lineTo(b.x + k + b.h, b.y + b.h); } c.stroke();
    c.strokeStyle = 'rgba(251,243,220,.3)'; for (let r = 90; r < b.w + b.h; r += 150) { c.beginPath(); c.arc(b.x + b.w / 2, b.y + b.h / 2, r, 0, TAU); c.stroke(); }
    // a ogni passaggio, freccia col nome e il colore del telefono che sta dall'altra parte
    for (const q of W.adj[E.me] || []) {
      const p = E.P[q.id], r = E.d; if (!p) continue; const dx = q.x < r.x ? -1 : q.x > r.x + r.w ? 1 : 0, dy = dx ? 0 : q.y < r.y ? -1 : 1, x = clamp(q.x, r.x, r.x + r.w) - dx * 30, y = clamp(q.y, r.y, r.y + r.h) - dy * 30, k = Math.sin(E.t * 5) * 4, l = dirToLocal(E.dev, dx, dy);
      A.arrow(c, x - dx * (12 - k), y - dy * (12 - k), Math.atan2(dy, dx), 20, 9, p.color); E.up(x, y, () => { if (Math.abs(l[0]) > .5) { c.translate(l[0] * 12, -26); c.rotate(-Math.PI / 2); A.text(c, p.name, 0, 0, 20, p.color, { f: A.BODY, a: 'left' }); } else A.text(c, p.name, 0, l[1] * -40, 21, p.color, { f: A.BODY, a: 'center' }); });
    }
    for (const e of E.v.e) { A.circ(c, e[1], e[2], 34, 'rgba(255,255,255,.18)'); E.up(e[1], e[2], () => A.grugno(c, 0, 0, 24, { t: E.t, rot: e[3] })); }
  },
};

/* 1. PACCO BOMBA */
const pacco = {
  id: 'pacco', nome: 'Pacco Bomba', cat: 'Azione', tema: 'notte',
  desc: 'Un regalo che ticchetta. Fallo scoppiare a casa d’altri.', come: 'Quando il pacco è sul tuo schermo, lancialo via con una strisciata veloce. Se scoppia da te, gli altri fanno punto.',
  init(G) { return this.giro({ n: 6, i: 0, sc: zero(G.ids), b: [], wait: 0, over: false, nid: 0 }, G); },
  giro(S, G) {
    S.i++; S.b = Array.from({ length: G.ids.length > 4 ? 2 : 1 }, () => { const [x, y] = G.W.rand(80), a = G.rnd() * TAU, f = 8 + G.rnd() * 8 - S.i * .5; return { id: ++S.nid, x, y, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, r: 34, f, F: f, tk: 0 }; }); S.cd = {}; return S;
  },
  step(S, dt, G) {
    if (S.wait > 0) { S.wait -= dt; if (S.wait <= 0) { if (S.i >= S.n) S.over = true; else this.giro(S, G); } return; }
    for (const b of [...S.b]) {
      const h = moveBall(G.W, b, dt, .92); if (h && h.v > 60) G.emit({ k: 'boing', b: 'botta', x: b.x - h.nx * b.r, y: b.y - h.ny * b.r });
      const q = Math.exp(-.42 * dt); b.vx *= q; b.vy *= q; b.f -= dt; b.tk -= dt;
      if (b.tk <= 0) { b.tk = clamp(b.f / b.F, .12, .8); G.emit({ k: 'tac', x: b.x, y: b.y }); }
      if (b.f <= 0) {
        const v = G.W.nearDev(b.x, b.y); S.b.splice(S.b.indexOf(b), 1);
        for (const i of G.ids) if (i !== v) S.sc[i]++;
        G.emit({ k: 'boom', b: 'boom', x: b.x, y: b.y, sh: v, all: 1, s: 'BUM!', c: '#ff8f33' }); if (S.i % 2) G.say('boom', v);
      }
    }
    if (!S.b.length) S.wait = 2.2;
  },
  input(S, id, m, G) {
    if (!Array.isArray(m.v) || S.t - (S.cd[id] || -9) < .3) return;
    const r = G.W.byId[id].r, b = S.b.find(b => b.x > r.x - 26 && b.x < r.x + r.w + 26 && b.y > r.y - 26 && b.y < r.y + r.h + 26), l = hyp(...m.v);
    if (!b || !l) return; const s = clamp(l, 380, 1050); b.vx = m.v[0] / l * s; b.vy = m.v[1] / l * s; S.cd[id] = S.t; G.emit({ k: 'lancio', x: b.x, y: b.y });
  },
  snap: S => ({ e: S.b.map(b => [b.id, r1(b.x), r1(b.y), 0, r2(1 - b.f / b.F)]), hud: `Giro ${Math.min(S.i, S.n)} di ${S.n}` }),
  draw(E) {
    for (const e of E.v.e) { const r = E.d; if (e[1] > r.x && e[1] < r.x + r.w && e[2] > r.y && e[2] < r.y + r.h) { E.c.fillStyle = `rgba(215,38,61,${.12 + .14 * Math.sin(E.t * 12)})`; E.c.fillRect(r.x, r.y, r.w, r.h); } }
    for (const e of E.v.e) E.up(e[1], e[2], () => A.bomba(E.c, 0, 0, 34, e[4], E.t));
  },
  down(E, p) { E.L[p.id] = [p]; },
  move(E, p) { const q = E.L[p.id]; if (!q) return; q.push(p); while (q.length > 2 && p.t - q[0].t > 90) q.shift(); if (hyp(p.x - q[0].x, p.y - q[0].y) > 45) { const k = 1000 / Math.max(16, p.t - q[0].t); E.send({ v: [(p.x - q[0].x) * k, (p.y - q[0].y) * k] }); E.L[p.id] = null; } },
};

/* 2. DIFENDI L'ALBERO */
const RS = d => Math.min(d.w, d.h) * .35;
const albero = {
  id: 'albero', nome: 'Difendi l’Albero', cat: 'Arcade', tema: 'ghiaccio',
  desc: 'Pong a tavola: palle di neve ovunque e uno scudo per il tuo albero.', come: 'Trascina il dito attorno all’albero per girare lo scudo. Rispedisci le palle contro gli alberi degli altri: +2 se colpisci, −1 se vieni colpito.',
  init(G) { const S = { left: 75, sc: zero(G.ids), sh: Object.fromEntries(G.ids.map(i => [i, -Math.PI / 2])), b: [], nid: 0, next: 0, max: Math.ceil(G.ids.length / 2) + 2 }; return S; },
  step(S, dt, G) {
    S.next -= dt; if (S.b.length < S.max && S.next <= 0) { const [x, y] = this.libero(G), a = G.rnd() * TAU; S.b.push({ id: ++S.nid, x, y, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, r: 14, by: null }); S.next = 2.5; }
    for (const b of S.b) {
      const v = hyp(b.vx, b.vy), n = Math.ceil(v * dt / 7);
      for (let k = 0; k < n; k++) {
        const h = moveBall(G.W, b, dt / n); if (h) { const a = (G.rnd() - .5) * .16, c = Math.cos(a), s = Math.sin(a); [b.vx, b.vy] = [b.vx * c - b.vy * s, b.vx * s + b.vy * c]; G.emit({ k: 'boing', b: 'botta', x: b.x - h.nx * b.r, y: b.y - h.ny * b.r }); }
        for (const i of G.ids) {
          const o = G.W.byId[i], R = RS(o.r), dx = b.x - o.cx, dy = b.y - o.cy, d = hyp(dx, dy); if (d > R + 24) continue;
          const vr = (b.vx * dx + b.vy * dy) / (d || 1);
          if (vr < 0 && d > R - 14 && d < R + 20 && Math.abs(adiff(Math.atan2(dy, dx), S.sh[i])) < .62) {
            const off = adiff(Math.atan2(dy, dx), S.sh[i]), a = Math.atan2(dy, dx) + off * .7, q = Math.min(hyp(b.vx, b.vy) * 1.06, 560); b.vx = Math.cos(a) * q; b.vy = Math.sin(a) * q; b.by = i;
            G.emit({ k: 'scudo', b: 'neve', x: b.x, y: b.y });
          } else if (d < 34 + b.r) {
            S.sc[i]--; if (b.by && b.by !== i && b.by in S.sc) { S.sc[b.by] += 2; G.emit({ s: '+2', c: G.P[b.by].color, x: o.cx, y: o.cy - 40 }); }
            G.emit({ k: 'splat', b: 'neve', x: b.x, y: b.y, sh: i }); const [x, y] = this.libero(G), a = G.rnd() * TAU; Object.assign(b, { id: ++S.nid, x, y, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, by: null });
          }
        }
      }
    }
  },
  libero(G) { for (let k = 0; k < 40; k++) { const p = G.W.rand(26); if (G.W.rects.every((r, i) => hyp(p[0] - r.x - r.w / 2, p[1] - r.y - r.h / 2) > RS(r) + 30)) return p; } return G.W.rand(26); },
  input(S, id, m) { if (Number.isFinite(m.a)) S.sh[id] = m.a; },
  snap: S => ({ e: S.b.map(b => [b.id, r1(b.x), r1(b.y), 0, b.by]), sh: Object.fromEntries(Object.entries(S.sh).map(([k, v]) => [k, r2(v)])) }),
  draw(E) {
    const { c } = E;
    for (const i of E.ids) {
      const o = E.W.byId[i], R = RS(o.r), a = i === E.me && E.L.a !== undefined ? E.L.a : E.v.sh[i], p = E.P[i];
      A.circ(c, o.cx, o.cy, R, 'rgba(255,255,255,.05)'); E.up(o.cx, o.cy, () => A.tree(c, 0, 4, 38)); c.lineCap = 'round';
      for (const [w, col] of [[20, A.shade(p.color, -.45)], [12, p.color], [4, 'rgba(255,255,255,.7)']]) { c.beginPath(); c.arc(o.cx, o.cy, R, a - .55, a + .55); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
    }
    for (const e of E.v.e) { if (e[4] && E.P[e[4]]) A.circ(c, e[1], e[2], 19, E.P[e[4]].color); A.snowball(c, e[1], e[2], 14); }
  },
  down(E, p) { this.move(E, p); },
  move(E, p) { if (hyp(p.x - E.cx, p.y - E.cy) < 14) return; E.L.a = Math.atan2(p.y - E.cy, p.x - E.cx); if (p.t - (E.L.s || 0) > 28) { E.L.s = p.t; E.send({ a: r2(E.L.a) }, true); } },
  up(E) { if (E.L.a !== undefined) E.send({ a: r2(E.L.a) }); },
};

/* 3. PALLE DI NEVE */
const cannone = (G, i) => { const d = G.W.byId[i].d; return toWorld(d, d.w / 2, d.h - 74); };
const neve = {
  id: 'neve', nome: 'Neve sul Grugno', cat: 'Sparatutto', tema: 'notte',
  desc: 'I Grugni scappano coi regali. Abbattili a palle di neve, anche di sponda.', come: 'Tieni premuto dove vuoi sparare: il cannone tira da solo e le palle passano da un telefono all’altro. Grugno +1, dorato +3, nonna −2. Colpisci un cannone avversario per congelarlo.',
  init(G) { const S = { left: 70, sc: zero(G.ids), g: {}, s: [], t0: [], nid: 0 }; for (const i of G.ids) { const [x, y] = cannone(G, i), u = dirToWorld(G.W.byId[i].d, 0, -1); S.g[i] = { x, y, a: Math.atan2(u[1], u[0]), on: 0, cd: 0, fr: 0 }; } for (let k = 0; k < G.ids.length + 2; k++) this.spawn(S, G); return S; },
  spawn(S, G) { const [x, y] = G.W.rand(50), a = G.rnd() * TAU, q = G.rnd(), k = q < .1 ? 2 : q < .27 ? 1 : 0, v = [105, 75, 200][k]; S.t0.push({ id: 'g' + ++S.nid, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, v, r: 25, k, tw: 1 }); },
  step(S, dt, G) {
    for (const [i, g] of Object.entries(S.g)) {
      g.cd -= dt; g.fr = Math.max(0, g.fr - dt);
      if (g.on && g.cd <= 0 && !g.fr) { g.cd = .34; S.s.push({ id: ++S.nid, x: g.x + Math.cos(g.a) * 40, y: g.y + Math.sin(g.a) * 40, vx: Math.cos(g.a) * 640, vy: Math.sin(g.a) * 640, r: 9, by: i, l: 2.6, n: 0 }); G.emit({ k: 'lancio', x: g.x, y: g.y }); }
    }
    for (const t of S.t0) { t.tw -= dt; if (t.tw < 0) { t.tw = .5 + G.rnd() * 1.4; const a = Math.atan2(t.vy, t.vx) + (G.rnd() - .5) * 1.8; t.vx = Math.cos(a) * t.v; t.vy = Math.sin(a) * t.v; } moveBall(G.W, t, dt); }
    for (const s of S.s) {
      const n = 3; for (let q = 0; q < n && s.l > 0; q++) {
        if (moveBall(G.W, s, dt / n)) { if (++s.n > 2) { s.l = 0; G.emit({ k: 'splat', b: 'neve', x: s.x, y: s.y }); } }
        const t = S.t0.find(t => hyp(t.x - s.x, t.y - s.y) < t.r + s.r + 3);
        if (t) { const p = [1, -2, 3][t.k]; S.sc[s.by] += p; s.l = 0; S.t0.splice(S.t0.indexOf(t), 1); this.spawn(S, G); G.emit({ k: ['puff', 'ahi', 'oro'][t.k], b: 'colpo', x: t.x, y: t.y, s: (p > 0 ? '+' : '−') + Math.abs(p), c: G.P[s.by].color }); break; }
        for (const [i, g] of Object.entries(S.g)) if (i !== s.by && !g.fr && hyp(g.x - s.x, g.y - s.y) < 34) { g.fr = 1.6; s.l = 0; S.sc[s.by]++; G.emit({ k: 'gelo', b: 'neve', x: g.x, y: g.y, s: '+1', c: G.P[s.by].color, sh: i }); break; }
      }
      s.l -= dt;
    }
    S.s = S.s.filter(s => s.l > 0);
  },
  input(S, id, m) { const g = S.g[id]; if (!g) return; g.on = m.on ? 1 : 0; if (Number.isFinite(m.a)) g.a = m.a; },
  snap: S => ({ e: [...S.t0.map(t => [t.id, r1(t.x), r1(t.y), 0, t.k, t.vx > 0 ? 1 : -1]), ...S.s.map(s => [s.id, r1(s.x), r1(s.y), 0, 9])], g: Object.fromEntries(Object.entries(S.g).map(([k, g]) => [k, [r2(g.a), g.fr > 0 ? 1 : 0]])) }),
  draw(E) {
    const { c } = E;
    for (const i of E.ids) {
      const [x, y] = cannone(E, i), [a0, fr] = E.v.g[i], a = i === E.me && E.L.a !== undefined && !fr ? E.L.a : a0, p = E.P[i];
      c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = A.shade(p.color, -.4); c.fillRect(0, -13, 48, 26); c.fillStyle = p.color; c.fillRect(0, -9, 44, 18); c.fillStyle = A.C.crema; c.fillRect(40, -15, 9, 30); c.restore();
      E.up(x, y, () => { A.imp(c, 0, 0, 25, p, { t: E.t, stun: fr }); if (fr) { c.fillStyle = 'rgba(150,225,255,.6)'; c.fillRect(-32, -38, 64, 70); } });
    }
    for (const e of E.v.e) if (e[4] === 9) A.snowball(c, e[1], e[2], 9); else E.up(e[1], e[2], () => e[4] === 1 ? A.nonna(c, 0, 0, 25, { t: E.t + e[1] }) : A.grugno(c, 0, 0, 25, { t: E.t + e[1] * .01, sack: 1, gold: e[4] === 2 }));
  },
  aim(E, p, on) { const [x, y] = cannone(E, E.me); if (hyp(p.x - x, p.y - y) > 10) E.L.a = Math.atan2(p.y - y, p.x - x); E.send({ on, a: r2(E.L.a ?? 0) }, on === 2); },
  down(E, p) { this.aim(E, p, 1); }, move(E, p) { if (p.t - (E.L.s || 0) > 40) { E.L.s = p.t; this.aim(E, p, 2); } }, up(E, p) { this.aim(E, p, 0); },
};

/* 4. LADRI SUI TETTI (piattaforme) */
const tasti = E => { // tasti disegnati secondo le direzioni del tavolo, vicino al giocatore
  const { w, h, dev } = E, L = dirToLocal(dev, -1, 0), U = dirToLocal(dev, 0, -1), a = [82, h - 92], j = [w - 62, h - 92], q = 41;
  return [[1, a[0] + L[0] * q, a[1] + L[1] * q, L], [2, a[0] - L[0] * q, a[1] - L[1] * q, [-L[0], -L[1]]], [4, j[0], j[1], U]];
};
const tetti = {
  id: 'tetti', nome: 'Ladri sui Tetti', cat: 'Piattaforme', tema: 'notte',
  desc: 'Salta da un tetto all’altro, e da un telefono all’altro, a caccia di regali.', come: 'Frecce per correre, salto (anche doppio) per salire sul telefono sopra. Regalo +1, dorato +3. Salta in testa agli altri per rubargliene uno. Occhio al Grugno sulla slitta.',
  init(G) {
    const T = [];
    for (const r of G.W.rects) for (let y = r.y + r.h - 58, k = 0; y > r.y + 40; y -= 112, k++) {
      const n = Math.max(1, Math.round(r.w / 330)), z = r.w / n;
      for (let i = 0; i < n; i++) { const w = 95 + G.rnd() * 55, side = (k + i) % 2 ? .62 : .02; T.push([Math.round(r.x + z * i + clamp(z * (side + G.rnd() * .3), 12, z - w - 12)), Math.round(y - G.rnd() * 14), Math.round(w)]); }
    }
    const S = { left: 80, sc: zero(G.ids), T, p: {}, g: [], nid: 0, l: null }; S.static = { T };
    for (const i of G.ids) { const r = G.W.byId[i].r, q = T.filter(t => t[0] >= r.x && t[0] < r.x + r.w && t[1] > r.y && t[1] < r.y + r.h), t = q[q.length >> 1]; S.p[i] = { x: t[0] + t[2] / 2, y: t[1] - 18, vx: 0, vy: 0, r: 17, k: 0, j: 0, st: 0, inv: 0, dir: 1, gr: 0 }; }
    const [x, y] = G.W.rand(60); S.l = { x, y, vx: 120, vy: 90, r: 28 }; for (let k = 0; k < G.ids.length + 2; k++) this.dono(S, G); return S;
  },
  dono(S, G) { let t; for (let k = 0; k < 30; k++) { t = S.T[G.rnd() * S.T.length | 0]; if (!S.g.some(g => g.t === t)) break; } S.g.push({ id: 'd' + ++S.nid, x: t[0] + t[2] / 2, y: t[1] - 17, t, k: G.rnd() < .14 ? 1 : 0 }); },
  step(S, dt, G) {
    moveBall(G.W, S.l, dt);
    for (const [i, p] of Object.entries(S.p)) {
      p.st = Math.max(0, p.st - dt); p.inv = Math.max(0, p.inv - dt);
      const go = p.st ? 0 : (p.k & 2 ? 1 : 0) - (p.k & 1 ? 1 : 0); if (go) p.dir = go;
      p.vx += clamp(go * 235 - p.vx, -2400 * dt, 2400 * dt); p.vy = Math.min(p.vy + 1700 * dt, 900);
      const y0 = p.y; p.gr = 0;
      const n = Math.ceil(hyp(p.vx, p.vy) * dt / 8) || 1;
      for (let k = 0; k < n; k++) {
        const yb = p.y + p.r; p.x += p.vx * dt / n; p.y += p.vy * dt / n;
        if (p.vy >= 0) for (const t of S.T) if (yb <= t[1] + 1 && p.y + p.r >= t[1] && p.x > t[0] - 8 && p.x < t[0] + t[2] + 8) { p.y = t[1] - p.r; p.vy = 0; p.gr = 1; p.j = 0; }
        const h = collide(G.W, p, 0); if (h && h.ny < -.6) { p.gr = 1; p.j = 0; }
      }
      if (!G.W.inside(p.x, p.y)) moveBall(G.W, p, 0, 0);
      if (!p.gr && p.j === 0) p.j = 1;
      const g = S.g.find(g => hyp(g.x - p.x, g.y - p.y) < 34);
      if (g && !p.st) { const q = g.k ? 3 : 1; S.sc[i] += q; S.g.splice(S.g.indexOf(g), 1); this.dono(S, G); G.emit({ k: g.k ? 'oro' : 'moneta', b: 'stelle', x: g.x, y: g.y, s: '+' + q, c: G.P[i].color }); }
      for (const [o, z] of Object.entries(S.p)) if (o !== i && p.vy > 80 && y0 < z.y - 10 && hyp(p.x - z.x, p.y - z.y) < 35 && !z.inv) {
        p.vy = -560; p.j = 1; z.st = 1; z.inv = 2; if (S.sc[o] > 0) { S.sc[o]--; S.sc[i]++; } G.emit({ k: 'ahi', b: 'stelle', x: z.x, y: z.y, s: 'Rubato!', c: G.P[i].color });
      }
      if (!p.inv && hyp(S.l.x - p.x, S.l.y - p.y) < 44) { p.inv = 2; p.st = .8; p.vy = -420; p.vx = (p.x < S.l.x ? -1 : 1) * 420; if (S.sc[i] > 0) { S.sc[i]--; G.emit({ s: '−1', c: '#9bd13c', x: p.x, y: p.y - 30 }); } G.emit({ k: 'grugno', b: 'colpo', x: p.x, y: p.y, sh: i }); }
    }
  },
  input(S, id, m, G) { const p = S.p[id]; if (!p) return; const k = m.k & 7; if (k & 4 && !(p.k & 4) && !p.st && p.j < 2) { p.vy = p.j ? -660 : -760; p.j++; G.emit({ k: 'salto', x: p.x, y: p.y }); } p.k = k; },
  snap: S => ({ e: [['L', r1(S.l.x), r1(S.l.y), 0, S.l.vx > 0 ? 1 : -1], ...Object.entries(S.p).map(([i, p]) => ['p' + i, r1(p.x), r1(p.y), 0, i, p.dir, p.st ? 1 : 0, p.inv ? 1 : 0, p.gr])], g: S.g.map(g => [g.x, g.y, g.k]) }),
  draw(E) {
    const { c } = E;
    for (const [x, y, w] of E.st.T) { c.fillStyle = '#5a2433'; c.fillRect(x + 6, y + 6, w - 12, 15); c.fillStyle = '#7d3346'; c.fillRect(x, y + 3, w, 10); c.fillStyle = '#f4fbf6'; c.beginPath(); c.moveTo(x - 4, y + 7); c.lineTo(x - 2, y); c.lineTo(x + w + 2, y); c.lineTo(x + w + 4, y + 7); for (let k = 0; k < 6; k++) c.quadraticCurveTo(x + w - (k + .5) * w / 6, y + 7 + (k * 5 % 4 + 2) * 1.8, x + w - (k + 1) * w / 6, y + 7); c.fill(); }
    E.v.g.forEach(([x, y, k], i) => A.gift(c, x, y + Math.sin(E.t * 4 + i) * 2, 15, { gold: k, col: A.COL[(i * 3 + 2) % 7] }));
    for (const e of E.v.e) if (e[0] === 'L') { c.save(); c.translate(e[1], e[2]); c.scale(e[4], 1); A.grugno(c, 0, -5, 25, { t: E.t, sack: 1 }); A.line(c, [[-36, 26], [28, 26], [40, 14]], A.C.oro, 5); c.restore(); }
      else { if (e[4] === E.me) A.poly(c, [[e[1] - 8, e[2] - 48], [e[1] + 8, e[2] - 48], [e[1], e[2] - 38]], '#fff'); A.imp(c, e[1], e[2] + 1, 18, E.P[e[4]], { t: E.t, look: e[5], stun: e[6], alpha: e[7] && Math.sin(E.t * 30) > 0 ? .4 : 1, sq: e[8] ? Math.sin(E.t * 16) * .04 : -.1 }); }
  },
  drawLocal(E) { const { c } = E; for (const [b, x, y, d] of tasti(E)) { const on = (E.L.k || 0) & b; A.circ(c, x, y, b === 4 ? 44 : 37, on ? 'rgba(155,209,60,.75)' : 'rgba(251,243,220,.2)'); c.strokeStyle = 'rgba(251,243,220,.65)'; c.lineWidth = 2.5; c.stroke(); A.arrow(c, x - d[0] * 13, y - d[1] * 13, Math.atan2(d[1], d[0]), 15, 6, '#fff'); } },
  set(E) { let k = 0; for (const b of Object.values(E.L.f || {})) k |= b; if (k !== (E.L.k || 0)) { E.L.k = k; E.send({ k }); } },
  down(E, p) { let b = 0, m = 78; for (const [q, x, y] of tasti(E)) { const d = hyp(p.lx - x, p.ly - y); if (d < m) { m = d; b = q; } } (E.L.f ??= {})[p.id] = b; this.set(E); },
  move(E, p) { if (E.L.f && p.id in E.L.f) this.down(E, p); }, up(E, p) { if (E.L.f) delete E.L.f[p.id]; this.set(E); },
};

/* 5. SERPENTONI DI LUCI */
const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const serpi = {
  id: 'serpi', nome: 'Serpentoni di Luci', cat: 'Riflessi', tema: 'notte',
  desc: 'Snake a tavola: la tua fila di lucine gira su tutti i telefoni.', come: 'Striscia sul tuo telefono per girare. Mangia le caramelle (+1) e taglia la strada agli altri: se sbattono su di te guadagni 3 punti.',
  init(G) { const S = { left: 80, sc: zero(G.ids), n: {}, f: [], nid: 0 }; for (const i of G.ids) this.nasce(S, i, G); for (let k = 0; k < G.ids.length * 2 + 2; k++) this.cibo(S, G); return S; },
  nasce(S, i, G) { const o = G.W.byId[i], d = o.r.w > o.r.h ? 1 : 0; S.n[i] = { x: o.cx, y: o.cy, d, c: [], len: 110, dead: 0, safe: 2, v: 150, q: null, cd: 0 }; },
  cibo(S, G, x, y) { if (x === undefined) [x, y] = G.W.rand(34); S.f.push({ id: ++S.nid, x: Math.round(x), y: Math.round(y), c: G.rnd() * 7 | 0 }); },
  corpo(n) { const P = [[n.x, n.y]]; let l = n.len; for (const q of n.c) { const p = P[P.length - 1], d = hyp(p[0] - q[0], p[1] - q[1]); if (d >= l) break; P.push(q); l -= d; } const p = P[P.length - 1], q = n.c[P.length - 1]; if (q) { const d = hyp(p[0] - q[0], p[1] - q[1]) || 1; P.push([p[0] + (q[0] - p[0]) / d * l, p[1] + (q[1] - p[1]) / d * l]); } else { const v = DIR[n.c.length ? n.d0 : n.d]; P.push([p[0] - v[0] * Math.min(l, n.run || l), p[1] - v[1] * Math.min(l, n.run || l)]); } return P; },
  gira(n, d) { n.c.unshift([n.x, n.y]); n.d = d; n.cd = .07; if (n.c.length > 60) n.c.pop(); },
  step(S, dt, G) {
    const B = {}; for (const i of G.ids) if (!S.n[i].dead) B[i] = this.corpo(S.n[i]);
    for (const i of G.ids) {
      const n = S.n[i]; if (n.dead > 0) { n.dead -= dt; if (n.dead <= 0) this.nasce(S, i, G); continue; }
      if (!n.c.length) { n.d0 = n.d; n.run = (n.run ?? 0) + n.v * dt; } n.safe -= dt; n.cd -= dt;
      if (n.q !== null && n.cd <= 0) { if ((n.q - n.d + 4) % 2) this.gira(n, n.q); n.q = null; }
      let v = DIR[n.d]; const lib = (d, l) => { const v = DIR[d]; return G.W.inside(n.x + v[0] * l, n.y + v[1] * l); };
      if (!lib(n.d, 24)) { const s = [(n.d + 1) % 4, (n.d + 3) % 4], sp = s.map(d => { let l = 24; while (l < 700 && lib(d, l)) l += 20; return l; }); this.gira(n, sp[0] >= sp[1] ? s[0] : s[1]); v = DIR[n.d]; G.emit({ k: 'boing', x: n.x, y: n.y }); }
      n.x += v[0] * n.v * dt; n.y += v[1] * n.v * dt;
      const f = S.f.find(f => hyp(f.x - n.x, f.y - n.y) < 26); if (f) { S.f.splice(S.f.indexOf(f), 1); n.len += 30; S.sc[i]++; G.emit({ k: 'moneta', b: 'stelle', x: f.x, y: f.y }); if (S.f.length < G.ids.length * 2 + 2) this.cibo(S, G); }
      if (n.safe > 0) continue;
      let kill = null;
      for (const [o, P] of Object.entries(B)) { if (S.n[o].safe > 0) continue; let run = 0; for (let k = 0; k < P.length - 1; k++) { const L = hyp(P[k][0] - P[k + 1][0], P[k][1] - P[k + 1][1]); if (o === i && (k < 2 || run < 30)) { run += L; continue; } if (segDist(n.x, n.y, P[k][0], P[k][1], P[k + 1][0], P[k + 1][1]) < 13) { kill = o; break; } } if (kill) break; }
      if (kill) { n.dead = 1.8; if (kill !== i) { S.sc[kill] += 3; G.emit({ s: '+3', c: G.P[kill].color, x: n.x, y: n.y - 20 }); } G.emit({ k: 'ahi', b: 'colpo', x: n.x, y: n.y, sh: i }); for (const p of B[i].slice(0, 5)) if (S.f.length < 40 && G.W.inside(p[0], p[1])) this.cibo(S, G, p[0], p[1]); }
    }
  },
  input(S, id, m) { if (S.n[id] && Number.isInteger(m.d) && m.d >= 0 && m.d < 4) S.n[id].q = m.d; },
  snap(S) { const e = [], s = {}; for (const [i, n] of Object.entries(S.n)) if (!n.dead) { const P = this.corpo(n); e.push(['h' + i, r1(n.x), r1(n.y)], ['t' + i, r1(P.at(-1)[0]), r1(P.at(-1)[1])]); s[i] = [n.safe > 0 ? 1 : 0, n.d, P.slice(1, -1).map(p => [Math.round(p[0]), Math.round(p[1])])]; } return { e, s, f: S.f.map(f => [f.x, f.y, f.c]) }; },
  draw(E) {
    const { c } = E, m = Object.fromEntries(E.v.e.map(e => [e[0], e])); c.lineCap = c.lineJoin = 'round';
    for (const [x, y, k] of E.v.f) { const q = A.COL[k]; A.poly(c, [[x - 17, y - 7], [x - 17, y + 7], [x + 17, y - 7], [x + 17, y + 7]], A.shade(q, .4)); A.circ(c, x, y, 9, q); }
    for (const [i, [safe, , K]] of Object.entries(E.v.s)) {
      const h = m['h' + i], t = m['t' + i], p = E.P[i]; if (!h || !t) continue; const P = [[h[1], h[2]], ...K, [t[1], t[2]]]; c.globalAlpha = safe && Math.sin(E.t * 20) > 0 ? .4 : 1;
      A.line(c, P, A.shade(p.color, -.5), 17); A.line(c, P, A.shade(p.color, -.2), 11); let r = 12, on = 0;
      for (let k = 0; k < P.length - 1; k++) { const L = hyp(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]); while (r < L) { const x = P[k][0] + (P[k + 1][0] - P[k][0]) * r / L, y = P[k][1] + (P[k + 1][1] - P[k][1]) * r / L; A.circ(c, x, y, 5.5, (on++ + (E.t * 6 | 0)) % 3 ? p.color : '#fff'); r += 19; } r -= L; }
      E.up(h[1], h[2], () => A.imp(c, 0, 0, 17, p, { t: E.t })); c.globalAlpha = 1;
    }
  },
  down(E, p) { E.L[p.id] = p; },
  move(E, p) { const q = E.L[p.id]; if (!q) return; const dx = p.x - q.x, dy = p.y - q.y; if (hyp(dx, dy) < 22) return; E.send({ d: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0) }); E.L[p.id] = p; },
};

/* 6. ACCHIAPPA IL GRUGNO */
const acchiappa = {
  id: 'acchiappa', nome: 'Acchiappa il Grugno', cat: 'Prontezza', tema: 'notte',
  desc: 'Salta da un telefono all’altro. Dagli una manata quando passa da te.', come: 'Tocca il Grugno appena arriva sul tuo schermo: +1, dorato +3. Se tocchi la nonna perdi 2 punti.',
  init(G) { const S = { left: 60, sc: zero(G.ids), h: [], nid: 0, vis: zero(G.ids) }; for (let k = 0; k < Math.ceil(G.ids.length * .9) + 1; k++) this.nuovo(S, G, k * .4); return S; },
  meta(S, G, h) { const m = G.ids.filter(i => i !== h.at || G.ids.length === 1).sort((a, b) => S.vis[a] - S.vis[b] + (G.rnd() - .5) * 1.5)[0]; S.vis[m]++; h.at = m; h.a = [h.x, h.y]; h.b = G.W.randIn(m, 62, G.rnd); h.t = 0; h.s = 1; },
  nuovo(S, G, w = 0) { const q = G.rnd(), [x, y] = G.W.rand(60), h = { id: ++S.nid, k: q < .12 ? 2 : q < .4 && S.h.filter(h => h.k === 1).length < Math.max(1, G.ids.length / 3 | 0) ? 1 : 0, x, y, s: 1, w, at: null }; this.meta(S, G, h); h.a = [...h.b]; S.h.push(h); },
  step(S, dt, G) {
    const fast = 1 - S.left / 60;
    for (const h of [...S.h]) { if (h.w > 0) { h.w -= dt; continue; } h.t += dt; if (h.s === 1) { const k = Math.min(1, h.t / .42); h.x = h.a[0] + (h.b[0] - h.a[0]) * k; h.y = h.a[1] + (h.b[1] - h.a[1]) * k; if (k === 1) { h.s = 0; h.t = 0; h.n = (h.n || 0) + 1; G.emit({ k: h.k === 1 ? 'tic' : 'verso', x: h.x, y: h.y }); } } else if (h.t > 1.25 - fast * .6 - (h.k === 2 ? .25 : 0)) { if (h.k === 1 && h.n > 2) { S.h.splice(S.h.indexOf(h), 1); this.nuovo(S, G, .3); } else this.meta(S, G, h); } }
  },
  input(S, id, m, G) { const h = S.h.find(h => h.id === m.h && h.w <= 0); if (!h) return; const r = G.W.byId[id].r; if (h.x < r.x - 90 || h.x > r.x + r.w + 90 || h.y < r.y - 90 || h.y > r.y + r.h + 90) return; const p = [1, -2, 3][h.k]; S.sc[id] += p; S.h.splice(S.h.indexOf(h), 1); this.nuovo(S, G, .35 + G.rnd() * .4); G.emit({ k: ['puff', 'ahi', 'oro'][h.k], b: 'colpo', x: h.x, y: h.y, s: (p > 0 ? '+' : '−') + Math.abs(p), c: G.P[id].color, sh: h.k === 1 ? id : null }); },
  snap: S => ({ e: S.h.filter(h => h.w <= 0).map(h => [h.id, r1(h.x), r1(h.y), 0, h.k, h.s, r2(h.t)]) }),
  draw(E) { const { c } = E; for (const e of E.v.e) { if (e[0] === E.L.hit) continue; const j = e[5] ? 1 + Math.sin(Math.min(1, e[6] / .42) * Math.PI) * .35 : 1 + Math.max(0, .16 - e[6]) * 1.2; A.circ(c, e[1], e[2] + 6, 42 * (2 - j), 'rgba(0,0,0,.25)'); E.up(e[1], e[2], () => e[4] === 1 ? A.nonna(c, 0, 0, 38 * j, { t: E.t }) : A.grugno(c, 0, 0, 38 * j, { t: E.t * 1.5, gold: e[4] === 2 })); } },
  down(E, p) { let b = null, m = 66; for (const e of E.v?.e || []) { const d = hyp(e[1] - p.x, e[2] - p.y); if (d < m && e[0] !== E.L.hit) { m = d; b = e; } } if (b) { E.L.hit = b[0]; E.send({ h: b[0] }); } },
};
export const AZIONE = [pacco, albero, neve, tetti, serpi, acchiappa];
