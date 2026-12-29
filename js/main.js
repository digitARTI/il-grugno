// Lo schermo di ogni telefono: disegna la sua fetta di tavolo, raccoglie i tocchi, mostra le schede.
import { makeWorld, applyWorld, toWorld, adatta, rect, hyp, clamp, GAP } from './world.js';
import * as A from './art.js';
import * as S from './audio.js';

import { G as GAMES, GIOCHI } from './giochi-testa.js';
import { Room, PUNTI } from './room.js';
import { HostNet, GuestNet } from './net.js';
import { qrSvg } from './qr.js';
import * as GH from './github.js';
import * as F from './auguri.js';
import * as Foto from './foto.js';

const Q = new URLSearchParams(location.search), LOCAL = Q.get('net') === 'local', SLOT = Q.get('slot') || '';
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('grugno' + SLOT + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('grugno' + SLOT + k, JSON.stringify(v)); } catch { } }, del(k) { try { localStorage.removeItem('grugno' + SLOT + k); } catch { } } };
const me = mem.get('id') || (() => { const i = 'p' + Math.random().toString(36).slice(2, 10); mem.set('id', i); return i; })();
const io = mem.get('io', { name: '', color: A.COL[Math.random() * 7 | 0], av: Math.random() * 8 | 0 });
const cv = $('#gioco'), c = cv.getContext('2d'), ui = $('#ui'), hud = $('#hud'), pan = $('#pannello'), modale = $('#modale');
let R = null, room = null, net = null, off = 0, best = 1e9, lastPong = 0, vista = 'casa', W = null, dev = null, bg = null, bgKey = '', snaps = [], evs = [], L = {}, P = {}, giCur = -1, shake = 0, codice = (Q.get('t') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4), errCasa = '';
const now = () => room ? Date.now() : performance.now() + off;

/* ---------- misure dello schermo ---------- */
function margini() { // parti di schermo coperte dal browser: contano come cornice
  const h = Math.max(screen.height, screen.width), w = Math.min(screen.height, screen.width), H = innerHeight > innerWidth ? h : w, d = clamp(H - innerHeight, 0, 230);
  if (LOCAL || d < 12 || !matchMedia('(pointer:coarse)').matches) return { t: 0, b: 0 };
  return /iPhone|iPad/.test(navigator.userAgent) ? { t: Math.min(d, 55), b: Math.min(140, Math.max(0, d - 55)) } : { t: Math.min(140, Math.max(0, d - 20)), b: Math.min(d, 20) };
}
const angolo = () => (LOCAL ? window.angoloFinto || 0 : Math.round((screen.orientation?.angle ?? window.orientation ?? 0) / 90)) & 3; // quarti di giro della pagina rispetto al telefono
const misure = () => ({ w: innerWidth, h: innerHeight, ins: margini(), ang: angolo() });
let rsT; const rimisura = () => { clearTimeout(rsT); rsT = setTimeout(() => { fit(); if (R && document.activeElement?.tagName !== 'INPUT') manda({ t: 'dims', ...misure() }); }, 250); }; addEventListener('resize', rimisura); addEventListener('orientationchange', rimisura); screen.orientation?.addEventListener?.('change', rimisura);
let dpr = 1; function fit() { dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr); mondo(); }

/* ---------- rete ---------- */
const manda = (m, fast) => room ? room.recv(me, m) : net?.send(m, fast);
const NOMI_PH = { lobby: 'attesa', calib: 'tavolo', proposta: 'proposta', voto: 'voto', intro: 'intro', gioco: 'gioco', risultati: 'risultati', mezzanotte: 'mezzanotte', finale: 'finale' };
function profilo() { return { ...io, ...misure() }; }
function entra() { // telefono ospite
  vista = 'attesa'; net?.close(); net = new GuestNet({ code: codice, id: me, local: LOCAL, onMsg: ricevi, onOk: () => { best = 1e9; net.send({ t: 'join', p: profilo() }); ping(); } });
  lastPong = Date.now(); mem.set('tavolo', { code: codice, t: Date.now() }); ripulisci(); disegnaUI();
}
let indietro = 0; // risposte di fila in cui il master risulta a un punto diverso dal nostro
function ping() { net?.send({ t: 'ping', c: performance.now() }, true); }
setInterval(() => { if (!net || room || vista === 'casa') return; ping(); if (Date.now() - lastPong > 8000 && net.ok) { lastPong = Date.now(); net.restart(); avviso('Collegamento perso: ci riprovo'); } }, 1000);
function ospita(salvato) {
  const code = salvato?.R.code || (LOCAL ? codice : Array.from({ length: 4 }, () => 'BCDFGLMNPRSTVZ'[Math.random() * 14 | 0]).join('')); codice = code; vista = 'tavolo'; mem.del('tavolo');
  net?.close(); let r; net = new HostNet({ code, local: LOCAL, onMsg: (id, m) => r?.recv(id, m) });
  room = r = new Room({ code, me, net, local: m => ricevi(JSON.parse(JSON.stringify(m))), say: S.say, saved: salvato, onFinish: autosalva, onSave: s => mem.set('stanza', { ...s, t: Date.now() }) });
  room.recv(me, { t: 'join', p: profilo() }); ripulisci();
}
function ripulisci() { document.activeElement?.blur?.(); const u = new URL(location.href); if (!LOCAL) { u.searchParams.set('t', codice); history.replaceState(null, '', u); if (/Android/.test(navigator.userAgent)) trappola(); } }
/* il gesto "indietro" del sistema (un dito che entra dal bordo) non deve far uscire dal gioco */
function trappola() { try { if (history.state?.grugno !== 1) history.pushState({ grugno: 1 }, ''); } catch { } }
addEventListener('popstate', () => { if (R && !LOCAL && /Android/.test(navigator.userAgent)) trappola(); });
function ricevi(m) {
  if (m.t === 'R') { if (R && !indietro && m.R.id === R.id && m.R.seq < R.seq) return; indietro = 0; const old = R; R = m.R; vista = 'tavolo'; P = Object.fromEntries(R.players.map(p => [p.id, p])); if (old?.gi !== R.gi) { snaps = []; evs = []; L = {}; A.clearFx(); giCur = R.gi; } mondo(); if (old?.ph !== R.ph) cambioFase(old?.ph); disegnaUI(); }
  else if (m.t === 's') { if (m.gi !== giCur || (snaps.length && m.T <= snaps.at(-1).T)) return; snaps.push(m); if (snaps.length > 24) snaps.shift(); }
  else if (m.t === 'e') { evs.push(m); if (evs.length > 120) evs.shift(); }
  else if (m.t === 'pong') { lastPong = Date.now(); const n = performance.now(), rtt = n - m.c; if (R && m.q !== undefined && m.q !== R.seq) { if (++indietro > 1) net.send({ t: 'rifammi' }); } else indietro = 0; /* un aggiornamento si è perso: lo si richiede */ best += 4; const o = m.s + rtt / 2 - n; if (rtt < best || Math.abs(o - off) > (rtt + best) / 2 + 40) { best = rtt; off = o; } /* fuori margine = l'orologio si è fermato in standby */ if (!m.k) net.send({ t: 'join', p: profilo() }); }
  else if (m.t === 'pieno') esci('Il tavolo è pieno: massimo 10 telefoni.'); else if (m.t === 'fuori') esci('Il master ti ha tolto dal tavolo.');
}
function esci(s) { net?.close(); net = null; room = null; R = null; vista = 'casa'; errCasa = s || ''; mem.del('tavolo'); chiudi(); disegnaUI(); }
function cambioFase(old) {
  if (!room) return; const m = { lobby: 'furto', calib: null, proposta: 'deck', voto: 'jingle', intro: null, gioco: null, risultati: 'jingle', finale: 'auld', mezzanotte: null }[R.ph]; if (R.ph === 'gioco') S.music(['oracolo', 'lucine', 'quiz'].includes(R.game) ? 'furto' : 'jingle'); else S.music(m);
}

/* ---------- mondo e fotogrammi ---------- */
function mondo() {
  const solo = { id: me, x: 0, y: 0, r: 0, s: 1, w: innerWidth, h: innerHeight }; let g = R?.geo?.find(d => d.id === me) ? R.geo : [solo];
  const key = JSON.stringify(g); if (mondo.k !== key) { mondo.k = key; W = makeWorld(g); } dev = g.find(d => d.id === me); { const m = misure(); if (dev !== solo && (dev.w !== m.w || dev.h !== m.h || (dev.ang || 0) !== m.ang)) dev = adatta(dev, m, m.ang - (dev.ang || 0)); } // anche a partita in corso la scena resta ferma sul tavolo
  const mod = R && ['gioco', 'calib', 'intro'].includes(R.ph) ? GAMES[R.ph === 'intro' ? R.game : R.gid] : null, tema = mod?.tema || 'notte', k = key + tema + JSON.stringify(dev) + cv.width + 'x' + cv.height; if (k === bgKey) return; bgKey = k;
  bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; const b = bg.getContext('2d'); applyWorld(b, dev, dpr); A.scene(b, W, tema);
}
function vistaAl(t) {
  if (!snaps.length) return null; let i = snaps.length - 1; while (i > 0 && snaps[i].T > t) i--;
  const a = snaps[i], b = snaps[i + 1]; if (!b || a.T > t) return a; const k = clamp((t - a.T) / (b.T - a.T), 0, 1), m = new Map(a.e.map(e => [e[0], e]));
  return { ...b, ph: a.ph, e: b.e.map(e => { const p = m.get(e[0]); if (!p) return e; if (hyp(e[1] - p[1], e[2] - p[2]) > 170) return k < .5 ? p : e; const q = e.slice(); q[1] = p[1] + (e[1] - p[1]) * k; q[2] = p[2] + (e[2] - p[2]) * k; if (typeof e[3] === 'number' && typeof p[3] === 'number') q[3] = p[3] + (e[3] - p[3]) * k; return q; }) };
}
function upright(x, y, f) { c.save(); c.translate(x, y); c.rotate(dev.r * Math.PI / 2); f(); c.restore(); }
function ambiente(t, v) { const o = W.byId[me]; return { c, W, me, dev, d: o.r, cx: o.cx, cy: o.cy, w: dev.w, h: dev.h, ids: W.rects.map(r => r.id), P, L, st: R?.st, now: t, t: t / 1000 % 100000, v, up: upright, esc, play: S.play, send: (m, f) => manda({ t: 'in', m }, f) }; }
const inGioco = () => R && (R.ph === 'gioco' || R.ph === 'calib') && R.geo.some(d => d.id === me) && GAMES[R.gid];

function eventi(t) {
  while (evs.length && evs[0].T <= t) {
    const e = evs.shift(); if (t - e.T > 1500) continue; const r = W.byId[me].r, qui = e.x !== undefined && e.x > r.x - 30 && e.x < r.x + r.w + 30 && e.y > r.y - 30 && e.y < r.y + r.h + 30;
    if (e.k && (qui || e.all)) S.play(e.k, e.a); if (e.x === undefined) continue; if (e.b) A.burst(e.b, e.x, e.y, e.i, t / 1000 % 100000, e.c); if (e.s) A.pop(e.s, e.x, e.y, t / 1000 % 100000, e.c); if (e.sh === me) { shake = 1; navigator.vibrate?.(e.b === 'boom' ? [90, 40, 160] : 45); }
  }
}
let contoT = -1, hudT = '', panT = '';
function frame() {
  requestAnimationFrame(frame); try { disegna(); } catch (e) { if (frame.e !== e.message) { frame.e = e.message; console.error(e); } }
}
function disegna() {
  const tn = now(), t = tn - (R?.delay || 0), ts = t / 1000 % 100000; if (!W) return;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.drawImage(bg, 0, 0); if (R?.ph === 'calib' && R.foto) { hud.hidden = true; pan.innerHTML = panT = ''; c.setTransform(dpr, 0, 0, dpr, 0, 0); if (R.foto.chi !== me) Foto.simbolo(c, R.foto.n[me] ?? 0, innerWidth, innerHeight); return; } shake *= .88; const sx = shake > .03 ? (Math.random() - .5) * 26 * shake * dpr : 0, sy = shake > .03 ? (Math.random() - .5) * 26 * shake * dpr : 0;
  applyWorld(c, dev, dpr); if (sx || sy) { const m = c.getTransform(); m.e += sx; m.f += sy; c.setTransform(m); }
  const mod = inGioco(), v = mod ? vistaAl(t) : null, E = ambiente(t, v); L.E = E;
  if (R?.ph === 'mezzanotte') return mezzanotte(E, t);
  A.snow(c, W, ts, W.byId[me].r, mod ? 45 : 90);
  if (v) { c.save(); mod.draw(E); c.restore(); }
  if (R?.geo.some(d => d.id === me)) A.walls(c, W, ts); eventi(t); A.drawFx(c, ts, upright);
  if (R?.ph === 'finale') A.fireworks(c, W, (tn - R.T) / 1000 + 1, .5);
  c.setTransform(dpr, 0, 0, dpr, 0, 0); let ht = '', pt = '';
  if (R?.ph === 'gioco') {
    if (v && mod) { if (mod.drawLocal) mod.drawLocal(E); const q = Object.entries(v.sc).sort((a, b) => b[1] - a[1]); ht = `<span class="pal" style="background:${P[me]?.color}"></span><span>${v.sc[me] ?? 0}</span><em>${v.hud || Math.ceil(v.left ?? 0) + ' s'}</em>${q.length > 1 && q[0][1] > 0 ? `<span>${esc(P[q[0][0]]?.name || '')} ${q[0][1]}</span>` : ''}`; pt = mod.panel && t > R.t0 ? mod.panel(E) : ''; }
    if (!mod) A.text(c, 'Giochi dal prossimo giro', innerWidth / 2, innerHeight / 2, 28, A.C.crema);
    const k = Math.ceil((R.t0 - t) / 1000); if (k > 0 && k < 4) { const f = 1 - (R.t0 - t) / 1000 % 1; A.text(c, k, innerWidth / 2, innerHeight / 2, 170 - f * 40, A.C.oro); if (contoT !== k) { contoT = k; S.play('bip'); } } else if (contoT > 0) { contoT = -1; S.play('via'); }
  }
  if (vista === 'casa' && !R) A.grugno(c, innerWidth / 2, Math.min(innerHeight * .145, 108), Math.min(innerHeight * .075, 56), { t: ts, look: Math.sin(ts) });
  if (hudT !== ht) { hudT = ht; hud.innerHTML = ht; hud.hidden = !ht; } if (panT !== pt) { panT = pt; pan.innerHTML = pt; }
  const bar = ui.querySelector('.tempo i'); if (bar && R?.t1) bar.style.transform = `scaleX(${clamp((R.t1 - tn) / (R.t1 - R.T), 0, 1)})`;
}
let ultimoSec = 99;
function mezzanotte(E, t) {
  const s = (R.mt - t) / 1000, k = Math.ceil(s), o = { c, W, me, P, t: E.t, s, w: innerWidth, h: innerHeight, err: R.err, solo: !R.geo.some(d => d.id === me), mancano: R.players.filter(p => p.on && !R.geo.some(d => d.id === p.id)).length, anno: new Date(R.mt).getFullYear() + (R.mprova ? 1 : 0), locale: () => c.setTransform(dpr, 0, 0, dpr, 0, 0) };
  hud.hidden = true; pan.innerHTML = panT = '';
  if (s > 0) {
    F.conto(o); if (k !== ultimoSec) { ultimoSec = k; if (k <= 10) { S.play(k <= 3 ? 'bip' : 'tac'); if (k <= 3) navigator.vibrate?.(60); } if (k === 1 && room) S.music(null); }
    applyWorld(c, dev, dpr); eventi(t); A.drawFx(c, E.t, upright);
  } else {
    const e = -s; if (ultimoSec !== 0) { ultimoSec = 0; S.play('fanfara'); S.play('boom'); navigator.vibrate?.([200, 80, 200, 80, 400]); setTimeout(() => room && S.music('auld'), 4500); } if (Math.floor(e * 2.2) !== mezzanotte.b) { mezzanotte.b = Math.floor(e * 2.2); if (Math.random() < .5) S.play('fuoco'); }
    const p = F.passa(W, me, e); if (p && !mezzanotte.p) S.play('oro'); mezzanotte.p = p; F.film(o);
  }
}

/* ---------- tocchi ---------- */
const tocchi = {}; const pt = e => { const [x, y] = toWorld(dev, e.clientX, e.clientY); return { id: e.pointerId, x, y, lx: e.clientX, ly: e.clientY, t: performance.now() }; };
cv.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); addEventListener('gesturestart', e => e.preventDefault()); addEventListener('contextmenu', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
const attivo = () => L.E?.v && R?.ph === 'gioco' && now() > R.t0 && inGioco();
// Sugli schermi si tocca solo per i pulsanti e per giocare: i telefoni non si uniscono con le dita (il dito che entra da un bordo è un gesto di sistema).
addEventListener('pointerdown', e => {
  S.unlock(); veglia(); if (e.target.closest?.('button,input,label,#modale,a')) return;
  const g = attivo(); if (g && e.target === cv) { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { } tocchi[e.pointerId] = 1; g.down?.(L.E, pt(e)); }
});
addEventListener('pointermove', e => {
  if (!tocchi[e.pointerId]) return;
  const g = attivo(); if (g?.move) for (const q of (e.getCoalescedEvents?.().slice(-3) || [])) if (q.clientX || q.clientY) { g.move(L.E, { ...pt(q), id: e.pointerId }); return; } if (g?.move) g.move(L.E, pt(e));
});
const su = e => { if (!tocchi[e.pointerId]) return; delete tocchi[e.pointerId]; const g = attivo(); if (L.E) (g || {}).up?.(L.E, pt(e)); };
addEventListener('pointerup', su); addEventListener('pointercancel', su);

/* ---------- schede ---------- */
const pal = p => `<span class="pal" style="background:${p.color}"></span>`, gente = (l, x = () => '') => `<ul class="gente">${l.map(p => `<li class="${p.on ? '' : 'via'}">${pal(p)}<span>${esc(p.name)}${p.id === R.host ? ' (master)' : ''}</span>${x(p)}</li>`).join('')}</ul>`;
const carta = (g, attr, extra = '', cls = '') => `<button class="gc ${cls}" ${attr}><small>${g.cat}</small><b>${g.nome}</b><i>${g.desc}</i>${extra}</button>`;
const link = () => location.origin + location.pathname + '?t=' + codice;
const classifica = (l, val) => `<ol class="clas">${l.map((e, i) => `<li><span class="n">${e.pos ?? i + 1}</span>${pal(P[e.id] || {})}<span class="sposta">${esc(P[e.id]?.name || '?')}</span>${val(e)}</li>`).join('')}</ol>`;
const serata = () => { const l = [...R.players].sort((a, b) => b.pts - a.pts); return l.map(p => ({ ...p, pos: l.findIndex(q => q.pts === p.pts) + 1 })); };
// i due modi di mettere due telefoni: affiancati, oppure uno di fronte all'altro
const tel = (x, y) => `<rect x="${x}" y="${y}" width="22" height="38" rx="5" fill="none" stroke="currentColor" stroke-width="3"/>`, AFFIANCATI = `<svg viewBox="0 0 64 44" width="64" aria-hidden="true">${tel(8, 3)}${tel(34, 3)}</svg>`, DIFRONTE = `<svg viewBox="0 0 64 88" width="34" aria-hidden="true">${tel(21, 3)}${tel(21, 47)}</svg>`;
const SCHEDE = {
  casa() {
    const st = mem.get('stanza'), riprendi = st && Date.now() - st.t < 20 * 3600e3 && (!codice || codice === st.R.code);
    return `<section class="schermo pieno" style="padding-top:min(25vh,190px)"><div style="text-align:center"><h1>Il Grugno</h1><p class="sotto">Vuole rubarvi il Capodanno. Fermatelo a tavola, coi telefoni vicini.</p></div>
    ${errCasa ? `<p class="err">${esc(errCasa)}</p>` : ''}
    <div class="carta"><div class="riga"><button class="sec cap" data-a="av"><canvas id="av" width="150" height="170"></canvas>Cambia</button><label class="cresce">Come ti chiami?<input type="text" id="nome" maxlength="12" autocomplete="off" value="${esc(io.name)}"></label></div>
    <div class="colori">${A.COL.map((k, i) => `<button data-a="col" data-v="${k}" aria-label="Colore ${i + 1}" class="${k === io.color ? 'si' : ''}" style="background:${k}"></button>`).join('')}</div></div>
    <div class="carta">${codice && riprendi ? `<button data-a="riprendi">Riprendi il tuo tavolo ${codice}</button><button class="sec pic" data-a="altro">Usa un altro codice</button>` : codice ? `<button data-a="entra">Siediti al tavolo ${codice}</button><button class="sec pic" data-a="altro">Usa un altro codice</button>` : `<label>Codice del tavolo<input type="text" id="cod" maxlength="4" autocapitalize="characters" autocomplete="off" placeholder="4 lettere"></label><button data-a="entra">Siediti al tavolo</button>
    <button class="sec" data-a="ospita">Apparecchia un nuovo tavolo</button>${riprendi ? `<button class="sec" data-a="riprendi">Riprendi il tavolo ${esc(st.R.code)}</button>` : ''}`}</div>
    <p class="sotto" style="font-size:14px">Chi apparecchia diventa il master: il suo telefono fa da arbitro e deve restare acceso.</p></section>`;
  },
  attesa: () => `<section class="schermo"><div class="carta" style="text-align:center"><h2>Cerco il tavolo ${codice}…</h2><p>Se ci mette più di qualche secondo, controlla il codice e che il master abbia la pagina aperta.</p><button class="sec" data-a="esci">Annulla</button></div></section>`,
  lobby: () => room ? `<section class="schermo"><div style="text-align:center"><p class="sotto">Inquadrate il codice, oppure scrivete</p><div class="codice">${codice}</div></div><div class="qr">${qrSvg(link())}</div>
    <div class="carta"><h3>${R.players.length === 1 ? 'Per ora ci sei solo tu' : R.players.filter(p => p.on).length + ' a tavola'}</h3>${gente(R.players, p => p.id === me ? '' : `<button class="sec pic" data-a="kick" data-v="${p.id}" aria-label="Togli ${esc(p.name)}">×</button>`)}</div>
    <button data-a="calib">Ci siamo tutti: unite i telefoni</button>${R.ripresa && Object.keys(R.lay).length ? '<button class="sec" data-a="proposta">Telefoni già a posto: si gioca</button>' : ''}<button class="sec" data-a="link">Condividi il link</button></section>`
    : `<section class="schermo"><div class="carta"><h2>Sei a tavola, ${esc(P[me]?.name)}!</h2><p>Quando ci siete tutti, il master vi farà appoggiare i telefoni uno accanto all’altro.</p>${gente(R.players)}</div><div class="carta"><h3>Due cose da fare ora</h3><p>Blocca la rotazione dello schermo e alza il volume.</p>${document.documentElement.requestFullscreen ? '<button data-a="pieno">Vai a schermo intero</button>' : '<p class="sotto">Su iPhone, per lo schermo intero: Condividi, poi “Aggiungi alla schermata Home”.</p>'}</div></section>`,
  calib() {
    const on = R.players.filter(p => p.on), n = on.length, ok = !!R.lay[me], fuori = on.filter(p => !R.lay[p.id]), no = fuori.length, nomi = l => l.map(p => esc(p.name)).join(', '), nome = i => esc(P[i]?.name || '?');
    const foto = n > 2 && !R.mano, passo = k => foto ? `<p class="passo">Passo ${k} di 4</p>` : '', privato = '<p class="sotto" style="font-size:14px">La foto resta su questo telefono: al master arrivano solo le posizioni.</p>';
    if (R.foto?.chi === me) { const due = R.foto.giro === 2; return `<section class="schermo"><div class="carta" style="text-align:center">${passo(due ? 3 : 2)}<h2 style="padding:0">${due ? 'Seconda foto' : 'Prima foto'}</h2>${R.foto.err ? `<p class="err">${esc(R.foto.err)}</p><canvas id="provino" width="${provino?.width || 1}" height="${provino?.height || 1}" style="width:100%;border-radius:12px"></canvas><p class="sotto" style="font-size:14px">In verde i telefoni che ho riconosciuto.</p>` : `<ol class="come">${due ? '<li>Guarda bene dov’è questo telefono: dopo la foto lo rimetti lì.</li>' : ''}<li>Gli altri ${n - 1} telefoni restano fermi sul tavolo: ognuno mostra un disegno diverso.</li><li>Alzati in piedi e inquadrali dall’alto, tutti interi nella foto.</li><li>Niente riflessi di lampade sugli schermi.</li></ol>`}<button data-a="scatta" ${cerco ? 'disabled' : ''}>${cerco ? 'Cerco i telefoni…' : R.foto.err ? 'Rifai la foto' : 'Apri la fotocamera'}</button><button class="sec" data-a="${R.foto.err ? 'amano' : 'nofoto'}">${R.foto.err ? 'Lascia stare le foto' : 'Annulla'}</button>${R.foto.err ? '' : privato}</div></section>`; }
    if (R.foto) return `<section class="schermo basso" style="padding-bottom:14px;align-items:center;pointer-events:none"><p style="color:#222;font-size:16px;font-weight:700;text-align:center">${nome(R.foto.chi)} fa la ${R.foto.giro === 2 ? 'seconda' : 'prima'} foto: lasciate fermo il telefono</p>${room ? '<button class="sec pic" data-a="nofoto" style="pointer-events:auto">Annulla la foto</button>' : ''}</section>`;
    const spunta = `<div class="num" style="color:${P[me]?.color}">✓</div>`, righe = 'Le righe sullo sfondo e le frecce devono continuare da uno schermo all’altro', capo = nome(R.host), rifare = t => `<button class="sec pic" data-a="fotografo" data-v="1">${t}</button>`;
    let corpo, tasti = '';
    if (n < 2) corpo = `${spunta}<h3>A posto</h3><p>Per ora ci sei solo tu.</p>`;
    else if (n === 2) { // in due la foto non serve: il master dice come sono messi, e i telefoni si accostano guardando frecce e righe
      const altro = on.find(p => p.id !== R.host), l = altro && R.lay[altro.id], come = !l ? '' : l.r === 2 ? 'I due telefoni stanno uno di fronte all’altro, testa contro testa.' : l.r === 0 && l.x > 0 ? `Il telefono di ${esc(altro.name)} sta a destra di quello di ${capo}: affiancati per il lato lungo, con i bordi in alto alla stessa altezza.` : '';
      const scelta = `<div class="riga" style="justify-content:center;align-items:stretch"><button class="sec pic due" data-a="fila">${AFFIANCATI}Affiancati</button><button class="sec pic due" data-a="fronte">${DIFRONTE}Di fronte</button></div>`;
      if (no) corpo = room ? `<h3>Come sono messi?</h3><p>Mettete i due telefoni vicini sul tavolo, poi scegli:</p>${scelta}` : `<h3>Telefono sul tavolo</h3><p>Appoggialo vicino a quello di ${capo}, a faccia in su. ${capo} sceglie sul suo come sono messi.</p>`;
      else { corpo = `${spunta}<h3>Tutti a posto</h3><p>${come} ${righe}: se non combaciano, spostate di poco un telefono.</p>${room ? scelta : ''}`; if (!room) tasti = '<button class="sec pic" data-a="gira">È al contrario</button>'; }
    } else if (R.mano) corpo = room ? `<h3>Telefoni a mano</h3><p>Le foto non sono riuscite. Tocca “Sistema a mano” e disponi i rettangoli come i telefoni sul tavolo.</p>` : `${ok ? spunta : ''}<h3>${ok ? 'A posto' : 'Aspetta il master'}</h3><p>Le foto non sono riuscite: ${capo} dispone i telefoni a mano dal suo. ${ok ? righe + '.' : ''}</p>${rifare('Riproviamo con le foto')}`;
    else if (!no) { // tutti a posto: chi ha fatto la seconda foto rimette il suo dov'era
      const due = R.f2 && on.some(p => p.id === R.f2);
      corpo = due && R.f2 === me ? `${passo(4)}<h3>Rimetti il telefono dov’era</h3><p>${righe}: se non combaciano, spostalo di poco finché combaciano.</p>` : `${spunta}${due ? passo(4) : ''}<h3>Tutti a posto</h3><p>${due ? `${nome(R.f2)} rimette il suo telefono dov’era. ` : ''}Le righe sullo sfondo e le frecce continuano da uno schermo all’altro? Allora ci siamo.</p>`;
      if (!room) tasti = rifare('Rifacciamo le foto');
    } else if (!R.f1) corpo = room ? `${passo(1)}<h3>Telefoni sul tavolo</h3><ol class="come"><li>Mettete tutti i telefoni sul tavolo, vicini e a faccia in su. Anche questo.</li><li>Uno di voi tiene in mano il suo e tocca “Faccio io la prima foto”.</li></ol>` : `${passo(1)}<h3>Telefono sul tavolo</h3><p>Appoggialo vicino agli altri, a faccia in su.</p><p>Le foto sono due. La prima la fa uno solo: tiene il suo in mano e tocca qui sotto.</p><button class="pic" data-a="fotografo" data-v="1">Faccio io la prima foto</button>`;
    else if (!R.f2) corpo = passo(3) + (me === R.f1 ? `<h3>Appoggia il telefono</h3><p>Mettilo sul tavolo accanto agli altri, a faccia in su. Poi un altro fa la seconda foto: serve a vedere il tuo.</p>${rifare('Rifaccio la prima foto')}`
      : room ? `<h3>Seconda foto</h3><p>${nome(R.f1)} appoggia il suo telefono sul tavolo. Poi un altro ospite prende il suo e fa la seconda foto. Questo resta qui.</p>`
      : ok ? `<h3>Seconda foto</h3><p>Serve a vedere il telefono di ${nome(R.f1)}. Quando l’ha appoggiato sul tavolo, uno di voi prende il suo, tocca qui sotto e fotografa.</p><button class="pic" data-a="fotografo" data-v="2">Faccio io la seconda foto</button>`
      : `<h3>Lascialo sul tavolo</h3><p>Nella prima foto questo telefono non si leggeva. La seconda foto deve inquadrarlo bene.</p>`);
    else { corpo = `<h3>${no > 1 ? 'Mancano' : 'Manca'} ${nomi(fuori)}</h3><p>${no > 1 ? 'Non si vedono' : 'Non si vede'} in nessuna delle due foto, oppure ${no > 1 ? 'sono arrivati' : 'è arrivato'} dopo. Rifate le foto con tutti i telefoni sul tavolo.</p>`; if (!room) tasti = rifare('Rifacciamo le foto'); }
    if (room) tasti = `<div class="riga" style="justify-content:center"><button class="pic" data-a="proposta">${no ? `${no > 1 ? 'Mancano' : 'Manca'} ${no}` : 'Tutto a posto'}</button><button class="sec pic" data-a="mappa">Sistema a mano</button></div>`;
    return `<section class="schermo calib"><div class="carta">${R.err ? `<p class="err">${esc(R.err)}</p>` : R.nota ? `<p style="color:var(--oro);font-weight:700">${esc(R.nota)}</p>` : ''}${corpo}${tasti}</div></section>`;
  },
  proposta: () => `<section class="schermo pieno"><h2>Che cosa proponi?</h2><div class="tempo"><i></i></div><p class="sotto">Una proposta a testa, poi si vota. Hanno scelto ${Object.keys(R.prop).length} su ${R.players.filter(p => p.on).length}.</p><div class="giochi">${GIOCHI.map(g => carta(g, `data-a="proponi" data-v="${g.id}"`, '', R.prop[me] === g.id ? 'si' : '')).join('')}</div></section>`,
  voto() {
    const mio = g => R.prop[me] === g && Object.values(R.prop).filter(x => x === g).length === 1;
    return `<section class="schermo"><h2>Si vota!</h2><div class="tempo"><i></i></div><p class="sotto">Non puoi votare la tua proposta. In caso di pareggio decide il Grugno. Voti: ${Object.keys(R.vote).length} su ${R.players.filter(p => p.on).length}.</p><div class="giochi larga">${R.opt.map(g => carta(GAMES[g], `data-a="vota" data-v="${g}" ${mio(g) ? 'disabled' : ''}`, `<span class="chi">Lo propone ${esc(Object.keys(R.prop).filter(i => R.prop[i] === g).map(i => P[i]?.name).join(', '))}${mio(g) ? ' (tu)' : ''}</span>`, R.vote[me] === g ? 'si' : '')).join('')}</div></section>`;
  },
  intro() { const g = GAMES[R.game], s = R.ok.includes(me); return `<section class="schermo"><div class="carta"><p class="sotto">${R.tie ? 'Pareggio: ha deciso il Grugno' : g.cat}</p><h2 style="font-size:42px">${g.nome}</h2><p style="font-size:18px">${g.come}</p><div class="tempo"><i></i></div><button data-a="pronto" ${s ? 'disabled' : ''}>${s ? `Aspettiamo gli altri (${R.ok.length} su ${R.players.filter(p => p.on).length})` : 'Pronto'}</button></div></section>`; },
  gioco: () => '',
  risultati: () => `<section class="schermo"><h2>${GAMES[R.game].nome}</h2><div class="carta">${classifica(R.res, e => `<span class="v">${e.sc}</span><span class="g">+${e.pts}</span>`)}</div><h3>Classifica della serata</h3><div class="carta">${classifica(serata(), p => `<span class="v">${p.pts}</span><span class="g">${p.win ? p.win + (p.win === 1 ? ' vinta' : ' vinte') : ''}</span>`)}</div>${room ? '<button data-a="proposta">Prossimo gioco</button>' : '<p class="sotto">Il master fa partire il prossimo giro.</p>'}</section>`,
  mezzanotte: () => room && now() > R.mt + 4000 ? `<section class="schermo basso" style="padding-bottom:140px"><button class="sec" data-a="${R.mprova ? 'proposta' : 'finale'}">${R.mprova ? 'Fine della prova' : 'Classifica finale'}</button></section>` : '',
  finale: () => `<section class="schermo"><h1 style="font-size:50px;text-align:center">Classifica finale</h1><div class="carta">${classifica(serata(), p => `<span class="v">${p.pts}</span><span class="g">${p.win ? p.win + (p.win === 1 ? ' vinta' : ' vinte') : ''}</span>`)}</div>${room ? '<button data-a="salva">Salva i punteggi su GitHub</button><button class="sec" data-a="proposta">Giochiamo ancora</button>' : ''}</section>`,
};
let uiT = '', uiK = ''; function disegnaUI() {
  const k = R && vista === 'tavolo' ? R.ph : vista, h = (SCHEDE[k] || (() => ''))(); $('#menu').hidden = !room || k === 'casa'; if (h === uiT) return; const s = ui.firstElementChild, y = s && uiK === k ? s.scrollTop : 0; uiT = h; uiK = k; ui.innerHTML = h; if (y) ui.firstElementChild.scrollTop = y; if (k === 'casa') faccia(); if (provino) $('#provino')?.getContext('2d').drawImage(provino, 0, 0);
}
setInterval(() => { if (R?.ph === 'mezzanotte') disegnaUI(); }, 1000);
function faccia() { const a = $('#av'); if (!a) return; const x = a.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 150, 170); A.imp(x, 72, 112, 50, io); }
let avT; function avviso(s) { const a = $('#avviso'); a.textContent = s; a.classList.add('su'); clearTimeout(avT); avT = setTimeout(() => a.classList.remove('su'), 3600); }
let lock; async function veglia() { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch { } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (R) veglia(); if (net && !room) { lastPong = Date.now() - 6000; ping(); } } });
addEventListener('beforeunload', e => { if (room && !LOCAL) e.preventDefault(); });

/* ---------- calibrazione con una foto ---------- */
let provino = null, cerco = false, spedita = null; // spedita = esito della foto, ripetuto finché il master non risponde (la fotocamera può interrompere il collegamento)
const fotocamera = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true }); fotocamera.setAttribute('capture', 'environment'); document.body.append(fotocamera); // fuori dalle schede: non deve sparire mentre la fotocamera è aperta
fotocamera.onchange = async () => { const f = fotocamera.files[0]; fotocamera.value = ''; if (!f) return; const u = URL.createObjectURL(f), i = new Image(); try { i.src = u; await i.decode(); await esamina(i, i.naturalWidth, i.naturalHeight); } catch (e) { console.error(e); avviso('Non riesco ad aprire questa foto: riprova'); } finally { URL.revokeObjectURL(u); cerco = false; disegnaUI(); } };
async function esamina(img, w, h) {
  if (R?.foto?.chi !== me) return; cerco = true; disegnaUI(); await new Promise(r => setTimeout(r, 80)); const noti = R.players.filter(p => p.on && p.id !== me).map(p => R.foto.n[p.id]), q = {}, k = R.foto.k, prova = lato => {
    const s = Math.min(1, lato / Math.max(w, h)), x = document.createElement('canvas'); x.width = Math.round(w * s); x.height = Math.round(h * s); const y = x.getContext('2d', { willReadFrequently: true }); y.imageSmoothingQuality = 'high'; y.drawImage(img, 0, 0, x.width, x.height);
    const T = Foto.trova(y.getImageData(0, 0, x.width, x.height).data, x.width, x.height, noti.filter(n => !q[n])); for (const n in T) q[n] = T[n].map(p => [p[0] / s, p[1] / s]); return x; };
  const x = prova(1600); if (noti.some(n => !q[n]) && Math.max(w, h) > 2000) { await new Promise(r => setTimeout(r, 20)); prova(2600); }
  provino = document.createElement('canvas'); const s = 480 / Math.max(w, h); provino.width = Math.round(w * s); provino.height = Math.round(h * s); const y = provino.getContext('2d'); y.drawImage(x, 0, 0, provino.width, provino.height); y.strokeStyle = '#3dff5a'; y.lineWidth = 4; for (const n in q) { y.beginPath(); q[n].forEach(p => y.lineTo(p[0] * s, p[1] * s)); y.closePath(); y.stroke(); }
  cerco = false; spedita = { k, m: { t: 'foto', q } }; rispedisci(); disegnaUI();
}
function rispedisci() { if (!spedita) return; if (R?.foto?.chi !== me || R.foto.k !== spedita.k) { spedita = null; return; } manda(spedita.m); }
setInterval(rispedisci, 1500);

function leggiNome() { const n = $('#nome')?.value.trim(); if (!n) { avviso('Scrivi prima il tuo nome'); $('#nome')?.focus(); return false; } io.name = n; mem.set('io', io); errCasa = ''; return true; }
const AZ = {
  av() { io.name = $('#nome').value; io.av = (io.av + 1) % 8; faccia(); }, col(v, el) { io.color = v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('si', b === el)); faccia(); },
  entra() { if (!codice) codice = ($('#cod')?.value || '').toUpperCase().replace(/[^A-Z]/g, ''); if (codice.length !== 4) { codice = ''; return avviso('Il codice ha 4 lettere'); } if (leggiNome()) entra(); },
  altro() { io.name = $('#nome').value; codice = ''; disegnaUI(); }, ospita() { if (leggiNome()) ospita(); }, riprendi() { if (leggiNome()) ospita(mem.get('stanza')); }, esci: () => { codice = ''; esci(); },
  async pieno() { try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('portrait'); } catch { } },
  calib() { chiudi(); if (document.documentElement.requestFullscreen && matchMedia('(pointer:coarse)').matches) AZ.pieno(); room.aCalib(); }, proposta() { chiudi(); room.aProposta(); }, kick: v => { room.kick(v); if (!modale.hidden) menu(); },
  async link() { try { if (navigator.share) await navigator.share({ title: 'Il Grugno', url: link() }); else { await navigator.clipboard.writeText(link()); avviso('Link copiato'); } } catch { } },
  fotografo(v) { provino = null; spedita = null; manda({ t: 'fotografo', giro: v === '2' ? 2 : 1 }); }, nofoto: () => manda({ t: 'nofoto' }), amano: () => manda({ t: 'nofoto', mano: 1 }), scatta: () => fotocamera.click(), fila: () => room.auto(false), fronte: () => room.auto(true),
  gira: () => manda({ t: 'gira' }), proponi: v => manda({ t: 'proponi', g: v }), vota: v => manda({ t: 'vota', g: v }), pronto: () => manda({ t: 'pronto' }), mappa: () => editor(), chiudi: () => chiudi(), menu: () => menu(), salva: () => github(), finale() { chiudi(); room.finale(); },
  salta() { chiudi(); const p = R.ph; if (p === 'proposta') room.aVoto(); else if (p === 'voto') room.conta(); else if (p === 'intro') room.gioca(); else if (p === 'gioco') room.risultati(); },
  prova() { chiudi(); room.mezzanotte(Date.now() + 30000, true); }, invito() { modale.innerHTML = `<div class="carta" style="text-align:center"><h2>Aggiungi qualcuno</h2><div class="qr">${qrSvg(link())}</div><div class="codice">${codice}</div><p>Appena entra, collega il suo telefono con “Sistema i telefoni”.</p><button data-a="menu">Indietro</button></div>`; },
  aud(v, el) { S.opt[v] = el.checked; if (v === 'voce' && !el.checked) speechSynthesis?.cancel(); mem.set('audio', S.opt); }, mezz(v, el) { room.R.mezz = el.checked; room.push(); },
  auto: () => { room.auto(false); editor(); }, faccia: () => { room.auto(true); editor(); }, croce: () => { room.auto('croce'); editor(); }, async gprova() { stato('Controllo…'); try { stato('Collegato: ' + await GH.prova(leggiGh())); } catch (e) { stato(errGh(e)); } }, async gsalva() { stato('Salvo…'); try { await GH.salva(leggiGh(), room.serata()); stato('Salvato in punteggi/' + R.id); } catch (e) { stato(errGh(e)); } }, gvia() { mem.del('gh'); ghMem = null; github(); },
};
document.addEventListener('click', e => { const q = e.target.closest('[data-q]'); if (q && inGioco()?.click) return inGioco().click(L.E, q); const b = e.target.closest('[data-a]'); if (!b || b.tagName === 'INPUT') return; S.play('tic'); AZ[b.dataset.a]?.(b.dataset.v, b); });
document.addEventListener('change', e => { const b = e.target.closest('input[data-a]'); if (b) AZ[b.dataset.a]?.(b.dataset.v, b); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && ['nome', 'cod'].includes(e.target.id)) e.target.blur(); });
$('#menu').onclick = () => menu();
const chiudi = () => { modale.hidden = true; modale.innerHTML = ''; };

/* ---------- menu del master ---------- */
function menu() {
  modale.hidden = false; const sal = { proposta: 'Chiudi le proposte', voto: 'Chiudi il voto', intro: 'Parti subito', gioco: 'Termina questa partita' }[R.ph], ck = (k, s) => `<label class="spunta"><input type="checkbox" data-a="aud" data-v="${k}" ${S.opt[k] ? 'checked' : ''}>${s}</label>`;
  modale.innerHTML = `<div class="carta"><h2>Comandi del master</h2><button data-a="chiudi">Torna al tavolo</button>${sal ? `<button class="sec" data-a="salta">${sal}</button>` : ''}<button class="sec" data-a="invito">Aggiungi un telefono</button><button class="sec" data-a="calib">Sistema i telefoni</button><button class="sec" data-a="salva">Punteggi su GitHub</button><button class="sec" data-a="prova">Prova il conto alla rovescia</button>
  <label class="spunta"><input type="checkbox" data-a="mezz" ${R.mezz ? 'checked' : ''}>Il 31 dicembre interrompi tutto un minuto prima di mezzanotte</label>${ck('voce', 'Voce del Grugno')}${ck('musica', 'Musica')}${ck('sfx', 'Effetti su questo telefono')}
  <details><summary>Togli qualcuno dal tavolo</summary>${gente(R.players, p => p.id === me ? '' : `<button class="sec pic" data-a="kick" data-v="${p.id}" aria-label="Togli ${esc(p.name)}">×</button>`)}</details><button class="rosso" data-a="finale">Chiudi la serata</button></div>`;
}
let ghMem = null; const stato = s => { const e = $('#gst'); if (e) e.textContent = s; }, errGh = e => e instanceof TypeError ? 'GitHub non risponde: controlla la connessione.' : 'Non riuscito: ' + e.message;
const gh = () => ghMem || mem.get('gh');
function leggiGh() { const v = i => $(i).value.trim(), [owner, repo] = v('#grepo').replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, '').split('/'), g = { owner, repo, branch: v('#gramo'), token: v('#gtok') || gh()?.token, auto: $('#gauto').checked }; if (!owner || !repo) throw new Error('scrivi la repo come nome/repo'); if (!g.token) throw new Error('manca il token'); ghMem = g; if ($('#gric').checked) mem.set('gh', g); else mem.del('gh'); $('#gtok').value = ''; $('#gtok').placeholder = 'già inserito'; return g; }
function github() {
  const g = gh() || {}; modale.hidden = false; modale.innerHTML = `<div class="carta"><h2>Punteggi su GitHub</h2><p>Crea un token “fine-grained” valido solo per la repo dei punteggi, con permesso <b>Contents: Read and write</b>. Resta su questo telefono.</p><label>Repo<input type="text" id="grepo" placeholder="nome/repo" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(g.owner ? g.owner + '/' + g.repo : '')}"></label><label>Ramo (vuoto = principale)<input type="text" id="gramo" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(g.branch || '')}"></label><label>Token<input type="password" id="gtok" autocomplete="off" placeholder="${g.token ? 'già inserito' : 'github_pat_…'}"></label>
  <label class="spunta"><input type="checkbox" id="gauto" ${g.auto !== false ? 'checked' : ''}>Salva da solo dopo ogni partita</label><label class="spunta"><input type="checkbox" id="gric" ${mem.get('gh') ? 'checked' : ''}>Ricorda il token su questo telefono</label><p id="gst" role="status" class="sotto"></p><button data-a="gsalva">Salva adesso</button><button class="sec" data-a="gprova">Prova il collegamento</button>${g.token ? '<button class="sec" data-a="gvia">Dimentica il token</button>' : ''}<button class="sec" data-a="menu">Indietro</button></div>`;
}
async function autosalva() { const g = gh(); if (!g?.auto || !g.token) return; try { await GH.salva(g, room.serata()); avviso('Punteggi salvati su GitHub'); } catch (e) { avviso('Punteggi: ' + errGh(e)); } }

/* ---------- mappa manuale ---------- */
let sel = null;
function editor() {
  modale.hidden = false; if (!sel || !R.lay[sel]) sel = me; modale.innerHTML = `<div class="carta"><h2>Sistema a mano</h2><p>Trascina i telefoni come sono messi sul tavolo.</p><canvas id="ed"></canvas><div class="riga"><button class="pic" id="gira">Gira</button><button class="sec pic" id="menop" aria-label="Rimpicciolisci">−</button><button class="sec pic" id="piu" aria-label="Ingrandisci">+</button><button class="sec pic" data-a="auto">Tutti dritti</button><button class="sec pic" data-a="faccia">Due file di fronte</button><button class="sec pic" data-a="croce">A croce</button></div><button data-a="chiudi">Fatto</button></div>`;
  const k = $('#ed'), x = k.getContext('2d'), q = Math.min(devicePixelRatio, 2); const b0 = k.getBoundingClientRect(); k.width = b0.width * q; k.height = b0.height * q; const lay = JSON.parse(JSON.stringify(R.lay)); let far = 0;
  R.players.filter(p => p.on && !lay[p.id]).forEach(p => { const B = Object.entries(lay).map(([i, l]) => rect({ w: P[i]?.w || 1, h: P[i]?.h || 1, ...l })); lay[p.id] = { x: Math.max(0, ...B.map(r => r.x + r.w)) + GAP, y: 0, r: 0, s: 1 }; far++; });
  const D = () => R.players.filter(p => p.on && lay[p.id]).map(p => ({ id: p.id, w: p.w, h: p.h, ...lay[p.id] })); let V; const inq = () => { const B = makeWorld(D()).bb, m = 220, z = Math.min(k.width / (B.w + m), k.height / (B.h + m)); V = { z, x: k.width / 2 - (B.x + B.w / 2) * z, y: k.height / 2 - (B.y + B.h / 2) * z }; };
  const dis = () => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, k.width, k.height); x.setTransform(V.z, 0, 0, V.z, V.x, V.y); for (const d of D()) { const r = rect(d), p = P[d.id]; x.fillStyle = d.id === sel ? '#2c5f1d' : '#154a39'; x.strokeStyle = p.color; x.lineWidth = 14; x.beginPath(); x.roundRect(r.x + 7, r.y + 7, r.w - 14, r.h - 14, 44); x.fill(); x.stroke(); x.save(); x.translate(r.x + r.w / 2, r.y + r.h / 2); x.rotate(d.r * Math.PI / 2); A.text(x, p.name, 0, 0, 74, '#fff', { f: A.BODY }); A.text(x, 'alto', 0, -d.h / 2 + 70, 46, A.C.oro, { f: A.BODY }); x.restore(); } };
  const salva = () => room.setLay(JSON.parse(JSON.stringify(lay))); inq(); dis(); if (far) salva(); let g = null; const pos = e => { const b = k.getBoundingClientRect(); return [((e.clientX - b.left) * q - V.x) / V.z, ((e.clientY - b.top) * q - V.y) / V.z]; };
  k.onpointerdown = e => { const [a, b] = pos(e), d = D().reverse().find(d => { const r = rect(d); return a > r.x && a < r.x + r.w && b > r.y && b < r.y + r.h; }); if (!d) return; sel = d.id; g = [a - lay[sel].x, b - lay[sel].y]; k.setPointerCapture(e.pointerId); dis(); };
  k.onpointermove = e => { if (!g) return; const [a, b] = pos(e), l = lay[sel]; l.x = a - g[0]; l.y = b - g[1]; dis(); };
  k.onpointerup = k.onpointercancel = () => { if (!g) return; g = null; calamita(); salva(); inq(); dis(); };
  function calamita() { const l = lay[sel], r = rect({ w: P[sel].w, h: P[sel].h, ...l }); let bx = 90, by = 90, nx = l.x, ny = l.y; for (const d of D()) if (d.id !== sel) { const o = rect(d); const ov = Math.min(r.y + r.h, o.y + o.h) - Math.max(r.y, o.y), oh = Math.min(r.x + r.w, o.x + o.w) - Math.max(r.x, o.x); const T = (v, cur, w) => { const e = Math.abs(v - cur); if (w === 'x' && e < bx) { bx = e; nx = v; } if (w === 'y' && e < by) { by = e; ny = v; } }; if (ov > 40) { T(o.x + o.w + GAP, l.x, 'x'); T(o.x - GAP - r.w, l.x, 'x'); } if (oh > 40) { T(o.y + o.h + GAP, l.y, 'y'); T(o.y - GAP - r.h, l.y, 'y'); } if (Math.abs(o.y - l.y) < 26) T(o.y, l.y, 'y'); if (Math.abs(o.x - l.x) < 26) T(o.x, l.x, 'x'); } l.x = nx; l.y = ny; }
  $('#gira').onclick = () => { lay[sel].r = (lay[sel].r + 1) % 4; calamita(); salva(); inq(); dis(); }; const sc = v => () => { lay[sel].s = clamp(Math.round((lay[sel].s + v) * 100) / 100, .8, 1.25); salva(); dis(); }; $('#piu').onclick = sc(.02); $('#menop').onclick = sc(-.02);
}

/* ---------- avvio ---------- */
Object.assign(S.opt, mem.get('audio', {})); fit(); disegnaUI(); setInterval(() => room?.tick(), 16); document.fonts?.ready.then(() => { bgKey = ''; mondo(); }); frame();
{ const t = mem.get('tavolo'); if (!LOCAL && codice && t?.code === codice && Date.now() - t.t < 12 * 3600e3 && io.name) entra(); }
if (LOCAL || Q.get('debug')) window.app = { me, esamina, disegna, mod: () => inGioco(), get R() { return R; }, get room() { return room; }, get net() { return net; }, get E() { return L.E; }, get W() { return W; }, get snaps() { return snaps; }, manda, now, AZ };
if (LOCAL) { // solo per il simulatore
  io.name = Q.get('nome') || 'Prova'; io.color = A.COL[+SLOT % 10]; io.av = +SLOT % 8; codice ||= 'SIMU'; if (Q.get('host')) { mem.del('stanza'); ospita(); } else setTimeout(entra, 400);
}
