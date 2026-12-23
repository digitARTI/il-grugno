// node test/giochi.test.mjs : gioca partite a caso, senza schermo, su tavoli di forma diversa.
import { makeWorld, autoLayout, moveBall, attach, matchStrokes, rect, toWorld, toLocal } from '../js/world.js';
import { GIOCHI, G as ALL } from '../js/giochi-testa.js';
import assert from 'node:assert';
const DIM = [[390, 760], [360, 720], [412, 800], [375, 667], [390, 664], [393, 770], [360, 740], [430, 840]];
const tavolo = (n, f) => autoLayout(Array.from({ length: n }, (_, i) => ({ id: 'p' + i, w: DIM[i % 8][0], h: DIM[i % 8][1], s: n % 2 && i ? [1.12, .9, 1.05][i % 3] : 1 })), f); // con la foto ogni telefono ha la sua grandezza vera
for (const r of [0, 1, 2, 3]) { const d = { x: 50, y: 70, r, s: 1.1, w: 390, h: 760 }, [a, b] = toLocal(d, ...toWorld(d, 33, 44)); assert(Math.abs(a - 33) < 1e-6 && Math.abs(b - 44) < 1e-6); }
// strisciata: B capovolto sopra A, B di lato a destra
{ const A = { id: 'a', x: 0, y: 0, r: 0, s: 1, w: 400, h: 800 }, B = { id: 'b', x: 0, y: 0, r: 0, s: 1, w: 400, h: 800 };
  const up = matchStrokes({ id: 'a', d: [200, 300, 0], u: [200, 4, 200], dv: [0, -1.5], uv: [0, -1.5] }, { id: 'b', d: [100, 5, 240], u: [100, 300, 440], dv: [0, 1.5], uv: [0, 1.5] }, { a: A, b: B });
  const n = attach(A, B, up); assert.equal(n.r, 2); assert.equal(Math.round(n.y), -846); assert.equal(Math.round(toWorld(n, 100, 0)[0]), 200);
  const dx = matchStrokes({ id: 'a', d: [100, 400, 0], u: [397, 400, 200], dv: [1.5, 0], uv: [1.5, 0] }, { id: 'b', d: [4, 300, 240], u: [300, 300, 440], dv: [1.5, 0], uv: [1.5, 0] }, { a: A, b: B }), m = attach(A, B, dx); assert.equal(m.r, 0); assert.equal(Math.round(m.x), 446); assert.equal(Math.round(m.y), 100);
  const pz = matchStrokes({ id: 'a', d: [340, 400, 0], u: [350, 400, 600], dv: [0, 0], uv: [0, 0] }, { id: 'b', d: [40, 380, 60], u: [40, 380, 590], dv: [0, 0], uv: [0, 0] }, { a: A, b: B }), q = attach(A, B, pz); assert.equal(pz.kind, 'pizzico'); assert.equal(Math.round(q.x), 446); assert.equal(Math.round(q.y), 20); }
// una palla non esce mai e visita tutti gli schermi
for (const n of [1, 2, 3, 4, 5, 8]) for (const f of [false, true]) { const W = makeWorld(tavolo(n, f)); assert(W.connected, `scollegato ${n}`); const b = { x: W.rects[0].x + 100, y: W.rects[0].y + 100, vx: 410, vy: 530, r: 20 }, seen = new Set(); for (let i = 0; i < 60 * 240; i++) { moveBall(W, b, 1 / 60); assert(W.inside(b.x, b.y)); seen.add(W.devAt(b.x, b.y)); } seen.delete(null); assert.equal(seen.size, n, `n=${n}: ${[...seen]}`); }
const only = process.argv[2];
for (const g of [...GIOCHI, ALL.prova]) { if (only && g.id !== only) continue; let out = [];
  for (const n of [1, 2, 3, 5, 8]) {
    const W = makeWorld(tavolo(n, n % 2 === 0)), ids = W.rects.map(r => r.id); let T = 1e12, ev = 0, big = 0;
    const X = { W, ids, P: Object.fromEntries(ids.map(i => [i, { id: i, name: i, color: '#ec3a45', av: 0 }])), rnd: Math.random, now: () => T, emit: e => { ev++; assert(e.x === undefined || Number.isFinite(e.x), g.id); }, say() { }, usate: [] };
    const S = g.init(X); S.t = 0; let k = 0; const max = 60 * (g === ALL.prova ? 20 : 300);
    while (!S.over && !(S.left <= 0) && k < max) {
      k++; T += 1000 / 60; S.t += 1 / 60; if (S.left !== undefined) S.left -= 1 / 60; g.step(S, 1 / 60, X);
      if (k % 6 === 0) { const s = g.snap(S, X), j = JSON.stringify(s); big = Math.max(big, j.length); assert(!/null,null|NaN/.test(j)); for (const e of s.e) assert(Number.isFinite(e[1]) && Number.isFinite(e[2]), g.id);
        for (const i of ids) { const a = Math.random() * 7, r = Math.random; const e = s.e[r() * s.e.length | 0]; let m = { pacco: { v: [Math.cos(a) * 900, Math.sin(a) * 900] }, albero: { a }, neve: { on: 1, a }, tetti: { k: r() * 8 | 0 }, serpi: { d: r() * 4 | 0 }, acchiappa: { h: e?.[0] }, oracolo: { x: W.bb.x + r() * W.bb.w, y: W.bb.y + r() * W.bb.h, ok: 1 }, lucine: { b: r() < .9 ? S.q?.[S.pr?.[i]] : 0 }, quiz: { r: r() * 4 | 0 }, curling: { v: [Math.cos(a) * 900 * r(), Math.sin(a) * 900] }, prova: {} }[g.id]; if (g.id !== 'serpi' || r() < .1) g.input(S, i, m, X); } } }
    if (g !== ALL.prova) assert(k < max, g.id + ' non finisce'); for (const v of Object.values(S.sc)) assert(Number.isFinite(v)); out.push(`${n}g ${(k / 60).toFixed(0)}s ${big}B [${Object.values(S.sc)}]`);
  } console.log((g.id || 'prova').padEnd(10), out.join(' | ')); }
