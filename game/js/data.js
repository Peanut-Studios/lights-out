// Numbers and words. Everything a player reads about a rule stands here once.
export const TOTAL = 10000; // 9,999 windows in 32 buildings, and yours

export const STREETS = [
  { name: 'Harbour Street', pay: 1 },
  { name: 'Mill Lane', pay: 2 },
  { name: 'Station Road', pay: 4 },
  { name: 'Market Street', pay: 7 },
  { name: 'Canal Street', pay: 12 },
  { name: 'Bridge Street', pay: 20 },
  { name: 'Park Road', pay: 33 },
  { name: 'Hill Street', pay: 54 },
];
export const PER_STREET = 4;
export const NEED = 3; // finished buildings that open the next street
export const streetOf = (i) => Math.floor(i / PER_STREET);
export const nameOf = (i) => `${STREETS[streetOf(i)].name} ${(i % PER_STREET) * 2 + 1}`;

export const RULES = {
  lamp: { name: 'Lamp', text: 'Goes out when you let go.' },
  look: { name: 'Looking out', text: 'Waits for the window it looks at.' },
  party: { name: 'Party', text: 'Keeps all 8 windows around it awake.' },
  tv: { name: 'Television', text: 'All with the same sign go out together, once every one of them is tucked in.' },
  sheep: { name: 'Counting sheep', text: 'Needs that many dark windows around.' },
  hall: { name: 'Hall light', text: 'Waits for the rest of its floor.' },
};

export const HANDS = [10, 13, 17, 22, 28, 36, 46, 60];
export const BRUSH = [0, 1, 2]; // cells to each side
export const CHAIN = [0.01, 0.005]; // each window in a chain adds this share to the whole pay, and so much more per level of Dominoes
const steps = (first, k, n) => Array.from({ length: n }, (_, i) => { const v = first * k ** i; const p = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; });
export const UPGRADES = { // what: one plain line. val: the number that changes.
  hand: { name: 'Longer arm', cost: [40, 300, 1600, 8000, 36000, 140000, 420000], what: 'Windows in one sweep', val: (l) => `${HANDS[l]}` },
  sleep: { name: 'Deeper sleep', cost: steps(60, 2.35, 14), what: 'Pay for every window', val: (l) => `${100 + 25 * l}%` },
  chain: { name: 'Dominoes', cost: steps(180, 3.3, 8), what: 'Extra pay for each window in a chain', val: (l) => `${1 + l / 2}%` },
  brush: { name: 'Wide sweep', cost: [600, 30000], what: 'Width of a sweep. Mouse wheel or keys 1 to 3 change it', val: (l) => `${1 + 2 * l}` },
  porter: { name: 'Night porter', cost: steps(1000, 3.3, 7), what: 'Lamps a minute he puts out in other open buildings. Only those nobody waits for', val: (l) => `${rate(l)}` },
  floor: { name: 'Floor switch', cost: [5000, 60000, 400000], what: 'Tucks in a whole floor, every kind at once. Uses per building', val: (l) => `${l}` },
  dream: { name: 'Sweet dreams', cost: steps(1500, 2.6, 8), what: 'What finished buildings pay each minute, also while you are away', val: (l) => `${l}%` },
};
export const rate = (l) => [0, 12, 20, 32, 50, 80, 120, 180][l];
export const AWAY_MAX = 8 * 3600;

export const fmt = (n) => { n = Math.floor(n); if (n < 100000) return n.toLocaleString('en-US'); if (n < 1e6) return `${(n / 1e3).toFixed(0)}k`; return n < 1e8 ? `${(n / 1e6).toFixed(2)}M` : `${(n / 1e6).toFixed(0)}M`; };
