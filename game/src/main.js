// Boot + loop — one clear job: own the frame, the phases and the wiring.
// update() is pure-ish (state + dt + input) so the audit can drive it
// without a browser; render() only reads.
import { newGame, solOf, addLog, FUEL_MAX } from './state.js';
import { updateShip } from './ship.js';
import { fireScan, updateScan, updateFragments } from './scan.js';
import { nearestDockable, dockLabel, startHarvest, updateHarvest, updateRocks } from './harvest.js';
import { render, hudButtons, VIEW_W, VIEW_H, ZOOM } from './render.js';
import { newInput, bindInput } from './input.js';
import { ensureAudio, playScan, playHarvest, playDiscovery, playThud, playClick, playWin } from './audio.js';
import { applyShot } from './shots.js';
import { runAudit } from './audit.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261204);
let s = newGame(seed);
const input = newInput();
bindInput(input, canvas);

function screenToWorld(sx, sy, state) {
  const camX = Math.max(0, Math.min(2400 - VIEW_W / ZOOM, state.ship.x - VIEW_W / (2 * ZOOM)));
  const camY = Math.max(0, Math.min(1800 - VIEW_H / ZOOM, state.ship.y - VIEW_H / (2 * ZOOM)));
  return { x: sx / ZOOM + camX, y: sy / ZOOM + camY };
}

function handleClick(state) {
  const c = input.clicked;
  if (!c) return;
  input.clicked = null;
  ensureAudio();
  if (state.phase === 'title') { state.phase = 'playing'; playClick(); return; }
  if (state.phase === 'complete' || state.phase === 'over') return;
  if (state.phase !== 'playing') return;
  const b = hudButtons();
  if (c.x >= b.scan.x && c.x <= b.scan.x + b.scan.w && c.y >= b.scan.y && c.y <= b.scan.y + b.scan.h) {
    if (fireScan(state)) playScan();
    return;
  }
  if (c.x >= b.dock.x && c.x <= b.dock.x + b.dock.w && c.y >= b.dock.y && c.y <= b.dock.y + b.dock.h) {
    if (startHarvest(state)) playHarvest();
    return;
  }
  // Click a planet / site / station: set a waypoint. Anywhere else: clear it.
  const w = screenToWorld(c.x, c.y, state);
  const targets = [
    ...state.world.planets.map((p) => ({ x: p.x, y: p.y, r: p.r + 20, label: p.name })),
    { x: state.world.station.x, y: state.world.station.y, r: 50, label: 'WAYSTATION K-7' },
    ...state.world.anomalies.filter((a) => a.revealed).map((a) => ({ x: a.x, y: a.y, r: 40, label: a.name })),
    ...(state.world.beacon.revealed ? [{ x: state.world.beacon.x, y: state.world.beacon.y, r: 60, label: 'ANCIENT BEACON' }] : []),
  ];
  const hit = targets.find((t) => Math.hypot(t.x - w.x, t.y - w.y) < t.r);
  if (hit) { state.waypoint = { x: hit.x, y: hit.y, label: hit.label }; playClick(); }
  else state.waypoint = null;
}

export function update(state, dt, inp) {
  if (state.phase === 'paused') return;
  if (state.phase !== 'playing') return;
  if (!state.frozen) {
    state.time += dt;
    state.sol = solOf(state);
  }
  const prevDisc = state.discoveries;
  const prevFuel = state.ship.fuel;
  updateShip(state, dt, inp);
  updateScan(state, dt);
  updateFragments(state);
  updateHarvest(state, dt);
  updateRocks(state, dt);
  // Particles + floaters age.
  for (const p of state.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  state.particles = state.particles.filter((p) => p.t < p.life);
  for (const f of state.floaters) f.t += dt;
  state.floaters = state.floaters.filter((f) => f.t < 1.4);
  if (state.discoveries > prevDisc && state.discoveries > 0) playDiscovery();
  // Dock prompt for the HUD (recomputed every frame).
  const dock = nearestDockable(state);
  state._dock = dock ? { ...dock, label: dockLabel(state, dock) } : null;
  // Win: all worlds charted and the Beacon reached.
  if (state.planetsCharted >= 6 && state.beaconFound && state.phase === 'playing') {
    state.phase = 'complete';
    const bonus = 400 + Math.round(state.ship.fuel) * 2;
    state.score = state.credits + bonus;
    addLog(state, `Survey complete! Fuel bonus +${bonus} cr.`);
    playWin();
    return;
  }
  // Lose: stranded (no fuel, barely moving) or destroyed.
  if (state.ship.fuel <= 0 && Math.hypot(state.ship.vx, state.ship.vy) < 8 && state.phase === 'playing') {
    state.phase = 'over';
    state.overReason = 'stranded';
    state.score = state.credits;
    addLog(state, 'Out of fuel — adrift in the dark.');
    playThud();
  }
  if (state.ship.hull <= 0 && state.phase === 'playing') {
    state.phase = 'over';
    state.overReason = 'destroyed';
    state.score = state.credits;
  }
  void prevFuel;
}

function consumePressed() {
  const p = input.pressed;
  input.pressed = {};
  return p;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  const pressed = consumePressed();
  if (pressed.Enter && s.phase === 'title') { s.phase = 'playing'; ensureAudio(); playClick(); }
  if (pressed.KeyM) s.muted = !s.muted;
  if (pressed.KeyP && (s.phase === 'playing' || s.phase === 'paused')) {
    s.phase = s.phase === 'playing' ? 'paused' : 'playing';
  }
  if (pressed.KeyR && (s.phase === 'complete' || s.phase === 'over' || s.phase === 'paused')) {
    s = newGame(seed);
    s.phase = 'playing';
  }
  if (s.phase === 'playing') {
    if (pressed.Space || pressed.KeyE) { if (fireScan(s)) playScan(); }
    if (pressed.KeyF) { if (startHarvest(s)) playHarvest(); }
  }
  handleClick(s);
  update(s, dt, input);
  render(ctx, s);
  requestAnimationFrame(frame);
}

// ---- Modes: screenshots (?shot=N) and self-audit (?audit=1) ----
const shot = params.get('shot');
const audit = params.get('audit');
if (shot) {
  applyShot(s, Number(shot));
  s.frozen = true;
  render(ctx, s);
  window.__shotReady = true;
} else if (audit) {
  const result = runAudit(seed);
  const pre = document.getElementById('audit-result');
  if (pre) pre.textContent = JSON.stringify(result, null, 2);
  document.title = 'AUDIT ' + (result.pass ? 'PASS' : 'FAIL');
  window.__auditResult = result;
  window.__shotReady = true;
  render(ctx, s);
} else {
  window.__shotReady = true;
  requestAnimationFrame(frame);
}
