// La stella filante della calibrazione.
// Chiara e puntinata = il tocco sentito da questo telefono. Accesa = la strada che il dito dovrebbe aver fatto secondo
// la disposizione calcolata: se sul secondo telefono le due si sovrappongono, posizione e verso sono giusti.
import { COL, star } from './art.js';
import { toLocal } from './world.js';
const DURA = 6500, CORSA = 1100, ATTESA = 2600;
let tracce = [], esito = null, sporco = false;
export const pulisci = () => { tracce = []; esito = null; };
export const aggiungi = (p, t) => { tracce.push({ p, t }); if (tracce.length > 6) tracce.shift(); };
export const riuscita = e => { esito = e; }; // {T, p:[[x,y]...]} in coordinate del tavolo
export const fallita = t => { for (const s of tracce) if (t - s.t < ATTESA) s.no = t; };
const alone = (c, x, y, r, col, a) => { c.globalAlpha = a * .22; c.fillStyle = col; for (const k of [1, .62, .34]) { c.beginPath(); c.arc(x, y, r * k, 0, 7); c.fill(); } };
const linea = (c, p) => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); };
function toccata(c, p, col, a, t) {
  const z = p.at(-1), fermo = Math.hypot(z[0] - p[0][0], z[1] - p[0][1]) < 25; c.lineCap = c.lineJoin = 'round';
  if (!fermo) { c.strokeStyle = col; c.globalAlpha = a * .2; c.lineWidth = 26; linea(c, p); c.globalAlpha = a * .9; c.lineWidth = 5; c.setLineDash([1, 13]); linea(c, p); c.setLineDash([]); }
  else { c.strokeStyle = col; c.globalAlpha = a * .8; c.lineWidth = 3; c.beginPath(); c.arc(z[0], z[1], 34 + Math.sin(t / 130) * 5, 0, 7); c.stroke(); }
  alone(c, z[0], z[1], 34, col, a); c.globalAlpha = a; star(c, z[0], z[1], 13, col, t / 400);
}
// c = tela sopra la scheda (pixel dello schermo), vivi = tracce dei diti ancora appoggiati, t = orologio comune
export function disegna(c, w, h, vivi, dev, t) {
  tracce = tracce.filter(s => t - s.t < (esito && s.t > esito.T - 3000 ? DURA : ATTESA)); if (esito && t - esito.T > DURA) esito = null;
  const ora = tracce.length || vivi.length || esito; if (!ora && !sporco) return; c.clearRect(0, 0, w, h); sporco = !!ora; if (!ora) return;
  c.save();
  if (esito && t >= esito.T && dev) {
    const p = esito.p.map(q => toLocal(dev, q[0], q[1])), L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const tot = L.at(-1) || 1, eta = t - esito.T, k = Math.min(1, eta / CORSA), testa = tot * k, a = Math.min(1, (DURA - eta) / 900);
    const punto = d => { let i = 1; while (i < p.length - 1 && L[i] < d) i++; const f = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f]; };
    c.lineCap = 'round'; c.strokeStyle = '#ffd24a'; const fatta = [...p.filter((_, i) => L[i] < testa), punto(testa)];
    c.globalAlpha = a * .18; c.lineWidth = 34; linea(c, fatta); c.globalAlpha = a * .95; c.lineWidth = 4; linea(c, fatta);
    for (let d = 14, i = 0; d < testa; d += 38, i++) { const [x, y] = punto(d), on = .65 + .35 * Math.sin(t / 170 + i * 1.7), col = COL[[0, 1, 2, 6][i % 4]]; alone(c, x, y, 24, col, a * on); c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); }
    if (k < 1) for (let j = 0; j < 14; j++) { const [x, y] = punto(Math.max(0, testa - j * 13)); c.globalAlpha = (1 - j / 14) * .8; star(c, x + Math.sin(j * 7 + t / 60) * j * .8, y + Math.cos(j * 5 + t / 70) * j * .8, 15 - j, '#fff3b8', j + t / 200); }
    const [x, y] = punto(testa); alone(c, x, y, k < 1 ? 60 : 40, '#ffd24a', a); c.globalAlpha = a; star(c, x, y, k < 1 ? 26 : 20, '#ffd24a', t / 350);
  }
  // il tocco sentito sta sopra, così si vede se coincide
  for (const s of tracce) toccata(c, s.p, s.no ? '#ff4a5a' : '#ffffff', Math.min(1, ((esito && s.t > esito.T - 3000 ? DURA : ATTESA) - (t - s.t)) / 700), t);
  for (const p of vivi) toccata(c, p, '#fff3b8', 1, t);
  c.restore();
}
