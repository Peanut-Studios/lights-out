// Proves the rules and plays whole games with bots. Usage: node tests/playtest.mjs
import fs from 'node:fs';
import { Game, PLANS, N, LIT, TUCKED, DARK } from '../game/js/logic.js';
import { chainOf, family } from '../game/js/building.js';
import { CITY } from '../game/js/city.js';
import { HANDS, PER_STREET, RULES, STREETS, TOTAL, UPGRADES } from '../game/js/data.js';
import { rng } from '../game/js/rng.js';
import { playAll } from './player.mjs';

let fails = 0; let count = 0;
const ok = (cond, what) => { count++; if (!cond) { fails++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const every = (what, fn) => { const bad = []; for (let i = 0; i < N; i++) { const r = fn(PLANS[i], i); if (r) bad.push(`${i}: ${r === true ? 'no' : r}`); } ok(!bad.length, `${what}${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`); };
const lastPlans = JSON.parse(fs.readFileSync(new URL('./plans.json', import.meta.url)));
const openAll = () => { const g = new Game(); g.openStreet = () => true; return g; };

// ---- the city
ok(N === STREETS.length * PER_STREET && PLANS.reduce((n, p) => n + p.size, 0) + 1 === TOTAL && new Game().left === TOTAL, 'exactly 10,000 windows: 32 buildings and your own');
every('every kind of window has a rule in words', (p) => p.cells.some((c) => !RULES[p.kind[c]]));
every('nobody looks at a wall', (p) => p.cells.some((c) => p.kind[c] === 'look' && p.target[c] < 0));
every('no sheep counter asks for more windows than it has around it', (p) => p.cells.some((c) => p.kind[c] === 'sheep' && Number(p.ch[c]) > p.near[c].length));

// ---- nothing can get stuck (Unclaimed had a desk that clogged and boxes that were refused)
{
  const R = rng(5);
  every('in any order, every sweep tucks in what it touches and the building always ends dark (6 random orders each)', (p) => {
    for (let r = 0; r < 6; r++) {
      const st = p.fresh(); const order = R.shuffle([...p.cells]);
      while (order.length) { const go = order.splice(0, 1 + R.int(24)); for (const c of go) { if (st[c] === LIT) st[c] = TUCKED; } p.settle(st); if (go.some((c) => st[c] === LIT)) return 'a window stayed lit'; }
      if (p.cells.some((c) => st[c] !== DARK)) return `${p.cells.filter((c) => st[c] !== DARK).length} left`;
    } return false;
  });
  every('going dark never keeps anybody awake (rules only ever get easier)', (p) => {
    for (let r = 0; r < 12; r++) { const a = p.fresh(); for (const c of p.cells) a[c] = R.int(3); const b = a.slice(); for (const c of p.cells) if (b[c] < DARK && R() < 0.3) b[c]++; for (const c of p.cells) if (a[c] === TUCKED && b[c] === TUCKED && p.ready(a, c) && !p.ready(b, c)) return `window ${c}`; } return false;
  });
  every('the page can always name what keeps a waiting window awake, and it is still lit', (p) => {
    for (let r = 0; r < 4; r++) { const st = p.fresh(); for (const c of p.cells) if (R() < 0.6) st[c] = TUCKED; p.settle(st); for (const c of p.cells) if (st[c] === TUCKED) { const w = p.why(st, c); if (!(w.need > 0) || !w.ids.length || w.ids.some((j) => st[j] === DARK) || w.need > w.ids.length) return `window ${c} says ${w.by} ${w.need}`; } } return false;
  });
  every('a window that says nothing keeps it awake does go out alone', (p) => { const st = p.fresh(); for (const c of p.cells) if (R() < 0.4) st[c] = TUCKED; p.settle(st); for (const c of p.cells) if (st[c] === LIT && p.why(st, c).by === 'none') { const t = st.slice(); t[c] = TUCKED; p.settle(t); if (t[c] !== DARK) return `window ${c}`; } return false; });
}

// ---- fair goals, honest numbers
every('both chain stars are proved, with the hand every player starts with and one kind in the last sweep', (p, i) => {
  const last = lastPlans[i]; const [g2, g3] = CITY[i].goals; if (!g3) return p.cells.some((c) => p.ch[c] !== '.'); if (last.length > HANDS[0]) return 'hand too big'; if (new Set(last.map((c) => p.kind[c])).size !== 1) return 'mixed kinds';
  const g = openAll(); for (const k of ['look', 'sheep', 'hall', 'lamp', 'party', 'tv']) for (;;) { const l = p.cells.filter((c) => p.kind[c] === k && g.b[i].st[c] === LIT && !last.includes(c)); if (!l.length) break; g.release(i, l.slice(0, HANDS[0])); }
  const e = g.release(i, last); return !(e.chain >= g3 && g2 < g3 && g.b[i].stars.every(Boolean) && g.lit(i) === 0) && `chain ${e.chain} of ${g3}`;
});
{
  const R = rng(8); let same = true; const g = openAll(); for (let n = 0; n < 400; n++) { const i = R.int(N); const l = PLANS[i].cells.filter((c) => g.b[i].st[c] === LIT); if (!l.length) continue; const ids = R.shuffle(l).slice(0, 1 + R.int(HANDS[0])); const v = g.preview(i, ids); const e = g.release(i, ids); if (v.dark !== e.dark || v.chain !== e.chain || v.pay !== e.pay || v.wait !== e.wait) same = false; }
  ok(same, 'the preview is exactly what letting go does (400 sweeps)');
}
{ // the reliable helper
  const g = openAll(); g.up.porter = 7; g.here = 3; g.tick(3600 * 4); const touched = []; g.b.forEach((b, i) => PLANS[i].cells.forEach((c) => { if (b.st[c] !== LIT) touched.push([i, c]); }));
  ok(touched.length > 1000 && touched.every(([i, c]) => i !== 3 && PLANS[i].ch[c] === '.' && !PLANS[i].watched.has(c)), `the porter only takes lamps nobody waits for, and never where you are (${touched.length} lamps)`);
  every('the porter never costs a star: the same last sweep still makes the chain', (p, i) => { const last = lastPlans[i]; if (!CITY[i].goals[1]) return false; const h = openAll(); h.b[i].st = g.b[i].st.slice(); for (const k of ['look', 'sheep', 'hall', 'lamp', 'party', 'tv']) for (const c of p.cells) if (p.kind[c] === k && h.b[i].st[c] === LIT && !last.includes(c)) h.release(i, [c]); return h.release(i, last).chain < CITY[i].goals[1]; });
}
{ // trying again
  const g = openAll(); const all = () => { while (g.lit(1)) { const l = PLANS[1].cells.filter((c) => g.b[1].st[c] === LIT); g.release(1, l.slice(0, 10)); } }; all(); const once = g.earned; const left = g.left; const s = g.stars; g.restart(1); ok(g.left === left && g.b[1].done, 'playing a finished building again leaves the city dark'); all(); ok(g.stars === s && g.earned - once <= once * 0.12, 'the same try twice does not pay twice');
  const h = openAll(); h.release(1, PLANS[1].loose.slice(0, 5)); const z = h.earned; h.restart(1); ok(h.left === TOTAL && h.earned === z, 'starting over lights the building again and takes nothing away'); h.release(1, PLANS[1].loose.slice(0, 5)); ok(h.earned === z, 'and pays only what goes beyond the last try');
}
{ // the floor switch and the hand
  const g = openAll(); ok(g.pullFloor(4, 3) === null, 'no floor switch before it is bought'); g.up.floor = 1; const e = g.pullFloor(4, 3); ok(e && e.ids.every((c) => Math.floor(c / PLANS[4].w) === 3) && g.pullFloor(4, 4) === null, 'a floor switch takes one whole floor, once per building'); g.restart(4); ok(!!g.pullFloor(4, 4), 'and is back when the building starts over');
  ok(g.release(9, PLANS[9].cells).ids.length === HANDS[0], 'a sweep never takes more than the hand holds');
}
{ // saves
  const g = openAll(); g.release(2, PLANS[2].cells.slice(0, 10)); g.z = 1234; g.earned = 5000; g.up.hand = 2; const h = Game.fromJSON(JSON.parse(JSON.stringify(g))); ok(h.left === g.left && h.z === 1234 && h.up.hand === 2 && JSON.stringify(h) === JSON.stringify(g), 'a save brings everything back');
  const odd = Game.fromJSON({ b: [{ done: true, st: 'nonsense' }, null, { st: '0'.repeat(3) }], up: { hand: 99, nope: 4 }, z: -5 }); ok(odd.left === TOTAL - PLANS[0].size && odd.up.hand === UPGRADES.hand.cost.length && odd.z === 0, 'a damaged or older save is repaired'); let threw = false; try { Game.fromJSON('x'); } catch { threw = true; } ok(threw, 'nonsense is not taken for a save');
}
ok(family('v') === 'look' && chainOf([[1, 2], [3], [4, 5]]) === 3, 'a chain counts everybody after the first wave');

// ---- whole games
const runs = { careful: playAll('careful', 1), simple: playAll('simple', 1), careless: playAll('careless', 1), careless2: playAll('careless', 2) };
for (const [k, r] of Object.entries(runs)) console.log(`     ${k.padEnd(9)} ${r.minutes} min, ${r.sweeps} sweeps, ${r.stars} of 96 stars, first upgrade after ${Math.round(r.firstBuy)} s`);
ok(Object.values(runs).every((r) => r.left === 0), 'every bot reaches the last light, the careless one too');
ok(runs.careful.stars === 96, 'the careful bot earns every star');
ok(runs.careless.stars < runs.careful.stars * 0.75 && runs.simple.stars < runs.careful.stars, 'sweeping without looking earns clearly fewer stars');
ok(runs.careful.minutes > 22 && runs.careful.minutes < 60 && runs.careful.firstBuy < 60, 'the pace holds: 22 to 60 bot minutes, the first upgrade within a minute');
ok(TOTAL / runs.careful.sweeps > 20, `sweeping stays light: ${Math.round(TOTAL / runs.careful.sweeps)} windows a sweep on average`);
console.log(fails ? `PLAYTEST FAIL: ${fails} of ${count}` : `PLAYTEST PASS: ${count} checks`); process.exit(fails ? 1 : 0);
