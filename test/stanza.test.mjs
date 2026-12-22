// node test/stanza.test.mjs : serata intera con rete finta e orologio finto, fino a mezzanotte.
import assert from 'node:assert';
let T = +new Date(2026, 11, 31, 23, 30, 0); const RD = Date; globalThis.Date = class extends RD { constructor(...a) { a.length ? super(...a) : super(T); } static now() { return T; } };
const { Room } = await import('../js/room.js'); const { makeWorld } = await import('../js/world.js');
const out = [], detto = [], saves = []; let R; const net = { send: (i, m) => out.push([i, m]), cast: () => { }, relays: () => [] };
const room = new Room({ code: 'TEST', me: 'h', net, local: m => { if (m.t === 'R') R = JSON.parse(JSON.stringify(m.R)); }, say: s => { assert(!/undefined|null|NaN/.test(s), s); detto.push(s); }, onFinish: () => saves.push(room.serata()), onSave() { } });
const ids = ['h', 'a', 'b', 'c'], vai = s => { for (let i = 0; i < s * 60; i++) { T += 1000 / 60; if (i % 60 === 0) ids.forEach(i => room.recv(i, { t: 'ping', c: 0 })); room.tick(); } };
ids.forEach((i, k) => room.recv(i, { t: 'join', p: { name: ['Anna', '<img src=x>', 'B', ''][k], color: '#ec3a45', av: k, w: 390, h: 760, ins: { t: 0, b: 0 } } }));
assert.equal(new Set(R.players.map(p => p.color)).size, 4); assert(!R.players[1].name.includes('<')); assert.equal(R.players[3].name, 'Anonimo');
room.aProposta(); assert.equal(R.ph, 'calib'); assert(R.err.includes('Mancano')); room.auto(true); assert(makeWorld(R.geo).connected); room.aProposta(); assert.equal(R.ph, 'proposta');
for (const m of [null, 5, {}, { t: 'proponi', g: '__proto__' }, { t: 'proponi', g: 'prova' }, { t: 'vota', g: 'x' }, { t: 'gesto', g: { d: ['x'] } }, { t: 'in', m: null }]) room.recv('a', m); assert.deepEqual(R.prop, {});
ids.forEach((i, k) => room.recv(i, { t: 'proponi', g: ['quiz', 'neve', 'neve', 'pacco'][k] })); assert.equal(R.ph, 'voto'); room.recv('h', { t: 'vota', g: 'quiz' }); assert(!R.vote.h); // niente autovoto
room.recv('h', { t: 'vota', g: 'neve' }); room.recv('a', { t: 'vota', g: 'neve' }); room.recv('b', { t: 'vota', g: 'pacco' }); room.recv('c', { t: 'vota', g: 'neve' }); assert.equal(R.ph, 'intro'); assert.equal(R.game, 'neve');
ids.forEach(i => room.recv(i, { t: 'pronto' })); assert.equal(R.ph, 'gioco'); vai(5); for (const m of [{ on: 1, a: 'x' }, { on: 1, a: NaN }, { v: [1] }]) room.recv('a', { t: 'in', m }); room.recv('b', { t: 'in', m: { on: 1, a: 1 } }); vai(72); assert.equal(R.ph, 'risultati'); assert.equal(R.hist.length, 1); assert.equal(saves.length, 1); assert.equal(R.res.length, 4);
// uno sparisce: la scelta va avanti senza di lui
ids.splice(3, 1); vai(12); assert.equal(R.players.find(p => p.id === 'c').on, false); room.aProposta(); assert.equal(R.ph, 'proposta'); ids.forEach(i => room.recv(i, { t: 'proponi', g: 'serpi' })); assert.equal(R.ph, 'intro');
// mezzanotte durante una partita
T = +new RD(2026, 11, 31, 23, 58, 30); ids.forEach(i => room.recv(i, { t: 'pronto' })); vai(20); assert.equal(R.ph, 'gioco'); vai(20); assert.equal(R.ph, 'mezzanotte'); assert.equal(R.mt, +new RD(2027, 0, 1)); assert.equal(R.hist.length, 2); vai(60); assert.equal(R.ph, 'mezzanotte'); assert(detto.some(s => s.includes('Buon anno'))); room.finale(); vai(5); assert.equal(R.ph, 'finale'); room.aProposta(); vai(3); assert.equal(R.ph, 'proposta');
room.kick('a'); assert(!R.players.some(p => p.id === 'a')); console.log('serata ok,', detto.length, 'battute');
// un telefono che ha perso un aggiornamento se ne accorge dal ping e lo richiede; dopo una ricarica del master i numeri ripartono più avanti
out.length = 0; room.recv('b', { t: 'ping', c: 1 }); assert.equal(out.at(-1)[1].q, room.R.seq); room.recv('b', { t: 'rifammi' }); assert.deepEqual([out.at(-1)[0], out.at(-1)[1].t, out.at(-1)[1].R.seq], ['b', 'R', room.R.seq]);
const dopo = new Room({ code: 'TEST', me: 'h', net, local() { }, say() { }, onFinish() { }, onSave() { }, saved: JSON.parse(JSON.stringify({ R: room.R })) }); assert(dopo.R.seq > room.R.seq + 500); console.log('aggiornamenti persi: recuperati');
