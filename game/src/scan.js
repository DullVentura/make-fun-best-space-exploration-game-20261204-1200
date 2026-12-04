// Scanning — one clear job: the scan pulse and what it reveals.
// A scan costs fuel, expands over ~1.2 s, and reveals hidden anomalies,
// fragments and (once all fragments are held) the Ancient Beacon.
import { SCAN_RADIUS, SCAN_FUEL, SCAN_COOLDOWN, addLog } from './state.js';

export function canScan(s) {
  return s.phase === 'playing' && !s.scan.active && s.scan.cooldown <= 0 && s.ship.fuel >= SCAN_FUEL;
}

export function fireScan(s) {
  if (!canScan(s)) return false;
  s.ship.fuel = Math.max(0, s.ship.fuel - SCAN_FUEL);
  s.scan.active = true;
  s.scan.t = 0;
  s.scan.x = s.ship.x;
  s.scan.y = s.ship.y;
  s.scan.cooldown = SCAN_COOLDOWN;
  s.scansFired++;
  return true;
}

export function updateScan(s, dt) {
  if (s.scan.cooldown > 0) s.scan.cooldown -= dt;
  if (!s.scan.active) return;
  s.scan.t += dt;
  const R = SCAN_RADIUS * Math.min(1, s.scan.t / 1.2);
  const reveal = (o) => {
    if (o.revealed) return;
    const d = Math.hypot(o.x - s.scan.x, o.y - s.scan.y);
    if (d <= R + 30) {
      o.revealed = true;
      if (o.kind === 'anomaly') {
        s.discoveries++;
        s.credits += o.reward;
        addLog(s, `Scan: ${o.name} found — ${o.blurb} (+${o.reward} cr)`);
      } else {
        addLog(s, `Scan: beacon fragment ping near ${o.near} — fly close to collect it.`);
      }
    }
  };
  for (const a of s.world.anomalies) reveal(a);
  for (const f of s.world.fragments) reveal(f);
  if (s.scan.t >= 1.2) {
    s.scan.active = false;
    if (s.fragments >= 3 && !s.world.beacon.revealed) {
      s.world.beacon.revealed = true;
      addLog(s, 'All 3 fragments sing as one — the ANCIENT BEACON wakes at the far rim!');
    }
  }
}

// Picking up a revealed fragment by flying close to it.
export function updateFragments(s) {
  for (const f of s.world.fragments) {
    if (!f.revealed || f.collected) continue;
    const d = Math.hypot(f.x - s.ship.x, f.y - s.ship.y);
    if (d < 46) {
      f.collected = true;
      s.fragments++;
      s.discoveries++;
      s.credits += 100;
      addLog(s, `Fragment ${s.fragments}/3 recovered (+100 cr). ${3 - s.fragments} to go.`);
      s.floaters.push({ x: f.x, y: f.y - 20, text: '+100 cr', t: 0, color: '#ffd166' });
    }
  }
  // The third fragment wakes the Beacon at once — no scan needed:
  // the fragments sing as one the moment the set is complete.
  if (s.fragments >= 3 && !s.world.beacon.revealed) {
    s.world.beacon.revealed = true;
    addLog(s, 'All 3 fragments sing as one — the ANCIENT BEACON wakes at the far rim!');
  }
  // Reaching the revealed Beacon ends the survey in triumph.
  if (s.world.beacon.revealed && !s.beaconFound) {
    const b = s.world.beacon;
    const d = Math.hypot(b.x - s.ship.x, b.y - s.ship.y);
    if (d < 90) {
      s.beaconFound = true;
      s.discoveries++;
      s.credits += 250;
      addLog(s, 'ANCIENT BEACON reached — first light in a thousand years. (+250 cr)');
    }
  }
}
