// Screenshot presets — one clear job: put the game into a chosen,
// deterministic scene so every screenshot is a real render of the code.
// ?shot=1..4&seed=1 — the driver loads one URL per shot and waits for
// window.__shotReady.
import { newGame, addLog } from './state.js';

// Stage a mid-survey state: ship, cargo, log and charted flags filled in.
function stage(s, opts) {
  s.phase = 'playing';
  s.time = opts.time;
  s.sol = Math.floor(opts.time / 60) + 1;
  s.ship.x = opts.x; s.ship.y = opts.y;
  s.ship.vx = opts.vx || 0; s.ship.vy = opts.vy || 0;
  s.ship.angle = opts.angle ?? -0.6;
  s.ship.fuel = opts.fuel;
  s.ship.hull = opts.hull ?? 100;
  s.ship.thrusting = !!opts.thrusting;
  s.ship.flame = opts.thrusting ? 0.9 : 0;
  s.cargo = { ...opts.cargo };
  s.credits = opts.credits;
  s.planetsCharted = opts.charted;
  s.fragments = opts.fragments;
  s.discoveries = opts.discoveries;
  s.log = [];
  for (const [sol, text] of opts.log) s.log.push({ sol, text });
  for (const p of s.world.planets) {
    p.charted = opts.chartedPlanets.includes(p.id);
    p.charges = opts.charges?.[p.id] ?? (p.charted ? 2 : 3);
  }
  for (const a of s.world.anomalies) a.revealed = opts.anomalies.includes(a.id);
  for (const f of s.world.fragments) {
    f.revealed = opts.fragmentsRevealed.includes(f.id);
    f.collected = opts.fragmentsCollected.includes(f.id);
  }
  s.world.beacon.revealed = !!opts.beaconRevealed;
  s.beaconFound = !!opts.beaconFound;
  s.waypoint = opts.waypoint || null;
  s.scan = { active: !!opts.scanActive, t: opts.scanT || 0, x: opts.x, y: opts.y, cooldown: 0 };
  s.harvest = { active: !!opts.harvestActive, t: opts.harvestT || 0, target: null };
  if (opts.harvestActive) {
    const p = s.world.planets.find((pl) => pl.id === opts.harvestPlanet);
    if (p) s.harvest.target = { type: 'planet', obj: p };
  }
  // Recompute the dock prompt the HUD shows.
  s._dock = null;
  if (opts.harvestActive) {
    const p = s.world.planets.find((pl) => pl.id === opts.harvestPlanet);
    if (p) s._dock = { type: 'planet', obj: p, label: `F — HARVEST ${p.name}: ${p.blurb} (${p.charges} nodes left)` };
  }
}

export function applyShot(s, shot) {
  if (shot === 1) {
    // COVER — Sol 4, harvesting the ringed giant KARST: scan ring out,
    // log full, cargo stocked, waypoint set to NYX.
    stage(s, {
      time: 187, x: 1762, y: 1088, angle: 2.4, fuel: 71, thrusting: true, vx: -40, vy: 30,
      cargo: { he3: 23, titanium: 11, xeno: 8, data: 4 }, credits: 412,
      charted: 3, fragments: 1, discoveries: 6,
      chartedPlanets: ['thessa', 'veyr', 'halcyon'], charges: { thessa: 1, veyr: 2, halcyon: 2 },
      anomalies: ['ark'], fragmentsRevealed: ['frag1'], fragmentsCollected: ['frag1'],
      beaconRevealed: false, waypoint: { x: 2050, y: 420, label: 'NYX' },
      scanActive: true, scanT: 0.7, harvestActive: true, harvestT: 0.55, harvestPlanet: 'karst',
      log: [
        [1, 'Launch from Waystation K-7. Chart 6 worlds, find 3 fragments, wake the Beacon.'],
        [2, 'THESSA charted — Ice World (1/6). Cryo vents +9 Helium-3 (+94 cr)'],
        [3, 'VEYR charted — Desert World (2/6). Dune fields +11 Titanium (+128 cr)'],
        [3, 'Scan: DERELICT ARK found — A colony ship, cold for a century. (+80 cr)'],
        [4, 'Fragment 1/3 recovered (+100 cr). 2 to go.'],
        [4, 'HALCYON charted — Ocean World (3/6). Reef shards +8 Xenocrystal (+160 cr)'],
      ],
    });
  } else if (shot === 2) {
    // SCAN — Sol 2, pulse revealing the Monolith + a fragment near HALCYON.
    stage(s, {
      time: 96, x: 1420, y: 700, angle: -1.2, fuel: 84, thrusting: false,
      cargo: { he3: 9, titanium: 0, xeno: 0, data: 0 }, credits: 148,
      charted: 1, fragments: 0, discoveries: 3,
      chartedPlanets: ['thessa'], charges: { thessa: 2 },
      anomalies: ['ark', 'monolith'], fragmentsRevealed: ['frag2'], fragmentsCollected: [],
      beaconRevealed: false, waypoint: { x: 1750, y: 800, label: 'SIGNAL MONOLITH' },
      scanActive: true, scanT: 0.9,
      log: [
        [1, 'Launch from Waystation K-7. Chart 6 worlds, find 3 fragments, wake the Beacon.'],
        [1, 'THESSA charted — Ice World (1/6). Cryo vents +9 Helium-3 (+94 cr)'],
        [2, 'Scan: SIGNAL MONOLITH found — It hums in a language no survey has decoded. (+80 cr)'],
        [2, 'Scan: beacon fragment ping near HALCYON — fly close to collect it.'],
      ],
    });
  } else if (shot === 3) {
    // BEACON — Sol 7, the Ancient Beacon awake at the far rim, hold full.
    stage(s, {
      time: 402, x: 2080, y: 1390, angle: -2.2, fuel: 46, thrusting: true, vx: 60, vy: 40,
      cargo: { he3: 31, titanium: 22, xeno: 19, data: 10 }, credits: 1187,
      charted: 6, fragments: 3, discoveries: 12,
      chartedPlanets: ['thessa', 'veyr', 'halcyon', 'karst', 'nyx', 'ember'],
      charges: { thessa: 0, veyr: 1, halcyon: 1, karst: 1, nyx: 0, ember: 2 },
      anomalies: ['ark', 'monolith', 'comet'],
      fragmentsRevealed: ['frag1', 'frag2', 'frag3'], fragmentsCollected: ['frag1', 'frag2', 'frag3'],
      beaconRevealed: true, waypoint: { x: 2200, y: 1500, label: 'ANCIENT BEACON' },
      log: [
        [5, 'NYX charted — Dark World (5/6). Old ruins +10 Data Core (+160 cr)'],
        [6, 'EMBER charted — Lava World (6/6). Magma veins +12 Xenocrystal (+220 cr)'],
        [6, 'Fragment 3/3 recovered (+100 cr). 0 to go.'],
        [7, 'All 3 fragments sing as one — the ANCIENT BEACON wakes at the far rim!'],
        [7, 'Surveyed FROZEN COMET — A comet with a metal heart. (+80 cr)'],
      ],
    });
  } else {
    // COMPLETE — the mission-complete screen with the final score.
    stage(s, {
      time: 431, x: 2200, y: 1500, angle: -1.57, fuel: 38, thrusting: false,
      cargo: { he3: 31, titanium: 22, xeno: 19, data: 10 }, credits: 1437,
      charted: 6, fragments: 3, discoveries: 13,
      chartedPlanets: ['thessa', 'veyr', 'halcyon', 'karst', 'nyx', 'ember'],
      anomalies: ['ark', 'monolith', 'comet'],
      fragmentsRevealed: ['frag1', 'frag2', 'frag3'], fragmentsCollected: ['frag1', 'frag2', 'frag3'],
      beaconRevealed: true, beaconFound: true,
      log: [
        [6, 'EMBER charted — Lava World (6/6). Magma veins +12 Xenocrystal (+220 cr)'],
        [7, 'All 3 fragments sing as one — the ANCIENT BEACON wakes at the far rim!'],
        [7, 'ANCIENT BEACON reached — first light in a thousand years. (+250 cr)'],
        [7, 'Survey complete — bonus +476 cr for fuel discipline.'],
      ],
    });
    s.phase = 'complete';
    s.score = 1437 + 400 + 38 * 2;
    s.harvests = 9;
    s.scansFired = 5;
    s.distanceFlown = 9840;
    s.stats.collisions = 1;
  }
  void addLog;
  void newGame;
}
