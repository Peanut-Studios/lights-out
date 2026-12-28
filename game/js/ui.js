// Everything in HTML: the plate, the building's panel, upgrades, hints, messages.
import { PLANS } from './logic.js';
import { DARK, TUCKED, family } from './building.js';
import { RULES, STREETS, TOTAL, UPGRADES, BRUSH, NEED, streetOf, fmt, nameOf } from './data.js';
import { paintWindow } from './paint.js';
import { SEEN, starsOut } from './skyline.js';

export const $ = (id) => document.getElementById(id);
const s = (n, one, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;
const ORDER = ['lamp', 'look', 'party', 'tv', 'sheep', 'hall'];
const SAMPLE_OF = { lamp: '.', look: '<', party: 'P', tv: 'a', sheep: '5', hall: 'H' };

export class UI {
  constructor(app) { this.app = app; this.last = null; this.shown = { left: -1, stars: -1 }; this.met = new Set(); this.seen = new Set(); this.cheerT = 0; }

  get g() { return this.app.game; }

  // ---- the city
  plate(left = this.g.left) { $('left').textContent = fmt(left); $('left').nextElementSibling.textContent = left === 1 ? 'light on' : 'lights on'; $('starsOut').textContent = `${fmt(starsOut(left))} of ${fmt(SEEN.length)}`; }
  // The number runs down to its new value, and stops there.
  count(from, to) { clearInterval(this.run); if (from === to) return this.plate(to); const t0 = performance.now(); this.run = setInterval(() => { const t = Math.min(1, (performance.now() - t0) / 900); this.plate(Math.round(from + (to - from) * (1 - (1 - t) ** 3))); if (t === 1) clearInterval(this.run); }, 33); }

  purse() { const g = this.g; const t = `${fmt(g.z)} z`; if ($('z').textContent !== t) $('z').textContent = t; const can = Object.keys(UPGRADES).some((k) => g.cost(k) <= g.z); const b = document.querySelector('#purse .gold'); if (can && !b.classList.contains('can')) b.classList.add('can'); if (!can) b.classList.remove('can'); if ($('shop').classList.contains('on')) this.shop(); }

  label(html, x, y) { const l = $('label'); if (!html) { l.classList.remove('on'); return; } l.innerHTML = html; l.style.left = `${Math.max(110, Math.min(1170, x))}px`; l.style.top = `${Math.max(70, y)}px`; l.classList.add('on'); }
  stars(i) { return this.g.b[i].stars.map((on) => `<i class="star${on ? '' : ' off'}"></i>`).join(''); }
  building(i) {
    const g = this.g; const b = g.b[i]; const st = streetOf(i);
    if (!g.open(i)) { let k = st; while (k > 0 && !g.openStreet(k - 1)) k--; const n = NEED - g.doneIn(k - 1); return `<b>${nameOf(i)}</b><span>Opens after ${STREETS[st - 1].name}. ${k === st ? `${n} more to put to bed there` : ''}</span>`; }
    return `<b>${nameOf(i)}</b><span>${b.done ? 'Asleep' : `${s(g.lit(i), 'light')} on`} &nbsp; ${this.stars(i)}</span>`;
  }

  // ---- a building's panel
  panel() {
    const { g, app } = this; const i = app.here; if (i < 0) return; const p = PLANS[i]; const b = g.b[i]; const lit = g.lit(i); const [g2, g3] = g.goals(i); const best = Math.max(b.chain, 0);
    const goal = (k, text, end = '') => `<div class="goal${b.stars[k] ? ' on' : ''}"><i class="star${b.stars[k] ? '' : ' off'}"></i>${text}<span class="end">${end}</span></div>`;
    const kinds = ORDER.filter((k) => p.cells.some((c) => p.kind[c] === k));
    $('panel').innerHTML = `<div class="block"><h2>${nameOf(i)}<small id="litNow">${fmt(lit)} of ${fmt(p.size)} on</small></h2><div class="bar"><i id="litBar" style="width:${(1 - lit / p.size) * 100}%"></i></div>
      ${goal(0, 'Every light out')}${g2 ? goal(1, `A chain of ${g2}`, best && !b.stars[1] ? `best ${best}` : '') + goal(2, `A chain of ${g3}`, best && b.stars[1] ? `best ${best}` : '') : ''}</div>
      <div class="block" id="now"></div><div class="block rules">${kinds.map((k) => `<div class="rule${this.met.has(k) ? '' : ' new'}"><canvas data-kind="${k}" width="68" height="72"></canvas><div><b>${RULES[k].name}</b>${RULES[k].text}</div></div>`).join('')}</div>`;
    for (const c of $('panel').querySelectorAll('canvas')) { const x = c.getContext('2d'); x.scale(2, 2); paintWindow(x, SAMPLE_OF[c.dataset.kind], 0, 0, 0, 34, 36); }
    this.kinds = kinds; this.now(null);
  }

  progress() { const { g, app } = this; const i = app.here; const lit = app.close.shown ? PLANS[i].cells.reduce((n, c) => n + (app.close.shown[c] !== DARK), 0) : g.lit(i); const el = $('litNow'); if (el) { el.textContent = `${fmt(lit)} of ${fmt(PLANS[i].size)} on`; $('litBar').style.width = `${(1 - lit / PLANS[i].size) * 100}%`; } }

  // The box in the middle always answers one question: what happens, or what just happened.
  now(what) {
    const el = $('now'); if (!el) return; const { g, app } = this; const i = app.here; let h = '';
    if (what?.sweep) {
      const v = what.sweep; h = `<div class="line"><span>Lights going out</span><b>${v.dark}</b></div><div class="line"><span>Chain</span><b>${v.chain}</b></div><div class="line"><span>Pay</span><b>${fmt(v.pay)} z</b></div>${v.wait ? `<p class="dim">${s(v.wait, 'window')} will wait, tucked in.</p>` : ''}`;
    } else if (what?.cell >= 0) h = this.about(i, what.cell);
    else if (g.lit(i) === 0 && !app.close.busy) h = `<div class="line"><span>Everybody is asleep.</span><span>${this.stars(i)}</span></div>${g.b[i].stars[2] ? '' : `<p class="dim">A longer chain still earns a star. Play it again any time: it stays dark in the city, and you earn what beats your last try.</p>`}<div class="row"><button class="btn gold" data-act="city">Back to the city</button><button class="btn" data-act="again">Again</button></div>`;
    else if (this.last?.i === i) { const e = this.last; h = `<div class="line"><span>Went dark</span><b>${e.dark}</b></div><div class="line"><span>Chain</span><b>${e.chain}</b></div>${e.dark ? `<div class="line"><span>Pay</span><b>+${fmt(e.got)} z</b></div>` : ''}${e.wait ? `<p class="dim">${s(e.wait, 'window')} tucked in, waiting.</p>` : ''}`; } else h = `<p class="dim">Point at a window to see what it waits for, and who waits for it.</p>`;
    if (g.lit(i) && !what && g.lit(i) < PLANS[i].size) h += '<div class="row"><button class="btn" data-act="again">Start over</button></div>';
    if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; }
  }

  about(i, c) {
    const g = this.g; const p = PLANS[i]; const st = g.b[i].st; const k = p.kind[c]; const name = RULES[k].name;
    if (st[c] === DARK) return `<p><b>Dark</b></p><p class="dim">Asleep.</p>`;
    const w = p.why(st, c); const n = w.need; const text = { party: `Kept awake by ${n === 1 ? 'the party' : `${n} parties`} next to it.`, look: 'Waits for the window it looks at.', sheep: `Needs ${n} more dark ${n === 1 ? 'window' : 'windows'} around it.`, hall: `Waits for ${n} more on its floor.`, tv: `${n === 1 ? 'One more television has' : `${n} more televisions have`} to be tucked in.`, tvparty: `A party next to one of these televisions keeps them all awake.`, none: st[c] === TUCKED ? '' : 'Nothing keeps it awake.' }[w.by];
    const v = st[c] === TUCKED ? null : g.preview(i, [c]);
    return `<div class="line"><span>${name}</span><span class="dim">${st[c] === TUCKED ? 'tucked in' : 'light on'}</span></div><p>${text}</p>${v && v.dark ? `<p class="dim">Alone it would set off a chain of ${v.chain}.</p>` : ''}`;
  }

  // ---- upgrades
  shop() {
    const g = this.g; const rows = Object.entries(UPGRADES).filter(([k, u]) => { if (g.up[k] || this.seen.has(k) || g.earned >= u.cost[0] * 0.5) { this.seen.add(k); return true; } return false; });
    const html = `<div class="head"><span>${fmt(g.z)} z</span><button class="btn round" data-act="closeShop" aria-label="Close">×</button></div>${rows.map(([k, u]) => { const l = g.up[k]; const c = g.cost(k); return `<div class="ware"><div><b>${u.name}</b>${u.what}</div><span class="val">${c === undefined ? `<em>${u.val(l)}</em>` : `${u.val(l)} <i>›</i> <em>${u.val(l + 1)}</em>`}</span>${c === undefined ? '<span class="full">Full</span>' : `<button class="btn gold" data-act="buy" data-id="${k}" ${g.z < c ? 'disabled' : ''}>${fmt(c)}</button>`}</div>`; }).join('')}`;
    const el = $('shop'); if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
  }
  openShop(on) { if (on) this.shop(); $('shop').classList.toggle('on', on); }

  // ---- messages
  hint(id, text) { if (this.hintId === id) return; this.hintId = id; const el = $('hint'); if (!text) { el.classList.remove('on'); return; } el.textContent = text; el.classList.add('on'); clearTimeout(this.hintT); }
  toast(text) { const d = document.createElement('div'); d.textContent = text; $('toasts').append(d); while ($('toasts').children.length > 2) $('toasts').firstChild.remove(); setTimeout(() => d.remove(), 4500); }
  float(text, x, y) { const d = document.createElement('span'); d.textContent = text; d.style.left = `${x}px`; d.style.top = `${y}px`; $('floats').append(d); setTimeout(() => d.remove(), 1200); }
  cheer(html, ms = 2600) { const el = $('cheer'); el.innerHTML = html; el.classList.add('on'); clearTimeout(this.cheerT); this.cheerT = setTimeout(() => el.classList.remove('on'), ms); }
  badge(html, x, y, full) { const b = $('badge'); if (!html) { b.classList.remove('on'); return; } if (b.innerHTML !== html) b.innerHTML = html; b.style.transform = `translate(${Math.min(1120, x + 20)}px, ${Math.max(4, y - 40)}px)`; b.classList.add('on'); b.classList.toggle('full', !!full); }
  modal(html) { $('card').innerHTML = html; $('modal').classList.add('on'); }
  closeModal() { $('modal').classList.remove('on'); }
}
export { BRUSH, TOTAL, family };
