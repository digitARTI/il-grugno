// Suoni sintetizzati, musichette di pubblico dominio e voce del Grugno (sintesi vocale del telefono).
let A = null, out, mus, noise, timer = null, voice = null;
export const opt = { sfx: true, musica: true, voce: true };

export function unlock() {
  if (A) { if (A.state !== 'running') A.resume(); return; }
  const K = window.AudioContext || window.webkitAudioContext; if (!K) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }
  A = new K(); out = A.createGain(); out.gain.value = .8;
  const cmp = A.createDynamicsCompressor(); out.connect(cmp).connect(A.destination);
  mus = A.createGain(); mus.gain.value = .16; mus.connect(out);
  noise = A.createBuffer(1, A.sampleRate, A.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  A.resume();
  if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); pick(); speechSynthesis.onvoiceschanged = pick; }
}
function pick() { const v = speechSynthesis.getVoices().filter(x => /^it/i.test(x.lang)); voice = v.find(x => /luca|cosimo|diego|giuseppe|rocko|male|grandpa/i.test(x.name)) || v[0] || null; }

function tone(f, d, o = {}) {
  const t = A.currentTime + (o.at || 0), g = A.createGain(), q = A.createOscillator(); q.type = o.type || 'triangle'; q.frequency.setValueAtTime(f, t); if (o.to) q.frequency.exponentialRampToValueAtTime(o.to, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v ?? .3, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); q.connect(g).connect(o.bus || out); q.start(t); q.stop(t + d + .02);
}
function hiss(d, f, o = {}) {
  const t = A.currentTime + (o.at || 0), s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; s.loop = true; b.type = o.type || 'bandpass'; b.Q.value = o.q || 1; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + d);
  g.gain.setValueAtTime(o.v ?? .3, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + d);
}
function growl(d, f = 85, v = .5) { // grugnito: dente di sega tremolante attraverso due formanti
  const t = A.currentTime, s = A.createOscillator(), l = A.createOscillator(), lg = A.createGain(), g = A.createGain(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f * 1.25, t); s.frequency.linearRampToValueAtTime(f * .8, t + d); l.frequency.value = 27; lg.gain.value = f * .3; l.connect(lg).connect(s.frequency);
  for (const [F, q] of [[520, 5], [1050, 8]]) { const b = A.createBiquadFilter(); b.type = 'bandpass'; b.frequency.setValueAtTime(F, t); b.frequency.linearRampToValueAtTime(F * .6, t + d); b.Q.value = q; s.connect(b).connect(g); }
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .05); g.gain.linearRampToValueAtTime(0, t + d); g.connect(out); s.start(t); l.start(t); s.stop(t + d); l.stop(t + d);
}
const S = {
  tic: () => tone(1100, .05, { type: 'square', v: .08 }), tac: () => tone(620, .09, { type: 'square', v: .14 }),
  bip: () => tone(660, .16, { type: 'square', v: .16 }), via: () => { tone(990, .5, { type: 'square', v: .18 }); tone(1320, .5, { v: .2 }); },
  boing: () => tone(230, .16, { to: 420, v: .25 }), scudo: () => { tone(740, .14, { to: 1100, v: .25 }); hiss(.06, 3000, { v: .15 }); },
  lancio: () => hiss(.18, 700, { to: 2600, v: .3 }), splat: () => { hiss(.16, 1500, { to: 300, v: .5 }); tone(170, .1, { to: 70, v: .3 }); },
  boom: () => { hiss(.9, 900, { to: 60, type: 'lowpass', v: 1.1 }); tone(130, .7, { to: 28, type: 'sine', v: .9 }); },
  moneta: () => { tone(988, .08, { type: 'square', v: .12 }); tone(1319, .3, { type: 'square', v: .12, at: .08 }); },
  oro: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, .25, { type: 'square', v: .12, at: i * .06 })),
  salto: () => tone(260, .16, { to: 640, type: 'square', v: .1 }), ahi: () => tone(420, .3, { to: 110, type: 'sawtooth', v: .2 }),
  gelo: () => [2200, 1800, 2600].forEach((f, i) => tone(f, .25, { v: .1, at: i * .05, type: 'sine' })),
  sasso: () => { tone(420, .07, { type: 'square', v: .15 }); hiss(.05, 1800, { v: .35 }); },
  puff: () => { hiss(.2, 1200, { to: 400, v: .35 }); tone(500, .18, { to: 1500, v: .15 }); },
  grugno: () => growl(.55), ringhio: () => growl(1.1, 62, .8), verso: () => growl(.28, 130, .4),
  fuoco: () => { hiss(.7, 1800, { to: 120, type: 'lowpass', v: .45 }); tone(110, .3, { to: 40, type: 'sine', v: .35 }); },
  nota: (i = 0) => tone([523, 587, 659, 698, 784, 880, 988, 1047, 1175, 1319, 1397, 1568][i % 12], .45, { v: .3 }),
  bene: () => [523, 659, 784].forEach((f, i) => tone(f, .3, { at: i * .08, v: .22 })), male: () => [330, 262].forEach((f, i) => tone(f, .35, { type: 'sawtooth', at: i * .16, v: .14 })),
  fanfara: () => [[523, 0], [523, .14], [523, .28], [698, .42], [880, .7], [784, .9], [1047, 1.1]].forEach(([f, t]) => { tone(f, .4, { type: 'square', at: t, v: .13 }); tone(f / 2, .4, { at: t, v: .2 }); }),
};
export function play(k, a) { if (A && A.state === 'running' && opt.sfx && S[k]) S[k](a); }

// Melodie: [semitoni da do4, durata in ottavi]; null = pausa
const M = {
  jingle: [150, [4, 2], [4, 2], [4, 4], [4, 2], [4, 2], [4, 4], [4, 2], [7, 2], [0, 3], [2, 1], [4, 8], [5, 2], [5, 2], [5, 3], [5, 1], [5, 2], [4, 2], [4, 2], [4, 1], [4, 1], [4, 2], [2, 2], [2, 2], [4, 2], [2, 4], [7, 4]],
  deck: [165, [7, 3], [5, 1], [4, 2], [2, 2], [0, 2], [2, 2], [4, 2], [0, 2], [2, 1], [4, 1], [5, 1], [2, 1], [4, 3], [2, 1], [0, 2], [-1, 2], [0, 4], [null, 4]],
  // versione "Grugno": passo furtivo in minore
  furto: [118, [-3, 2], [null, 1], [-3, 1], [0, 2], [null, 2], [-1, 2], [null, 1], [-1, 1], [-4, 2], [null, 2], [-3, 1], [0, 1], [4, 2], [3, 1], [null, 1], [-4, 2], [-3, 4], [null, 4]],
  auld: [92, [-5, 2], [0, 3], [0, 1], [0, 2], [4, 2], [2, 3], [0, 1], [2, 2], [4, 2], [0, 3], [0, 1], [4, 2], [7, 2], [9, 6], [9, 2], [7, 3], [4, 1], [4, 2], [0, 2], [2, 3], [0, 1], [2, 2], [4, 2], [0, 3], [-3, 1], [-3, 2], [-5, 2], [0, 6]],
};
export function music(name) {
  clearTimeout(timer); timer = null; if (!name || !A) { music.cur = null; return; } music.cur = name;
  const [bpm, ...N] = M[name], u = 30 / bpm; let i = 0, t = A.currentTime + .1, beat = 0;
  const tick = () => {
    if (t < A.currentTime) t = A.currentTime + .05;
    while (t < A.currentTime + .6) {
      const [n, d] = N[i];
      if (opt.musica && A.state === 'running') {
        const at = t - A.currentTime;
        if (n !== null) { const f = 523.25 * 2 ** (n / 12); tone(f, d * u * .95, { type: 'square', v: .32, at, bus: mus }); tone(f * 2, d * u * .5, { type: 'sine', v: .2, at, bus: mus }); }
        for (let k = 0; k < d; k++) if ((beat + k) % 2 === 0) tone([65.4, 98][(beat + k) / 2 % 2 | 0] * (name === 'furto' ? .84 : 1) * 2, .16, { v: .5, at: at + k * u, bus: mus });
      }
      beat += d; t += d * u; i = (i + 1) % N.length;
    }
    timer = setTimeout(tick, 200);
  };
  tick();
}
export function duck(on) { if (A) mus.gain.linearRampToValueAtTime(on ? .05 : .16, A.currentTime + .2); }
export function say(s) {
  if (!opt.voce || !window.speechSynthesis || !A) return;
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(s); u.lang = 'it-IT'; if (voice) u.voice = voice; u.pitch = .15; u.rate = .95; u.volume = 1;
  u.onstart = () => duck(true); u.onend = u.onerror = () => duck(false); play('verso'); speechSynthesis.speak(u);
}
