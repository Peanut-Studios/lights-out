// Draws windows and walls, in the manner of a woodblock print: flat colour, one soft gradient, a dark key line.
import { LIT, TUCKED, DARK, family } from './building.js';

export const INK = '#0a1230';
export const LIGHT = { // pane top, pane bottom, dark figure
  lamp: ['#ffe9a8', '#ffc24d', '#5b3413'], look: ['#ffb066', '#ee7a35', '#3b1420'], party: ['#ff9ab4', '#e8416f', '#4a0d2c'],
  tv: ['#c4f1ff', '#58b7e2', '#0f2f55'], sheep: ['#efe6ff', '#b9a3ee', '#2c2360'], hall: ['#e9f7c4', '#a9cf6d', '#26401f'],
};
export const WALLS = ['#26396f', '#2d4478', '#23406b', '#313c73', '#1f3a63', '#39447a', '#28356a', '#2a4a73'];

const R2 = Math.PI * 2;
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
export function mix(a, b, t) { const p = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)); const [A, B] = [p(a), p(b)]; return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; }

const SIGN = {
  a: (c, s) => { c.beginPath(); c.arc(0, 0, s, 0, R2); c.fill(); },
  b: (c, s) => { c.beginPath(); c.moveTo(0, -s * 1.1); c.lineTo(s * 1.1, s * 0.85); c.lineTo(-s * 1.1, s * 0.85); c.fill(); },
  c: (c, s) => { c.fillRect(-s * 0.9, -s * 0.9, s * 1.8, s * 1.8); },
  d: (c, s) => { c.fillRect(-s * 1.1, -s * 0.35, s * 2.2, s * 0.7); c.fillRect(-s * 0.35, -s * 1.1, s * 0.7, s * 2.2); },
};

// What stands in the light. Unit: the pane is 20 wide and 22 high, the origin is its middle.
function figure(c, ch, ink, who, beat) {
  c.fillStyle = ink; c.strokeStyle = ink; c.lineCap = 'round'; c.lineJoin = 'round';
  const k = family(ch);
  if (k === 'lamp') {
    if (who) { c.beginPath(); c.arc(0, 0.6, 4.1, 0, R2); c.fill(); c.beginPath(); c.moveTo(-8, 11); c.quadraticCurveTo(-7.4, 5, 0, 4.8); c.quadraticCurveTo(7.4, 5, 8, 11); c.fill(); } else { c.lineWidth = 1.1; c.beginPath(); c.moveTo(0, -11); c.lineTo(0, -5); c.stroke(); c.beginPath(); c.moveTo(-1.6, -5.4); c.lineTo(1.6, -5.4); c.lineTo(5, -0.6); c.lineTo(-5, -0.6); c.fill(); }
  } else if (k === 'look') {
    // A head turned to where it looks, with eyes that say so, and an arrow on the frame.
    const [dx, dy] = { '<': [-1, 0], '>': [1, 0], '^': [0, -1], v: [0, 1] }[ch];
    if (dy > 0) c.translate(0, -4.6);
    c.beginPath(); c.ellipse(dx * -1.2, 2.2 + dy * -0.8, 6.6, 6.2, 0, 0, R2); c.fill(); if (dy > 0) c.translate(0, 4.6); else { c.beginPath(); c.moveTo(-8.5, 11); c.quadraticCurveTo(-7, 6.5, 0, 6.4); c.quadraticCurveTo(7, 6.5, 8.5, 11); c.fill(); }
    const up = dy > 0 ? -4.6 : 0; c.fillStyle = '#fff6e0'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(dx * 0.6 + s * 2.9, up + 1.6 + dy * 0.6, 2.3, 2.6, 0, 0, R2); c.fill(); }
    c.fillStyle = ink; for (const s of [-1, 1]) { c.beginPath(); c.arc(dx * 1.9 + s * 2.9, up + 1.6 + dy * 2.1, 1.25, 0, R2); c.fill(); }
    c.fillStyle = '#fff6e0'; c.strokeStyle = ink; c.lineWidth = 1; c.save(); c.translate(dx * 8.2, dy * 8.4 + (dy ? 0 : -6.2)); c.rotate(Math.atan2(dy, dx)); c.beginPath(); c.moveTo(3, 0); c.lineTo(-1.9, -3.9); c.lineTo(-1.9, 3.9); c.closePath(); c.stroke(); c.fill(); c.restore();
  } else if (k === 'party') {
    c.lineWidth = 0.9; c.beginPath(); c.moveTo(-10, -9.5); c.quadraticCurveTo(0, -4, 10, -9.5); c.stroke();
    ['#fff3c4', '#7fd9ef', '#ffcf4a', '#fff3c4'].forEach((f, i) => { c.fillStyle = beat ? ['#7fd9ef', '#ffcf4a', '#fff3c4', '#7fd9ef'][i] : f; const x = -6.6 + i * 4.4; const y = -7.4 + 2.2 * (1 - (x / 10) ** 2); c.beginPath(); c.moveTo(x - 1.6, y - 0.6); c.lineTo(x + 1.6, y - 0.6); c.lineTo(x, y + 2.6); c.fill(); });
    c.fillStyle = ink; const j = beat ? -0.9 : 0; c.save(); c.translate(0.4, 4 + j); c.beginPath(); c.ellipse(-3.6, 4.2, 2.6, 2, -0.35, 0, R2); c.ellipse(3.4, 3, 2.6, 2, -0.35, 0, R2); c.fill(); c.lineWidth = 1.5; c.beginPath(); c.moveTo(-1.5, 4); c.lineTo(-1.5, -4); c.lineTo(5.5, -5.4); c.lineTo(5.5, 2.8); c.stroke(); c.lineWidth = 2.4; c.beginPath(); c.moveTo(-1.5, -3.6); c.lineTo(5.5, -5); c.stroke(); c.restore();
  } else if (k === 'tv') {
    c.lineWidth = 1.3; c.beginPath(); c.moveTo(-3.6, -9.6); c.lineTo(0, -6); c.lineTo(3.6, -9.6); c.stroke(); rr(c, -8.4, -6.2, 16.8, 13, 2.4); c.fill(); c.fillRect(-5.6, 6.6, 2, 2.6); c.fillRect(3.6, 6.6, 2, 2.6);
    c.fillStyle = beat ? '#fff7d6' : '#ffe08a'; rr(c, -6.6, -4.5, 13.2, 9.6, 1.6); c.fill(); c.fillStyle = '#b3282f'; c.save(); c.translate(0, 0.3); SIGN[ch](c, 3.1); c.restore();
  } else if (k === 'sheep') {
    c.fillStyle = '#fffaf0'; for (const [x, y, r] of [[-5, 0, 3.9], [5, 0, 3.9], [-2.6, -3.6, 4], [2.8, -3.6, 4], [-2.6, 3.4, 4], [2.8, 3.4, 4], [0, 0, 5]]) { c.beginPath(); c.arc(x, y - 0.4, r, 0, R2); c.fill(); }
    c.fillStyle = ink; c.fillRect(-4.4, 7, 1.8, 3.2); c.fillRect(2.6, 7, 1.8, 3.2); c.font = '13px "Kaisei Tokumin", serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(ch, 0, 4.3);
  } else if (k === 'hall') {
    c.lineWidth = 1.1; c.beginPath(); c.moveTo(0, -11); c.lineTo(0, -8); c.stroke(); c.fillStyle = '#fffbe2'; c.beginPath(); c.arc(0, -4.6, 3.6, 0, R2); c.fill(); c.stroke();
    c.lineWidth = 1.8; c.beginPath(); c.moveTo(-6.6, 5); c.lineTo(6.6, 5); c.stroke(); c.fillStyle = ink; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 9.4, 5); c.lineTo(s * 5, 1.8); c.lineTo(s * 5, 8.2); c.fill(); }
  }
}

// One window with its piece of wall, w x h. `who`: somebody waits for this lamp. `wall`: colour or null for the pane alone.
export function paintWindow(c, ch, state, x, y, w, h, { who = false, beat = 0, wall = null, seed = 0 } = {}) {
  c.save(); c.translate(x, y); if (wall) { c.fillStyle = wall; c.fillRect(0, 0, w, h); }
  const pw = w * 0.76; const ph = h * 0.78; const px = (w - pw) / 2; const py = (h - ph) / 2 - h * 0.02; const k = family(ch);
  if (state !== DARK && wall) { // light on the wall around it
    const g = c.createRadialGradient(w / 2, h / 2, pw * 0.3, w / 2, h / 2, w * 0.74); const L = LIGHT[k][1]; g.addColorStop(0, `${L}${state === LIT ? '88' : '44'}`); g.addColorStop(1, `${L}00`); c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  c.fillStyle = INK; rr(c, px - w * 0.045, py - h * 0.045, pw + w * 0.09, ph + h * 0.09, w * 0.05); c.fill();
  c.save(); rr(c, px, py, pw, ph, w * 0.03); c.clip();
  if (state === DARK) {
    const g = c.createLinearGradient(0, py, 0, py + ph); g.addColorStop(0, '#1b2c5c'); g.addColorStop(1, '#111d44'); c.fillStyle = g; c.fillRect(px, py, pw, ph);
    c.fillStyle = 'rgba(140,170,220,.10)'; if (seed % 3 === 0) { c.beginPath(); c.moveTo(px + pw * 0.15, py + ph); c.lineTo(px + pw * 0.55, py); c.lineTo(px + pw * 0.8, py); c.lineTo(px + pw * 0.4, py + ph); c.fill(); } else if (seed % 3 === 1) { c.fillRect(px, py, pw * 0.26, ph); c.fillRect(px + pw * 0.74, py, pw * 0.26, ph); } else c.fillRect(px, py, pw, ph * 0.3);
  } else {
    const [a, b, ink] = LIGHT[k]; const g = c.createLinearGradient(0, py, 0, py + ph); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(px, py, pw, ph);
    c.save(); c.translate(w / 2, py + ph / 2); c.scale(pw / 20, ph / 22); figure(c, ch, ink, who, beat); c.restore();
    if (state === TUCKED) { // the blind is halfway down and the light is low
      c.fillStyle = 'rgba(12,20,56,.46)'; c.fillRect(px, py, pw, ph); c.fillStyle = '#7d8fc0'; c.fillRect(px, py, pw, ph * 0.42); c.fillStyle = '#5a6ba0'; for (let i = 1; i < 4; i++) c.fillRect(px, py + ph * (0.42 * i) / 4, pw, Math.max(0.7, h * 0.02));
      c.fillStyle = '#e8dcc0'; c.fillRect(px, py + ph * 0.42 - h * 0.03, pw, h * 0.045);
    }
  }
  c.restore(); c.fillStyle = 'rgba(8,14,40,.55)'; c.fillRect(px - w * 0.07, py + ph + h * 0.045, pw + w * 0.14, h * 0.035); c.restore();
}

// A cache of painted windows, so that a building with 500 of them costs 500 small copies.
export class Windows {
  constructor(w, h, scale, wall) { this.w = w; this.h = h; this.s = scale; this.wall = wall; this.map = new Map(); }

  get(ch, state, who, beat, seed) {
    const key = `${ch}${state}${who ? 1 : 0}${beat}${state === DARK ? seed % 3 : 0}`; let m = this.map.get(key);
    if (!m) { m = document.createElement('canvas'); m.width = Math.ceil(this.w * this.s); m.height = Math.ceil(this.h * this.s); const c = m.getContext('2d'); c.scale(m.width / this.w, m.height / this.h); paintWindow(c, ch, state, 0, 0, this.w, this.h, { who, beat, wall: this.wall, seed }); this.map.set(key, m); }
    return m;
  }
}

// Fine horizontal grain, like the board a print was made with.
let board = null;
export function grain(c, w, h, a) {
  if (!board) {
    board = document.createElement('canvas'); board.width = 1280; board.height = 720; const g = board.getContext('2d'); g.scale(2, 2); let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let y = 0; y < 360; y += 1.1) { g.strokeStyle = `rgba(${r() < 0.5 ? '0,0,20' : '255,240,210'},${0.03 + r() * 0.1})`; g.lineWidth = 0.3 + r() * 0.5; g.beginPath(); g.moveTo(0, y); const k = r() * 6; const p = r() * 6; for (let x = 0; x <= 640; x += 40) g.lineTo(x, y + Math.sin(x / 130 + p) * k * 0.35 + Math.sin(x / 47 + k) * 0.7); g.stroke(); }
  }
  c.save(); c.globalAlpha = a; c.drawImage(board, 0, 0, w, h); c.restore();
}
export { LIT, TUCKED, DARK };
