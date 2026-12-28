// The whole city on one screen: every one of the 10,000 windows is a real light, and the sky over it is
// the real summer sky. Nothing here moves by itself; the page says when to paint.
import { PLANS } from './logic.js';
import { DARK } from './building.js';
import { TOTAL, streetOf } from './data.js';
import { STARS, FIGURES } from './stars.js';
import { LIGHT, WALLS, grain, mix } from './paint.js';

export const W = 1280; export const H = 720;
export const CELL = 5; const TALL = 4.5; // one window in the skyline
const GAP = 13; const BASE = [512, 614, 716]; // where the three terraces stand, back to front

// Where every building stands. Streets run from the front terrace to the back.
export const PLACES = (() => {
  const out = []; const all = PLANS.map((p, i) => ({ i, w: p.w * CELL, h: p.h * TALL })); const sum = all.reduce((n, b) => n + b.w + GAP, 0);
  const rows = [[], [], []]; let row = 0; let x = 0;
  for (const b of all) { if (x + b.w * 0.5 > sum / 3 && row < 2) { row++; x = 0; } rows[row].push(b); x += b.w + GAP; }
  rows.forEach((list, r) => { // tall ones to the middle of a street would hide the order, so they stay in line
    const w = list.reduce((n, b) => n + b.w, 0); const room = W - 60 - (r === 0 ? 120 : 0); const gap = Math.min(26, (room - w) / Math.max(1, list.length - 1)); let at = (W - (r === 0 ? 120 : 0) - w - gap * (list.length - 1)) / 2;
    for (const b of list) { out[b.i] = { x: Math.round(at), y: BASE[2 - r] - b.h - 6, w: b.w, h: b.h, row: 2 - r }; at += b.w + gap; }
  });
  return out;
})();
export const HOME = { x: 1166, y: 676, w: 38, h: 40, win: [1180, 688, 10, 11] }; // yours

const COLS = ['#cfe0ff', '#f2f5ff', '#fff6dc', '#ffe3b0', '#ffc890'];
// Stars that no building stands in front of. They come out from the brightest to the faintest.
export const SEEN = (() => { const l = []; for (let i = 0; i < STARS.length; i += 4) { const x = STARS[i] / 10; const y = STARS[i + 1] / 10; if (y > 425 && PLACES.some((p) => x > p.x - 6 && x < p.x + p.w + 6 && y > p.y - 10)) continue; if (y < 470) l.push([x, y, STARS[i + 2] / 100, STARS[i + 3]]); } return l; })();
export const starsOut = (left) => (left <= 0 ? SEEN.length : Math.floor(SEEN.length * 0.97 * (1 - left / TOTAL) ** 0.9));

export class Skyline {
  constructor(sky, city, mw) { this.sky = sky; this.city = city; this.mw = mw; this.dots = COLS.map((c) => this.dot(c)); this.figures = 0; this.hoverFigure = -1; }

  size(scale) { const s = Math.min(2, Math.max(1, scale)); for (const c of [this.sky, this.city]) { c.width = W * s; c.height = H * s; } this.s = s; }

  dot(col) { const m = document.createElement('canvas'); m.width = m.height = 32; const c = m.getContext('2d'); const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(0.22, col); g.addColorStop(0.4, `${col}55`); g.addColorStop(1, `${col}00`); c.fillStyle = g; c.fillRect(0, 0, 32, 32); return m; }

  // The Milky Way sinks into the haze over the roofs, so no strip of it ends between two houses.
  milky() {
    if (this.mwSoft) return this.mwSoft; const m = document.createElement('canvas'); m.width = W; m.height = 480; const c = m.getContext('2d'); c.drawImage(this.mw, 0, 0, W, 480);
    c.globalCompositeOperation = 'destination-out'; const g = c.createLinearGradient(0, 330, 0, 470); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 330, W, 150); this.mwSoft = m; return m;
  }

  // The sky for so many lights left. City light hides it: first the haze goes, then the faint stars come, the Milky Way last.
  paintSky(left, figures = this.figures) {
    this.figures = figures; const c = this.sky.getContext('2d'); c.setTransform(this.s, 0, 0, this.s, 0, 0); const d = 1 - left / TOTAL; const glow = (1 - d) ** 1.3;
    const g = c.createLinearGradient(0, 0, 0, 620); g.addColorStop(0, mix('#050c2c', '#1f2c60', glow)); g.addColorStop(0.45, mix('#0a1a4a', '#34417a', glow)); g.addColorStop(1, mix('#1c447a', '#4a4a86', glow)); c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (glow > 0.01) { const h = c.createLinearGradient(0, 200, 0, 600); h.addColorStop(0, 'rgba(214,120,110,0)'); h.addColorStop(0.55, `rgba(222,128,104,${0.5 * glow})`); h.addColorStop(1, `rgba(244,164,86,${0.9 * glow})`); c.fillStyle = h; c.fillRect(0, 0, W, H); }
    const m = Math.max(0, (d - 0.45) / 0.55) ** 1.5; if (m > 0 && this.mw) { c.globalAlpha = (left ? 0.85 : 1) * m; c.globalCompositeOperation = 'screen'; c.drawImage(this.milky(), 0, 0, W, 480); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    const n = starsOut(left); const limit = n ? SEEN[Math.min(SEEN.length, n) - 1][2] : 0;
    for (let i = 0; i < n; i++) { const [x, y, mag, col] = SEEN[i]; const r = Math.max(1.5, 7.2 - mag * 1.02) * (left ? 1 : 1.12); c.globalAlpha = Math.min(1, 0.35 + (limit - mag) * 0.4) * Math.min(1, 1.25 - mag * 0.1); c.drawImage(this.dots[col], x - r, y - r, r * 2, r * 2); }
    c.globalAlpha = 1; for (let k = 0; k < figures; k++) this.figure(c, k, k === this.hoverFigure ? 0.95 : 0.34);
    if (glow > 0.01) { const h = c.createRadialGradient(W / 2, 640, 80, W / 2, 640, 760); h.addColorStop(0, `rgba(255,176,92,${0.4 * glow})`); h.addColorStop(0.5, `rgba(232,130,90,${0.18 * glow})`); h.addColorStop(1, 'rgba(200,110,110,0)'); c.fillStyle = h; c.fillRect(0, 0, W, H); }
    grain(c, W, H, 0.5);
  }

  figure(c, k, a) {
    c.save(); c.beginPath(); c.rect(0, 0, W, 462); c.clip(); // nothing shows between the houses
    c.globalAlpha = a; c.strokeStyle = '#f0dcb0'; c.lineWidth = 1; c.lineCap = 'round';
    for (const l of FIGURES[k].lines) for (let i = 1; i < l.length; i++) { const [x0, y0] = l[i - 1]; const [x1, y1] = l[i]; const d = Math.hypot(x1 - x0, y1 - y0); if (d < 9) continue; const e = 3.6 / d; c.beginPath(); c.moveTo(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e); c.lineTo(x1 - (x1 - x0) * e, y1 - (y1 - y0) * e); c.stroke(); }
    c.globalAlpha = Math.min(1, a * 2.2); for (const [x, y] of FIGURES[k].lines.flat()) c.drawImage(this.dots[1], x - 4, y - 4, 8, 8); // its own stars always show
    c.restore();
  }

  box(k) { const p = FIGURES[k].lines.flat(); const x = p.map((q) => q[0]); const y = p.map((q) => q[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; }

  // Which earned constellation is under the pointer: the nearest line within 14 pixels.
  figureAt(x, y) {
    let best = -1; let near = 14;
    for (let k = 0; k < this.figures; k++) for (const l of FIGURES[k].lines) for (let i = 1; i < l.length; i++) { const [ax, ay] = l[i - 1]; const [bx, by] = l[i]; const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1))); const d = Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y); if (d < near) { near = d; best = k; } }
    return best;
  }

  // ---- the city
  paintCity(game) {
    const c = this.city.getContext('2d'); c.setTransform(this.s, 0, 0, this.s, 0, 0); c.clearRect(0, 0, W, H);
    for (let row = 0; row < 3; row++) {
      const top = BASE[row] - 7; c.fillStyle = ['#1a2c5e', '#14234f', '#0d1a40'][row]; c.beginPath(); c.moveTo(0, H); c.lineTo(0, top + 5); for (let x = 0; x <= W; x += 40) c.lineTo(x, top + Math.sin(x / 170 + row * 2) * 2.4); c.lineTo(W, H); c.fill();
      PLACES.forEach((p, i) => { if (p.row === row) this.building(c, i, game); });
    }
    this.home(c, game); c.globalCompositeOperation = 'source-atop'; grain(c, W, H, 0.45); c.globalCompositeOperation = 'source-over';
  }

  outline(i) { // the top edge of a building, column by column
    const p = PLANS[i]; const t = []; for (let x = 0; x < p.w; x++) { let y = 0; while (y < p.h && p.rows[y][x] === ' ') y++; t.push(y); } return t;
  }

  building(c, i, game) {
    const p = PLANS[i]; const b = PLACES[i]; const t = this.outline(i); const wall = mix(WALLS[streetOf(i)], ['#2b4a86', '#1d3365', '#101f4a'][b.row], 0.45);
    c.fillStyle = wall; const top = (x) => b.y + t[x] * TALL - 4;
    c.beginPath(); c.moveTo(b.x - 3, b.y + b.h + 8); t.forEach((_, x) => { c.lineTo(b.x + x * CELL - (x ? 0 : 3), top(x)); c.lineTo(b.x + (x + 1) * CELL + (x === p.w - 1 ? 3 : 0), top(x)); }); c.lineTo(b.x + b.w + 3, b.y + b.h + 8); c.closePath(); c.fill(); c.strokeStyle = 'rgba(6,12,36,.75)'; c.lineWidth = 1; c.stroke();
    const hi = t.indexOf(Math.min(...t)); let end = hi; while (t[end + 1] === t[hi]) end++; const mid = b.x + ((hi + end + 1) / 2) * CELL; c.fillStyle = wall; // something on the roof
    if (i % 3 === 0) { c.fillRect(mid - 0.6, top(hi) - 14, 1.3, 14); c.fillRect(mid - 3.4, top(hi) - 10, 7, 1); } else if (i % 3 === 1 && end - hi > 2) { c.fillRect(mid - 5, top(hi) - 7, 10, 7); c.beginPath(); c.moveTo(mid - 6, top(hi) - 7); c.lineTo(mid, top(hi) - 11); c.lineTo(mid + 6, top(hi) - 7); c.fill(); } else if (end - hi > 1) { c.fillRect(mid - 2, top(hi) - 5, 5, 5); c.fillRect(mid + 5, top(hi) - 3, 3, 3); }
    const open = game.open(i); for (const k of p.cells) this.cell(c, i, k, game, open, null);
    if (game.b[i].stars.some(Boolean)) this.marks(c, i, game);
  }

  cell(c, i, k, game, open) {
    const p = PLANS[i]; const b = PLACES[i]; const dark = game.b[i].done || game.b[i].st[k] === DARK; const x = b.x + (k % p.w) * CELL; const y = b.y + Math.floor(k / p.w) * TALL;
    c.fillStyle = dark ? '#0e1a42' : mix(LIGHT[p.kind[k]][0], LIGHT[p.kind[k]][1], 0.5); if (!open && !dark) c.globalAlpha = 0.62; c.fillRect(x + 0.8, y + 0.6, CELL - 1.6, TALL - 1.2); c.globalAlpha = 1;
  }

  // Small stars on the wall under a finished building's roof line: how well it went.
  marks(c, i, game) { const b = PLACES[i]; const n = game.b[i].stars; c.font = '9px "Zen Maru Gothic", sans-serif'; c.textAlign = 'center'; n.forEach((ok, k) => { this.star(c, b.x + b.w / 2 + (k - 1) * 9, b.y + b.h + 3.6, 3.4, ok); }); }

  star(c, x, y, r, on) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fillStyle = on ? '#ffe08a' : 'rgba(255,255,255,.16)'; c.fill(); }

  home(c, game) {
    const h = HOME; c.fillStyle = '#4a2438'; c.fillRect(h.x, h.y + 6, h.w, h.h); c.fillStyle = '#8c2f35'; c.beginPath(); c.moveTo(h.x - 5, h.y + 8); c.lineTo(h.x + h.w / 2, h.y - 11); c.lineTo(h.x + h.w + 5, h.y + 8); c.fill(); c.fillRect(h.x + 26, h.y - 10, 5, 12);
    const [x, y, w, k] = h.win; c.fillStyle = '#0a1230'; c.fillRect(x - 1.5, y - 1.5, w + 3, k + 3); c.fillStyle = game.over ? '#14204c' : '#ffdf8a'; c.fillRect(x, y, w, k); c.fillStyle = '#0a1230'; c.fillRect(x + w / 2 - 0.5, y, 1, k); c.fillRect(x, y + k / 2 - 0.5, w, 1);
    if (!game.over) { const g = c.createRadialGradient(x + 5, y + 5, 2, x + 5, y + 5, 24); g.addColorStop(0, 'rgba(255,214,120,.5)'); g.addColorStop(1, 'rgba(255,214,120,0)'); c.fillStyle = g; c.fillRect(x - 20, y - 20, 50, 50); }
  }

  at(x, y) { for (let i = PLACES.length - 1; i >= 0; i--) { const b = PLACES[i]; if (x > b.x - 5 && x < b.x + b.w + 5 && y > b.y - 4 && y < b.y + b.h + 8) { const col = Math.max(0, Math.min(PLANS[i].w - 1, Math.floor((x - b.x) / CELL))); if (y > b.y + this.outline(i)[col] * TALL - 8) return i; } } return -1; }
  atHome(x, y) { return x > HOME.x - 6 && x < HOME.x + HOME.w + 6 && y > HOME.y - 12; }
}
