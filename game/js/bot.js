// Players for the tests, and the search that proves the goals.
import { LIT, TUCKED, chainOf } from './building.js';

// The best last stroke: everything else is tucked in first, then these few windows set it all off.
// Greedy, so a person can do better. What it finds is always possible, because tucking in the rest
// gives the same result in any order.
export function bestLast(plan, hand, families = ['lamp', 'party', 'tv']) {
  const play = (last) => {
    const st = plan.fresh(); for (const i of plan.cells) if (!last.includes(i)) st[i] = TUCKED;
    plan.settle(st); for (const i of last) st[i] = TUCKED;
    const waves = plan.settle(st); return { chain: chainOf(waves), waves: waves.length };
  };
  // One sweep gathers one kind, so the last stroke is all lamps, all parties or all televisions.
  const by = {}; let best = { chain: 0, waves: 0, last: [], kind: '' };
  for (const kind of families) {
    let last = []; let now = { chain: 0, waves: 0 };
    const roots = plan.cells.filter((i) => plan.kind[i] === kind && (kind !== 'lamp' || plan.watched.has(i)));
    if (kind !== 'lamp' && roots.length <= hand) { last = roots; now = play(last); } else {
      while (last.length < hand) {
        let top = null; for (const c of roots) if (!last.includes(c)) { const r = play([...last, c]); if (!top || r.chain > top.r.chain) top = { c, r }; }
        if (!top || top.r.chain <= now.chain) break;
        last = [...last, top.c]; now = top.r;
      }
    }
    by[kind] = now.chain; if (now.chain > best.chain) best = { ...now, last, kind };
  }
  return { ...best, by };
}

// Plays one building. `skill`:
//   careful  tucks in everybody who waits, then lamps from the least to the most waited for, the big ones last
//   simple   the same, but only knows "parties last"
//   careless sweeps whatever is nearest and never thinks
// Returns the strokes as [ids]; the caller lets go. One kind per stroke, like the player's sweep.
export function* strokes(game, plan, i, skill, rnd) {
  const { st } = game.b[i]; const lit = (f) => plan.cells.filter((c) => st[c] === LIT && f(plan.kind[c]));
  const size = () => game.hand;
  if (skill === 'careless') {
    for (;;) {
      const all = lit(() => true); if (!all.length) return;
      const from = rnd.pick(all); const kind = plan.kind[from]; const x = from % plan.w; const y = Math.floor(from / plan.w);
      yield all.filter((c) => plan.kind[c] === kind).sort((a, b) => Math.hypot(a % plan.w - x, Math.floor(a / plan.w) - y) - Math.hypot(b % plan.w - x, Math.floor(b / plan.w) - y)).slice(0, size());
    }
  }
  for (const k of ['look', 'hall', 'sheep']) for (let l = lit((f) => f === k); l.length; l = lit((f) => f === k)) yield l.slice(0, size());
  const best = skill === 'careful' ? bestLast(plan, Math.min(size(), 16)) : { last: [], kind: 'party' }; const hold = new Set(best.last);
  for (const k of ['lamp', 'tv', 'party'].filter((f) => f !== best.kind)) for (let l = lit((f) => f === k); l.length; l = lit((f) => f === k)) yield l.slice(0, size());
  const rest = () => lit((f) => f === best.kind).filter((c) => !hold.has(c));
  for (let l = rest(); l.length; l = rest()) yield l.slice(0, size());
  for (let l = lit(() => true); l.length; l = lit(() => true)) yield l.slice(0, size());
}
