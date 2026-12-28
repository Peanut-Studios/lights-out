// Plays the game through the real page: a person's mouse for the first minutes, then the bot plays all 32 buildings with
// pointer events and clicks. Fails on any script error, and when the page does not do what the rules say.
// Usage: node tests/smoke.mjs [folder of the web build] [first|whole]   (no part: both)   Screenshots go to build/screens.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from '../tools/serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const server = await serve(process.argv[2] || 'game'); const part = process.argv[3] || 'both'; const url = `http://127.0.0.1:${server.address().port}/`;
fs.mkdirSync('build/screens', { recursive: true });
const browser = await chromium.launch(); const errors = []; let fails = 0; let count = 0; const began = Date.now();
const ok = (cond, what) => { count++; if (!cond) { fails++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const open = async (query) => { const page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e.stack || e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.setDefaultTimeout(6000); await page.goto(url + query); await page.waitForSelector('[data-ready]', { timeout: 15000 }); return page; };

// ------------------------------------------------ the first minutes, by mouse, at normal speed
let page; const shot = (n) => page.screenshot({ path: `build/screens/${n}.png` }); const pause = (ms) => page.waitForTimeout(ms);
const state = () => page.evaluate(() => { const g = __pw.game; return { left: g.left, z: g.z, here: __pw.app.here, lit: g.lit(Math.max(0, __pw.app.here)), stars: g.stars, hand: g.up.hand, done: g.finished }; });
const mids = (ids) => page.evaluate((l) => l.map((c) => __pw.app.close.mid(c)), ids);
const sweep = async (ids, up = true) => { const m = await mids(ids); await page.mouse.move(...m[0]); await page.mouse.down(); for (const q of m.slice(1)) await page.mouse.move(...q, { steps: 3 }); if (up) await page.mouse.up(); };
const idle = () => page.waitForFunction(() => !__pw.app.close.busy);
const pick = (f, n = 10) => page.evaluate(([src, k]) => { const t = new Function('p', 'c', `return ${src}`); const p = __pw.app.close.p; const st = __pw.game.b[__pw.app.here].st; return p.cells.filter((c) => !st[c] && t(p, c)).slice(0, k); }, [f, n]);
if (part !== 'whole') {
page = await open('?new'); await shot('01-title'); await page.click('[data-act=play]'); await pause(600); ok((await state()).here === 0, 'Start goes straight to the first building'); await shot('02-first');
await sweep([0, 1, 2, 3], false); ok(/4 of 10/.test(await page.textContent('#badge')), 'the pointer says how many windows are in hand'); await page.keyboard.press('Escape'); await page.mouse.up(); ok((await state()).left === 10000, 'Esc puts a sweep back');
await sweep([0, 1, 2, 3], false); await page.mouse.down({ button: 'right' }); await page.mouse.up({ button: 'right' }); await page.mouse.up(); ok((await state()).left === 10000, 'so does the right mouse button');
for (let l = await pick('true'); l.length; l = await pick('true')) await sweep(l); await idle(); await pause(900); let s = await state(); ok(s.lit === 0 && s.z > 0 && s.stars >= 1, 'sweeping puts the first building to bed and pays'); await shot('03-asleep');
await page.click('#back'); await pause(1200); ok((await page.textContent('#left')) === (await page.evaluate(() => __pw.game.left.toLocaleString('en-US'))), 'the city shows how many lights are left'); await shot('04-city');
const place = (i) => page.evaluate(async (k) => { const { PLACES } = await import('./js/skyline.js'); const p = PLACES[k]; return [p.x + p.w / 2, p.y + 10]; }, i);
await page.mouse.move(...(await place(1))); await pause(80); ok(await page.isVisible('#label.on'), 'pointing at a building shows its name'); await page.mouse.click(...(await place(1))); await pause(600); ok((await state()).here === 1, 'a click goes in');
{ // the panel answers "what does it wait for"
  const c = (await pick("p.kind[c] === 'look'"))[0]; await page.mouse.move(...(await mids([c]))[0]); await pause(60); ok(/Waits for the window it looks at/.test(await page.textContent('#now')), 'pointing at a window says what it waits for'); await shot('05-waits');
  for (let l = await pick("p.kind[c] === 'look'"); l.length; l = await pick("p.kind[c] === 'look'")) await sweep(l); for (const l of await pick('!p.watched.has(c)', 99)) await sweep([l]); const last = await pick('true'); await sweep(last, false); const says = await page.evaluate(() => __pw.app.close.goes.length); await shot('06-before'); await page.mouse.up(); await pause(420); await shot('07-chain'); await idle(); const e = await page.evaluate(() => __pw.app.ui.last); ok(e.dark === says && e.chain > 10, `the last sweep sets off the chain the page promised (${e.chain})`); await pause(900);
}
s = await state(); await page.click('[data-act=shop]'); await pause(350); await shot('08-upgrades'); await page.click('[data-id=hand]'); ok((await state()).hand === 1 && (await state()).z < s.z, 'an upgrade can be bought'); await page.click('[data-act=closeShop]'); await pause(300);
await page.click('[data-act=again]'); await pause(120); ok((await state()).lit > 0 && (await page.evaluate(() => __pw.game.left)) < 10000 - 40, 'Again lights it here, the city stays dark'); await page.click('#back'); await pause(2600);
{ const f = await page.evaluate(() => __pw.app.frames); await pause(1200); ok((await page.evaluate(() => __pw.app.frames)) === f, 'the city draws no frames while nobody moves'); const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getTiming().iterations === Infinity).length); ok(moving === 0, 'and no animation runs forever'); }
{ // the save
  const was = await state(); await page.evaluate(() => __pw.saver.save(__pw.game)); await pause(200); await page.close(); page = await open(''); ok(/Go on/.test(await page.textContent('#frontRow')), 'after a reload the title says Go on'); await page.click('[data-act=play]'); await pause(300); const now = await state(); ok(now.left === was.left && now.hand === was.hand && now.stars === was.stars && now.z >= was.z, 'and everything is still there');
  await page.click('[data-act=settings]'); await pause(800); await shot('09-settings'); await page.click('[data-act=export]'); const code = await page.inputValue('#code'); await page.click('[data-act=wipe]'); await page.click('[data-act=wipeYes]'); ok((await state()).left === 10000, 'New game lights the whole city'); await page.click('#back'); await pause(500); await page.click('[data-act=settings]'); await page.fill('#code', 'nonsense'); await page.click('[data-act=import]'); ok((await page.textContent('#codeSay')).length > 5, 'a wrong code is explained'); await page.fill('#code', code); await page.click('[data-act=import]'); ok((await state()).left === was.left, 'a save code brings a game back');
}
await page.close();
}

// ------------------------------------------------ the whole game, by pointer events and clicks on what is really there
if (part !== 'first') {
page = await open('?new&manual'); await page.click('[data-act=play]');
await page.evaluate(async () => {
  const { strokes } = await import('./js/bot.js'); const { PLACES } = await import('./js/skyline.js'); const stage = document.getElementById('stage'); window.did = { sweeps: 0, floors: 0, buys: 0 };
  const at = (type, x, y) => { const el = document.elementFromPoint(x, y) || stage; el.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0, pointerId: 1 })); };
  const press = (sel) => { const el = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!el) throw new Error(`no ${sel}`); el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (hit !== el && !el.contains(hit)) throw new Error(`${sel} is covered by ${hit?.id || hit?.className}`); hit.click(); };
  // One stroke of the bot, by hand: from window to window, and a new sweep where the straight way would touch a window of the same kind that has to wait.
  const stroke = (ids) => {
    const { close } = __pw.app; const p = close.p; const st = __pw.game.b[__pw.app.here].st; const kind = p.kind[ids[0]]; const todo = [...ids]; let cur = todo.shift(); const want = new Set(ids); const far = (a, b) => { const [ax, ay] = close.mid(a); const [bx, by] = close.mid(b); return Math.hypot(ax - bx, ay - by); };
    const free = (a, b) => { const [ax, ay] = close.mid(a); const [bx, by] = close.mid(b); for (let t = 0; t <= 1; t += 0.02) { const c = close.at(ax + (bx - ax) * t, ay + (by - ay) * t); if (c >= 0 && st[c] === 0 && p.kind[c] === kind && !want.has(c)) return false; } return true; };
    at('pointerdown', ...close.mid(cur)); did.sweeps++;
    while (todo.length) { todo.sort((a, b) => far(cur, a) - far(cur, b)); const k = todo.findIndex((c) => free(cur, c)); const next = todo.splice(Math.max(0, k), 1)[0]; if (k < 0) { at('pointerup', ...close.mid(cur)); __pw.settle(); at('pointerdown', ...close.mid(next)); did.sweeps++; } at('pointermove', ...close.mid(next)); cur = next; }
    at('pointerup', ...close.mid(cur)); __pw.settle(); __pw.advance(3);
  };
  window.building = (floors) => {
    const g = __pw.game; if (__pw.app.here < 0) { const i = g.b.findIndex((b, k) => !b.done && g.open(k)); const q = PLACES[i]; let put = false; for (const [u, v] of [[0.5, 0.1], [0.5, 0.3], [0.2, 0.5], [0.8, 0.5], [0.5, 0.7]]) { at('pointerdown', q.x + q.w * u, q.y + q.h * v); at('pointerup', q.x + q.w * u, q.y + q.h * v); if (__pw.app.here >= 0) { put = __pw.app.here === i; break; } } if (!put) throw new Error(`cannot click building ${i}, got ${__pw.app.here}`); }
    const i = __pw.app.here; if (__pw.app.brush) document.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }));
    if (floors) { const b = document.querySelector('[data-act=floor]'); if (b) { press(b); did.floors++; __pw.settle(); } }
    for (let r = 0; g.lit(i) && r < 60; r++) { for (const ids of strokes(g, __pw.app.close.p, i, 'careful')) stroke(ids); }
    if (g.lit(i)) throw new Error(`building ${i} still has ${g.lit(i)} lights`); __pw.advance(1); press('#back');
    for (let k = 0; k < 12; k++) { if (![...Object.keys(__pw.UPGRADES)].some((u) => g.cost(u) <= g.z)) break; if (!document.querySelector('#shop.on')) press('[data-act=shop]'); const b = document.querySelector('#shop [data-act=buy]:not([disabled])'); if (!b) break; press(b); did.buys++; }
    if (document.querySelector('#shop.on')) press('[data-act=closeShop]'); return g.finished;
  };
});
await page.addStyleTag({ content: '#shop,#panel,#city,#back,#purse{transition:none!important}' });
let trouble = ''; for (let n = 0; n < 32 && !trouble; n++) { trouble = await page.evaluate((f) => { try { building(f); return ''; } catch (e) { return e.message; } }, n % 5 === 4).catch((e) => String(e)); if ([7, 15, 23].includes(n)) await shot(`1${(n + 1) / 8}-city-${n + 1}`); }
ok(!trouble, `the bot puts all 32 buildings to bed by hand${trouble ? `: ${trouble}` : ''}`);
const end = await page.evaluate(() => ({ left: __pw.game.left, stars: __pw.game.stars, ...did })); console.log(`     ${end.sweeps} sweeps, ${end.floors} floor switches, ${end.buys} upgrades, ${end.stars} of 96 stars, ${end.left} light left`);
ok(end.left === 1, 'one light is left: your own'); ok(end.stars >= 88, 'nearly every star can be won with a real sweep'); await pause(300); await shot('14-one-left');
await page.mouse.click(1185, 692); await pause(400); ok((await page.evaluate(() => __pw.game.left)) === 0 && await page.isVisible('#end.on'), 'your own window goes out last, and the game ends'); await shot('15-end'); await page.click('[data-act=resume]'); await pause(200); await shot('16-after');
}
ok(!errors.length, `no script errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
await browser.close(); server.close(); console.log(`${fails ? `SMOKE FAIL: ${fails} of ${count}` : `SMOKE PASS: ${count} checks`} in ${Math.round((Date.now() - began) / 1000)} s`); process.exit(fails ? 1 : 0);
