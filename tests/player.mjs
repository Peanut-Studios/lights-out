// A bot plays from the first light to the last, with a rough clock for a person's hands and thoughts.
import { Game, PLANS, N } from '../game/js/logic.js';
import { UPGRADES, fmt, nameOf } from '../game/js/data.js';
import { strokes } from '../game/js/bot.js';
import { rng } from '../game/js/rng.js';

export function playAll(skill, seed = 1, log = () => {}) {
  const g = new Game(); const R = rng(seed); let t = 0; let taps = 0; const at = {}; let first = 0;
  const pass = (s) => { t += s; g.tick(s); };
  const shop = () => {
    for (let k = 0; k < 30; k++) {
      // Buys the cheapest thing, as most people do.
      const id = Object.keys(UPGRADES).filter((u) => g.cost(u) !== undefined).sort((a, b) => g.cost(a) - g.cost(b))[0];
      if (!id || !g.buy(id)) return; first ||= t; pass(1.5);
    }
  };
  for (let done = 0; done < N; done++) {
    const i = g.b.findIndex((b, k) => !b.done && g.open(k)); if (i < 0) throw new Error('nothing open');
    const p = PLANS[i]; g.here = i; pass(skill === 'careless' ? 4 : 8 + p.size / 20);
    const start = t; let n = 0; let big = 0;
    while (g.lit(i)) {
      let any = false;
      for (const ids of strokes(g, p, i, skill, R)) {
        any = true; const speed = [11, 22, 34][g.up.brush]; pass(1.3 + ids.length / speed); const e = g.release(i, ids); n++; taps++;
        big = Math.max(big, e.chain); if (e.chain > 4) pass(Math.min(2.4, 0.4 + e.waves.length * 0.07)); if (skill !== 'careless' && n % 6 === 0) pass(1);
      }
      if (!any) throw new Error('stuck');
    }
    g.here = -1; shop(); at[done + 1] = t; g.drain();
    log(`${nameOf(i).padEnd(18)} ${(t / 60).toFixed(1).padStart(5)} min  ${Math.round(t - start)} s  ${n} sweeps  chain ${big}/${g.goals(i)}  stars ${g.b[i].stars.map(Number).join('')}  z ${fmt(g.z)}  dreams/min ${fmt(g.dreams() * 60)}  ${Object.values(g.up).join(' ')}`);
  }
  g.finish();
  return { minutes: Math.round(t / 6) / 10, firstBuy: first, stars: g.stars, left: g.left, sweeps: taps, first: at[1], up: Object.values(g.up).join(' ') };
}
