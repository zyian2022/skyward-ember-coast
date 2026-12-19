// Skyward — shared constants, aircraft, missions, upgrades and small math
// helpers. Everything the other modules agree on lives here.

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;

// Deterministic RNG (mulberry32): the same seed always builds the same
// coast, ring line and drone patrol, so screenshots are reproducible.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Stable hash for terrain cells: fields keep their colour as they approach.
export function cellHash(a, b) {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const AIRCRAFT = [
  {
    id: 'kestrel', name: 'SK-7 KESTREL', role: 'Balanced interceptor',
    speed: 1.0, agility: 1.0, armor: 100, missiles: 6,
    body: '#d7dee9', wing: '#8fa3bd', accent: '#ff7a2f', canopy: '#9fd8ff',
    blurb: 'The patrol standard. Forgiving, quick, well armed.',
  },
  {
    id: 'dart', name: 'SK-3 DART', role: 'Featherweight racer',
    speed: 1.18, agility: 1.3, armor: 70, missiles: 4,
    body: '#ffe9b8', wing: '#e8a33d', accent: '#d63c2f', canopy: '#bfe9ff',
    blurb: 'Fastest through the rings. Paper hull, brave pilot.',
  },
  {
    id: 'bulwark', name: 'SK-9 BULWARK', role: 'Armoured gunship',
    speed: 0.88, agility: 0.82, armor: 150, missiles: 10,
    body: '#b9c8b4', wing: '#5f7a5e', accent: '#ffd23e', canopy: '#a8e6c9',
    blurb: 'Slow, stubborn, and carrying half the armoury.',
  },
];

// Five missions over the Ember Coast at golden hour. Each asks for a ring
// line, then a landing; drones, wind and the clock all tighten.
export const MISSIONS = [
  { name: 'First Light Patrol', rings: 6, time: 95, drones: 0.35, wind: 0, ringR: 46 },
  { name: 'Harbour Sweep', rings: 8, time: 100, drones: 0.55, wind: 4, ringR: 42 },
  { name: 'Ember Canyon Run', rings: 9, time: 105, drones: 0.75, wind: 7, ringR: 38 },
  { name: 'Stormwall Intercept', rings: 10, time: 110, drones: 0.95, wind: 11, ringR: 35 },
  { name: 'Dusk Landing', rings: 12, time: 120, drones: 1.15, wind: 14, ringR: 32 },
];

export const UPGRADES = [
  { id: 'hull', icon: '▣', name: 'Reinforced Hull', text: '+35 max hull and repair 35 now.' },
  { id: 'missiles', icon: '➤', name: 'Extra Missiles', text: '+4 missiles, refilled every mission.' },
  { id: 'engine', icon: '»', name: 'Tuned Engine', text: '+8% top speed, slower fuel burn.' },
  { id: 'cannon', icon: '✦', name: 'Twin Cannon', text: 'Cannon hits twice as hard, less heat.' },
  { id: 'tank', icon: '◍', name: 'Drop Tank', text: '+40% fuel capacity.' },
  { id: 'wings', icon: '⌒', name: 'Swept Wings', text: '+15% agility in pitch and roll.' },
];

export const FIELD_COLORS = ['#3f7a3a', '#57913f', '#7fae4a', '#c9a44e', '#8a9a3b', '#2f6b46', '#b5b25e'];
export const SEA_COLORS = ['#1d5f7a', '#23708c', '#2b84a0', '#1a5570'];

export const SCORE = { ring: 500, perfect: 900, drone: 750, pickup: 250, landing: 2000, timeBonus: 25 };
