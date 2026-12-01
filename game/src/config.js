// ============================================================
// CONSTANTS & CONFIGURATION
// ============================================================
export const LOGICAL_W = 1280;
export const LOGICAL_H = 720;
export const WORLD_W = 2400;
export const WORLD_H = 1600;
export const CENTER_X = WORLD_W / 2;
export const CENTER_Y = WORLD_H / 2;

// Day cycle timing (~110s per day => ~5.5 min full 3-night run)
export const DAY_DURATION = 60;
export const DUSK_DURATION = 10;
export const NIGHT_DURATION = 40;
export const FULL_DAY = DAY_DURATION + DUSK_DURATION + NIGHT_DURATION; // 110s

export const BUILD_RANGE = 155;
export const INTERACT_RANGE = 76;
export const ATTACK_RANGE = 78;
export const ATTACK_ARC = Math.PI * 0.72;
export const ATTACK_COOLDOWN = 0.42;

export const STRUCTURES = {
  campfire: {
    id: 'campfire', key: '1', name: 'Campfire',
    desc: 'Warmth, light & wolf deterrence',
    cost: { wood: 4, stone: 3, fiber: 0 },
    maxHp: 110, radius: 24, solid: true, rotatable: false
  },
  wall: {
    id: 'wall', key: '2', name: 'Wooden Wall',
    desc: 'Blocks & delays wolves (R rotate)',
    cost: { wood: 3, stone: 0, fiber: 1 },
    maxHp: 120, radius: 22, solid: true, rotatable: true
  },
  shelter: {
    id: 'shelter', key: '3', name: 'Shelter',
    desc: 'Shields fire from rain & cuts cold 60%',
    cost: { wood: 6, stone: 2, fiber: 4 },
    maxHp: 180, radius: 34, solid: true, rotatable: false
  },
  trap: {
    id: 'trap', key: '4', name: 'Spike Trap',
    desc: 'Damages & repels wolves (3 uses)',
    cost: { wood: 3, stone: 2, fiber: 2 },
    maxHp: 75, radius: 20, solid: false, rotatable: false
  },
  beacon: {
    id: 'beacon', key: '5', name: 'Rescue Beacon',
    desc: 'Light on Night 3 to summon rescue!',
    cost: { wood: 10, stone: 8, fiber: 6 },
    maxHp: 240, radius: 32, solid: true, rotatable: false
  }
};
export const STRUCTURE_LIST = [STRUCTURES.campfire, STRUCTURES.wall, STRUCTURES.shelter, STRUCTURES.trap, STRUCTURES.beacon];

// ============================================================
// SEEDED PRNG (100% deterministic for reproducible scenes)
// ============================================================
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export let rng = mulberry32(20261201);
export function seedRng(s) { rng = mulberry32(s); }
export function rand(min = 0, max = 1) { return min + rng() * (max - min); }
export function randInt(min, max) { return Math.floor(rand(min, max + 1)); }
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
export function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// ============================================================
