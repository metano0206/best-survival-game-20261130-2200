// EMBERWILD — entry point and game loop.
// States: title → play ⇄ pause → over / win. A ?shot= name stages one fixed
// scene instead, for screenshots.
import { CFG, BUILDINGS } from './config.js';
import { clamp, dist, angleTo, angleDiff } from './random.js';
import {
  makeWorld, isWater, nearestNode, nearestBuilding, addParticles, addFloater,
  updateParticles, collide, spawnWolf, wolfCap,
} from './world.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { render, isNight } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

const input = makeInput(canvas);
const audio = makeAudio();

function newPlayer() {
  return {
    x: CFG.worldW / 2, y: CFG.worldH / 2,
    hp: CFG.maxHealth, hunger: CFG.maxHunger,
    inv: { wood: 0, stone: 0, berry: 0, meat: 0, cooked: 0 },
    facing: -Math.PI / 2, moving: false, walkPhase: 0,
    swingT: 0, swingMax: CFG.axeSwingTime, hurtFlash: 0,
    buildMode: null, aimX: 0, aimY: 0,
  };
}

const state = {
  mode: 'title',
  world: makeWorld(7),
  player: newPlayer(),
  cam: { x: CFG.worldW / 2 - CFG.viewW / 2, y: CFG.worldH / 2 - CFG.viewH / 2 },
  now: 0,
  score: 0,
  wolvesBeaten: 0,
  woodGathered: 0,
  dayReached: 1,
  toasts: [],
  objective: 'Gather wood & stone',
  objectiveSub: 'Click a tree or rock to chop it',
  hint: 'Chop a tree: click it, or walk close and press Space',
  buildOk: false,
  input,
  audio,
  swingHitDone: false,
  nightAnnounced: false,
  dawnAnnounced: false,
};

function toast(text, color = '#fff') {
  state.toasts.push({ text, color, life: 3.2 });
  if (state.toasts.length > 3) state.toasts.shift();
}

function resetGame() {
  const fresh = {
    mode: 'play',
    world: makeWorld((Math.random() * 1e9) | 0),
    player: newPlayer(),
    now: state.now,
    score: 0,
    wolvesBeaten: 0,
    woodGathered: 0,
    dayReached: 1,
    toasts: [],
    objective: 'Gather wood & stone',
    objectiveSub: 'Click a tree or rock to chop it',
    hint: 'Chop a tree: click it, or walk close and press Space',
    buildOk: false,
    swingHitDone: false,
    nightAnnounced: false,
    dawnAnnounced: false,
  };
  Object.assign(state, fresh);
  state.world.time = 0.08;
  state.cam.x = clamp(state.player.x - CFG.viewW / 2, 0, CFG.worldW - CFG.viewW);
  state.cam.y = clamp(state.player.y - CFG.viewH / 2, 0, CFG.worldH - CFG.viewH);
  toast('Day 1 — gather by daylight, build before dark', '#ffd54f');
}

function canAfford(cost) {
  return state.player.inv.wood >= cost.wood && state.player.inv.stone >= cost.stone;
}

function buildSpotOk(kind, x, y) {
  const def = BUILDINGS[kind];
  if (!canAfford(def.cost)) return false;
  if (x < 80 || y < 80 || x > CFG.worldW - 80 || y > CFG.worldH - 80) return false;
  if (isWater(state.world, x, y)) return false;
  for (const n of [...state.world.trees, ...state.world.rocks, ...state.world.bushes]) {
    if (n.stump) continue;
    if (dist(x, y, n.x, n.y) < def.radius + 30) return false;
  }
  for (const b of state.world.buildings) {
    if (dist(x, y, b.x, b.y) < def.radius + 70) return false;
  }
  if (dist(x, y, state.player.x, state.player.y) < def.radius + 24) return false;
  return true;
}

function tryPlaceBuilding(kind, x, y) {
  const def = BUILDINGS[kind];
  if (!buildSpotOk(kind, x, y)) {
    toast(`Cannot build ${def.name} here`, '#ef5350');
    return;
  }
  state.player.inv.wood -= def.cost.wood;
  state.player.inv.stone -= def.cost.stone;
  state.world.buildings.push({ kind, x, y });
  state.player.buildMode = null;
  audio.build();
  addParticles(state.world, x, y, '#a1887f', 14, 120, 0.6, 4);
  addFloater(state.world, x, y - def.radius - 8, `${def.name} built!`, '#aeea00');
  toast(`${def.name} built — ${kind === 'fire' ? 'wolves fear its light' : 'rest inside to heal'}`, '#aeea00');
  state.score += kind === 'fire' ? 40 : 60;
  if (kind === 'fire') {
    state.objective = 'Build a shelter before night';
    state.objectiveSub = 'Press 2, then click a clear spot';
    state.hint = 'Press F near the fire with raw meat to cook it';
  } else {
    state.objective = 'Survive the night';
    state.objectiveSub = 'Wolves hunt after dark — stay near the fire';
    state.hint = 'E — eat · F — cook at the fire · 1/2 — build';
  }
}

function eatBest() {
  const p = state.player;
  if (p.inv.berry > 0) {
    p.inv.berry -= 1;
    p.hunger = clamp(p.hunger + CFG.berryHunger, 0, CFG.maxHunger);
    p.hp = clamp(p.hp + CFG.berryHeal, 0, CFG.maxHealth);
    audio.eat();
    addFloater(state.world, p.x, p.y - 40, '+berry', '#ff8a80');
    toast('Ate a berry (+22 hunger)', '#ff8a80');
  } else if (p.inv.cooked > 0) {
    p.inv.cooked -= 1;
    p.hunger = clamp(p.hunger + CFG.cookedHunger, 0, CFG.maxHunger);
    p.hp = clamp(p.hp + CFG.cookedHeal, 0, CFG.maxHealth);
    audio.eat();
    addFloater(state.world, p.x, p.y - 40, '+cooked meat', '#d98a4b');
    toast('Ate cooked meat (+45 hunger, +15 health)', '#d98a4b');
  } else if (p.inv.meat > 0) {
    p.inv.meat -= 1;
    p.hunger = clamp(p.hunger + CFG.rawHunger, 0, CFG.maxHunger);
    p.hp = clamp(p.hp - CFG.rawHurt, 0, CFG.maxHealth);
    audio.eat();
    addFloater(state.world, p.x, p.y - 40, 'raw meat… -5 hp', '#ef9a9a');
    toast('Raw meat fills you a little — and hurts a little', '#ef9a9a');
  } else {
    toast('Nothing to eat — pick berries from bushes', '#ef5350');
  }
}

function swingAxe() {
  const p = state.player;
  if (p.swingT > 0) return;
  p.swingT = p.swingMax;
  state.swingHitDone = false;
}

function resolveSwing() {
  const p = state.player;
  const w = state.world;
  const ax = p.x + Math.cos(p.facing) * 55;
  const ay = p.y + Math.sin(p.facing) * 55;
  // Wolves first — a threat in range takes the hit.
  let wolf = null;
  let wolfD = CFG.axeRange;
  for (const wf of w.wolves) {
    if (wf.dead) continue;
    const d = dist(ax, ay, wf.x, wf.y);
    if (d < wolfD && Math.abs(angleDiff(p.facing, angleTo(p.x, p.y, wf.x, wf.y))) < CFG.axeArc) {
      wolfD = d;
      wolf = wf;
    }
  }
  if (wolf) {
    wolf.hp -= CFG.axeDamage;
    wolf.hitFlash = 0.25;
    wolf.state = 'flee';
    audio.stoneHit();
    addParticles(w, wolf.x, wolf.y, '#cfd8dc', 10, 140, 0.5, 3.5);
    if (wolf.hp <= 0) {
      wolf.dead = true;
      wolf.fade = 0.6;
      state.wolvesBeaten += 1;
      state.score += 50;
      p.inv.meat += CFG.wolfMeatDrop;
      audio.wolfDie();
      addFloater(w, wolf.x, wolf.y - 30, `+${CFG.wolfMeatDrop} RAW MEAT`, '#ef9a9a');
      toast('Wolf beaten! It dropped raw meat — cook it at a fire', '#aeea00');
    }
    return;
  }
  const node = nearestNode(w, ax, ay, CFG.axeRange);
  if (!node) {
    audio.chop();
    return;
  }
  if (node.kind === 'tree') {
    node.hp -= 1;
    audio.chop();
    addParticles(w, node.x, node.y - 10, '#8d6e63', 8, 110, 0.5, 4);
    if (node.hp <= 0) {
      node.stump = true;
      p.inv.wood += CFG.woodPerTree;
      state.woodGathered += CFG.woodPerTree;
      state.score += 10;
      audio.pickup();
      addFloater(w, node.x, node.y - 60, `+${CFG.woodPerTree} WOOD`, '#ffd54f');
      addParticles(w, node.x, node.y - 30, '#66bb6a', 16, 130, 0.8, 4);
      if (state.woodGathered >= CFG.woodPerTree && state.objective.startsWith('Gather')) {
        state.objective = 'Build a campfire before night';
        state.objectiveSub = 'Press 1, then click a clear spot';
        state.hint = 'Press 1 to pick the campfire, click to place it';
      }
    }
  } else if (node.kind === 'rock') {
    node.hp -= 1;
    audio.stoneHit();
    addParticles(w, node.x, node.y - 8, '#90a4ae', 8, 110, 0.5, 3.5);
    if (node.hp <= 0) {
      w.rocks = w.rocks.filter((r) => r !== node);
      p.inv.stone += CFG.stonePerRock;
      state.score += 10;
      audio.pickup();
      addFloater(w, node.x, node.y - 40, `+${CFG.stonePerRock} STONE`, '#b0bec5');
      addParticles(w, node.x, node.y - 20, '#b0bec5', 14, 120, 0.7, 4);
    }
  } else if (node.kind === 'bush') {
    const got = node.berries;
    node.berries = 0;
    node.regrow = CFG.bushRegrowSeconds;
    p.inv.berry += got;
    state.score += 5;
    audio.pickup();
    addFloater(w, node.x, node.y - 40, `+${got} BERRIES`, '#ff8a80');
    addParticles(w, node.x, node.y - 10, '#e53935', 8, 90, 0.5, 3);
  }
}

function updatePlayer(dt) {
  const p = state.player;
  const w = state.world;
  let mx = 0;
  let my = 0;
  if (input.isDown('KeyW') || input.isDown('ArrowUp')) my -= 1;
  if (input.isDown('KeyS') || input.isDown('ArrowDown')) my += 1;
  if (input.isDown('KeyA') || input.isDown('ArrowLeft')) mx -= 1;
  if (input.isDown('KeyD') || input.isDown('ArrowRight')) mx += 1;
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) {
    const len = Math.hypot(mx, my);
    p.x += (mx / len) * CFG.playerSpeed * dt;
    p.y += (my / len) * CFG.playerSpeed * dt;
    p.walkPhase += dt * 11;
  }
  // Aim at the mouse in world space.
  const wx = state.cam.x + input.mouse.x;
  const wy = state.cam.y + input.mouse.y;
  p.aimX = wx;
  p.aimY = wy;
  p.facing = angleTo(p.x, p.y, wx, wy);
  // Swing.
  if (p.swingT > 0) {
    p.swingT -= dt;
    const progress = 1 - p.swingT / p.swingMax;
    if (!state.swingHitDone && progress > 0.45) {
      state.swingHitDone = true;
      resolveSwing();
    }
    if (p.swingT <= 0) p.swingT = 0;
  }
  if (input.wasPressed('Space')) swingAxe();
  if (input.mouse.clicked) {
    if (p.buildMode) {
      tryPlaceBuilding(p.buildMode, wx, wy);
    } else {
      swingAxe();
    }
  }
  if (input.mouse.rightClicked) p.buildMode = null;
  if (input.wasPressed('Escape')) p.buildMode = null;
  if (input.wasPressed('Digit1')) {
    p.buildMode = p.buildMode === 'fire' ? null : 'fire';
    audio.click();
  }
  if (input.wasPressed('Digit2')) {
    p.buildMode = p.buildMode === 'hut' ? null : 'hut';
    audio.click();
  }
  if (input.wasPressed('KeyE')) eatBest();
  // Cooking near a campfire.
  const fire = nearestBuilding(w, p.x, p.y, 'fire', CFG.cookRadius);
  if (fire && p.inv.meat > 0) {
    if (input.wasPressed('KeyF') && !w.cooked) {
      w.cooked = { t: CFG.cookSeconds, total: CFG.cookSeconds };
      audio.fireStart();
    }
  }
  if (w.cooked) {
    w.cooked.t -= dt;
    if (w.cooked.t <= 0) {
      w.cooked = null;
      p.inv.meat -= 1;
      p.inv.cooked += 1;
      state.score += 15;
      audio.cook();
      addFloater(w, p.x, p.y - 46, '+1 COOKED MEAT', '#d98a4b');
      toast('Cooked meat — much better than raw', '#d98a4b');
    }
  }
  state.buildOk = p.buildMode ? buildSpotOk(p.buildMode, wx, wy) : false;
  if (p.hurtFlash > 0) p.hurtFlash -= dt;
  collide(w, p, CFG.playerRadius);
  // Camera follows.
  state.cam.x = clamp(p.x - CFG.viewW / 2, 0, CFG.worldW - CFG.viewW);
  state.cam.y = clamp(p.y - CFG.viewH / 2, 0, CFG.worldH - CFG.viewH);
  // Fire crackle ambience.
  const nearFire = !!nearestBuilding(w, p.x, p.y, 'fire', CFG.fireWarmRadius + 60);
  audio.crackle(dt, nearFire);
}

function updateWolves(dt) {
  const w = state.world;
  const p = state.player;
  const night = isNight(w.time);
  // Spawn at night.
  if (night) {
    w.wolfSpawnTimer -= dt;
    const alive = w.wolves.filter((wf) => !wf.dead).length;
    if (w.wolfSpawnTimer <= 0 && alive < wolfCap(w.day)) {
      w.wolfSpawnTimer = CFG.wolfSpawnInterval;
      spawnWolf(w, w.day);
      audio.growl();
      toast('A wolf stalks out of the dark…', '#ef5350');
    }
  }
  for (const wf of w.wolves) {
    if (wf.dead) {
      wf.fade -= dt;
      continue;
    }
    if (wf.hitFlash > 0) wf.hitFlash -= dt;
    wf.attackCd -= dt;
    const dPlayer = dist(wf.x, wf.y, p.x, p.y);
    const fire = nearestBuilding(w, wf.x, wf.y, 'fire', CFG.fireLightRadius);
    if (wf.state === 'flee') {
      const away = angleTo(p.x, p.y, wf.x, wf.y);
      wf.x += Math.cos(away) * wf.speed * 1.15 * dt;
      wf.y += Math.sin(away) * wf.speed * 1.15 * dt;
      wf.face = Math.cos(away) >= 0 ? 1 : -1;
      if (dPlayer > 320) wf.state = 'stalk';
    } else if (fire && dPlayer > 60) {
      // Wolves will not step into firelight.
      const away = angleTo(fire.x, fire.y, wf.x, wf.y);
      wf.x += Math.cos(away) * wf.speed * 0.7 * dt;
      wf.y += Math.sin(away) * wf.speed * 0.7 * dt;
      wf.face = Math.cos(away) >= 0 ? 1 : -1;
    } else if (dPlayer > CFG.wolfAttackRange) {
      const a = angleTo(wf.x, wf.y, p.x, p.y);
      wf.x += Math.cos(a) * wf.speed * dt;
      wf.y += Math.sin(a) * wf.speed * dt;
      wf.face = Math.cos(a) >= 0 ? 1 : -1;
    } else if (wf.attackCd <= 0) {
      wf.attackCd = CFG.wolfAttackCooldown;
      p.hp = clamp(p.hp - CFG.wolfDamage, 0, CFG.maxHealth);
      p.hurtFlash = 0.4;
      audio.hurt();
      addParticles(w, p.x, p.y - 10, '#ef5350', 10, 120, 0.5, 4);
      addFloater(w, p.x, p.y - 44, `-${CFG.wolfDamage} HP`, '#ef5350');
      if (p.hp <= 0) {
        state.mode = 'over';
        state.dayReached = w.day;
        audio.gameOver();
      }
    }
    collide(w, wf, 16);
    // Dawn sends the pack home.
    if (!night && wf.state !== 'flee') {
      wf.state = 'flee';
    }
    if (wf.state === 'flee' && (wf.x < 40 || wf.x > CFG.worldW - 40 || wf.y < 40 || wf.y > CFG.worldH - 40)) {
      wf.dead = true;
      wf.fade = 0;
    }
  }
  w.wolves = w.wolves.filter((wf) => !(wf.dead && wf.fade <= 0));
}

function updateNeeds(dt) {
  const p = state.player;
  const w = state.world;
  const night = isNight(w.time);
  p.hunger = clamp(p.hunger - (CFG.hungerPerSecond + (night ? CFG.hungerNightExtra : 0)) * dt, 0, CFG.maxHunger);
  if (p.hunger <= 0) {
    p.hp = clamp(p.hp - CFG.starveDamagePerSecond * dt, 0, CFG.maxHealth);
    if (p.hp <= 0) {
      state.mode = 'over';
      state.dayReached = w.day;
      audio.gameOver();
    }
  } else if (p.hunger > CFG.regenHungerAt && p.hp < CFG.maxHealth) {
    p.hp = clamp(p.hp + CFG.regenPerSecond * dt, 0, CFG.maxHealth);
  }
  const hut = nearestBuilding(w, p.x, p.y, 'hut', 70);
  if (hut && p.hp < CFG.maxHealth) {
    p.hp = clamp(p.hp + CFG.healInsideHutPerSecond * dt, 0, CFG.maxHealth);
  }
}

function updateTime(dt) {
  const w = state.world;
  const before = w.time;
  w.time += dt / CFG.dayLength;
  if (w.time >= 1) {
    w.time -= 1;
    w.day += 1;
    state.dayReached = w.day;
    if (w.day > CFG.nightsToWin) {
      state.mode = 'win';
      audio.victory();
      return;
    }
    state.nightAnnounced = false;
    state.dawnAnnounced = false;
    audio.dayChime();
    toast(`Day ${w.day} — the sun is up again`, '#ffd54f');
    state.objective = 'Gather wood & stone';
    state.objectiveSub = 'Click a tree or rock to chop it';
  }
  if (!state.nightAnnounced && before < CFG.nightStart && w.time >= CFG.nightStart) {
    state.nightAnnounced = true;
    audio.nightDrone();
    toast('Night falls — wolves are hunting', '#ef5350');
    state.objective = 'Survive the night';
    state.objectiveSub = 'Stay near your campfire — wolves fear its light';
  }
  if (!state.dawnAnnounced && before < CFG.dawnStart && w.time >= CFG.dawnStart) {
    state.dawnAnnounced = true;
    toast('Dawn is coming — the wolves are leaving', '#ffd54f');
  }
  // Berry bushes regrow.
  for (const b of w.bushes) {
    if (b.berries <= 0 && b.regrow > 0) {
      b.regrow -= dt;
      if (b.regrow <= 0) b.berries = CFG.berriesPerBush;
    }
  }
  // Campfire embers drift up.
  for (const b of w.buildings) {
    if (b.kind === 'fire' && Math.random() < dt * 6) {
      addParticles(w, b.x + (Math.random() - 0.5) * 16, b.y - 8, '#ffb74d', 1, 26, 0.9, 2.5);
      const last = w.particles[w.particles.length - 1];
      if (last) last.grav = -60;
    }
  }
}

function update(dt) {
  state.now += dt;
  for (const t of state.toasts) t.life -= dt;
  state.toasts = state.toasts.filter((t) => t.life > 0);
  updateTime(dt);
  if (state.mode !== 'play') return;
  updatePlayer(dt);
  updateWolves(dt);
  updateNeeds(dt);
  updateParticles(state.world, dt);
}

function frame(tms) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (tms - (frame.last ?? tms)) / 1000 || 0.016);
  frame.last = tms;
  if (input.wasPressed('KeyM')) {
    audio.ensure();
    const muted = audio.toggleMute();
    toast(muted ? 'Sound off' : 'Sound on', '#fff');
  }
  if (state.mode === 'title') {
    state.now += dt;
    state.world.time = 0.2 + Math.sin(state.now * 0.02) * 0.02;
    updateParticles(state.world, dt);
    if (input.wasPressed('Enter') || input.mouse.clicked) {
      audio.ensure();
      audio.click();
      resetGame();
    }
  } else if (state.mode === 'play') {
    audio.ensure();
    if (input.wasPressed('KeyP')) {
      state.mode = 'pause';
    } else {
      update(dt);
    }
  } else if (state.mode === 'pause') {
    if (input.wasPressed('KeyP')) state.mode = 'play';
  } else if (state.mode === 'over' || state.mode === 'win') {
    state.now += dt;
    if (input.wasPressed('Enter') || input.mouse.clicked) {
      audio.ensure();
      resetGame();
    }
  }
  render(ctx, state);
  input.endFrame();
}

// A staged scene does not run the loop: it paints one frozen moment.
if (shotName) {
  applyShot(state, shotName);
  state.now = shotName === 'title' ? 4.2 : 12.5;
  render(ctx, state);
} else {
  document.getElementById('status').textContent =
    'EMBERWILD: gather wood and stone by day, build a campfire and shelter, eat to stay fed, and survive three nights of wolves.';
  requestAnimationFrame(frame);
}
