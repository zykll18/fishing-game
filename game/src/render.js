// Painting Lantern Cove: a golden-hour dock, layered hills, animated water,
// the angler, her bending rod, the line, and whatever is on the end of it.
// Everything is drawn with canvas paths — no image assets.

import { clamp, lerp } from './rng.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WATER_Y = 438;
export const DOCK = { x: 0, top: 572, edge: 392 };
export const HANDS = { x: 292, y: 468 };

/** Where the rod tip sits, given what the angler is doing. */
export function rodTip(game, time) {
  const idle = { x: 452, y: 322 + Math.sin(time * 1.4) * 4 };
  switch (game.phase) {
    case 'charging': {
      const p = game.power;
      return { x: lerp(idle.x, 300, p), y: lerp(idle.y, 268, p) };
    }
    case 'casting': {
      const t = Math.min(1, game.castT * 2.4);
      return { x: lerp(300, 520, t), y: lerp(268, 352, t * t) };
    }
    case 'reeling': {
      const bend = 0.35 + game.hooked.tension * 0.75;
      return { x: idle.x + bend * 66, y: idle.y + bend * 74 };
    }
    case 'bite':
      return { x: idle.x + 14, y: idle.y + 30 };
    default:
      return idle;
  }
}

function skyGradient(ctx, dusk) {
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y + 40);
  g.addColorStop(0, dusk > 0.6 ? '#2c2a5e' : '#3a4a8f');
  g.addColorStop(0.42, '#8a5a9e');
  g.addColorStop(0.72, '#e87a5c');
  g.addColorStop(1, '#ffb35c');
  return g;
}

function drawSky(ctx, game, time) {
  const dusk = 1 - game.daylight; // 0 fresh afternoon -> 1 last light
  ctx.fillStyle = skyGradient(ctx, dusk);
  ctx.fillRect(0, 0, VIEW_W, WATER_Y + 2);

  // Stars creep in as the light goes.
  if (dusk > 0.35) {
    ctx.fillStyle = `rgba(255,246,220,${(dusk - 0.35) * 1.1})`;
    for (let i = 0; i < 70; i++) {
      const x = (i * 173.3) % VIEW_W;
      const y = (i * 97.7) % 240;
      const tw = 0.6 + 0.4 * Math.sin(time * 2 + i);
      ctx.globalAlpha = tw;
      ctx.fillRect(x, y, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;
  }

  // The sun, sinking toward the hills as the day runs out.
  const sunX = 905;
  const sunY = lerp(300, 452, dusk);
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255,214,120,0.85)');
  glow.addColorStop(0.35, 'rgba(255,150,80,0.38)');
  glow.addColorStop(1, 'rgba(255,120,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd98a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
  ctx.fillStyle = '#fff0bc';
  ctx.fill();

  // Drifting dusk clouds.
  ctx.fillStyle = 'rgba(255,180,150,0.5)';
  const cloud = (x, y, s) => {
    ctx.beginPath();
    ctx.ellipse(x, y, 90 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 55 * s, y + 6 * s, 64 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 58 * s, y + 7 * s, 58 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  cloud(240 + Math.sin(time * 0.05) * 14, 118, 1.15);
  cloud(640, 76, 0.8);
  cloud(1080 - Math.sin(time * 0.04) * 12, 150, 1.3);
  ctx.fillStyle = 'rgba(120,80,140,0.45)';
  cloud(430, 196, 0.95);
  cloud(1180, 66, 0.7);

  // Birds heading home.
  ctx.strokeStyle = 'rgba(40,32,70,0.8)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const bx = ((time * 26 + i * 150) % 1500) - 110;
    const by = 120 + i * 26 + Math.sin(time * 2 + i * 2) * 5;
    const flap = Math.sin(time * 7 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap);
    ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }
}

function hillPath(ctx, baseY, amp, seedOff) {
  ctx.beginPath();
  ctx.moveTo(-20, WATER_Y + 4);
  for (let x = -20; x <= VIEW_W + 20; x += 40) {
    const y = baseY
      - Math.abs(Math.sin(x * 0.004 + seedOff)) * amp
      - Math.sin(x * 0.011 + seedOff * 2) * amp * 0.28;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W + 20, WATER_Y + 4);
  ctx.closePath();
}

function pine(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 2.4 * s, y - 16 * s, 4.8 * s, 16 * s);
  for (let i = 0; i < 3; i++) {
    const w = (30 - i * 7) * s;
    const ty = y - (14 + i * 20) * s;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, ty);
    ctx.lineTo(x, ty - 30 * s);
    ctx.lineTo(x + w / 2, ty);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHills(ctx) {
  ctx.fillStyle = '#5a4a7d';
  hillPath(ctx, WATER_Y - 66, 120, 1.7);
  ctx.fill();
  ctx.fillStyle = '#40365f';
  hillPath(ctx, WATER_Y - 26, 84, 4.2);
  ctx.fill();
  // Pine silhouettes along the near shore.
  for (let i = 0; i < 26; i++) {
    const x = 30 + i * 50 + ((i * 37) % 23);
    const s = 0.75 + ((i * 53) % 40) / 55;
    pine(ctx, x, WATER_Y + 2, s, '#2c2a4a');
  }
  // A tiny shrine lantern on the far point.
  ctx.fillStyle = '#2c2a4a';
  ctx.fillRect(1146, WATER_Y - 58, 7, 58);
  ctx.fillRect(1132, WATER_Y - 70, 35, 8);
  const lamp = ctx.createRadialGradient(1150, WATER_Y - 48, 2, 1150, WATER_Y - 48, 42);
  lamp.addColorStop(0, 'rgba(255,210,110,0.95)');
  lamp.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(1106, WATER_Y - 92, 88, 88);
  ctx.fillStyle = '#ffe2a0';
  ctx.fillRect(1142, WATER_Y - 56, 16, 18);
}

function drawWater(ctx, game, time) {
  const g = ctx.createLinearGradient(0, WATER_Y, 0, VIEW_H);
  g.addColorStop(0, '#e88a5c');
  g.addColorStop(0.14, '#7a6a9e');
  g.addColorStop(0.45, '#2e4a7d');
  g.addColorStop(1, '#16294f');
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_Y, VIEW_W, VIEW_H - WATER_Y);

  // Sun glitter path.
  for (let i = 0; i < 90; i++) {
    const row = i / 90;
    const y = WATER_Y + 8 + row * 300;
    const spread = 26 + row * 190;
    const x = 905 + Math.sin(i * 12.9898) * spread + Math.sin(time * 1.6 + i) * 7;
    const w = 12 + row * 46 + Math.sin(time * 3 + i * 2.1) * 7;
    ctx.fillStyle = `rgba(255,${196 - row * 40},110,${0.5 - row * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(4, w / 2), 2.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gentle wave strokes everywhere else.
  ctx.strokeStyle = 'rgba(190,220,255,0.20)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    const x = (i * 197.3 + Math.sin(time * 0.7 + i) * 16) % VIEW_W;
    const y = WATER_Y + 26 + ((i * 61.7) % 320);
    const w = 22 + (i % 5) * 9;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.quadraticCurveTo(x, y - 3.4, x + w / 2, y);
    ctx.stroke();
  }

  // Lily pads and reed beds.
  const pad = (x, y, r) => {
    ctx.fillStyle = '#2f6b4a';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.36, 0, 0.35, Math.PI * 2 - 0.35);
    ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(140,220,170,0.35)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.25, y - r * 0.1, r * 0.5, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  pad(560, 716, 42); pad(632, 742, 30); pad(1078, 700, 48); pad(1164, 736, 34); pad(492, 756, 26);
  ctx.fillStyle = '#f2a7c3';
  ctx.beginPath(); ctx.ellipse(1078, 692, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(560, 709, 7, 5, 0, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = '#2a5a42';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  const reedClump = (baseX, baseY, n) => {
    for (let i = 0; i < n; i++) {
      const x = baseX + (i - n / 2) * 9;
      const h = 62 + ((i * 29) % 38);
      const sway = Math.sin(time * 1.3 + i * 1.4 + baseX) * 6;
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.quadraticCurveTo(x + sway * 0.4, baseY - h * 0.6, x + sway, baseY - h);
      ctx.stroke();
      if (i % 3 === 0) {
        ctx.fillStyle = '#7a4a2c';
        ctx.beginPath();
        ctx.ellipse(x + sway, baseY - h - 7, 4.4, 11, sway * 0.02, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };
  reedClump(470, 742, 7);
  reedClump(1216, 726, 8);
  reedClump(1010, 762, 6);
}

/** A fish silhouette cruising under the surface. */
function drawShadow(ctx, s, time) {
  const bob = Math.sin(time * 2 + s.phase) * 3;
  ctx.save();
  ctx.translate(s.x, s.y + bob);
  ctx.scale(s.dir, 1);
  ctx.fillStyle = 'rgba(10,26,48,0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 0, s.size, s.size * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s.size * 0.92, 0);
  ctx.lineTo(-s.size * 1.45, -s.size * 0.42);
  ctx.lineTo(-s.size * 1.45, s.size * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A proper fish, drawn facing right, centred on (x, y). size = half-length. */
export function drawFish(ctx, x, y, size, sp, { flip = false, angle = 0, wiggle = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(flip ? -1 : 1, 1);
  const L = size * (sp.long ? 1.35 : 1);
  const H = size * (sp.long ? 0.42 : 0.58);
  const tailSwing = Math.sin(wiggle) * size * 0.22;

  // Tail fin.
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.82, 0);
  ctx.quadraticCurveTo(-L * 1.28, -H * 0.95 + tailSwing, -L * 1.34, -H * 1.05 + tailSwing);
  ctx.quadraticCurveTo(-L * 1.12, tailSwing * 0.5, -L * 1.34, H * 1.05 + tailSwing);
  ctx.quadraticCurveTo(-L * 1.28, H * 0.95 + tailSwing, -L * 0.82, 0);
  ctx.fill();
  // Dorsal fin.
  ctx.beginPath();
  ctx.moveTo(-L * 0.35, -H * 0.82);
  ctx.quadraticCurveTo(0, -H * 1.5, L * 0.34, -H * 0.8);
  ctx.quadraticCurveTo(0, -H * 0.62, -L * 0.35, -H * 0.82);
  ctx.fill();

  // Body.
  const bodyGrad = ctx.createLinearGradient(0, -H, 0, H);
  bodyGrad.addColorStop(0, sp.body);
  bodyGrad.addColorStop(0.62, sp.body);
  bodyGrad.addColorStop(1, '#f4ead2');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-L, 0);
  ctx.quadraticCurveTo(-L * 0.45, -H * 1.12, L * 0.28, -H * 0.92);
  ctx.quadraticCurveTo(L * 0.92, -H * 0.55, L, 0);
  ctx.quadraticCurveTo(L * 0.92, H * 0.55, L * 0.28, H * 0.92);
  ctx.quadraticCurveTo(-L * 0.45, H * 1.12, -L, 0);
  ctx.fill();

  ctx.save();
  ctx.clip();
  if (sp.stripes) {
    ctx.fillStyle = 'rgba(38,58,34,0.55)';
    for (let i = 0; i < 5; i++) ctx.fillRect(-L * 0.55 + i * L * 0.3, -H * 1.2, L * 0.13, H * 2.4);
  }
  if (sp.spots) {
    ctx.fillStyle = 'rgba(40,40,60,0.4)';
    for (let i = 0; i < 16; i++) {
      const sx = -L * 0.8 + ((i * 37) % 100) / 100 * L * 1.6;
      const sy = -H * 0.7 + ((i * 53) % 100) / 100 * H * 1.3;
      ctx.beginPath(); ctx.arc(sx, sy, size * 0.07, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (sp.patches) {
    ctx.fillStyle = 'rgba(224,100,58,0.85)';
    ctx.beginPath(); ctx.ellipse(-L * 0.3, -H * 0.3, L * 0.34, H * 0.55, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(L * 0.45, H * 0.35, L * 0.26, H * 0.45, -0.3, 0, Math.PI * 2); ctx.fill();
  }
  // Scale sheen.
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = Math.max(1.2, size * 0.035);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 5; c++) {
      ctx.beginPath();
      ctx.arc(-L * 0.55 + c * L * 0.3 + (r % 2) * L * 0.14, -H * 0.45 + r * H * 0.45, size * 0.17, 0.25, Math.PI - 0.25);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Pectoral fin, gill, eye, mouth.
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.ellipse(L * 0.18, H * 0.42, L * 0.24, H * 0.3, 0.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,30,50,0.45)';
  ctx.lineWidth = Math.max(1.4, size * 0.045);
  ctx.beginPath();
  ctx.arc(L * 0.52, 0, H * 0.78, -1.05, 1.05);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(L * 0.68, -H * 0.3, size * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1c2438';
  ctx.beginPath(); ctx.arc(L * 0.71, -H * 0.3, size * 0.075, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(L * 0.74, -H * 0.36, size * 0.03, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,30,50,0.6)';
  ctx.beginPath();
  ctx.arc(L * 0.94, H * 0.12, size * 0.12, Math.PI * 0.95, Math.PI * 1.75);
  ctx.stroke();
  if (sp.whiskers) {
    ctx.strokeStyle = 'rgba(240,240,230,0.85)';
    ctx.lineWidth = Math.max(1.3, size * 0.04);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(L * 0.92, H * 0.18 * s);
      ctx.quadraticCurveTo(L * 1.25, H * 0.5 * s, L * 1.42, H * 0.34 * s);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawDock(ctx, game, time) {
  // Posts going into the water.
  ctx.fillStyle = '#4a3423';
  for (const px of [52, 168, 284, 372]) {
    ctx.fillRect(px, DOCK.top + 8, 17, 168);
    ctx.fillStyle = 'rgba(20,40,70,0.35)';
    ctx.fillRect(px, 668, 17, 72);
    ctx.fillStyle = '#4a3423';
  }
  // Deck planks with warm rim light.
  const deck = ctx.createLinearGradient(0, DOCK.top, 0, DOCK.top + 34);
  deck.addColorStop(0, '#9a6a42');
  deck.addColorStop(0.25, '#7d5533');
  deck.addColorStop(1, '#5c3d24');
  ctx.fillStyle = deck;
  ctx.fillRect(-6, DOCK.top, DOCK.edge + 6, 30);
  ctx.strokeStyle = 'rgba(46,28,14,0.65)';
  ctx.lineWidth = 2;
  for (let x = 26; x < DOCK.edge; x += 42) {
    ctx.beginPath(); ctx.moveTo(x, DOCK.top + 2); ctx.lineTo(x - 7, DOCK.top + 29); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,190,110,0.75)';
  ctx.fillRect(-6, DOCK.top, DOCK.edge + 6, 3.4);

  // Tackle crate, bucket, coiled rope.
  ctx.fillStyle = '#8a5f38';
  ctx.fillRect(96, DOCK.top - 52, 74, 52);
  ctx.strokeStyle = 'rgba(46,28,14,0.7)';
  ctx.lineWidth = 3;
  ctx.strokeRect(96, DOCK.top - 52, 74, 52);
  ctx.beginPath();
  ctx.moveTo(96, DOCK.top - 52); ctx.lineTo(170, DOCK.top);
  ctx.moveTo(170, DOCK.top - 52); ctx.lineTo(96, DOCK.top);
  ctx.stroke();
  ctx.fillStyle = '#5b7d8f';
  ctx.beginPath();
  ctx.moveTo(196, DOCK.top - 44); ctx.lineTo(240, DOCK.top - 44);
  ctx.lineTo(234, DOCK.top); ctx.lineTo(202, DOCK.top);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8fc4d9';
  ctx.beginPath(); ctx.ellipse(218, DOCK.top - 44, 22, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(66, DOCK.top - 6 - i * 6, 30 - i * 6, 9 - i * 1.6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Lantern posts — the cove's namesake, brighter as dusk falls.
  const lantern = (x, topY) => {
    ctx.fillStyle = '#3d2a1a';
    ctx.fillRect(x - 4, topY, 8, DOCK.top - topY);
    ctx.fillRect(x - 4, topY, 34, 7);
    const lx = x + 26, ly = topY + 30;
    const flicker = 0.9 + Math.sin(time * 9 + x) * 0.08;
    const glow = ctx.createRadialGradient(lx, ly, 3, lx, ly, 86 * flicker);
    glow.addColorStop(0, 'rgba(255,216,130,0.9)');
    glow.addColorStop(0.4, 'rgba(255,170,80,0.32)');
    glow.addColorStop(1, 'rgba(255,150,70,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 92, ly - 92, 184, 184);
    ctx.strokeStyle = '#2c1e10';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(lx - 11, ly - 15, 22, 30);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(lx - 8.5, ly - 12.5, 17, 25);
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath(); ctx.ellipse(lx, ly + 2, 4.6, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2c1e10';
    ctx.beginPath();
    ctx.moveTo(lx - 14, ly - 15); ctx.lineTo(lx, ly - 26); ctx.lineTo(lx + 14, ly - 15);
    ctx.closePath(); ctx.fill();
    // Reflection shimmer.
    ctx.fillStyle = 'rgba(255,190,100,0.30)';
    for (let i = 0; i < 5; i++) {
      const ry = 640 + i * 26;
      const rw = 15 + i * 7 + Math.sin(time * 2.6 + i * 1.8 + x) * 5;
      ctx.beginPath(); ctx.ellipse(lx, ry, rw, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    }
  };
  lantern(28, 396);
  lantern(352, 420);
}

function drawAngler(ctx, game, time) {
  const tip = rodTip(game, time);
  const lean = game.phase === 'reeling' ? -7 : game.phase === 'charging' ? -game.power * 8 : 0;
  const hipX = 262 + lean, hipY = 512;
  const shoulderX = 276 + lean * 1.4, shoulderY = 438;

  // Legs dangling off the dock edge, boots swinging.
  const swing = Math.sin(time * 1.8) * 5;
  ctx.strokeStyle = '#3d4a6b';
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(330, 540); ctx.lineTo(334 + swing, 606); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hipX - 8, hipY + 6); ctx.lineTo(306, 552); ctx.lineTo(304 - swing, 614); ctx.stroke();
  ctx.fillStyle = '#5c3d24';
  ctx.beginPath(); ctx.ellipse(340 + swing, 612, 17, 8.5, 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(310 - swing, 620, 17, 8.5, 0.15, 0, Math.PI * 2); ctx.fill();

  // Torso: teal jacket with a warm scarf.
  ctx.strokeStyle = '#2a7d7b';
  ctx.lineWidth = 40;
  ctx.beginPath(); ctx.moveTo(hipX, hipY + 6); ctx.lineTo(shoulderX, shoulderY); ctx.stroke();
  ctx.strokeStyle = '#35a09c';
  ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(hipX - 9, hipY); ctx.lineTo(shoulderX - 9, shoulderY + 4); ctx.stroke();
  ctx.strokeStyle = '#e0643a';
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(shoulderX - 15, shoulderY + 8); ctx.lineTo(shoulderX + 17, shoulderY - 3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(shoulderX + 13, shoulderY); ctx.lineTo(shoulderX + 26 + Math.sin(time * 2.2) * 3, shoulderY + 42); ctx.stroke();

  // Head, hair bun, straw hat.
  const headX = shoulderX + 7, headY = shoulderY - 34;
  ctx.fillStyle = '#5c3a28';
  ctx.beginPath(); ctx.arc(headX - 19, headY - 16, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(headX, headY, 23, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5c3a28';
  ctx.beginPath(); ctx.arc(headX - 7, headY - 9, 20, Math.PI * 0.85, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = '#e8c476';
  ctx.beginPath(); ctx.ellipse(headX + 2, headY - 17, 37, 10, -0.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(headX, headY - 24, 21, 13, -0.1, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c2543a';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(headX, headY - 19, 21.5, 10, -0.1, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  // Face in profile: eye and a contented smile.
  ctx.fillStyle = '#2c2438';
  ctx.beginPath(); ctx.arc(headX + 13, headY - 1, 2.7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a85f3d';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(headX + 14, headY + 7, 6.5, 0.25, Math.PI * 0.72); ctx.stroke();
  ctx.fillStyle = 'rgba(240,130,110,0.55)';
  ctx.beginPath(); ctx.ellipse(headX + 8, headY + 7, 6, 4, 0, 0, Math.PI * 2); ctx.fill();

  // Arms to the rod grip.
  ctx.strokeStyle = '#2a7d7b';
  ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(shoulderX + 6, shoulderY + 12); ctx.lineTo(HANDS.x + 8, HANDS.y - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(shoulderX, shoulderY + 20); ctx.lineTo(HANDS.x - 22, HANDS.y + 18); ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(HANDS.x + 9, HANDS.y - 5, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(HANDS.x - 23, HANDS.y + 19, 8.5, 0, Math.PI * 2); ctx.fill();

  // The rod: butt behind the hands, blank bending to the tip.
  const butt = { x: HANDS.x - 58, y: HANDS.y + 34 };
  const ctrl = {
    x: lerp(HANDS.x, tip.x, 0.55),
    y: lerp(HANDS.y, tip.y, 0.55) - (game.phase === 'reeling' ? 26 + game.hooked.tension * 30 : 12),
  };
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(butt.x, butt.y); ctx.lineTo(HANDS.x + 16, HANDS.y - 9); ctx.stroke();
  ctx.strokeStyle = '#8a5f38';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(HANDS.x + 12, HANDS.y - 8);
  ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,170,0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(HANDS.x + 12, HANDS.y - 10);
  ctx.quadraticCurveTo(ctrl.x, ctrl.y - 2, tip.x, tip.y - 1);
  ctx.stroke();
  // Reel spool.
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath(); ctx.arc(HANDS.x - 4, HANDS.y + 14, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6a34';
  ctx.beginPath(); ctx.arc(HANDS.x - 4, HANDS.y + 14, 5.5, 0, Math.PI * 2); ctx.fill();
  return tip;
}

function drawLineAndBobber(ctx, game, tip, time) {
  const phase = game.phase;
  if (phase === 'idle' || phase === 'charging') {
    // Lure dangling from the tip, swaying.
    const sway = Math.sin(time * 1.7) * 9;
    const lx = tip.x + sway, ly = tip.y + 74;
    ctx.strokeStyle = 'rgba(255,250,235,0.85)';
    ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.fillStyle = '#e0643a';
    ctx.beginPath(); ctx.ellipse(lx, ly + 7, 5.5, 10, sway * 0.01, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd76e';
    ctx.beginPath(); ctx.arc(lx, ly + 2, 3.4, 0, Math.PI * 2); ctx.fill();
    return;
  }

  const target = phase === 'reeling' || phase === 'caught'
    ? { x: game.hooked.x, y: game.hooked.y }
    : game.bobber;
  const taut = phase === 'reeling' ? clamp(game.hooked.tension, 0, 1) : 0.15;
  const sag = lerp(64, 4, taut);
  const midX = (tip.x + target.x) / 2;
  const midY = (tip.y + target.y) / 2 + sag;
  ctx.strokeStyle = phase === 'reeling' && game.hooked.tension > 0.82
    ? 'rgba(255,120,100,0.95)' : 'rgba(255,250,235,0.9)';
  ctx.lineWidth = phase === 'reeling' ? 2.2 : 1.7;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(midX, midY, target.x, target.y);
  ctx.stroke();

  if (phase === 'casting' || phase === 'waiting' || phase === 'bite') {
    const b = game.bobber;
    const dip = phase === 'bite' ? 7 + Math.sin(time * 26) * 2.5 : Math.sin(time * 2.4) * 2.2;
    // Ripple rings.
    if (phase !== 'casting') {
      for (let i = 0; i < 3; i++) {
        const r = 12 + ((time * 22 + i * 17) % 46);
        ctx.strokeStyle = `rgba(220,240,255,${0.5 - r / 130})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(b.x, b.y + 5, r, r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath(); ctx.arc(b.x, b.y + dip * 0.4, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e03a2c';
    ctx.beginPath(); ctx.arc(b.x, b.y + dip * 0.4, 9, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7a4a2c';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(b.x, b.y + dip * 0.4 - 8); ctx.lineTo(b.x, b.y + dip * 0.4 - 19); ctx.stroke();
    ctx.fillStyle = '#ffd76e';
    ctx.beginPath(); ctx.arc(b.x, b.y + dip * 0.4 - 21, 3.6, 0, Math.PI * 2); ctx.fill();

    if (phase === 'bite') {
      // The universal language of fishing.
      const bx = b.x + 6, by = b.y - 84 + Math.sin(time * 10) * 4;
      ctx.fillStyle = '#fff7e8';
      ctx.strokeStyle = '#c2543a';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.ellipse(bx, by, 30, 34, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx - 8, by + 30); ctx.lineTo(b.x + 2, b.y - 26); ctx.lineTo(bx + 12, by + 28);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e03a2c';
      ctx.font = '900 46px "Avenir Next", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', bx, by + 3);
    }
  }
}

function drawAim(ctx, game, time) {
  if (game.panel) return;
  if (game.phase !== 'idle' && game.phase !== 'charging') return;
  const { x, y } = game.aim;
  const pulse = 1 + Math.sin(time * 4) * 0.08;
  ctx.strokeStyle = 'rgba(255,240,200,0.95)';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([8, 7]);
  ctx.beginPath(); ctx.ellipse(x, y, 44 * pulse, 15 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x - 13, y); ctx.lineTo(x + 13, y);
  ctx.moveTo(x, y - 9); ctx.lineTo(x, y + 9);
  ctx.stroke();
  const depth = clamp((x - 470) / 700, 0, 1);
  const label = depth < 0.3 ? '🌿 Reed shallows' : depth < 0.68 ? '🐟 Open water' : '🌊 Deep channel';
  ctx.font = '800 16px "Avenir Next", system-ui, sans-serif';
  const w = ctx.measureText(label).width + 26;
  ctx.fillStyle = 'rgba(20,24,52,0.78)';
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 52, w, 30, 15); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,140,0.7)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#ffe9c4';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - 36);
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color.replace('A', String(a));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (0.5 + a * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const r of game.ripples) {
    const t = 1 - r.life / r.maxLife;
    ctx.strokeStyle = `rgba(220,240,255,${0.65 * (1 - t)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 10 + t * r.maxR, (10 + t * r.maxR) * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Paint the whole cove for one frame. */
export function drawScene(ctx, game, time) {
  drawSky(ctx, game, time);
  drawHills(ctx);
  drawWater(ctx, game, time);
  for (const s of game.shadows) drawShadow(ctx, s, time);
  drawDock(ctx, game, time);
  drawAim(ctx, game, time);

  const tip = drawAngler(ctx, game, time);
  drawLineAndBobber(ctx, game, tip, time);

  if (game.phase === 'reeling' || game.phase === 'caught') {
    const h = game.hooked;
    const size = 34 + Math.min(56, h.kg * 11);
    drawFish(ctx, h.x, h.y, size, h.species, {
      flip: true,
      angle: h.angle,
      wiggle: time * 16,
    });
  }
  drawParticles(ctx, game);

  // Soft vignette to seat the UI.
  const v = ctx.createRadialGradient(640, 400, 420, 640, 400, 900);
  v.addColorStop(0, 'rgba(10,10,30,0)');
  v.addColorStop(1, 'rgba(10,10,30,0.34)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
