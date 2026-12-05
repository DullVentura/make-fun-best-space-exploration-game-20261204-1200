// Docking, harvest and the station economy — one clear job: turning
// proximity into resources, credits, fuel and repairs.
import { DOCK_RANGE_PAD, HARVEST_TIME, RESOURCE_VALUE, RESOURCE_NAME, addLog } from './state.js';

export function nearestDockable(s) {
  const ship = s.ship;
  // Station first (it is small and the ship starts beside it).
  const st = s.world.station;
  if (Math.hypot(st.x - ship.x, st.y - ship.y) < 110) return { type: 'station', obj: st };
  for (const p of s.world.planets) {
    if (Math.hypot(p.x - ship.x, p.y - ship.y) < p.r + DOCK_RANGE_PAD) return { type: 'planet', obj: p };
  }
  for (const a of s.world.anomalies) {
    if (a.revealed && Math.hypot(a.x - ship.x, a.y - ship.y) < 80) return { type: 'anomaly', obj: a };
  }
  return null;
}

export function dockLabel(s, dock) {
  if (!dock) return '';
  if (dock.type === 'station') return 'F — DOCK: refuel + repair (20 cr)';
  if (dock.type === 'planet') {
    if (dock.obj.charges <= 0) return `${dock.obj.name}: depleted — nothing left to harvest`;
    return `F — HARVEST ${dock.obj.name}: ${dock.obj.blurb} (${dock.obj.charges} nodes left)`;
  }
  return `F — SURVEY ${dock.obj.name}`;
}

export function startHarvest(s) {
  const dock = nearestDockable(s);
  if (!dock || s.phase !== 'playing' || s.harvest.active) return false;
  if (dock.type === 'planet' && dock.obj.charges <= 0) return false;
  if (dock.type === 'station') {
    // Instant service at the station: fuel + hull for 20 credits.
    if (s.credits >= 20) {
      s.credits -= 20;
      s.ship.fuel = 100;
      s.ship.hull = 100;
      addLog(s, 'Waystation K-7: tanks full, hull patched · −20 cr');
      s.floaters.push({ x: s.ship.x, y: s.ship.y - 30, text: 'REFUELLED', t: 0, color: '#7ef0c1' });
    } else {
      addLog(s, 'Waystation K-7: 20 cr for fuel + repairs — you are short. Harvest first!');
    }
    return true;
  }
  s.harvest.active = true;
  s.harvest.t = 0;
  s.harvest.target = dock;
  return true;
}

export function updateHarvest(s, dt) {
  if (!s.harvest.active) return;
  const h = s.harvest;
  // Docking clamps hold the ship still while the channel runs.
  s.ship.vx *= Math.exp(-3 * dt);
  s.ship.vy *= Math.exp(-3 * dt);
  const dock = h.target;
  const d = dock.type === 'planet'
    ? Math.hypot(dock.obj.x - s.ship.x, dock.obj.y - s.ship.y)
    : Math.hypot(dock.obj.x - s.ship.x, dock.obj.y - s.ship.y);
  const maxD = dock.type === 'planet' ? dock.obj.r + DOCK_RANGE_PAD + 30 : 110;
  if (d > maxD || s.phase !== 'playing') { h.active = false; return; } // drifted away: channel breaks
  h.t += dt;
  if (h.t >= HARVEST_TIME) {
    h.active = false;
    if (dock.type === 'planet') {
      const p = dock.obj;
      p.charges--;
      // Far Rim worlds pay 1.5x: going further is worth more.
      const n = p.farRim ? Math.round(p.yield * 1.5) : p.yield;
      s.cargo[p.resource] += n;
      const cr = n * RESOURCE_VALUE[p.resource];
      s.credits += cr;
      s.harvests++;
      if (!p.charted) {
        p.charted = true;
        s.planetsCharted++;
        s.discoveries++;
        s.credits += 40;
        addLog(s, `${p.name} charted (${s.planetsCharted}/6) +${n} ${RESOURCE_NAME[p.resource]}${p.farRim ? ' ×1.5' : ''} · +${cr + 40} cr`);
      } else {
        addLog(s, `Harvested ${p.name}: +${n} ${RESOURCE_NAME[p.resource]}${p.farRim ? ' ×1.5' : ''} · +${cr} cr`);
      }
      s.floaters.push({ x: s.ship.x, y: s.ship.y - 30, text: `+${n} ${RESOURCE_NAME[p.resource]}${p.farRim ? ' ×1.5' : ''}`, t: 0, color: '#8fd8ff' });
      spawnSparkles(s, p.x, p.y, p.r);
    } else {
      s.discoveries++;
      s.credits += dock.obj.reward;
      addLog(s, `Surveyed ${dock.obj.name} · +${dock.obj.reward} cr`);
      s.floaters.push({ x: s.ship.x, y: s.ship.y - 30, text: `+${dock.obj.reward} cr`, t: 0, color: '#ffd166' });
    }
  }
}

function spawnSparkles(s, x, y, r) {
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2;
    s.particles.push({ x: x + Math.cos(a) * r * 0.6, y: y + Math.sin(a) * r * 0.6,
      vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, t: 0, life: 0.7 + Math.random() * 0.5,
      color: '#ffd166', r: 2 + Math.random() * 2 });
  }
}

// Asteroid impacts: hull damage, a bounce, and a log line.
export function updateRocks(s, dt) {
  const ship = s.ship;
  for (const rock of s.world.rocks) {
    rock.rot += rock.vr * dt;
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < rock.r + 12 && s.phase === 'playing' && ship.invuln <= 0) {
      const nx = (ship.x - rock.x) / (d || 1), ny = (ship.y - rock.y) / (d || 1);
      ship.vx = nx * 180; ship.vy = ny * 180;
      ship.x = rock.x + nx * (rock.r + 14);
      ship.y = rock.y + ny * (rock.r + 14);
      ship.hull = Math.max(0, ship.hull - 6);
      ship.invuln = 1.0;
      s.stats.collisions++;
      addLog(s, `Asteroid strike! Hull ${Math.round(ship.hull)}%.`);
      s.floaters.push({ x: ship.x, y: ship.y - 26, text: '−6 HULL', t: 0, color: '#ff7a6b' });
      if (ship.hull <= 0) { s.phase = 'over'; s.overReason = 'destroyed'; }
    }
  }
}
