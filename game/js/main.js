// Wires the rules, the two views, the page, the sound and the save together.
import { Game, PLANS, LIT } from './logic.js';
import { BRUSH, UPGRADES, nameOf, STREETS, streetOf, fmt } from './data.js';
import { Skyline, PLACES, HOME, SEEN, starsOut } from './skyline.js';
import { FIGURES } from './stars.js';
import { Close } from './close.js';
import { UI, $ } from './ui.js';
import { Audio } from './audio.js';
import { Saver } from './save.js';

const params = new URLSearchParams(location.search); const manual = params.has('manual'); // tests move the clock themselves
const stage = $('stage'); const audio = new Audio(); const saver = new Saver();
const app = { game: new Game(), here: -1, scale: 1, frames: 0, brush: 0 }; const ui = new UI(app); app.ui = ui;
const mw = new Image(); mw.src = 'assets/milkyway.webp';
const sky = new Skyline($('sky'), $('city'), mw); app.sky = sky;
const close = new Close($('close'), $('over'), () => wake()); app.close = close;
const figures = () => Math.floor(app.game.finished / 2);

// ---------------------------------------------------------------- frames: only while something moves
let raf = 0; let last = 0;
function frame(t) { raf = 0; app.frames++; const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t; if (close.tick(dt)) wake(); else last = 0; if (app.here >= 0) ui.progress(); }
function wake() { if (!raf && !manual) raf = requestAnimationFrame(frame); }

function fit() {
  const w = innerWidth; const h = innerHeight; app.scale = Math.min(w / 1280, h / 720); stage.style.transform = `translate(${(w - 1280 * app.scale) / 2}px, ${(h - 720 * app.scale) / 2}px) scale(${app.scale})`;
  const px = app.scale * (devicePixelRatio || 1); sky.size(px); close.size(px); sky.paintSky(app.game.left, figures()); sky.paintCity(app.game);
}
let fitT = 0; addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(fit, 120); });
const at = (ev) => { const r = stage.getBoundingClientRect(); return [(ev.clientX - r.left) / app.scale, (ev.clientY - r.top) / app.scale]; };

// ---------------------------------------------------------------- going in and out of a building
let leftSeen = 10000; // the number the plate and the sky show
function enter(i) {
  const g = app.game; if (!g.open(i)) { audio.play('no'); return; }
  app.here = i; g.here = i; stage.classList.remove('far'); stage.classList.add('near'); ui.label(''); ui.last = null; ui.openShop(false);
  const b = PLACES[i]; const k = 3.4; $('city').style.transform = `translate(${484 - (b.x + b.w / 2) * k}px, ${760 - (b.y + b.h) * k}px) scale(${k})`;
  close.set(i, g.b[i].st); close.kind = null; close.overlay(); ui.panel(); levers(); hints(); audio.play('whoosh', 0.8); setTimeout(() => ui.kinds?.forEach((n) => ui.met.add(n)), 400);
}
function leave() {
  if (app.here < 0) return; cancel(); const i = app.here; settle(); $('floats').replaceChildren(); app.here = -1; app.game.here = -1; close.i = -1; stage.classList.remove('near'); stage.classList.add('far'); $('city').style.transform = ''; $('back').classList.remove('call'); ui.badge(''); ui.openShop(false); $('cheer').classList.remove('on'); $('levers').replaceChildren(); audio.play('whoosh', 0.6);
  arrive(i);
}
// The city takes in what happened: the count runs down, new stars come out, a constellation shows.
function arrive() {
  const g = app.game; const left = g.left; const was = starsOut(leftSeen); const now = starsOut(left); const had = sky.figures; ui.count(leftSeen, left); leftSeen = left; sky.paintSky(left, figures()); sky.paintCity(g);
  if (now > was) { const fresh = SEEN.slice(was, now); const step = Math.max(1, Math.ceil(fresh.length / 40)); fresh.filter((_, k) => k % step === 0).forEach(([x, y], k) => { const e = document.createElement('i'); e.style.left = `${x}px`; e.style.top = `${y}px`; e.style.animationDelay = `${0.15 + (k % 12) * 0.06}s`; $('stars').append(e); setTimeout(() => e.remove(), 2200); }); }
  if (sky.figures > had && had >= 0) { const [x0, , x1, y1] = sky.box(sky.figures - 1); const { name } = FIGURES[sky.figures - 1]; sky.hoverFigure = sky.figures - 1; sky.paintSky(left); audio.play('figure', 0.8); ui.label(`<b>${name}</b><span>${sky.figures} of 16 constellations</span>`, (x0 + x1) / 2, y1 + 60); app.hold = setTimeout(() => { sky.hoverFigure = -1; sky.paintSky(app.game.left); ui.label(''); }, 3600); }
  if (app.meteor) { app.meteor = false; meteor(); } ui.purse(); hints();
}
function meteor() { const e = document.createElement('div'); e.className = 'meteor'; e.style.left = `${240 + Math.random() * 420}px`; e.style.top = `${60 + Math.random() * 90}px`; $('stars').append(e); audio.play('meteor', 0.6); setTimeout(() => e.remove(), 1100); }
// Finishes what is still moving, so nothing is lost when a player is faster than the lights.
function settle() { while (close.busy) close.tick(0.5); }

// ---------------------------------------------------------------- the sweep
let hand = null; // { kind, ids, x, y }
function pickAt(x, y) {
  const p = close.p; const r = BRUSH[Math.min(app.brush, app.game.up.brush)]; const st = app.game.b[app.here].st; const out = [];
  if (!r) { const c = close.at(x, y); if (c >= 0) out.push(c); } else { const a = Math.floor((x - close.x) / close.cw); const b = Math.floor((y - close.y) / close.ch); for (let d = 0; d <= r; d++) for (let v = -d; v <= d; v++) for (let u = -d; u <= d; u++) if (Math.max(Math.abs(u), Math.abs(v)) === d) { const c = p.at(a + u, b + v); if (c >= 0) out.push(c); } }
  return out.filter((c) => st[c] === LIT);
}
function reach(x, y) {
  const g = app.game; const n = Math.max(1, Math.ceil(Math.hypot(x - hand.x, y - hand.y) / (Math.min(close.cw, close.ch) * 0.3))); const [ox, oy] = [hand.x, hand.y]; let grew = false;
  for (let k = 1; k <= n; k++) for (const c of pickAt(ox + ((x - ox) * k) / n, oy + ((y - oy) * k) / n)) {
    if (!hand.kind) { hand.kind = close.p.kind[c]; close.kind = hand.kind; }
    if (close.p.kind[c] === hand.kind && !hand.ids.includes(c) && hand.ids.length < g.hand) { hand.ids.push(c); grew = true; }
  }
  hand.x = x; hand.y = y; if (grew) { audio.play('click', 0.5 + 0.3 * Math.random(), 0.94 + 0.012 * (hand.ids.length % 12)); const v = g.preview(app.here, hand.ids); hand.v = v; close.goes = v.waves.flat(); close.hold(hand.ids); ui.now({ sweep: v }); }
  if (hand.ids.length) ui.badge(`${hand.ids.length} of ${g.hand}${hand.v?.chain ? ` &nbsp; <b>chain ${hand.v.chain}</b>` : ''}`, x, y, hand.ids.length >= g.hand);
}
function cancel() { if (!hand) return; hand = null; close.kind = null; close.goes = null; close.hold([]); ui.badge(''); ui.now(null); }
function letGo() {
  const h = hand; hand = null; if (!h) return; close.kind = null; close.goes = null; ui.badge(''); if (!h.ids.length) { close.overlay(); return; }
  close.pick = []; run(app.game.release(app.here, h.ids), h.x, h.y);
}
function run(e, x, y) {
  if (!e) { close.overlay(); return; } const i = app.here; ui.last = e; close.hover = -1; let seen = 0;
  const wait = close.play(e, (q) => { audio.go(q.j, q.n, q.cells.length); if (q.j) seen += q.cells.length; if (e.chain >= 5 && q.j && app.here === i) ui.cheer(`Chain ${seen}`, 1700); });
  if (!e.dark) audio.play('wait', 0.7); if (e.got) ui.float(`+${fmt(e.got)} z`, Math.min(900, x), Math.max(90, y - 30));
  setTimeout(() => { if (app.here === i && !hand) ui.now(null); }, manual ? 0 : app.game.lit(i) ? Math.min(500, wait * 1000) : wait * 1000 + 400); events(wait); ui.purse(); setTimeout(() => { if (app.here === i) $('back').classList.toggle('call', app.game.lit(i) === 0); }, manual ? 0 : wait * 1000 + 300); hints(); levers(); audio.play('blind', 0.4);
}

// ---------------------------------------------------------------- events from the rules
function events(wait = 0) {
  const later = (fn) => (manual ? fn() : setTimeout(fn, wait * 1000 + 250));
  for (const e of app.game.drain()) {
    if (e.type === 'stars') later(() => { ui.cheer(`${e.won.map((_, k) => `<i class="star" style="animation-delay:${k * 0.12}s"></i>`).join('')}<small>+${fmt(e.bonus)} z, and 2% more z from now on${e.won.length > 1 ? ' for each star' : ''}</small>`, 3400); audio.play('star', 0.8); if (e.won.includes(2)) app.meteor = true; const now = $('now')?.dataset.h; if (app.here === e.i) { ui.panel(); if (now && hand) ui.now({ sweep: hand.v }); } });
    if (e.type === 'done') { later(() => audio.play('done', 0.7)); saver.save(app.game); }
    if (e.type === 'street') later(() => { ui.toast(`${STREETS[e.s].name} is open`); audio.play('street', 0.6); });
    if (e.type === 'release' && e.how === 'porter' && app.here < 0 && !document.hidden) { const c = sky.city.getContext('2d'); for (const k of e.ids) sky.cell(c, e.i, k, app.game, true); }
  }
}

// ---------------------------------------------------------------- hints: one at a time, gone once done
function hints() {
  const g = app.game; const i = app.here; const b = g.b[i];
  if (i >= 0) {
    const fresh = g.lit(i) === PLANS[i].size && !b.done; const few = g.finished < 6;
    if (i === 0 && !b.done && fresh) return ui.hint('sweep', 'Hold the mouse button and sweep over the lamps. Let go, and they go out.');
    if (i === 1 && !b.done && fresh) return ui.hint('look', 'Orange windows wait for the one they look at. Sweep them first: they stay tucked in and wait.');
    if (i === 1 && !b.done && [...PLANS[1].cells].every((c) => PLANS[1].kind[c] !== 'look' || b.st[c] !== LIT)) return ui.hint('last', 'Now find the lamps they are all waiting for, and switch those off last.');
    if (few && fresh && PLANS[i].kind.includes('party') && !g.b.slice(0, i).some((q, k) => q.done && PLANS[k].kind.includes('party'))) return ui.hint('party', 'What is most of the building waiting for? Leave that for your last sweep.');
    return ui.hint('', '');
  }
  if (g.over) return ui.hint('', '');
  if (g.canFinish) return ui.hint('own', 'One light left: yours. The red house, bottom right.');
  if (g.finished === 0) return ui.hint('first', 'Pick the building at the front left.');
  if (g.finished === 1 && !g.up.hand && g.z >= g.cost('hand')) return ui.hint('buy', 'You have enough z for a longer arm. See Upgrades.');
  if (g.finished < 3) return ui.hint('next', 'Each building you put to bed brings out more stars. Pick the next one.');
  return ui.hint('', '');
}

// ---------------------------------------------------------------- the floor switch
function levers() {
  const box = $('levers'); const g = app.game; const i = app.here; box.replaceChildren(); if (i < 0) return; const n = g.floorUses - g.b[i].floors; if (n <= 0) return;
  const p = PLANS[i]; for (let y = 0; y < p.h; y++) { if (!g.floorIds(i, y).length) continue; const x = p.rows[y].search(/[^ ]/); const b = document.createElement('button'); b.dataset.act = 'floor'; b.dataset.y = y; b.title = `Tuck in this floor (${n} left)`; b.setAttribute('aria-label', b.title); b.style.cssText = `left:${close.x + x * close.cw - Math.min(12, close.cw * 0.4) - 24}px;top:${close.y + y * close.ch + 2}px;height:${close.ch - 4}px`; box.append(b); }
}

// ---------------------------------------------------------------- pointer
stage.addEventListener('pointerdown', (ev) => {
  audio.start(); if (ev.button === 2) return; if (ev.target.closest('button, #panel, #shop, #modal, #front, #end, #purse')) return; const [x, y] = at(ev);
  if (app.here >= 0) { if (ev.button || x > 930) return; ui.openShop(false); hand = { kind: null, ids: [], x, y, v: null }; close.hover = -1; try { stage.setPointerCapture(ev.pointerId); } catch { /* synthetic */ } reach(x, y); } else if (stage.classList.contains('far') && !app.ended) { if ($('shop').classList.contains('on')) { ui.openShop(false); return; } if (sky.atHome(x, y)) { home(); return; } const i = sky.at(x, y); if (i >= 0) enter(i); }
});
stage.addEventListener('pointermove', (ev) => {
  const [x, y] = at(ev);
  if (hand) { for (const e of ev.getCoalescedEvents?.().length ? ev.getCoalescedEvents() : [ev]) reach(...at(e)); return; }
  if (app.here >= 0) {
    const c = ev.target.closest('#panel, #shop, button') ? -1 : close.at(x, y); if (c === close.hover) return; close.hover = c; const st = app.game.b[app.here].st;
    if (c >= 0 && st[c] !== 2) { close.by = close.p.why(st, c); close.sets = close.p.waiting(c).filter((j) => st[j] !== 2); ui.now({ cell: c }); } else { close.by = null; close.sets = null; ui.now(null); } close.overlay(); return;
  }
  if (!stage.classList.contains('far') && !app.ended) return; if (ev.target.closest('button, #shop, #modal')) return;
  const i = app.ended ? -1 : sky.at(x, y); const mine = !app.ended && sky.atHome(x, y); const f = i < 0 && !mine ? sky.figureAt(x, y) : -1; const key = mine ? 'me' : i >= 0 ? i : f >= 0 ? `f${f}` : ''; if (key === app.over) return; app.over = key; clearTimeout(app.hold); stage.style.cursor = mine || i >= 0 ? 'pointer' : '';
  if (sky.hoverFigure !== f) { sky.hoverFigure = f; sky.paintSky(app.game.left); }
  if (mine) ui.label(`<b>Your window</b><span>${app.game.over ? 'Good night.' : app.game.canFinish ? 'The last one.' : 'It goes out last.'}</span>`, HOME.x + 19, HOME.y - 16); else if (i >= 0) ui.label(ui.building(i), PLACES[i].x + PLACES[i].w / 2, PLACES[i].y - 18); else if (f >= 0) ui.label(`<b>${FIGURES[f].name}</b>`, x, y - 16); else ui.label('');
});
// A second button sends no pointerdown while the first is held, only a mousedown.
stage.addEventListener('mousedown', (ev) => { if (ev.button === 2) cancel(); });
stage.addEventListener('pointerup', () => letGo()); stage.addEventListener('pointercancel', () => cancel()); stage.addEventListener('contextmenu', (ev) => ev.preventDefault());
stage.addEventListener('wheel', (ev) => { if (app.here >= 0 && app.game.up.brush) setBrush(app.brush + (ev.deltaY < 0 ? 1 : -1)); }, { passive: true });
addEventListener('keydown', (ev) => { if (ev.target.closest?.('textarea')) return; if (ev.key === 'Escape') { if (hand) cancel(); else if ($('modal').classList.contains('on')) ui.closeModal(); else if ($('shop').classList.contains('on')) ui.openShop(false); else leave(); } else if (['1', '2', '3'].includes(ev.key)) setBrush(Number(ev.key) - 1); });
function setBrush(n) { const b = Math.max(0, Math.min(app.game.up.brush, n)); if (b === app.brush) return; app.brush = b; if (app.game.up.brush) ui.cheer(`<small>Sweep: ${[1, 3, 5][b]} ${b ? 'windows' : 'window'} wide</small>`, 900); }

function home() { const g = app.game; if (g.over) return; if (!g.finish()) { audio.play('no', 0.6); ui.toast('Yours goes out last.'); return; } g.drain(); saver.save(g); ending(true); }
// The end: the last light, the whole sky, and nothing in the way of it.
function ending(first) {
  app.ended = true; ui.label(''); $('toasts').replaceChildren(); $('floats').replaceChildren(); ui.openShop(false); stage.classList.add('ending'); leftSeen = 0; ui.hint('', ''); sky.paintCity(app.game); sky.paintSky(0, figures()); if (first) { audio.play('end'); for (let k = 0; k < 5; k++) setTimeout(meteor, 1600 + k * 1300); }
  const g = app.game; $('end').innerHTML = `<h2>Good night.</h2><p>10,000 windows dark. ${fmt(SEEN.length)} stars, where they really stand on a summer night. ${g.stars} of 96 building stars. ${Math.floor(g.time / 3600) ? `${Math.floor(g.time / 3600)} h ` : ''}${Math.floor((g.time % 3600) / 60)} min.</p><div class="row"><button class="btn" data-act="look">Just the sky</button><button class="btn gold" data-act="resume">Back to the city</button></div>`; setTimeout(() => $('end').classList.add('on'), first && !manual ? 4200 : 50);
}

// ---------------------------------------------------------------- buttons
const gpu = () => { try { const c = document.createElement('canvas').getContext('webgl'); const x = c.getExtension('WEBGL_debug_renderer_info'); return x ? c.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown'; } catch { return 'unknown'; } };
const acts = {
  play() { stage.classList.remove('title'); stage.classList.add('far'); if (app.game.over) { ending(false); return; } if (!app.game.finished && app.game.lit(0) === PLANS[0].size) enter(0); else { hints(); ui.purse(); } saver.start(() => app.game); if (app.back) { ui.toast(app.back); app.back = ''; } },
  city: leave, shop() { ui.openShop(!$('shop').classList.contains('on')); }, closeShop() { ui.openShop(false); },
  buy(el) { if (app.game.buy(el.dataset.id)) { audio.play('buy', 0.8); app.game.drain(); if (el.dataset.id === 'brush') setBrush(app.game.up.brush); ui.shop(); ui.purse(); levers(); if (app.here >= 0 && !hand) ui.now(null); else hints(); saver.save(app.game); } else audio.play('no'); },
  again() { settle(); const i = app.here; app.game.restart(i); app.game.drain(); ui.last = null; close.set(i, app.game.b[i].st); close.overlay(); ui.panel(); levers(); hints(); $('back').classList.remove('call'); audio.play('blind', 0.7); },
  floor(el) { settle(); const e = app.game.pullFloor(app.here, Number(el.dataset.y)); if (e) { audio.play('lever', 0.8); run(e, close.x + 60, close.y + Number(el.dataset.y) * close.ch); } },
  resume() { app.ended = false; stage.classList.remove('ending', 'pure'); stage.classList.add('far'); $('end').classList.remove('on'); ui.plate(0); ui.purse(); hints(); },
  look() { $('end').classList.remove('on'); const back = () => { stage.removeEventListener('pointerdown', back); setTimeout(() => $('end').classList.add('on'), 50); }; setTimeout(() => stage.addEventListener('pointerdown', back), 300); },
  settings() {
    ui.modal(`<h2>Settings</h2><div class="tick">Sound <button class="btn" data-act="sound">${audio.on ? 'On' : 'Off'}</button></div><div class="tick">Music <button class="btn" data-act="music">${audio.music ? 'On' : 'Off'}</button></div>
      <p class="fine">Esc or the right mouse button cancels a sweep. The mouse wheel or keys 1 to 3 change its width once you have a wide sweep.</p><p class="fine">The game saves itself. A save code moves it to another browser.</p><textarea id="code" aria-label="Save code" spellcheck="false"></textarea><p class="fine" id="codeSay"></p>
      <div class="row"><button class="btn" data-act="export">Make a code</button><button class="btn" data-act="import">Load a code</button><button class="btn red" data-act="wipe">New game</button><button class="btn gold" data-act="closeModal">Close</button></div><p class="fine" id="tech"></p>`);
    let n = 0; let t0 = 0; const tick = (t) => { if (!t0) t0 = t; if (++n < 40) requestAnimationFrame(tick); else if ($('tech')) $('tech').textContent = `Screen ${Math.round(((n - 1) * 1000) / (t - t0))} Hz. ${gpu()}`; }; requestAnimationFrame(tick);
  },
  sound() { audio.set('on', !audio.on); acts.settings(); }, music() { audio.set('music', !audio.music); acts.settings(); }, closeModal() { ui.closeModal(); },
  export() { $('code').value = Saver.exportCode(app.game); $('code').select(); $('codeSay').textContent = 'Copy this and keep it somewhere safe.'; },
  import() { try { const r = Saver.importCode($('code').value); use(r.game); saver.save(app.game); ui.closeModal(); ui.toast('Loaded.'); } catch (e) { $('codeSay').textContent = e.message; } },
  wipe() { ui.modal('<h2>Start a new game?</h2><p>All 10,000 lights go back on, and your z, stars and upgrades are gone.</p><div class="row"><button class="btn red" data-act="wipeYes">Start again</button><button class="btn gold" data-act="closeModal">Keep my game</button></div>'); },
  wipeYes() { ui.closeModal(); use(new Game()); saver.save(app.game); enter(0); },
};
stage.addEventListener('click', (ev) => { const b = ev.target.closest('[data-act]'); if (!b || b.disabled) return; acts[b.dataset.act]?.(b); });

function use(game) { cancel(); if (app.here >= 0) { close.queue = []; close.fades = []; } app.game = game; app.here = -1; game.here = -1; close.i = -1; app.ended = false; app.brush = game.up.brush; stage.classList.remove('near', 'ending'); stage.classList.add('far'); $('city').style.transform = ''; $('end').classList.remove('on'); $('cheer').classList.remove('on'); $('levers').replaceChildren(); ui.openShop(false); ui.seen = new Set(); ui.met = new Set(); leftSeen = game.left; ui.plate(leftSeen); sky.figures = figures(); sky.hoverFigure = -1; sky.paintSky(leftSeen, figures()); sky.paintCity(game); ui.purse(); hints(); }

// ---------------------------------------------------------------- start
await Promise.all([document.fonts.load('20px "Kaisei Tokumin"'), document.fonts.load('500 14px "Zen Maru Gothic"'), document.fonts.load('700 14px "Zen Maru Gothic"'), mw.decode().catch(() => {})]);
const rec = params.has('new') ? null : await saver.load(); if (params.has('new')) await saver.load().catch(() => {});
if (rec) { app.game = rec.game; const got = app.game.over ? 0 : app.game.absent((Date.now() - rec.savedAt) / 1000); app.game.drain(); if (got >= 1) app.back = `Sweet dreams while you were away: +${fmt(got)} z`; }
app.brush = app.game.up.brush; leftSeen = app.game.left; fit(); ui.plate(leftSeen); ui.purse();
$('frontRow').innerHTML = `<button class="btn gold big" data-act="play">${rec && app.game.earned ? 'Go on' : 'Start'}</button>`;

let clock = performance.now();
if (!manual) {
  setInterval(() => { const t = performance.now(); const dt = (t - clock) / 1000; clock = t; if (stage.classList.contains('title') || app.ended) return; if (dt > 5) app.game.absent(dt); else app.game.tick(dt); events(); if (!document.hidden) { ui.purse(); if (app.here < 0 && app.game.left !== leftSeen) { leftSeen = app.game.left; ui.plate(leftSeen); } } }, 500);
  setInterval(() => { if (app.here >= 0 && !document.hidden && !close.busy && !hand) close.life(); }, 600);
}
window.__pw = { app, get game() { return app.game; }, use, enter, leave, settle, acts, Game, PLANS, UPGRADES, nameOf, streetOf, saver, audio, advance(sec) { for (let t = 0; t < sec; t += 0.05) { close.tick(0.05); } app.game.tick(sec); events(); ui.purse(); if (app.here >= 0) ui.progress(); } };
document.body.dataset.ready = '1';
