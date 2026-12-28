// All sound is made here: every effect is rendered to a buffer once, so it starts the moment play() is called.
// Music is a slow night piece for soft bells and low strings, scheduled a few notes at a time.
const TAU = Math.PI * 2; const STORE = 'lights-out.audio';
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const noise = (seed) => { let a = seed; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x3fffffff - 1; }; };

// tone(d, rate, start, note, length, gain, partials, attack)
function tone(d, R, at, m, len, gain, parts = [[1, 1], [2, 0.3], [3, 0.1]], att = 0.004) {
  const f = hz(m); const i0 = Math.floor(at * R); const n = Math.min(d.length - i0, Math.floor(len * R));
  for (const [mul, amp] of parts) { const w = TAU * f * mul / R; if (f * mul > R * 0.45) continue; const k = Math.exp(-5 * (0.7 + mul * 0.3) / (len * R)); let e = 1; for (let i = 0; i < n; i++) { d[i0 + i] += Math.sin(w * i) * e * amp * gain * Math.min(1, i / (att * R)) * Math.min(1, (n - i) / (0.02 * R)); e *= k; } }
}
// hiss(d, rate, start, length, gain, cutoff low, cutoff high): a soft band of noise with a fast rise
function hiss(d, R, at, len, gain, lo, hi, att = 0.004, seed = 7) {
  const r = noise(seed); const i0 = Math.floor(at * R); const n = Math.min(d.length - i0, Math.floor(len * R)); let a = 0; let b = 0; const ka = 1 - Math.exp(-TAU * hi / R); const kb = 1 - Math.exp(-TAU * lo / R);
  for (let i = 0; i < n; i++) { a += ka * (r() - a); b += kb * (a - b); d[i0 + i] += (a - b) * gain * Math.min(1, i / (att * R)) * (1 - i / n) ** 2; }
}
const thud = (d, R, at, f0, f1, len, gain) => { const i0 = Math.floor(at * R); const n = Math.min(d.length - i0, Math.floor(len * R)); let p = 0; for (let i = 0; i < n; i++) { const t = i / n; p += TAU * (f1 + (f0 - f1) * Math.exp(-t * 7)) / R; d[i0 + i] += Math.sin(p) * gain * (1 - t) ** 2 * Math.min(1, i / (0.002 * R)); } };
const BELL = [[1, 0.8], [2.01, 0.5], [2.98, 0.35], [4.2, 0.22], [5.4, 0.12]]; const WOOD = [[1, 1], [2.7, 0.35], [5.2, 0.12]]; const WARM = [[1, 1], [2, 0.35], [3, 0.12], [4, 0.05]];
const SCALE = [0, 2, 4, 7, 9]; const step = (n) => 60 + SCALE[n % 5] + 12 * Math.floor(n / 5);


export const SOUNDS = {
  click: [0.09, (d, R) => { hiss(d, R, 0, 0.03, 1, 900, 5200, 0.001); thud(d, R, 0, 330, 190, 0.05, 0.5); }],
  blind: [0.16, (d, R) => { for (let i = 0; i < 4; i++) hiss(d, R, i * 0.022, 0.035, 0.8, 900, 4200, 0.002, 5 + i); }],
  wait: [0.34, (d, R) => { tone(d, R, 0, 55, 0.3, 0.5, WOOD, 0.004); tone(d, R, 0.07, 50, 0.26, 0.4, WOOD, 0.004); }],
  no: [0.18, (d, R) => { tone(d, R, 0, 48, 0.16, 0.5, WOOD); }],
  star: [1.7, (d, R) => { [79, 84, 88, 91].forEach((m, i) => tone(d, R, i * 0.09, m, 1.3, 0.24, BELL, 0.001)); }],
  done: [2.6, (d, R) => { [48, 55, 60, 64, 67, 72, 76].forEach((m, i) => tone(d, R, i * 0.075, m, 2, 0.2, WARM, 0.008)); }],
  street: [2.4, (d, R) => { [60, 64, 67, 72, 74, 79].forEach((m, i) => tone(d, R, i * 0.11, m, 1.6, 0.24, BELL, 0.002)); }],
  figure: [3, (d, R) => { [67, 71, 74, 79, 83, 86].forEach((m, i) => tone(d, R, i * 0.16, m, 2, 0.2, BELL, 0.002)); }],
  buy: [0.7, (d, R) => { thud(d, R, 0, 240, 120, 0.1, 0.5); tone(d, R, 0.03, 79, 0.5, 0.26, BELL, 0.001); tone(d, R, 0.11, 84, 0.5, 0.24, BELL, 0.001); }],
  lever: [0.4, (d, R) => { thud(d, R, 0, 170, 70, 0.2, 0.8); hiss(d, R, 0, 0.07, 0.9, 400, 3000); hiss(d, R, 0.1, 0.06, 0.6, 700, 4000, 0.002, 9); }],
  whoosh: [0.5, (d, R) => { hiss(d, R, 0, 0.45, 1.3, 200, 1300, 0.16); }],
  meteor: [1.5, (d, R) => { hiss(d, R, 0, 0.9, 0.5, 1800, 7000, 0.3); [96, 91, 88, 84].forEach((m, i) => tone(d, R, 0.05 + i * 0.07, m, 1, 0.16, BELL, 0.002)); }],
  end: [8, (d, R) => { [36, 43, 48, 52, 55, 60, 64, 67, 71, 74, 79, 83].forEach((m, i) => tone(d, R, i * 0.3, m, 4.4, 0.17, WARM, 0.012)); }],
};
// One step of a chain: the longer it runs, the higher it climbs.
export const STEPS = 20;
for (let i = 0; i < STEPS; i++) SOUNDS[`go${i}`] = [0.55, (d, R) => { tone(d, R, 0, step(i), 0.5, 0.42, [[1, 1], [2, 0.24], [3.9, 0.16], [6.2, 0.05]], 0.002); hiss(d, R, 0, 0.03, 0.4, 900, 5000, 0.001); }];

const QUIET = { click: 0.42, blind: 0.3, wait: 0.5, no: 0.5, whoosh: 0.3, lever: 0.6 };
export function render(name, rate) { const [len, fn] = SOUNDS[name]; const d = new Float32Array(Math.ceil(len * rate)); fn(d, rate); let peak = 0; for (const v of d) peak = Math.max(peak, Math.abs(v)); const top = QUIET[name] || (name.startsWith('go') ? 0.52 : 0.62); if (peak) for (let i = 0; i < d.length; i++) d[i] *= top / peak; return d; }
export function renderNote(m, rate) { const d = new Float32Array(Math.ceil(4.6 * rate)); tone(d, rate, 0, m, 4.5, 0.5, [[1, 1], [2, 0.2], [3, 0.12], [4.02, 0.04]], m < 56 ? 0.5 : 0.02); return d; }

// Eight slow bars: a low note, a soft chord, and now and then a bell above it.
const BARS = [[41, 60, 64, 67, 72], [45, 60, 64, 67, 71], [38, 57, 62, 65, 72], [43, 59, 62, 65, 69], [41, 57, 60, 64, 67], [40, 55, 59, 64, 67], [45, 57, 60, 64, 71], [43, 57, 60, 62, 67]]; const BAR = 5.2;

export class Audio {
  constructor() { this.on = true; this.music = true; try { const s = JSON.parse(localStorage.getItem(STORE)); if (s) { this.on = s.on !== false; this.music = s.music !== false; } } catch { /* no storage */ } this.buf = {}; this.notes = {}; this.log = []; }
  store() { try { localStorage.setItem(STORE, JSON.stringify({ on: this.on, music: this.music })); } catch { /* no storage */ } }
  // Browsers only allow sound after a click, so the first press starts it.
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; this.ctx = new C({ latencyHint: 'interactive' }); const c = this.ctx;
    this.out = c.createGain(); this.out.gain.value = this.on ? 0.9 : 0; this.out.connect(c.destination); this.sfx = c.createGain(); this.sfx.gain.value = 0.8; this.sfx.connect(this.out); this.mus = c.createGain(); this.mus.gain.value = this.music ? 0.34 : 0; this.mus.connect(this.out);
    const make = (d) => { const b = c.createBuffer(1, d.length, c.sampleRate); b.copyToChannel(d, 0); return b; };
    const names = Object.keys(SOUNDS); const first = ['click', 'blind', 'wait', 'whoosh', 'go0', 'go1', 'go2', 'go3']; for (const n of first) this.buf[n] = make(render(n, c.sampleRate));
    const rest = names.filter((n) => !this.buf[n]); const more = () => { for (let i = 0; i < 2 && rest.length; i++) { const n = rest.shift(); if (!this.buf[n]) this.buf[n] = make(render(n, c.sampleRate)); } if (rest.length) setTimeout(more, 12); }; setTimeout(more, 30); this.make = make;
    this.bar = 0; this.nextAt = c.currentTime + 1.5; clearInterval(this.timer); this.timer = setInterval(() => this.schedule(), 700);
    document.addEventListener('visibilitychange', () => { if (document.hidden) c.suspend(); else c.resume(); });
  }
  play(name, gain = 1, rate = 1) {
    if (!this.ctx || !this.on) return; if (!this.buf[name]) { if (!SOUNDS[name]) return; this.buf[name] = this.make(render(name, this.ctx.sampleRate)); }
    const s = this.ctx.createBufferSource(); s.buffer = this.buf[name]; s.playbackRate.value = rate; const g = this.ctx.createGain(); g.gain.value = gain; s.connect(g); g.connect(this.sfx); s.start(); if (this.log.length < 400) this.log.push(name);
  }
  // Step j of n: short chains climb by single steps, long ones spread over the whole range.
  go(j, n, size) { const i = n <= STEPS ? j : Math.round((j / (n - 1)) * (STEPS - 1)); this.play(`go${i}`, Math.min(1, 0.55 + size * 0.05)); }
  note(m, at, gain) { if (!this.notes[m]) this.notes[m] = this.make(renderNote(m, this.ctx.sampleRate)); const s = this.ctx.createBufferSource(); s.buffer = this.notes[m]; const g = this.ctx.createGain(); g.gain.value = gain; s.connect(g); g.connect(this.mus); s.start(at); }
  schedule() {
    const c = this.ctx; if (!c || c.state !== 'running' || !this.on || !this.music) { if (c) this.nextAt = Math.max(this.nextAt, c.currentTime + 0.3); return; }
    if (this.nextAt < c.currentTime) this.nextAt = c.currentTime + 0.1;
    while (this.nextAt < c.currentTime + 1.6) { const ch = BARS[this.bar % 8]; const t = this.nextAt; const r = Math.random; this.note(ch[0], t, 0.7); ch.slice(1).forEach((m, k) => { if (r() < 0.85) this.note(m, t + 0.5 + k * 0.42 + r() * 0.08, 0.24 + r() * 0.08); }); if (this.bar > 3 && r() < 0.6) this.note(ch[1 + Math.floor(r() * 4)] + 12, t + 2.8 + r() * 1.2, 0.22); this.bar++; this.nextAt += BAR; }
  }
  set(what, v) { this[what] = v; this.store(); if (!this.ctx) return; const t = this.ctx.currentTime; if (what === 'on') this.out.gain.setTargetAtTime(v ? 0.9 : 0, t, 0.02); else this.mus.gain.setTargetAtTime(v ? 0.34 : 0, t, 0.2); }
}
