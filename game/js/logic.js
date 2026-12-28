// The game: 32 buildings, z, upgrades, stars. State changes only here; the page reads events with drain().
import { CITY } from './city.js';
import { Plan, LIT, TUCKED, DARK, chainOf } from './building.js';
import { AWAY_MAX, CHAIN, HANDS, NEED, PER_STREET, STREETS, TOTAL, UPGRADES, rate, streetOf } from './data.js';

export const PLANS = CITY.map((b) => new Plan(b.rows));
const N = PLANS.length;
const code = (st) => { let s = ''; for (const v of st) s += v; return s; };

export class Game {
  constructor() {
    this.z = 0; this.earned = 0; this.time = 0; this.over = false; this.events = [];
    this.up = Object.fromEntries(Object.keys(UPGRADES).map((k) => [k, 0]));
    this.b = PLANS.map((p) => ({ st: p.fresh(), done: false, stars: [false, false, false], best: 0, run: 0, chain: 0, floors: 0 }));
    this.here = -1; // the building the player is in: the porter keeps out of it
    this.porterDebt = 0; this.away = 0; this.record = 0;
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }

  // ---- what is open, what is left
  lit(i) { const { st } = this.b[i]; let n = 0; for (const c of PLANS[i].cells) if (st[c] !== DARK) n++; return n; }
  // A finished building stays dark in the city, also while it is played again.
  get left() { let n = this.over ? 0 : 1; for (let i = 0; i < N; i++) if (!this.b[i].done) n += this.lit(i); return n; }
  get finished() { return this.b.filter((b) => b.done).length; }
  get stars() { return this.b.reduce((n, b) => n + b.stars.filter(Boolean).length, 0); }
  doneIn(s) { return this.b.slice(s * PER_STREET, (s + 1) * PER_STREET).filter((b) => b.done).length; }
  openStreet(s) { return s === 0 || (s < STREETS.length && this.openStreet(s - 1) && this.doneIn(s - 1) >= NEED); }
  open(i) { return this.openStreet(streetOf(i)); }
  goals(i) { return CITY[i].goals; }

  // ---- numbers
  get hand() { return HANDS[this.up.hand]; }
  get perStar() { return 0.02; }
  value(i) { return STREETS[streetOf(i)].pay * (1 + 0.25 * this.up.sleep) * (1 + this.perStar * this.stars); }
  pay(i, dark, chain) { return Math.round(dark * this.value(i) * (1 + chain * (CHAIN[0] + CHAIN[1] * this.up.chain))); }
  cost(id) { return UPGRADES[id].cost[this.up[id]]; }
  dreams() { // z per second from finished buildings
    if (!this.up.dream) return 0; let n = 0;
    for (let i = 0; i < N; i++) if (this.b[i].done) n += PLANS[i].size * STREETS[streetOf(i)].pay;
    return (n * 0.01 * this.up.dream * (1 + 0.25 * this.up.sleep) * (1 + this.perStar * this.stars)) / 60;
  }

  gain(v) { this.z += v; this.earned += v; }

  // ---- playing a building
  // What letting go would do, exactly. The page shows it before the player lets go.
  preview(i, ids) {
    const st = this.b[i].st.slice(); for (const c of ids) if (st[c] === LIT) st[c] = TUCKED;
    const waves = PLANS[i].settle(st); const dark = waves.reduce((n, w) => n + w.length, 0); const chain = chainOf(waves);
    return { dark, chain, waves, pay: this.pay(i, dark, chain), wait: ids.filter((c) => st[c] === TUCKED).length };
  }

  release(i, ids, how = 'hand') {
    const b = this.b[i]; const p = PLANS[i]; if (!this.open(i)) return null;
    ids = [...new Set(ids)].filter((c) => p.ch[c] !== undefined && p.ch[c] !== ' ' && b.st[c] === LIT);
    if (how === 'hand') ids = ids.slice(0, this.hand);
    if (!ids.length) return null;
    for (const c of ids) b.st[c] = TUCKED;
    const waves = p.settle(b.st); const dark = waves.reduce((n, w) => n + w.length, 0); const chain = chainOf(waves);
    // A second try pays only what goes beyond the best try before it.
    const pay = this.pay(i, dark, chain); const top = Math.max(b.run, b.best); b.run += pay; const got = Math.max(0, b.run - top); b.best = Math.max(b.best, b.run); this.gain(got);
    const e = { i, ids, waves, dark, chain, pay, got, how, wait: ids.filter((c) => b.st[c] === TUCKED).length };
    if (how !== 'porter') { b.chain = Math.max(b.chain, chain); this.record = Math.max(this.record, chain); }
    this.emit('release', e);
    const [g2, g3] = this.goals(i);
    const won = []; const empty = this.lit(i) === 0;
    // A building without waiting windows has no chain to make: its three stars come with the last light.
    [empty, g2 ? chain >= g2 : empty, g3 ? chain >= g3 : empty].forEach((ok, k) => { if (ok && !b.stars[k]) { b.stars[k] = true; won.push(k); } });
    if (won.length) { const bonus = Math.round(won.reduce((n, k) => n + [0.5, 0.5, 1][k], 0) * p.size * this.value(i)); this.gain(bonus); this.emit('stars', { i, won, bonus }); }
    if (empty) {
      const first = !b.done; const s = streetOf(i); const was = this.openStreet(s + 1); b.done = true;
      this.emit('done', { i, first, figure: first && this.finished % 2 === 0 ? this.finished / 2 - 1 : -1, all: this.finished === N });
      if (first && !was && this.openStreet(s + 1)) this.emit('street', { s: s + 1 });
    }
    return e;
  }

  // The floor switch: everything still lit on one floor, whatever its kind.
  get floorUses() { return this.up.floor; }
  floorIds(i, y) { const p = PLANS[i]; return p.cells.filter((c) => Math.floor(c / p.w) === y && this.b[i].st[c] === LIT); }
  pullFloor(i, y) {
    const ids = this.floorIds(i, y); if (this.b[i].floors >= this.floorUses || !ids.length) return null;
    this.b[i].floors++; return this.release(i, ids, 'floor');
  }

  // Lights the building again for another try. A finished one stays dark in the city.
  restart(i) { const b = this.b[i]; b.st = PLANS[i].fresh(); b.run = 0; b.floors = 0; this.emit('restart', { i }); }

  buy(id) {
    const c = this.cost(id); if (c === undefined || this.z < c) return false;
    this.z -= c; this.up[id]++; this.emit('bought', { id, level: this.up[id] }); return true;
  }

  // ---- helpers and time
  // Lamps nobody waits for, in open buildings, away from the player. He can't spoil a chain.
  porterNext() {
    for (let i = 0; i < N; i++) {
      if (i === this.here || this.b[i].done || !this.open(i)) continue;
      const c = PLANS[i].loose.find((k) => this.b[i].st[k] === LIT); if (c !== undefined) return { i, c };
    }
    return null;
  }

  tick(dt) {
    this.time += dt; const d = this.dreams() * dt; if (d) this.gain(d);
    if (!this.up.porter) return;
    this.porterDebt += (rate(this.up.porter) / 60) * dt;
    while (this.porterDebt >= 1) { this.porterDebt--; const n = this.porterNext(); if (!n) { this.porterDebt = 0; break; } this.release(n.i, [n.c], 'porter'); }
  }

  // Back after a while: dreams for up to eight hours, the porter for up to ten minutes.
  absent(sec) {
    if (!(sec > 0)) return 0; const before = this.earned;
    this.gain(this.dreams() * Math.min(sec, AWAY_MAX)); const t = this.time; const up = this.up.dream; this.up.dream = 0; this.tick(Math.min(sec, 600)); this.up.dream = up; this.time = t;
    return this.earned - before;
  }

  // The last light is the player's own.
  get canFinish() { return !this.over && this.finished === N; }
  finish() { if (!this.canFinish) return false; this.over = true; this.emit('end'); return true; }

  // ---- saving
  toJSON() {
    return { v: 1, z: this.z, earned: this.earned, time: this.time, over: this.over, up: this.up, record: this.record,
      b: this.b.map((b) => ({ st: code(b.st), done: b.done, stars: b.stars, best: b.best, run: b.run, chain: b.chain, floors: b.floors })) };
  }

  static fromJSON(o) {
    if (!o || typeof o !== 'object' || !Array.isArray(o.b)) throw new Error('not a save');
    const g = new Game(); const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
    g.z = num(o.z); g.earned = Math.max(g.z, num(o.earned)); g.time = num(o.time); g.record = num(o.record);
    for (const k in g.up) g.up[k] = Math.min(UPGRADES[k].cost.length, Math.floor(num(o.up?.[k])));
    g.b.forEach((b, i) => {
      const s = o.b[i]; if (!s) return; const p = PLANS[i];
      b.done = !!s.done; b.stars = [0, 1, 2].map((k) => !!s.stars?.[k]); b.best = num(s.best); b.run = num(s.run); b.chain = num(s.chain); b.floors = num(s.floors);
      if (typeof s.st === 'string' && s.st.length === b.st.length && /^[012]*$/.test(s.st)) { for (const c of p.cells) b.st[c] = Number(s.st[c]); p.settle(b.st); } else if (b.done) for (const c of p.cells) b.st[c] = DARK;
      if (!b.done && g.lit(i) === 0) b.done = true;
    });
    g.over = !!o.over && g.finished === N; return g;
  }
}
export { LIT, TUCKED, DARK, N, TOTAL };
