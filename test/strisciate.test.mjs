// node test/strisciate.test.mjs : dita realistiche che passano da un telefono all'altro, in ogni verso.
import assert from 'node:assert'; import { matchStrokes, attach, rect, toWorld, toLocal, rng, GAP, previsione } from '../js/world.js';
const R = rng(+process.argv[2] || 5), rnd = (a, b) => a + R() * (b - a), N = 6000; let capovolti = 0, storti = 0, persi = 0, fuori = 0, tot = 0, peggio = 0, scie = 0, sciaMax = 0, falsaMin = 1e9; const casi = {};
for (let i = 0; i < N; i++) {
  // disposizione vera: A (master) dritto, B accanto su un lato qualsiasi e girato come capita
  const A = { id: 'a', x: 0, y: 0, r: 0, s: 1, w: rnd(360, 430) | 0, h: rnd(640, 860) | 0 }, B = { id: 'b', x: 0, y: 0, r: R() * 4 | 0, s: 1, w: rnd(360, 430) | 0, h: rnd(640, 860) | 0 }, lato = R() * 4 | 0, ra = rect(A), rb = rect(B);
  if (lato % 2) { B.x = lato === 1 ? ra.w + GAP : -GAP - rb.w; B.y = rnd(-120, 120); } else { B.y = lato === 2 ? ra.h + GAP : -GAP - rb.h; B.x = rnd(-90, 90); }
  const b = rect(B), verso = R() < .5; // da A a B, oppure da B ad A
  const lo = lato % 2 ? Math.max(ra.y, b.y) + 60 : Math.max(ra.x, b.x) + 60, hi = lato % 2 ? Math.min(ra.y + ra.h, b.y + b.h) - 60 : Math.min(ra.x + ra.w, b.x + b.w) - 60, c = rnd(lo, hi), seam = lato === 1 ? ra.w + GAP / 2 : lato === 3 ? -GAP / 2 : lato === 2 ? ra.h + GAP / 2 : -GAP / 2;
  const dir = [[0, -1], [1, 0], [0, 1], [-1, 0]][lato], t = [-dir[1], dir[0]], sk = rnd(-.25, .25), prima = rnd(80, 330), dopo = rnd(80, lato % 2 ? 370 : 600), v = rnd(.25, 3.5), ritardo = rnd(0, 60), dito = rnd(0, 55); // px/ms; dito = raggio di contatto
  const O = lato % 2 ? [seam, c] : [c, seam], pt = s => [O[0] + (dir[0] + t[0] * sk) * s + rnd(-1.5, 1.5), O[1] + (dir[1] + t[1] * sk) * s + rnd(-1.5, 1.5)], err = { a: 0, b: rnd(-60, 60) }, S = { a: [], b: [] }, L = verso ? [-prima, dopo] : [-dopo, prima];
  // sul bordo il tocco resta attivo finché il dito copre ancora lo schermo
  for (let T = 0; T < (prima + dopo) / v; T += 8) { const s = verso ? -prima + T * v : dopo - T * v, p = pt(s); for (const d of [A, B]) { const q = rect(d), x = Math.min(Math.max(p[0], q.x + 1), q.x + q.w - 1), y = Math.min(Math.max(p[1], q.y + 1), q.y + q.h - 1); if (Math.hypot(x - p[0], y - p[1]) < dito + 2) S[d.id].push([...toLocal(d, x, y), 1000 + T + err[d.id]]); } }
  // lo schermo si accorge del dito con un po' di ritardo: se è veloce, il primo punto è già lontano dal bordo
  for (const k of ['a', 'b']) { const t0 = S[k][0]?.[2]; S[k] = S[k].filter(p => p[2] - t0 >= ritardo); }
  if (S.a.length < 3 || S.b.length < 3) continue; tot++;
  const g = id => { const s = S[id], z = s.at(-1), vel = (p, q) => { const d = Math.max(4, q[2] - p[2]); return [(q[0] - p[0]) / d, (q[1] - p[1]) / d]; }, k = (f, m) => { let j = f; while (s[j + m] && Math.abs(s[j][2] - s[f][2]) < 70) j += m; return s[j]; }; return { id, d: s[0], u: [z[0], z[1], z[2] + 8], dv: vel(s[0], k(0, 1)), uv: vel(k(s.length - 1, -1), z) }; };
  const ga = g('a'), gb = g('b'), m = R() < .5 ? matchStrokes(ga, gb, { a: A, b: B }) : matchStrokes(gb, ga, { a: A, b: B }); if (!m || m.no) { persi++; continue; }
  const n = attach(A, { ...B, x: 0, y: 0, r: 0 }, m), dr = (n.r - B.r + 4) % 4; if (dr === 2) { capovolti++; casi[m.kind] = (casi[m.kind] || 0) + 1; } else if (dr) storti++; else { const e = Math.hypot(n.x - B.x, n.y - B.y); peggio = Math.max(peggio, e); if (e > 45) fuori++;
    // la scia accesa deve coincidere col tocco vero sul secondo telefono, e staccarsene se il telefono fosse capovolto
    if (m.kind === 'striscia' && !m.debole) { const tr = { a: S.a, b: S.b }, D = { a: A, b: n }, sec = D[m.b], z = tr[m.b].at(-1), dist = B2 => { const D2 = { a: A, b: B2 }, P = previsione(D2, m, tr).at(-1), q = toWorld(D2[m.b], z[0], z[1]); return Math.hypot(P[0] - q[0], P[1] - q[1]); }, giusta = dist(n); scie++; sciaMax = Math.max(sciaMax, giusta); if (tr.b.length > 2 && Math.hypot(tr.b.at(-1)[0] - tr.b[0][0], tr.b.at(-1)[1] - tr.b[0][1]) > 80) falsaMin = Math.min(falsaMin, dist({ ...n, x: n.x, y: n.y, r: (n.r + 2) % 4 })); } }
}
console.log(`scia: ${scie} verificate, scarto massimo se giusta ${sciaMax.toFixed(0)} px, scarto minimo se capovolto ${falsaMin.toFixed(0)} px`);
const pc = x => (x / tot * 100).toFixed(1) + '%'; console.log(`${tot} strisciate: capovolti ${pc(capovolti)} ${JSON.stringify(casi)}, di traverso ${pc(storti)}, non riconosciute ${pc(persi)}, fuori posto di oltre 45 px ${pc(fuori)}, errore massimo ${peggio.toFixed(0)} px`);
assert(capovolti + storti === 0, 'orientamento sbagliato'); assert(persi / tot < .03); assert(fuori / tot < .02);
