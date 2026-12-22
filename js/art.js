// Tutta la grafica è disegnata qui, senza immagini esterne.
import { rng, hyp, clamp } from './world.js';
const TAU = Math.PI * 2;
export const COL = ['#ec3a45', '#ffd24a', '#45b9ff', '#ff82cb', '#ff8f33', '#a978ff', '#2fe3c4', '#f6f0dc', '#c08a5a', '#8fa6ff'];
export const AV = ['Berretto', 'Corna', 'Elfo', 'Pupazzo', 'Paraorecchie', 'Biscotto', 'Stella', 'Pompon'];
export const FONT = '"Mountains of Christmas","Comic Sans MS",cursive', BODY = 'Grandstander,"Trebuchet MS",sans-serif';
export const C = { notte: '#071a16', bosco: '#0d3529', verde: '#9bd13c', verdeS: '#4f8a1f', rosso: '#d7263d', crema: '#fbf3dc', oro: '#ffd24a' };

export const circ = (c, x, y, r, f) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); if (f) { c.fillStyle = f; c.fill(); } };
const ell = (c, x, y, a, b, f, rot = 0) => { c.beginPath(); c.ellipse(x, y, a, b, rot, 0, TAU); c.fillStyle = f; c.fill(); };
export const poly = (c, pts, f) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = f; c.fill(); };
export const line = (c, pts, col, w) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
export function shade(hex, k) { const n = parseInt(hex.slice(1), 16), f = v => clamp(Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)), 0, 255); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; }
function fur(c, x, y, a, b, n, k, f) {
  c.beginPath();
  for (let i = 0; i <= n * 2; i++) { const t = i / (n * 2) * TAU, q = i % 2 ? 1 : 1 + k * (1 + .5 * Math.sin(i * 7.3)); c.lineTo(x + Math.cos(t) * a * q, y + Math.sin(t) * b * q); }
  c.closePath(); c.fillStyle = f; c.fill();
}
export function text(c, s, x, y, size, col, o = {}) {
  c.font = `${o.w || 700} ${size}px ${o.f || FONT}`; c.textAlign = o.a || 'center'; c.textBaseline = o.b || 'middle';
  if (o.s !== 0) { c.lineJoin = 'round'; c.strokeStyle = o.sc || 'rgba(4,20,16,.85)'; c.lineWidth = o.s || size * .18; c.strokeText(s, x, y); }
  c.fillStyle = col; c.fillText(s, x, y);
}

/* ---------- Personaggi ---------- */
export function imp(c, x, y, r, p, o = {}) {
  const k = p.color, d = shade(k, -.32), t = o.t || 0;
  c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); if (o.sq) c.scale(1 + o.sq, 1 - o.sq);
  if (o.alpha !== undefined) c.globalAlpha *= o.alpha;
  if (p.av === 1) { c.lineCap = 'round'; for (const s of [-1, 1]) { line(c, [[s * r * .4, -r * .7], [s * r * .75, -r * 1.45]], '#8a5a33', r * .16); line(c, [[s * r * .6, -r * 1.12], [s * r * 1.02, -r * 1.22]], '#8a5a33', r * .13); } }
  fur(c, 0, r * .05, r * .93, r * .93, 13, .1, d); fur(c, 0, -r * .02, r * .86, r * .84, 13, .08, k);
  ell(c, 0, r * .38, r * .5, r * .4, shade(k, .3));
  const lx = (o.look || 0) * r * .1;
  for (const s of [-1, 1]) {
    if (o.stun) { c.lineCap = 'round'; line(c, [[s * r * .34 - r * .13, -r * .28], [s * r * .34 + r * .13, -r * .02]], '#10241c', r * .1); line(c, [[s * r * .34 + r * .13, -r * .28], [s * r * .34 - r * .13, -r * .02]], '#10241c', r * .1); }
    else { ell(c, s * r * .34, -r * .15, r * .25, r * .29, '#fff'); circ(c, s * r * .32 + lx, -r * .1, r * .12, '#10241c'); }
  }
  if (p.av === 3) poly(c, [[-r * .02, r * .06], [r * .62, r * .2], [-r * .02, r * .3]], '#ff8f33');
  else circ(c, 0, r * .15, r * .11, p.av === 1 ? '#ec3a45' : d);
  c.beginPath(); c.arc(0, r * .28, r * .32, .25, Math.PI - .25); c.strokeStyle = '#10241c'; c.lineWidth = r * .08; c.lineCap = 'round'; c.stroke();
  const hat = (m, trim) => {
    c.beginPath(); c.moveTo(-r * .74, -r * .5); c.quadraticCurveTo(-r * .5, -r * 1.6, r * .55, -r * 1.5); c.quadraticCurveTo(r * 1.05, -r * 1.42, r * 1.02, -r * .98); c.quadraticCurveTo(r * .7, -r * 1.15, r * .72, -r * .5); c.closePath(); c.fillStyle = m; c.fill();
    circ(c, r * 1.02, -r * .92, r * .19, trim); ell(c, 0, -r * .55, r * .84, r * .19, trim);
  };
  if (p.av === 0) hat(k === COL[0] ? '#f6f0dc' : '#d7263d', k === COL[0] ? '#d7263d' : '#fff');
  if (p.av === 2) { poly(c, [[-r * .7, -r * .5], [r * .1, -r * 1.75], [r * .7, -r * .5]], '#3f8f3a'); ell(c, 0, -r * .54, r * .8, r * .16, '#ffd24a'); for (const s of [-1, 1]) poly(c, [[s * r * .8, -r * .3], [s * r * 1.35, -r * .5], [s * r * .85, r * .08]], k); circ(c, r * .1, -r * 1.72, r * .13, '#ffd24a'); }
  if (p.av === 3) { c.fillStyle = '#22312c'; c.fillRect(-r * .5, -r * 1.5, r, r * .95); ell(c, 0, -r * .58, r * .86, r * .15, '#22312c'); c.fillStyle = '#d7263d'; c.fillRect(-r * .5, -r * .88, r, r * .2); }
  if (p.av === 4) { c.beginPath(); c.arc(0, -r * .1, r * .98, Math.PI * 1.1, Math.PI * 1.9); c.strokeStyle = '#fff'; c.lineWidth = r * .14; c.stroke(); for (const s of [-1, 1]) fur(c, s * r * .97, -r * .08, r * .26, r * .32, 8, .18, '#ff82cb'); }
  if (p.av === 5) { c.beginPath(); for (let i = 0; i <= 12; i++) { const a = Math.PI * (1.12 + .76 * i / 12), q = r * (i % 2 ? .82 : .68); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.strokeStyle = '#fff'; c.lineWidth = r * .1; c.lineJoin = 'round'; c.stroke(); }
  if (p.av === 6) star(c, 0, -r * 1.08, r * .52, '#ffd24a', Math.sin(t * 3) * .15);
  if (p.av === 7) { c.beginPath(); c.arc(0, -r * .45, r * .74, Math.PI, 0); c.fillStyle = '#2a6f9e'; c.fill(); c.fillStyle = '#fff'; c.fillRect(-r * .78, -r * .6, r * 1.56, r * .2); fur(c, 0, -r * 1.22, r * .24, r * .24, 9, .2, '#fff'); }
  c.restore();
}
// Il Grugno: ladro peloso di Capodanni, con cornetti, dente storto e berretto da notte.
export function grugno(c, x, y, r, o = {}) {
  const t = o.t || 0, G = o.gold ? '#ffce3a' : C.verde, D = o.gold ? '#b57d10' : C.verdeS, L = o.gold ? '#ffe99a' : '#c3e86a';
  c.save(); c.translate(x, y); c.rotate((o.rot || 0) + Math.sin(t * 5) * .06);
  if (o.sack) { ell(c, -r * .95, r * .15, r * .72, r * .8, '#7d4b2a'); ell(c, -r * .95, r * .05, r * .58, r * .64, '#9a6137'); }
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * r * .5, -r * .55); c.quadraticCurveTo(s * r * 1.05, -r * .75, s * r * .95, -r * 1.2); c.quadraticCurveTo(s * r * .6, -r * 1.05, s * r * .25, -r * .75); c.fillStyle = '#ecdcae'; c.fill(); }
  fur(c, 0, r * .08, r * .98, r * .98, 17, .14, D); fur(c, 0, 0, r * .88, r * .9, 17, .1, G);
  ell(c, 0, r * .38, r * .66, r * .44, L);
  // berretto a righe
  c.beginPath(); c.moveTo(-r * .62, -r * .62); c.quadraticCurveTo(-r * .3, -r * 1.75, r * .7, -r * 1.55); c.quadraticCurveTo(r * 1.35, -r * 1.4, r * 1.3, -r * .75); c.quadraticCurveTo(r * .9, -r * 1.15, r * .6, -r * .62); c.closePath(); c.fillStyle = C.rosso; c.fill();
  c.save(); c.clip(); c.strokeStyle = C.crema; c.lineWidth = r * .15; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-r * .55 + i * r * .47, -r * .5); c.lineTo(-r * .25 + i * r * .55, -r * 1.8); c.stroke(); } c.restore();
  fur(c, 0, -r * .64, r * .72, r * .15, 12, .16, C.crema); fur(c, r * 1.3, -r * .68, r * .18, r * .18, 8, .25, C.crema);
  // occhi gialli e sopracciglio unico
  for (const s of [-1, 1]) { ell(c, s * r * .33, -r * .16, r * .28, r * .25, '#ffe95c', s * .2); ell(c, s * r * .28 + (o.look || 0) * r * .08, -r * .12, r * .07, r * .13, '#7a1010'); }
  c.lineCap = c.lineJoin = 'round'; line(c, o.sad ? [[-r * .68, -r * .3], [0, -r * .52], [r * .68, -r * .3]] : [[-r * .68, -r * .52], [-r * .1, -r * .3], [r * .1, -r * .3], [r * .68, -r * .52]], '#2f5410', r * .15);
  ell(c, 0, r * .14, r * .2, r * .13, D);
  c.beginPath(); if (o.sad) c.arc(0, r * .78, r * .38, Math.PI * 1.15, Math.PI * 1.85); else { c.moveTo(-r * .62, r * .3); c.quadraticCurveTo(0, r * .92, r * .66, r * .2); } c.strokeStyle = '#24420c'; c.lineWidth = r * .09; c.stroke();
  if (!o.sad) poly(c, [[r * .18, r * .56], [r * .4, r * .46], [r * .34, r * .8]], '#fff8e0');
  c.restore();
}
export function nonna(c, x, y, r, o = {}) {
  c.save(); c.translate(x, y); c.rotate(Math.sin((o.t || 0) * 5) * .06);
  circ(c, 0, -r * 1.02, r * .4, '#c3aee6'); circ(c, 0, -r * 1.02, r * .22, '#d9caf2'); fur(c, 0, -r * .25, r * .92, r * .78, 11, .1, '#c3aee6'); ell(c, 0, r * .14, r * .76, r * .8, '#f7c9a5');
  poly(c, [[-r * .95, r * .75], [0, r * 1.12], [r * .95, r * .75], [r * .6, r * 1.25], [-r * .6, r * 1.25]], '#d7467e');
  for (const s of [-1, 1]) { circ(c, s * r * .32, 0, r * .26, '#fff'); c.strokeStyle = '#a8323e'; c.lineWidth = r * .09; c.stroke(); circ(c, s * r * .32, r * .02, r * .09, '#20302a'); circ(c, s * r * .5, r * .38, r * .14, 'rgba(236,58,69,.35)'); }
  c.beginPath(); c.arc(0, r * .3, r * .28, .3, Math.PI - .3); c.strokeStyle = '#a8323e'; c.lineWidth = r * .09; c.lineCap = 'round'; c.stroke();
  c.restore();
}

/* ---------- Oggetti ---------- */
export function star(c, x, y, r, f, rot = 0) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fillStyle = f; c.fill(); }
export function gift(c, x, y, r, o = {}) {
  const a = o.gold ? '#ffd24a' : o.col || C.rosso, b = o.gold ? '#fff3b8' : C.crema;
  c.save(); c.translate(x, y); c.rotate(o.rot || 0);
  c.fillStyle = shade(a === '#ffd24a' ? '#ffd24a' : a, -.25); c.fillRect(-r * .8, -r * .5, r * 1.6, r * 1.3); c.fillStyle = a; c.fillRect(-r * .92, -r * .72, r * 1.84, r * .5);
  c.fillStyle = b; c.fillRect(-r * .17, -r * .72, r * .34, r * 1.52);
  for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * r * .34, -r * .92, r * .34, r * .18, s * .5, 0, TAU); c.strokeStyle = b; c.lineWidth = r * .15; c.stroke(); }
  c.restore();
}
export function bomba(c, x, y, r, heat, t) {
  const p = 1 + Math.sin(t * (6 + heat * 26)) * (.03 + heat * .07);
  c.save(); c.translate(x, y); c.scale(p, p);
  if (heat > .5) circ(c, 0, 0, r * (1.4 + heat * .4), `rgba(255,${120 - heat * 90 | 0},30,${heat * .35})`);
  gift(c, 0, 0, r, { col: heat > .5 && Math.sin(t * 24) > 0 ? '#ff7a2b' : '#7a2be0', rot: Math.sin(t * 2) * .2 });
  c.lineCap = 'round'; line(c, [[0, -r * .95], [r * .35, -r * 1.35], [r * .7, -r * 1.3]], '#e8d8b0', r * .1); star(c, r * .72, -r * 1.3, r * (.25 + .12 * Math.sin(t * 40)), '#ffe14a', t * 9);
  c.restore();
}
export function tree(c, x, y, r, life = 1) {
  c.save(); c.translate(x, y); if (life <= 0) c.globalAlpha *= .3;
  c.fillStyle = '#6b4226'; c.fillRect(-r * .13, r * .55, r * .26, r * .4);
  for (let i = 0; i < 3; i++) { const w = r * (.95 - i * .22), q = r * (.62 - i * .5); poly(c, [[-w, q], [0, q - r * .85], [w, q], [w * .5, q + r * .08], [0, q - r * .02], [-w * .5, q + r * .08]], i % 2 ? '#58b04a' : '#3f963c'); }
  [[-.4, .4, '#ff82cb'], [.35, .3, '#45b9ff'], [0, 0, '#ffd24a'], [-.2, -.4, '#ec3a45'], [.55, .55, '#ec3a45']].forEach(q => circ(c, q[0] * r, q[1] * r, r * .09, q[2]));
  star(c, 0, -r * 1.2, r * .27, '#ffd24a'); c.restore();
}
export function snowball(c, x, y, r) { circ(c, x, y, r, '#cfe4ee'); circ(c, x - r * .12, y - r * .14, r * .82, '#fff'); }
export function peg(c, x, y, r) {
  circ(c, x, y + r * .08, r * 1.03, 'rgba(0,0,0,.3)'); circ(c, x, y, r, C.crema);
  c.save(); c.translate(x, y); for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, i * TAU / 6, i * TAU / 6 + .5); c.quadraticCurveTo(0, r * .2, 0, 0); c.fillStyle = C.rosso; c.fill(); } circ(c, 0, 0, r * .2, C.crema); c.restore();
}
export function bulb(c, x, y, r, col, on, rot = 0) {
  if (on) { const g = c.createRadialGradient(x, y, r * .3, x, y, r * 2.6); g.addColorStop(0, col); g.addColorStop(1, 'rgba(255,255,255,0)'); c.globalAlpha = .65; circ(c, x, y, r * 2.6, g); c.globalAlpha = 1; }
  c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = '#33423c'; c.fillRect(-r * .35, -r * 1.35, r * .7, r * .5);
  ell(c, 0, 0, r * .78, r, on ? shade(col, .45) : shade(col, -.28)); ell(c, -r * .28, -r * .25, r * .14, r * .3, `rgba(255,255,255,${on ? .9 : .3})`, .3); c.restore();
}
export function stone(c, x, y, r, p, rot = 0) { circ(c, x + 2, y + 4, r, 'rgba(0,0,0,.35)'); circ(c, x, y, r, '#9aa8ad'); circ(c, x, y, r * .8, '#c9d3d6'); imp(c, x, y + r * .06, r * .5, p, { rot: 0 }); }
export function sleigh(c, x, y, r, p, dir = 1) {
  c.save(); c.translate(x, y); c.scale(dir < 0 ? -1 : 1, 1); c.lineCap = 'round';
  c.beginPath(); c.moveTo(-r * 1.1, r * .85); c.lineTo(r * .9, r * .85); c.quadraticCurveTo(r * 1.35, r * .8, r * 1.2, r * .4); c.strokeStyle = C.oro; c.lineWidth = r * .14; c.stroke();
  imp(c, 0, -r * .2, r * .62, p); c.beginPath(); c.moveTo(-r * 1.15, -r * .3); c.quadraticCurveTo(-r * .9, r * .7, -r * .5, r * .65); c.lineTo(r * .7, r * .65); c.quadraticCurveTo(r * 1.05, r * .3, r * .95, -r * .05); c.quadraticCurveTo(r * .1, r * .3, -r * 1.15, -r * .3); c.fillStyle = shade(p.color, -.3); c.fill(); c.restore();
}
export function arrow(c, x, y, a, len, w, col) { c.save(); c.translate(x, y); c.rotate(a); c.lineCap = 'round'; line(c, [[0, 0], [len, 0]], col, w); poly(c, [[len + w * 2.2, 0], [len - w, -w * 2], [len - w, w * 2]], col); c.restore(); }

/* ---------- Scena condivisa ---------- */
function crook(c, x, y, w, h, lean, f, tip) { // cima storta con ricciolo
  const tx = x + lean, ty = y - h; c.beginPath(); c.moveTo(x - w / 2, y); c.bezierCurveTo(x - w * .18, y - h * .3, x - w * .1 + lean * .1, y - h * .8, tx, ty); c.bezierCurveTo(tx + lean * .5, ty - h * .04, tx + lean * .7, ty + h * .12, tx + lean * .42, ty + h * .13);
  c.bezierCurveTo(tx + lean * .4, ty + h * .05, x + w * .16, y - h * .5, x + w / 2, y); c.closePath(); c.fillStyle = f; c.fill(); if (tip) circ(c, tx + lean * .43, ty + h * .14, Math.abs(lean) * .16 + 4, tip);
}
function casa(c, x, y, s, R) {
  const w = s * (.7 + R() * .4), h = s * (.8 + R() * .5), l = (R() - .5) * s * .35, col = ['#5a2433', '#2d5546', '#5b4320', '#334a63'][R() * 4 | 0];
  poly(c, [[x - w / 2, y], [x - w * .42 + l, y - h], [x + w * .42 + l, y - h], [x + w / 2, y]], col);
  c.beginPath(); c.moveTo(x - w * .66 + l, y - h * .94); c.quadraticCurveTo(x + l * 1.6, y - h * 1.3, x + l * 2.6, y - h * 1.95); c.quadraticCurveTo(x + w * .3 + l, y - h * 1.2, x + w * .66 + l, y - h * .94); c.fillStyle = '#e3eee4'; c.fill();
  for (const [a, b] of [[-.2, .62], [.18, .66], [0, .28]]) { c.save(); c.translate(x + w * a + l * b, y - h * b); c.rotate((R() - .5) * .3); c.fillStyle = R() < .75 ? '#ffc94d' : '#33413b'; c.beginPath(); c.arc(0, 0, s * .1, Math.PI, 0); c.lineTo(s * .1, s * .14); c.lineTo(-s * .1, s * .14); c.fill(); c.restore(); }
}
export function scene(c, W, theme) {
  const b = W.bb, R = rng(77 + Math.round(b.w)), m = Math.min(b.w, b.h, 900), pad = 60;
  if (theme === 'ghiaccio') {
    const g = c.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h); g.addColorStop(0, '#0f4a50'); g.addColorStop(.5, '#17636a'); g.addColorStop(1, '#0c3f4a'); c.fillStyle = g; c.fillRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2);
    c.lineCap = 'round';
    for (let i = 0; i < b.w * b.h / 14000; i++) { const x = b.x + R() * b.w, y = b.y + R() * b.h, a = R() * TAU, q = 30 + R() * 120; c.beginPath(); c.arc(x, y, q, a, a + .3 + R() * .9); c.strokeStyle = `rgba(200,245,245,${.05 + R() * .1})`; c.lineWidth = 1 + R() * 2; c.stroke(); }
    for (let i = 0; i < 7; i++) { let x = b.x + R() * b.w, y = b.y + R() * b.h, a = R() * TAU; const P = [[x, y]]; for (let k = 0; k < 7; k++) { a += (R() - .5) * 1.3; x += Math.cos(a) * 40; y += Math.sin(a) * 40; P.push([x, y]); } line(c, P, 'rgba(6,40,46,.4)', 3); line(c, P.map(p => [p[0] + 2, p[1] + 2]), 'rgba(220,255,255,.13)', 1.5); }
    return;
  }
  const g = c.createLinearGradient(0, b.y, 0, b.y + b.h); g.addColorStop(0, '#06141d'); g.addColorStop(.45, '#0b2f2e'); g.addColorStop(.8, '#1a5538'); g.addColorStop(1, '#2c6b3a'); c.fillStyle = g; c.fillRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2);
  for (let i = 0; i < b.w * b.h / 9000; i++) circ(c, b.x + R() * b.w, b.y + R() * b.h * .7, .8 + R() * 1.6, `rgba(255,250,220,${.2 + R() * .5})`);
  const mx = b.x + b.w * .73, my = b.y + b.h * .2, mr = m * .14; circ(c, mx, my, mr * 1.5, 'rgba(200,230,120,.07)'); circ(c, mx, my, mr, '#8f9f68'); circ(c, mx - mr * .3, my + mr * .2, mr * .2, 'rgba(110,130,60,.3)'); circ(c, mx + mr * .35, my - mr * .25, mr * .13, 'rgba(110,130,60,.3)');
  c.lineCap = 'round';
  for (let i = 0; i < 4 + b.w / 400; i++) { const x = b.x + R() * b.w, y = b.y + b.h * (.08 + R() * .4), q = m * (.05 + R() * .06); c.beginPath(); for (let k = 0; k < 34; k++) { const a = k * .3, z = q * k / 34; c.lineTo(x + Math.cos(a) * z, y + Math.sin(a) * z * .75); } c.lineTo(x + q * 3.4, y + q * .5); c.strokeStyle = 'rgba(160,215,150,.1)'; c.lineWidth = q * .16; c.stroke(); }
  const B = b.y + b.h;
  for (let l = 0; l < 3; l++) { // tre file di picchi storti
    const col = ['#123f38', '#0f3630', '#0b2a25'][l], base = B - b.h * (.24 - l * .08), step = m * (.3 - l * .05);
    for (let x = b.x - step; x < b.x + b.w + step; x += step * (.6 + R() * .5)) crook(c, x, B + 20, step * 1.6, B + 20 - base + m * (.12 + R() * .28), (R() - .35) * step * .8, col);
  }
  const hill = (h, amp, f) => { c.beginPath(); c.moveTo(b.x - pad, B + pad); for (let x = b.x - pad; x <= b.x + b.w + pad; x += 20) c.lineTo(x, B - h - Math.sin(x * .007 + h) * amp - Math.sin(x * .019) * amp * .3); c.lineTo(b.x + b.w + pad, B + pad); c.fillStyle = f; c.fill(); };
  hill(m * .1, m * .03, '#83ab9a');
  for (let x = b.x + m * .1; x < b.x + b.w; x += m * (.16 + R() * .16)) if (R() < .6) casa(c, x, B - m * .09, m * .1, R); else crook(c, x, B - m * .08, m * .12, m * (.14 + R() * .1), (R() - .5) * m * .07, '#1e5a33', C.rosso);
  hill(m * .04, m * .02, '#cfe3d5');
}
// Neve calcolata dal tempo comune: un fiocco che esce da uno schermo entra nel vicino.
export function snow(c, W, t, view, n = 90) {
  const b = W.bb, k = Math.min(260, n * Math.max(1, b.w * b.h / 340000)); c.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < k; i++) {
    const h = Math.imul(i + 1, 2654435761) >>> 0, v = 26 + h % 40, r = 1 + h % 5 * .55, H = b.h + 40;
    const y = b.y - 20 + ((h >>> 8) % 5000 / 5000 * H + t * v) % H, x = b.x + (h >>> 4) % 4096 / 4096 * b.w + Math.sin(t * .6 + i) * 22;
    if (x < view.x - 5 || x > view.x + view.w + 5 || y < view.y - 5 || y > view.y + view.h + 5) continue;
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
}
// Bordo del tavolo: bastoncino di zucchero e lucine.
export function walls(c, W, t) {
  c.lineCap = 'butt';
  for (const s of W.segs) {
    const o = 4, P = [[s.x1 + s.nx * o, s.y1 + s.ny * o], [s.x2 + s.nx * o, s.y2 + s.ny * o]];
    line(c, P, C.crema, 8); c.setLineDash([13, 13]); line(c, P, C.rosso, 8); c.setLineDash([]);
    const L = hyp(s.x2 - s.x1, s.y2 - s.y1), n = Math.floor(L / 58);
    for (let i = 0; i < n; i++) { const f = (i + .5) / n, x = s.x1 + (s.x2 - s.x1) * f + s.nx * 13, y = s.y1 + (s.y2 - s.y1) * f + s.ny * 13, on = Math.sin(t * 2.4 + i * 1.9 + s.x1 * .01) > -.2, q = ['#ffd24a', '#ec3a45', '#45b9ff', '#9bd13c'][i % 4]; if (on) circ(c, x, y, 10, q + '44'); circ(c, x, y, 4.6, on ? q : shade(q, -.55)); }
  }
}

/* ---------- Particelle: stesso seme su ogni telefono, stesso disegno ---------- */
const parts = [], pops = [];
const KIND = { boom: [70, 520, 1.1, ['#ff7a2b', '#ffd24a', '#fff', '#a978ff'], 7], neve: [16, 190, .6, ['#fff', '#cfe4ee'], 4], colpo: [22, 260, .6, ['#9bd13c', '#fff', '#ffd24a'], 5], stelle: [18, 220, .8, ['#ffd24a', '#fff3b8'], 5], botta: [8, 130, .35, ['#fff', '#ffd24a'], 3] };
export function burst(kind, x, y, seed, t, col) {
  const [n, v, life, cols, r] = KIND[kind] || KIND.colpo, R = rng(seed);
  for (let i = 0; i < n; i++) { const a = R() * TAU, q = v * (.25 + R() * .75); parts.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, t, l: life * (.5 + R() * .5), r: r * (.5 + R()), c: col && R() < .5 ? col : cols[R() * cols.length | 0] }); }
  if (parts.length > 700) parts.splice(0, parts.length - 700);
}
export function pop(s, x, y, t, col = '#ffd24a') { pops.push({ s, x, y, t, col }); }
export function clearFx() { parts.length = pops.length = 0; }
export function drawFx(c, t, upright) {
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i], a = t - p.t; if (a > p.l) { parts.splice(i, 1); continue; } if (a < 0) continue; const k = (1 - Math.exp(-2.6 * a)) / 2.6; c.globalAlpha = 1 - a / p.l; circ(c, p.x + p.vx * k, p.y + p.vy * k + 90 * a * a, p.r * (1 - a / p.l * .6), p.c); }
  c.globalAlpha = 1;
  for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i], a = t - p.t; if (a > 1.1) { pops.splice(i, 1); continue; } upright(p.x, p.y, () => { c.globalAlpha = Math.min(1, (1.1 - a) * 3); text(c, p.s, 0, -a * 46, 30 + Math.min(1, a * 8) * 6, p.col); c.globalAlpha = 1; }); }
}
// Fuochi d'artificio calcolati dal tempo: attraversano tutti i telefoni insieme.
export function fireworks(c, W, e, dense = 1) {
  const b = W.bb, S = Math.min(b.w, b.h), step = .34 / dense;
  for (let i = Math.max(0, Math.floor((e - 4) / step)); i * step < e; i++) {
    const R = rng(i * 7919 + 13), t = e - i * step, up = .8 + R() * .3, x = b.x + b.w * (.08 + R() * .84), y = b.y + b.h * (.1 + R() * .55), x0 = x + (R() - .5) * S * .3, y0 = b.y + b.h, col = [...COL.slice(0, 7), C.verde][R() * 8 | 0], big = S * (.22 + R() * .3), kind = R() * 3 | 0;
    if (t < up) { const k = 1 - (1 - t / up) ** 2; for (let j = 0; j < 7; j++) { const q = Math.max(0, k - j * .025); circ(c, x0 + (x - x0) * q, y0 + (y - y0) * q, 4 - j * .5, `rgba(255,220,130,${1 - j / 7})`); } continue; }
    const a = t - up, L = 2.2; if (a > L) continue;
    const n = kind === 2 ? 60 : 44, g = (1 - Math.exp(-3 * a)) * big; if (a < .14) circ(c, x, y, big * .2, 'rgba(255,255,230,.5)');
    for (let j = 0; j < n; j++) { const an = j / n * TAU + i, q = kind === 0 ? 1 - (j % 2) * .45 : kind === 1 ? .55 + .45 * Math.abs(Math.sin(an * 2.5)) : .2 + R() * .8; c.globalAlpha = Math.max(0, 1 - a / L) * (a > 1.2 && (j + (t * 20 | 0)) % 3 ? .4 : 1); const px = x + Math.cos(an) * g * q, py = y + Math.sin(an) * g * q + a * a * S * .06; circ(c, px, py, 5.6 - a * 1.7, j % 3 ? col : '#fff6d0'); }
    c.globalAlpha = 1;
  }
}
