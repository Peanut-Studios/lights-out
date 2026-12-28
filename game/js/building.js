// The rules of one building. No DOM, no luck, no clock.
//
// A window is LIT, TUCKED (its blind is halfway down, it waits) or DARK.
// Every rule below only ever becomes MORE true as lights are tucked in and go out. So no order of
// play can get stuck, and nothing a player does is ever refused. The playtest proves it.
//
//   .        lamp            goes out as soon as it is tucked in
//   < > ^ v  looking out     waits for the window it looks at
//   P        party           goes out like a lamp, but keeps the eight windows around it awake
//   a b c d  television      everyone on one channel goes together, once all of them are tucked in
//   1 to 8   counting sheep  waits for that many dark windows around it
//   H        hall light      waits until the rest of its floor is dark
//   (space)  wall

export const LIT = 0; export const TUCKED = 1; export const DARK = 2;
export const LOOK = { '<': [-1, 0], '>': [1, 0], '^': [0, -1], v: [0, 1] };
export const AROUND = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

export function family(ch) {
  if (ch === '.') return 'lamp';
  if (ch in LOOK) return 'look';
  if (ch === 'P') return 'party';
  if (ch >= 'a' && ch <= 'd') return 'tv';
  if (ch >= '1' && ch <= '8') return 'sheep';
  if (ch === 'H') return 'hall';
  return 'wall';
}

// What never changes about a building: its windows and who depends on whom.
export class Plan {
  constructor(rows) {
    this.rows = rows; this.h = rows.length; this.w = Math.max(...rows.map((r) => r.length));
    this.ch = []; for (const r of rows) this.ch.push(...r.padEnd(this.w, ' '));
    this.kind = this.ch.map(family);
    this.cells = []; this.ch.forEach((c, i) => { if (c !== ' ') this.cells.push(i); });
    this.size = this.cells.length;
    this.near = this.ch.map((c, i) => (c === ' ' ? [] : AROUND.map(([x, y]) => this.at(i % this.w + x, Math.floor(i / this.w) + y)).filter((j) => j >= 0)));
    this.noise = this.near.map((l) => l.filter((j) => this.ch[j] === 'P'));
    this.floor = this.ch.map((c, i) => (c === 'H' ? this.cells.filter((j) => j !== i && Math.floor(j / this.w) === Math.floor(i / this.w)) : null));
    this.target = this.ch.map((c, i) => (c in LOOK ? this.at(i % this.w + LOOK[c][0], Math.floor(i / this.w) + LOOK[c][1]) : -1));
    this.channel = {}; for (const i of this.cells) if (this.kind[i] === 'tv') (this.channel[this.ch[i]] ||= []).push(i);
    // Windows that somebody is waiting for. The night porter leaves these alone.
    this.watched = new Set();
    for (const i of this.cells) {
      if (this.target[i] >= 0) this.watched.add(this.target[i]);
      if (this.kind[i] === 'sheep') for (const j of this.near[i]) this.watched.add(j);
      if (this.floor[i]) for (const j of this.floor[i]) this.watched.add(j);
    }
    this.loose = this.cells.filter((i) => this.ch[i] === '.' && !this.watched.has(i));
  }

  at(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return -1; const i = y * this.w + x; return this.ch[i] === ' ' ? -1 : i; }

  fresh() { return new Uint8Array(this.ch.length); }

  noisy(st, i) { if (this.ch[i] === 'P') return false; for (const j of this.noise[i]) if (st[j] !== DARK) return true; return false; }

  // Would this window go out now, if it is tucked in?
  ready(st, i) {
    if (this.noisy(st, i)) return false;
    switch (this.kind[i]) {
      case 'look': return st[this.target[i]] === DARK;
      case 'sheep': { let n = 0; for (const j of this.near[i]) if (st[j] === DARK) n++; return n >= Number(this.ch[i]); }
      case 'hall': return this.floor[i].every((j) => st[j] === DARK);
      case 'tv': return this.channel[this.ch[i]].every((j) => st[j] !== LIT && !this.noisy(st, j));
      default: return true;
    }
  }

  // Everyone who can sleep goes dark, one wave after another. Changes st, returns the waves.
  settle(st) {
    const waves = []; let wait = this.cells.filter((i) => st[i] === TUCKED);
    while (wait.length) {
      const go = wait.filter((i) => this.ready(st, i));
      if (!go.length) break;
      for (const i of go) st[i] = DARK;
      waves.push(go); wait = wait.filter((i) => st[i] === TUCKED);
    }
    return waves;
  }

  // The windows that keep this one awake right now, and how many of them have to go out.
  why(st, i) {
    if (st[i] === DARK) return { by: 'none', ids: [], need: 0 };
    if (this.noisy(st, i)) { const ids = this.noise[i].filter((j) => st[j] !== DARK); return { by: 'party', ids, need: ids.length }; }
    const lit = (l) => l.filter((j) => st[j] !== DARK);
    switch (this.kind[i]) {
      case 'look': { const ids = lit([this.target[i]]); return { by: ids.length ? 'look' : 'none', ids, need: ids.length }; }
      case 'sheep': { const ids = lit(this.near[i]); const need = Number(this.ch[i]) - (this.near[i].length - ids.length); return need > 0 ? { by: 'sheep', ids, need } : { by: 'none', ids: [], need: 0 }; }
      case 'hall': { const ids = lit(this.floor[i]); return { by: ids.length ? 'hall' : 'none', ids, need: ids.length }; }
      case 'tv': {
        const all = this.channel[this.ch[i]]; const up = all.filter((j) => j !== i && st[j] === LIT);
        if (up.length) return { by: 'tv', ids: up, need: up.length };
        const loud = [...new Set(all.filter((j) => this.noisy(st, j)).flatMap((j) => this.noise[j].filter((k) => st[k] !== DARK)))];
        return loud.length ? { by: 'tvparty', ids: loud, need: loud.length } : { by: 'none', ids: [], need: 0 };
      }
      default: return { by: 'none', ids: [], need: 0 };
    }
  }

  // Who is waiting for this window (to show it under the pointer).
  waiting(i) {
    const out = new Set();
    for (const j of this.cells) {
      if (this.target[j] === i) out.add(j);
      if (this.kind[j] === 'sheep' && this.near[j].includes(i)) out.add(j);
      if (this.floor[j] && this.floor[j].includes(i)) out.add(j);
    }
    if (this.ch[i] === 'P') for (const j of this.near[i]) if (this.ch[j] !== 'P') out.add(j);
    if (this.kind[i] === 'tv') for (const j of this.channel[this.ch[i]]) if (j !== i) out.add(j);
    return [...out];
  }
}

// A chain is everybody who was waiting for somebody else: all waves after the first.
export const chainOf = (waves) => waves.slice(1).reduce((n, w) => n + w.length, 0);
