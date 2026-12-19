// Skyward — world generation: the ring line, drone patrols, towers, pickups
// and clouds of the Ember Coast, all from a deterministic seed.

import { clamp } from './config.js';

let nextId = 1;

// A fresh mission's object field. Objects live in course coordinates:
// x = metres right of the course centreline, y = altitude in metres,
// z = metres ahead of the aircraft (shrinks as you fly).
export function buildMission(rng, mission, level) {
  const objects = [];
  let z = 650;
  let lastX = 0, lastY = 320;
  for (let i = 0; i < mission.rings; i++) {
    const x = clamp(lastX + (rng() - 0.5) * 190, -150, 150);
    const y = clamp(lastY + (rng() - 0.5) * 260, 130, 620);
    objects.push({ id: nextId++, kind: 'ring', x, y, z, r: mission.ringR, state: 'open', spin: rng() * 6 });
    // A drone guards some rings; towers and pickups fill the gaps.
    if (rng() < mission.drones) {
      objects.push({
        id: nextId++, kind: 'drone', x: x + (rng() - 0.5) * 160, y: clamp(y + (rng() - 0.5) * 140, 110, 680),
        z: z + 260 + rng() * 220, hp: level >= 4 ? 3 : 2, phase: rng() * 6.28, fireAt: 2 + rng() * 4, state: 'alive',
      });
    }
    if (rng() < 0.55) {
      objects.push({ id: nextId++, kind: 'tower', x: (rng() - 0.5) * 520, y: 0, z: z + 180 + rng() * 300, h: 90 + rng() * 170, state: 'standing' });
    }
    if (rng() < 0.34) {
      const kinds = ['fuel', 'repair', 'missiles'];
      objects.push({
        id: nextId++, kind: 'pickup', pickup: kinds[Math.floor(rng() * 3)],
        x: clamp(x + (rng() - 0.5) * 120, -170, 170), y: clamp(y + (rng() - 0.5) * 120, 110, 650),
        z: z + 420, state: 'waiting', spin: rng() * 6,
      });
    }
    lastX = x; lastY = y;
    z += 780 + rng() * 260;
  }
  // Ambient clouds at every altitude band, recycled as they pass.
  for (let i = 0; i < 26; i++) {
    objects.push({
      id: nextId++, kind: 'cloud', x: (rng() - 0.5) * 1500, y: 240 + rng() * 720,
      z: 200 + rng() * 3200, size: 90 + rng() * 220, state: 'drift',
    });
  }
  return { objects, courseLength: z };
}

// The landing strip appears once the ring line is done (or for the cover
// shot, where it waits ahead under the last rings).
export function makeRunway(x = 0, z = 2100) {
  return { id: nextId++, kind: 'runway', x, y: 0, z, length: 850, width: 52, state: 'approach' };
}

// Explosion / smoke / spark particles in screen space.
export function burst(particles, sx, sy, count, colors, speed = 260, life = 0.9, size = 4, gravity = 300) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.25 + Math.random() * 0.95);
    particles.push({
      x: sx, y: sy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25,
      life: life * (0.5 + Math.random() * 0.8), maxLife: life,
      color: colors[Math.floor(Math.random() * colors.length)],
      size: size * (0.5 + Math.random()), gravity,
    });
  }
}

export function trailPuff(particles, sx, sy, color, size = 7) {
  particles.push({
    x: sx + (Math.random() - 0.5) * 6, y: sy + (Math.random() - 0.5) * 6,
    vx: (Math.random() - 0.5) * 24, vy: 26 + Math.random() * 30,
    life: 0.75, maxLife: 0.75, color, size: size * (0.7 + Math.random() * 0.7), gravity: -40,
  });
}
