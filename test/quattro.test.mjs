// node test/quattro.test.mjs : tavoli veri (in millimetri) con telefoni diversi e strisciate imprecise. Chi confina con chi deve tornare.
import assert from 'node:assert'; import { makeWorld, rect, rng, toLocal } from '../js/world.js'; import { Room } from '../js/room.js';
const R = rng(+process.argv[3] || 11), rnd = (a, b) => a + R() * (b - a), net = { send() { }, cast() { }, relays: () => [] }, N = +process.argv[2] || 400;
const conta = { tavoli: 0, giusti: 0, falsi: 0, mancanti: 0, versi: 0, sovrapposti: 0, incompleti: 0 }; const esempi = [];
for (let n = 0; n < N; n++) {
  const room = new Room({ code: 'QUAT', me: 'a', net, local() { }, say() { }, onFinish() { }, onSave() { } }); let t = 1e12; room.now = () => t; room.start = () => { }; // la palla di prova qui non serve
  // telefoni veri: larghezza e altezza in mm, px CSS per mm diversi da modello a modello, cornice 2-5 mm
  const F = {}, tipo = ['quadrato', 'fronte', 'fila', 'croce', 'incrocio', 'mulino'][n % 6]; for (const i of 'abcd') { const k = rnd(5.4, 6.5), L = rnd(62, 71), H = L * rnd(1.75, 2.1); F[i] = { k, L, H, r: 0, c: rnd(2, 5) }; }
  const { a, b, c, d } = F, s = () => rnd(0, 4), j = m => rnd(-m, m); a.x = 0; a.y = 0; // y verso il basso
  if (tipo === 'fila') { let x = a.L; for (const q of [b, c, d]) { x += 7 + s(); q.x = x; q.y = j(12); x += q.L; } }
  else if (tipo === 'incrocio' || tipo === 'mulino') { // uno per lato del tavolo, girato verso chi ci siede
    const gi = (q, g) => { q.r = g; if (g % 2) [q.L, q.H] = [q.H, q.L]; }, g = () => 7 + s(); gi(b, 3); gi(c, 2); gi(d, 1);
    if (tipo === 'incrocio') { c.x = j(8); c.y = -g() - c.H; const z = j(8); b.x = Math.max(a.L, c.x + c.L) + g(); b.y = z - b.H / 2; d.x = Math.min(0, c.x) - g() - d.L; d.y = z + j(6) - d.H / 2; }
    else { b.x = a.L + g(); b.y = j(6); d.x = -g() - d.L; d.y = j(6); c.x = j(8); c.y = -g() - c.H; } }
  else if (tipo === 'croce') { b.x = a.L + 7 + s(); b.y = j(12); c.x = j(8); c.y = -7 - s() - c.H; d.x = j(8); d.y = a.H + 7 + s(); }
  else { if (tipo === 'fronte') c.r = d.r = 2; b.x = a.L + 7 + s(); b.y = j(R() < .5 ? 5 : 22); c.x = j(5); c.y = -7 - s() - c.H; d.x = Math.max(c.x + c.L + 7, b.x + j(5)); d.y = Math.min(0, b.y) - 7 - s() - d.H; if (d.y + d.H > b.y - 7) d.y = b.y - 7 - d.H; }
  for (const i of 'abcd') room.recv(i, { t: 'join', p: { name: i, color: '', av: 0, w: (F[i].r % 2 ? F[i].H : F[i].L) * F[i].k, h: (F[i].r % 2 ? F[i].L : F[i].H) * F[i].k, ins: { t: 0, b: 0 }, ang: 0 } }); room.aCalib();
  // confini veri: affacciati per almeno il 45% del lato; tra 20% e 45% vale sia sì sia no
  const ver = {}, forse = new Set(); for (const i of 'abcd') for (const q of 'abcd') if (i < q) { const A = F[i], B = F[q], ox = Math.min(A.x + A.L, B.x + B.L) - Math.max(A.x, B.x), oy = Math.min(A.y + A.H, B.y + B.H) - Math.max(A.y, B.y), f = Math.max(oy / Math.min(A.H, B.H), ox / Math.min(A.L, B.L)); if ((f > .2 && f <= .45) || (f > .45 && Math.min(ox, oy) < -15 && Math.min(ox, oy) > -45)) forse.add(i + q); } // affacciati ma con 1,5-4,5 cm in mezzo: idem
 
  for (const i of 'abcd') for (const q of 'abcd') if (i < q) { const A = F[i], B = F[q], ox = Math.min(A.x + A.L, B.x + B.L) - Math.max(A.x, B.x), oy = Math.min(A.y + A.H, B.y + B.H) - Math.max(A.y, B.y); if (oy > .45 * Math.min(A.H, B.H) && ox > -20) ver[i + q] = A.x < B.x ? 1 : 3; else if (ox > .45 * Math.min(A.L, B.L) && oy > -20) ver[i + q] = A.y < B.y ? 2 : 0; }
  const loc = (q, x, y) => { const w = (q.r % 2 ? q.H : q.L) * q.k, h = (q.r % 2 ? q.L : q.H) * q.k; return toLocal({ x: 0, y: 0, r: q.r, s: 1, w, h }, (x - q.x) * q.k, (y - q.y) * q.k); };
  // dito vero: da un punto qualsiasi di un telefono a un punto qualsiasi dell'altro, un po' curvo; lo sentono tutti i telefoni che attraversa
  const striscia = (i, q) => {
    const A = F[i], B = F[q], P0 = [A.x + A.L * rnd(.25, .75), A.y + A.H * rnd(.2, .8)], P1 = [B.x + B.L * rnd(.25, .75), B.y + B.H * rnd(.2, .8)], ox = Math.min(A.x + A.L, B.x + B.L) - Math.max(A.x, B.x), oy = Math.min(A.y + A.H, B.y + B.H) - Math.max(A.y, B.y);
    // chi collega due telefoni affacciati striscia più o meno dritto; a volte però taglia in diagonale
    if (R() < .7) { if (oy > ox) { const z = rnd(Math.max(A.y, B.y) + 6, Math.min(A.y + A.H, B.y + B.H) - 6); P0[1] = z + j(9); P1[1] = z + j(9); } else if (ox > 12) { const z = rnd(Math.max(A.x, B.x) + 6, Math.min(A.x + A.L, B.x + B.L) - 6); P0[0] = z + j(9); P1[0] = z + j(9); } }
    const l = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]), cu = j(.06) * l, nn = [-(P1[1] - P0[1]) / l, (P1[0] - P0[0]) / l], v = rnd(.15, .5), ev = []; let cor = null; t += 5000;
    for (let m = 0; m <= l; m += 1.5) { const h = m / l, c = cu * 4 * h * (1 - h), x = P0[0] + (P1[0] - P0[0]) * h + nn[0] * c + j(.3), y = P0[1] + (P1[1] - P0[1]) * h + nn[1] * c + j(.3), su = 'abcd'.split('').find(g => x > F[g].x && x < F[g].x + F[g].L && y > F[g].y && y < F[g].y + F[g].H), T = t + m / v; if (cor && cor.g !== su) { ev.push(cor); cor = null; } if (su) (cor ??= { g: su, P: [] }).P.push([...loc(F[su], x, y), T]); }
    if (cor) ev.push(cor); for (const e of ev) { const z = e.P.at(-1), n = Math.ceil(e.P.length / 13); t = z[2]; room.recv(e.g, { t: 'gesto', g: { d: e.P[0], u: z, dv: [0, 0], uv: [0, 0], p: e.P.filter((_, k) => k % n === 0 || k === e.P.length - 1).map(q => q.slice(0, 2)) } }); }
    for (const p of 'abcd') room.seen[p] = t + 1200; t += 1200; room.tick(); };
  const ordine = [...Object.keys(ver), ...forse].flatMap(e => [e, e[1] + e[0]]).sort(() => R() - .5), si = i => i === 'a' || !!room.R.lay[i]; let colpi = 0; while (colpi < 12) { const e = R() < .15 ? [...'abcd'].flatMap(p => [...'abcd'].map(q => p + q)).filter(e => si(e[0]) && !si(e[1])).sort(() => R() - .5)[0] : ordine.find(e => si(e[0]) && !si(e[1])); if (!e) break; colpi++; striscia(e[0], e[1]); } conta.colpi = (conta.colpi || 0) + colpi;
  if (R() < .4) { const e = ordine[0]; striscia(e[0], e[1]); } // qualcuno ripassa su un confine già fatto
  conta.tavoli++; const geo = room.R.geo; if (geo.length < 4) { conta.incompleti++; esempi.push(tipo + ' INCOMPLETO dentro ' + colpi + ' geo ' + geo.map(g => g.id) + ' veri ' + JSON.stringify(ver)); continue; }
  const W = makeWorld(geo), tro = {}; for (const i of 'abcd') for (const v of W.adj[i]) if (i < v.id) { const A = W.byId[i].r, dx = v.x < A.x ? 3 : v.x > A.x + A.w ? 1 : v.y < A.y ? 0 : 2; tro[i + v.id] = dx; }
  const f = Object.keys(tro).filter(e => !(e in ver) && !forse.has(e)).length, m = Object.keys(ver).filter(e => !(e in tro) && !forse.has(e)).length, v = Object.keys(tro).filter(e => e in ver && ver[e] !== tro[e]).length;
  let so = 0; for (const p of geo) for (const q of geo) if (p.id < q.id) { const A = rect(p), B = rect(q); if (Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x) > 5 && Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y) > 5) so = 1; }
  const gi = geo.filter(p => p.r !== F[p.id].r).length; if (gi) conta.girati = (conta.girati || 0) + 1;
  if (f) conta.falsi++; if (m) conta.mancanti++; if (v) conta.versi++; conta.sovrapposti += so; if (!f && !m && !v && !so && !gi) conta.giusti++; else if (esempi.length < 12) esempi.push(tipo + ' veri ' + JSON.stringify(ver) + ' trovati ' + JSON.stringify(tro) + (so ? ' SOVRAPPOSTI' : '') + (gi ? ' GIRATI ' + geo.map(p => p.id + p.r) + ' ' + room.legami.map(k => `${k.a}>${k.b} g${k.gira} lunghi ${k.la | 0},${k.lb | 0} va ${k.va.map(x => x.toFixed(2))} vb ${k.vb.map(x => x.toFixed(2))}`).join(' ; ') : ''));
}
console.log(JSON.stringify(conta)); if (process.argv.includes('-v')) console.log(esempi.join('\n'));
assert(conta.giusti / conta.tavoli > .97, 'confini sbagliati');
