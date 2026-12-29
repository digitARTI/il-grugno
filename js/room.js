// Il master: tiene il tavolo, i turni di scelta e voto, fa da arbitro nei giochi. Il resto lo fanno i telefoni.
import { makeWorld, matchStrokes, attach, autoLayout, adatta, rect, previsione, disponi, riscrivi, sopra, oltre, hyp } from './world.js';
import { COL } from './art.js';
import { tavolo } from './foto.js';
import { ANTICIPO, CHIUSO } from './auguri.js';
import { G as GAMES } from './giochi-testa.js';
import { VOCI } from './testi.js';
export const PUNTI = [10, 7, 5, 4, 3, 2, 1, 1, 1, 1];
const MAXP = 10;

export class Room {
  constructor({ code, me, net, local, say, saved, onFinish, onSave }) {
    Object.assign(this, { me, net, local, sayFn: say, onFinish, onSave });
    this.R = { code, host: me, ph: 'lobby', players: [], lay: {}, geo: [], prop: {}, vote: {}, opt: [], res: [], hist: [], gi: 0, seq: 0, mezz: true, delay: 100, id: dataLocale() + '-' + code };
    this.usate = []; this.legami = []; this.fissi = []; this.str = []; this.ev = 0; this.seen = {};
    if (saved) { Object.assign(this.R, saved.R, { ph: 'lobby', ripresa: true, geo: [], res: [], foto: null }); this.fissi = saved.fissi || []; this.R.seq += 1000; /* oltre qualunque aggiornamento già visto dai telefoni */ this.usate = saved.usate || []; this.legami = (saved.legami || []).filter(k => k.va); this.R.players.forEach(p => p.on = p.id === me); }
  }
  p(id) { return this.R.players.find(p => p.id === id); }
  // Muri = contorno dei soli telefoni presenti e calibrati. Si ricalcola a ogni cambiamento, tranne a partita in corso.
  bordi() { const R = this.R; if (R.ph === 'calib') return this.calib(); if (R.ph === 'gioco' || R.ph === 'mezzanotte') return; R.geo = this.devs(this.on.filter(p => R.lay[p.id]).map(p => p.id)); }
  schermo(p, m) { // nuove misure: aggiorna l'area occupata senza spostare il telefono
    const n = { w: Math.round(m.w), h: Math.round(m.h), ins: m.ins }, l = this.R.lay[p.id]; if (l && p.w) { const N = adatta({ s: 1, ...l, w: p.w, h: p.h, ins: p.ins }, n, m.ang - (p.ang || 0)); this.R.lay[p.id] = { x: N.x, y: N.y, r: N.r, s: N.s }; this.legami = this.legami.map(k => riscrivi(k, { id: p.id, s: 1, ...l, w: p.w, h: p.h, ins: p.ins }, N)); } Object.assign(p, n, { ang: m.ang });
  }
  get on() { return this.R.players.filter(p => p.on); }
  now() { return Date.now(); }
  others() { return this.on.map(p => p.id).filter(i => i !== this.me); }
  cast(m, fast) { this.net.cast(this.others(), m, fast); this.local(m); }
  push() { const R = this.R; R.seq++; const rel = this.net.relays(this.others()).length; R.delay = rel ? 420 : 100; this.slow = !!rel; this.cast({ t: 'R', R }); }
  save() { this.onSave({ R: this.R, usate: this.usate, legami: this.legami, fissi: this.fissi }); }
  say(k, ...a) { const n = a.map(x => this.p(x)?.name ?? x); this.sayFn(VOCI[k](...n)); }
  phase(ph, sec) { const R = this.R; R.ph = ph; R.T = this.now(); R.t1 = sec ? R.T + sec * 1000 : 0; R.err = ''; R.nota = ''; R.foto = null; this.push(); this.save(); }
  devs(ids) { return ids.map(i => { const p = this.p(i), l = this.R.lay[i]; return { id: i, w: p.w, h: p.h, ins: p.ins, ang: p.ang || 0, s: 1, r: 0, ...l }; }); }

  recv(id, m) {
    if (!m || typeof m !== 'object') return; this.seen[id] = this.now(); let p = this.p(id); const R = this.R;
    if (m.t === 'ping') { this.net.send(id, { t: 'pong', c: m.c, s: this.now(), k: !!p?.on, q: R.seq }, true); return; }
    if (m.t === 'join') {
      const d = m.p || {}, name = String(d.name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12) || 'Anonimo', num = (v, a, b, q) => Number.isFinite(v) ? Math.min(b, Math.max(a, Math.round(v))) : q;
      const isNew = !p; if (isNew) { if (R.players.length >= MAXP) { this.net.send(id, { t: 'pieno' }); return; } p = { id, pts: 0, win: 0 }; R.players.push(p); }
      let col = COL.includes(d.color) ? d.color : COL[0]; if (R.players.some(q => q !== p && q.color === col)) col = COL.find(c => !R.players.some(q => q !== p && q.color === c)) || col;
      Object.assign(p, { name, color: col, av: num(d.av, 0, 7, 0), on: true }); this.schermo(p, { w: num(d.w, 200, 3000, 390), h: num(d.h, 200, 3000, 780), ins: { t: num(d.ins?.t, 0, 140, 0), b: num(d.ins?.b, 0, 140, 0) }, ang: num(d.ang, 0, 3, 0) });
      if (R.foto) this.numeri(); if (isNew && R.ph === 'lobby') this.say('benvenuto', name); this.bordi(); this.push(); this.save(); return;
    }
    if (!p) return; if (m.t === 'rifammi') { this.net.send(id, { t: 'R', R }); return; } if (!p.on) { p.on = true; this.bordi(); this.push(); }
    if (m.t === 'dims') { if ([m.w, m.h].every(v => Number.isFinite(v) && v >= 200 && v < 3000)) { this.schermo(p, { w: m.w, h: m.h, ins: { t: +m.ins?.t || 0, b: +m.ins?.b || 0 }, ang: (m.ang | 0) & 3 }); this.bordi(); this.push(); this.save(); } }
    else if (m.t === 'in') { if (R.ph === 'gioco' && this.S && !this.wait && R.geo.some(d => d.id === id) && m.m && typeof m.m === 'object') this.mod.input(this.S, id, m.m, this.Gx); }
    else if (m.t === 'gesto' && this.unibile) this.gesto(id, m.g);
    else if (m.t === 'fotografo') this.fotografo(id); else if (m.t === 'nofoto') { if (R.foto && (R.foto.chi === id || id === this.me)) this.nofoto(); } else if (m.t === 'foto') this.foto(id, m);
    else if (m.t === 'gira' && R.ph === 'calib' && R.lay[id] && id !== this.me) this.gira(id);
    else if (m.t === 'proponi' && R.ph === 'proposta' && GAMES[m.g]?.nome) { R.prop[id] = m.g; this.push(); if (this.on.every(q => R.prop[q.id])) this.aVoto(); }
    else if (m.t === 'vota' && R.ph === 'voto' && R.opt.includes(m.g) && !this.mio(id, m.g)) { R.vote[id] = m.g; this.push(); if (this.on.every(q => R.vote[q.id])) this.conta(); }
    else if (m.t === 'pronto' && R.ph === 'intro') { if (!R.ok.includes(id)) R.ok.push(id); this.push(); if (this.on.every(q => R.ok.includes(q.id))) this.gioca(); }
  }
  mio(id, g) { const R = this.R; return R.prop[id] === g && Object.entries(R.prop).filter(([, x]) => x === g).length === 1; }
  kick(id) { const R = this.R; if (id === this.me) return; R.players = R.players.filter(p => p.id !== id); delete R.lay[id]; this.legami = this.legami.filter(k => k.a !== id && k.b !== id); this.fissi = this.fissi.filter(i => i !== id); if (R.foto?.chi === id) R.foto = null; delete R.prop[id]; delete R.vote[id]; this.net.send(id, { t: 'fuori' }); this.bordi(); this.push(); this.save(); }

  /* --- calibrazione --- */
  // si possono unire telefoni in calibrazione e anche durante l'attesa della mezzanotte
  get unibile() { return (this.R.ph === 'calib' && !this.R.foto) || (this.R.ph === 'mezzanotte' && this.now() < this.R.mt - CHIUSO); }
  rifai() { if (this.R.ph === 'calib') return this.calib(); this.R.geo = this.devs(this.on.filter(p => this.R.lay[p.id]).map(p => p.id)); }
  calib() {
    const R = this.R; R.lay[this.me] ??= { x: 0, y: 0, r: 0, s: 1 };
    const ids = R.players.filter(p => p.on && R.lay[p.id]).map(p => p.id); R.geo = this.devs(ids); this.start('prova');
  }
  /* con una foto: un ospite fotografa gli altri, che intanto mostrano ciascuno il suo simbolo (numero n) */
  numeri() { const n = this.R.foto.n, u = new Set(Object.values(n)); for (const p of this.R.players) if (n[p.id] === undefined) { let k = 0; while (u.has(k)) k++; n[p.id] = k; u.add(k); } }
  fotografo(id) { const R = this.R; if (R.ph !== 'calib' || id === this.me || this.on.length < 3 || (R.foto && R.foto.chi !== id)) return; this.str = []; this.forse = null; R.err = ''; R.nota = ''; R.foto = { chi: id, n: {}, T: this.now(), k: 0 }; this.numeri(); this.push(); }
  nofoto() { this.R.foto = null; this.push(); }
  foto(id, m) { // m.q = { numero: i 4 spigoli del simbolo nella foto }
    const R = this.R, f = R.foto; if (!f || f.chi !== id || R.ph !== 'calib' || !m.q || typeof m.q !== 'object') return;
    const altri = this.on.filter(p => p.id !== id), T = {}, ok = q => Array.isArray(q) && q.length === 4 && q.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)); for (const p of altri) if (ok(m.q[f.n[p.id]])) T[p.id] = m.q[f.n[p.id]];
    const r = T[this.me] && Object.keys(T).length > 1 ? tavolo(T, Object.fromEntries(altri.map(p => [p.id, { w: p.w, h: p.h }])), this.me) : null, nomi = l => l.map(p => p.name).join(', ');
    if (!r) { const no = altri.filter(p => !T[p.id]); f.k++; f.T = this.now(); f.err = no.length === altri.length ? 'Non vedo nessun simbolo. Avvicinati un po’ e tieni fermo il telefono.' : no.length ? `Non vedo bene: ${nomi(no)}. Rifalla da un’altra angolazione, senza riflessi.` : 'La foto è troppo storta: rifalla più dall’alto.'; this.push(); return; }
    R.foto = null; R.lay = r.lay; this.legami = []; this.fissi = Object.keys(r.lay); this.str = []; this.forse = null; const no = altri.filter(p => !r.lay[p.id]), s = r.storti.map(i => this.p(i)).filter(Boolean);
    R.nota = `Foto riuscita: ${this.fissi.length} telefoni a posto.${s.length ? ` Raddrizzate ${nomi(s)}.` : ''}`; R.err = no.length ? `Nella foto non si vede ${nomi(no)}: strisciate per unirlo, o rifate la foto.` : ''; if (no.length > 1) R.err = R.err.replace('si vede', 'si vedono').replace('unirlo', 'unirli');
    this.calib(); this.push(); this.save(); for (const i of this.fissi) { const c = rect(this.devs([i])[0]); this.emit({ k: 'bene', b: 'stelle', x: c.x + c.w / 2, y: c.y + c.h / 2 }); } this.say('collega');
  }
  aCalib() { this.str = []; this.forse = null; this.say('calibra'); this.calib(); this.phase('calib'); }
  gesto(id, g) {
    const ok = a => Array.isArray(a) && a.every(Number.isFinite); if (!g || !ok(g.d) || !ok(g.u) || !ok(g.dv) || !ok(g.uv)) return; g.id = id; g.p = Array.isArray(g.p) ? g.p.slice(0, 16).filter(ok).map(q => [q[0], q[1]]) : [];
    // l'orologio di un telefono appena uscito dallo standby può essere indietro: il gesto arriva appena il dito si alza
    const n = this.now(), lag = n - g.u[2]; if (lag < -400 || lag > 3000) { g.d[2] += lag - 60; g.u[2] += lag - 60; }
    // il dito che sfiora il bordo arriva a pezzetti: si ricuciono in una traccia sola
    const u = this.str.findLast?.(s => s.id === id) ?? [...this.str].reverse().find(s => s.id === id); if (u && g.d[2] - u.u[2] > -20 && g.d[2] - u.u[2] < 160 && hyp(g.d[0] - u.u[0], g.d[1] - u.u[1]) < 120) { g.d = u.d; g.p = [...u.p, ...g.p].filter((_, i, l) => l.length < 17 || i % 2 === 0); this.str = this.str.filter(s => s !== u); this.visti = (this.visti || []).filter(s => s !== u); }
    // si tengono tutti i tocchi recenti: uno involontario non deve cancellare la metà buona di una strisciata
    const D = this.mappa(); this.str = this.str.filter(s => n - s.u[2] < 6000).slice(-15); let best = null, no = false; const forti = [];
    // se tra i due il dito ha attraversato un altro telefono, non sono confinanti
    const inMezzo = (s, g) => { const [p, q] = s.d[2] < g.d[2] ? [s, g] : [g, s]; return (this.visti || []).some(k => k.id !== s.id && k.id !== id && k.d[2] > p.u[2] - 60 && k.u[2] < q.d[2] + 60 && hyp(k.u[0] - k.d[0], k.u[1] - k.d[1]) >= 25); };
    for (const s of this.str) { if (s.id === id || !D[s.id] || inMezzo(s, g)) continue; const m = matchStrokes(s, g, D); if (!m) continue; if (m.no) { no = true; continue; } if ((m.kind === 'pizzico' && this.R.lay[s.id] && this.R.lay[id]) || (s.usato && (m.debole || m.b === s.id))) continue; if (m.kind === 'striscia' && !m.debole) forti.push(m); m.voto = Math.abs(m.wait || 0) + (m.kind === 'pizzico' ? 500 : 0) + (m.debole ? 1000 : 0); m.tr = { [s.id]: s.p, [id]: g.p }; m.t0 = Math.min(s.u[2], g.u[2]) - 60; m.t1 = Math.max(s.d[2], g.d[2]) + 60; if (!best || m.voto < best.voto) best = m; }
    this.str.push(g); this.visti = (this.visti || []).filter(s => n - s.u[2] < 6000); this.visti.push(g);
    if (forti.length > 1) { this.str = []; this.forse = null; this.R.err = 'Due strisciate insieme: rifatele una alla volta.'; this.push(); return; }
    if (best && !best.debole && best.kind === 'striscia') { g.usato = true; return this.collega(best, best.b === id ? [g] : []); } // strisciata continua: da qui può proseguire
    // casi incerti (dito interrotto, pizzico, gesto storto): si aspetta un attimo, potrebbe arrivare la strisciata vera
    if (best?.ingresso && this.forse?.m?.ingresso && (best.a !== this.forse.m.a || best.b !== this.forse.m.b)) this.forse = { t: n + 900, doppio: true }; // due ingressi per la stessa uscita: non si sceglie a caso
    else if (this.forse?.doppio) { }
    else if (best && (!this.forse?.m || best.voto < this.forse.m.voto)) this.forse = { m: best, t: n + 700 }; else if (no && !this.forse) this.forse = { t: n + 900 };
  }
  mappa() { return Object.fromEntries(this.devs(this.on.map(p => p.id)).map(d => [d.id, d])); }
  dubbio() { const f = this.forse; this.forse = null; if (!this.unibile) return; if (f.m) return this.collega(f.m, this.str); this.R.err = 'Non ho capito la strisciata: parti da metà schermo, passa dritto sul bordo in comune e arriva a metà dell’altro.'; this.push(); }
  // telefoni collegati al master senza passare da b
  senza(b, L) { const s = new Set([this.me, ...this.fissi.filter(i => i !== b)]); for (let ch = true; ch;) { ch = false; for (const k of L) if (k.a !== b && k.b !== b && s.has(k.a) !== s.has(k.b)) { s.add(k.a); s.add(k.b); ch = true; } } return s; }
  sistema() { const E = this.mappa(), l = this.R.lay; for (const i in E) if (!l[i]) delete E[i]; for (const [i, q] of Object.entries(disponi(E, this.legami, this.me, this.fissi))) l[i] = { x: q.x, y: q.y, r: q.r, s: q.s }; }
  gira(id) { // il telefono è al contrario: resta dov'è, e chi dipende da lui gli gira attorno
    const d = this.devs([id])[0], N = adatta(d, {}, 2), s = this.senza(id, this.legami), cap = p => [d.w - p[0], d.h - p[1]], no = v => [-v[0], -v[1]];
    this.legami = this.legami.map(k => { if (k.b === id && s.has(k.a)) return { ...k, pb: cap(k.pb), vb: no(k.vb), gira: (k.gira + 2) % 4 }; if (k.a === id && s.has(k.b)) return { ...k, pa: cap(k.pa), va: no(k.va), gira: (k.gira + 2) % 4 }; return k; });
    this.R.lay[id] = { x: N.x, y: N.y, r: N.r, s: N.s }; if (this.legami.some(k => k.a === id || k.b === id)) this.sistema(); this.calib(); this.push(); this.save();
  }
  collega(m, tieni = []) { // tieni = tocchi da conservare se il collegamento è incerto: la strisciata vera può ancora correggerlo
    const D = this.mappa(), R = this.R; let a = m.a, b = m.b; const la = R.lay[a], lb = R.lay[b]; this.str = tieni; this.forse = null; if (!D[a] || !D[b]) return;
    if (!la && !lb) { R.err = 'Partite da un telefono già collegato (quello con la spunta verde).'; this.push(); return; }
    if (!la || (lb && b === this.me)) [a, b] = [b, a];
    // tra i versi possibili vince quello più dritto che non finisce sopra un telefono già collegato
    const fermi = Object.keys(D).filter(i => i !== b && i !== a && R.lay[i]), prove = m.giri.filter(x => x[1] < m.giri[0][1] + .7).map(([g, voto]) => {
      let k = { ...m, gira: g }, q = attach(D[a], D[b], k); // se nel frattempo il dito ha toccato il telefono che sta lì, quello nuovo va oltre
      for (let i = 0; i < 3; i++) { const c = fermi.find(i => sopra(D[i], q) > .12 && this.visti.some(s => s.id === i && s.d[2] > m.t0 && s.u[2] < m.t1)); if (!c) break; k = oltre(D[c], k.a === a || k.b === a ? D[a] : D[k.a], q, k); q = attach(D[c], D[b], k); }
      const so = fermi.reduce((t, i) => Math.max(t, sopra(D[i], q)), 0), chi = fermi.find(i => sopra(D[i], q) > .3); return { k, q, chi, voto: voto + (so > .12 ? so * 2 : 0) }; }).sort((x, y) => x.voto - y.voto);
    if (prove[0].chi) { R.err = `${this.p(b).name} finirebbe sopra ${this.p(prove[0].chi).name}: collegalo da un altro lato, oppure rifai prima ${this.p(prove[0].chi).name}.`; this.push(); return; }
    m = { ...m, ...prove[0].k }; const n = prove[0].q, altri = this.legami.filter(k => !(k.a === a && k.b === b) && !(k.a === b && k.b === a));
    // se b era già altrove è stato spostato o collegato male: si tengono solo i telefoni che dipendevano da lui
    const v = D[b], ridetto = lb && n.r === v.r && hyp(n.x - v.x, n.y - v.y) < 150, senza = this.senza(b, altri);
    this.legami = [...(lb && !ridetto ? altri.filter(k => !((k.a === b && senza.has(k.b)) || (k.b === b && senza.has(k.a)))) : altri), { a: m.a, b: m.b, pa: m.pa, pb: m.pb, va: m.va, vb: m.vb, la: m.la, lb: m.lb, gira: m.gira }];
    if (ridetto && this.fissi.includes(b)) Object.assign(n, v); else { this.fissi = this.fissi.filter(i => i !== b); R.lay[b] = { x: n.x, y: n.y, r: n.r, s: n.s }; } R.nota = ''; this.sistema(); // chi è già misurato dalla foto resta dov'è
    R.err = ''; this.rifai(); this.push(); this.save(); const c = rect({ ...n, ...R.lay[b] }); this.emit({ k: 'scia', p: previsione(this.mappa(), m, m.tr || {}).map(q => q.map(Math.round)) }); this.emit({ k: 'bene', b: 'stelle', x: c.x + c.w / 2, y: c.y + c.h / 2, all: 1 }); this.say('collega');
  }
  // disposizione a mano: restano validi solo i legami tra telefoni non toccati
  setLay(l) { const u = i => l[i] && this.R.lay[i] && ['x', 'y', 'r', 's'].every(k => Math.abs(l[i][k] - this.R.lay[i][k]) < 1); this.legami = this.legami.filter(k => u(k.a) && u(k.b)); this.fissi = this.fissi.filter(u); this.R.nota = ''; this.R.lay = l; this.calib(); this.push(); this.save(); }
  auto(faccia) { const o = this.on.sort((a, b) => (b.id === this.me) - (a.id === this.me)); this.setLay(Object.fromEntries(autoLayout(o.map(p => ({ id: p.id, w: p.w, h: p.h, ins: p.ins, s: this.R.lay[p.id]?.s || 1 })), faccia).map(d => [d.id, { x: d.x, y: d.y, r: d.r, s: d.s }]))); }
  problema() { const no = this.on.filter(p => !this.R.lay[p.id]); if (no.length) return 'Mancano da collegare: ' + no.map(p => p.name).join(', ') + '.'; if (!makeWorld(this.devs(this.on.map(p => p.id))).connected) return 'Gli schermi non formano un unico tavolo: avvicinateli o ricollegateli.'; return ''; }

  /* --- scelta e voto --- */
  aProposta() { const R = this.R, e = this.problema(); if (e) { if (R.ph !== 'calib') { this.calib(); this.phase('calib'); } R.err = e; this.push(); return; } this.stop(); R.ph = 'proposta'; this.bordi(); R.prop = {}; R.vote = {}; R.opt = []; R.tie = false; this.say('proposta'); this.phase('proposta', 45); }
  aVoto() { const R = this.R; R.opt = [...new Set(Object.values(R.prop))]; if (!R.opt.length) { R.t1 = this.now() + 30000; this.push(); return; } if (R.opt.length === 1) return this.intro(R.opt[0]); this.say('voto'); this.phase('voto', 30); }
  conta() { const R = this.R, n = g => Object.values(R.vote).filter(v => v === g).length, mx = Math.max(...R.opt.map(n)), top = R.opt.filter(g => n(g) === mx); R.tie = top.length > 1; this.intro(top[Math.floor(Math.random() * top.length)]); }
  intro(g) { const R = this.R; R.game = g; R.ok = []; const l = VOCI.via(GAMES[g].nome); this.sayFn(R.tie ? VOCI.sorteggio() + ' ' + l : l); this.phase('intro', 25); }
  gioca() {
    const R = this.R, ids = this.on.filter(p => R.lay[p.id]).map(p => p.id); R.geo = this.devs(ids);
    if (!ids.length || !makeWorld(R.geo).connected) { this.calib(); this.phase('calib'); R.err = 'Gli schermi non sono più tutti vicini: ricollegateli.'; this.push(); return; }
    this.start(R.game); this.wait = this.now() + 3400; R.t0 = this.wait; this.phase('gioco'); this.snap();
  }

  /* --- partita --- */
  start(id) {
    const R = this.R, W = makeWorld(R.geo), P = Object.fromEntries(R.players.map(p => [p.id, p])); this.mod = GAMES[id]; R.gi++; R.gid = id; this.wait = 0; this.acc = 0; this.last = 0;
    this.Gx = { W, ids: W.rects.map(r => r.id), P, rnd: Math.random, now: () => this.now(), emit: e => this.emit(e), say: (k, ...a) => this.say(k, ...a), usate: this.usate };
    this.S = this.mod.init(this.Gx); this.S.t = 0; R.st = this.S.static || null;
  }
  stop() { this.S = null; this.wait = 0; }
  emit(e) { if (e.x !== undefined) { e.x = Math.round(e.x); e.y = Math.round(e.y); } this.cast({ t: 'e', T: this.now(), i: ++this.ev, gi: this.R.gi, ...e }); }
  snap() { const S = this.S; this.cast({ t: 's', T: this.now(), gi: this.R.gi, sc: S.sc, left: S.left > 1e6 ? undefined : S.left && Math.max(0, S.left), ...this.mod.snap(S, this.Gx) }, true); }
  fine() {
    const R = this.R, S = this.S, L = Object.entries(S.sc).map(([id, sc]) => ({ id, sc })).sort((a, b) => b.sc - a.sc); this.stop();
    L.forEach((e, i) => { e.pos = i && L[i - 1].sc === e.sc ? L[i - 1].pos : i + 1; e.pts = PUNTI[e.pos - 1]; const p = this.p(e.id); if (p) { p.pts += e.pts; if (e.pos === 1) p.win++; } });
    R.res = L; R.hist.push({ gioco: GAMES[R.game].nome, ora: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }), classifica: L.map(e => ({ nome: this.p(e.id)?.name || '?', punteggio: e.sc, punti: e.pts })) }); this.onFinish(); return L;
  }
  risultati() { const L = this.fine(); this.R.ph = 'risultati'; this.bordi(); this.phase('risultati'); this.cast({ t: 'e', T: this.now(), i: ++this.ev, k: 'fanfara', all: 1 }); setTimeout(() => L[1]?.pos === 1 ? this.say('pari') : this.say('vince', L[0].id), 1500); }
  mezzanotte(target, prova) { const R = this.R; if (R.ph === 'gioco' && this.S && !this.wait) this.fine(); this.stop(); R.mt = target; R.mprova = !!prova; this.str = []; this.forse = null; R.lay[this.me] ??= { x: 0, y: 0, r: 0, s: 1 }; const ids = this.on.filter(p => R.lay[p.id]).map(p => p.id); R.geo = this.devs(ids); this.auguri = false; this.say('quasi'); this.phase('mezzanotte'); }
  finale() { const w = [...this.R.players].sort((a, b) => b.pts - a.pts)[0]; this.stop(); this.phase('finale'); if (w) this.say('fine', w.id); }
  serata() { const R = this.R; return { id: R.id, data: R.id.slice(0, 10), aggiornato: new Date().toISOString(), giocatori: R.players.map(p => ({ nome: p.name, punti: p.pts, vittorie: p.win })), partite: R.hist }; }

  tick() {
    const n = this.now(), R = this.R; if (this.forse && n >= this.forse.t) this.dubbio(); if (R.foto && n - R.foto.T > 180000) this.nofoto();
    if (n - (this.t5 || 0) > 500) {
      this.t5 = n; this.seen[this.me] = n; let ch = false; for (const p of R.players) if (p.on && n - (this.seen[p.id] || 0) > 9000) { p.on = false; ch = true; } if (ch) { this.bordi(); this.push(); }
      const rel = !!this.net.relays(this.others()).length; if (rel !== !!this.slow) this.push();
      const d = new Date(), mid = +new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); if (R.mezz && d.getMonth() === 11 && d.getDate() === 31 && mid - n < ANTICIPO && R.ph !== 'lobby' && !(R.ph === 'mezzanotte' && !R.mprova)) this.mezzanotte(mid);
      if (R.ph === 'mezzanotte' && !this.auguri && n > R.mt + 1800) { this.auguri = true; this.say('auguri'); }
      if (R.t1 && n > R.t1) { if (R.ph === 'proposta') this.aVoto(); else if (R.ph === 'voto') this.conta(); else if (R.ph === 'intro') this.gioca(); }
    }
    if (!this.S || (R.ph !== 'gioco' && R.ph !== 'calib')) { this.last = 0; return; }
    if (this.wait) { if (n < this.wait) { if (n - (this.ls || 0) > 200) { this.ls = n; this.snap(); } return; } this.wait = 0; this.last = n; }
    const S = this.S, H = 1 / 60; this.acc = Math.min(.12, this.acc + (n - (this.last || n)) / 1000); this.last = n;
    while (this.acc >= H) { this.acc -= H; S.t += H; if (S.left !== undefined) S.left -= H; this.mod.step(S, H, this.Gx); if (S.over || S.left <= 0) { this.snap(); this.risultati(); return; } }
    if (n - (this.ls || 0) >= (this.slow ? 66 : 32)) { this.ls = n; this.snap(); }
  }
}
export function dataLocale(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
