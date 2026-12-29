// node test/disturbi.test.mjs : strisciate vere in mezzo a tocchi involontari, pollici appoggiati e orologi sballati.
import assert from 'node:assert'; import { Room } from '../js/room.js';
const net = { send() { }, cast() { }, relays: () => [] };
function tavolo() {
  const room = new Room({ code: 'DIST', me: 'a', net, local() { }, say() { }, onFinish() { }, onSave() { } }); let t = 1e12; room.now = () => t;
  for (const id of ['a', 'b', 'c']) room.recv(id, { t: 'join', p: { name: id, color: '', av: 0, w: 400, h: 800, ins: { t: 0, b: 0 }, ang: 0 } }); room.aCalib();
  const T0 = t; // eventi = [telefono, da, a, inizio, fine, errore d'orologio]; arrivano all'ospite quando il dito si alza
  return { room, gioca(ev) { const fine = Math.max(...ev.map(e => e[4])) + 2500; const q = [...ev].sort((x, y) => x[4] - y[4]);
    for (let k = 0; k <= fine; k += 16) { t = T0 + k; while (q[0] && q[0][4] <= k) { const [id, p, z, i, f, err = 0, x] = q.shift(), v = [(z[0] - p[0]) / (f - i), (z[1] - p[1]) / (f - i)]; room.recv(id, { t: 'gesto', g: { d: [...p, T0 + i + err], u: [...z, T0 + f + err], dv: v, uv: v, ...(x ? { x: 1 } : {}) } }); } for (const p of ['a', 'b', 'c']) room.seen[p] = t; room.tick(); } } };
}
const A = [200, 300], fA = [398, 300], iB = [2, 300], fB = [220, 300], su = (o = 0, err = 0) => [['a', A, fA, o, o + 300], ['b', iB, fB, o + 330, o + 650, err]];
const casi = {
  'pulita': su(),
  'tocco su un terzo telefono prima': [['c', [180, 300], [182, 300], -100 + 150, 210], ...su(300)],
  'tocco su un terzo telefono durante': [...su(), ['c', [180, 500], [182, 500], 310, 370]],
  'tocco sullo slave durante': [...su(), ['b', [200, 600], [201, 600], 250, 320]],
  'tocco sul master subito dopo': [...su(), ['a', [200, 600], [201, 600], 340, 400]],
  'pollice che tiene fermo il master': [...su(1000), ['a', [30, 700], [32, 702], 0, 1400]],
  'pollice che tiene fermo lo slave': [...su(1000), ['b', [390, 700], [388, 702], 0, 1330]],
  'pollice sullo slave, alzato dopo': [...su(1000), ['b', [390, 700], [388, 702], 0, 2200]],
  'pollici su tutti e due': [...su(1000), ['a', [30, 700], [32, 702], 0, 1330], ['b', [390, 700], [388, 702], 0, 1340]],
  'orologio slave indietro di 40 s': su(0, -40000), 'orologio slave avanti di 5 s': su(0, 5000),
  'metà persa e subito riprovato': [['b', iB, [398, 300], 0, 300], ...su(800)],
  'metà persa e riprovato piano': [['b', iB, [398, 300], 0, 300], ['a', A, fA, 800, 1500], ['b', iB, fB, 1560, 2500]],
  'pagina bloccata per 450 ms a metà gesto': [['a', A, fA, 0, 20], ['b', iB, fB, 470, 500]],
  'il sistema si prende il dito sul bordo dello slave: basta il primo contatto': [['a', A, fA, 0, 300], ['b', iB, [9, 300], 330, 345, 0, 1]],
  'il sistema si prende il dito, e subito dopo un tocco qualsiasi': [['a', A, fA, 0, 300], ['b', iB, [9, 300], 330, 345, 0, 1], ['b', [200, 600], [201, 600], 700, 780]],
  'slave interrotto subito, poi riprovato': [['a', A, fA, 0, 300], ['b', iB, [14, 300], 330, 350], ...su(1500)],
};
let ko = 0; for (const [n, ev] of Object.entries(casi)) { const T = tavolo(); T.gioca(ev); const l = T.room.R.lay.b, ok = l && l.r === 0 && Math.abs(l.x - 446) < 2 && Math.abs(l.y) < 45 && !T.room.R.lay.c && !T.room.R.err; if (!ok) ko++; console.log(ok ? 'ok ' : 'KO ', n, ok ? '' : JSON.stringify([T.room.R.lay, T.room.R.err])); }
{ const T = tavolo(); T.gioca([['a', A, fA, 0, 300], ['b', [200, 300], [200, 600], 330, 600]]); const ok = !T.room.R.lay.b && T.room.R.err; if (!ok) ko++; console.log(ok ? 'ok ' : 'KO ', 'gesto davvero sbagliato: avvisa e non collega'); }
{ const T = tavolo(); T.gioca([['a', A, fA, 0, 300], ['b', iB, [14, 300], 330, 350]]); const ok = !T.room.R.lay.b && T.room.R.err; if (!ok) ko++; console.log(ok ? 'ok ' : 'KO ', 'slave interrotto subito: traccia troppo corta, avvisa invece di indovinare il verso'); }
assert.equal(ko, 0, ko + ' casi falliti');
