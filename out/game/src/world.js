// The world: one clearing with a pond, trees, rocks and berry bushes, plus the
// buildings the player raises and the wolves that come at night.
import { CFG } from './config.js';
import { mulberry32, range, pick, clamp, dist } from './random.js';

export function makeWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    time: 0.12, // fraction of the day cycle, 0 = dawn
    day: 1,
    pond: { x: 1960, y: 420, rx: 230, ry: 150 },
    trees: [],
    rocks: [],
    bushes: [],
    flowers: [],
    tufts: [],
    buildings: [],
    wolves: [],
    particles: [],
    floaters: [],
    wolfSpawnTimer: 6,
    cooked: null, // active cooking job { t, total } or null
  };

  const clearOfPond = (x, y, pad) => {
    const dx = (x - world.pond.x) / (world.pond.rx + pad);
    const dy = (y - world.pond.y) / (world.pond.ry + pad);
    return dx * dx + dy * dy > 1;
  };
  const clearOfSpawn = (x, y) => dist(x, y, CFG.worldW / 2, CFG.worldH / 2) > 170;

  const scatter = (count, minGap, place) => {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard++ < count * 40) {
      const x = range(rng, 90, CFG.worldW - 90);
      const y = range(rng, 90, CFG.worldH - 90);
      if (!clearOfPond(x, y, 60) || !clearOfSpawn(x, y)) continue;
      if (placed.some((p) => dist(p.x, p.y, x, y) < minGap)) continue;
      placed.push({ x, y });
      place(x, y);
    }
  };

  scatter(CFG.treeCount, 95, (x, y) => {
    world.trees.push({
      kind: 'tree', x, y, hp: CFG.treeHits, maxHp: CFG.treeHits,
      size: range(rng, 0.85, 1.25), sway: range(rng, 0, Math.PI * 2),
      tint: pick(rng, ['#2e7d32', '#388e3c', '#43a047', '#1b5e20', '#66bb6a']),
      stump: false,
    });
  });
  scatter(CFG.rockCount, 110, (x, y) => {
    world.rocks.push({
      kind: 'rock', x, y, hp: CFG.rockHits, maxHp: CFG.rockHits,
      size: range(rng, 0.8, 1.3), rot: range(rng, 0, Math.PI * 2),
      tint: pick(rng, ['#90a4ae', '#78909c', '#b0bec5']),
    });
  });
  scatter(CFG.bushCount, 120, (x, y) => {
    world.bushes.push({
      kind: 'bush', x, y, berries: CFG.berriesPerBush, regrow: 0,
      size: range(rng, 0.85, 1.2),
    });
  });
  for (let i = 0; i < CFG.flowerCount; i++) {
    const x = range(rng, 60, CFG.worldW - 60);
    const y = range(rng, 60, CFG.worldH - 60);
    if (!clearOfPond(x, y, 20)) continue;
    world.flowers.push({ x, y, color: pick(rng, ['#ff8a80', '#fff176', '#ce93d8', '#ffffff', '#ffab91']) });
  }
  for (let i = 0; i < CFG.grassTuftCount; i++) {
    const x = range(rng, 40, CFG.worldW - 40);
    const y = range(rng, 40, CFG.worldH - 40);
    if (!clearOfPond(x, y, 10)) continue;
    world.tufts.push({ x, y, a: range(rng, 0, Math.PI), s: range(rng, 0.7, 1.3) });
  }
  return world;
}

export function isWater(world, x, y) {
  const dx = (x - world.pond.x) / world.pond.rx;
  const dy = (y - world.pond.y) / world.pond.ry;
  return dx * dx + dy * dy <= 1;
}

export function allNodes(world) {
  return [...world.trees, ...world.rocks, ...world.bushes];
}

// The nearest gatherable node inside a radius of a point, if any.
export function nearestNode(world, x, y, radius) {
  let best = null;
  let bestD = radius;
  for (const n of allNodes(world)) {
    if (n.stump) continue;
    if (n.kind === 'bush' && n.berries <= 0) continue;
    const d = dist(x, y, n.x, n.y);
    const reach = n.kind === 'tree' ? 52 : n.kind === 'rock' ? 46 : 42;
    if (d - reach < bestD) {
      bestD = d - reach;
      best = n;
    }
  }
  return best;
}

export function nearestBuilding(world, x, y, kind, radius) {
  let best = null;
  let bestD = radius;
  for (const b of world.buildings) {
    if (kind && b.kind !== kind) continue;
    const d = dist(x, y, b.x, b.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

export function addParticles(world, x, y, color, n, speed, life, size) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    world.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.35,
      color, life: life * (0.6 + Math.random() * 0.7), maxLife: life,
      size: size * (0.7 + Math.random() * 0.6), grav: 260,
    });
  }
}

export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color, life: 1.4, maxLife: 1.4 });
}

export function updateParticles(world, dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.grav * dt;
    p.vx *= 1 - 2.2 * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const f of world.floaters) {
    f.life -= dt;
    f.y -= 34 * dt;
  }
  world.floaters = world.floaters.filter((f) => f.life > 0);
}

// Push a circle out of solid nodes and the pond, and clamp it inside the world.
export function collide(world, e, radius) {
  e.x = clamp(e.x, radius + 8, CFG.worldW - radius - 8);
  e.y = clamp(e.y, radius + 8, CFG.worldH - radius - 8);
  if (isWater(world, e.x, e.y)) {
    // Slide out along the shortest axis of the pond ellipse.
    const dx = (e.x - world.pond.x) / world.pond.rx;
    const dy = (e.y - world.pond.y) / world.pond.ry;
    const len = Math.hypot(dx, dy) || 1;
    e.x = world.pond.x + (dx / len) * (world.pond.rx + radius);
    e.y = world.pond.y + (dy / len) * (world.pond.ry + radius);
  }
  for (const n of allNodes(world)) {
    if (n.stump) continue;
    const r = (n.kind === 'tree' ? 16 : n.kind === 'rock' ? 22 : 18) * (n.size || 1) + radius * 0.55;
    const d = dist(e.x, e.y, n.x, n.y);
    if (d < r && d > 0.01) {
      const push = (r - d) / d;
      e.x += (e.x - n.x) * push;
      e.y += (e.y - n.y) * push;
    }
  }
  for (const b of world.buildings) {
    const r = b.kind === 'hut' ? 58 : 26;
    const d = dist(e.x, e.y, b.x, b.y);
    if (d < r + radius * 0.5 && d > 0.01) {
      const push = (r + radius * 0.5 - d) / d;
      e.x += (e.x - b.x) * push;
      e.y += (e.y - b.y) * push;
    }
  }
}

export function spawnWolf(world, day) {
  const edge = Math.floor(Math.random() * 4);
  let x;
  let y;
  if (edge === 0) { x = Math.random() * CFG.worldW; y = 60; }
  else if (edge === 1) { x = Math.random() * CFG.worldW; y = CFG.worldH - 60; }
  else if (edge === 2) { x = 60; y = Math.random() * CFG.worldH; }
  else { x = CFG.worldW - 60; y = Math.random() * CFG.worldH; }
  world.wolves.push({
    x, y, hp: CFG.wolfHealth, maxHp: CFG.wolfHealth,
    state: 'stalk', speed: CFG.wolfSpeed + (day - 1) * CFG.wolfSpeedPerDay,
    attackCd: 0, hitFlash: 0, phase: Math.random() * Math.PI * 2,
    dead: false, fade: 0,
  });
}

export function wolfCap(day) {
  return Math.min(1 + day, 4);
}
