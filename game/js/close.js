// One building, close up. Painted once; after that only the windows that change are painted again.
import { PLANS } from './logic.js';
import { LIT, TUCKED, DARK } from './building.js';
import { streetOf } from './data.js';
import { WALLS, Windows, grain, mix } from './paint.js';

export const AREA = { x: 50, y: 84, w: 868, h: 604 }; // where a building may stand
const FADE = 0.3;

export class Close {
  constructor(base, top, wake) { this.base = base; this.top = top; this.wake = wake; this.i = -1; this.shown = null; this.fades = []; this.queue = []; this.time = 0; this.pick = []; this.hover = -1; this.beat = 0; this.links = []; }

  size(scale) { this.s = Math.min(2, Math.max(1, scale)); for (const c of [this.base, this.top]) { c.width = 1280 * this.s; c.height = 720 * this.s; } if (this.i >= 0) this.set(this.i, this.shown); }

  set(i, st) {
    this.i = i; const p = PLANS[i]; this.p = p; this.shown = st.slice(); this.fades = []; this.queue = [];
    this.ch = Math.min(46, AREA.h / p.h, (AREA.w / p.w) * 1.06); this.cw = Math.min(this.ch * 1.1, AREA.w / p.w, 48);
    this.x = AREA.x + (AREA.w - p.w * this.cw) / 2; this.y = AREA.y + AREA.h - p.h * this.ch;
    const wall = WALLS[streetOf(i)]; this.wall = wall; this.lib = new Windows(this.cw, this.ch, this.s, wall); this.paint();
  }

  rect(k) { return [this.x + (k % this.p.w) * this.cw, this.y + Math.floor(k / this.p.w) * this.ch]; }
  mid(k) { const [x, y] = this.rect(k); return [x + this.cw / 2, y + this.ch / 2]; }

  paint() {
    const c = this.base.getContext('2d'); c.setTransform(this.s, 0, 0, this.s, 0, 0); c.clearRect(0, 0, 1280, 720); const { p, x, y, cw, ch } = this; const t = []; for (let a = 0; a < p.w; a++) { let b = 0; while (b < p.h && p.rows[b][a] === ' ') b++; t.push(b); }
    // Dark roofs left and right, so that the building stands in a town. Nobody lives there.
    c.fillStyle = 'rgba(15,26,68,.94)'; c.beginPath(); c.moveTo(-4, 724); for (let a = 0, bx = -4; bx < 1290; a++) { const w = 58 + ((a * 37 + this.i * 13) % 5) * 17; const h = 92 + ((a * 53 + this.i * 29) % 7) * 13; c.lineTo(bx, 720 - h); if (a % 4 === 1) { c.lineTo(bx + w / 2, 720 - h - 20); } c.lineTo(bx + w, 720 - h); bx += w; } c.lineTo(1290, 724); c.fill();
    const m = Math.min(12, cw * 0.4); c.beginPath(); c.moveTo(x - m, 721); t.forEach((b, a) => { c.lineTo(x + a * cw - (a ? 0 : m), y + b * ch - m); c.lineTo(x + (a + 1) * cw + (a === p.w - 1 ? m : 0), y + b * ch - m); }); c.lineTo(x + p.w * cw + m, 721); c.closePath();
    c.fillStyle = this.wall; c.fill(); c.lineWidth = 2; c.strokeStyle = '#080f2a'; c.stroke(); c.save(); c.clip();
    const g = c.createLinearGradient(x, 0, x + p.w * cw, 0); g.addColorStop(0, 'rgba(255,255,255,.05)'); g.addColorStop(1, 'rgba(0,0,20,.16)'); c.fillStyle = g; c.fillRect(0, 0, 1280, 720); c.fillStyle = mix(this.wall, '#8fa3dd', 0.35); t.forEach((b, a) => c.fillRect(x + a * cw - m, y + b * ch - m, cw + m * 2, 3)); c.restore();
    for (const k of p.cells) this.cell(c, k, this.shown[k]);
    // Doors where the ground floor has no windows.
    for (let a = 0; a < p.w; a++) if (t[a] < p.h - 1 && p.rows[p.h - 1][a] === ' ') { const [dx, dy] = this.rect((p.h - 1) * p.w + a); c.fillStyle = '#0e1738'; c.fillRect(dx + cw * 0.12, dy + ch * 0.05, cw * 0.76, ch * 1.4); c.fillStyle = '#5c2a36'; c.fillRect(dx + cw * 0.2, dy + ch * 0.14, cw * 0.6, ch * 1.3); }
    c.save(); c.globalCompositeOperation = 'source-atop'; grain(c, 1280, 720, 0.3); c.restore();
  }

  img(k, state) { return this.lib.get(this.p.ch[k], state, this.p.ch[k] === '.' && this.p.watched.has(k), this.p.kind[k] === 'tv' || this.p.kind[k] === 'party' ? this.beat : 0, k * 7 + (k >> 3)); }
  cell(c, k, state, a = 1) { const [x, y] = this.rect(k); c.globalAlpha = a; c.drawImage(this.img(k, state), x, y, this.cw, this.ch); c.globalAlpha = 1; }

  // ---- change
  // Waves go out one after another. Returns how long it takes.
  play(e, note) {
    for (const k of e.ids) if (this.shown[k] === LIT) { this.shown[k] = TUCKED; this.cell(this.base.getContext('2d'), k, TUCKED); }
    const n = e.waves.length; const step = Math.max(0.045, Math.min(0.13, 2.6 / Math.max(1, n))); const from = Math.max(this.time + 0.02, this.queue.length ? this.queue.at(-1).at + step : 0);
    e.waves.forEach((w, j) => this.queue.push({ at: from + j * step, cells: w, j, n, note })); this.wake(); return from - this.time + n * step;
  }

  tick(dt) {
    this.time += dt; const c = this.base.getContext('2d');
    while (this.queue.length && this.queue[0].at <= this.time) { const q = this.queue.shift(); for (const k of q.cells) { this.shown[k] = DARK; this.fades.push({ k, t: 0 }); } q.note?.(q); }
    this.fades = this.fades.filter((f) => { f.t += dt; const t = Math.min(1, f.t / FADE); this.cell(c, f.k, DARK); if (t < 1) this.cell(c, f.k, TUCKED, (1 - t) ** 1.5); if (t < 0.5) { const [x, y] = this.rect(f.k); c.globalAlpha = (0.5 - t) * 0.9; c.fillStyle = '#fff3cf'; c.fillRect(x + this.cw * 0.12, y + this.ch * 0.09, this.cw * 0.76, this.ch * 0.78); c.globalAlpha = 1; } return t < 1; });
    this.overlay(); return this.queue.length > 0 || this.fades.length > 0;
  }

  get busy() { return this.queue.length > 0 || this.fades.length > 0; }

  // Televisions and parties change a little, twice a second. Only those windows are painted.
  life() { if (this.i < 0) return; this.beat ^= 1; const c = this.base.getContext('2d'); for (const k of this.p.cells) if (this.shown[k] === LIT && (this.p.kind[k] === 'tv' || this.p.kind[k] === 'party') && !this.pick.includes(k)) this.cell(c, k, LIT); }

  // What the hand holds: blinds come down at once, and go up again if the player thinks better of it.
  hold(ids) { const c = this.base.getContext('2d'); for (const k of this.pick) if (!ids.includes(k)) this.cell(c, k, this.shown[k]); for (const k of ids) if (!this.pick.includes(k)) this.cell(c, k, TUCKED); this.pick = [...ids]; this.overlay(); }

  overlay() {
    const c = this.top.getContext('2d'); c.setTransform(this.s, 0, 0, this.s, 0, 0); c.clearRect(0, 0, 1280, 720); if (this.i < 0) return; const { cw, ch } = this;
    const ring = (k, col, w = 2) => { const [x, y] = this.rect(k); c.strokeStyle = col; c.lineWidth = w; c.strokeRect(x + 1.5, y + 1, cw - 3, ch - 3); };
    if (this.kind) { // sweeping one kind: the others step back
      c.fillStyle = 'rgba(8,14,44,.5)'; for (const k of this.p.cells) if (this.shown[k] === LIT && this.p.kind[k] !== this.kind) { const [x, y] = this.rect(k); c.fillRect(x, y, cw, ch); }
    }
    for (const k of this.pick) ring(k, '#fff6dc', 2);
    for (const k of this.goes || []) if (!this.pick.includes(k)) ring(k, 'rgba(255,224,138,.9)', 1.6); // what letting go will also put out
    if (this.hover >= 0 && !this.pick.length) {
      const [hx, hy] = this.mid(this.hover);
      const lines = (ids, col) => { c.strokeStyle = col; c.lineWidth = 1.6; c.setLineDash([4, 3]); c.beginPath(); for (const k of ids.slice(0, 40)) { const [x, y] = this.mid(k); c.moveTo(hx, hy); c.lineTo(x, y); } c.stroke(); c.setLineDash([]); };
      if (this.by?.ids.length) { if (this.by.by !== 'hall') lines(this.by.ids, 'rgba(255,120,130,.95)'); for (const k of this.by.ids) ring(k, '#ff7886', 2.4); }
      for (const k of this.sets || []) ring(k, 'rgba(255,224,138,.85)', 1.6); ring(this.hover, '#ffffff', 2.4);
    }
  }

  // The window under a point (stage units), or -1. The wall between windows belongs to nobody, so there is room to steer.
  at(x, y) { const a = Math.floor((x - this.x) / this.cw); const b = Math.floor((y - this.y) / this.ch); if (this.i < 0 || a < 0 || b < 0 || a >= this.p.w || b >= this.p.h) return -1; const fx = (x - this.x) / this.cw - a; const fy = (y - this.y) / this.ch - b; if (fx < 0.08 || fx > 0.92 || fy < 0.06 || fy > 0.92) return -1; return this.p.at(a, b); }
  floorAt(x, y) { const b = Math.floor((y - this.y) / this.ch); return b >= 0 && b < this.p.h ? b : -1; }
}
