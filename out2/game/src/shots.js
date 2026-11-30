// Fixed scenes for the screenshots: each one stages the game in a state that
// shows a different part of survival — day gathering, building at dusk, the
// night threat, and the title.
import { CFG } from './config.js';
import { makeWorld } from './world.js';

function baseState(mode) {
  const world = makeWorld(7);
  const player = {
    x: CFG.worldW / 2, y: CFG.worldH / 2,
    hp: 100, hunger: 100,
    inv: { wood: 0, stone: 0, berry: 0, meat: 0, cooked: 0 },
    facing: 0, moving: false, walkPhase: 0,
    swingT: 0, swingMax: CFG.axeSwingTime, hurtFlash: 0,
    buildMode: null, aimX: 0, aimY: 0,
  };
  return { mode, world, player, now: 0, score: 0, wolvesBeaten: 0, woodGathered: 0, toasts: [],
    objective: 'Gather wood & stone', objectiveSub: 'Click a tree or rock to chop it',
    hint: 'Chop a tree: click it, or walk close and press Space' };
}

function placePlayerNear(state, node, dx, dy) {
  state.player.x = node.x + dx;
  state.player.y = node.y + dy;
  state.player.facing = Math.atan2(node.y - state.player.y, node.x - state.player.x);
}

export function applyShot(state, name) {
  const s = state;
  if (name === 'title') {
    const fresh = baseState('title');
    fresh.world.time = 0.2;
    Object.assign(s, fresh);
    s.cam = { x: CFG.worldW / 2 - CFG.viewW / 2, y: CFG.worldH / 2 - CFG.viewH / 2 };
    return;
  }

  const fresh = baseState('play');
  const { world, player } = fresh;
  if (name === 'cover') {
    // A bright day: the survivor mid-swing at a tree, wood already gathered.
    world.time = 0.22;
    world.day = 1;
    player.inv = { wood: 4, stone: 2, berry: 3, meat: 0, cooked: 0 };
    player.hp = 92;
    player.hunger = 78;
    const tree = world.trees.find((t) => t.x > 900 && t.x < 1500 && t.y > 700 && t.y < 1100) ?? world.trees[0];
    placePlayerNear(fresh, tree, -70, 30);
    tree.hp = 1;
    player.swingT = 0.16;
    player.swingMax = CFG.axeSwingTime;
    player.moving = true;
    player.walkPhase = 1.2;
    fresh.woodGathered = 4;
    fresh.score = 40;
    world.floaters.push({ x: tree.x, y: tree.y - 70, text: '+1 WOOD', color: '#ffd54f', life: 1.4, maxLife: 1.4 });
    world.particles.push({ x: tree.x, y: tree.y - 20, vx: 30, vy: -40, color: '#8d6e63', life: 0.5, maxLife: 0.5, size: 4, grav: 260 });
  } else if (name === 'build') {
    // Dusk: a campfire burns beside a finished shelter.
    world.time = 0.6;
    world.day = 1;
    player.inv = { wood: 6, stone: 5, berry: 2, meat: 1, cooked: 1 };
    player.hp = 100;
    player.hunger = 64;
    const cx = CFG.worldW / 2;
    const cy = CFG.worldH / 2;
    world.buildings.push({ kind: 'fire', x: cx - 40, y: cy + 40 });
    world.buildings.push({ kind: 'hut', x: cx + 150, y: cy - 60 });
    player.x = cx - 110;
    player.y = cy + 90;
    player.facing = Math.atan2(cy + 40 - player.y, cx - 40 - player.x);
    fresh.woodGathered = 11;
    fresh.score = 130;
    fresh.objective = 'Campfire & shelter raised';
    fresh.objectiveSub = 'Dusk — the night is coming';
    fresh.hint = 'Press F near the fire with raw meat to cook it';
    world.floaters.push({ x: cx - 40, y: cy - 20, text: 'Campfire built!', color: '#ffd54f', life: 1.4, maxLife: 1.4 });
  } else if (name === 'threat') {
    // Night: wolves close in on the survivor by the firelight.
    world.time = 0.78;
    world.day = 2;
    player.inv = { wood: 3, stone: 1, berry: 1, meat: 2, cooked: 0 };
    player.hp = 61;
    player.hunger = 41;
    const cx = CFG.worldW / 2;
    const cy = CFG.worldH / 2;
    world.buildings.push({ kind: 'fire', x: cx + 60, y: cy + 60 });
    player.x = cx - 40;
    player.y = cy + 10;
    player.facing = -0.4;
    player.swingT = 0.18;
    player.swingMax = CFG.axeSwingTime;
    player.hurtFlash = 0;
    fresh.objective = 'Survive the night';
    fresh.objectiveSub = 'Wolves hunt after dark — stay near the fire';
    fresh.hint = 'E — eat · F — cook at the fire · 1/2 — build';
    const wolfSpots = [[cx - 190, cy - 60], [cx - 150, cy + 130], [cx + 210, cy - 90]];
    wolfSpots.forEach(([x, y], i) => {
      world.wolves.push({
        x, y, hp: i === 0 ? 2 : 3, maxHp: 3, state: 'stalk',
        speed: 80, attackCd: 0, hitFlash: i === 0 ? 0.15 : 0,
        phase: i * 1.7, dead: false, fade: 0, face: x < player.x ? 1 : -1,
      });
    });
    fresh.wolvesBeaten = 1;
    fresh.woodGathered = 14;
    fresh.score = 260;
  }
  // Centre the camera on the player for every play scene.
  fresh.cam = {
    x: Math.max(0, Math.min(CFG.worldW - CFG.viewW, player.x - CFG.viewW / 2)),
    y: Math.max(0, Math.min(CFG.worldH - CFG.viewH, player.y - CFG.viewH / 2)),
  };
  Object.assign(s, fresh);
}

export function shotNames() {
  return ['cover', 'build', 'threat', 'title'];
}
