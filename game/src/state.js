// Game state — one clear job: the shape of a run and how a new one starts.
// Nothing here draws or listens; it only holds numbers, lists and the log.
import { mulberry32 } from './random.js';
import { buildWorld } from './world.js';

export const WORLD_W = 2400;
export const WORLD_H = 1800;
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const THRUST = 260;          // px/s^2
export const MAX_SPEED = 340;        // px/s
export const DRAG = 0.35;            // 1/s
export const THRUST_FUEL = 3.2;      // per second of thrust
export const SCAN_FUEL = 2;
export const SCAN_RADIUS = 560;
export const SCAN_COOLDOWN = 3;      // seconds
export const DOCK_RANGE_PAD = 58;    // px beyond a planet's radius
export const HARVEST_TIME = 1.0;     // seconds of channel
export const SOL_SECONDS = 60;

export const RESOURCE_VALUE = { he3: 6, titanium: 8, xeno: 15, data: 12 };
export const RESOURCE_NAME = { he3: 'Helium-3', titanium: 'Titanium', xeno: 'Xenocrystal', data: 'Data Core' };
export const RESOURCE_SHORT = { he3: 'He-3', titanium: 'Ti', xeno: 'Xeno', data: 'Data' };

export function newGame(seed = 20261204) {
  const rng = mulberry32(seed);
  const world = buildWorld(rng);
  const s = {
    seed,
    time: 0,               // mission seconds elapsed (playing only)
    sol: 1,
    phase: 'title',        // title | playing | paused | complete | over
    overReason: '',
    frozen: false,         // screenshot mode: time does not advance
    ship: {
      x: world.station.x, y: world.station.y + 90,
      vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: FUEL_MAX, hull: HULL_MAX, invuln: 0,
      thrusting: false, flame: 0,
    },
    cargo: { he3: 0, titanium: 0, xeno: 0, data: 0 },
    credits: 0,
    score: 0,              // credits + win bonus; the number the game ends on
    planetsCharted: 0,
    fragments: 0,
    beaconFound: false,
    discoveries: 0,        // count of log-worthy finds
    distanceFlown: 0,
    scansFired: 0,
    harvests: 0,
    scan: { active: false, t: 0, x: 0, y: 0, cooldown: 0 },
    harvest: { active: false, t: 0, target: null },
    waypoint: null,        // {x, y, label}
    log: [],
    particles: [],
    floaters: [],          // floating "+12 cr" texts
    world,
    stats: { thrustSeconds: 0, collisions: 0 },
    muted: false,
    audit: null,
  };
  addLog(s, 'Launch from K-7 — chart 6 worlds, wake the Beacon.');
  return s;
}

export function addLog(s, text) {
  s.log.push({ sol: s.sol, text });
  if (s.log.length > 40) s.log.shift();
}

export function solOf(s) { return Math.floor(s.time / SOL_SECONDS) + 1; }

export function cargoTotal(s) {
  return s.cargo.he3 + s.cargo.titanium + s.cargo.xeno + s.cargo.data;
}

export function objectiveText(s) {
  return `Chart ${s.planetsCharted}/6 worlds · Fragments ${s.fragments}/3 · Beacon ${s.beaconFound ? 'FOUND' : s.world.beacon.revealed ? 'AWAKE' : '???'}`;
}
