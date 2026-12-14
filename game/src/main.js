// Lantern Cove — game flow: aim, charge, cast, wait for the bite, hook it,
// then play the tension on the reel. A day lasts until the sun goes down;
// beat the dusk quota, spend the coins on better tackle, and go again.

import { makeRng, clamp, lerp } from './rng.js';
import { SPECIES, SHOP, gearById, nextUpgrade, rollSpecies, rollCatch } from './species.js';
import { drawScene, rodTip, VIEW_W, VIEW_H } from './render.js';
import { sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const rng = makeRng(Number(params.get('seed')) || 20261214);
const DAY_SECONDS = 210;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const el = (id) => document.getElementById(id);
const hud = {
  coins: el('stat-coins'), caught: el('stat-caught'), value: el('stat-value'),
  quotaText: el('quota-text'), quotaFill: el('quota-fill'), sunFill: el('sun-fill'),
  sunDot: el('sun-dot'), dayLabel: el('day-label'),
  prompt: el('prompt'), gear: el('gear-line'),
  meterWrap: el('meter-wrap'), meterLabel: el('meter-label'),
  meterFill: el('meter-fill'), meterZone: el('meter-zone'), meterHint: el('meter-hint'),
  panel: el('panel'), panelTitle: el('panel-title'), panelBody: el('panel-body'), panelFoot: el('panel-foot'),
  catchCard: el('catch-card'), toast: el('toast'), overlay: el('overlay'), status: el('status'),
};

const game = {
  phase: 'idle', // idle | charging | casting | waiting | bite | reeling | caught | dayover
  day: 1,
  daylight: 1,
  coins: 40,
  quota: 300,
  log: [],
  gear: { rod: 'rod1', bait: 'bait1', line: 'line1' },
  aim: { x: 860, y: 622 },
  power: 0,
  powerDir: 1,
  castT: 0,
  castFrom: { x: 0, y: 0 },
  castTo: { x: 0, y: 0 },
  bobber: { x: 860, y: 622 },
  waitTimer: 0,
  nibbleTimer: 0,
  biteTimer: 0,
  hooked: null,
  holding: false,
  panel: null,
  cardTimer: 0,
  toastTimer: 0,
  particles: [],
  ripples: [],
  shadows: [],
  reelTickTimer: 0,
};

for (let i = 0; i < 9; i++) {
  game.shadows.push({
    x: rng.range(480, 1240), y: rng.range(520, 740),
    size: rng.range(20, 44), dir: rng.chance(0.5) ? 1 : -1,
    speed: rng.range(14, 38), phase: rng.range(0, 6),
  });
}

const rod = () => gearById(game.gear.rod);
const bait = () => gearById(game.gear.bait);
const line = () => gearById(game.gear.line);
const todayLog = () => game.log.filter((e) => e.day === game.day);
const todayValue = () => todayLog().reduce((sum, e) => sum + e.value, 0);
const depthOf = (x) => clamp((x - 470) / 700, 0, 1);

function announce(text) { hud.status.textContent = text; }

function toast(html, seconds = 2.4) {
  hud.toast.innerHTML = html;
  hud.toast.hidden = false;
  game.toastTimer = seconds;
}

function splash(x, y, n = 16, color = 'rgba(220,240,255,A)') {
  for (let i = 0; i < n; i++) {
    game.particles.push({
      x, y, vx: rng.range(-70, 70), vy: rng.range(-190, -40),
      r: rng.range(2, 4.6), life: rng.range(0.35, 0.75), maxLife: 0.75, color,
    });
  }
  game.ripples.push({ x, y: y + 4, life: 1.1, maxLife: 1.1, maxR: 74 });
}

function sparkles(x, y, n = 26) {
  for (let i = 0; i < n; i++) {
    game.particles.push({
      x: x + rng.range(-70, 70), y: y + rng.range(-46, 30),
      vx: rng.range(-24, 24), vy: rng.range(-64, -12),
      r: rng.range(2.4, 5), life: rng.range(0.6, 1.3), maxLife: 1.3,
      color: 'rgba(255,214,110,A)',
    });
  }
}

/* ---------------- actions ---------------- */

function startCharge() {
  if (game.phase !== 'idle') return;
  game.phase = 'charging';
  game.power = 0;
  game.powerDir = 1;
  closePanel();
}

function releaseCast(time) {
  if (game.phase !== 'charging') return;
  const ideal = depthOf(game.aim.x);
  const error = (game.power - ideal) * 560 * rod().power;
  const landX = clamp(game.aim.x + error, 492, 1196);
  const landY = clamp(game.aim.y + rng.range(-9, 9), 502, 736);
  game.castFrom = rodTip(game, time);
  game.castTo = { x: landX, y: landY };
  game.bobber = { ...game.castFrom };
  game.castT = 0;
  game.phase = 'casting';
  sfx.cast();
  announce('Cast away');
}

function beginWaiting() {
  game.phase = 'waiting';
  const patience = rng.range(2.6, 6.4) - bait().luck * 0.9;
  game.waitTimer = Math.max(1.4, patience);
  game.nibbleTimer = rng.range(0.8, 1.6);
  splash(game.bobber.x, game.bobber.y, 13);
  sfx.splash();
}

function hookFish() {
  const depth = depthOf(game.bobber.x);
  const species = rollSpecies(rng, depth, bait().luck);
  const caught = rollCatch(rng, species);
  game.hooked = {
    ...caught,
    x: game.bobber.x, y: game.bobber.y,
    startX: game.bobber.x, baseY: game.bobber.y,
    dist: clamp((game.bobber.x - 452) / 720, 0.12, 1),
    tension: 0.34,
    surgeTimer: rng.range(1.1, 2.1),
    surging: 0,
    jump: 0,
    angle: 0,
  };
  game.phase = 'reeling';
  game.holding = false;
  splash(game.bobber.x, game.bobber.y, 26);
  sfx.hook();
  announce(`Hooked a ${species.name}! Reel it in, watch the tension.`);
}

function landFish() {
  const h = game.hooked;
  const entry = { species: h.species, kg: h.kg, value: h.value, day: game.day };
  game.log.push(entry);
  game.coins += h.value;
  game.phase = 'caught';
  game.cardTimer = 3.4;
  h.x = 468; h.y = 512; h.angle = -0.55;
  splash(452, 586, 30);
  const rare = ['rare', 'epic', 'legendary'].includes(h.species.rarity);
  if (rare) sparkles(468, 500, 34);
  sfx.caught(rare);
  sfx.coin();
  showCatchCard(entry);
  announce(`Caught a ${h.species.name}, ${h.kg} kilograms, worth ${h.value} coins.`);
  refreshHud();
}

function loseFish(reason) {
  const name = game.hooked ? game.hooked.species.name : 'fish';
  splash(game.hooked ? game.hooked.x : game.bobber.x, game.bobber.y, 20);
  game.hooked = null;
  game.phase = 'idle';
  if (reason === 'snap') {
    sfx.snap();
    toast('💥 The line snapped!<br><small>Ease off when the tension runs red.</small>');
    announce('The line snapped. The fish is gone.');
  } else {
    sfx.escape();
    toast(`🌊 The ${name} slipped the hook…`);
    announce(`The ${name} escaped.`);
  }
}

function endDay() {
  game.phase = 'dayover';
  const value = todayValue();
  const won = value >= game.quota;
  const best = game.log.reduce((m, e) => (e.value > (m?.value ?? 0) ? e : m), null);
  sfx.dayEnd(won);
  hud.overlay.innerHTML = `
    <div class="overlay-card">
      <div class="big">${won ? '🏮🎉' : '🌙'}</div>
      <h2>${won ? 'Quota met — the cove glows!' : 'Dusk settles on the cove'}</h2>
      <p>${won
        ? 'The lanterns are lit, the log is full, and supper is on the house.'
        : 'The fish keep their secrets tonight. Better tackle, deeper casts, tomorrow.'}</p>
      <div class="totals">
        <div><span>Caught today</span><strong>${todayLog().length} 🎣</strong></div>
        <div><span>Day value</span><strong>${value}c</strong></div>
        <div><span>Quota</span><strong>${game.quota}c</strong></div>
        <div><span>Coins</span><strong>🪙 ${game.coins}</strong></div>
      </div>
      ${best ? `<p>Best catch so far: ${best.species.icon} <b>${best.species.name}</b> · ${best.kg} kg · ${best.value}c</p>` : ''}
      <button id="next-day" type="button">☀️ Start day ${game.day + 1}</button>
    </div>`;
  hud.overlay.hidden = false;
  el('next-day').addEventListener('click', () => {
    game.day += 1;
    game.daylight = 1;
    game.quota = Math.round(game.quota * 1.35);
    game.phase = 'idle';
    hud.overlay.hidden = true;
    toast(`☀️ Day ${game.day} — quota ${game.quota}c by dusk`);
    refreshHud();
  });
  announce(won ? 'Day over. Quota met.' : 'Day over. Quota missed.');
}

/* ---------------- UI panels ---------------- */

function showCatchCard(entry) {
  const sp = entry.species;
  hud.catchCard.innerHTML = `
    <div class="caught-label">🎣 Caught! · #${todayLog().length} today</div>
    <div class="caught-fish">${sp.icon}</div>
    <h2>${sp.name} <span class="rarity ${sp.rarity}">${sp.rarity}</span></h2>
    <div class="caught-meta"><b>${entry.kg} kg</b> · worth <b>${entry.value} coins</b> · day total <b>${todayValue()}c</b></div>
    <div class="caught-flavor">“${sp.flavor}”</div>`;
  hud.catchCard.hidden = false;
}

function logRow(e) {
  const sp = e.species;
  return `<div class="log-row">
    <div class="fish-ico">${sp.icon}</div>
    <div class="grow">
      <div class="name">${sp.name} <span class="rarity ${sp.rarity}">${sp.rarity}</span></div>
      <div class="sub">${e.kg} kg · day ${e.day}</div>
    </div>
    <div class="price">${e.value}c</div>
  </div>`;
}

function renderPanel() {
  if (!game.panel) { hud.panel.hidden = true; return; }
  hud.panel.hidden = false;
  el('btn-log').classList.toggle('active', game.panel === 'log');
  el('btn-shop').classList.toggle('active', game.panel === 'shop');

  if (game.panel === 'log') {
    hud.panelTitle.textContent = '📖 Catch log';
    const entries = [...game.log].reverse();
    hud.panelBody.innerHTML = entries.length
      ? entries.map(logRow).join('')
      : '<div class="empty-note">Nothing yet. The cove is patient, and so are the fish.<br><br>Cast toward the deep channel for the valuable ones.</div>';
    const best = game.log.reduce((m, e) => (e.value > (m?.value ?? 0) ? e : m), null);
    hud.panelFoot.innerHTML =
      `Today: <span class="good">${todayLog().length} fish · ${todayValue()}c</span> of ${game.quota}c quota` +
      (best ? `<br>Best ever: ${best.species.icon} ${best.species.name} · ${best.value}c` : '');
    return;
  }

  hud.panelTitle.textContent = '🛒 Tackle shop';
  const rows = [];
  for (const kind of ['rod', 'bait', 'line']) {
    const current = gearById(game.gear[kind]);
    rows.push(`<div class="shop-row owned">
      <div class="fish-ico">${current.icon}</div>
      <div class="grow"><div class="name">${current.name}</div>
      <div class="sub">${current.blurb}</div></div>
      <button type="button" disabled>Equipped ✓</button></div>`);
    const next = nextUpgrade(kind, game.gear[kind]);
    if (next) {
      const afford = game.coins >= next.price;
      rows.push(`<div class="shop-row">
        <div class="fish-ico">${next.icon}</div>
        <div class="grow"><div class="name">${next.name}</div>
        <div class="sub">${next.blurb}</div></div>
        <button type="button" data-buy="${next.id}" ${afford ? '' : 'disabled'}>🪙 ${next.price}c</button></div>`);
    }
  }
  hud.panelBody.innerHTML = rows.join('');
  hud.panelFoot.innerHTML = `You have <span class="good">🪙 ${game.coins} coins</span> · catches pay out on the spot`;
  hud.panelBody.querySelectorAll('[data-buy]').forEach((btn) => {
    btn.addEventListener('click', () => buyGear(btn.dataset.buy));
  });
}

function buyGear(id) {
  const item = gearById(id);
  if (!item || game.coins < item.price) { sfx.denied(); return; }
  game.coins -= item.price;
  game.gear[item.kind] = item.id;
  sfx.buy();
  toast(`${item.icon} <b>${item.name}</b> equipped!`);
  refreshHud();
  renderPanel();
}

function openPanel(which) {
  game.panel = game.panel === which ? null : which;
  renderPanel();
}
function closePanel() {
  game.panel = null;
  renderPanel();
  el('btn-log').classList.remove('active');
  el('btn-shop').classList.remove('active');
}

function refreshHud() {
  hud.coins.textContent = game.coins;
  hud.caught.textContent = todayLog().length;
  hud.value.textContent = `${todayValue()}c`;
  hud.quotaText.textContent = `${todayValue()} / ${game.quota}c`;
  hud.quotaFill.style.width = `${clamp(todayValue() / game.quota * 100, 0, 100)}%`;
  hud.dayLabel.textContent = `Day ${game.day} · golden hour`;
  hud.gear.textContent = `${rod().icon} ${rod().name} · ${bait().icon} ${bait().name} · ${line().icon} ${line().name}`;
}

function refreshPrompt() {
  const p = hud.prompt;
  const meter = (label, frac, zone, hint, danger = false) => {
    hud.meterWrap.hidden = false;
    hud.meterLabel.textContent = label;
    hud.meterFill.style.width = `${clamp(frac, 0, 1) * 100}%`;
    hud.meterFill.classList.toggle('danger', danger);
    hud.meterZone.style.left = `${zone[0] * 100}%`;
    hud.meterZone.style.width = `${(zone[1] - zone[0]) * 100}%`;
    hud.meterHint.textContent = hint;
  };
  switch (game.phase) {
    case 'idle':
      p.innerHTML = '🎯 Aim with the mouse · hold <kbd>Space</kbd> / mouse to charge your cast';
      hud.meterWrap.hidden = true;
      break;
    case 'charging': {
      const ideal = depthOf(game.aim.x);
      p.innerHTML = '💪 Release in the <b>green zone</b> to land on your mark!';
      meter('Cast power', game.power, [ideal - 0.07, ideal + 0.07], '🎯 sweet spot');
      break;
    }
    case 'casting':
      p.innerHTML = '🪃 Away it goes…';
      hud.meterWrap.hidden = true;
      break;
    case 'waiting':
      p.innerHTML = '🤫 Bobber down… wait for the <b>!</b> then strike fast';
      hud.meterWrap.hidden = true;
      break;
    case 'bite':
      p.innerHTML = '<span class="urgent">❗ NOW! Click or press <kbd>Space</kbd>!</span>';
      hud.meterWrap.hidden = true;
      break;
    case 'reeling': {
      const h = game.hooked;
      p.innerHTML = `🎣 <b>${h.species.name}</b> on the line — hold to reel, ease off in the red!`;
      meter('Line tension', h.tension, [0.3, 0.8],
        h.tension > 0.85 ? '⚠️ IT WILL SNAP!' : h.surging > 0 ? '🌊 It surges!' : 'keep it green',
        h.tension > 0.82);
      break;
    }
    case 'caught':
      p.innerHTML = '🧺 Into the log it goes. Cast again!';
      hud.meterWrap.hidden = true;
      break;
    case 'dayover':
      p.innerHTML = '🌙 The lanterns take over from here.';
      hud.meterWrap.hidden = true;
      break;
  }
}

/* ---------------- simulation ---------------- */

function update(dt, time) {
  // Ambient life always swims.
  for (const s of game.shadows) {
    s.x += s.dir * s.speed * dt;
    if (game.phase === 'waiting' && Math.abs(s.x - game.bobber.x) < 190) {
      s.x += Math.sign(game.bobber.x - s.x) * 26 * dt;
      s.y += (game.bobber.y + 26 - s.y) * dt * 0.8;
    }
    if (s.x > 1300) { s.x = 470; }
    if (s.x < 450) { s.x = 1280; }
  }
  for (const p of game.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 520 * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const r of game.ripples) r.life -= dt;
  game.ripples = game.ripples.filter((r) => r.life > 0);

  if (game.toastTimer > 0) {
    game.toastTimer -= dt;
    if (game.toastTimer <= 0) hud.toast.hidden = true;
  }
  if (SHOT) return; // staged screenshot scenes hold their pose

  if (game.phase !== 'dayover') {
    game.daylight -= dt / DAY_SECONDS;
    if (game.daylight <= 0) {
      game.daylight = 0;
      if (['idle', 'caught'].includes(game.phase)) endDay();
    }
  }
  hud.sunFill.style.width = `${game.daylight * 100}%`;
  hud.sunDot.style.right = `${(1 - game.daylight) * 88 - 4}%`;

  switch (game.phase) {
    case 'charging':
      game.power += game.powerDir * dt * 1.05;
      if (game.power >= 1) { game.power = 1; game.powerDir = -1; }
      if (game.power <= 0) { game.power = 0; game.powerDir = 1; }
      break;
    case 'casting': {
      game.castT += dt / 0.85;
      const t = Math.min(1, game.castT);
      game.bobber.x = lerp(game.castFrom.x, game.castTo.x, t);
      game.bobber.y = lerp(game.castFrom.y, game.castTo.y, t) - Math.sin(t * Math.PI) * 190;
      if (game.castT >= 1) {
        game.bobber = { ...game.castTo };
        beginWaiting();
      }
      break;
    }
    case 'waiting':
      game.waitTimer -= dt;
      game.nibbleTimer -= dt;
      if (game.nibbleTimer <= 0) {
        game.nibbleTimer = rng.range(0.7, 1.7);
        game.ripples.push({ x: game.bobber.x + rng.range(-16, 16), y: game.bobber.y + 4, life: 0.9, maxLife: 0.9, maxR: 44 });
        sfx.plip();
      }
      if (game.waitTimer <= 0) {
        game.phase = 'bite';
        game.biteTimer = 0.9;
        splash(game.bobber.x, game.bobber.y, 10);
        sfx.bite();
        announce('A bite! Strike now!');
      }
      break;
    case 'bite':
      game.biteTimer -= dt;
      if (game.biteTimer <= 0) {
        game.phase = 'waiting';
        game.waitTimer = rng.range(1.6, 3.4);
        toast('💨 Too slow — it stole the bait!');
        sfx.escape();
      }
      break;
    case 'reeling': {
      const h = game.hooked;
      h.surgeTimer -= dt;
      if (h.surgeTimer <= 0) {
        h.surging = rng.range(0.55, 1.05);
        h.surgeTimer = rng.range(1.3, 2.6) - h.species.strength * 0.6;
        splash(h.x, h.baseY, 18);
      }
      if (h.surging > 0) h.surging -= dt;
      const surge = h.surging > 0 ? 1 : 0;
      if (game.holding) {
        const pull = rod().reel * 0.17 / (0.55 + h.species.strength + h.kg * 0.05);
        h.dist -= pull * dt * (surge ? 0.35 : 1);
        h.tension += dt * (0.5 + h.species.strength * 0.62 + surge * 0.55) / line().tension;
        game.reelTickTimer -= dt;
        if (game.reelTickTimer <= 0) { game.reelTickTimer = 0.09; sfx.reelTick(); }
        if (rng.chance(dt * 7)) splash(h.x, h.baseY, 5);
      } else {
        h.tension -= dt * 0.85;
        h.dist += dt * (0.018 + surge * 0.075) * (0.5 + h.species.strength);
      }
      h.tension = clamp(h.tension, 0.04, 1.05);
      h.dist = clamp(h.dist, 0, 1);
      h.x = lerp(456, h.startX, h.dist);
      h.jump = surge ? Math.sin(clamp(1 - h.surging, 0, 1) * Math.PI) : 0;
      h.y = h.baseY - h.jump * 74 - Math.max(0, Math.sin(time * 6)) * 7;
      h.angle = -0.28 - h.jump * 0.5 + Math.sin(time * 9) * 0.09;
      if (h.tension >= 1) loseFish('snap');
      else if (h.dist <= 0.005) landFish();
      else if (h.dist >= 0.999 && !game.holding) loseFish('escape');
      break;
    }
    case 'caught':
      game.cardTimer -= dt;
      if (game.cardTimer <= 0) {
        hud.catchCard.hidden = true;
        game.hooked = null;
        game.phase = game.daylight <= 0 ? 'idle' : 'idle';
        if (game.daylight <= 0) endDay();
      }
      break;
    default:
      break;
  }
  refreshPrompt();
}

/* ---------------- input ---------------- */

function toView(evt) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H);
  const ox = (rect.width - VIEW_W * scale) / 2;
  const oy = (rect.height - VIEW_H * scale) / 2;
  return {
    x: (evt.clientX - rect.left - ox) / scale,
    y: (evt.clientY - rect.top - oy) / scale,
  };
}

function press(time) {
  if (game.phase === 'idle') startCharge();
  else if (game.phase === 'bite') { hookFish(); game.holding = true; }
  else if (game.phase === 'reeling') game.holding = true;
  else if (game.phase === 'caught') {
    hud.catchCard.hidden = true;
    game.hooked = null;
    game.phase = 'idle';
    if (game.daylight <= 0 && !SHOT) endDay();
  }
  refreshPrompt();
}
function release(time) {
  if (game.phase === 'charging') releaseCast(time);
  game.holding = false;
  refreshPrompt();
}

let nowSeconds = 0;
canvas.addEventListener('pointermove', (evt) => {
  const p = toView(evt);
  game.aim.x = clamp(p.x, 492, 1196);
  game.aim.y = clamp(p.y, 502, 736);
});
canvas.addEventListener('pointerdown', (evt) => { evt.preventDefault(); press(nowSeconds); });
window.addEventListener('pointerup', () => release(nowSeconds));

const keysDown = new Set();
window.addEventListener('keydown', (evt) => {
  if (evt.repeat) return;
  const k = evt.key.toLowerCase();
  keysDown.add(k);
  if (k === ' ') { evt.preventDefault(); press(nowSeconds); }
  else if (k === 'l') openPanel('log');
  else if (k === 'b') openPanel('shop');
  else if (k === 'escape') closePanel();
  else if (k === 'm') toggleSound();
});
window.addEventListener('keyup', (evt) => {
  const k = evt.key.toLowerCase();
  keysDown.delete(k);
  if (k === ' ') { evt.preventDefault(); release(nowSeconds); }
});

function aimWithKeys(dt) {
  const speed = 430 * dt;
  if (keysDown.has('arrowleft') || keysDown.has('a')) game.aim.x -= speed;
  if (keysDown.has('arrowright') || keysDown.has('d')) game.aim.x += speed;
  if (keysDown.has('arrowup') || keysDown.has('w')) game.aim.y -= speed * 0.6;
  if (keysDown.has('arrowdown') || keysDown.has('s')) game.aim.y += speed * 0.6;
  game.aim.x = clamp(game.aim.x, 492, 1196);
  game.aim.y = clamp(game.aim.y, 502, 736);
}

function toggleSound() {
  const muted = sfx.toggleMute();
  el('btn-sound').textContent = muted ? '🔇' : '🔊';
}
el('btn-log').addEventListener('click', () => openPanel('log'));
el('btn-shop').addEventListener('click', () => openPanel('shop'));
el('panel-close').addEventListener('click', closePanel);
el('btn-sound').addEventListener('click', toggleSound);

/* ---------------- staged screenshot scenes ----------------
   ?shot=cover|log|shop|rare poses a real moment of the game (same code,
   same renderer) so the entry screenshots show it at its most complete. */

function sampleLog() {
  const byId = (id) => SPECIES.find((s) => s.id === id);
  return [
    { species: byId('bluegill'), kg: 0.62, value: 21, day: 4 },
    { species: byId('perch'), kg: 0.94, value: 36, day: 4 },
    { species: byId('trout'), kg: 1.48, value: 77, day: 4 },
    { species: byId('minnow'), kg: 0.21, value: 6, day: 4 },
    { species: byId('bass'), kg: 2.35, value: 113, day: 4 },
    { species: byId('koi'), kg: 1.62, value: 154, day: 4 },
    { species: byId('catfish'), kg: 3.1, value: 136, day: 4 },
  ];
}

function stageShot() {
  if (!SHOT) return;
  game.log = sampleLog();
  game.day = 4;
  game.quota = 740;
  game.daylight = 0.72;
  hud.sunFill.style.width = '72%';
  hud.sunDot.style.right = '21%';
  if (SHOT === 'cover') {
    game.coins = 186;
    const bass = SPECIES.find((s) => s.id === 'bass');
    game.phase = 'reeling';
    game.hooked = {
      species: bass, kg: 2.9, value: 139,
      x: 806, y: 548, startX: 1020, baseY: 622,
      dist: 0.52, tension: 0.63, surgeTimer: 9, surging: 0.7, jump: 0.85, angle: -0.62,
    };
    game.bobber = { x: 1020, y: 622 };
    splash(806, 622, 22);
    sparkles(806, 540, 10);
  } else if (SHOT === 'log') {
    game.coins = 214;
    game.panel = 'log';
    renderPanel();
  } else if (SHOT === 'shop') {
    game.coins = 264;
    game.gear = { rod: 'rod2', bait: 'bait1', line: 'line2' };
    game.panel = 'shop';
    renderPanel();
  } else if (SHOT === 'rare') {
    const golden = SPECIES.find((s) => s.id === 'golden');
    const entry = { species: golden, kg: 3.24, value: 616, day: 4 };
    game.log.push(entry);
    game.coins = 802;
    game.phase = 'caught';
    game.hooked = {
      ...entry, x: 468, y: 500, startX: 980, baseY: 622,
      dist: 0, tension: 0.3, surgeTimer: 9, surging: 0, jump: 0, angle: -0.55,
    };
    showCatchCard(entry);
    sparkles(468, 492, 40);
    splash(452, 586, 26);
  }
  refreshHud();
  refreshPrompt();
}

/* ---------------- main loop ---------------- */

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  nowSeconds = nowMs / 1000;
  aimWithKeys(dt);
  update(dt, nowSeconds);

  const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#1b2a4a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - VIEW_W * scale) / 2, (canvas.height - VIEW_H * scale) / 2);
  drawScene(ctx, game, nowSeconds);
  requestAnimationFrame(frame);
}

stageShot();
refreshHud();
refreshPrompt();
announce('Lantern Cove. Aim with the mouse, hold space to charge your cast.');
requestAnimationFrame(frame);
