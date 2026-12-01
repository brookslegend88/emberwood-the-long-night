import {
  LOGICAL_W, LOGICAL_H, WORLD_W, WORLD_H, CENTER_X, CENTER_Y,
  DAY_DURATION, DUSK_DURATION, NIGHT_DURATION, FULL_DAY,
  BUILD_RANGE, INTERACT_RANGE, ATTACK_RANGE, ATTACK_ARC, ATTACK_COOLDOWN,
  STRUCTURES, STRUCTURE_LIST, mulberry32, rng, seedRng, rand, randInt, clamp, lerp, dist, angleDiff
} from './config.js';
import { sfx } from './audio.js';

// CANVAS & OFFSCREEN LAYERS
// ============================================================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const lightCanvas = document.createElement('canvas');
lightCanvas.width = LOGICAL_W;
lightCanvas.height = LOGICAL_H;
const lightCtx = lightCanvas.getContext('2d');

const autumnGround = document.createElement('canvas');
autumnGround.width = WORLD_W;
autumnGround.height = WORLD_H;
const winterGround = document.createElement('canvas');
winterGround.width = WORLD_W;
winterGround.height = WORLD_H;

// Pond definition (serene woodland pond in the lower-right quadrant)
const POND = { x: CENTER_X + 350, y: CENTER_Y + 210, rx: 165, ry: 105 };

function inPond(x, y, margin = 0) {
  const dx = (x - POND.x) / (POND.rx + margin);
  const dy = (y - POND.y) / (POND.ry + margin);
  return dx * dx + dy * dy < 1;
}

function buildTerrainCanvases(seed) {
  const trng = mulberry32(seed + 777);
  const r = (a, b) => a + trng() * (b - a);

  // --- AUTUMN TERRAIN ---
  const ag = autumnGround.getContext('2d');
  // Base meadow gradient
  const baseGrad = ag.createRadialGradient(CENTER_X, CENTER_Y, 120, CENTER_X, CENTER_Y, 1300);
  baseGrad.addColorStop(0, '#4f5d38');
  baseGrad.addColorStop(0.45, '#3e4d2e');
  baseGrad.addColorStop(0.85, '#2b3823');
  baseGrad.addColorStop(1, '#1d2719');
  ag.fillStyle = baseGrad;
  ag.fillRect(0, 0, WORLD_W, WORLD_H);

  // Soft mossy & warm meadow mottling
  for (let i = 0; i < 420; i++) {
    const x = r(0, WORLD_W), y = r(0, WORLD_H);
    const rad = r(28, 120);
    const g = ag.createRadialGradient(x, y, 4, x, y, rad);
    const palette = ['rgba(104,116,58,0.22)', 'rgba(138,108,52,0.16)', 'rgba(42,58,34,0.26)', 'rgba(154,94,46,0.13)'];
    g.addColorStop(0, palette[Math.floor(trng() * palette.length)]);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ag.fillStyle = g;
    ag.beginPath(); ag.arc(x, y, rad, 0, Math.PI * 2); ag.fill();
  }

  // Organic dirt clearing in center + winding footpaths
  const drawDirtBlob = (cx, cy, rx, ry, rot, alpha) => {
    ag.save();
    ag.translate(cx, cy); ag.rotate(rot);
    const dg = ag.createRadialGradient(0, 0, 8, 0, 0, Math.max(rx, ry));
    dg.addColorStop(0, `rgba(116, 89, 58, ${alpha})`);
    dg.addColorStop(0.65, `rgba(96, 75, 49, ${alpha * 0.65})`);
    dg.addColorStop(1, 'rgba(80, 65, 42, 0)');
    ag.fillStyle = dg;
    ag.scale(1, ry / rx);
    ag.beginPath(); ag.arc(0, 0, rx, 0, Math.PI * 2); ag.fill();
    ag.restore();
  };
  drawDirtBlob(CENTER_X, CENTER_Y, 170, 125, 0.1, 0.72);
  // Winding paths radiating out
  const paths = [
    { ang: -2.4, len: 620 }, { ang: -0.5, len: 540 },
    { ang: 0.55, len: 310 }, { ang: 2.35, len: 650 }
  ];
  for (const p of paths) {
    for (let s = 40; s < p.len; s += 28) {
      const wobble = Math.sin(s * 0.015) * 38;
      const px = CENTER_X + Math.cos(p.ang) * s - Math.sin(p.ang) * wobble;
      const py = CENTER_Y + Math.sin(p.ang) * s + Math.cos(p.ang) * wobble;
      drawDirtBlob(px, py, r(26, 44), r(20, 32), p.ang, 0.36);
    }
  }

  // Grass tufts
  ag.lineWidth = 1.4;
  for (let i = 0; i < 1600; i++) {
    const x = r(40, WORLD_W - 40), y = r(40, WORLD_H - 40);
    if (inPond(x, y, 18)) continue;
    ag.strokeStyle = trng() > 0.4 ? 'rgba(130,145,74,0.34)' : 'rgba(72,90,46,0.42)';
    ag.beginPath();
    ag.moveTo(x, y); ag.lineTo(x - r(2, 5), y - r(5, 11));
    ag.moveTo(x + 2, y); ag.lineTo(x + r(2, 6), y - r(6, 12));
    ag.stroke();
  }

  // Fallen autumn leaves
  const leafColors = ['#c95b2b', '#d98a2b', '#a83c24', '#e0a93b', '#8d4826'];
  for (let i = 0; i < 1100; i++) {
    const x = r(30, WORLD_W - 30), y = r(30, WORLD_H - 30);
    if (inPond(x, y, 8)) continue;
    ag.save();
    ag.translate(x, y); ag.rotate(r(0, Math.PI * 2));
    ag.fillStyle = leafColors[Math.floor(trng() * leafColors.length)];
    ag.globalAlpha = r(0.5, 0.88);
    ag.beginPath(); ag.ellipse(0, 0, r(2.5, 5.5), r(1.4, 2.8), 0, 0, Math.PI * 2); ag.fill();
    ag.restore();
  }

  // Tiny woodland mushrooms & pebbles
  for (let i = 0; i < 95; i++) {
    const x = r(80, WORLD_W - 80), y = r(80, WORLD_H - 80);
    if (inPond(x, y, 25)) continue;
    if (trng() < 0.45) {
      // Mushroom cluster
      for (let m = 0; m < 2; m++) {
        const mx = x + m * 5, my = y + m * 2;
        ag.fillStyle = '#e8dcc4';
        ag.fillRect(mx - 1, my - 3, 2, 4);
        ag.fillStyle = trng() > 0.5 ? '#c84b31' : '#c99352';
        ag.beginPath(); ag.arc(mx, my - 3, r(2.5, 4), Math.PI, 0); ag.fill();
      }
    } else {
      // Pebble
      ag.fillStyle = 'rgba(130,136,132,0.55)';
      ag.beginPath(); ag.ellipse(x, y, r(2, 5), r(1.5, 3.2), r(0, 3), 0, Math.PI * 2); ag.fill();
    }
  }

  // Pond shoreline mud/pebble bank
  ag.save();
  ag.translate(POND.x, POND.y);
  const bankG = ag.createRadialGradient(0, 0, POND.rx * 0.72, 0, 0, POND.rx * 1.18);
  bankG.addColorStop(0, 'rgba(72, 62, 46, 0.9)');
  bankG.addColorStop(0.85, 'rgba(92, 78, 56, 0.5)');
  bankG.addColorStop(1, 'rgba(92, 78, 56, 0)');
  ag.scale(1, POND.ry / POND.rx);
  ag.fillStyle = bankG;
  ag.beginPath(); ag.arc(0, 0, POND.rx * 1.18, 0, Math.PI * 2); ag.fill();
  ag.restore();

  // --- WINTER SNOW TERRAIN (blended in on Day 3) ---
  const wg = winterGround.getContext('2d');
  const wGrad = wg.createRadialGradient(CENTER_X, CENTER_Y, 100, CENTER_X, CENTER_Y, 1300);
  wGrad.addColorStop(0, '#dce8f2');
  wGrad.addColorStop(0.55, '#c4d6e6');
  wGrad.addColorStop(1, '#9ab2c8');
  wg.fillStyle = wGrad;
  wg.fillRect(0, 0, WORLD_W, WORLD_H);

  // Wind-swept snowdrifts & cool shadows
  for (let i = 0; i < 320; i++) {
    const x = r(0, WORLD_W), y = r(0, WORLD_H);
    const rx = r(45, 160), ry = r(16, 48);
    wg.save();
    wg.translate(x, y); wg.rotate(r(-0.22, 0.12));
    const sg = wg.createRadialGradient(0, 0, 4, 0, 0, rx);
    sg.addColorStop(0, trng() > 0.45 ? 'rgba(248, 252, 255, 0.55)' : 'rgba(135, 164, 194, 0.34)');
    sg.addColorStop(1, 'rgba(200, 220, 240, 0)');
    wg.fillStyle = sg;
    wg.scale(1, ry / rx);
    wg.beginPath(); wg.arc(0, 0, rx, 0, Math.PI * 2); wg.fill();
    wg.restore();
  }
  // Subtle frozen dirt clearing center
  wg.save();
  wg.translate(CENTER_X, CENTER_Y);
  const fg = wg.createRadialGradient(0, 0, 10, 0, 0, 145);
  fg.addColorStop(0, 'rgba(155, 145, 135, 0.35)');
  fg.addColorStop(1, 'rgba(155, 145, 135, 0)');
  wg.fillStyle = fg;
  wg.beginPath(); wg.arc(0, 0, 145, 0, Math.PI * 2); wg.fill();
  wg.restore();
}

// ============================================================
// GAME STATE
// ============================================================
let state = null;
let screenMode = 'title'; // 'title' | 'playing' | 'paused' | 'victory' | 'defeat'
let modalReturnTo = 'title';
let keys = {};
let mouse = { x: LOGICAL_W / 2, y: LOGICAL_H / 2, worldX: CENTER_X, worldY: CENTER_Y, down: false };
let lastTime = 0;
let birdTimer = 4;

function createInitialState(seed = 20261201) {
  seedRng(seed);
  buildTerrainCanvases(seed);

  const s = {
    seed,
    time: 0,
    day: 1,
    dayTime: 8, // starts bright crisp morning
    phase: 'day', // 'day' | 'dusk' | 'night'
    weather: 'clear', // 'clear' | 'storm' | 'blizzard'
    snowAmount: 0,
    lightningAlpha: 0,
    lightningTimer: 7,
    dawnProgress: 0, // 0..1 during golden rescue dawn
    beaconLit: false,
    beaconLitTime: 0,
    camera: { x: CENTER_X, y: CENTER_Y, shake: 0 },
    player: {
      x: CENTER_X - 20, y: CENTER_Y + 25,
      vx: 0, vy: 0,
      facing: 0, // radians
      facingDir: 1, // -1 left, 1 right
      hp: 100, maxHp: 100,
      hunger: 100, maxHunger: 100,
      warmth: 100, maxWarmth: 100,
      walkPhase: 0, stepDist: 0,
      attackTimer: 0, attackCd: 0, attackAngle: 0,
      gatherTimer: 0, hurtTimer: 0, eatTimer: 0,
      inv: { wood: 2, stone: 1, berries: 2, fiber: 1 }
    },
    buildMode: null, // null or structure id
    buildRot: 0, // 0 or Math.PI/2
    nodes: [],
    structures: [],
    wolves: [],
    particles: [],
    floatingTexts: [],
    rainDrops: [],
    snowFlakes: [],
    ambientLeaves: [],
    banner: { text: 'DAY 1 — THE AWAKENING', sub: 'Gather wood & stone. Build a Campfire before dusk.', timer: 5.5 },
    toast: { text: '', color: '#f4e6ce', timer: 0 },
    stats: {
      survivalTime: 0,
      resourcesGathered: 0,
      structuresBuilt: 0,
      wolvesRepelled: 0,
      damageTaken: 0
    },
    wolfSpawnTimer: 0,
    nightWolfCount: 0,
    causeOfDeath: ''
  };

  // Populate ambient particles
  for (let i = 0; i < 45; i++) {
    s.ambientLeaves.push({
      x: rand(0, WORLD_W), y: rand(0, WORLD_H),
      vx: rand(12, 28), vy: rand(6, 16),
      rot: rand(0, 6.28), vrot: rand(-2, 2),
      size: rand(3, 5.5),
      color: ['#d97b29', '#c74c26', '#e6ad3a', '#a63e22'][randInt(0, 3)]
    });
  }
  for (let i = 0; i < 160; i++) {
    s.rainDrops.push({ x: rand(0, LOGICAL_W), y: rand(0, LOGICAL_H), len: rand(14, 24), spd: rand(560, 780) });
  }
  for (let i = 0; i < 180; i++) {
    s.snowFlakes.push({ x: rand(0, LOGICAL_W), y: rand(0, LOGICAL_H), r: rand(1.4, 3.6), spd: rand(90, 210), drift: rand(0, 6.28) });
  }

  // Generate woodland clearing resource nodes (kept clear around center spawn & pond)
  const canPlaceNode = (x, y, minDist) => {
    if (x < 95 || x > WORLD_W - 95 || y < 95 || y > WORLD_H - 95) return false;
    if (dist(x, y, CENTER_X, CENTER_Y) < 155) return false;
    if (inPond(x, y, 42)) return false;
    for (const n of s.nodes) {
      if (dist(x, y, n.x, n.y) < minDist) return false;
    }
    return true;
  };

  // Dense border forest ring + scattered interior trees
  const treeTypes = ['maple', 'oak', 'pine', 'birch'];
  for (let i = 0; i < 88; i++) {
    let x, y;
    if (i < 34) {
      // Perimeter woodland framing
      const ang = (i / 34) * Math.PI * 2 + rand(-0.08, 0.08);
      const rad = rand(760, 1080);
      x = clamp(CENTER_X + Math.cos(ang) * rad, 110, WORLD_W - 110);
      y = clamp(CENTER_Y + Math.sin(ang) * rad * 0.68, 110, WORLD_H - 110);
    } else {
      x = rand(140, WORLD_W - 140);
      y = rand(140, WORLD_H - 140);
    }
    if (!canPlaceNode(x, y, 82)) continue;
    const species = treeTypes[randInt(0, 3)];
    const scale = rand(0.86, 1.24);
    s.nodes.push({
      id: 'tree_' + i, type: 'tree', species,
      x, y, radius: 22 * scale, scale,
      hp: 3, maxHp: 3, yield: 3,
      swayOffset: rand(0, 6.28), shakeTimer: 0, depleted: false
    });
  }

  // Starter close-by resources so player immediately sees clear targets on Day 1
  const starterNodes = [
    { type: 'tree', species: 'maple', x: CENTER_X - 185, y: CENTER_Y - 105, scale: 1.08, hp: 3, yield: 3 },
    { type: 'tree', species: 'pine', x: CENTER_X + 195, y: CENTER_Y - 120, scale: 1.12, hp: 3, yield: 3 },
    { type: 'tree', species: 'oak', x: CENTER_X - 210, y: CENTER_Y + 130, scale: 1.02, hp: 3, yield: 3 },
    { type: 'rock', x: CENTER_X + 165, y: CENTER_Y - 25, scale: 1.05, hp: 3, yield: 3 },
    { type: 'rock', x: CENTER_X - 145, y: CENTER_Y + 115, scale: 0.95, hp: 3, yield: 3 },
    { type: 'berry', x: CENTER_X + 120, y: CENTER_Y + 125, scale: 1.0, hp: 2, yield: 2 },
    { type: 'berry', x: CENTER_X - 155, y: CENTER_Y - 25, scale: 1.0, hp: 2, yield: 2 },
    { type: 'fiber', x: CENTER_X + 215, y: CENTER_Y + 95, scale: 1.0, hp: 2, yield: 2 },
    { type: 'fiber', x: CENTER_X - 85, y: CENTER_Y - 145, scale: 1.0, hp: 2, yield: 2 }
  ];
  starterNodes.forEach((sn, idx) => {
    s.nodes.push({
      id: 'starter_' + idx, ...sn,
      radius: sn.type === 'tree' ? 22 * sn.scale : sn.type === 'rock' ? 22 : 16,
      maxHp: sn.hp, swayOffset: rand(0, 6.28), shakeTimer: 0, depleted: false, regrowTimer: 0
    });
  });

  // Scatter rocks, berry bushes, fiber reeds
  for (let i = 0; i < 28; i++) {
    const x = rand(160, WORLD_W - 160), y = rand(160, WORLD_H - 160);
    if (!canPlaceNode(x, y, 76)) continue;
    s.nodes.push({
      id: 'rock_' + i, type: 'rock', x, y,
      radius: 22, scale: rand(0.85, 1.2),
      hp: 3, maxHp: 3, yield: 3, swayOffset: 0, shakeTimer: 0, depleted: false
    });
  }
  for (let i = 0; i < 24; i++) {
    const x = rand(160, WORLD_W - 160), y = rand(160, WORLD_H - 160);
    if (!canPlaceNode(x, y, 70)) continue;
    s.nodes.push({
      id: 'berry_' + i, type: 'berry', x, y,
      radius: 17, scale: rand(0.9, 1.15),
      hp: 2, maxHp: 2, yield: 2, swayOffset: rand(0, 6.28), shakeTimer: 0, depleted: false, regrowTimer: 0
    });
  }
  for (let i = 0; i < 26; i++) {
    const x = rand(160, WORLD_W - 160), y = rand(160, WORLD_H - 160);
    if (!canPlaceNode(x, y, 64)) continue;
    s.nodes.push({
      id: 'fiber_' + i, type: 'fiber', x, y,
      radius: 15, scale: rand(0.9, 1.15),
      hp: 2, maxHp: 2, yield: 2, swayOffset: rand(0, 6.28), shakeTimer: 0, depleted: false
    });
  }

  return s;
}

// ============================================================
// HELPERS: FEEDBACK, PARTICLES, COLLISION, BUILDING
// ============================================================
function showToast(text, color = '#f4e6ce') {
  state.toast = { text, color, timer: 2.4 };
}
function showBanner(text, sub = '') {
  state.banner = { text, sub, timer: 4.8 };
}
function addFloatingText(x, y, text, color = '#fff2d6') {
  state.floatingTexts.push({ x, y, vy: -34, text, color, life: 1.15, maxLife: 1.15 });
}
function spawnParticles(x, y, count, opts = {}) {
  for (let i = 0; i < count; i++) {
    const ang = opts.angle !== undefined ? opts.angle + rand(-opts.spread || -0.8, opts.spread || 0.8) : rand(0, Math.PI * 2);
    const spd = rand(opts.minSpd ?? 25, opts.maxSpd ?? 95);
    state.particles.push({
      x: x + rand(-4, 4), y: y + rand(-4, 4),
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd + (opts.vyBias ?? 0),
      size: rand(opts.minSize ?? 2, opts.maxSize ?? 5),
      color: Array.isArray(opts.color) ? opts.color[randInt(0, opts.color.length - 1)] : (opts.color || '#f5a642'),
      life: rand(opts.minLife ?? 0.3, opts.maxLife ?? 0.75),
      maxLife: opts.maxLife ?? 0.75,
      gravity: opts.gravity ?? 0,
      glow: !!opts.glow
    });
  }
}

function hasResources(cost) {
  const inv = state.player.inv;
  return inv.wood >= (cost.wood || 0) && inv.stone >= (cost.stone || 0) && inv.fiber >= (cost.fiber || 0);
}
function spendResources(cost) {
  const inv = state.player.inv;
  inv.wood -= (cost.wood || 0);
  inv.stone -= (cost.stone || 0);
  inv.fiber -= (cost.fiber || 0);
}

function getSnappedBuildPos(type, rawX, rawY, rot) {
  let x = rawX, y = rawY;
  // Wall snapping to adjacent walls
  if (type === 'wall') {
    let bestD = 54, bestPos = null;
    for (const st of state.structures) {
      if (st.type !== 'wall') continue;
      const step = 46;
      const candidates = [
        { x: st.x + step, y: st.y }, { x: st.x - step, y: st.y },
        { x: st.x, y: st.y + step }, { x: st.x, y: st.y - step }
      ];
      for (const c of candidates) {
        const d = dist(rawX, rawY, c.x, c.y);
        if (d < bestD) { bestD = d; bestPos = c; }
      }
    }
    if (bestPos) { x = bestPos.x; y = bestPos.y; }
  }
  return { x, y };
}

function canPlaceStructure(type, x, y) {
  const def = STRUCTURES[type];
  if (!def) return { ok: false, reason: 'Invalid' };
  if (x < 90 || x > WORLD_W - 90 || y < 90 || y > WORLD_H - 90) return { ok: false, reason: 'Out of bounds' };
  const p = state.player;
  const dp = dist(p.x, p.y, x, y);
  if (dp > BUILD_RANGE) return { ok: false, reason: 'Too far' };
  if (def.solid && dp < def.radius + 22) return { ok: false, reason: 'Too close to you' };
  if (inPond(x, y, def.radius + 10)) return { ok: false, reason: 'Cannot build on water' };
  if (type === 'beacon' && state.structures.some(st => st.type === 'beacon')) {
    return { ok: false, reason: 'Beacon already built' };
  }
  for (const n of state.nodes) {
    if (!n.depleted && dist(x, y, n.x, n.y) < def.radius + n.radius + 4) {
      return { ok: false, reason: 'Blocked by terrain' };
    }
  }
  for (const st of state.structures) {
    const minSep = (type === 'wall' && st.type === 'wall') ? 38 : (def.radius + st.radius + 6);
    if (dist(x, y, st.x, st.y) < minSep) {
      return { ok: false, reason: 'Overlaps structure' };
    }
  }
  if (!hasResources(def.cost)) return { ok: false, reason: 'Insufficient resources' };
  return { ok: true, reason: '' };
}

function placeStructure(type, rawX, rawY) {
  const { x, y } = getSnappedBuildPos(type, rawX, rawY, state.buildRot);
  const check = canPlaceStructure(type, x, y);
  if (!check.ok) {
    sfx.error();
    showToast(check.reason, '#f08a7e');
    return false;
  }
  const def = STRUCTURES[type];
  spendResources(def.cost);
  const st = {
    id: 'st_' + Math.floor(state.time * 1000) + '_' + state.structures.length,
    type, x, y, rot: def.rotatable ? state.buildRot : 0,
    radius: def.radius, solid: def.solid,
    hp: def.maxHp, maxHp: def.maxHp,
    fuel: type === 'campfire' ? 100 : 0,
    uses: type === 'trap' ? 3 : 0,
    lit: type === 'campfire',
    hitFlash: 0
  };
  state.structures.push(st);
  state.stats.structuresBuilt++;
  sfx.build();
  spawnParticles(x, y, 14, { color: ['#d6a66e', '#9c6f44', '#f3e2c3'], minSpd: 30, maxSpd: 90, minSize: 2.5, maxSize: 5 });
  addFloatingText(x, y - 24, `Built ${def.name}`, '#f5c77e');
  if (type === 'campfire' && state.day === 1) {
    showToast('Campfire lit! Press E nearby with Wood to stoke it.', '#f7c873');
  } else if (type === 'beacon') {
    showToast('Rescue Beacon constructed! Press E to ignite it on Day 3 / Night 3!', '#ffe08a');
  }
  if (type !== 'wall') state.buildMode = null;
  return true;
}

function resolveCircleObstacles(ent, radius) {
  ent.x = clamp(ent.x, 70, WORLD_W - 70);
  ent.y = clamp(ent.y, 70, WORLD_H - 70);
  // Pond collision
  const pdx = (ent.x - POND.x) / (POND.rx + radius);
  const pdy = (ent.y - POND.y) / (POND.ry + radius);
  const pd2 = pdx * pdx + pdy * pdy;
  if (pd2 < 1 && pd2 > 0.0001) {
    const inv = 1 / Math.sqrt(pd2);
    ent.x = POND.x + pdx * inv * (POND.rx + radius);
    ent.y = POND.y + pdy * inv * (POND.ry + radius);
  }
  // Resource nodes (trees & rocks)
  for (const n of state.nodes) {
    if (n.depleted || (n.type !== 'tree' && n.type !== 'rock')) continue;
    const minD = radius + n.radius * 0.72;
    const dx = ent.x - n.x, dy = ent.y - n.y;
    const d = Math.hypot(dx, dy);
    if (d < minD && d > 0.001) {
      ent.x = n.x + (dx / d) * minD;
      ent.y = n.y + (dy / d) * minD;
    }
  }
  // Solid structures
  for (const st of state.structures) {
    if (!st.solid) continue;
    const minD = radius + st.radius * 0.85;
    const dx = ent.x - st.x, dy = ent.y - st.y;
    const d = Math.hypot(dx, dy);
    if (d < minD && d > 0.001) {
      ent.x = st.x + (dx / d) * minD;
      ent.y = st.y + (dy / d) * minD;
    }
  }
}

// ============================================================
// PLAYER ACTIONS: INTERACT, EAT, ATTACK, REPAIR, DEMOLISH
// ============================================================
function getNearestInteractable() {
  const p = state.player;
  let best = null, bestD = INTERACT_RANGE;
  // Priority 1: Rescue Beacon (if not lit)
  for (const st of state.structures) {
    if (st.type === 'beacon' && !state.beaconLit) {
      const d = dist(p.x, p.y, st.x, st.y);
      if (d < INTERACT_RANGE + 16 && d < bestD + 16) {
        best = { kind: 'beacon', obj: st, label: '[E] Ignite Rescue Beacon' };
        bestD = d;
      }
    }
    if (st.type === 'campfire' && st.fuel < 80) {
      const d = dist(p.x, p.y, st.x, st.y);
      if (d < INTERACT_RANGE + 10 && d < bestD + 10) {
        best = { kind: 'campfire', obj: st, label: `[E] Stoke Fire (1 Wood · ${Math.round(st.fuel)}%)` };
        bestD = d;
      }
    }
  }
  if (best) return best;
  // Priority 2: Resource nodes
  for (const n of state.nodes) {
    if (n.depleted) continue;
    const d = dist(p.x, p.y, n.x, n.y);
    if (d < bestD + n.radius * 0.45) {
      bestD = d;
      const verb = n.type === 'tree' ? 'Chop Wood' : n.type === 'rock' ? 'Mine Stone' : n.type === 'berry' ? 'Pick Berries' : 'Gather Fiber';
      best = { kind: 'node', obj: n, label: `[E] ${verb}` };
    }
  }
  return best;
}

function doInteract() {
  const p = state.player;
  const target = getNearestInteractable();
  if (!target) {
    showToast('Nothing nearby to gather or interact with.', '#cbbba2');
    return;
  }
  p.gatherTimer = 0.25;
  p.facing = Math.atan2(target.obj.y - p.y, target.obj.x - p.x);
  if (Math.cos(p.facing) !== 0) p.facingDir = Math.cos(p.facing) >= 0 ? 1 : -1;

  if (target.kind === 'beacon') {
    if (state.day < 3) {
      showToast('Wait for Day 3 blizzard to signal rescue, or keep preparing!', '#f5c77e');
      return;
    }
    state.beaconLit = true;
    state.beaconLitTime = state.time;
    target.obj.lit = true;
    sfx.beaconIgnite();
    state.camera.shake = 10;
    spawnParticles(target.obj.x, target.obj.y - 30, 42, { color: ['#ffdd7a', '#ff8c2e', '#fff5d6'], minSpd: 40, maxSpd: 180, vyBias: -60, glow: true, maxLife: 1.2 });
    showBanner('RESCUE BEACON IGNITED!', 'Hold the clearing until Golden Dawn!');
    // Spawn dramatic final assault wolves
    spawnWolf(true);
    spawnWolf(false);
    return;
  }

  if (target.kind === 'campfire') {
    if (p.inv.wood < 1) {
      sfx.error();
      showToast('Need 1 Wood to stoke the fire!', '#f08a7e');
      return;
    }
    p.inv.wood -= 1;
    target.obj.fuel = Math.min(100, target.obj.fuel + 36);
    target.obj.lit = true;
    sfx.stoke();
    spawnParticles(target.obj.x, target.obj.y - 8, 16, { color: ['#ffbe55', '#ff6e24', '#fff0b3'], minSpd: 25, maxSpd: 90, vyBias: -45, glow: true });
    addFloatingText(target.obj.x, target.obj.y - 28, '+36% Fuel', '#ffb85c');
    return;
  }

  // Resource node gathering
  const n = target.obj;
  n.hp -= 1;
  n.shakeTimer = 0.22;
  if (n.type === 'tree') {
    sfx.chop();
    spawnParticles(n.x, n.y - 16, 10, { color: ['#c98a4b', '#8d5b32', '#d97b29'], minSpd: 35, maxSpd: 105, vyBias: -20 });
  } else if (n.type === 'rock') {
    sfx.mine();
    spawnParticles(n.x, n.y - 10, 10, { color: ['#b6bec4', '#7f8a92', '#ffe0a3'], minSpd: 40, maxSpd: 115, vyBias: -25 });
  } else if (n.type === 'berry') {
    sfx.forage();
    spawnParticles(n.x, n.y - 8, 8, { color: ['#d93848', '#52783c'], minSpd: 25, maxSpd: 75 });
  } else {
    sfx.forage();
    spawnParticles(n.x, n.y - 8, 8, { color: ['#c8b560', '#7c9448'], minSpd: 25, maxSpd: 75 });
  }

  if (n.hp <= 0) {
    n.depleted = true;
    if (n.type === 'berry') n.regrowTimer = 75;
    const key = n.type === 'tree' ? 'wood' : n.type === 'rock' ? 'stone' : n.type === 'berry' ? 'berries' : 'fiber';
    const label = key.charAt(0).toUpperCase() + key.slice(1);
    p.inv[key] += n.yield;
    state.stats.resourcesGathered += n.yield;
    addFloatingText(n.x, n.y - 26, `+${n.yield} ${label}`, key === 'berries' ? '#ff8b94' : '#f7d894');
  } else {
    // Small partial feedback
    if (n.type === 'tree' || n.type === 'rock') {
      const key = n.type === 'tree' ? 'wood' : 'stone';
      p.inv[key] += 1;
      state.stats.resourcesGathered += 1;
      addFloatingText(n.x, n.y - 22, `+1 ${key === 'wood' ? 'Wood' : 'Stone'}`, '#e8cfa0');
    }
  }
}

function doEat() {
  const p = state.player;
  if (p.inv.berries <= 0) {
    sfx.error();
    showToast('No berries left! Forage from red berry bushes.', '#f08a7e');
    return;
  }
  if (p.hunger >= 99 && p.hp >= 99) {
    showToast('Already full and healthy.', '#cbbba2');
    return;
  }
  p.inv.berries -= 1;
  p.hunger = Math.min(p.maxHunger, p.hunger + 30);
  p.hp = Math.min(p.maxHp, p.hp + 8);
  p.eatTimer = 0.35;
  sfx.eat();
  addFloatingText(p.x, p.y - 34, '+30 Hunger  +8 HP', '#a5e887');
}

function doAttack() {
  const p = state.player;
  if (p.attackCd > 0) return;
  p.attackCd = ATTACK_COOLDOWN;
  p.attackTimer = 0.22;
  // Aim toward mouse if moved, else facing
  const ang = Math.atan2(mouse.worldY - p.y, mouse.worldX - p.x);
  p.attackAngle = ang;
  p.facing = ang;
  if (Math.cos(ang) !== 0) p.facingDir = Math.cos(ang) >= 0 ? 1 : -1;
  sfx.swing();

  let hitAny = false;
  for (const w of state.wolves) {
    if (w.dead) continue;
    const d = dist(p.x, p.y, w.x, w.y);
    if (d <= ATTACK_RANGE + w.radius) {
      const a = Math.atan2(w.y - p.y, w.x - p.x);
      if (Math.abs(angleDiff(ang, a)) <= ATTACK_ARC * 0.65 || d < 32) {
        hitAny = true;
        const dmg = 26;
        w.hp -= dmg;
        w.hitFlash = 0.18;
        w.vx = Math.cos(a) * 260;
        w.vy = Math.sin(a) * 260;
        w.knockTimer = 0.22;
        if (w.state === 'telegraph') w.state = 'circle';
        spawnParticles(w.x, w.y - 10, 12, { color: ['#f5d29c', '#d9483b', '#ffffff'], minSpd: 45, maxSpd: 140 });
        addFloatingText(w.x, w.y - 28, `-${dmg}`, '#ffcf70');
        if (w.hp <= 0) {
          w.dead = true;
          state.stats.wolvesRepelled++;
          spawnParticles(w.x, w.y - 10, 20, { color: ['#9ea8b5', '#d9483b', '#f2e8d5'], minSpd: 35, maxSpd: 140 });
          addFloatingText(w.x, w.y - 36, 'Wolf Repelled!', '#ffe08a');
        } else if (w.hp < w.maxHp * 0.35 && !w.alpha) {
          w.state = 'retreat';
          w.stateTimer = 2.6;
        }
      }
    }
  }
  if (hitAny) {
    sfx.hit();
    state.camera.shake = Math.max(state.camera.shake, 5);
  }
}

function doRepair() {
  const p = state.player;
  let target = null, bestD = 92;
  for (const st of state.structures) {
    const needsRepair = st.hp < st.maxHp || (st.type === 'trap' && st.uses < 3);
    if (!needsRepair) continue;
    const d = dist(p.x, p.y, st.x, st.y);
    if (d < bestD) { bestD = d; target = st; }
  }
  if (!target) {
    showToast('No damaged structure nearby to repair.', '#cbbba2');
    return;
  }
  if (p.inv.wood < 1) {
    sfx.error();
    showToast('Need 1 Wood to repair.', '#f08a7e');
    return;
  }
  p.inv.wood -= 1;
  target.hp = Math.min(target.maxHp, target.hp + 55);
  if (target.type === 'trap') target.uses = 3;
  sfx.build();
  spawnParticles(target.x, target.y - 10, 10, { color: ['#f5c77e', '#b38252'] });
  addFloatingText(target.x, target.y - 26, 'Repaired!', '#a5e887');
}

function doDemolish() {
  const p = state.player;
  let idx = -1, bestD = 92;
  for (let i = 0; i < state.structures.length; i++) {
    const st = state.structures[i];
    const d = dist(p.x, p.y, st.x, st.y);
    if (d < bestD) { bestD = d; idx = i; }
  }
  if (idx < 0) {
    showToast('No structure nearby to demolish.', '#cbbba2');
    return;
  }
  const st = state.structures[idx];
  if (st.type === 'beacon' && state.beaconLit) {
    showToast('Cannot demolish an active Rescue Beacon!', '#f08a7e');
    return;
  }
  const def = STRUCTURES[st.type];
  const rWood = Math.floor((def.cost.wood || 0) * 0.5);
  const rStone = Math.floor((def.cost.stone || 0) * 0.5);
  const rFiber = Math.floor((def.cost.fiber || 0) * 0.5);
  p.inv.wood += rWood; p.inv.stone += rStone; p.inv.fiber += rFiber;
  state.structures.splice(idx, 1);
  sfx.chop();
  spawnParticles(st.x, st.y, 14, { color: ['#9c6f44', '#c9a06d'] });
  addFloatingText(st.x, st.y - 24, `Demolished (+${rWood}W)`, '#d9c4a3');
}

// ============================================================
// WOLF AI & SPAWNING
// ============================================================
function spawnWolf(alpha = false) {
  const ang = rand(0, Math.PI * 2);
  const rad = rand(520, 680);
  const x = clamp(state.player.x + Math.cos(ang) * rad, 110, WORLD_W - 110);
  const y = clamp(state.player.y + Math.sin(ang) * rad, 110, WORLD_H - 110);
  const maxHp = alpha ? 115 : (state.day === 1 ? 58 : state.day === 2 ? 72 : 85);
  state.wolves.push({
    x, y, vx: 0, vy: 0,
    facing: Math.atan2(state.player.y - y, state.player.x - x),
    radius: alpha ? 21 : 17,
    hp: maxHp, maxHp, alpha,
    speed: alpha ? 158 : (132 + state.day * 8),
    state: 'stalk', // 'patrol' | 'stalk' | 'circle' | 'chase' | 'telegraph' | 'attack' | 'retreat' | 'fear'
    stateTimer: rand(1.5, 3.0),
    circleDir: rng() > 0.5 ? 1 : -1,
    stride: rand(0, 6.28),
    hitFlash: 0, knockTimer: 0, slowTimer: 0,
    lungeDx: 0, lungeDy: 0, attackHitDone: false,
    wallTarget: null, wallAttackCd: 0, dead: false
  });
  sfx.wolfHowl();
}

function updateWolves(dt) {
  const p = state.player;
  // Find nearest lit campfire for fire-fear logic
  const litFires = state.structures.filter(st => st.type === 'campfire' && st.lit && st.fuel > 5);

  for (const w of state.wolves) {
    if (w.dead) continue;
    w.hitFlash = Math.max(0, w.hitFlash - dt);
    w.slowTimer = Math.max(0, w.slowTimer - dt);
    w.wallAttackCd = Math.max(0, w.wallAttackCd - dt);

    // Knockback recovery
    if (w.knockTimer > 0) {
      w.knockTimer -= dt;
      w.x += w.vx * dt; w.y += w.vy * dt;
      w.vx *= 0.88; w.vy *= 0.88;
      resolveCircleObstacles(w, w.radius);
      continue;
    }

    // Spike trap trigger check
    for (const st of state.structures) {
      if (st.type === 'trap' && st.uses > 0 && dist(w.x, w.y, st.x, st.y) < w.radius + st.radius) {
        st.uses -= 1;
        st.hp = Math.max(0, Math.round((st.uses / 3) * st.maxHp));
        const dmg = 38;
        w.hp -= dmg;
        w.hitFlash = 0.25;
        w.slowTimer = 2.4;
        const a = Math.atan2(w.y - st.y, w.x - st.x);
        w.vx = Math.cos(a) * 240; w.vy = Math.sin(a) * 240;
        w.knockTimer = 0.26;
        sfx.hit();
        spawnParticles(st.x, st.y, 14, { color: ['#d9483b', '#d6a66e', '#ffffff'] });
        addFloatingText(w.x, w.y - 26, `TRAP -${dmg}!`, '#ff9c59');
        if (w.hp <= 0) {
          w.dead = true;
          state.stats.wolvesRepelled++;
          addFloatingText(w.x, w.y - 36, 'Wolf Trapped!', '#ffe08a');
        }
        break;
      }
    }
    if (w.dead) continue;

    // Daytime retreat (unless Day 3 blizzard & beacon lit)
    if (state.phase === 'day' && !state.beaconLit && state.day < 3) {
      w.state = 'retreat';
    }

    // Fire fear check (stronger on Day 1, brave alphas push closer on Night 3)
    const fireFearRadius = w.alpha ? 68 : (state.day === 1 ? 115 : 88);
    let nearestFire = null, fireD = 9999;
    for (const f of litFires) {
      const fd = dist(w.x, w.y, f.x, f.y);
      if (fd < fireD) { fireD = fd; nearestFire = f; }
    }
    if (nearestFire && fireD < fireFearRadius && w.state !== 'attack' && w.state !== 'telegraph') {
      w.state = 'fear';
      w.stateTimer = 0.9;
    }

    const dp = dist(w.x, w.y, p.x, p.y);
    const angToPlayer = Math.atan2(p.y - w.y, p.x - w.x);
    let moveSpd = w.speed * (w.slowTimer > 0 ? 0.52 : 1.0);
    let tx = w.x, ty = w.y;

    w.stateTimer -= dt;

    if (w.state === 'fear' && nearestFire) {
      const away = Math.atan2(w.y - nearestFire.y, w.x - nearestFire.x);
      tx = w.x + Math.cos(away) * 160;
      ty = w.y + Math.sin(away) * 160;
      moveSpd *= 1.1;
      if (w.stateTimer <= 0) { w.state = 'circle'; w.stateTimer = 2.0; }
    } else if (w.state === 'retreat') {
      const away = Math.atan2(w.y - p.y, w.x - p.x);
      tx = w.x + Math.cos(away) * 300;
      ty = w.y + Math.sin(away) * 300;
      moveSpd *= 1.15;
      if (dp > 760) { w.dead = true; continue; }
      if (w.stateTimer <= 0 && (state.phase !== 'day' || state.beaconLit)) {
        w.state = 'stalk'; w.stateTimer = 2.5;
      }
    } else if (w.state === 'stalk') {
      moveSpd *= 0.58;
      tx = p.x; ty = p.y;
      if (dp < 240 || w.stateTimer <= 0) {
        w.state = 'circle';
        w.stateTimer = rand(1.2, 2.4);
      }
    } else if (w.state === 'circle') {
      const orbitAng = angToPlayer + w.circleDir * (Math.PI * 0.42);
      const radialPush = dp > 175 ? 0.45 : dp < 115 ? -0.35 : 0;
      tx = w.x + Math.cos(orbitAng) * 100 + Math.cos(angToPlayer) * radialPush * 100;
      ty = w.y + Math.sin(orbitAng) * 100 + Math.sin(angToPlayer) * radialPush * 100;
      moveSpd *= 0.85;
      if (w.stateTimer <= 0) {
        w.state = 'chase';
        w.stateTimer = rand(2.2, 3.6);
      }
    } else if (w.state === 'chase') {
      tx = p.x; ty = p.y;
      moveSpd *= 1.08;
      if (dp < 92) {
        w.state = 'telegraph';
        w.stateTimer = 0.46; // clear readable telegraph!
        w.lungeDx = Math.cos(angToPlayer);
        w.lungeDy = Math.sin(angToPlayer);
        w.attackHitDone = false;
        sfx.wolfGrowl();
      } else if (w.stateTimer <= 0) {
        w.state = 'circle'; w.stateTimer = rand(1.0, 1.8);
      }
    } else if (w.state === 'telegraph') {
      // Crouch & lock aim
      w.facing = Math.atan2(w.lungeDy, w.lungeDx);
      moveSpd = 0;
      if (w.stateTimer <= 0) {
        w.state = 'attack';
        w.stateTimer = 0.28;
      }
    } else if (w.state === 'attack') {
      w.x += w.lungeDx * 340 * dt;
      w.y += w.lungeDy * 340 * dt;
      w.stride += dt * 22;
      if (!w.attackHitDone && dist(w.x, w.y, p.x, p.y) < w.radius + 22) {
        w.attackHitDone = true;
        const dmg = w.alpha ? 20 : 13;
        damagePlayer(dmg, 'Mauled by wolves in the dark.');
      }
      if (w.stateTimer <= 0) {
        w.state = 'circle';
        w.stateTimer = rand(1.3, 2.2);
        w.circleDir = -w.circleDir;
      }
      resolveCircleObstacles(w, w.radius);
      continue;
    }

    // Move toward (tx, ty) with obstacle avoidance and wall-gnawing
    if (moveSpd > 0) {
      let desiredAng = Math.atan2(ty - w.y, tx - w.x);
      // Check if a wooden wall/shelter/beacon is directly blocking
      let blockingWall = null;
      for (const st of state.structures) {
        if (!st.solid || st.type === 'campfire') continue;
        const d = dist(w.x, w.y, st.x, st.y);
        if (d < w.radius + st.radius + 14) {
          const a = Math.atan2(st.y - w.y, st.x - w.x);
          if (Math.abs(angleDiff(desiredAng, a)) < 1.05) {
            blockingWall = st; break;
          }
        }
      }
      if (blockingWall && (w.state === 'chase' || w.state === 'stalk' || w.state === 'circle')) {
        // Gnaw the blocking structure so wolves never get permanently stuck
        w.facing = Math.atan2(blockingWall.y - w.y, blockingWall.x - w.x);
        if (w.wallAttackCd <= 0) {
          w.wallAttackCd = 0.85;
          const wdmg = w.alpha ? 22 : 14;
          blockingWall.hp -= wdmg;
          blockingWall.hitFlash = 0.2;
          sfx.chop();
          spawnParticles(blockingWall.x, blockingWall.y - 8, 7, { color: ['#9c6f44', '#d6a66e'] });
          if (blockingWall.hp <= 0) {
            const idx = state.structures.indexOf(blockingWall);
            if (idx >= 0) state.structures.splice(idx, 1);
            showToast(`${STRUCTURES[blockingWall.type].name} was destroyed by wolves!`, '#f08a7e');
          }
        }
      } else {
        // Gentle tree/pond steering
        const nextX = w.x + Math.cos(desiredAng) * 28;
        const nextY = w.y + Math.sin(desiredAng) * 28;
        if (inPond(nextX, nextY, 22)) desiredAng += 0.9 * w.circleDir;
        w.facing = desiredAng;
        w.x += Math.cos(desiredAng) * moveSpd * dt;
        w.y += Math.sin(desiredAng) * moveSpd * dt;
        w.stride += dt * (moveSpd * 0.085);
      }
    }
    resolveCircleObstacles(w, w.radius);
  }
  state.wolves = state.wolves.filter(w => !w.dead);
}

function damagePlayer(amount, cause) {
  const p = state.player;
  if (p.hurtTimer > 0.15) return;
  p.hp = Math.max(0, p.hp - amount);
  p.hurtTimer = 0.45;
  state.stats.damageTaken += amount;
  state.camera.shake = Math.max(state.camera.shake, 7);
  sfx.hurt();
  addFloatingText(p.x, p.y - 36, `-${Math.round(amount)} HP`, '#ff6b6b');
  if (p.hp <= 0) {
    state.causeOfDeath = cause;
    triggerDefeat();
  }
}

// ============================================================
// MAIN SIMULATION UPDATE
// ============================================================
function updateGame(dt) {
  state.time += dt;
  state.stats.survivalTime += dt;

  // Banner & toast timers
  if (state.banner.timer > 0) state.banner.timer -= dt;
  if (state.toast.timer > 0) state.toast.timer -= dt;

  // --- DAY / NIGHT & WEATHER PROGRESSION ---
  state.dayTime += dt;
  if (state.dayTime >= FULL_DAY) {
    state.dayTime -= FULL_DAY;
    state.day += 1;
    state.nightWolfCount = 0;

    if (state.day === 2) {
      state.weather = 'storm';
      showBanner('DAY 2 — THE STORM', 'Rain drains campfire fuel faster. Build a Shelter & defenses!');
      sfx.thunder();
    } else if (state.day === 3) {
      state.weather = 'blizzard';
      showBanner('DAY 3 — THE LONG NIGHT', 'Freezing blizzard! Build & ignite the Rescue Beacon before Dawn!');
    } else if (state.day >= 4) {
      // Survived Night 3!
      if (state.beaconLit) {
        triggerVictory();
        return;
      } else {
        // Grace extension if player survived Night 3 without lighting beacon yet
        state.day = 3;
        state.dayTime = DAY_DURATION + DUSK_DURATION + NIGHT_DURATION - 12;
        showToast('Light the Rescue Beacon [5] to summon rescue!', '#ffe08a');
      }
    }
  }

  // Phase calculation
  const prevPhase = state.phase;
  if (state.dayTime < DAY_DURATION) state.phase = 'day';
  else if (state.dayTime < DAY_DURATION + DUSK_DURATION) state.phase = 'dusk';
  else state.phase = 'night';

  if (prevPhase === 'day' && state.phase === 'dusk') {
    if (state.day === 1) showToast('Dusk falls... stay near a lit campfire!', '#f5b963');
    if (state.day === 2) showToast('The storm intensifies at dusk. Wolves are closing in!', '#9bc4e8');
    if (state.day === 3) showToast('The Long Night begins. Ignite the Rescue Beacon!', '#b8dcff');
  }

  // Progressive snow accumulation on Day 3
  if (state.day === 3) {
    state.snowAmount = clamp(state.snowAmount + dt * 0.032, 0, 1);
  } else {
    state.snowAmount = Math.max(0, state.snowAmount - dt * 0.05);
  }

  // Lightning on Day 2 storm
  if (state.weather === 'storm') {
    state.lightningTimer -= dt;
    if (state.lightningTimer <= 0) {
      state.lightningAlpha = 0.78;
      state.lightningTimer = rand(9, 17);
      sfx.thunder();
    }
  }
  state.lightningAlpha = Math.max(0, state.lightningAlpha - dt * 2.2);

  // Forest bird chirps on clear Day 1
  if (state.weather === 'clear' && state.phase === 'day') {
    birdTimer -= dt;
    if (birdTimer <= 0) { sfx.birdChirp(); birdTimer = rand(5, 11); }
  }

  // --- PLAYER MOVEMENT ---
  const p = state.player;
  p.attackTimer = Math.max(0, p.attackTimer - dt);
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.gatherTimer = Math.max(0, p.gatherTimer - dt);
  p.hurtTimer = Math.max(0, p.hurtTimer - dt);
  p.eatTimer = Math.max(0, p.eatTimer - dt);

  let mx = 0, my = 0;
  if (keys['KeyW'] || keys['ArrowUp']) my -= 1;
  if (keys['KeyS'] || keys['ArrowDown']) my += 1;
  if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    mx /= len; my /= len;
    const baseSpd = p.warmth < 20 ? 152 : 196;
    p.vx = lerp(p.vx, mx * baseSpd, Math.min(1, dt * 14));
    p.vy = lerp(p.vy, my * baseSpd, Math.min(1, dt * 14));
    p.facing = Math.atan2(my, mx);
    if (mx !== 0) p.facingDir = mx > 0 ? 1 : -1;
    p.walkPhase += dt * 11;
    p.stepDist += baseSpd * dt;
    if (p.stepDist > 42) {
      p.stepDist = 0;
      sfx.footstep(state.snowAmount > 0.4);
      spawnParticles(p.x, p.y + 8, 2, {
        color: state.snowAmount > 0.4 ? '#e6f1fa' : '#8c7656',
        minSpd: 6, maxSpd: 18, minSize: 2, maxSize: 3.5, minLife: 0.25, maxLife: 0.45
      });
    }
  } else {
    p.vx *= Math.pow(0.001, dt);
    p.vy *= Math.pow(0.001, dt);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  resolveCircleObstacles(p, 15);

  // Camera smooth follow
  state.camera.x = lerp(state.camera.x, p.x, Math.min(1, dt * 6.5));
  state.camera.y = lerp(state.camera.y, p.y, Math.min(1, dt * 6.5));
  state.camera.x = clamp(state.camera.x, LOGICAL_W / 2, WORLD_W - LOGICAL_W / 2);
  state.camera.y = clamp(state.camera.y, LOGICAL_H / 2, WORLD_H - LOGICAL_H / 2);
  state.camera.shake = Math.max(0, state.camera.shake - dt * 24);

  // Update mouse world coords
  mouse.worldX = mouse.x + state.camera.x - LOGICAL_W / 2;
  mouse.worldY = mouse.y + state.camera.y - LOGICAL_H / 2;

  // --- STRUCTURES: CAMPFIRE FUEL, SHELTER PROTECTION, PARTICLES ---
  const shelters = state.structures.filter(st => st.type === 'shelter');
  const playerSheltered = shelters.some(sh => dist(p.x, p.y, sh.x, sh.y) < 135);
  let nearestFireProx = 0;
  let nearWarmthSource = false;

  for (const st of state.structures) {
    st.hitFlash = Math.max(0, st.hitFlash - dt);
    if (st.type === 'campfire' && st.lit) {
      const fireSheltered = shelters.some(sh => dist(st.x, st.y, sh.x, sh.y) < 145);
      let burnRate = 1.65; // ~60s per full fuel
      if (state.weather === 'storm' && !fireSheltered) burnRate *= 1.68;
      if (state.weather === 'blizzard' && !fireSheltered) burnRate *= 1.35;
      st.fuel = Math.max(0, st.fuel - burnRate * dt);
      if (st.fuel <= 0) {
        st.lit = false;
        showToast('A Campfire has burned out! Stoke it with Wood [E].', '#f08a7e');
      } else {
        const d = dist(p.x, p.y, st.x, st.y);
        if (d < 175) nearWarmthSource = true;
        nearestFireProx = Math.max(nearestFireProx, clamp(1 - d / 360, 0, 1));
        if (Math.random() < dt * 11) {
          spawnParticles(st.x + rand(-8, 8), st.y - 12, 1, {
            color: ['#ffdc7a', '#ff7b24', '#ffaa3b'],
            minSpd: 10, maxSpd: 26, vyBias: -48, minSize: 1.8, maxSize: 3.6, minLife: 0.45, maxLife: 0.95, glow: true
          });
        }
      }
    }
    if (st.type === 'beacon' && state.beaconLit) {
      const d = dist(p.x, p.y, st.x, st.y);
      if (d < 220) nearWarmthSource = true;
      nearestFireProx = Math.max(nearestFireProx, clamp(1 - d / 440, 0, 1));
      if (Math.random() < dt * 24) {
        spawnParticles(st.x + rand(-14, 14), st.y - 36, 1, {
          color: ['#fff2b8', '#ffb33b', '#ff6e1f'],
          minSpd: 18, maxSpd: 55, vyBias: -135, minSize: 2.2, maxSize: 4.8, minLife: 0.6, maxLife: 1.3, glow: true
        });
      }
    }
  }

  sfx.updateAmbience(state.weather, nearestFireProx, state.phase === 'night');

  // --- SURVIVAL STATS (HUNGER, WARMTH, HEALTH) ---
  p.hunger = Math.max(0, p.hunger - 0.68 * dt);

  let coldRate = 0;
  if (nearWarmthSource) {
    p.warmth = Math.min(p.maxWarmth, p.warmth + 16 * dt);
  } else {
    if (state.day === 1) coldRate = state.phase === 'night' ? 2.4 : (state.phase === 'dusk' ? 0.8 : -1.2);
    else if (state.day === 2) coldRate = state.phase === 'night' ? 4.4 : 2.1;
    else coldRate = state.phase === 'night' ? 6.8 : 4.2;
    if (playerSheltered && coldRate > 0) coldRate *= 0.4;
    p.warmth = clamp(p.warmth - coldRate * dt, 0, p.maxWarmth);
  }

  // Starvation & Freezing damage (campfire NEVER cancels starvation!)
  if (p.hunger <= 0) {
    p.hp = Math.max(0, p.hp - 3.6 * dt);
    state.stats.damageTaken += 3.6 * dt;
    if (p.hp <= 0) { state.causeOfDeath = 'Starved in the wilderness.'; triggerDefeat(); return; }
  }
  if (p.warmth <= 0) {
    p.hp = Math.max(0, p.hp - 4.4 * dt);
    state.stats.damageTaken += 4.4 * dt;
    if (p.hp <= 0) { state.causeOfDeath = 'Succumbed to the freezing cold.'; triggerDefeat(); return; }
  }
  // Gentle regen only when well-fed AND warm
  if (p.hunger > 60 && p.warmth > 60 && p.hp < p.maxHp) {
    p.hp = Math.min(p.maxHp, p.hp + 1.1 * dt);
  }

  // --- WOLF SPAWNING ---
  const targetWolves = (state.phase === 'night' || state.phase === 'dusk')
    ? (state.day === 1 ? 1 : state.day === 2 ? 3 : (state.beaconLit ? 4 : 3))
    : (state.day === 3 && state.beaconLit ? 3 : 0);

  if (state.wolves.length < targetWolves) {
    state.wolfSpawnTimer -= dt;
    if (state.wolfSpawnTimer <= 0) {
      const isAlpha = state.day === 3 && state.wolves.every(w => !w.alpha);
      spawnWolf(isAlpha);
      state.wolfSpawnTimer = state.day === 1 ? 14 : state.day === 2 ? 9 : 7.5;
    }
  }
  updateWolves(dt);

  // --- NODES REGROWTH & SHAKE ---
  for (const n of state.nodes) {
    if (n.shakeTimer > 0) n.shakeTimer -= dt;
    if (n.depleted && n.type === 'berry' && n.regrowTimer > 0) {
      n.regrowTimer -= dt;
      if (n.regrowTimer <= 0) { n.depleted = false; n.hp = n.maxHp; }
    }
  }

  // --- PARTICLES & WEATHER ---
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vy += pt.gravity * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.y += ft.vy * dt; ft.life -= dt;
    if (ft.life <= 0) state.floatingTexts.splice(i, 1);
  }
  for (const lf of state.ambientLeaves) {
    lf.x += lf.vx * dt; lf.y += lf.vy * dt; lf.rot += lf.vrot * dt;
    if (lf.x > WORLD_W) lf.x -= WORLD_W;
    if (lf.y > WORLD_H) lf.y -= WORLD_H;
  }
  if (state.weather === 'storm') {
    for (const rd of state.rainDrops) {
      rd.x -= rd.spd * 0.28 * dt;
      rd.y += rd.spd * dt;
      if (rd.y > LOGICAL_H) { rd.y = -20; rd.x = rand(0, LOGICAL_W + 200); }
      if (rd.x < -30) rd.x += LOGICAL_W + 60;
    }
  }
  if (state.weather === 'blizzard') {
    for (const sf of state.snowFlakes) {
      sf.x -= (sf.spd * 1.45 + Math.sin(state.time * 2 + sf.drift) * 40) * dt;
      sf.y += sf.spd * 0.85 * dt;
      if (sf.y > LOGICAL_H) { sf.y = -10; sf.x = rand(0, LOGICAL_W + 180); }
      if (sf.x < -20) sf.x += LOGICAL_W + 40;
    }
  }
}

// ============================================================
// RENDERING: HANDCRAFTED 2.5D WOODLAND & LIGHTING
// ============================================================
function getAmbientLighting() {
  // Returns { r, g, b, darkness, sunAngle }
  if (screenMode === 'victory') {
    return { r: 255, g: 224, b: 165, darkness: 0.08, sunAngle: -0.6 };
  }
  const t = state.dayTime;
  const isStorm = state.weather === 'storm';
  const isBliz = state.weather === 'blizzard';

  let darkness = 0.06;
  let r = 255, g = 242, b = 216;
  let sunAngle = lerp(-0.7, 0.7, clamp(t / DAY_DURATION, 0, 1));

  if (t < DAY_DURATION) {
    const p = t / DAY_DURATION;
    if (p < 0.15) {
      // Golden morning
      const k = p / 0.15;
      darkness = lerp(0.32, 0.05, k);
      r = 255; g = lerp(195, 244, k); b = lerp(140, 220, k);
    } else if (p > 0.78) {
      // Sunset transition
      const k = (p - 0.78) / 0.22;
      darkness = lerp(0.05, 0.36, k);
      r = 255; g = lerp(244, 154, k); b = lerp(220, 102, k);
    }
  } else if (t < DAY_DURATION + DUSK_DURATION) {
    const k = (t - DAY_DURATION) / DUSK_DURATION;
    darkness = lerp(0.36, 0.78, k);
    r = lerp(255, 36, k); g = lerp(154, 56, k); b = lerp(102, 108, k);
  } else {
    // Deep cold blue night (slightly brighter near dawn)
    const k = (t - DAY_DURATION - DUSK_DURATION) / NIGHT_DURATION;
    if (k > 0.85) {
      const dk = (k - 0.85) / 0.15;
      darkness = lerp(0.84, 0.42, dk);
      r = lerp(28, 220, dk); g = lerp(46, 155, dk); b = lerp(94, 120, dk);
    } else {
      darkness = 0.84;
      r = 24; g = 42; b = 88;
    }
  }

  if (isStorm) {
    darkness = Math.min(0.89, darkness + 0.22);
    r = lerp(r, 42, 0.45); g = lerp(g, 58, 0.35); b = lerp(b, 86, 0.25);
  } else if (isBliz) {
    darkness = Math.min(0.88, darkness + 0.14);
    r = lerp(r, 70, 0.35); g = lerp(g, 108, 0.25); b = lerp(b, 158, 0.15);
  }

  if (state.lightningAlpha > 0.05) {
    darkness = Math.max(0.04, darkness - state.lightningAlpha * 0.75);
  }
  return { r: Math.round(r), g: Math.round(g), b: Math.round(b), darkness, sunAngle };
}

function drawPond(ctx, camX, camY, light) {
  const px = POND.x - camX, py = POND.y - camY;
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(1, POND.ry / POND.rx);

  // Water body
  const wg = ctx.createRadialGradient(-20, -20, 12, 0, 0, POND.rx);
  if (state.snowAmount > 0.5) {
    wg.addColorStop(0, '#5a829e');
    wg.addColorStop(0.75, '#3b5c78');
    wg.addColorStop(1, '#a9c7de'); // frost rim
  } else {
    wg.addColorStop(0, '#3a6c7a');
    wg.addColorStop(0.65, '#254a57');
    wg.addColorStop(1, '#1a3540');
  }
  ctx.fillStyle = wg;
  ctx.beginPath(); ctx.arc(0, 0, POND.rx, 0, Math.PI * 2); ctx.fill();

  // Animated ripples & shimmering reflections
  ctx.strokeStyle = 'rgba(210, 238, 250, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const ph = ((state.time * 0.45 + i * 0.25) % 1);
    const rx = 20 + ph * (POND.rx * 0.72);
    ctx.globalAlpha = (1 - ph) * 0.35;
    ctx.beginPath(); ctx.arc(Math.sin(i * 2.1) * 35, Math.cos(i * 1.7) * 28, rx, 0, Math.PI * 2); ctx.stroke();
  }
  // Sky shimmer streaks
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = state.phase === 'dusk' ? '#f5b878' : '#cce8f8';
  for (let i = 0; i < 6; i++) {
    const sx = Math.sin(state.time * 0.8 + i * 1.4) * 70;
    const sy = -55 + i * 22;
    ctx.beginPath(); ctx.ellipse(sx, sy, 22 + Math.sin(state.time + i) * 6, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Lily pads along calmer water edge (hidden when frozen)
  if (state.snowAmount < 0.4) {
    ctx.globalAlpha = 0.85;
    const pads = [[-82, 22, 11], [-64, 34, 8], [76, -30, 10], [92, -16, 7.5]];
    for (const lp of pads) {
      ctx.fillStyle = '#386336';
      ctx.beginPath(); ctx.arc(lp[0], lp[1], lp[2], 0.25, Math.PI * 1.9); ctx.lineTo(lp[0], lp[1]); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

function drawTree(ctx, n, x, y, sunAngle) {
  const s = n.scale;
  const sway = Math.sin(state.time * (state.weather === 'blizzard' ? 4.2 : 1.7) + n.swayOffset) * (state.weather === 'blizzard' ? 5.5 : 2.5);
  const shake = n.shakeTimer > 0 ? Math.sin(state.time * 55) * 4 : 0;

  if (n.depleted) {
    // Detailed felled stump
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(3, 5, 16 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5c4028';
    ctx.beginPath(); ctx.ellipse(0, 2, 13 * s, 8 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a06d';
    ctx.beginPath(); ctx.ellipse(0, -2, 11 * s, 6.5 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8f673c'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(0, -2, 6 * s, 3.5 * s, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(x + shake, y);

  // Dynamic ground shadow
  ctx.fillStyle = 'rgba(8, 12, 18, 0.34)';
  ctx.beginPath();
  ctx.ellipse(sunAngle * 22 * s + 6, 8, 38 * s, 17 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trunk with root flare
  const trunkColor = n.species === 'birch' ? '#d8d2c5' : n.species === 'pine' ? '#4a3323' : '#573b27';
  const trunkDark = n.species === 'birch' ? '#9e978b' : '#332116';
  ctx.fillStyle = trunkColor;
  ctx.beginPath();
  ctx.moveTo(-10 * s, 6);
  ctx.quadraticCurveTo(-6 * s, -14 * s, -5 * s + sway * 0.25, -42 * s);
  ctx.lineTo(5 * s + sway * 0.25, -42 * s);
  ctx.quadraticCurveTo(6 * s, -14 * s, 11 * s, 6);
  ctx.closePath();
  ctx.fill();
  // Bark shadow side
  ctx.fillStyle = trunkDark;
  ctx.beginPath();
  ctx.moveTo(2 * s, 6);
  ctx.quadraticCurveTo(4 * s, -14 * s, 3 * s + sway * 0.25, -42 * s);
  ctx.lineTo(5 * s + sway * 0.25, -42 * s);
  ctx.quadraticCurveTo(6 * s, -14 * s, 11 * s, 6);
  ctx.closePath();
  ctx.fill();

  // Canopy by species
  const snow = state.snowAmount;
  if (n.species === 'pine') {
    const tiers = [
      { y: -26, w: 38, h: 32, c: '#1f3f36' },
      { y: -48, w: 31, h: 30, c: '#264d41' },
      { y: -68, w: 22, h: 28, c: '#2f5e4d' }
    ];
    for (const t of tiers) {
      ctx.fillStyle = t.c;
      ctx.beginPath();
      ctx.moveTo(sway * 0.7, (t.y - t.h) * s);
      ctx.lineTo((-t.w) * s + sway * 0.4, t.y * s);
      ctx.lineTo((t.w) * s + sway * 0.4, t.y * s);
      ctx.closePath();
      ctx.fill();
      // Snow cap on pine boughs
      if (snow > 0.08) {
        ctx.fillStyle = `rgba(232, 244, 252, ${snow * 0.9})`;
        ctx.beginPath();
        ctx.moveTo(sway * 0.7, (t.y - t.h) * s);
        ctx.lineTo((-t.w * 0.65) * s + sway * 0.5, (t.y - t.h * 0.32) * s);
        ctx.lineTo((t.w * 0.65) * s + sway * 0.5, (t.y - t.h * 0.32) * s);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else {
    // Painterly autumn foliage clusters (Maple / Oak / Birch)
    const palettes = {
      maple: ['#8a2b1c', '#b83e22', '#d96827', '#ed9b3b'],
      oak: ['#5a3b1f', '#8c5425', '#b8762c', '#d9a13b'],
      birch: ['#6e6325', '#9e8b2c', '#c9b23a', '#e6cf57']
    };
    const pal = palettes[n.species] || palettes.maple;
    const blobs = [
      { ox: -18, oy: -50, r: 22, c: pal[0] },
      { ox: 18, oy: -48, r: 21, c: pal[0] },
      { ox: -10, oy: -62, r: 24, c: pal[1] },
      { ox: 12, oy: -60, r: 22, c: pal[2] },
      { ox: 0, oy: -72, r: 21, c: pal[3] }
    ];
    // Subtle branches peeking under foliage
    ctx.strokeStyle = trunkDark; ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.moveTo(sway * 0.25, -36 * s); ctx.lineTo(-14 * s + sway * 0.6, -48 * s);
    ctx.moveTo(sway * 0.25, -38 * s); ctx.lineTo(14 * s + sway * 0.6, -46 * s);
    ctx.stroke();
    for (const b of blobs) {
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.arc((b.ox * s) + sway, b.oy * s, b.r * s, 0, Math.PI * 2);
      ctx.fill();
      // Soft dappled sunlit top-left highlight
      ctx.fillStyle = 'rgba(255, 236, 186, 0.12)';
      ctx.beginPath();
      ctx.arc((b.ox - 4) * s + sway, (b.oy - 5) * s, b.r * 0.55 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    if (snow > 0.08) {
      ctx.fillStyle = `rgba(236, 245, 252, ${snow * 0.85})`;
      ctx.beginPath();
      ctx.arc(sway - 6 * s, -73 * s, 16 * s, Math.PI * 1.05, Math.PI * 1.95);
      ctx.arc(sway + 10 * s, -65 * s, 15 * s, Math.PI * 1.05, Math.PI * 1.95);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawRock(ctx, n, x, y) {
  if (n.depleted) return;
  const s = n.scale;
  const shake = n.shakeTimer > 0 ? Math.sin(state.time * 60) * 3 : 0;
  ctx.save();
  ctx.translate(x + shake, y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(4, 6, 24 * s, 12 * s, 0, 0, Math.PI * 2); ctx.fill();
  // Base boulder
  ctx.fillStyle = '#5e666e';
  ctx.beginPath();
  ctx.moveTo(-22 * s, 4); ctx.lineTo(-17 * s, -14 * s); ctx.lineTo(-2 * s, -22 * s);
  ctx.lineTo(16 * s, -15 * s); ctx.lineTo(22 * s, 3); ctx.lineTo(6 * s, 9 * s); ctx.lineTo(-14 * s, 8 * s);
  ctx.closePath(); ctx.fill();
  // Highlight facet
  ctx.fillStyle = '#858f99';
  ctx.beginPath();
  ctx.moveTo(-17 * s, -14 * s); ctx.lineTo(-2 * s, -22 * s); ctx.lineTo(10 * s, -10 * s); ctx.lineTo(-8 * s, -5 * s);
  ctx.closePath(); ctx.fill();
  // Moss or snow cap
  ctx.fillStyle = state.snowAmount > 0.25 ? `rgba(235,245,252,${0.4 + state.snowAmount * 0.6})` : '#546b38';
  ctx.beginPath();
  ctx.ellipse(-4 * s, -14 * s, 10 * s, 5 * s, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBerryBush(ctx, n, x, y) {
  const s = n.scale;
  const shake = n.shakeTimer > 0 ? Math.sin(state.time * 55) * 3 : 0;
  ctx.save();
  ctx.translate(x + shake, y);
  ctx.fillStyle = 'rgba(0,0,0,0.26)';
  ctx.beginPath(); ctx.ellipse(2, 5, 19 * s, 10 * s, 0, 0, Math.PI * 2); ctx.fill();
  const cols = ['#2a4526', '#3a5d32', '#4c733d'];
  const puffs = [[-9, -4, 11], [9, -3, 10], [0, -10, 12]];
  puffs.forEach((pf, i) => {
    ctx.fillStyle = cols[i];
    ctx.beginPath(); ctx.arc(pf[0] * s, pf[1] * s, pf[2] * s, 0, Math.PI * 2); ctx.fill();
  });
  if (!n.depleted) {
    ctx.fillStyle = '#e03647';
    const berries = [[-8, -7], [-2, -13], [6, -9], [10, -2], [-4, -1], [3, -4]];
    for (const b of berries) {
      ctx.beginPath(); ctx.arc(b[0] * s, b[1] * s, 2.7 * s, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (state.snowAmount > 0.2) {
    ctx.fillStyle = `rgba(236,245,252,${state.snowAmount * 0.78})`;
    ctx.beginPath(); ctx.ellipse(0, -13 * s, 10 * s, 4.5 * s, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawFiberReed(ctx, n, x, y) {
  if (n.depleted) return;
  const s = n.scale;
  const sway = Math.sin(state.time * 2.6 + n.swayOffset) * 4;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 2.4;
  for (let i = -3; i <= 3; i++) {
    ctx.strokeStyle = i % 2 === 0 ? '#a89c4a' : '#73853c';
    ctx.beginPath();
    ctx.moveTo(i * 3.2 * s, 4);
    ctx.quadraticCurveTo(i * 5 * s + sway * 0.5, -10 * s, i * 6 * s + sway, (-18 - Math.abs(i) * 1.2) * s);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStructure(ctx, st, x, y, ghost = false, valid = true) {
  ctx.save();
  ctx.translate(x, y);
  if (ghost) ctx.globalAlpha = 0.62;

  if (st.type === 'campfire') {
    // Stone ring
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath(); ctx.ellipse(0, 4, 24, 14, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.fillStyle = i % 2 === 0 ? '#6e757d' : '#555c63';
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * 17, Math.sin(a) * 10, 6.5, 4.5, a, 0, Math.PI * 2); ctx.fill();
    }
    // Crossed logs
    ctx.strokeStyle = '#5c3a21'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-11, -3); ctx.lineTo(11, 5); ctx.moveTo(11, -3); ctx.lineTo(-11, 5); ctx.stroke();

    if (st.lit && !ghost) {
      const fScale = 0.45 + (st.fuel / 100) * 0.72;
      const flick = Math.sin(state.time * 16 + x) * 2.5;
      // Outer crimson-orange flame
      ctx.fillStyle = '#e8521a';
      ctx.beginPath();
      ctx.moveTo(-11 * fScale, 2);
      ctx.quadraticCurveTo(-13 * fScale, -16 * fScale, flick, -32 * fScale);
      ctx.quadraticCurveTo(13 * fScale, -16 * fScale, 11 * fScale, 2);
      ctx.closePath(); ctx.fill();
      // Mid amber flame
      ctx.fillStyle = '#ff9c2a';
      ctx.beginPath();
      ctx.moveTo(-7 * fScale, 2);
      ctx.quadraticCurveTo(-8 * fScale, -12 * fScale, -flick * 0.6, -24 * fScale);
      ctx.quadraticCurveTo(8 * fScale, -12 * fScale, 7 * fScale, 2);
      ctx.closePath(); ctx.fill();
      // Bright gold core
      ctx.fillStyle = '#fff0a6';
      ctx.beginPath();
      ctx.ellipse(0, -5 * fScale, 4.5 * fScale, 8 * fScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (st.type === 'wall') {
    const horiz = Math.abs(Math.cos(st.rot || 0)) > 0.5;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(2, 6, horiz ? 26 : 12, horiz ? 10 : 22, 0, 0, Math.PI * 2); ctx.fill();
    const count = horiz ? 5 : 3;
    for (let i = 0; i < count; i++) {
      const ox = horiz ? -18 + i * 9 : 0;
      const oy = horiz ? 0 : -14 + i * 11;
      ctx.fillStyle = st.hitFlash > 0 ? '#ffffff' : (i % 2 === 0 ? '#785130' : '#634124');
      ctx.fillRect(ox - 4.5, oy - 24, 9, 28);
      // Sharpened stake tip
      ctx.beginPath();
      ctx.moveTo(ox - 4.5, oy - 24); ctx.lineTo(ox, oy - 31); ctx.lineTo(ox + 4.5, oy - 24);
      ctx.closePath(); ctx.fill();
    }
    // Cross lashing bar
    ctx.fillStyle = '#4a2f19';
    if (horiz) ctx.fillRect(-22, -13, 44, 5);
    else ctx.fillRect(-6, -22, 12, 26);
    if (state.snowAmount > 0.25 && !ghost) {
      ctx.fillStyle = `rgba(235,244,252,${state.snowAmount * 0.85})`;
      ctx.fillRect(horiz ? -20 : -5, -26, horiz ? 40 : 10, 4);
    }
  } else if (st.type === 'shelter') {
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath(); ctx.ellipse(4, 10, 42, 20, 0, 0, Math.PI * 2); ctx.fill();
    // Timber support poles
    ctx.fillStyle = '#5c3c22';
    ctx.fillRect(-30, -24, 7, 34);
    ctx.fillRect(23, -24, 7, 34);
    // Dark interior shadow
    ctx.fillStyle = '#231b15';
    ctx.beginPath();
    ctx.moveTo(-26, 8); ctx.lineTo(-26, -22); ctx.lineTo(26, -22); ctx.lineTo(26, 8);
    ctx.closePath(); ctx.fill();
    // Sloped thatched / pine-bough A-frame roof
    ctx.fillStyle = st.hitFlash > 0 ? '#ffffff' : '#6d5033';
    ctx.beginPath();
    ctx.moveTo(-38, -14); ctx.lineTo(0, -48); ctx.lineTo(38, -14);
    ctx.lineTo(30, -8); ctx.lineTo(0, -36); ctx.lineTo(-30, -8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#553d26';
    ctx.beginPath();
    ctx.moveTo(-34, -14); ctx.lineTo(0, -44); ctx.lineTo(34, -14);
    ctx.closePath(); ctx.fill();
    // Ridge beam
    ctx.fillStyle = '#8f6741';
    ctx.fillRect(-4, -48, 8, 8);
    if (state.snowAmount > 0.2 && !ghost) {
      ctx.fillStyle = `rgba(236,245,252,${state.snowAmount * 0.88})`;
      ctx.beginPath();
      ctx.moveTo(-36, -15); ctx.lineTo(0, -48); ctx.lineTo(36, -15);
      ctx.lineTo(26, -14); ctx.lineTo(0, -37); ctx.lineTo(-26, -14);
      ctx.closePath(); ctx.fill();
    }
  } else if (st.type === 'trap') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(0, 3, 18, 10, 0, 0, Math.PI * 2); ctx.fill();
    const spikes = [[-10, 2, -14, -12], [0, 4, 0, -15], [10, 2, 14, -12], [-5, -2, -8, -14], [5, -2, 8, -14]];
    ctx.strokeStyle = st.uses > 0 ? '#b88b58' : '#574838';
    ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    for (const sp of spikes) {
      ctx.beginPath(); ctx.moveTo(sp[0], sp[1]); ctx.lineTo(sp[2], sp[3]); ctx.stroke();
    }
    // Red-tinted sharp tips if armed
    if (st.uses > 0) {
      ctx.fillStyle = '#e8d9be';
      for (const sp of spikes) {
        ctx.beginPath(); ctx.arc(sp[2], sp[3], 1.8, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (st.type === 'beacon') {
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath(); ctx.ellipse(0, 8, 36, 18, 0, 0, Math.PI * 2); ctx.fill();
    // Stone plinth
    ctx.fillStyle = '#677078';
    ctx.beginPath(); ctx.ellipse(0, 4, 28, 14, 0, 0, Math.PI * 2); ctx.fill();
    // Timber signal crib tower
    ctx.strokeStyle = '#754e2c'; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-18, 2); ctx.lineTo(-10, -48);
    ctx.moveTo(18, 2); ctx.lineTo(10, -48);
    ctx.moveTo(-16, -16); ctx.lineTo(16, -16);
    ctx.moveTo(-13, -32); ctx.lineTo(13, -32);
    ctx.stroke();
    // Signal brazier basket
    ctx.fillStyle = '#3d2a1b';
    ctx.beginPath(); ctx.ellipse(0, -48, 16, 8, 0, 0, Math.PI * 2); ctx.fill();

    if (state.beaconLit && !ghost) {
      const flick = Math.sin(state.time * 20) * 4;
      // Massive golden rescue pillar
      const beam = ctx.createLinearGradient(0, -48, 0, -280);
      beam.addColorStop(0, 'rgba(255, 224, 128, 0.85)');
      beam.addColorStop(0.5, 'rgba(255, 148, 48, 0.35)');
      beam.addColorStop(1, 'rgba(255, 190, 90, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-18, -48); ctx.lineTo(-34 + flick, -280); ctx.lineTo(34 + flick, -280); ctx.lineTo(18, -48);
      ctx.closePath(); ctx.fill();

      // Roaring flames
      ctx.fillStyle = '#ff6b1a';
      ctx.beginPath();
      ctx.moveTo(-15, -46); ctx.quadraticCurveTo(-20, -76, flick, -108); ctx.quadraticCurveTo(20, -76, 15, -46);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe580';
      ctx.beginPath();
      ctx.moveTo(-9, -46); ctx.quadraticCurveTo(-10, -68, -flick * 0.5, -86); ctx.quadraticCurveTo(10, -68, 9, -46);
      ctx.closePath(); ctx.fill();
    }
  }

  // Ghost validity tint ring
  if (ghost) {
    ctx.strokeStyle = valid ? '#6ee88a' : '#f26457';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.arc(0, 0, st.radius + 8, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  } else if (st.hp < st.maxHp) {
    // Durability bar when damaged
    const bw = 34, pct = clamp(st.hp / st.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(-bw / 2, -44, bw, 5);
    ctx.fillStyle = pct > 0.5 ? '#88d66c' : pct > 0.25 ? '#f2b84b' : '#e85d52';
    ctx.fillRect(-bw / 2 + 1, -43, (bw - 2) * pct, 3);
  }
  ctx.restore();
}

function drawSurvivor(ctx, x, y) {
  const p = state.player;
  const moving = Math.hypot(p.vx, p.vy) > 12;
  const bob = moving ? Math.abs(Math.sin(p.walkPhase)) * 3.5 : Math.sin(state.time * 2.5) * 0.8;
  const shiver = p.warmth < 25 ? Math.sin(state.time * 42) * 1.4 : 0;
  const dir = p.facingDir;

  ctx.save();
  ctx.translate(x + shiver, y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath(); ctx.ellipse(0, 7, 14, 7, 0, 0, Math.PI * 2); ctx.fill();

  // Legs
  const stride = moving ? Math.sin(p.walkPhase) * 5 : 0;
  ctx.strokeStyle = '#2a2726'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -4); ctx.lineTo(-4 - stride * 0.6, 6);
  ctx.moveTo(4, -4); ctx.lineTo(4 + stride * 0.6, 6);
  ctx.stroke();

  // Backpack (behind body)
  ctx.fillStyle = '#5c4128';
  ctx.fillRect(dir > 0 ? -13 : 5, -24 - bob, 8, 15);

  // Weathered ochre parka / cloak
  ctx.fillStyle = p.hurtTimer > 0.28 ? '#ff857a' : '#b87638';
  ctx.beginPath();
  ctx.moveTo(-10, -4 - bob);
  ctx.lineTo(-8, -24 - bob);
  ctx.lineTo(8, -24 - bob);
  ctx.lineTo(10, -4 - bob);
  ctx.closePath(); ctx.fill();
  // Fur trim hem
  ctx.fillStyle = '#dfd3be';
  ctx.fillRect(-10, -6 - bob, 20, 3);

  // Fluttering burgundy scarf
  const scarfWave = Math.sin(state.time * 8) * 3;
  ctx.strokeStyle = '#9e2a2b'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -22 - bob);
  ctx.quadraticCurveTo(-dir * 10, -20 - bob + scarfWave, -dir * 16, -15 - bob + scarfWave * 1.3);
  ctx.stroke();

  // Head & fur-lined hood
  ctx.fillStyle = '#f0cba8';
  ctx.beginPath(); ctx.arc(dir * 1.5, -29 - bob, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a3525';
  ctx.beginPath(); ctx.arc(0, -31 - bob, 8.2, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
  // Eyes
  ctx.fillStyle = '#1e1a18';
  ctx.beginPath(); ctx.arc(dir * 4, -29 - bob, 1.3, 0, Math.PI * 2); ctx.fill();

  // Held Spear/Axe tool
  ctx.save();
  ctx.translate(dir * 6, -14 - bob);
  let toolAng = dir > 0 ? -0.35 : Math.PI + 0.35;
  if (p.attackTimer > 0) {
    const prog = 1 - p.attackTimer / 0.22;
    toolAng = p.attackAngle - 1.0 + prog * 2.1;
  } else if (p.gatherTimer > 0) {
    const prog = 1 - p.gatherTimer / 0.25;
    toolAng = p.facing - 0.8 + Math.sin(prog * Math.PI) * 1.4;
  }
  ctx.rotate(toolAng);
  ctx.strokeStyle = '#6b472a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(24, 0); ctx.stroke();
  // Iron spearhead/axe blade
  ctx.fillStyle = '#c8d2dc';
  ctx.beginPath(); ctx.moveTo(22, -4); ctx.lineTo(31, 0); ctx.lineTo(22, 4); ctx.closePath(); ctx.fill();
  ctx.restore();

  // Attack crescent slash smear
  if (p.attackTimer > 0) {
    const alpha = p.attackTimer / 0.22;
    ctx.strokeStyle = `rgba(255, 232, 178, ${alpha * 0.88})`;
    ctx.lineWidth = 6 * alpha;
    ctx.beginPath();
    ctx.arc(0, -14, ATTACK_RANGE * 0.68, p.attackAngle - 0.85, p.attackAngle + 0.85);
    ctx.stroke();
  }

  ctx.restore();
}

function drawWolf(ctx, w, x, y) {
  const dir = Math.cos(w.facing) >= 0 ? 1 : -1;
  const crouch = w.state === 'telegraph' ? 4 : 0;
  const run = Math.sin(w.stride) * 6;
  const sc = w.alpha ? 1.24 : 1.0;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * sc, sc);

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(0, 7, 19, 7.5, 0, 0, Math.PI * 2); ctx.fill();

  const furMain = w.hitFlash > 0 ? '#ffffff' : (w.alpha ? '#4b5869' : '#3a3e47');
  const furLight = w.hitFlash > 0 ? '#ffffff' : (w.alpha ? '#889bb0' : '#636873');

  // Animated legs
  ctx.strokeStyle = furMain; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -2 + crouch); ctx.lineTo(-12 - run, 7);
  ctx.moveTo(-5, -2 + crouch); ctx.lineTo(-6 + run * 0.7, 7);
  ctx.moveTo(8, -2 + crouch); ctx.lineTo(10 + run, 7);
  ctx.moveTo(12, -2 + crouch); ctx.lineTo(13 - run * 0.7, 7);
  ctx.stroke();

  // Bushy tail
  ctx.strokeStyle = furMain; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-14, -7 + crouch);
  ctx.quadraticCurveTo(-24, -12 + Math.sin(state.time * 7 + w.stride) * 3, -27, -5);
  ctx.stroke();

  // Torso
  ctx.fillStyle = furMain;
  ctx.beginPath(); ctx.ellipse(0, -8 + crouch, 16, 8.5, 0, 0, Math.PI * 2); ctx.fill();
  // Shoulder ruff
  ctx.fillStyle = furLight;
  ctx.beginPath(); ctx.ellipse(9, -10 + crouch, 7, 6.5, -0.2, 0, Math.PI * 2); ctx.fill();

  // Head & Snout
  ctx.fillStyle = furMain;
  ctx.beginPath(); ctx.ellipse(17, -13 + crouch, 7.5, 5.5, 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(21, -14 + crouch); ctx.lineTo(28, -11 + crouch); ctx.lineTo(21, -9 + crouch); ctx.closePath(); ctx.fill();
  // Pointed ears
  ctx.beginPath();
  ctx.moveTo(13, -17 + crouch); ctx.lineTo(15, -24 + crouch); ctx.lineTo(18, -17 + crouch);
  ctx.closePath(); ctx.fill();

  // Glowing eye
  ctx.fillStyle = w.state === 'telegraph' ? '#ff3b30' : (w.alpha ? '#7ce8ff' : '#ffb833');
  ctx.beginPath(); ctx.arc(19.5, -14 + crouch, 2.0, 0, Math.PI * 2); ctx.fill();

  // Telegraph warning glint
  if (w.state === 'telegraph') {
    ctx.strokeStyle = '#ff594d'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(19.5, -14 + crouch, 7 + Math.sin(state.time * 40) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();

  // Wolf HP bar if damaged
  if (w.hp < w.maxHp) {
    const bw = 30, pct = clamp(w.hp / w.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(x - bw / 2, y - 34 * sc, bw, 4);
    ctx.fillStyle = '#e85d52';
    ctx.fillRect(x - bw / 2 + 1, y - 33 * sc, (bw - 2) * pct, 2);
  }
}

function renderLighting(camX, camY, light) {
  lightCtx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
  lightCtx.globalCompositeOperation = 'source-over';
  lightCtx.fillStyle = `rgba(${light.r}, ${light.g}, ${light.b}, ${light.darkness})`;
  lightCtx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Punch warm light pools out of darkness
  lightCtx.globalCompositeOperation = 'destination-out';
  const punchLight = (wx, wy, rad, strength = 1) => {
    const sx = wx - camX, sy = wy - camY;
    if (sx < -rad || sx > LOGICAL_W + rad || sy < -rad || sy > LOGICAL_H + rad) return;
    const g = lightCtx.createRadialGradient(sx, sy, rad * 0.06, sx, sy, rad);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(0.42, `rgba(0,0,0,${strength * 0.72})`);
    g.addColorStop(0.75, `rgba(0,0,0,${strength * 0.28})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lightCtx.fillStyle = g;
    lightCtx.beginPath(); lightCtx.arc(sx, sy, rad, 0, Math.PI * 2); lightCtx.fill();
  };

  // Subtle personal lantern aura around survivor so player is always readable
  punchLight(state.player.x, state.player.y - 12, 125, 0.72);

  // Campfires & Beacon light pools
  for (const st of state.structures) {
    if (st.type === 'campfire' && st.lit) {
      const flick = Math.sin(state.time * 13 + st.x) * 10;
      const rad = 165 + (st.fuel / 100) * 135 + flick;
      punchLight(st.x, st.y - 10, rad, 0.98);
    } else if (st.type === 'beacon' && state.beaconLit) {
      const flick = Math.sin(state.time * 17) * 16;
      punchLight(st.x, st.y - 40, 390 + flick, 1.0);
    }
  }

  // Composite darkness layer onto main canvas
  ctx.save();
  ctx.drawImage(lightCanvas, 0, 0);

  // Additive warm orange firelight glow
  ctx.globalCompositeOperation = 'screen';
  for (const st of state.structures) {
    if (st.type === 'campfire' && st.lit) {
      const sx = st.x - camX, sy = st.y - 10 - camY;
      const rad = 150 + (st.fuel / 100) * 110 + Math.sin(state.time * 14 + st.x) * 8;
      const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, rad);
      g.addColorStop(0, 'rgba(255, 165, 66, 0.34)');
      g.addColorStop(0.5, 'rgba(235, 108, 32, 0.14)');
      g.addColorStop(1, 'rgba(235, 108, 32, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, rad, 0, Math.PI * 2); ctx.fill();
    } else if (st.type === 'beacon' && state.beaconLit) {
      const sx = st.x - camX, sy = st.y - 45 - camY;
      const rad = 360 + Math.sin(state.time * 16) * 14;
      const g = ctx.createRadialGradient(sx, sy, 12, sx, sy, rad);
      g.addColorStop(0, 'rgba(255, 224, 128, 0.45)');
      g.addColorStop(0.5, 'rgba(255, 140, 42, 0.18)');
      g.addColorStop(1, 'rgba(255, 140, 42, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, rad, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  // Glowing wolf eyes piercing through the night darkness!
  if (light.darkness > 0.45) {
    ctx.save();
    for (const w of state.wolves) {
      const sx = w.x - camX, sy = w.y - 14 - camY;
      if (sx < -20 || sx > LOGICAL_W + 20 || sy < -20 || sy > LOGICAL_H + 20) continue;
      const dir = Math.cos(w.facing) >= 0 ? 1 : -1;
      ctx.fillStyle = w.alpha ? '#7ce8ff' : '#ffaa33';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(sx + dir * 16, sy, 2.3, 0, Math.PI * 2);
      ctx.arc(sx + dir * 21, sy + 0.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function renderWeatherAndAtmosphere(camX, camY) {
  // Drifting autumn leaves on Day 1
  if (state.weather === 'clear') {
    for (const lf of state.ambientLeaves) {
      const sx = lf.x - camX, sy = lf.y - camY;
      if (sx < -10 || sx > LOGICAL_W + 10 || sy < -10 || sy > LOGICAL_H + 10) continue;
      ctx.save();
      ctx.translate(sx, sy); ctx.rotate(lf.rot);
      ctx.fillStyle = lf.color; ctx.globalAlpha = 0.72;
      ctx.beginPath(); ctx.ellipse(0, 0, lf.size, lf.size * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  // Storm rain + lightning flash
  if (state.weather === 'storm') {
    ctx.strokeStyle = 'rgba(182, 212, 240, 0.44)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const rd of state.rainDrops) {
      ctx.moveTo(rd.x, rd.y);
      ctx.lineTo(rd.x - rd.len * 0.28, rd.y + rd.len);
    }
    ctx.stroke();
    if (state.lightningAlpha > 0.02) {
      ctx.fillStyle = `rgba(218, 236, 255, ${state.lightningAlpha * 0.48})`;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }
  }
  // Blizzard snow + wind streaks + frost vignette
  if (state.weather === 'blizzard') {
    ctx.fillStyle = 'rgba(236, 246, 255, 0.82)';
    for (const sf of state.snowFlakes) {
      ctx.beginPath(); ctx.arc(sf.x, sf.y, sf.r, 0, Math.PI * 2); ctx.fill();
    }
    // Blowing mist streaks
    ctx.strokeStyle = 'rgba(210, 232, 250, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const y = ((i * 97 + state.time * 40) % LOGICAL_H);
      const x = LOGICAL_W - ((state.time * 420 + i * 210) % (LOGICAL_W + 300));
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 170, y + 22); ctx.stroke();
    }
  }

  // Subtle drifting woodland mist at dusk/night
  if (state.phase !== 'day' && state.weather !== 'blizzard') {
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const mx = ((i * 270 + state.time * (12 + i * 2)) % (LOGICAL_W + 320)) - 160;
      const my = 120 + i * 105 + Math.sin(state.time * 0.4 + i) * 18;
      const mg = ctx.createRadialGradient(mx, my, 10, mx, my, 180);
      mg.addColorStop(0, 'rgba(170, 198, 224, 0.085)');
      mg.addColorStop(1, 'rgba(170, 198, 224, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.ellipse(mx, my, 180, 48, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Cold frost vignette when warmth is low
  const coldPct = clamp((45 - state.player.warmth) / 45, 0, 1);
  if (coldPct > 0.02 || state.weather === 'blizzard') {
    const a = Math.max(coldPct * 0.46, state.weather === 'blizzard' ? 0.16 : 0);
    const vg = ctx.createRadialGradient(LOGICAL_W / 2, LOGICAL_H / 2, LOGICAL_H * 0.36, LOGICAL_W / 2, LOGICAL_H / 2, LOGICAL_W * 0.62);
    vg.addColorStop(0, 'rgba(140, 195, 240, 0)');
    vg.addColorStop(1, `rgba(130, 196, 245, ${a})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  }
  // Hurt red vignette
  if (state.player.hurtTimer > 0) {
    const a = (state.player.hurtTimer / 0.45) * 0.38;
    const vg = ctx.createRadialGradient(LOGICAL_W / 2, LOGICAL_H / 2, LOGICAL_H * 0.3, LOGICAL_W / 2, LOGICAL_H / 2, LOGICAL_W * 0.6);
    vg.addColorStop(0, 'rgba(220, 40, 30, 0)');
    vg.addColorStop(1, `rgba(215, 38, 28, ${a})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  }
  // Golden dawn wash on victory
  if (screenMode === 'victory') {
    const dg = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
    dg.addColorStop(0, 'rgba(255, 212, 128, 0.32)');
    dg.addColorStop(1, 'rgba(255, 168, 76, 0.08)');
    ctx.fillStyle = dg;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  }
}

// ============================================================
// HUD RENDERING (Minimalist, Game-Native, Clickable Hotbar)
// ============================================================
const hudButtons = [];

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function getCurrentObjective() {
  const hasFire = state.structures.some(st => st.type === 'campfire' && st.lit);
  const hasShelter = state.structures.some(st => st.type === 'shelter');
  const hasBeacon = state.structures.some(st => st.type === 'beacon');
  if (state.beaconLit) return 'Defend the clearing until Golden Dawn!';
  if (state.day === 1) {
    if (!hasFire) return 'Gather Wood & Stone to build a Campfire [1]';
    return state.phase === 'night' ? 'Survive the first night near the fire' : 'Stockpile Wood, Berries & Fiber before nightfall';
  }
  if (state.day === 2) {
    if (!hasShelter) return 'Build a Shelter [3] to protect fire from rain';
    return 'Fortify camp with Walls [2] & Traps [4] and survive the storm';
  }
  if (!hasBeacon) return 'Build the Rescue Beacon [5] (10W · 8S · 6F)';
  return 'Approach the Rescue Beacon and press [E] to ignite it!';
}

function renderHUD() {
  hudButtons.length = 0;
  const p = state.player;
  ctx.save();
  ctx.font = '600 13px system-ui, -apple-system, sans-serif';

  // --- TOP LEFT: SURVIVAL BARS (Health, Hunger, Warmth) ---
  const panelX = 18, panelY = 16, panelW = 226, panelH = 98;
  drawRoundedRect(ctx, panelX, panelY, panelW, panelH, 8);
  ctx.fillStyle = 'rgba(13, 17, 23, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 172, 102, 0.32)';
  ctx.lineWidth = 1.2; ctx.stroke();

  const bars = [
    { label: 'HEALTH', val: p.hp, max: p.maxHp, col: '#df564b', icon: '♥', warn: p.hp < 30 },
    { label: 'HUNGER', val: p.hunger, max: p.maxHunger, col: '#d99a3c', icon: '✦', warn: p.hunger < 25 },
    { label: 'WARMTH', val: p.warmth, max: p.maxWarmth, col: '#e8762e', icon: '☀', warn: p.warmth < 28 }
  ];
  bars.forEach((b, i) => {
    const by = panelY + 14 + i * 27;
    ctx.fillStyle = b.warn && Math.sin(state.time * 10) > 0 ? '#ff6b6b' : '#e6d8be';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText(`${b.icon} ${b.label}`, panelX + 12, by + 10);
    // Bar track
    const bx = panelX + 86, bw = 126, bh = 11;
    drawRoundedRect(ctx, bx, by + 1, bw, bh, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
    drawRoundedRect(ctx, bx, by + 1, Math.max(0, bw * (b.val / b.max)), bh, 4);
    ctx.fillStyle = b.col; ctx.fill();
    // Value text
    ctx.fillStyle = '#fff5e6';
    ctx.font = '700 9.5px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(Math.ceil(b.val), bx + bw - 4, by + 9.5);
    ctx.textAlign = 'left';
  });

  // --- TOP CENTER: DAY, TIME, WEATHER, OBJECTIVE ---
  const cx = LOGICAL_W / 2;
  drawRoundedRect(ctx, cx - 220, 16, 440, 66, 8);
  ctx.fillStyle = 'rgba(13, 17, 23, 0.78)'; ctx.fill();
  ctx.strokeStyle = 'rgba(232, 172, 102, 0.32)'; ctx.lineWidth = 1.2; ctx.stroke();

  const phaseLbl = state.phase === 'day' ? 'DAYLIGHT' : state.phase === 'dusk' ? 'DUSK' : 'NIGHT';
  const weatherLbl = state.weather === 'clear' ? 'AUTUMN CLEAR' : state.weather === 'storm' ? 'HEAVY STORM' : 'BLIZZARD';
  const secLeft = state.phase === 'day'
    ? Math.ceil(DAY_DURATION - state.dayTime)
    : state.phase === 'dusk'
      ? Math.ceil(DAY_DURATION + DUSK_DURATION - state.dayTime)
      : Math.ceil(FULL_DAY - state.dayTime);
  const timeTxt = state.phase === 'night' ? `Dawn in ${secLeft}s` : `Nightfall in ${secLeft}s`;

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6cfa0';
  ctx.font = '700 13px Georgia, serif';
  ctx.fillText(`DAY ${state.day}  ·  ${phaseLbl}  ·  ${timeTxt}  ·  ${weatherLbl}`, cx, 36);

  // Day progress bar
  const pbW = 360, pbX = cx - pbW / 2, pbY = 44;
  drawRoundedRect(ctx, pbX, pbY, pbW, 6, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
  // Day/Night split markers
  ctx.fillStyle = 'rgba(240, 176, 84, 0.55)';
  ctx.fillRect(pbX, pbY, pbW * (DAY_DURATION / FULL_DAY), 6);
  ctx.fillStyle = 'rgba(72, 114, 186, 0.65)';
  ctx.fillRect(pbX + pbW * ((DAY_DURATION + DUSK_DURATION) / FULL_DAY), pbY, pbW * (NIGHT_DURATION / FULL_DAY), 6);
  // Needle
  const nx = pbX + pbW * clamp(state.dayTime / FULL_DAY, 0, 1);
  ctx.fillStyle = '#fff5db';
  ctx.beginPath(); ctx.arc(nx, pbY + 3, 4.5, 0, Math.PI * 2); ctx.fill();

  // Objective line
  ctx.fillStyle = '#d8ccb6';
  ctx.font = '600 11.5px system-ui, sans-serif';
  ctx.fillText(`Objective: ${getCurrentObjective()}`, cx, 69);
  ctx.textAlign = 'left';

  // --- TOP RIGHT: MUTE & PAUSE BUTTONS ---
  const topBtns = [
    { id: 'mute', label: sfx.muted ? '🔇' : '🔊', x: LOGICAL_W - 102, y: 16, w: 38, h: 34 },
    { id: 'pause', label: '❚❚', x: LOGICAL_W - 56, y: 16, w: 38, h: 34 }
  ];
  for (const tb of topBtns) {
    drawRoundedRect(ctx, tb.x, tb.y, tb.w, tb.h, 7);
    ctx.fillStyle = 'rgba(13, 17, 23, 0.78)'; ctx.fill();
    ctx.strokeStyle = 'rgba(232, 172, 102, 0.34)'; ctx.stroke();
    ctx.fillStyle = '#f2e4cc'; ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText(tb.label, tb.x + tb.w / 2, tb.y + 22);
    hudButtons.push(tb);
  }
  ctx.textAlign = 'left';

  // --- BOTTOM CENTER: INVENTORY + BUILD HOTBAR ---
  const barW = 684, barH = 74, barX = cx - barW / 2, barY = LOGICAL_H - barH - 14;
  drawRoundedRect(ctx, barX, barY, barW, barH, 10);
  ctx.fillStyle = 'rgba(13, 17, 23, 0.82)'; ctx.fill();
  ctx.strokeStyle = 'rgba(232, 172, 102, 0.34)'; ctx.lineWidth = 1.2; ctx.stroke();

  // Inventory strip on left side of hotbar
  const invItems = [
    { lbl: 'Wood', val: p.inv.wood, col: '#c98a4b' },
    { lbl: 'Stone', val: p.inv.stone, col: '#9aa7b2' },
    { lbl: 'Berries', val: p.inv.berries, col: '#e85865', hint: '[Q]' },
    { lbl: 'Fiber', val: p.inv.fiber, col: '#b8b056' }
  ];
  invItems.forEach((it, idx) => {
    const ix = barX + 12 + idx * 54, iy = barY + 11;
    drawRoundedRect(ctx, ix, iy, 48, 52, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill();
    ctx.fillStyle = it.col;
    ctx.beginPath(); ctx.arc(ix + 24, iy + 15, 6, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3de'; ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(it.val, ix + 24, iy + 36);
    ctx.fillStyle = '#aba08d'; ctx.font = '600 9px system-ui, sans-serif';
    ctx.fillText(it.lbl, ix + 24, iy + 47);
    if (it.lbl === 'Berries') {
      hudButtons.push({ id: 'eat', x: ix, y: iy, w: 48, h: 52 });
    }
  });

  // Divider line
  ctx.strokeStyle = 'rgba(232, 172, 102, 0.25)';
  ctx.beginPath(); ctx.moveTo(barX + 234, barY + 12); ctx.lineTo(barX + 234, barY + barH - 12); ctx.stroke();

  // 5 Structure Build Slots
  STRUCTURE_LIST.forEach((st, idx) => {
    const sx = barX + 246 + idx * 86, sy = barY + 9, sw = 80, sh = 56;
    const active = state.buildMode === st.id;
    const afford = hasResources(st.cost);
    drawRoundedRect(ctx, sx, sy, sw, sh, 6);
    ctx.fillStyle = active ? 'rgba(230, 128, 42, 0.34)' : 'rgba(255,255,255,0.045)';
    ctx.fill();
    ctx.strokeStyle = active ? '#f5b35c' : (afford ? 'rgba(232,172,102,0.3)' : 'rgba(255,255,255,0.08)');
    ctx.lineWidth = active ? 1.8 : 1; ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0a854'; ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillText(st.key, sx + 6, sy + 13);

    ctx.textAlign = 'center';
    ctx.fillStyle = afford ? '#f5e8d0' : '#7b7468';
    ctx.font = '700 10.5px system-ui, sans-serif';
    ctx.fillText(st.name.replace('Wooden ', '').replace('Rescue ', ''), sx + sw / 2, sy + 29);

    const costParts = [];
    if (st.cost.wood) costParts.push(`${st.cost.wood}W`);
    if (st.cost.stone) costParts.push(`${st.cost.stone}S`);
    if (st.cost.fiber) costParts.push(`${st.cost.fiber}F`);
    ctx.fillStyle = afford ? '#cbb999' : '#735a55';
    ctx.font = '600 9.5px system-ui, sans-serif';
    ctx.fillText(costParts.join(' '), sx + sw / 2, sy + 46);

    hudButtons.push({ id: 'build_' + st.id, x: sx, y: sy, w: sw, h: sh });
  });
  ctx.textAlign = 'left';

  // --- CONTEXTUAL INTERACTION PROMPT ABOVE TARGET ---
  if (!state.buildMode) {
    const inter = getNearestInteractable();
    if (inter) {
      const ix = inter.obj.x - (state.camera.x - LOGICAL_W / 2);
      const iy = inter.obj.y - (state.camera.y - LOGICAL_H / 2) - 48;
      ctx.font = '600 12px system-ui, sans-serif';
      const tw = ctx.measureText(inter.label).width + 20;
      drawRoundedRect(ctx, ix - tw / 2, iy - 14, tw, 24, 6);
      ctx.fillStyle = 'rgba(14, 18, 24, 0.88)'; ctx.fill();
      ctx.strokeStyle = 'rgba(240, 174, 92, 0.65)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = '#ffebc7'; ctx.textAlign = 'center';
      ctx.fillText(inter.label, ix, iy + 2);
      ctx.textAlign = 'left';
    }
  } else {
    // Build mode instruction pill
    const def = STRUCTURES[state.buildMode];
    const msg = `Placing ${def.name}: Left-Click Place · ${def.rotatable ? 'R Rotate · ' : ''}Right-Click / Esc Cancel`;
    ctx.font = '600 12px system-ui, sans-serif';
    const tw = ctx.measureText(msg).width + 24;
    drawRoundedRect(ctx, cx - tw / 2, barY - 34, tw, 26, 6);
    ctx.fillStyle = 'rgba(18, 22, 28, 0.88)'; ctx.fill();
    ctx.strokeStyle = '#f0a854'; ctx.stroke();
    ctx.fillStyle = '#ffe5b8'; ctx.textAlign = 'center';
    ctx.fillText(msg, cx, barY - 17);
    ctx.textAlign = 'left';
  }

  // --- TOAST FEEDBACK ---
  if (state.toast.timer > 0) {
    const a = clamp(state.toast.timer, 0, 1);
    ctx.globalAlpha = a;
    ctx.font = '600 13px system-ui, sans-serif';
    const tw = ctx.measureText(state.toast.text).width + 26;
    drawRoundedRect(ctx, cx - tw / 2, 92, tw, 28, 6);
    ctx.fillStyle = 'rgba(15, 19, 25, 0.88)'; ctx.fill();
    ctx.strokeStyle = 'rgba(232,172,102,0.4)'; ctx.stroke();
    ctx.fillStyle = state.toast.color; ctx.textAlign = 'center';
    ctx.fillText(state.toast.text, cx, 110);
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }

  // --- DAY / EVENT CINEMATIC BANNER ---
  if (state.banner.timer > 0) {
    const a = Math.min(1, state.banner.timer, (4.8 - state.banner.timer) * 2.5 + 0.2);
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10, 13, 18, 0.68)';
    ctx.fillRect(0, 145, LOGICAL_W, 74);
    ctx.fillStyle = '#f8dcb0';
    ctx.font = '700 26px Georgia, serif';
    ctx.fillText(state.banner.text, cx, 180);
    if (state.banner.sub) {
      ctx.fillStyle = '#d4c6ae';
      ctx.font = '500 13.5px system-ui, sans-serif';
      ctx.fillText(state.banner.sub, cx, 204);
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }

  ctx.restore();
}

// ============================================================
// MAIN RENDER FUNCTION
// ============================================================
function render() {
  const shakeX = state.camera.shake > 0 ? rand(-state.camera.shake, state.camera.shake) : 0;
  const shakeY = state.camera.shake > 0 ? rand(-state.camera.shake, state.camera.shake) : 0;
  const camX = Math.round(state.camera.x - LOGICAL_W / 2 + shakeX);
  const camY = Math.round(state.camera.y - LOGICAL_H / 2 + shakeY);
  const light = getAmbientLighting();

  // 1. Ground terrain (Autumn + progressive Day 3 Winter Snow blend)
  ctx.drawImage(autumnGround, camX, camY, LOGICAL_W, LOGICAL_H, 0, 0, LOGICAL_W, LOGICAL_H);
  if (state.snowAmount > 0.01) {
    ctx.save();
    ctx.globalAlpha = state.snowAmount;
    ctx.drawImage(winterGround, camX, camY, LOGICAL_W, LOGICAL_H, 0, 0, LOGICAL_W, LOGICAL_H);
    ctx.restore();
  }

  // 2. Animated Pond
  drawPond(ctx, camX, camY, light);

  // 3. Build range ring & Ghost placement preview (under entities)
  if (screenMode === 'playing' && state.buildMode) {
    const px = state.player.x - camX, py = state.player.y - camY;
    ctx.save();
    ctx.strokeStyle = 'rgba(240, 185, 102, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(px, py, BUILD_RANGE, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    const snapped = getSnappedBuildPos(state.buildMode, mouse.worldX, mouse.worldY, state.buildRot);
    const check = canPlaceStructure(state.buildMode, snapped.x, snapped.y);
    drawStructure(ctx, {
      type: state.buildMode, rot: state.buildRot, radius: STRUCTURES[state.buildMode].radius,
      hp: 100, maxHp: 100, uses: 3, lit: false
    }, snapped.x - camX, snapped.y - camY, true, check.ok);
  }

  // 4. Collect Y-sorted drawable entities
  const drawables = [];
  for (const n of state.nodes) {
    const sx = n.x - camX, sy = n.y - camY;
    if (sx < -120 || sx > LOGICAL_W + 120 || sy < -120 || sy > LOGICAL_H + 140) continue;
    drawables.push({ y: n.y, draw: () => {
      if (n.type === 'tree') drawTree(ctx, n, sx, sy, light.sunAngle);
      else if (n.type === 'rock') drawRock(ctx, n, sx, sy);
      else if (n.type === 'berry') drawBerryBush(ctx, n, sx, sy);
      else drawFiberReed(ctx, n, sx, sy);
    }});
  }
  for (const st of state.structures) {
    const sx = st.x - camX, sy = st.y - camY;
    if (sx < -120 || sx > LOGICAL_W + 120 || sy < -160 || sy > LOGICAL_H + 120) continue;
    drawables.push({ y: st.y, draw: () => drawStructure(ctx, st, sx, sy, false, true) });
  }
  for (const w of state.wolves) {
    const sx = w.x - camX, sy = w.y - camY;
    if (sx < -60 || sx > LOGICAL_W + 60 || sy < -60 || sy > LOGICAL_H + 60) continue;
    drawables.push({ y: w.y, draw: () => drawWolf(ctx, w, sx, sy) });
  }
  if (screenMode !== 'title') {
    drawables.push({ y: state.player.y, draw: () => drawSurvivor(ctx, state.player.x - camX, state.player.y - camY) });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // 5. World Particles
  for (const pt of state.particles) {
    const sx = pt.x - camX, sy = pt.y - camY;
    const a = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    if (pt.glow) { ctx.shadowColor = pt.color; ctx.shadowBlur = 8; }
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(sx, sy, pt.size, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 6. Dynamic Lighting & Shadows
  renderLighting(camX, camY, light);

  // 7. Weather & Atmosphere
  renderWeatherAndAtmosphere(camX, camY);

  // 8. Floating Combat/Resource Text
  ctx.save();
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const ft of state.floatingTexts) {
    const a = clamp(ft.life / ft.maxLife, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#090c10';
    ctx.fillText(ft.text, ft.x - camX + 1, ft.y - camY + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x - camX, ft.y - camY);
  }
  ctx.restore();

  // 9. Game-Native HUD
  if (screenMode === 'playing' || screenMode === 'paused') {
    renderHUD();
  }
}

// ============================================================
// UI OVERLAY FLOW & SCREENS
// ============================================================
const el = (id) => document.getElementById(id);

function hideAllOverlays() {
  ['titleOverlay', 'howToOverlay', 'audioOverlay', 'pauseOverlay', 'victoryOverlay', 'defeatOverlay']
    .forEach(id => el(id).classList.add('hidden'));
}

function formatTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function buildStatsHtml() {
  const st = state.stats;
  const cells = [
    { v: formatTime(st.survivalTime), l: 'Survival Time' },
    { v: st.resourcesGathered, l: 'Resources' },
    { v: st.structuresBuilt, l: 'Structures' },
    { v: st.wolvesRepelled, l: 'Wolves Repelled' },
    { v: Math.round(st.damageTaken), l: 'Damage Taken' },
    { v: `Day ${Math.min(3, state.day)}`, l: 'Reached' }
  ];
  return cells.map(c => `<div class="stat-cell"><div class="stat-val">${c.v}</div><div class="stat-lbl">${c.l}</div></div>`).join('');
}

function showTitleScreen() {
  screenMode = 'title';
  state = createInitialState(20261201);
  // Stage a warm atmospheric dusk campfire in the clearing for the live title backdrop
  state.dayTime = DAY_DURATION + DUSK_DURATION * 0.92;
  state.phase = 'dusk';
  state.camera.x = CENTER_X;
  state.camera.y = CENTER_Y + 42;
  state.structures.push({
    id: 'title_fire', type: 'campfire', x: CENTER_X + 18, y: CENTER_Y + 12,
    rot: 0, radius: 24, solid: true, hp: 110, maxHp: 110, fuel: 96, uses: 0, lit: true, hitFlash: 0
  });
  state.structures.push({
    id: 'title_shelter', type: 'shelter', x: CENTER_X - 78, y: CENTER_Y - 16,
    rot: 0, radius: 34, solid: true, hp: 180, maxHp: 180, fuel: 0, uses: 0, lit: false, hitFlash: 0
  });
  state.wolves.push(
    { x: CENTER_X - 285, y: CENTER_Y + 70, vx: 0, vy: 0, facing: -0.2, radius: 17, hp: 60, maxHp: 60, alpha: false, speed: 0, state: 'stalk', stateTimer: 9, circleDir: 1, stride: 0, hitFlash: 0, knockTimer: 0, slowTimer: 0, lungeDx: 1, lungeDy: 0, attackHitDone: false, wallAttackCd: 0, dead: false },
    { x: CENTER_X + 295, y: CENTER_Y - 35, vx: 0, vy: 0, facing: 2.9, radius: 17, hp: 60, maxHp: 60, alpha: false, speed: 0, state: 'stalk', stateTimer: 9, circleDir: -1, stride: 0, hitFlash: 0, knockTimer: 0, slowTimer: 0, lungeDx: -1, lungeDy: 0, attackHitDone: false, wallAttackCd: 0, dead: false }
  );
  hideAllOverlays();
  el('titleOverlay').classList.remove('hidden');
}

function startNewGame(seed = 20261201) {
  sfx.init();
  state = createInitialState(seed);
  screenMode = 'playing';
  hideAllOverlays();
}

function pauseGame() {
  if (screenMode !== 'playing') return;
  screenMode = 'paused';
  hideAllOverlays();
  el('pauseOverlay').classList.remove('hidden');
}

function resumeGame() {
  if (screenMode !== 'paused') return;
  screenMode = 'playing';
  hideAllOverlays();
}

function triggerVictory() {
  screenMode = 'victory';
  state.weather = 'clear';
  state.wolves = [];
  sfx.dawnVictory();
  hideAllOverlays();
  el('victoryStats').innerHTML = buildStatsHtml();
  el('victoryOverlay').classList.remove('hidden');
}

function triggerDefeat() {
  screenMode = 'defeat';
  hideAllOverlays();
  el('defeatCause').textContent = state.causeOfDeath || 'Succumbed to the wilderness.';
  el('defeatStats').innerHTML = buildStatsHtml();
  el('defeatOverlay').classList.remove('hidden');
}

// Button listeners
el('btnStart').addEventListener('click', () => startNewGame());
el('btnHowTo').addEventListener('click', () => { modalReturnTo = 'title'; hideAllOverlays(); el('howToOverlay').classList.remove('hidden'); });
el('btnAudio').addEventListener('click', () => { sfx.init(); modalReturnTo = 'title'; hideAllOverlays(); el('audioOverlay').classList.remove('hidden'); });
el('btnCloseHowTo').addEventListener('click', () => {
  hideAllOverlays();
  el(modalReturnTo === 'paused' ? 'pauseOverlay' : 'titleOverlay').classList.remove('hidden');
});
el('btnCloseAudio').addEventListener('click', () => {
  hideAllOverlays();
  el(modalReturnTo === 'paused' ? 'pauseOverlay' : 'titleOverlay').classList.remove('hidden');
});
el('volSlider').addEventListener('input', (e) => {
  sfx.init();
  sfx.setVolume(Number(e.target.value) / 100);
});
el('btnToggleMute').addEventListener('click', () => {
  sfx.init();
  sfx.setMuted(!sfx.muted);
  el('btnToggleMute').textContent = sfx.muted ? 'Sound: OFF' : 'Sound: ON';
});
el('btnResume').addEventListener('click', resumeGame);
el('btnPauseHowTo').addEventListener('click', () => { modalReturnTo = 'paused'; hideAllOverlays(); el('howToOverlay').classList.remove('hidden'); });
el('btnPauseAudio').addEventListener('click', () => { modalReturnTo = 'paused'; hideAllOverlays(); el('audioOverlay').classList.remove('hidden'); });
el('btnPauseRestart').addEventListener('click', () => startNewGame());
el('btnPauseTitle').addEventListener('click', showTitleScreen);
el('btnVictoryRestart').addEventListener('click', () => startNewGame());
el('btnVictoryTitle').addEventListener('click', showTitleScreen);
el('btnDefeatRestart').addEventListener('click', () => startNewGame());
el('btnDefeatTitle').addEventListener('click', showTitleScreen);

// ============================================================
// INPUT HANDLING (Keyboard & Mouse)
// ============================================================
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;

  if (e.code === 'KeyM') {
    sfx.init();
    sfx.setMuted(!sfx.muted);
    el('btnToggleMute').textContent = sfx.muted ? 'Sound: OFF' : 'Sound: ON';
    if (screenMode === 'playing') showToast(sfx.muted ? 'Audio Muted' : 'Audio Unmuted');
    return;
  }

  if (screenMode === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) {
    resumeGame(); return;
  }
  if (screenMode !== 'playing') return;

  if (e.code === 'Escape') {
    if (state.buildMode) { state.buildMode = null; showToast('Build cancelled.'); }
    else pauseGame();
  } else if (e.code === 'KeyP') {
    pauseGame();
  } else if (e.code === 'KeyE') {
    doInteract();
  } else if (e.code === 'KeyQ') {
    doEat();
  } else if (e.code === 'Space') {
    if (!state.buildMode) doAttack();
  } else if (e.code === 'KeyB') {
    state.buildMode = state.buildMode ? null : 'campfire';
  } else if (e.code === 'KeyR') {
    if (state.buildMode) {
      state.buildRot = state.buildRot === 0 ? Math.PI / 2 : 0;
      showToast('Rotated structure.');
    }
  } else if (e.code === 'KeyF') {
    doRepair();
  } else if (e.code === 'KeyX') {
    doDemolish();
  } else if (e.code === 'Digit1') { state.buildMode = state.buildMode === 'campfire' ? null : 'campfire'; }
  else if (e.code === 'Digit2') { state.buildMode = state.buildMode === 'wall' ? null : 'wall'; }
  else if (e.code === 'Digit3') { state.buildMode = state.buildMode === 'shelter' ? null : 'shelter'; }
  else if (e.code === 'Digit4') { state.buildMode = state.buildMode === 'trap' ? null : 'trap'; }
  else if (e.code === 'Digit5') { state.buildMode = state.buildMode === 'beacon' ? null : 'beacon'; }
});

window.addEventListener('keyup', (e) => { keys[e.code] = false; });

function getCanvasCoords(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (LOGICAL_W / rect.width),
    y: (evt.clientY - rect.top) * (LOGICAL_H / rect.height)
  };
}

canvas.addEventListener('mousemove', (e) => {
  const pt = getCanvasCoords(e);
  mouse.x = pt.x; mouse.y = pt.y;
  if (state) {
    mouse.worldX = mouse.x + state.camera.x - LOGICAL_W / 2;
    mouse.worldY = mouse.y + state.camera.y - LOGICAL_H / 2;
  }
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (screenMode === 'playing' && state.buildMode) {
    state.buildMode = null;
    showToast('Build cancelled.');
  }
});

canvas.addEventListener('mousedown', (e) => {
  sfx.init();
  if (screenMode !== 'playing') return;
  if (e.button === 2) { state.buildMode = null; return; }
  const pt = getCanvasCoords(e);
  mouse.x = pt.x; mouse.y = pt.y;
  mouse.worldX = mouse.x + state.camera.x - LOGICAL_W / 2;
  mouse.worldY = mouse.y + state.camera.y - LOGICAL_H / 2;

  // Check HUD buttons first
  for (const b of hudButtons) {
    if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
      if (b.id === 'mute') {
        sfx.setMuted(!sfx.muted);
        el('btnToggleMute').textContent = sfx.muted ? 'Sound: OFF' : 'Sound: ON';
      } else if (b.id === 'pause') {
        pauseGame();
      } else if (b.id === 'eat') {
        doEat();
      } else if (b.id.startsWith('build_')) {
        const sid = b.id.slice(6);
        state.buildMode = state.buildMode === sid ? null : sid;
      }
      return;
    }
  }

  if (state.buildMode) {
    placeStructure(state.buildMode, mouse.worldX, mouse.worldY);
  } else {
    doAttack();
  }
});

// ============================================================
// DETERMINISTIC SHOT / TEST STAGING (?shot=...&seed=...)
// ============================================================
function applyShotStaging() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot') || window.__INITIAL_SHOT;
  if (!shot) return false;
  const seed = parseInt(params.get('seed') || '20261201', 10) || 20261201;

  if (shot === 'title') {
    showTitleScreen();
    render();
    window.__shotReady = true;
    return true;
  }

  startNewGame(seed);
  state.banner.timer = 0;

  if (shot === 'autumn') {
    // 1. AUTUMN EXPLORATION — Bright daytime woodland, survivor chopping autumn maple
    state.day = 1; state.dayTime = 24; state.phase = 'day'; state.weather = 'clear';
    state.player.x = CENTER_X - 138; state.player.y = CENTER_Y - 82;
    state.player.facing = -2.5; state.player.facingDir = -1;
    state.player.gatherTimer = 0.14;
    state.player.inv = { wood: 5, stone: 3, berries: 4, fiber: 2 };
    state.camera.x = state.player.x + 80; state.camera.y = state.player.y + 30;
    spawnParticles(CENTER_X - 185, CENTER_Y - 120, 12, { color: ['#c98a4b', '#d97b29', '#e6ad3a'], minSpd: 20, maxSpd: 70 });
    addFloatingText(CENTER_X - 185, CENTER_Y - 130, '+3 Wood', '#f7d894');
  } else if (shot === 'camp') {
    // 2. THE FIRST CAMP — Warm amber sunset, developed campsite with campfire, shelter, walls
    state.day = 1; state.dayTime = DAY_DURATION + 3.5; state.phase = 'dusk'; state.weather = 'clear';
    state.player.x = CENTER_X + 46; state.player.y = CENTER_Y + 34;
    state.player.facing = -2.6; state.player.facingDir = -1;
    state.player.inv = { wood: 8, stone: 5, berries: 5, fiber: 4 };
    state.structures.push(
      { id: 'c1', type: 'campfire', x: CENTER_X, y: CENTER_Y + 8, rot: 0, radius: 24, solid: true, hp: 110, maxHp: 110, fuel: 92, uses: 0, lit: true, hitFlash: 0 },
      { id: 'c2', type: 'shelter', x: CENTER_X - 78, y: CENTER_Y - 38, rot: 0, radius: 34, solid: true, hp: 180, maxHp: 180, fuel: 0, uses: 0, lit: false, hitFlash: 0 },
      { id: 'c3', type: 'wall', x: CENTER_X - 46, y: CENTER_Y + 76, rot: 0, radius: 22, solid: true, hp: 120, maxHp: 120, fuel: 0, uses: 0, lit: false, hitFlash: 0 },
      { id: 'c4', type: 'wall', x: CENTER_X, y: CENTER_Y + 76, rot: 0, radius: 22, solid: true, hp: 120, maxHp: 120, fuel: 0, uses: 0, lit: false, hitFlash: 0 },
      { id: 'c5', type: 'trap', x: CENTER_X + 74, y: CENTER_Y + 62, rot: 0, radius: 20, solid: false, hp: 75, maxHp: 75, fuel: 0, uses: 3, lit: false, hitFlash: 0 }
    );
    state.camera.x = CENTER_X; state.camera.y = CENTER_Y + 12;
  } else if (shot === 'storm') {
    // 3. THE STORM — Heavy rain, lightning glow, fortified camp surrounded by stalking/attacking wolves
    state.day = 2; state.dayTime = DAY_DURATION + DUSK_DURATION + 14; state.phase = 'night'; state.weather = 'storm';
    state.lightningAlpha = 0.32;
    state.player.x = CENTER_X + 24; state.player.y = CENTER_Y + 18;
    state.player.hp = 84; state.player.hunger = 76; state.player.warmth = 88;
    state.player.attackTimer = 0.12; state.player.attackAngle = 0.2; state.player.facingDir = 1;
    state.player.inv = { wood: 9, stone: 6, berries: 3, fiber: 5 };
    state.structures.push(
      { id: 's1', type: 'campfire', x: CENTER_X - 18, y: CENTER_Y + 6, rot: 0, radius: 24, solid: true, hp: 110, maxHp: 110, fuel: 78, uses: 0, lit: true, hitFlash: 0 },
      { id: 's2', type: 'shelter', x: CENTER_X - 92, y: CENTER_Y - 36, rot: 0, radius: 34, solid: true, hp: 180, maxHp: 180, fuel: 0, uses: 0, lit: false, hitFlash: 0 },
      { id: 's3', type: 'wall', x: CENTER_X - 58, y: CENTER_Y + 74, rot: 0, radius: 22, solid: true, hp: 96, maxHp: 120, fuel: 0, uses: 0, lit: false, hitFlash: 0 },
      { id: 's4', type: 'wall', x: CENTER_X - 12, y: CENTER_Y + 74, rot: 0, radius: 22, solid: true, hp: 120, maxHp: 120, fuel: 0, uses: 0, lit: false, hitFlash: 0 },
      { id: 's5', type: 'wall', x: CENTER_X + 34, y: CENTER_Y + 74, rot: 0, radius: 22, solid: true, hp: 120, maxHp: 120, fuel: 0, uses: 0, lit: false, hitFlash: 0 },
      { id: 's6', type: 'trap', x: CENTER_X + 94, y: CENTER_Y + 42, rot: 0, radius: 20, solid: false, hp: 75, maxHp: 75, fuel: 0, uses: 2, lit: false, hitFlash: 0 },
      { id: 's7', type: 'trap', x: CENTER_X - 110, y: CENTER_Y + 58, rot: 0, radius: 20, solid: false, hp: 75, maxHp: 75, fuel: 0, uses: 3, lit: false, hitFlash: 0 }
    );
    state.wolves.push(
      { x: CENTER_X + 106, y: CENTER_Y + 14, vx: 0, vy: 0, facing: Math.PI, radius: 17, hp: 48, maxHp: 72, alpha: false, speed: 148, state: 'telegraph', stateTimer: 0.3, circleDir: 1, stride: 1.2, hitFlash: 0, knockTimer: 0, slowTimer: 0, lungeDx: -1, lungeDy: 0, attackHitDone: false, wallAttackCd: 0, dead: false },
      { x: CENTER_X - 142, y: CENTER_Y + 95, vx: 0, vy: 0, facing: -0.4, radius: 17, hp: 72, maxHp: 72, alpha: false, speed: 148, state: 'stalk', stateTimer: 2, circleDir: -1, stride: 2.4, hitFlash: 0, knockTimer: 0, slowTimer: 0, lungeDx: 1, lungeDy: 0, attackHitDone: false, wallAttackCd: 0, dead: false },
      { x: CENTER_X + 68, y: CENTER_Y - 122, vx: 0, vy: 0, facing: 2.1, radius: 17, hp: 72, maxHp: 72, alpha: false, speed: 148, state: 'circle', stateTimer: 2, circleDir: 1, stride: 3.1, hitFlash: 0, knockTimer: 0, slowTimer: 0, lungeDx: 0, lungeDy: 1, attackHitDone: false, wallAttackCd: 0, dead: false }
    );
    state.camera.x = CENTER_X; state.camera.y = CENTER_Y + 10;
  } else if (shot === 'longnight') {
    // 4. THE LONG NIGHT — Snow-covered wilderness, blizzard, fortified camp, roaring Rescue Beacon & Frost Alpha!
    state.day = 3; state.dayTime = DAY_DURATION + DUSK_DURATION + 22; state.phase = 'night'; state.weather = 'blizzard';
    state.snowAmount = 0.96; state.beaconLit = true;
    state.player.x = CENTER_X + 16; state.player.y = CENTER_Y + 38;
    state.player.hp = 68; state.player.hunger = 54; state.player.warmth = 62;
    state.player.facing = 0.1; state.player.facingDir = 1;
    state.player.inv = { wood: 4, stone: 2, berries: 2, fiber: 3 };
    state.structures.push(
      { id: 'l1', type: 'campfire', x: CENTER_X - 42, y: CENTER_Y + 28, rot: 0, radius: 24, solid: true, hp: 110, maxHp: 110, fuel: 74, uses: 0, lit: true, hitFlash: 0 },
      { id: 'l2', type: 'shelter', x: CENTER_X - 112, y: CENTER_Y - 20, rot: 0, radius: 34, solid: true, hp: 162, maxHp: 180, fuel: 0, uses: 0, lit: false, hitFlash: 0 },
      { id: 'l3', type: 'beacon', x: CENTER_X + 58, y: CENTER_Y - 22, rot: 0, radius: 32, solid: true, hp: 240, maxHp: 240, fuel: 100, uses: 0, lit: true, hitFlash: 0 },
      { id: 'l4', type: 'wall', x: CENTER_X - 68, y: CENTER_Y + 94, rot: 0, radius: 22, solid: true, hp: 85, maxHp: 120, fuel: 0, uses: 0, lit: false, hitFlash: 0 },
      { id: 'l5', type: 'wall', x: CENTER_X - 22, y: CENTER_Y + 94, rot: 0, radius: 22, solid: true, hp: 110, maxHp: 120, fuel: 0, uses: 0, lit: false, hitFlash: 0 },
      { id: 'l6', type: 'wall', x: CENTER_X + 24, y: CENTER_Y + 94, rot: 0, radius: 22, solid: true, hp: 120, maxHp: 120, fuel: 0, uses: 0, lit: false, hitFlash: 0 },
      { id: 'l7', type: 'wall', x: CENTER_X + 70, y: CENTER_Y + 94, rot: 0, radius: 22, solid: true, hp: 120, maxHp: 120, fuel: 0, uses: 0, lit: false, hitFlash: 0 },
      { id: 'l8', type: 'trap', x: CENTER_X + 132, y: CENTER_Y + 46, rot: 0, radius: 20, solid: false, hp: 50, maxHp: 75, fuel: 0, uses: 2, lit: false, hitFlash: 0 }
    );
    state.wolves.push(
      { x: CENTER_X + 168, y: CENTER_Y + 22, vx: 0, vy: 0, facing: Math.PI, radius: 21, hp: 92, maxHp: 115, alpha: true, speed: 158, state: 'telegraph', stateTimer: 0.3, circleDir: 1, stride: 1.5, hitFlash: 0, knockTimer: 0, slowTimer: 0, lungeDx: -1, lungeDy: 0, attackHitDone: false, wallAttackCd: 0, dead: false },
      { x: CENTER_X - 154, y: CENTER_Y + 110, vx: 0, vy: 0, facing: -0.3, radius: 17, hp: 85, maxHp: 85, alpha: false, speed: 156, state: 'chase', stateTimer: 2, circleDir: -1, stride: 2.8, hitFlash: 0, knockTimer: 0, slowTimer: 0, lungeDx: 1, lungeDy: 0, attackHitDone: false, wallAttackCd: 0, dead: false },
      { x: CENTER_X - 38, y: CENTER_Y - 138, vx: 0, vy: 0, facing: 1.4, radius: 17, hp: 85, maxHp: 85, alpha: false, speed: 156, state: 'stalk', stateTimer: 2, circleDir: 1, stride: 0.9, hitFlash: 0, knockTimer: 0, slowTimer: 0, lungeDx: 0, lungeDy: 1, attackHitDone: false, wallAttackCd: 0, dead: false }
    );
    for (let i = 0; i < 24; i++) {
      spawnParticles(CENTER_X + 58 + rand(-18, 18), CENTER_Y - 65 - rand(0, 120), 1, { color: ['#fff2b8', '#ff9e33', '#ff641a'], minSpd: 5, maxSpd: 25, vyBias: -40, minSize: 2, maxSize: 4.5, glow: true });
    }
    state.camera.x = CENTER_X + 6; state.camera.y = CENTER_Y + 6;
  } else if (shot === 'victory') {
    state.day = 4; state.snowAmount = 0.88; state.beaconLit = true;
    state.stats = { survivalTime: 332, resourcesGathered: 74, structuresBuilt: 11, wolvesRepelled: 7, damageTaken: 34 };
    triggerVictory();
  } else if (shot === 'defeat') {
    state.day = 2; state.causeOfDeath = 'Mauled by wolves in the dark.';
    state.stats = { survivalTime: 186, resourcesGathered: 38, structuresBuilt: 5, wolvesRepelled: 2, damageTaken: 100 };
    triggerDefeat();
  }

  render();
  window.__shotReady = true;
  return true;
}

// ============================================================
// MAIN LOOP
// ============================================================
function loop(ts) {
  if (!lastTime) lastTime = ts;
  const dt = Math.min(0.05, (ts - lastTime) / 1000);
  lastTime = ts;

  if (screenMode === 'playing') {
    updateGame(dt);
  } else if (screenMode === 'title') {
    state.time += dt;
    // Animate campfire embers & ambient leaves on title screen
    if (Math.random() < dt * 10) {
      spawnParticles(CENTER_X + rand(-8, 8), CENTER_Y + 22, 1, {
        color: ['#ffdc7a', '#ff7b24', '#ffaa3b'],
        minSpd: 8, maxSpd: 22, vyBias: -44, minSize: 1.8, maxSize: 3.6, minLife: 0.5, maxLife: 1.0, glow: true
      });
    }
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (const lf of state.ambientLeaves) {
      lf.x += lf.vx * dt; lf.y += lf.vy * dt; lf.rot += lf.vrot * dt;
      if (lf.x > WORLD_W) lf.x -= WORLD_W;
      if (lf.y > WORLD_H) lf.y -= WORLD_H;
    }
  }
  render();
  requestAnimationFrame(loop);
}

// Expose safe test hooks for automated verification
window.__emberwood = {
  getState: () => ({
    screenMode, day: state?.day, phase: state?.phase, weather: state?.weather,
    hp: state?.player.hp, hunger: state?.player.hunger, warmth: state?.player.warmth,
    inv: state?.player.inv, structures: state?.structures.length, wolves: state?.wolves.length,
    beaconLit: state?.beaconLit, stats: state?.stats
  }),
  startNewGame, triggerVictory, triggerDefeat
};

window.onload = () => {
  if (!applyShotStaging()) {
    showTitleScreen();
  }
  requestAnimationFrame(loop);
};
