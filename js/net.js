// Rete: i telefoni si trovano tramite broker MQTT pubblici, poi parlano direttamente (WebRTC).
// Se il collegamento diretto non riesce, gli stessi broker fanno da ponte.
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
const PRE = 'grugno-capodanno-v1/';
const rid = () => Math.random().toString(36).slice(2, 10);
const enc = new TextEncoder(), dec = new TextDecoder();

class Mqtt { // client MQTT 3.1.1 minimo, QoS 0
  constructor(url, onUp, onMsg) { this.url = url; this.onUp = onUp; this.onMsg = onMsg; this.up = false; this.dead = false; this.wait = 1000; this.open(); }
  open() {
    if (this.dead) return;
    let ws; try { ws = new WebSocket(this.url, 'mqtt'); } catch { return this.retry(); }
    this.ws = ws; ws.binaryType = 'arraybuffer'; this.buf = new Uint8Array(0);
    const guard = setTimeout(() => { if (!this.up) ws.close(); }, 9000);
    ws.onopen = () => this.pkt(0x10, [...this.str('MQTT'), 4, 2, 0, 50, ...this.str('gr' + rid() + rid())]);
    ws.onmessage = e => this.feed(new Uint8Array(e.data));
    ws.onclose = () => { clearTimeout(guard); clearInterval(this.ka); this.up = false; this.retry(); };
    ws.onerror = () => { };
  }
  retry() { if (this.dead) return; clearTimeout(this.rt); this.rt = setTimeout(() => this.open(), this.wait); this.wait = Math.min(this.wait * 1.7, 12000); }
  str(s) { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  pkt(type, head, body) {
    if (this.ws?.readyState !== 1) return;
    let n = head.length + (body?.length || 0); const L = [];
    do { let d = n % 128; n = n >> 7; if (n) d |= 128; L.push(d); } while (n);
    const out = new Uint8Array(1 + L.length + head.length + (body?.length || 0));
    out[0] = type; out.set(L, 1); out.set(head, 1 + L.length); if (body) out.set(body, 1 + L.length + head.length);
    this.ws.send(out);
  }
  feed(chunk) {
    const b = new Uint8Array(this.buf.length + chunk.length); b.set(this.buf); b.set(chunk, this.buf.length);
    let o = 0;
    for (;;) {
      let i = o + 1, m = 1, n = 0, d;
      if (b.length < o + 2) break;
      do { if (i >= b.length) { this.buf = b.slice(o); return; } d = b[i++]; n += (d & 127) * m; m *= 128; } while (d & 128);
      if (b.length < i + n) break;
      const t = b[o] >> 4;
      if (t === 2) { if (b[i + 1] === 0) { this.up = true; this.wait = 1000; this.ka = setInterval(() => this.pkt(0xC0, []), 25000); this.onUp(this); } else this.ws.close(); }
      else if (t === 3) { const tl = b[i] << 8 | b[i + 1]; this.onMsg(dec.decode(b.subarray(i + 2, i + 2 + tl)), b.subarray(i + 2 + tl, i + n)); }
      o = i + n;
    }
    this.buf = b.slice(o);
  }
  sub(t) { this.pkt(0x82, [0, 1, ...this.str(t), 0]); }
  pub(t, payload) { this.pkt(0x30, this.str(t), payload); }
  close() { this.dead = true; clearTimeout(this.rt); try { this.ws.close(); } catch { } }
}

class Bus { // stesso messaggio su tutti i broker, il doppione si scarta
  constructor(local, onMsg, onUp) {
    this.topics = new Set(); this.seen = new Set(); this.old = new Set(); this.me = rid(); this.n = 0; this.onMsg = onMsg;
    if (local) { this.bc = new BroadcastChannel('grugno'); this.bc.onmessage = e => { if (this.topics.has(e.data[0])) onMsg(e.data[0], JSON.parse(e.data[1])); }; setTimeout(onUp, 0); }
    else this.cl = BROKERS.map(u => new Mqtt(u, c => { this.topics.forEach(t => c.sub(PRE + t)); onUp(); }, (t, p) => {
      let o; try { o = JSON.parse(dec.decode(p)); } catch { return; }
      if (!o || this.seen.has(o._) || this.old.has(o._)) return;
      this.seen.add(o._); if (this.seen.size > 600) { this.old = this.seen; this.seen = new Set(); }
      onMsg(t.slice(PRE.length), o);
    }));
  }
  get up() { return !!this.bc || this.cl.some(c => c.up); }
  sub(t) { this.topics.add(t); this.cl?.forEach(c => c.up && c.sub(PRE + t)); }
  pub(t, o) {
    if (this.bc) return this.bc.postMessage([t, JSON.stringify(o)]);
    const b = enc.encode(JSON.stringify({ ...o, _: this.me + this.n++ })); this.cl.forEach(c => c.up && c.pub(PRE + t, b));
  }
  close() { this.bc?.close(); this.cl?.forEach(c => c.close()); }
}

const gathered = pc => new Promise(r => {
  if (pc.iceGatheringState === 'complete') return r();
  const t = setTimeout(r, 1500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } });
});
const parse = f => e => { let m; try { m = JSON.parse(e.data); } catch { return; } f(m); };

export class HostNet {
  constructor({ code, local, onMsg, onUp }) {
    this.code = code; this.peers = {}; this.onMsg = onMsg; this.bn = 0; this.bs = rid(); // la sigla cambia se il master ricarica: i nuovi numeri non sembrano messaggi già visti
    this.bus = new Bus(local, (t, o) => this.recv(o), () => onUp?.());
    this.bus.sub(code + '/h');
  }
  peer(id) { return this.peers[id] ??= { id, t: 0 }; }
  p2p(id) { return this.peers[id]?.r?.readyState === 'open'; }
  async recv(o) {
    if (typeof o.f !== 'string' || !o.f || o.f.length > 40) return;
    const p = this.peer(o.f); p.t = Date.now();
    if (o.k === 'hi') { if (p.s !== o.s) { p.s = o.s; p.pc?.close(); p.pc = p.r = p.u = null; } this.bus.pub(this.code + '/g/' + o.f, { k: 'ok' }); }
    else if (o.k === 'm') this.onMsg(o.f, o.m);
    else if (o.k === 'offer') {
      try {
        p.pc?.close(); const pc = p.pc = new RTCPeerConnection({ iceServers: ICE });
        pc.ondatachannel = e => {
          const c = e.channel; if (c.label === 'r') p.r = c; else p.u = c;
          c.onmessage = parse(m => { p.t = Date.now(); this.onMsg(o.f, m); });
        };
        await pc.setRemoteDescription({ type: 'offer', sdp: o.sdp });
        await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc);
        this.bus.pub(this.code + '/g/' + o.f, { k: 'answer', sdp: pc.localDescription.sdp, n: o.n });
      } catch (e) { console.warn('rtc host', e); }
    }
  }
  send(id, m, fast) {
    const p = this.peers[id]; if (!p) return;
    if (this.p2p(id)) { const c = fast && p.u?.readyState === 'open' ? p.u : p.r; if (fast && c.bufferedAmount > 60000) return; try { c.send(JSON.stringify(m)); return; } catch { } }
    this.bus.pub(this.code + '/g/' + id, { k: 'm', m });
  }
  relays(ids) { return ids.filter(i => !this.p2p(i)); }
  cast(ids, m, fast) {
    const o = { ...m, _b: this.bs + ++this.bn }, rel = this.relays(ids), s = JSON.stringify(o);
    for (const id of ids) if (!rel.includes(id)) { const p = this.peers[id], c = fast && p.u?.readyState === 'open' ? p.u : p.r; if (fast && c.bufferedAmount > 60000) continue; try { c.send(s); } catch { } }
    if (rel.length) this.bus.pub(this.code + '/all', { k: 'm', m: o });
  }
  close() { Object.values(this.peers).forEach(p => p.pc?.close()); this.bus.close(); }
}

export class GuestNet {
  constructor({ code, id, local, onMsg, onOk }) {
    this.code = code; this.id = id; this.local = local; this.onMsg = onMsg; this.onOk = onOk; this.ok = false; this.seen = new Set();
    this.bus = new Bus(local, (t, o) => this.recv(o), () => this.hi());
    this.bus.sub(code + '/g/' + id); this.bus.sub(code + '/all');
    this.timer = setInterval(() => { if (!this.ok) this.hi(); else if (!this.direct && !local && Date.now() - (this.tried || 0) > 9000) this.rtc(); }, 1500);
  }
  get direct() { return this.r?.readyState === 'open'; }
  hi() { this.bus.pub(this.code + '/h', { k: 'hi', f: this.id, s: this.s ??= rid() }); }
  got(m) {
    if (m._b) { if (this.seen.has(m._b)) return; this.seen.add(m._b); if (this.seen.size > 800) this.seen = new Set([...this.seen].slice(-400)); }
    this.onMsg(m);
  }
  recv(o) {
    if (o.k === 'ok') { if (!this.ok) { this.ok = true; this.seen.clear(); this.onOk(); if (!this.local && !this.direct) this.rtc(); } }
    else if (o.k === 'm') this.got(o.m);
    else if (o.k === 'answer' && o.n === this.on && this.pc?.signalingState === 'have-local-offer') this.pc.setRemoteDescription({ type: 'answer', sdp: o.sdp }).catch(() => { });
  }
  async rtc() {
    this.tried = Date.now(); if (!window.RTCPeerConnection) return;
    try {
      this.pc?.close(); const pc = this.pc = new RTCPeerConnection({ iceServers: ICE });
      this.r = pc.createDataChannel('r'); this.u = pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 });
      this.r.onmessage = this.u.onmessage = parse(m => this.got(m));
      await pc.setLocalDescription(await pc.createOffer()); await gathered(pc);
      if (this.pc !== pc) return;
      this.bus.pub(this.code + '/h', { k: 'offer', f: this.id, sdp: pc.localDescription.sdp, n: this.on = rid() });
    } catch (e) { console.warn('rtc', e); }
  }
  send(m, fast) {
    if (this.direct) { try { (fast && this.u.readyState === 'open' ? this.u : this.r).send(JSON.stringify(m)); return; } catch { } }
    this.bus.pub(this.code + '/h', { k: 'm', f: this.id, m });
  }
  restart() { this.ok = false; this.s = null; this.pc?.close(); this.r = null; this.hi(); }
  close() { clearInterval(this.timer); this.pc?.close(); this.bus.close(); }
}
