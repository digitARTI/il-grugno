// node test/legami.test.mjs : calibrazione senza tocchi sugli schermi. Da tre telefoni in su due foto, in due la disposizione scelta dal master.
import assert from 'node:assert'; import { Room } from '../js/room.js'; import { makeWorld } from '../js/world.js'; import { lato } from '../js/foto.js';
const net = { send() { }, cast() { }, relays: () => [] };
function T(n = 4) { const r = new Room({ code: 'LEGA', me: 'a', net, local() { }, say() { }, onFinish() { }, onSave() { } }); let t = 1e12; r.now = () => t; r.start = () => { }; const dm = { w: 400, h: 800, ins: { t: 0, b: 0 }, ang: 0 }; for (const id of 'abcd'.slice(0, n)) r.recv(id, { t: 'join', p: { name: id, color: '', av: 0, ...dm } }); r.aCalib();
  return { r, l: i => { const l = r.R.lay[i]; return l && [Math.round(l.x), Math.round(l.y), l.r].join(); } }; }
// foto finta: di ogni telefono si vede il simbolo, un quadrato al centro dello schermo (cx, cy = centro rispetto al master, r = quarti di giro).
// k cambia il punto di vista: le due foto sono scattate da due persone, da due lati diversi del tavolo.
const L = lato(400, 800) / 2, vista = k => (cx, cy, r) => [[-L, -L], [L, -L], [L, L], [-L, L]].map(([u, v]) => { for (let i = 0; i < r; i++) [u, v] = [-v, u]; const X = cx + u, Y = cy + v, w = 1 + X * 1e-4 * k - Y * 5e-5; return [(X * .5 - Y * .1 * k) / w + 700, (X * .1 * k + Y * .5) / w + 600]; }), f = vista(1), g = vista(-1.4);
let x;
// due foto: b fa la prima (vede a, c, d), appoggia il telefono; c fa la seconda (vede a, b, d) e rimette il suo dov'era
{ x = T(); const R = x.r.R; x.r.recv('a', { t: 'fotografo' }); assert(!R.foto, 'il master non fotografa'); x.r.recv('c', { t: 'fotografo', giro: 2 }); assert(!R.foto, 'niente seconda foto senza la prima');
  x.r.recv('b', { t: 'fotografo' }); assert.equal(x.r.R.foto.giro, 1); let n = x.r.R.foto.n; const q1 = { [n.a]: f(0, 0, 0), [n.c]: f(470, 30, 2), [n.d]: f(640, -650, 1) };
  x.r.recv('c', { t: 'foto', q: q1 }); assert(x.r.R.foto, 'conta solo la foto di chi fotografa'); x.r.recv('b', { t: 'foto', q: { [n.a]: q1[n.a] } }); assert.match(x.r.R.foto.err, /c, d/); x.r.recv('b', { t: 'foto', q: q1 }); assert.equal(x.r.R.foto, null);
  assert.deepEqual([x.l('a'), x.l('c'), x.l('d')], ['0,0,0', '470,30,2', '440,-450,1']); assert(!x.r.R.lay.b); assert.equal(x.r.R.f1, 'b'); assert.match(x.r.R.nota, /Prima foto riuscita: 3/); assert.equal(x.r.R.err, ''); console.log('prima foto: tre telefoni a posto, manca solo chi ha fotografato');
  x.r.recv('b', { t: 'fotografo', giro: 2 }); assert(!x.r.R.foto, 'la seconda non la fa chi ha fatto la prima'); x.r.recv('a', { t: 'fotografo', giro: 2 }); assert(!x.r.R.foto);
  x.r.recv('c', { t: 'fotografo', giro: 2 }); assert.equal(x.r.R.foto.giro, 2); n = x.r.R.foto.n; const q2 = { [n.a]: g(0, 0, 0), [n.b]: g(-446, 0, 0), [n.d]: g(640, -650, 1) };
  x.r.recv('c', { t: 'foto', q: { [n.a]: q2[n.a], [n.d]: q2[n.d] } }); assert.match(x.r.R.foto.err, /Non vedo il telefono di b/); x.r.recv('c', { t: 'foto', q: q2 }); assert.equal(x.r.R.foto, null);
  assert.deepEqual([x.l('a'), x.l('b'), x.l('c'), x.l('d')], ['0,0,0', '-446,0,0', '470,30,2', '440,-450,1']); assert.equal(x.r.R.f2, 'c'); assert.match(x.r.R.nota, /Foto riuscite: 4/); assert.equal(x.r.R.err, ''); assert.equal(x.r.R.geo.length, 4); assert.equal(x.r.problema(), '');
  console.log('seconda foto da un altro punto di vista: entra anche il primo fotografo, gli altri non si spostano'); }
// tra una foto e l'altra un telefono è stato spostato: vale dove lo vede la seconda
{ x = T(); x.r.recv('b', { t: 'fotografo' }); let n = x.r.R.foto.n; x.r.recv('b', { t: 'foto', q: { [n.a]: f(0, 0, 0), [n.c]: f(470, 30, 2), [n.d]: f(640, -650, 1) } }); x.r.recv('c', { t: 'fotografo', giro: 2 }); n = x.r.R.foto.n;
  x.r.recv('c', { t: 'foto', q: { [n.a]: g(0, 0, 0), [n.b]: g(-446, 0, 0), [n.d]: g(900, -650, 1) } }); assert.equal(x.l('d'), '700,-450,1'); assert.equal(x.l('c'), '470,30,2'); console.log('telefono spostato tra le due foto: vale la seconda'); }
// un telefono che la prima foto non legge: non può fare la seconda, ma la seconda lo vede
{ x = T(); x.r.recv('b', { t: 'fotografo' }); let n = x.r.R.foto.n; x.r.recv('b', { t: 'foto', q: { [n.a]: f(0, 0, 0), [n.c]: f(470, 30, 2) } }); assert(!x.r.R.lay.d); assert.match(x.r.R.err, /Nella prima foto non si vede d/);
  x.r.recv('d', { t: 'fotografo', giro: 2 }); assert(!x.r.R.foto, 'chi non è a posto non fa la seconda'); x.r.recv('c', { t: 'fotografo', giro: 2 }); n = x.r.R.foto.n; const q = { [n.a]: g(0, 0, 0), [n.b]: g(-446, 0, 0) };
  x.r.recv('c', { t: 'foto', q }); assert(!x.r.R.lay.d); assert.match(x.r.R.err, /In nessuna delle due foto si vede d/); assert.match(x.r.problema(), /Mancano da unire: d/);
  x.r.recv('c', { t: 'fotografo', giro: 2 }); n = x.r.R.foto.n; x.r.recv('c', { t: 'foto', q: { [n.a]: g(0, 0, 0), [n.b]: g(-446, 0, 0), [n.d]: g(640, -650, 1) } }); assert.equal(x.l('d'), '440,-450,1'); assert.equal(x.r.R.err, ''); console.log('telefono non letto: lo dice, e basta una foto che lo veda'); }
// si ricomincia: una nuova prima foto azzera il giro
{ x.r.recv('d', { t: 'fotografo' }); const n = x.r.R.foto.n; x.r.recv('d', { t: 'foto', q: { [n.a]: f(0, 0, 0), [n.b]: f(-446, 0, 0), [n.c]: f(470, 30, 2) } }); assert.equal(x.r.R.f1, 'd'); assert.equal(x.r.R.f2, null); assert(!x.r.R.lay.d); console.log('rifare le foto: si riparte dalla prima'); }
// le foto non riescono: chi fotografa lascia stare, e il master dispone i telefoni a mano
{ x = T(); x.r.recv('b', { t: 'fotografo' }); x.r.recv('b', { t: 'foto', q: {} }); assert.match(x.r.R.foto.err, /nessun simbolo/); x.r.recv('b', { t: 'nofoto', mano: 1 }); assert.equal(x.r.R.foto, null); assert.equal(x.r.R.mano, true); x.r.auto(false); assert.equal(x.r.problema(), ''); x.r.recv('c', { t: 'fotografo' }); assert.equal(x.r.R.mano, false); console.log('foto lasciate stare: disposizione a mano; riprovando si torna ai passi'); }
// in due la foto non serve: il master sceglie affiancati o di fronte
{ x = T(2); x.r.recv('b', { t: 'fotografo' }); assert(!x.r.R.foto); assert(!x.r.R.lay.b); x.r.auto(false); assert.equal(x.l('b'), '446,0,0'); assert.equal(makeWorld(x.r.R.geo).adj.a.length, 1); x.r.auto(true); assert.equal(x.r.R.lay.b.r, 2); assert(x.r.R.lay.b.y < -800); assert.equal(makeWorld(x.r.R.geo).adj.a.length, 1);
  x.r.recv('b', { t: 'gira' }); assert.equal(x.r.R.lay.b.r, 0); assert.equal(makeWorld(x.r.R.geo).adj.a.length, 1); console.log('due telefoni: affiancati o di fronte, senza foto; "è al contrario" lo gira sul posto'); }
// i vecchi messaggi dei tocchi non fanno più niente
{ x = T(2); x.r.recv('b', { t: 'gesto', g: { d: [20, 300, 0], u: [20, 300, 900] } }); x.r.recv('b', { t: 'stacca' }); assert(!x.r.R.lay.b); assert.equal(x.r.R.err, ''); console.log('tocchi sugli schermi: ignorati'); }
// mezzanotte: partecipa chi è già unito; durante il conto non si aggiunge nessuno
{ x = T(4); x.r.setLay({ a: { x: 0, y: 0, r: 0, s: 1 }, b: { x: 446, y: 0, r: 0, s: 1 }, c: { x: 892, y: 0, r: 0, s: 1 } }); const ora = x.r.now(); x.r.mezzanotte(ora + 60000, true); assert.equal(x.r.R.ph, 'mezzanotte'); assert.equal(x.r.R.geo.length, 3); x.r.recv('d', { t: 'fotografo' }); assert(!x.r.R.foto); assert.equal(x.r.R.geo.length, 3); console.log('mezzanotte: il conto parte con chi è unito'); }
// il filmato: a ogni istante un atto solo, e la slitta passa da tutti gli schermi
const F = await import('../js/auguri.js'), W3 = makeWorld(x.r.R.geo), su = new Set(), atti = new Set(); for (let e = 0; e < 60; e += .05) { atti.add(F.atto(W3, e)[0]); for (const i of 'abc') if (F.passa(W3, i, e)) su.add(i); } assert.equal(su.size, 3); assert.equal(atti.size, 3); console.log('filmato: tre atti, la slitta passa da tutti');
