// How hard the page works: while nobody moves, while sweeping, and while a big chain runs. Usage: node tools/cpu_check.mjs
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright'); const server = await serve('game'); const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(`http://127.0.0.1:${server.address().port}/?new`); await page.waitForSelector('[data-ready]'); await page.click('[data-act=play]'); await page.waitForTimeout(600);
const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable'); const read = async () => ({ ...Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value])), f: await page.evaluate(() => __pw.app.frames) });
const measure = async (what, act) => { const a = await read(); await act(); const b = await read(); const t = b.Timestamp - a.Timestamp; const n = b.f - a.f; const ms = (b.TaskDuration - a.TaskDuration) * 1000; console.log(`${what.padEnd(22)} ${(ms / t / 10).toFixed(1).padStart(5)}% of one core, ${Math.round(n / t)} frames a second, ${n ? (ms / n).toFixed(1) : 0} ms a frame`); };
await measure('in a building, resting', () => page.waitForTimeout(3000));
const late = () => page.evaluate(() => { const g = new __pw.Game(); for (let i = 0; i < 27; i++) { for (const c of __pw.PLANS[i].cells) g.b[i].st[c] = 2; g.b[i].done = true; } g.up.hand = 7; __pw.use(g); });
await late(); await page.waitForTimeout(800); await measure('city, resting', () => page.waitForTimeout(3000));
await page.evaluate(() => __pw.enter(27)); await page.waitForTimeout(900);
const path = await page.evaluate(() => { const c = __pw.app.close; const s = __pw.app.scale; return c.p.cells.filter((i) => c.p.kind[i] === 'lamp').slice(0, 60).map((i) => c.mid(i).map((v) => v * s)); });
await measure('sweeping', async () => { await page.mouse.move(...path[0]); await page.mouse.down(); for (const q of path) { await page.mouse.move(...q, { steps: 2 }); await page.waitForTimeout(12); } });
await page.keyboard.press('Escape'); await page.mouse.up();
await page.evaluate(() => { const g = __pw.game; const { close } = __pw.app; for (const k of ['look', 'sheep', 'hall', 'tv', 'lamp']) for (;;) { const l = close.p.cells.filter((c) => close.p.kind[c] === k && g.b[27].st[c] === 0); if (!l.length) break; g.release(27, l.slice(0, 60)); } g.drain(); close.set(27, g.b[27].st); });
const party = await page.evaluate(() => { const c = __pw.app.close; const s = __pw.app.scale; return c.p.cells.filter((i) => c.p.kind[i] === 'party').map((i) => c.mid(i).map((v) => v * s)); });
await page.mouse.move(...party[0]); await page.mouse.down(); for (const q of party) await page.mouse.move(...q, { steps: 2 }); await measure('a long chain', async () => { await page.mouse.up(); await page.waitForFunction(() => !__pw.app.close.busy, null, { timeout: 15000 }); });
await browser.close(); server.close();
