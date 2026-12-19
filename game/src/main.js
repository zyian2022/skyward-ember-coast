// Skyward — Ember Coast Patrol. Game state, flight model, combat, missions
// and input. Steer with mouse or arrows, thread the gold target rings over
// a recognisable coast, shoot rogue drones, mind fuel and hull, choose an
// upgrade after each landing, and bring her home on runway 27 before dusk.

import { clamp, lerp, makeRng, AIRCRAFT, MISSIONS, UPGRADES, SCORE } from './config.js';
import { buildMission, makeRunway, burst, trailPuff } from './world.js';
import { drawScene, project } from './render.js';
import { drawHUD, drawTitle, drawUpgrade, drawEnd, drawPaused } from './hud.js';
import { SoundEngine } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shot = params.get('shot');
const sound = new SoundEngine();

let W = 1280, H = 800;
function resize() {
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const state = {
  mode: 'title', shot, t: 0, dist: 0,
  aircraftIndex: 0, aircraft: AIRCRAFT[0],
  level: 1, phase: 'rings', score: 0, scoreAtMissionStart: 0, best: 0,
  combo: 1, bestCombo: 1, comboTimer: 0,
  ringsGot: 0, ringsNeeded: MISSIONS[0].rings, totalRings: 0, perfectRings: 0,
  dronesDown: 0, shots: 0, hits: 0, timeLeft: MISSIONS[0].time,
  hull: 100, maxHull: 100, fuel: 100, maxFuel: 100,
  missiles: 6, maxMissiles: 6, heat: 0,
  objects: [], runway: null, particles: [], tracers: [], missilesInFlight: [],
  lockId: null, lockTime: 0, lockReady: false,
  message: null, shake: 0, flash: 0, paused: false,
  upgradeChoices: [], lossReason: '',
  mods: { engine: 1, cannon: 1, agility: 1, fuelBurn: 1 },
  player: { x: 0, alt: 340, heading: 270, speed: 380, throttle: 0.62, bank: 0, pitch: 0 },
};
try { state.best = Number(localStorage.getItem('skyward-best') ?? 0) || 0; } catch { state.best = 0; }

let rng = makeRng(seed);
const keys = new Set();
const mouse = { x: 0.5, y: 0.5, down: false, active: false };
let cannonCooldown = 0, warnCooldown = 0, engineWarned = false;

function announce(text) { statusEl.textContent = text; }
function say(text, sub = '', seconds = 2.2) {
  state.message = { text, sub, until: state.t + seconds };
}
function addScore(points, label) {
  const gained = Math.round(points * state.combo);
  state.score += gained;
  if (label) say(label, `+${gained.toLocaleString('en-US')}  ·  COMBO ×${state.combo}`);
  return gained;
}

function resetPlayer() {
  Object.assign(state.player, { x: 0, alt: 340, heading: 270, speed: 380, throttle: 0.62, bank: 0, pitch: 0 });
}

function startMission(level) {
  const mission = MISSIONS[level - 1];
  state.level = level;
  state.phase = 'rings';
  state.ringsGot = 0;
  state.ringsNeeded = mission.rings;
  state.timeLeft = mission.time;
  state.scoreAtMissionStart = state.score;
  state.missiles = state.maxMissiles;
  state.fuel = state.maxFuel;
  state.heat = 0;
  state.lockId = null; state.lockReady = false; state.lockTime = 0;
  state.particles = []; state.tracers = []; state.missilesInFlight = [];
  state.runway = null;
  const built = buildMission(rng, mission, level);
  state.objects = built.objects;
  resetPlayer();
  state.mode = 'playing';
  state.paused = false;
  say(`MISSION ${level}: ${mission.name.toUpperCase()}`,
    `Thread ${mission.rings} rings, then land on runway 27`, 3.2);
  announce(`Mission ${level}, ${mission.name}. Thread ${mission.rings} rings then land.`);
}

function startRun() {
  rng = makeRng(seed + state.aircraftIndex * 101);
  state.aircraft = AIRCRAFT[state.aircraftIndex];
  state.score = 0; state.combo = 1; state.bestCombo = 1;
  state.totalRings = 0; state.perfectRings = 0;
  state.dronesDown = 0; state.shots = 0; state.hits = 0;
  state.maxHull = state.aircraft.armor; state.hull = state.maxHull;
  state.maxFuel = 100; state.fuel = 100;
  state.maxMissiles = state.aircraft.missiles; state.missiles = state.maxMissiles;
  state.mods = { engine: 1, cannon: 1, agility: 1, fuelBurn: 1 };
  state.lossReason = '';
  sound.start();
  startMission(1);
}

function endRun(won, reason = '') {
  state.mode = won ? 'win' : 'loss';
  state.lossReason = reason;
  if (state.score > state.best) {
    state.best = state.score;
    try { localStorage.setItem('skyward-best', String(state.best)); } catch { /* private mode */ }
  }
  if (won) sound.fanfare(); else { sound.explosion(true); sound.sadTrombone(); }
  announce(won ? 'Dusk patrol complete. You win.' : `Mission failed. ${reason}`);
}

function touchdown() {
  const timeBonus = Math.round(state.timeLeft) * SCORE.timeBonus;
  addScore(SCORE.landing + timeBonus, '✓ TOUCHDOWN ON RUNWAY 27');
  state.hull = Math.min(state.maxHull, state.hull + 18);
  if (state.level >= MISSIONS.length) { endRun(true); return; }
  // Offer three distinct upgrades.
  const pool = [...UPGRADES];
  state.upgradeChoices = [];
  for (let i = 0; i < 3; i++) {
    state.upgradeChoices.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  state.mode = 'upgrade';
  sound.fanfare();
  announce('Touchdown. Choose an upgrade with keys 1 to 3.');
}

function applyUpgrade(index) {
  const up = state.upgradeChoices[index];
  if (!up) return;
  if (up.id === 'hull') { state.maxHull += 35; state.hull = Math.min(state.maxHull, state.hull + 35); }
  if (up.id === 'missiles') state.maxMissiles += 4;
  if (up.id === 'engine') { state.mods.engine *= 1.08; state.mods.fuelBurn *= 0.85; }
  if (up.id === 'cannon') state.mods.cannon *= 2;
  if (up.id === 'tank') state.maxFuel *= 1.4;
  if (up.id === 'wings') state.mods.agility *= 1.15;
  sound.pickup();
  startMission(state.level + 1);
}

function damage(amount, why) {
  if (state.mode !== 'playing') return;
  state.hull -= amount;
  state.flash = 1;
  state.shake = Math.max(state.shake, 0.55);
  state.combo = 1;
  sound.hit();
  if (state.hull <= 0) {
    state.hull = 0;
    burst(state.particles, W / 2, H * 0.72, 90, ['#ffb02e', '#ff6a2e', '#3a3a42', '#ffe9a8'], 380, 1.5, 6);
    endRun(false, why || 'Your hull gave out over the Ember Coast.');
  }
}

function explodeDrone(drone) {
  drone.state = 'dead';
  state.dronesDown++;
  const p = project(state, W, H, drone.x, drone.y, Math.max(30, drone.z));
  burst(state.particles, p.sx, p.sy, 46, ['#ffb02e', '#ff6a2e', '#ffe9a8', '#4a4a55'], 320, 1.1, 5);
  sound.explosion(drone.z < 500);
  state.shake = Math.max(state.shake, drone.z < 420 ? 0.4 : 0.15);
  addScore(SCORE.drone, '✦ DRONE DOWN');
  if (state.lockId === drone.id) { state.lockId = null; state.lockReady = false; state.lockTime = 0; }
}

function fireCannon() {
  if (cannonCooldown > 0 || state.heat >= 1) return;
  cannonCooldown = 0.115;
  state.heat = Math.min(1, state.heat + (state.mods.cannon > 1 ? 0.045 : 0.075));
  state.shots++;
  sound.cannon();
  const cx = W / 2, cy = H * 0.46;
  let best = null, bestDist = 105;
  for (const obj of state.objects) {
    if (obj.kind !== 'drone' || obj.state !== 'alive' || obj.z < 40 || obj.z > 1700) continue;
    const p = project(state, W, H, obj.x, obj.y, obj.z);
    const d = Math.hypot(p.sx - cx, p.sy - cy);
    if (d < bestDist) { bestDist = d; best = { obj, p }; }
  }
  const wingY = H * 0.735 + 26;
  const target = best ? best.p : { sx: cx + (Math.random() - 0.5) * 60, sy: cy + (Math.random() - 0.5) * 40 };
  for (const side of [-1, 1]) {
    state.tracers.push({ x1: W / 2 + side * 150, y1: wingY, x2: target.sx, y2: target.sy, life: 0.09, enemy: false });
  }
  if (best) {
    state.hits++;
    best.obj.hp -= state.mods.cannon;
    burst(state.particles, best.p.sx, best.p.sy, 12, ['#ffe9a8', '#ffb02e', '#ffffff'], 220, 0.55, 3.4);
    if (best.obj.hp <= 0) explodeDrone(best.obj);
  }
}

function fireMissile() {
  if (!state.lockReady || state.missiles <= 0) {
    say(state.missiles <= 0 ? 'NO MISSILES LEFT' : 'NO LOCK — CENTRE A DRONE FIRST', '', 1.4);
    sound.warning();
    return;
  }
  const target = state.objects.find(o => o.id === state.lockId && o.state === 'alive');
  if (!target) return;
  state.missiles--;
  state.missilesInFlight.push({
    x: state.player.x + 14, y: state.player.alt - 8, z: 26,
    vx: 0, vy: 0, targetId: target.id, life: 7,
  });
  state.lockReady = false; state.lockTime = 0;
  sound.missile();
  say('➤ MISSILE AWAY', '', 1.2);
}

function updateLock(dt) {
  const cx = W / 2, cy = H * 0.46;
  let best = null, bestDist = 190;
  for (const obj of state.objects) {
    if (obj.kind !== 'drone' || obj.state !== 'alive' || obj.z < 60 || obj.z > 1900) continue;
    const p = project(state, W, H, obj.x, obj.y, obj.z);
    const d = Math.hypot(p.sx - cx, p.sy - cy);
    if (d < bestDist) { bestDist = d; best = obj; }
  }
  if (!best) {
    state.lockId = null; state.lockTime = 0; state.lockReady = false;
    return;
  }
  if (state.lockId !== best.id) { state.lockId = best.id; state.lockTime = 0; state.lockReady = false; }
  const wasReady = state.lockReady;
  state.lockTime += dt;
  state.lockReady = state.lockTime >= 0.7;
  if (state.lockReady && !wasReady) sound.lockBeep(true);
  else if (!state.lockReady && Math.floor(state.lockTime * 6) !== Math.floor((state.lockTime - dt) * 6)) sound.lockBeep(false);
}

function crossObject(obj) {
  const p = state.player;
  if (obj.kind === 'ring' && obj.state === 'open') {
    const dx = obj.x - p.x, dy = obj.y - p.alt;
    const dist = Math.hypot(dx, dy);
    if (dist <= obj.r) {
      obj.state = 'passed';
      state.ringsGot++; state.totalRings++;
      const perfect = dist <= obj.r * 0.34;
      if (perfect) state.perfectRings++;
      state.combo = Math.min(9, state.combo + 1);
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      state.comboTimer = 9;
      state.timeLeft += 3;
      sound.ring(perfect);
      burst(state.particles, W / 2, H * 0.46, perfect ? 42 : 24,
        perfect ? ['#ffd23e', '#ffffff', '#37e0d4'] : ['#37e0d4', '#ffffff'], 300, 0.9, 4);
      addScore(perfect ? SCORE.perfect : SCORE.ring,
        perfect ? '◎ PERFECT RING!' : `◎ RING ${state.ringsGot} / ${state.ringsNeeded}`);
      if (state.ringsGot >= state.ringsNeeded && state.phase === 'rings') {
        state.phase = 'landing';
        state.runway = makeRunway(clamp(p.x * 0.4, -60, 60), 2300);
        say('🛬 RING LINE COMPLETE', 'Slow to under 230 kt, descend, and land on runway 27', 3.4);
        announce('Ring line complete. Land on runway 27: slow, low and centred.');
      }
    } else {
      obj.state = 'missed';
      state.combo = 1;
      say('RING MISSED', 'The gold beacon marks the next one', 1.6);
      sound.warning();
      // A missed ring is re-flown: add a replacement further ahead so the
      // mission stays completable.
      const farthest = Math.max(...state.objects.filter(o => o.kind === 'ring').map(o => o.z), 900);
      state.objects.push({
        id: 100000 + Math.floor(rng() * 89999), kind: 'ring',
        x: clamp(p.x + (rng() - 0.5) * 160, -150, 150),
        y: clamp(p.alt + (rng() - 0.5) * 220, 130, 620),
        z: farthest + 850, r: MISSIONS[state.level - 1].ringR, state: 'open', spin: rng() * 6,
      });
    }
  }
  if (obj.kind === 'pickup' && obj.state === 'waiting') {
    if (Math.hypot(obj.x - p.x, obj.y - p.alt) <= 62) {
      obj.state = 'taken';
      sound.pickup();
      if (obj.pickup === 'fuel') { state.fuel = Math.min(state.maxFuel, state.fuel + state.maxFuel * 0.45); say('⛽ FUEL +45%', '', 1.5); }
      if (obj.pickup === 'repair') { state.hull = Math.min(state.maxHull, state.hull + 30); say('✚ HULL REPAIRED +30', '', 1.5); }
      if (obj.pickup === 'missiles') { state.missiles = Math.min(state.maxMissiles, state.missiles + 3); say('➤ MISSILES +3', '', 1.5); }
      addScore(SCORE.pickup);
    } else obj.state = 'gone';
  }
  if (obj.kind === 'tower' && obj.state === 'standing') {
    if (Math.abs(obj.x - p.x) < 26 && p.alt < obj.h) {
      obj.state = 'hit';
      damage(26, 'You clipped a tower over the coast.');
      say('⚠ TOWER STRIKE!', '', 1.8);
    }
  }
  if (obj.kind === 'drone' && obj.state === 'alive') {
    if (Math.hypot(obj.x - p.x, obj.y - p.alt) < 34) {
      explodeDrone(obj);
      damage(18, 'A drone took you down with it.');
    } else obj.state = 'escaped';
  }
}

function update(dt) {
  state.t += dt;
  state.shake = Math.max(0, state.shake - dt * 1.7);
  state.flash = Math.max(0, state.flash - dt * 2.6);
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vy += pt.gravity * dt;
    pt.vx *= (1 - dt * 1.4);
  }
  state.particles = state.particles.filter(pt => pt.life > 0);
  for (const tr of state.tracers) tr.life -= dt;
  state.tracers = state.tracers.filter(tr => tr.life > 0);

  if (state.mode !== 'playing') {
    // Title / debrief backdrop: gentle forward drift through the coast.
    state.dist += 95 * dt;
    for (const obj of state.objects) {
      obj.z -= 95 * dt;
      if (obj.kind === 'cloud' && obj.z < 20) { obj.z += 3200; obj.x = (rng() - 0.5) * 1500; }
      if (obj.kind === 'ring' && obj.z < 30) obj.z += 2600;
      if (obj.kind === 'drone' && obj.z < 30) obj.z += 2600;
    }
    if (state.runway) { state.runway.z -= 95 * dt; if (state.runway.z < -500) state.runway.z += 3000; }
    sound.updateEngine(0, 0, false);
    return;
  }

  const p = state.player;
  const mission = MISSIONS[state.level - 1];
  // Steering: keys win, mouse otherwise (offset from centre = stick).
  let stickX = 0, stickY = 0;
  if (keys.has('arrowleft') || keys.has('a')) stickX -= 1;
  if (keys.has('arrowright') || keys.has('d')) stickX += 1;
  if (keys.has('arrowup') || keys.has('w')) stickY += 1;
  if (keys.has('arrowdown') || keys.has('s')) stickY -= 1;
  if (stickX === 0 && stickY === 0 && mouse.active) {
    stickX = clamp((mouse.x - 0.5) * 2.6, -1, 1);
    stickY = clamp((0.5 - mouse.y) * 2.6, -1, 1);
    if (Math.abs(stickX) < 0.06) stickX = 0;
    if (Math.abs(stickY) < 0.06) stickY = 0;
  }
  const agility = state.aircraft.agility * state.mods.agility;
  p.bank = lerp(p.bank, stickX * 0.92, 1 - Math.exp(-dt * 4.6 * agility));
  p.pitch = lerp(p.pitch, stickY * 0.85, 1 - Math.exp(-dt * 4.2 * agility));
  if (keys.has('shift')) p.throttle = clamp(p.throttle + dt * 0.55, 0.08, 1);
  if (keys.has('control')) p.throttle = clamp(p.throttle - dt * 0.55, 0.08, 1);

  const engineOut = state.fuel <= 0;
  const maxSpeed = 565 * state.aircraft.speed * state.mods.engine;
  const targetSpeed = engineOut ? 118 : 130 + p.throttle * (maxSpeed - 130) - p.pitch * 46;
  p.speed = lerp(p.speed, targetSpeed, 1 - Math.exp(-dt * 0.85));
  p.x = clamp(p.x + (p.bank * 108 + mission.wind) * dt, -285, 285);
  const sink = p.speed < 165 ? (165 - p.speed) * 0.55 : 0;
  p.alt = clamp(p.alt + (p.pitch * 92 * agility - sink - (engineOut ? 9 : 0)) * dt, 6, 990);
  p.heading = clamp(270 + p.bank * 38 + Math.sin(state.t * 0.4) * 2, 218, 322);

  const closing = p.speed * 0.514 * 1.32; // metres per second, game-scaled
  state.dist += closing * dt;
  state.timeLeft -= dt;
  state.fuel = Math.max(0, state.fuel - dt * (0.55 + p.throttle * 1.15) * state.mods.fuelBurn);
  if (engineOut && !engineWarned) {
    engineWarned = true;
    say('⚠ ENGINE OUT — NO FUEL', 'Glide for a fuel pickup or the runway', 3);
    sound.warning();
  }
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 1;
  }
  cannonCooldown = Math.max(0, cannonCooldown - dt);
  state.heat = Math.max(0, state.heat - dt * 0.5);
  if (keys.has(' ') || mouse.down) fireCannon();
  updateLock(dt);

  for (const obj of state.objects) {
    const before = obj.z;
    obj.z -= closing * dt;
    if (obj.kind === 'cloud' && obj.z < 16) {
      obj.z += 3300; obj.x = (rng() - 0.5) * 1500; obj.y = 240 + rng() * 720;
    }
    if (obj.kind === 'drone' && obj.state === 'alive') {
      obj.x += Math.sin(state.t * 1.6 + obj.phase) * 14 * dt;
      obj.fireAt -= dt;
      if (obj.fireAt <= 0 && obj.z > 220 && obj.z < 1250) {
        obj.fireAt = 2.6 + rng() * 3.4 / mission.drones;
        const from = project(state, W, H, obj.x, obj.y, obj.z);
        const dodging = Math.abs(p.bank) > 0.55;
        const hit = !dodging && rng() < 0.34;
        state.tracers.push({
          x1: from.sx, y1: from.sy,
          x2: W / 2 + (hit ? 0 : (rng() - 0.5) * 340),
          y2: H * 0.72 + (hit ? 0 : (rng() - 0.5) * 190),
          life: 0.16, enemy: true,
        });
        if (hit) damage(6 + state.level, 'Drone fire tore through the airframe.');
      }
    }
    if (before > 0 && obj.z <= 0) crossObject(obj);
  }
  state.objects = state.objects.filter(o => o.z > -260 || o.kind === 'cloud');

  // Missiles home on their locked drone.
  for (const m of state.missilesInFlight) {
    m.life -= dt;
    const target = state.objects.find(o => o.id === m.targetId && o.state === 'alive');
    if (!target) { m.life = Math.min(m.life, 0.4); m.z += 500 * dt; continue; }
    m.z += 620 * dt;
    m.x = lerp(m.x, target.x, 1 - Math.exp(-dt * 3.4));
    m.y = lerp(m.y, target.y, 1 - Math.exp(-dt * 3.4));
    const mp = project(state, W, H, m.x, m.y, Math.max(24, m.z));
    trailPuff(state.particles, mp.sx, mp.sy + 10, 'rgba(240,240,245,0.75)', 6);
    if (m.z >= target.z - 14) {
      m.life = 0;
      explodeDrone(target);
    }
  }
  state.missilesInFlight = state.missilesInFlight.filter(m => m.life > 0);

  // Runway approach and touchdown judgement.
  if (state.runway && state.phase === 'landing') {
    const before = state.runway.z;
    state.runway.z -= closing * dt;
    if (before > 0 && state.runway.z <= 0) {
      const aligned = Math.abs(p.x - state.runway.x) < 34;
      const lowEnough = p.alt < 150;
      const slowEnough = p.speed < 238;
      if (aligned && lowEnough && slowEnough) {
        touchdown();
        return;
      }
      const why = !aligned ? 'You were not centred on runway 27'
        : !lowEnough ? 'Too high over the threshold'
        : 'Too fast — throttle back with Ctrl';
      say('↗ GO AROUND!', `${why}. Circle back and try again (−8s)`, 3.2);
      sound.warning();
      state.timeLeft -= 8;
      state.runway = makeRunway(clamp(p.x * 0.4, -60, 60), 2300);
    }
  }

  // Terrain, clock and other endings.
  if (p.alt <= 10 && state.phase !== 'landing') {
    burst(state.particles, W / 2, H * 0.74, 80, ['#ffb02e', '#ff6a2e', '#3a3a42'], 360, 1.4, 6);
    endRun(false, 'You flew into the Ember Coast hills.');
    return;
  }
  if (p.alt <= 8 && state.phase === 'landing' && (!state.runway || state.runway.z > 240)) {
    endRun(false, 'You touched down in a field, not on runway 27.');
    return;
  }
  if (state.timeLeft <= 0) {
    endRun(false, 'Dusk fell before the mission was done.');
    return;
  }
  warnCooldown -= dt;
  if (warnCooldown <= 0 && (p.alt < 85 || state.fuel / state.maxFuel < 0.18) && state.phase !== 'landing') {
    warnCooldown = 2.4;
    sound.warning();
  }
  sound.updateEngine(p.throttle, p.speed, true);
}

// A hand-arranged golden-hour scene for the title backdrop and the staged
// screenshots: rings ahead, drones, a missile in flight, runway below.
function arrangeScene() {
  rng = makeRng(seed);
  state.level = 3;
  state.phase = 'rings';
  state.ringsGot = 5; state.ringsNeeded = 9;
  state.score = 18450; state.combo = 6; state.bestCombo = 7;
  state.totalRings = 19; state.perfectRings = 7;
  state.dronesDown = 8; state.shots = 64; state.hits = 41;
  state.timeLeft = 64;
  state.maxHull = 100; state.hull = 82;
  state.maxFuel = 100; state.fuel = 64;
  state.maxMissiles = 6; state.missiles = 5; state.heat = 0.34;
  Object.assign(state.player, { x: -14, alt: 348, heading: 271, speed: 486, throttle: 0.86, bank: -0.34, pitch: 0.14 });
  state.dist = 4200;
  state.objects = [
    { id: 1, kind: 'ring', x: -10, y: 384, z: 345, r: 38, state: 'open', spin: 0.6 },
    { id: 2, kind: 'ring', x: 64, y: 438, z: 780, r: 38, state: 'open', spin: 2.1 },
    { id: 3, kind: 'ring', x: -52, y: 330, z: 1330, r: 38, state: 'open', spin: 4.0 },
    { id: 4, kind: 'drone', x: 128, y: 466, z: 545, hp: 2, phase: 1.2, fireAt: 9, state: 'alive' },
    { id: 5, kind: 'drone', x: -150, y: 300, z: 1010, hp: 3, phase: 3.4, fireAt: 9, state: 'alive' },
    { id: 6, kind: 'tower', x: -196, y: 0, z: 980, h: 210, state: 'standing' },
    { id: 7, kind: 'tower', x: 238, y: 0, z: 1560, h: 150, state: 'standing' },
    { id: 8, kind: 'tower', x: 168, y: 0, z: 720, h: 120, state: 'standing' },
    { id: 9, kind: 'pickup', pickup: 'fuel', x: -118, y: 500, z: 860, state: 'waiting', spin: 1 },
    { id: 10, kind: 'pickup', pickup: 'missiles', x: 132, y: 268, z: 1490, state: 'waiting', spin: 3 },
  ];
  for (let i = 0; i < 24; i++) {
    state.objects.push({
      id: 100 + i, kind: 'cloud',
      x: (i % 2 ? 1 : -1) * (430 + rng() * 620), y: 430 + rng() * 560,
      z: 500 + rng() * 2800, size: 90 + rng() * 170, state: 'drift',
    });
  }
  state.runway = makeRunway(88, 980); state.runway.width = 66;
  state.lockId = 4; state.lockReady = true; state.lockTime = 1;
  state.missilesInFlight = [{ x: 62, y: 420, z: 315, vx: 0, vy: 0, targetId: 4, life: 5 }];
  state.tracers = [
    { x1: W / 2 - 150, y1: H * 0.76, x2: W * 0.63, y2: H * 0.27, life: 0.09, enemy: false },
    { x1: W / 2 + 150, y1: H * 0.76, x2: W * 0.63, y2: H * 0.27, life: 0.09, enemy: false },
  ];
  state.particles = [];
  burst(state.particles, W * 0.63, H * 0.27, 34, ['#ffb02e', '#ff6a2e', '#ffe9a8', '#4a4a55'], 250, 1.1, 5);
  for (const pt of state.particles) pt.life = pt.maxLife * (0.45 + Math.random() * 0.5);
  say('◎ PERFECT RING!', '+5,400  ·  COMBO ×6', 99);
}

function stageShot() {
  arrangeScene();
  state.t = 12.4;
  if (shot === 'cover') {
    state.mode = 'playing';
  } else if (shot === 'title') {
    state.mode = 'title';
    state.player.bank = 0.16;
    state.message = null;
    state.best = 24600;
  } else if (shot === 'win') {
    state.mode = 'win';
    state.level = 5; state.score = 27840; state.bestCombo = 9;
    state.totalRings = 45; state.perfectRings = 17; state.dronesDown = 21;
    state.shots = 188; state.hits = 129;
    state.player.bank = 0.1; state.player.pitch = 0.05;
    state.message = null;
  } else if (shot === 'loss') {
    state.mode = 'loss';
    state.level = 4; state.score = 13920;
    state.hull = 0; state.fuel = 22;
    state.player.bank = 0.68; state.player.pitch = -0.42;
    state.player.alt = 176; state.player.speed = 264;
    state.lossReason = 'Drone fire tore through the airframe over Stormwall.';
    state.message = null;
    burst(state.particles, W / 2 + 40, H * 0.7, 46, ['#3a3a42', '#555560', '#ff6a2e'], 170, 1.6, 8);
  }
}

function draw() {
  drawScene(ctx, state, W, H);
  if (state.mode === 'title') drawTitle(ctx, state, W, H);
  else if (state.mode === 'upgrade') { drawHUD(ctx, state, W, H); drawUpgrade(ctx, state, W, H); }
  else if (state.mode === 'win' || state.mode === 'loss') drawEnd(ctx, state, W, H);
  else {
    drawHUD(ctx, state, W, H);
    if (state.paused) drawPaused(ctx, state, W, H);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot && !state.paused) update(dt);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) e.preventDefault();
  keys.add(key === ' ' ? ' ' : key);
  if (key === 'shift') keys.add('shift');
  if (key === 'control') keys.add('control');
  sound.start();
  if (key === 'm') { sound.setMuted(!sound.muted); say(sound.muted ? '🔇 MUTED' : '🔊 SOUND ON', '', 1.2); }
  if (state.mode === 'title') {
    if (key === '1' || key === '2' || key === '3') {
      state.aircraftIndex = Number(key) - 1;
      state.aircraft = AIRCRAFT[state.aircraftIndex];
      sound.lockBeep(true);
    }
    if (key === 'enter') startRun();
  } else if (state.mode === 'upgrade') {
    if (key === '1' || key === '2' || key === '3') applyUpgrade(Number(key) - 1);
  } else if (state.mode === 'win' || state.mode === 'loss') {
    if (key === 'enter') { arrangeScene(); state.mode = 'title'; state.message = null; }
  } else if (state.mode === 'playing') {
    if (key === 'f') fireMissile();
    if (key === 'p' || key === 'escape') state.paused = !state.paused;
    if (key === 'r' && state.paused) {
      state.score = state.scoreAtMissionStart;
      state.hull = state.maxHull;
      startMission(state.level);
    }
  }
});
window.addEventListener('keyup', (e) => {
  const key = e.key.toLowerCase();
  keys.delete(key);
  if (key === 'shift') keys.delete('shift');
  if (key === 'control') keys.delete('control');
});
canvas.addEventListener('mousemove', (e) => {
  mouse.x = e.clientX / W; mouse.y = e.clientY / H; mouse.active = true;
});
canvas.addEventListener('mousedown', (e) => {
  sound.start();
  if (state.mode === 'title') {
    if (e.clientY > H - 280) {
      const idx = clamp(Math.floor(e.clientX / W * 3), 0, 2);
      if (idx === state.aircraftIndex) startRun();
      else { state.aircraftIndex = idx; state.aircraft = AIRCRAFT[idx]; }
    } else startRun();
    return;
  }
  if (state.mode === 'upgrade') {
    applyUpgrade(clamp(Math.floor(e.clientX / W * 3), 0, 2));
    return;
  }
  if (state.mode === 'win' || state.mode === 'loss') {
    arrangeScene(); state.mode = 'title'; state.message = null;
    return;
  }
  if (e.button === 2) fireMissile();
  else mouse.down = true;
});
window.addEventListener('mouseup', () => { mouse.down = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('touchstart', (e) => {
  const t = e.touches[0];
  mouse.x = t.clientX / W; mouse.y = t.clientY / H; mouse.active = true; mouse.down = true;
  sound.start();
  if (state.mode === 'title') startRun();
}, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  const t = e.touches[0];
  mouse.x = t.clientX / W; mouse.y = t.clientY / H;
}, { passive: true });
canvas.addEventListener('touchend', () => { mouse.down = false; });

if (shot) stageShot();
else { arrangeScene(); state.mode = 'title'; state.message = null; state.player.bank = 0.16; }
announce('Skyward title screen. Choose an aircraft with 1, 2 or 3, then press Enter to take off.');
requestAnimationFrame(frame);
