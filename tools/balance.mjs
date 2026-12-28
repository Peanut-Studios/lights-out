// Plays the whole game with a bot and prints its timeline.
// Usage: node tools/balance.mjs [careful|simple|careless] [seed]
import { playAll } from '../tests/player.mjs';
const r = playAll(process.argv[2] || 'careful', Number(process.argv[3] || 1), console.log);
console.log(r);
