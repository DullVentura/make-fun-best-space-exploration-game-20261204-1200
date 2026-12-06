// Headless self-audit — one clear job: prove the game plays, end to end,
// with no human and no browser input, by driving the same update() the
// live loop drives. Loaded with ?audit=1; the result lands in
// #audit-result and window.__auditResult for the driver to read.
import { newGame } from './state.js';
import { update } from './main.js';
import { autopilotInput } from './ship.js';
import { fireScan } from './scan.js';
import { startHarvest } from './harvest.js';
import { lowFuelWarning } from './hud.js';

const DT = 1 / 60;
const errors = [];
window.addEventListener('error', (e) => errors.push(String(e.message || e.error)));

function step(s, input, n) {
  for (let i = 0; i < n; i++) update(s, DT, input);
}

// Fly to a point with the autopilot, then brake. Returns ticks used.
function flyTo(s, tx, ty, maxTicks = 60 * 40) {
  let ticks = 0;
  while (ticks < maxTicks) {
    const { input, dist, arrived } = autopilotInput(s, tx, ty);
    step(s, input, 1);
    ticks++;
    if (arrived && dist < 40) break;
    if (s.phase !== 'playing') break;
  }
  // Settle: brake to a near stop.
  for (let i = 0; i < 90 && Math.hypot(s.ship.vx, s.ship.vy) > 25; i++) {
    const { input } = autopilotInput(s, tx, ty);
    step(s, input, 1);
    ticks++;
  }
  return ticks;
}

export function runAudit(seed) {
  const checks = [];
  const check = (name, ok, detail = '') => checks.push({ name, pass: !!ok, detail });
  const s = newGame(seed);
  s.phase = 'playing';
  const input = { up: false, down: false, left: false, right: false };

  // 1. Thrust burns fuel and builds speed; drift is visible (no thrust, speed decays slowly).
  const fuel0 = s.ship.fuel;
  step(s, { ...input, up: true, right: true }, 120);
  const speedAfterThrust = Math.hypot(s.ship.vx, s.ship.vy);
  check('thrust builds speed', speedAfterThrust > 100, `speed ${Math.round(speedAfterThrust)}`);
  check('thrust burns fuel', s.ship.fuel < fuel0, `fuel ${fuel0} -> ${Math.round(s.ship.fuel)}`);
  const vBeforeCoast = Math.hypot(s.ship.vx, s.ship.vy);
  step(s, input, 60);
  const vAfterCoast = Math.hypot(s.ship.vx, s.ship.vy);
  check('drift persists after thrust', vAfterCoast > vBeforeCoast * 0.5, `${Math.round(vBeforeCoast)} -> ${Math.round(vAfterCoast)}`);

  // 2. Scan fires, costs fuel, reveals a fragment ping.
  const scans0 = s.scansFired;
  const fired = fireScan(s);
  step(s, input, 90);
  check('scan fires', fired && s.scansFired === scans0 + 1, `scans ${s.scansFired}`);
  check('scan reveals something', s.world.anomalies.some((a) => a.revealed) || s.world.fragments.some((f) => f.revealed),
    `anomalies ${s.world.anomalies.filter((a) => a.revealed).length}, fragments ${s.world.fragments.filter((f) => f.revealed).length}`);

  // 3. Fly to THESSA, harvest: cargo + credits + log grow, planet charts.
  const thessa = s.world.planets.find((p) => p.id === 'thessa');
  flyTo(s, thessa.x, thessa.y - thessa.r - 30);
  const cargo0 = s.cargo.he3, credits0 = s.credits, log0 = s.log.length;
  const started = startHarvest(s);
  step(s, input, 90);
  check('harvest starts in range', started, '');
  check('harvest adds cargo', s.cargo.he3 > cargo0, `he3 ${cargo0} -> ${s.cargo.he3}`);
  check('harvest pays credits', s.credits > credits0, `cr ${credits0} -> ${s.credits}`);
  check('planet charts on first harvest', thessa.charted && s.planetsCharted >= 1, `charted ${s.planetsCharted}/6`);
  check('discovery log grows', s.log.length > log0, `log ${log0} -> ${s.log.length}`);

  // 4. Full mission: harvest every planet, collect every fragment, reach the Beacon.
  for (const p of s.world.planets) {
    if (p.charted) continue;
    for (let attempt = 0; attempt < 2 && !p.charted; attempt++) {
      flyTo(s, p.x, p.y - p.r - 30);
      if (s.phase !== 'playing') break;
      startHarvest(s);
      step(s, input, 90);
    }
    // Refuel at the station if fuel runs low mid-mission.
    if (s.ship.fuel < 30 && s.phase === 'playing') {
      flyTo(s, s.world.station.x, s.world.station.y + 90);
      s.credits += 50; // audit top-up so the station fee never blocks the run
      startHarvest(s);
      step(s, input, 5);
    }
  }
  check('all 6 planets charted', s.planetsCharted === 6, `charted ${s.planetsCharted}/6`);
  for (const f of s.world.fragments) {
    if (f.collected) continue;
    if (!f.revealed) { fireScan(s); step(s, input, 90); }
    if (s.ship.fuel < 35) {
      flyTo(s, s.world.station.x, s.world.station.y + 90);
      s.credits += 50; // audit top-up so the station fee never blocks the run
      startHarvest(s);
      step(s, input, 5);
    }
    flyTo(s, f.x, f.y);
    step(s, input, 30);
    if (s.phase !== 'playing') break;
  }
  check('all 3 fragments collected', s.fragments === 3, `fragments ${s.fragments}/3`);
  check('beacon revealed after fragments', s.world.beacon.revealed, '');
  if (s.world.beacon.revealed && s.phase === 'playing') {
    flyTo(s, s.world.beacon.x, s.world.beacon.y);
    step(s, input, 30);
  }
  check('mission completes at the Beacon', s.phase === 'complete', `phase ${s.phase}`);
  check('final score positive', s.score > 500, `score ${s.score}`);

  // 5. Station service + low-fuel warning (v3): the K-7 economy the HUD
  // advertises ("refuel · repair · 20 cr") really works, and low fuel
  // names the way out instead of failing silently.
  {
    const s2 = newGame(seed);
    s2.phase = 'playing';
    s2.ship.x = s2.world.station.x; s2.ship.y = s2.world.station.y + 90;
    s2.ship.fuel = 40; s2.ship.hull = 60; s2.credits = 50;
    const ok = startHarvest(s2);
    check('station refuel restores fuel + hull for 20 cr', ok && s2.ship.fuel === 100 && s2.ship.hull === 100 && s2.credits === 30,
      `fuel ${Math.round(s2.ship.fuel)} hull ${Math.round(s2.ship.hull)} cr ${s2.credits}`);
    const s3 = newGame(seed);
    s3.phase = 'playing';
    s3.ship.fuel = 20;
    s3.ship.x = 1200; s3.ship.y = 900; // away from K-7, so the warning must fire
    const w = lowFuelWarning(s3);
    check('low-fuel warning names Waystation K-7', !!w && w.text.includes('K-7'), w ? w.text.slice(0, 44) : 'none');
  }

  // 6. Sanity: no NaN anywhere, no console errors.
  const nums = [s.ship.x, s.ship.y, s.ship.vx, s.ship.vy, s.ship.fuel, s.ship.hull, s.credits, s.score];
  check('no NaN in state', nums.every((n) => Number.isFinite(n)), '');
  check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));

  return {
    pass: checks.every((c) => c.pass),
    checks,
    metrics: {
      score: s.score, credits: s.credits, phase: s.phase,
      planetsCharted: s.planetsCharted, fragments: s.fragments,
      discoveries: s.discoveries, harvests: s.harvests, scans: s.scansFired,
      distanceFlown: Math.round(s.distanceFlown),
      fuelLeft: Math.round(s.ship.fuel), hullLeft: Math.round(s.ship.hull),
      sols: s.sol, collisions: s.stats.collisions,
      cargo: { ...s.cargo },
    },
  };
}
