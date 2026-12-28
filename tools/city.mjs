// Draws the city: 32 buildings, 9,999 windows, and proves a big chain in each.
// The result is stored in game/js/city.js, so a player's save never depends on this generator.
// Usage: node tools/city.mjs   (rewrites game/js/city.js; old saves of changed buildings start over)
import fs from 'node:fs';
import { rng } from '../game/js/rng.js';
import { Plan, chainOf, LOOK } from '../game/js/building.js';
import { bestLast } from '../game/js/bot.js';

export const HAND = 10; // the hand every player starts with: goals are proved with it
const T = 9999;
// Street by street: size of its four buildings, what lives there (share of the windows), and per building
// what most of it waits for: a few Lamps, the Parties or the Televisions. Finding that out is the puzzle.
const STREETS = [
  { size: [24, 40, 60, 84], look: [0, 0.35, 0.4, 0.45], run: 4, theme: 'LLLL' },
  { size: [110, 130, 150, 170], look: 0.42, run: 6, party: 0.02, theme: 'PPLP' },
  { size: [190, 210, 230, 250], look: 0.42, run: 7, party: 0.014, tv: [1, 1, 2, 2], theme: 'TTLP' },
  { size: [270, 290, 310, 330], look: 0.4, run: 8, party: 0.014, tv: 1, sheep: [0.04, 0.05, 0.05, 0.06], theme: 'LTPL' },
  { size: [345, 360, 375, 390], look: 0.42, run: 9, party: 0.012, tv: 1, sheep: 0.04, hall: [3, 4, 4, 5], theme: 'TLPT' },
  { size: [405, 420, 435, 450], look: 0.45, run: 11, party: 0.014, tv: 1, sheep: 0.05, hall: 4, theme: 'PLTL' },
  { size: [465, 480, 495, 510], look: 0.48, run: 14, party: 0.014, tv: 1, sheep: 0.05, hall: 5, theme: 'TPLP' },
  { size: [460, 490, 510, 0], look: 0.52, run: 18, party: 0.014, tv: 1, sheep: 0.05, hall: 6, theme: 'LTPL' },
];
const ROOT = { L: { K: 0.72 }, P: { P: 0.8 }, T: { T: 0.8 } };
const pick = (v, i) => (Array.isArray(v) ? v[i] : v) || 0;

// A silhouette with exactly n windows: a block, narrower storeys on top of it, sometimes a door below.
function shape(n, R, style, wider = 0) {
  const tall = [0.62, 1.7, 1.0, 0.75, 2.0, 0.55, 1.3][style % 7];
  let w = Math.max(5, Math.min(30, Math.round(Math.sqrt(n * tall)) + wider));
  const door = n > 30 ? R.pick([0, 2, 3, w > 14 ? 4 : 2]) : 0; const rows = [];
  let left = n; const put = (x, k) => { const r = Array(w).fill(' '); for (let i = 0; i < k; i++) r[x + i] = '.'; rows.unshift(r); left -= k; };
  put(0, w); if (door) { const x = (w - door) >> 1; for (let i = 0; i < door; i++) rows[0][x + i] = ' '; left += door; }
  let x = 0; let k = w; const steps = n < 60 ? [0.86] : R.pick([[0.62, 0.9], [0.8], [0.5, 0.78, 0.93], [0.72, 0.9]]); const side = R.int(3);
  while (left > 0) {
    if (steps.length && n - left >= steps[0] * n && k > 6) { steps.shift(); const cut = Math.max(2, Math.round(k * (0.18 + R() * 0.14))); const from = side === 0 ? 0 : side === 1 ? cut : cut >> 1; x += from; k -= cut; }
    if (left < k) { const m = left; put(x + ((k - m) >> 1), m); } else put(x, k);
  }
  if (rows.length > 22) return shape(n, R, style, wider + 1); // so that nothing in the skyline hides behind a tower
  return rows;
}

const solvable = (g) => { const p = new Plan(g.map((r) => r.join(''))); const st = p.fresh(); for (const i of p.cells) st[i] = 1; p.settle(st); return p.cells.every((i) => st[i] === 2); };

function fill(g, S, i, R) {
  const h = g.length; const w = g[0].length; const n = g.flat().filter((c) => c !== ' ').length;
  const free = () => { const l = []; g.forEach((r, y) => r.forEach((c, x) => { if (c === '.') l.push([x, y]); })); return R.shuffle(l); };
  const near = (x, y, c, d = 1) => { for (let b = -d; b <= d; b++) for (let a = -d; a <= d; a++) if ((a || b) && g[y + b]?.[x + a] === c) return true; return false; };
  const count = (x, y) => { let k = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && (g[y + b]?.[x + a] || ' ') !== ' ') k++; return k; };
  const tryPut = (list) => { const old = list.map(([x, y]) => g[y][x]); list.forEach(([x, y, c]) => { g[y][x] = c; }); if (solvable(g)) return true; list.forEach(([x, y], k) => { g[y][x] = old[k]; }); return false; };
  const theme = S.theme[i];
  let k = Math.round(n * (theme === 'P' ? 0.045 : theme === 'T' ? 0.007 : pick(S.party, i))); for (const [x, y] of free()) { if (!k) break; if (count(x, y) >= 5 && !near(x, y, 'P', k > 6 ? 2 : 3)) { g[y][x] = 'P'; k--; } }
  k = pick(S.hall, i); const floors = R.shuffle([...Array(h).keys()].slice(1)); for (const y of floors) { if (!k) break; const xs = g[y].map((c, x) => (c !== ' ' ? x : -1)).filter((x) => x >= 0); const x = R.int(2) ? xs[0] : xs.at(-1); if (g[y][x] === '.' && tryPut([[x, y, 'H']])) k--; }
  for (let c = 0; c < pick(S.tv, i) + (theme === 'T' && n > 340 ? 1 : 0); c++) { const m = (theme === 'T' ? 5 + Math.floor(n / 90) : 3) + R.int(3); const put = []; for (const [x, y] of free()) { if (put.length === m) break; if (!(theme === 'T' && near(x, y, 'P', 2)) && put.every(([a, b]) => Math.abs(a - x) + Math.abs(b - y) > 4)) put.push([x, y, 'abcd'[c]]); } tryPut(put); }
  k = Math.round(n * pick(S.sheep, i)); for (const [x, y] of free()) { if (!k) break; const m = count(x, y); if (m < 5 || near(x, y, 'H', 0)) continue; const need = Math.min(m, 3 + R.int(m - 2)); if (tryPut([[x, y, `${need}`]])) k--; }
  // People looking out: lines of them, each looking at the one before.
  k = Math.round(n * pick(S.look, i)); let miss = 0;
  while (k > 0 && miss < 400) {
    let x = R.int(w); let y = R.int(h);
    // Lines start where the building's theme says: at a party, a television, or on a line that is already there.
    let roll = R(); const kind = Object.entries(ROOT[theme]).find(([, p]) => (roll -= p) < 0)?.[0];
    if (kind) { const l = []; g.forEach((r, b) => r.forEach((c, a) => { if ({ P: c === 'P', T: c >= 'a' && c <= 'd', K: c in LOOK }[kind]) l.push([a, b]); })); if (l.length) [x, y] = R.pick(l); }
    if (g[y][x] === ' ') continue;
    let len = 2 + R.int(S.run - 1); let dir = R.int(4); let grew = 0;
    while (len-- > 0 && k > 0) {
      const opts = R.shuffle(Object.entries(LOOK).filter(([, [dx, dy]]) => g[y - dy]?.[x - dx] === '.'));
      const same = opts.find(([c]) => c === dir); const o = same && R() < 0.55 ? same : opts[0]; if (!o) break;
      const [c, [dx, dy]] = o; if (!tryPut([[x - dx, y - dy, c]])) break;
      x -= dx; y -= dy; dir = c; k--; grew++;
    }
    if (!grew) miss++;
  }
  return g;
}

const sizes = STREETS.map((s) => [...s.size]); const sum = sizes.flat().reduce((a, b) => a + b, 0);
sizes[7][3] = T - sum; if (sizes[7][3] < 400 || sizes[7][3] > 680) console.log('last building', sizes[7][3]);
const out = []; const R = rng(10000);
STREETS.forEach((S, s) => sizes[s].forEach((n, i) => {
  // A few drafts of each building; the one with the most to set off wins.
  let best = null;
  for (let d = 0; d < 5; d++) { const g = fill(shape(n, R, s * 4 + i + d), S, i, R); const rows = g.map((r) => r.join('')); const p = new Plan(rows); if (p.size !== n) throw new Error(`size ${p.size} != ${n}`); const b = bestLast(p, HAND); if (!best || b.chain > best.b.chain) best = { rows, b, p }; }
  const { rows, b, p } = best; const c = b.chain;
  const goals = c ? [Math.max(3, Math.round(c * 0.55)), Math.max(4, Math.floor(c * 0.85))] : [0, 0];
  const kinds = {}; for (const j of p.cells) kinds[p.kind[j]] = (kinds[p.kind[j]] || 0) + 1;
  console.log(`${s + 1}.${i + 1} ${String(n).padStart(4)} ${p.w}x${p.h} chain ${c} waves ${b.waves} ${b.kind} ${JSON.stringify(b.by)} goals ${goals} loose ${p.loose.length} ${JSON.stringify(kinds)}`);
  out.push({ rows, goals, last: b.last });
}));
fs.writeFileSync('game/js/city.js', `// Made by tools/city.mjs. One letter per window (see building.js).\n// goals: how long a chain has to be for the second and third star. The playtest proves both with a hand of ${HAND}.\nexport const CITY = [\n${out.map((b) => `  { goals: [${b.goals}], rows: [\n${b.rows.map((r) => `    '${r}',`).join('\n')}\n  ] },`).join('\n')}\n];\n`);
fs.writeFileSync('tests/plans.json', JSON.stringify(out.map((b) => b.last)));
console.log('total', sizes.flat().reduce((a, b) => a + b, 0));
