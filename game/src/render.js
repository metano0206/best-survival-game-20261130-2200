// All drawing: the clearing, its creatures and buildings, the day/night light,
// the HUD, and the title / game-over / victory screens.
import { CFG, BUILDINGS } from './config.js';
import { clamp, dist } from './random.js';

export function daylightAt(time) {
  // 1 = full day, ~0.55 = dusk, ~0.12 = deep night.
  if (time < CFG.duskStart) return 1;
  if (time < CFG.nightStart) return 1 - ((time - CFG.duskStart) / (CFG.nightStart - CFG.duskStart)) * 0.45;
  if (time < CFG.dawnStart) return 0.55 - ((time - CFG.nightStart) / (CFG.dawnStart - CFG.nightStart)) * 0.43;
  return 0.12 + ((time - CFG.dawnStart) / (1 - CFG.dawnStart)) * 0.88;
}

export function isNight(time) {
  return time >= CFG.nightStart && time < CFG.dawnStart;
}

function skyTint(time) {
  const d = daylightAt(time);
  if (d > 0.9) return null;
  const night = 1 - d;
  return `rgba(8, 12, 48, ${(night * 0.62).toFixed(3)})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  ctx.fillStyle = '#222';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0.01) {
    roundRect(ctx, x, y, Math.max(6, w * clamp(frac, 0, 1)), h, 5);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 8, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
}

function drawIcon(ctx, kind, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'wood') {
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(-s * 0.5, -s * 0.28, s, s * 0.56);
    ctx.fillStyle = '#a1887f';
    ctx.beginPath();
    ctx.arc(s * 0.5, 0, s * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6d4c41';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(s * 0.5, 0, s * 0.14, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'stone') {
    ctx.fillStyle = '#90a4ae';
    ctx.beginPath();
    ctx.moveTo(-s * 0.45, s * 0.3);
    ctx.lineTo(-s * 0.2, -s * 0.35);
    ctx.lineTo(s * 0.3, -s * 0.3);
    ctx.lineTo(s * 0.45, s * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b0bec5';
    ctx.beginPath();
    ctx.moveTo(-s * 0.2, -s * 0.35);
    ctx.lineTo(s * 0.05, -s * 0.1);
    ctx.lineTo(-s * 0.05, s * 0.15);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'berry') {
    ctx.fillStyle = '#e53935';
    for (const [dx, dy] of [[-0.22, 0.1], [0.2, 0.14], [0, -0.22]]) {
      ctx.beginPath();
      ctx.arc(dx * s, dy * s, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#43a047';
    ctx.fillRect(-s * 0.08, -s * 0.5, s * 0.16, s * 0.3);
  } else if (kind === 'meat') {
    ctx.fillStyle = '#ef9a9a';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.42, s * 0.3, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(s * 0.42, -s * 0.3, s * 0.14, 0, Math.PI * 2);
    ctx.arc(s * 0.3, -s * 0.42, s * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s * 0.3, -s * 0.28);
    ctx.lineTo(s * 0.55, -s * 0.5);
    ctx.stroke();
  } else if (kind === 'cooked') {
    ctx.fillStyle = '#a65a2e';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.42, s * 0.3, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d98a4b';
    ctx.beginPath();
    ctx.ellipse(-s * 0.05, -s * 0.05, s * 0.3, s * 0.18, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(s * 0.42, -s * 0.3, s * 0.14, 0, Math.PI * 2);
    ctx.arc(s * 0.3, -s * 0.42, s * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s * 0.3, -s * 0.28);
    ctx.lineTo(s * 0.55, -s * 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTree(ctx, t, now) {
  const sway = Math.sin(now * 0.9 + t.sway) * 3 * t.size;
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(4, 6, 26 * t.size, 10 * t.size, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6d4c41';
  ctx.fillRect(-5 * t.size, -6, 10 * t.size, 22);
  ctx.translate(sway, 0);
  ctx.fillStyle = t.tint;
  for (const [dx, dy, r] of [[0, -34, 30], [-20, -18, 22], [20, -18, 22], [0, -52, 22]]) {
    ctx.beginPath();
    ctx.arc(dx * t.size, dy * t.size, r * t.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.arc(-8 * t.size, -42 * t.size, 12 * t.size, 0, Math.PI * 2);
  ctx.fill();
  if (t.hp < t.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-18, -64 * t.size, 36, 5);
    ctx.fillStyle = '#ffca28';
    ctx.fillRect(-18, -64 * t.size, 36 * (t.hp / t.maxHp), 5);
  }
  ctx.restore();
}

function drawStump(ctx, t) {
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.fillStyle = '#8d6e63';
  ctx.beginPath();
  ctx.ellipse(0, 4, 16 * t.size, 7 * t.size, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d7ccc8';
  ctx.beginPath();
  ctx.ellipse(0, 2, 12 * t.size, 5 * t.size, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRock(ctx, r) {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.rot);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(3, 6, 26 * r.size, 9 * r.size, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = r.tint;
  ctx.beginPath();
  ctx.moveTo(-24 * r.size, 10 * r.size);
  ctx.lineTo(-14 * r.size, -16 * r.size);
  ctx.lineTo(10 * r.size, -20 * r.size);
  ctx.lineTo(26 * r.size, 2 * r.size);
  ctx.lineTo(16 * r.size, 12 * r.size);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(-14 * r.size, -16 * r.size);
  ctx.lineTo(10 * r.size, -20 * r.size);
  ctx.lineTo(2 * r.size, -6 * r.size);
  ctx.closePath();
  ctx.fill();
  if (r.hp < r.maxHp) {
    ctx.rotate(-r.rot);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-18, -30, 36, 5);
    ctx.fillStyle = '#ffca28';
    ctx.fillRect(-18, -30, 36 * (r.hp / r.maxHp), 5);
  }
  ctx.restore();
}

function drawBush(ctx, b, now) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(3, 6, 22 * b.size, 8 * b.size, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e7d32';
  for (const [dx, dy, r] of [[0, -8, 18], [-14, -2, 13], [14, -2, 13], [0, -18, 13]]) {
    ctx.beginPath();
    ctx.arc(dx * b.size, dy * b.size, r * b.size, 0, Math.PI * 2);
    ctx.fill();
  }
  if (b.berries > 0) {
    ctx.fillStyle = '#e53935';
    const spots = [[-10, -14], [4, -20], [12, -8], [-2, -6], [16, -16]];
    for (let i = 0; i < b.berries; i++) {
      const [dx, dy] = spots[i];
      ctx.beginPath();
      ctx.arc(dx * b.size, dy * b.size, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(dx * b.size - 1.5, dy * b.size - 1.5, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e53935';
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('regrowing…', 0, -30);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

function drawFire(ctx, b, now, night) {
  ctx.save();
  ctx.translate(b.x, b.y);
  const flick = Math.sin(now * 11 + b.x) * 0.5 + Math.sin(now * 23) * 0.5;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 34, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stone ring.
  ctx.fillStyle = '#78909c';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 26, Math.sin(a) * 12 + 2, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Crossed logs.
  ctx.strokeStyle = '#5d4037';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, 6); ctx.lineTo(16, -4);
  ctx.moveTo(16, 6); ctx.lineTo(-16, -4);
  ctx.stroke();
  // Flame: two flickering tongues.
  const h1 = 30 + flick * 5;
  const h2 = 20 + flick * 4;
  ctx.fillStyle = '#ff7043';
  ctx.beginPath();
  ctx.moveTo(-11, 2);
  ctx.quadraticCurveTo(-14, -h1 * 0.6, -3, -h1);
  ctx.quadraticCurveTo(2, -h1 * 0.5, 10, 0);
  ctx.quadraticCurveTo(4, -6, -11, 2);
  ctx.fill();
  ctx.fillStyle = '#ffca28';
  ctx.beginPath();
  ctx.moveTo(-7, 2);
  ctx.quadraticCurveTo(-9, -h2 * 0.6, -1, -h2);
  ctx.quadraticCurveTo(3, -h2 * 0.5, 7, 0);
  ctx.quadraticCurveTo(2, -4, -7, 2);
  ctx.fill();
  ctx.fillStyle = '#fff59d';
  ctx.beginPath();
  ctx.ellipse(0, -6, 3.5, 6 + flick, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHut(ctx, b, now, night) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 62, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Walls of planks.
  ctx.fillStyle = '#8d6e63';
  ctx.fillRect(-52, -42, 104, 58);
  ctx.strokeStyle = '#6d4c41';
  ctx.lineWidth = 2;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(-52, -42 + i * 11.6);
    ctx.lineTo(52, -42 + i * 11.6);
    ctx.stroke();
  }
  // Door and window.
  ctx.fillStyle = '#4e342e';
  ctx.fillRect(-12, -18, 24, 34);
  ctx.fillStyle = night ? '#ffd54f' : '#ffe082';
  ctx.fillRect(24, -30, 18, 16);
  ctx.strokeStyle = '#6d4c41';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, -30, 18, 16);
  ctx.beginPath();
  ctx.moveTo(33, -30); ctx.lineTo(33, -14);
  ctx.moveTo(24, -22); ctx.lineTo(42, -22);
  ctx.stroke();
  // Thatched roof.
  ctx.fillStyle = '#a1887f';
  ctx.beginPath();
  ctx.moveTo(-62, -40);
  ctx.lineTo(0, -84);
  ctx.lineTo(62, -40);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#795548';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-62 + i * 31, -40 - i * 11);
    ctx.lineTo(62 - i * 31, -40 - i * 11);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffca28';
  ctx.beginPath();
  ctx.arc(0, -84, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWolf(ctx, w, now) {
  ctx.save();
  ctx.translate(w.x, w.y);
  const bob = Math.sin(now * 8 + w.phase) * 2;
  const face = w.face ?? 1;
  ctx.scale(face, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = w.hitFlash > 0 ? '#e0e0e0' : '#78909c';
  const dark = w.hitFlash > 0 ? '#ffffff' : '#546e7a';
  // Tail.
  ctx.strokeStyle = dark;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-22, -2 + bob);
  ctx.quadraticCurveTo(-34, -8 + bob, -30, -18 + Math.sin(now * 5 + w.phase) * 4);
  ctx.stroke();
  // Body and head.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, bob, 26, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(22, -8 + bob, 12, 0, Math.PI * 2);
  ctx.fill();
  // Ears.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(14, -16 + bob); ctx.lineTo(16, -28 + bob); ctx.lineTo(22, -18 + bob);
  ctx.moveTo(26, -18 + bob); ctx.lineTo(30, -28 + bob); ctx.lineTo(32, -16 + bob);
  ctx.fill();
  // Snout.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(32, -5 + bob, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath();
  ctx.arc(38, -6 + bob, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.strokeStyle = dark;
  ctx.lineWidth = 4;
  const step = Math.sin(now * 10 + w.phase) * 4;
  for (const lx of [-14, -4, 8, 18]) {
    ctx.beginPath();
    ctx.moveTo(lx, 8 + bob);
    ctx.lineTo(lx + (lx % 2 === 0 ? step : -step) * 0.5, 16);
    ctx.stroke();
  }
  // Eyes — red glow at night.
  ctx.fillStyle = '#ff1744';
  ctx.beginPath();
  ctx.arc(24, -11 + bob, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,23,68,0.35)';
  ctx.beginPath();
  ctx.arc(24, -11 + bob, 5.5, 0, Math.PI * 2);
  ctx.fill();
  if (w.hp < w.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-24, -34, 48, 5);
    ctx.fillStyle = '#ef5350';
    ctx.fillRect(-24, -34, 48 * (w.hp / w.maxHp), 5);
  }
  ctx.restore();
}

function drawPlayer(ctx, p, now) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const moving = p.moving;
  const bob = moving ? Math.sin(p.walkPhase) * 2.5 : Math.sin(now * 2) * 1;
  const face = Math.cos(p.facing) >= 0 ? 1 : -1;
  ctx.scale(face, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (p.hurtFlash > 0) {
    ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(now * 30));
  }
  // Cloak.
  ctx.fillStyle = '#5d4037';
  ctx.beginPath();
  ctx.moveTo(0, -30 + bob);
  ctx.quadraticCurveTo(14, -14, 15, 12);
  ctx.lineTo(-15, 12);
  ctx.quadraticCurveTo(-14, -14, 0, -30 + bob);
  ctx.fill();
  // Belt and satchel.
  ctx.fillStyle = '#3e2723';
  ctx.fillRect(-13, -2 + bob, 26, 4);
  ctx.fillStyle = '#8d6e63';
  ctx.fillRect(8, 0 + bob, 9, 11);
  // Hood and face.
  ctx.fillStyle = '#4e342e';
  ctx.beginPath();
  ctx.arc(0, -26 + bob, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffccbc';
  ctx.beginPath();
  ctx.arc(4, -25 + bob, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath();
  ctx.arc(6, -26 + bob, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Axe, raised while swinging.
  const swing = p.swingT > 0 ? (1 - p.swingT / p.swingMax) : 0;
  const armAngle = swing > 0 ? -1.9 + swing * 2.6 : -0.5;
  ctx.save();
  ctx.translate(10, -12 + bob);
  ctx.rotate(armAngle);
  ctx.strokeStyle = '#6d4c41';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(20, -4);
  ctx.stroke();
  ctx.fillStyle = '#b0bec5';
  ctx.beginPath();
  ctx.moveTo(20, -10);
  ctx.lineTo(30, -6);
  ctx.lineTo(30, 2);
  ctx.lineTo(20, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Swing arc flash.
  if (swing > 0 && swing < 0.7) {
    ctx.strokeStyle = `rgba(255,255,255,${(0.7 - swing).toFixed(2)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(8, -10, 34, -1.2 + swing * 1.4, -0.2 + swing * 1.4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBuildGhost(ctx, s) {
  const { player, world, cam } = s;
  if (!player.buildMode) return;
  const def = BUILDINGS[player.buildMode];
  const wx = cam.x + s.input.mouse.x;
  const wy = cam.y + s.input.mouse.y;
  const ok = s.buildOk;
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = ok ? '#aeea00' : '#ff1744';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(wx, wy, def.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = ok ? 'rgba(174,234,0,0.15)' : 'rgba(255,23,68,0.15)';
  ctx.beginPath();
  ctx.arc(wx, wy, def.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const cost = def.cost;
  ctx.fillText(`${def.name} — ${cost.wood} wood, ${cost.stone} stone`, wx, wy - def.radius - 12);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawWorld(ctx, s) {
  const { world, now, cam } = s;
  const d = daylightAt(world.time);
  // Ground.
  const g = ctx.createLinearGradient(0, cam.y, 0, cam.y + CFG.viewH);
  g.addColorStop(0, '#7cb342');
  g.addColorStop(1, '#558b2f');
  ctx.fillStyle = g;
  ctx.fillRect(cam.x, cam.y, CFG.viewW, CFG.viewH);
  // Soft ground patches.
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let i = 0; i < 40; i++) {
    const px = ((i * 613) % CFG.worldW);
    const py = ((i * 337) % CFG.worldH);
    ctx.beginPath();
    ctx.ellipse(px, py, 90 + (i % 5) * 22, 55 + (i % 3) * 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pond.
  ctx.save();
  ctx.translate(world.pond.x, world.pond.y);
  ctx.fillStyle = '#4fc3f7';
  ctx.beginPath();
  ctx.ellipse(0, 0, world.pond.rx, world.pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#29b6f6';
  ctx.beginPath();
  ctx.ellipse(0, 6, world.pond.rx - 26, world.pond.ry - 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(-40, -20, 70, 22, -0.3, 0.4, 2.2);
  ctx.stroke();
  ctx.restore();
  // Grass tufts and flowers.
  ctx.strokeStyle = '#33691e';
  ctx.lineWidth = 1.5;
  for (const t of world.tufts) {
    if (t.x < cam.x - 20 || t.x > cam.x + CFG.viewW + 20 || t.y < cam.y - 20 || t.y > cam.y + CFG.viewH + 20) continue;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x - 4 * t.s, t.y - 8 * t.s);
    ctx.moveTo(t.x + 3, t.y);
    ctx.lineTo(t.x + 3, t.y - 9 * t.s);
    ctx.moveTo(t.x + 6, t.y);
    ctx.lineTo(t.x + 10 * t.s, t.y - 7 * t.s);
    ctx.stroke();
  }
  for (const f of world.flowers) {
    if (f.x < cam.x - 10 || f.x > cam.x + CFG.viewW + 10 || f.y < cam.y - 10 || f.y > cam.y + CFG.viewH + 10) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Entities sorted by y so nearer things overlap farther ones.
  const drawables = [];
  for (const t of world.trees) drawables.push({ y: t.y, f: () => (t.stump ? drawStump(ctx, t) : drawTree(ctx, t, now)) });
  for (const r of world.rocks) drawables.push({ y: r.y, f: () => drawRock(ctx, r) });
  for (const b of world.bushes) drawables.push({ y: b.y, f: () => drawBush(ctx, b, now) });
  for (const b of world.buildings) {
    drawables.push({ y: b.y + 10, f: () => (b.kind === 'fire' ? drawFire(ctx, b, now, isNight(world.time)) : drawHut(ctx, b, now, isNight(world.time))) });
  }
  for (const w of world.wolves) {
    if (!w.dead) drawables.push({ y: w.y, f: () => drawWolf(ctx, w, now) });
  }
  drawables.push({ y: s.player.y, f: () => drawPlayer(ctx, s.player, now) });
  drawables.sort((a, b) => a.y - b.y);
  for (const it of drawables) it.f();
  // Particles and floating gains.
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.min(1, f.life / f.maxLife * 1.6);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  drawBuildGhost(ctx, s);
  // Nightfall and dusk tint.
  const tint = skyTint(world.time);
  if (tint) {
    ctx.fillStyle = tint;
    ctx.fillRect(cam.x, cam.y, CFG.viewW, CFG.viewH);
  }
  // Warm light pools: campfires and the player at night.
  if (d < 0.75) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, a) => {
      const grad = ctx.createRadialGradient(x, y, 8, x, y, r);
      grad.addColorStop(0, `rgba(255, 170, 60, ${a})`);
      grad.addColorStop(0.6, `rgba(255, 120, 40, ${a * 0.45})`);
      grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const b of world.buildings) {
      if (b.kind === 'fire') glow(b.x, b.y, CFG.fireLightRadius, 0.5);
      else glow(b.x, b.y, 120, 0.22);
    }
    glow(s.player.x, s.player.y, 130, 0.16);
    ctx.restore();
  }
  // Stars at night.
  if (d < 0.5) {
    ctx.fillStyle = `rgba(255,255,255,${(0.5 - d).toFixed(2)})`;
    for (let i = 0; i < 60; i++) {
      const sx = cam.x + ((i * 197) % CFG.viewW);
      const sy = cam.y + ((i * 131) % (CFG.viewH * 0.55));
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
  // Vignette.
  const v = ctx.createRadialGradient(
    cam.x + CFG.viewW / 2, cam.y + CFG.viewH / 2, CFG.viewH * 0.45,
    cam.x + CFG.viewW / 2, cam.y + CFG.viewH / 2, CFG.viewH * 0.85);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = v;
  ctx.fillRect(cam.x, cam.y, CFG.viewW, CFG.viewH);
}

function drawClock(ctx, s) {
  const { world } = s;
  const cx = CFG.viewW / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, cx - 150, 10, 300, 52, 10);
  ctx.fill();
  // Sun / moon icon on the left of the panel, clear of the text.
  const ix = cx - 128;
  const iy = 36;
  if (isNight(world.time)) {
    ctx.fillStyle = '#eceff1';
    ctx.beginPath();
    ctx.arc(ix, iy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b0bec5';
    ctx.beginPath();
    ctx.arc(ix - 3, iy - 2, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.arc(ix, iy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const ra = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(ix + Math.cos(ra) * 11, iy + Math.sin(ra) * 11);
      ctx.lineTo(ix + Math.cos(ra) * 14, iy + Math.sin(ra) * 14);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const phase = isNight(world.time)
    ? 'NIGHT — wolves are out'
    : world.time >= CFG.duskStart ? 'DUSK — night is coming'
    : world.time >= CFG.dawnStart ? 'DAWN' : 'DAY';
  ctx.fillText(`Day ${world.day} · ${phase}`, cx + 14, 28);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`Survive ${CFG.nightsToWin} nights — night ${world.day} of ${CFG.nightsToWin}`, cx + 14, 50);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawHUD(ctx, s) {
  const { player, world } = s;
  // Top-left vitals.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, 12, 10, 250, 84, 10);
  ctx.fill();
  bar(ctx, 22, 20, 230, 20, player.hp / CFG.maxHealth, player.hp < 30 ? '#ef5350' : '#66bb6a', '♥ HEALTH', `${Math.ceil(player.hp)}`);
  bar(ctx, 22, 48, 230, 20, player.hunger / CFG.maxHunger, player.hunger < 30 ? '#ff7043' : '#ffa726', '🍖 HUNGER', `${Math.ceil(player.hunger)}`);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`Score ${s.score} · Wolves beaten ${s.wolvesBeaten} · Wood ${s.woodGathered}`, 22, 86);
  drawClock(ctx, s);
  // Objective, top right.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, CFG.viewW - 282, 10, 270, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(s.objective, CFG.viewW - 268, 28);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(s.objectiveSub, CFG.viewW - 268, 48);
  // Inventory bar, bottom centre.
  const slots = [
    ['wood', 'Wood', player.inv.wood],
    ['stone', 'Stone', player.inv.stone],
    ['berry', 'Berries', player.inv.berry],
    ['meat', 'Raw meat', player.inv.meat],
    ['cooked', 'Cooked', player.inv.cooked],
  ];
  const slotW = 92;
  const totalW = slots.length * slotW + 16;
  const bx = (CFG.viewW - totalW) / 2;
  const by = CFG.viewH - 62;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, bx, by, totalW, 50, 10);
  ctx.fill();
  ctx.font = 'bold 15px system-ui, sans-serif';
  slots.forEach(([kind, label, count], i) => {
    const x = bx + 8 + i * slotW;
    drawIcon(ctx, kind, x + 16, by + 25, 26);
    ctx.fillStyle = count > 0 ? '#fff' : 'rgba(255,255,255,0.4)';
    ctx.fillText(`×${count}`, x + 34, by + 30);
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(label, x + 34, by + 16);
    ctx.font = 'bold 15px system-ui, sans-serif';
  });
  // Build buttons, bottom right.
  const buttons = [
    { key: '1', def: BUILDINGS.fire, active: player.buildMode === 'fire' },
    { key: '2', def: BUILDINGS.hut, active: player.buildMode === 'hut' },
  ];
  buttons.forEach((b, i) => {
    const x = CFG.viewW - 268 + i * 132;
    const y = CFG.viewH - 62;
    const afford = player.inv.wood >= b.def.cost.wood && player.inv.stone >= b.def.cost.stone;
    ctx.fillStyle = b.active ? 'rgba(174,234,0,0.35)' : afford ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0.35)';
    roundRect(ctx, x, y, 122, 50, 10);
    ctx.fill();
    ctx.strokeStyle = b.active ? '#aeea00' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = b.active ? 2 : 1;
    roundRect(ctx, x, y, 122, 50, 10);
    ctx.stroke();
    ctx.fillStyle = afford || b.active ? '#fff' : 'rgba(255,255,255,0.45)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`[${b.key}] ${b.def.name}`, x + 10, y + 19);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(`${b.def.cost.wood} wood · ${b.def.cost.stone} stone`, x + 10, y + 37);
  });
  // Context hint, bottom left.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, 12, CFG.viewH - 62, 250, 50, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(s.hint, 22, CFG.viewH - 44);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('WASD move · Click / Space chop · E eat · F cook', 22, CFG.viewH - 26);
  // Cooking progress ring.
  if (world.cooked) {
    const p = s.player;
    const frac = 1 - world.cooked.t / world.cooked.total;
    ctx.save();
    ctx.translate(p.x, p.y - 52);
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffca28';
    ctx.beginPath();
    ctx.arc(0, 0, 14, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('COOKING', 0, -20);
    ctx.textAlign = 'left';
    ctx.restore();
  }
  // Toasts.
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px system-ui, sans-serif';
  s.toasts.forEach((t, i) => {
    ctx.globalAlpha = Math.min(1, t.life / 0.8);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, CFG.viewW / 2, 92 + i * 24);
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  // Low-health pulse.
  if (player.hp < 30 && s.mode === 'play') {
    const a = 0.1 + 0.08 * Math.sin(s.now * 6);
    ctx.fillStyle = `rgba(183,28,28,${a.toFixed(3)})`;
    ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  }
}

function overlayPanel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(4, 8, 20, 0.72)';
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  ctx.fillStyle = accent;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, CFG.viewW / 2, 250);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, CFG.viewW / 2, 310 + i * 34);
  });
  ctx.textAlign = 'left';
}

export function render(ctx, s) {
  ctx.clearRect(0, 0, CFG.viewW, CFG.viewH);
  const cam = s.cam;
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawWorld(ctx, s);
  ctx.restore();
  if (s.mode === 'title') {
    // Title over a living daytime clearing.
    ctx.fillStyle = 'rgba(4, 10, 24, 0.45)';
    ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 92px Georgia, serif';
    ctx.fillText('EMBERWILD', CFG.viewW / 2, 210);
    ctx.fillStyle = '#fff';
    ctx.font = '26px Georgia, serif';
    ctx.fillText('Gather · Build · Survive the night', CFG.viewW / 2, 258);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    const lines = [
      'Chop trees, crack rocks and pick berries by day.',
      'Raise a campfire and a shelter before dark — wolves hunt at night.',
      'Eat to keep your hunger up. Survive 3 nights to win.',
      '',
      'WASD / Arrows — move      Mouse — aim      Click / Space — chop & fight',
      'E — eat      F — cook at a campfire      1 — campfire      2 — shelter      P — pause      M — mute',
    ];
    lines.forEach((line, i) => ctx.fillText(line, CFG.viewW / 2, 330 + i * 30));
    if (Math.floor(s.now * 1.6) % 2 === 0) {
      ctx.fillStyle = '#aeea00';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText('— PRESS ENTER TO BEGIN —', CFG.viewW / 2, 580);
    }
    ctx.textAlign = 'left';
    return;
  }
  if (s.mode === 'play' || s.mode === 'pause') {
    drawHUD(ctx, s);
    if (s.mode === 'pause') {
      ctx.fillStyle = 'rgba(4, 8, 20, 0.55)';
      ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 52px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', CFG.viewW / 2, 340);
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText('Press P to carry on', CFG.viewW / 2, 388);
      ctx.textAlign = 'left';
    }
    return;
  }
  if (s.mode === 'over') {
    drawHUD(ctx, s);
    overlayPanel(ctx, 'YOU DID NOT SURVIVE', [
      `You lasted ${s.dayReached} day${s.dayReached === 1 ? '' : 's'} and gathered ${s.woodGathered} wood.`,
      `Wolves beaten: ${s.wolvesBeaten}.`,
      'Press Enter to try again.',
    ], '#ef5350');
    return;
  }
  if (s.mode === 'win') {
    drawHUD(ctx, s);
    overlayPanel(ctx, 'YOU SURVIVED!', [
      `Three nights in Emberwild, and dawn breaks on a camp still standing.`,
      `Wood gathered: ${s.woodGathered} · Wolves beaten: ${s.wolvesBeaten} · Score: ${s.score}.`,
      'Press Enter to play again.',
    ], '#ffd54f');
  }
}
