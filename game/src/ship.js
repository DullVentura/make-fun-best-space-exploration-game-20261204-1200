// Ship flight — one clear job: thrust, drift and steering.
// The ship is Newtonian: thrust adds velocity, drag bleeds it slowly,
// and the nose follows the velocity so drift is visible.
import { THRUST, MAX_SPEED, DRAG, THRUST_FUEL } from './state.js';

export function thrustVector(input) {
  let x = 0, y = 0;
  if (input.left) x -= 1;
  if (input.right) x += 1;
  if (input.up) y -= 1;
  if (input.down) y += 1;
  if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  return { x, y };
}

export function updateShip(s, dt, input) {
  const ship = s.ship;
  const tv = thrustVector(input);
  const wantThrust = (tv.x !== 0 || tv.y !== 0) && ship.fuel > 0 && s.phase === 'playing';
  ship.thrusting = wantThrust;
  if (wantThrust) {
    ship.vx += tv.x * THRUST * dt;
    ship.vy += tv.y * THRUST * dt;
    ship.fuel = Math.max(0, ship.fuel - THRUST_FUEL * dt);
    s.stats.thrustSeconds += dt;
    ship.flame = 0.6 + Math.random() * 0.4;
    // Engine trail: a fading wake behind the ship, so thrust and drift
    // are visible on screen, not just felt in the numbers.
    ship.trail = (ship.trail || 0) + 1;
    if (ship.trail % 2 === 0) {
      s.particles.push({
        x: ship.x - Math.cos(ship.angle) * 18, y: ship.y - Math.sin(ship.angle) * 18,
        vx: -ship.vx * 0.08, vy: -ship.vy * 0.08, t: 0, life: 0.5,
        color: ship.trail % 4 === 0 ? '#ffd166' : '#ff9a3d', r: 2.5,
      });
    }
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 4);
  }
  const dragF = Math.exp(-DRAG * dt);
  ship.vx *= dragF;
  ship.vy *= dragF;
  if (ship.invuln > 0) ship.invuln -= dt;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) { ship.vx *= MAX_SPEED / speed; ship.vy *= MAX_SPEED / speed; }
  const ox = ship.x, oy = ship.y;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  s.distanceFlown += Math.hypot(ship.x - ox, ship.y - oy);
  // Keep the ship inside the sector; bounce softly off the edge.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > 2380) { ship.x = 2380; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > 1780) { ship.y = 1780; ship.vy = -Math.abs(ship.vy) * 0.5; }
  if (speed > 12) ship.angle = Math.atan2(ship.vy, ship.vx);
  return speed;
}

// Autopilot: steer toward a point using the same thrust the keys use,
// so scripted play and human play share one flight model.
export function autopilotInput(s, tx, ty) {
  const ship = s.ship;
  const dx = tx - ship.x, dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  const input = { up: false, down: false, left: false, right: false };
  if (dist < 30) {
    // Brake: thrust against the velocity.
    if (speed > 30) {
      if (ship.vx > 25) input.left = true;
      if (ship.vx < -25) input.right = true;
      if (ship.vy > 25) input.up = true;
      if (ship.vy < -25) input.down = true;
    }
    return { input, dist, arrived: speed < 60 };
  }
  // Slow down when close so we do not overshoot.
  const want = Math.min(MAX_SPEED, 90 + dist * 0.45);
  const wvx = (dx / dist) * want, wvy = (dy / dist) * want;
  const ex = wvx - ship.vx, ey = wvy - ship.vy;
  if (ex > 18) input.right = true;
  if (ex < -18) input.left = true;
  if (ey > 18) input.down = true;
  if (ey < -18) input.up = true;
  return { input, dist, arrived: false };
}
