// EMBERWILD — tuning and balance. One place for every number the game uses,
// so a balance pass touches this file and nothing else.
export const CFG = {
  viewW: 1280,
  viewH: 720,
  worldW: 2560,
  worldH: 1760,

  // A full day is 120 seconds of play. Fractions of the cycle:
  // 0.00-0.55 day, 0.55-0.65 dusk, 0.65-0.92 night, 0.92-1.00 dawn.
  dayLength: 120,
  duskStart: 0.55,
  nightStart: 0.65,
  dawnStart: 0.92,
  nightsToWin: 3,

  playerSpeed: 235,
  playerRadius: 18,
  axeRange: 100,
  axeArc: 1.9,
  axeSwingTime: 0.34,
  axeDamage: 1,

  maxHealth: 100,
  maxHunger: 100,
  hungerPerSecond: 0.42,
  hungerNightExtra: 0.16,
  starveDamagePerSecond: 2.2,
  regenPerSecond: 1.6, // only while hunger is above regenHungerAt
  regenHungerAt: 60,
  healInsideHutPerSecond: 3.0,

  treeHits: 3,
  rockHits: 3,
  woodPerTree: 3,
  stonePerRock: 3,
  berriesPerBush: 3,
  bushRegrowSeconds: 60,

  fireCost: { wood: 3, stone: 2 },
  hutCost: { wood: 8, stone: 4 },
  fireLightRadius: 260,
  fireWarmRadius: 150,
  cookRadius: 130,
  cookSeconds: 1.5,

  berryHunger: 22,
  berryHeal: 4,
  cookedHunger: 45,
  cookedHeal: 15,
  rawHunger: 10,
  rawHurt: 5,

  wolfHealth: 3,
  wolfSpeed: 78,
  wolfSpeedPerDay: 9,
  wolfDamage: 9,
  wolfAttackCooldown: 0.95,
  wolfAttackRange: 40,
  wolfSpawnInterval: 9,
  wolfMeatDrop: 2,

  // World dressing counts (seeded, so every run paints the same clearing).
  treeCount: 74,
  rockCount: 30,
  bushCount: 24,
  flowerCount: 90,
  grassTuftCount: 420,
};

export const BUILDINGS = {
  fire: { name: 'Campfire', key: '1', cost: CFG.fireCost, radius: 34 },
  hut: { name: 'Shelter', key: '2', cost: CFG.hutCost, radius: 58 },
};
