// node test/muri.test.mjs : i muri seguono i telefoni (aggiunti, tolti, girati).
import assert from 'node:assert'; import { makeWorld, attach, moveBall, rect, toWorld } from '../js/world.js'; import { Room } from '../js/room.js';
let R; const net = { send() { }, cast() { }, relays: () => [] }; const room = new Room({ code: 'MURI', me: 'a', net, local: m => { if (m.t === 'R') R = JSON.parse(JSON.stringify(m.R)); }, say() { }, onFinish() { }, onSave() { } });
const entra = (id, w, h) => room.recv(id, { t: 'join', p: { name: id, color: '', av: 0, w, h, ins: { t: 0, b: 0 }, ang: 0 } });
const lungo = (W, x, a, b) => W.segs.filter(s => s.nx && Math.abs(s.x1 - x) < 1).reduce((t, s) => t + Math.max(0, Math.min(s.y2, b) - Math.max(s.y1, a)), 0); // muro sulla verticale x tra a e b
const passa = (W, y) => { const b = { x: 200, y, vx: 600, vy: 0, r: 15 }; let m = 0; for (let i = 0; i < 400; i++) { moveBall(W, b, 1 / 60); m = Math.max(m, b.x); } return m; };
const accanto = () => room.setLay({ ...R.lay, b: { x: 446, y: 100, r: 0, s: 1 } }); // b a destra di a, 100 px più in basso: come lo metterebbe la foto
entra('a', 400, 800); room.aCalib(); let W = makeWorld(R.geo); assert.equal(lungo(W, 400, 0, 800), 800); assert(passa(W, 400) < 400); console.log('1 telefono: muro a destra intero');
entra('b', 400, 600); assert(passa(makeWorld(R.geo), 400) < 400, 'non calibrato = ancora muro'); accanto(); W = makeWorld(R.geo); assert.equal(R.geo.length, 2); assert(passa(W, 400) > 700); assert.equal(Math.round(lungo(W, 400, 0, 800)), 200); assert(passa(W, 40) < 400); console.log('b calibrato accanto: si passa; resta muro solo dove b non arriva (200 px)');
room.seen.b = room.now() - 60000; room.t5 = 0; room.tick(); assert(passa(makeWorld(R.geo), 400) < 400); console.log('b sparisce in calibrazione: muro richiuso');
entra('b', 400, 600); assert(passa(makeWorld(R.geo), 400) > 700); room.aProposta(); room.seen.b = room.now() - 60000; room.t5 = 0; room.tick(); console.log('b sparisce fuori dalla calibrazione:', passa(makeWorld(R.geo), 400) < 400 ? 'muro richiuso' : 'MURO ANCORA APERTO'); entra('b', 400, 600);
const c0 = rect(R.geo.find(d => d.id === 'b') ?? { x: 0, y: 0, r: 0, s: 1, w: 1, h: 1 }); room.recv('b', { t: 'dims', w: 600, h: 400, ins: { t: 0, b: 0 }, ang: 1 }); const L = { ...room.R.lay.b, w: 600, h: 400 }, c1 = rect({ s: 1, ...L });
console.log('b gira il contenuto in orizzontale, telefono fermo:', JSON.stringify([c0, c1].map(r => [r.x, r.y, r.w, r.h].map(Math.round))), JSON.stringify([c0.x, c0.y, c0.w, c0.h].map(Math.round)) === JSON.stringify([c1.x, c1.y, c1.w, c1.h].map(Math.round)) ? 'ok' : 'AREA SBAGLIATA');
import { adatta } from '../js/world.js';
for (const r of [0, 1, 2, 3]) for (const q of [-1, 1, 2]) { const d = { id: 'x', x: 30, y: -90, r, s: 1.05, w: 390, h: 660, ins: { t: 50, b: 90 } }, H = 390, Wd = 800, n = q % 2 ? { w: Wd, h: H, ins: { t: 0, b: 0 } } : { w: 390, h: 800, ins: { t: 0, b: 0 } }, N = adatta(d, n, q), back = adatta(N, { w: d.w, h: d.h, ins: d.ins }, -q); assert(Math.abs(back.x - d.x) < 1e-6 && Math.abs(back.y - d.y) < 1e-6 && back.r === d.r);
  const F = { ...d, h: 800, ins: { t: 0, b: 0 } }, f = rect(adatta(d, F, 0)), g = rect(N); for (const k of 'xywh') assert(Math.abs(f[k] - g[k]) < 1e-6, k); }
console.log('orientamenti e barre del browser: area fisica invariata');
