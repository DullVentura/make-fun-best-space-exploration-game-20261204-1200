// World generation — one clear job: lay out the sector from a seed.
// Planets, the station, hidden anomalies, beacon fragments, the Beacon
// itself and the asteroid belt. Positions are fixed by design; the seed
// only varies surface detail, so every run plays the same map.
import { range, irange } from './random.js';

const PLANETS = [
  { id: 'thessa', name: 'THESSA', kind: 'Ice World', x: 620, y: 620, r: 46,
    base: '#9fd8ff', deep: '#2e6ea8', land: '#dff3ff', resource: 'he3', yield: 9,
    blurb: 'Cryo vents' },
  { id: 'veyr', name: 'VEYR', kind: 'Desert World', x: 1050, y: 1050, r: 54,
    base: '#e8b06a', deep: '#8a5a24', land: '#f7d9a0', resource: 'titanium', yield: 11,
    blurb: 'Dune fields' },
  { id: 'halcyon', name: 'HALCYON', kind: 'Ocean World', x: 1500, y: 560, r: 58,
    base: '#3ec9b8', deep: '#0f5f6e', land: '#8ff0dd', resource: 'xeno', yield: 8,
    blurb: 'Reef shards' },
  { id: 'karst', name: 'KARST', kind: 'Ringed Gas Giant', x: 1850, y: 1150, r: 92,
    base: '#f2a35e', deep: '#7a3d16', land: '#ffd9a0', resource: 'he3', yield: 14,
    blurb: 'Cloud scoops', ring: true },
  { id: 'nyx', name: 'NYX', kind: 'Dark World', x: 2050, y: 420, r: 40,
    base: '#8f7bd8', deep: '#2c1e5e', land: '#c9b8ff', resource: 'data', yield: 10,
    blurb: 'Old ruins' },
  { id: 'ember', name: 'EMBER', kind: 'Lava World', x: 1250, y: 1550, r: 44,
    base: '#ff7a4d', deep: '#7a1e08', land: '#ffc46b', resource: 'xeno', yield: 12,
    blurb: 'Magma veins' },
];

const ANOMALIES = [
  { id: 'ark', name: 'DERELICT ARK', x: 900, y: 300, kind: 'anomaly', reward: 80,
    blurb: 'A colony ship, cold for a century. Its manifest is worth a fortune.' },
  { id: 'monolith', name: 'SIGNAL MONOLITH', x: 1750, y: 800, kind: 'anomaly', reward: 80,
    blurb: 'It hums in a language no survey has decoded. It hums back.' },
  { id: 'comet', name: 'FROZEN COMET', x: 500, y: 1450, kind: 'anomaly', reward: 80,
    blurb: 'A comet with a metal heart. Something built is frozen inside.' },
];

const FRAGMENTS = [
  { id: 'frag1', x: 700, y: 720, near: 'THESSA' },
  { id: 'frag2', x: 1420, y: 660, near: 'HALCYON' },
  { id: 'frag3', x: 1980, y: 520, near: 'NYX' },
];

export function buildWorld(rng) {
  const planets = PLANETS.map((p) => ({
    ...p, charges: 3, charted: false, found: true,
    // Far Rim: worlds far from Waystation K-7 pay 1.5x yield — the map
    // rewards going further, and the tag shows on the planet itself.
    farRim: Math.hypot(p.x - 300, p.y - 900) > 1300,
    spots: Array.from({ length: 26 }, () => ({
      a: range(rng, 0, Math.PI * 2), d: range(rng, 0.1, 0.9),
      r: range(rng, 1.5, 4.5), shade: rng(),
    })),
    band: range(rng, 0, Math.PI * 2),
  }));
  const anomalies = ANOMALIES.map((a) => ({ ...a, found: false, revealed: false }));
  const fragments = FRAGMENTS.map((f) => ({ ...f, found: false, revealed: false, collected: false }));
  // Asteroid belt: a rough ring around the sector middle, kept clear of
  // every place the ship must stop (planets, station, fragments, Beacon),
  // so a rock can never park on a docking approach.
  const clearZones = [
    ...PLANETS.map((p) => ({ x: p.x, y: p.y, r: p.r + 110 })),
    { x: 300, y: 900, r: 170 },
    ...FRAGMENTS.map((f) => ({ x: f.x, y: f.y, r: 130 })),
    { x: 2200, y: 1500, r: 150 },
  ];
  const rocks = [];
  let guard = 0;
  while (rocks.length < 52 && guard++ < 800) {
    const a = range(rng, 0, Math.PI * 2);
    const d = range(rng, 520, 720);
    const x = 1400 + Math.cos(a) * d, y = 1000 + Math.sin(a) * d * 0.82;
    if (clearZones.some((z) => Math.hypot(x - z.x, y - z.y) < z.r)) continue;
    rocks.push({
      x, y,
      r: range(rng, 5, 13), rot: range(rng, 0, Math.PI * 2),
      vr: range(rng, -0.4, 0.4), shade: rng(),
    });
  }
  // Background stars (three parallax layers) and nebula blobs.
  const stars = [];
  for (let i = 0; i < 340; i++) {
    stars.push({ x: range(rng, 0, 2400), y: range(rng, 0, 1800),
      r: range(rng, 0.6, 2.0), layer: irange(rng, 0, 2), tw: range(rng, 0, Math.PI * 2) });
  }
  const nebulae = [];
  for (let i = 0; i < 9; i++) {
    nebulae.push({ x: range(rng, 150, 2250), y: range(rng, 150, 1650),
      r: range(rng, 180, 420),
      c: ['#1b3a6e', '#3a1b5e', '#0e4a4a', '#5e2a1b'][i % 4] });
  }
  return {
    planets, anomalies, fragments, rocks, stars, nebulae,
    // HELIOS PRIME, the sector's sun (v3): the belt orbits it, the map
    // shows it, and the middle of the frame is never empty black again.
    sun: { x: 1200, y: 900, name: 'HELIOS PRIME' },
    station: { x: 300, y: 900, name: 'WAYSTATION K-7' },
    beacon: { x: 2200, y: 1500, name: 'ANCIENT BEACON', revealed: false },
  };
}
