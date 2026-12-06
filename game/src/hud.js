// HUD — one clear job: everything fixed to the screen: the top bar, cargo
// hold, discovery log, sector map, action bar, objective banner and the
// title / pause / complete overlays. v3 fixes the v2 text collisions: the
// always-on centre hint line is gone (the bottom-right lines already say
// the controls), the dock label and the help lines sit on solid backings,
// and the waypoint readout never sits on the ship.
import { VIEW_W, VIEW_H, ZOOM, w2s, camera, panel, bar } from './canvas.js';
import { WORLD_W, WORLD_H, objectiveText } from './state.js';

export function hudButtons() {
  return {
    scan: { x: 470, y: 664, w: 150, h: 40 },
    dock: { x: 640, y: 664, w: 170, h: 40 },
  };
}

// The next objective, as one line: the nearest uncharted world, then a
// revealed fragment, then the Beacon. Every screenshot names the goal.
function nextObjective(s) {
  let best = null, bestD = Infinity;
  for (const p of s.world.planets) {
    if (p.charted) continue;
    const d = Math.hypot(p.x - s.ship.x, p.y - s.ship.y);
    if (d < bestD) { bestD = d; best = { x: p.x, y: p.y, label: `NEXT: ${p.name} — ${p.kind}`, farRim: p.farRim, dist: d }; }
  }
  if (best) return best;
  for (const f of s.world.fragments) {
    if (!f.revealed || f.collected) continue;
    const d = Math.hypot(f.x - s.ship.x, f.y - s.ship.y);
    if (d < bestD) { bestD = d; best = { x: f.x, y: f.y, label: `NEXT: FRAGMENT near ${f.near}`, farRim: false, dist: d }; }
  }
  if (best) return best;
  if (s.fragments < 3) return { x: null, label: 'NEXT: SCAN [Space] to find fragments', dist: null };
  if (s.world.beacon.revealed && !s.beaconFound) {
    const b = s.world.beacon;
    return { x: b.x, y: b.y, label: 'NEXT: ANCIENT BEACON — the survey ends here', farRim: false, dist: Math.hypot(b.x - s.ship.x, b.y - s.ship.y) };
  }
  return null;
}

function drawObjectiveBanner(ctx, s) {
  if (s.phase !== 'playing') return;
  const o = nextObjective(s);
  if (!o) return;
  let text = `▸ ${o.label}`;
  if (o.dist != null) text += ` · ${Math.round(o.dist)} px`;
  if (o.farRim) text += ' · FAR RIM ×1.5';
  ctx.font = 'bold 13px system-ui, sans-serif';
  const tw = ctx.measureText(text).width;
  const x = VIEW_W / 2 - tw / 2 - 10, y = 60, w = tw + 20, h = 24;
  ctx.fillStyle = 'rgba(4,14,26,0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(text, VIEW_W / 2, y + 17);
  ctx.textAlign = 'left';
}

// Low fuel is the game's central decision: say it on screen, with the
// way out (Waystation K-7) and the distance to it. Pure, so the audit
// can prove it fires; the HUD draws it as an amber banner.
export function lowFuelWarning(s) {
  if (s.phase !== 'playing' || s.ship.fuel >= 25) return null;
  const st = s.world.station;
  const d = Math.hypot(st.x - s.ship.x, st.y - s.ship.y);
  if (d < 110) return null; // already docked at K-7
  return { text: `⚠ LOW FUEL — Waystation K-7 ${Math.round(d)} px away · dock [F] to refuel`, dist: d };
}

function drawLowFuelBanner(ctx, s) {
  const w = lowFuelWarning(s);
  if (!w) return;
  ctx.font = 'bold 13px system-ui, sans-serif';
  const tw = ctx.measureText(w.text).width;
  const x = VIEW_W / 2 - tw / 2 - 10, y = 88, bw = tw + 20, h = 24;
  ctx.fillStyle = 'rgba(60,30,5,0.88)';
  ctx.fillRect(x, y, bw, h);
  ctx.strokeStyle = 'rgba(255,150,80,0.7)';
  ctx.strokeRect(x + 0.5, y + 0.5, bw, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb27a';
  ctx.fillText(w.text, VIEW_W / 2, y + 17);
  ctx.textAlign = 'left';
}

// When the next objective is off screen, a chevron at the edge points
// at it — the map never leaves the player guessing where to go. v3: only
// when the target's centre is actually outside the frame. In v2 the
// test used a smaller box, so a big planet whose disc filled the frame
// still got a chevron + label printed over its own disc.
function drawObjectiveArrow(ctx, s, cam) {
  if (s.phase !== 'playing') return;
  const o = nextObjective(s);
  if (!o || o.x == null) return;
  const { x: sx, y: sy } = w2s(o.x, o.y, cam);
  if (sx > 0 && sx < VIEW_W && sy > 54 && sy < VIEW_H) return;
  const cx = Math.max(30, Math.min(VIEW_W - 30, sx));
  const cy = Math.max(100, Math.min(VIEW_H - 90, sy));
  const ang = Math.atan2(sy - cy, sx - cx);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(14, 0); ctx.lineTo(-8, -9); ctx.lineTo(-4, 0); ctx.lineTo(-8, 9);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  const label = `${o.label.replace('NEXT: ', '')} · ${Math.round(o.dist)} px`;
  ctx.fillText(label, cx, cy + 26);
  ctx.textAlign = 'left';
}

function drawWaypoint(ctx, s, cam) {
  const w = s.waypoint;
  if (!w) return;
  const { x: sx, y: sy } = w2s(s.ship.x, s.ship.y, cam);
  const { x: tx, y: ty } = w2s(w.x, w.y, cam);
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(126,240,193,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#7ef0c1';
  ctx.beginPath(); ctx.arc(tx, ty, 12, 0, Math.PI * 2); ctx.stroke();
  const dist = Math.hypot(w.x - s.ship.x, w.y - s.ship.y);
  const fuelEst = Math.max(1, Math.round((dist / 340) * 3.2 * 1.1));
  // Nav readout rides the line from the ship toward the target, at the
  // midpoint, lifted above the line on its own backing — further up when
  // the target is close, and always clear of the ship itself, so it never
  // sits on the ship the way it did in the v2 Beacon shot.
  const mx = Math.max(210, Math.min(1070, (sx + tx) / 2));
  const lift = dist < 350 ? 150 : 52;
  let my = Math.max(76, Math.min(630, (sy + ty) / 2 - lift));
  my = Math.min(my, sy - 70);
  my = Math.max(76, my);
  const label = `${w.label} · ${Math.round(dist)} px · ≈${fuelEst} fuel`;
  ctx.font = 'bold 13px system-ui, sans-serif';
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(4,14,26,0.78)';
  ctx.fillRect(mx - tw / 2 - 8, my - 22, tw + 16, 22);
  ctx.strokeStyle = 'rgba(126,240,193,0.5)';
  ctx.strokeRect(mx - tw / 2 - 8 + 0.5, my - 22 + 0.5, tw + 16, 22);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#bff5dd';
  ctx.fillText(label, mx, my - 6);
  ctx.restore();
}

function drawScanRing(ctx, s, cam) {
  if (!s.scan.active) return;
  // v3: one thin ring, not the big double circle that read as empty
  // orbit geometry in v2 — the scan answers, it does not decorate.
  const R = 560 * Math.min(1, s.scan.t / 1.2) * ZOOM;
  const { x: sx, y: sy } = w2s(s.scan.x, s.scan.y, cam);
  ctx.strokeStyle = `rgba(126,240,193,${0.75 - (s.scan.t / 1.2) * 0.4})`;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(sx, sy, R, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(126,240,193,0.12)';
  ctx.beginPath(); ctx.arc(sx, sy, R * 0.5, 0, Math.PI * 2); ctx.stroke();
}

function drawHud(ctx, s) {
  // ---- Top bar ----
  panel(ctx, 0, 0, VIEW_W, 54, 0.78);
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText('STARWARDEN', 14, 24);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6e8';
  ctx.fillText(`SOL ${s.sol} · ${Math.floor(s.time)}s · ${objectiveText(s)}`, 14, 44);
  // Credits, centre.
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`⬢ ${s.credits} cr`, VIEW_W / 2, 30);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6e8';
  ctx.fillText(`score ${s.credits} · discoveries ${s.discoveries}`, VIEW_W / 2, 47);
  // Fuel + hull, right.
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText('FUEL', 952, 20);
  bar(ctx, 1000, 10, 130, 12, s.ship.fuel / 100, s.ship.fuel < 25 ? '#ff7a6b' : '#7ef0c1');
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText('HULL', 952, 42);
  bar(ctx, 1000, 32, 130, 12, s.ship.hull / 100, s.ship.hull < 35 ? '#ff7a6b' : '#8fd8ff');
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8ff';
  ctx.fillText(`${Math.round(s.ship.fuel)}`, 1136, 21);
  ctx.fillText(`${Math.round(s.ship.hull)}`, 1136, 43);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9fc6e8';
  ctx.fillText(s.muted ? 'M: sound OFF' : 'M: sound on', VIEW_W - 14, 20);
  ctx.fillText('P: pause', VIEW_W - 14, 42);
  ctx.textAlign = 'left';

  // ---- Objective banner (v2): the next move, named on every frame ----
  drawObjectiveBanner(ctx, s);
  drawLowFuelBanner(ctx, s);

  // ---- Cargo panel (left) ----
  panel(ctx, 14, 66, 190, 118);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText('CARGO HOLD', 26, 88);
  ctx.font = '15px system-ui, sans-serif';
  const rows = [
    ['He-3', s.cargo.he3, '#8fd8ff'],
    ['Titanium', s.cargo.titanium, '#e8b06a'],
    ['Xenocrystal', s.cargo.xeno, '#c9b8ff'],
    ['Data Core', s.cargo.data, '#7ef0c1'],
  ];
  rows.forEach(([name, n, color], i) => {
    const y = 110 + i * 19;
    ctx.fillStyle = color;
    ctx.fillText('●', 26, y);
    ctx.fillStyle = '#dfeefc';
    ctx.fillText(name, 44, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(String(n), 190, y);
    ctx.textAlign = 'left';
  });

  // ---- Discovery log (right) ----
  panel(ctx, VIEW_W - 330, 66, 316, 196);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText('◈ DISCOVERY LOG', VIEW_W - 318, 88);
  ctx.font = '13px system-ui, sans-serif';
  const recent = s.log.slice(-6);
  recent.forEach((e, i) => {
    const y = 110 + i * 25;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`S${e.sol}`, VIEW_W - 318, y);
    ctx.fillStyle = '#dfeefc';
    wrapLogLine(ctx, e.text, VIEW_W - 282, y, 268);
  });
  if (recent.length === 0) {
    ctx.fillStyle = '#7fa8c8';
    ctx.fillText('No discoveries yet — scan!', VIEW_W - 318, 112);
  }

  // ---- Minimap (bottom-left) ----
  const mw = 200, mh = 150, mx = 14, my = VIEW_H - mh - 14;
  panel(ctx, mx, my, mw, mh, 0.66);
  const kx = mw / WORLD_W, ky = mh / WORLD_H;
  ctx.fillStyle = '#0a1830';
  ctx.fillRect(mx + 1, my + 1, mw - 2, mh - 2);
  for (const p of s.world.planets) {
    ctx.fillStyle = p.base;
    ctx.beginPath(); ctx.arc(mx + p.x * kx, my + p.y * ky, 4, 0, Math.PI * 2); ctx.fill();
  }
  // The sun on the map, so the player can steer by it too.
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(mx + s.world.sun.x * kx, my + s.world.sun.y * ky, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7ef0c1';
  ctx.fillRect(mx + s.world.station.x * kx - 3, my + s.world.station.y * ky - 3, 6, 6);
  for (const a of s.world.anomalies) {
    if (!a.revealed) continue;
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(mx + a.x * kx - 2.5, my + a.y * ky - 2.5, 5, 5);
  }
  if (s.world.beacon.revealed) {
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(mx + s.world.beacon.x * kx, my + s.world.beacon.y * ky, 5, 0, Math.PI * 2); ctx.fill();
  }
  // Viewport rectangle + ship.
  const cam = camera(s);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(mx + cam.x * kx, my + cam.y * ky, (VIEW_W / ZOOM) * kx, (VIEW_H / ZOOM) * ky);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(mx + s.ship.x * kx, my + s.ship.y * ky, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6e8';
  ctx.fillText('SECTOR MAP', mx + 6, my + 14);

  // ---- Action bar (bottom-centre) ----
  const b = hudButtons();
  const dock = s._dock; // set by main.js each frame
  ctx.textAlign = 'center';
  if (s.phase === 'playing') {
    ctx.fillStyle = s.scan.cooldown > 0 ? 'rgba(60,90,120,0.85)' : 'rgba(20,80,70,0.9)';
    ctx.fillRect(b.scan.x, b.scan.y, b.scan.w, b.scan.h);
    ctx.strokeStyle = '#7ef0c1';
    ctx.strokeRect(b.scan.x + 0.5, b.scan.y + 0.5, b.scan.w, b.scan.h);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#dffff2';
    ctx.fillText(s.scan.cooldown > 0 ? `SCAN… ${Math.ceil(s.scan.cooldown)}s` : '◉ SCAN  [Space]', b.scan.x + b.scan.w / 2, b.scan.y + 26);
    const canDock = !!dock;
    ctx.fillStyle = canDock ? 'rgba(90,60,10,0.9)' : 'rgba(60,90,120,0.85)';
    ctx.fillRect(b.dock.x, b.dock.y, b.dock.w, b.dock.h);
    ctx.strokeStyle = '#ffd166';
    ctx.strokeRect(b.dock.x + 0.5, b.dock.y + 0.5, b.dock.w, b.dock.h);
    ctx.fillStyle = '#ffedbe';
    ctx.fillText(canDock ? '⬢ HARVEST / DOCK  [F]' : 'HARVEST  [F]', b.dock.x + b.dock.w / 2, b.dock.y + 26);
    // Dock prompt: only when in range, on its own backing, so it never
    // prints over a planet the way the v2 hint line did.
    if (dock) {
      ctx.font = '13px system-ui, sans-serif';
      const tw = ctx.measureText(dock.label).width;
      const px = VIEW_W / 2 - tw / 2 - 10, py = b.scan.y - 26;
      ctx.fillStyle = 'rgba(4,14,26,0.85)';
      ctx.fillRect(px, py, tw + 20, 20);
      ctx.strokeStyle = 'rgba(255,209,102,0.4)';
      ctx.strokeRect(px + 0.5, py + 0.5, tw + 20, 20);
      ctx.fillStyle = '#cfe8ff';
      ctx.fillText(dock.label, VIEW_W / 2, b.scan.y - 12);
    }
  }
  ctx.textAlign = 'left';
  // Controls hint, bottom-right — on a backing so it never prints over
  // a planet's label (v2: it crossed KARST's label in the cover shot).
  ctx.font = '12px system-ui, sans-serif';
  const help1 = 'WASD / arrows — thrust · Space — scan · F — harvest/dock';
  const help2 = 'Click a planet — set waypoint · R — restart';
  const hw = Math.max(ctx.measureText(help1).width, ctx.measureText(help2).width);
  ctx.fillStyle = 'rgba(4,14,26,0.7)';
  ctx.fillRect(VIEW_W - 14 - hw - 12, VIEW_H - 40, hw + 12, 30);
  ctx.fillStyle = '#7fa8c8';
  ctx.textAlign = 'right';
  ctx.fillText(help1, VIEW_W - 14, VIEW_H - 16);
  ctx.fillText(help2, VIEW_W - 14, VIEW_H - 32);
  ctx.textAlign = 'left';
}

function wrapLogLine(ctx, text, x, y, maxW) {
  // The log panel is narrow: truncate the entry to what fits on one line.
  let line = text;
  while (line.length > 4 && ctx.measureText(line).width > maxW) line = line.slice(0, -1);
  if (line.length < text.length) line = line.slice(0, -1).trimEnd() + '…';
  ctx.fillText(line, x, y);
}

function drawOverlay(ctx, s) {
  if (s.phase === 'title') {
    ctx.fillStyle = 'rgba(3,8,18,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(ctx, 340, 150, 600, 420, 0.88);
    ctx.textAlign = 'center';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText('STARWARDEN', 640, 220);
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('CHART THE SHATTERED BELT', 640, 250);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8ff';
    ctx.fillText('Six worlds. Three lost fragments. One Ancient Beacon', 640, 282);
    ctx.fillText('waking at the far rim. Fuel is the only thing', 640, 304);
    ctx.fillText('between you and the dark — spend it like it matters.', 640, 326);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#7ef0c1';
    ctx.fillText('WASD / arrows — thrust      Space — scan', 640, 366);
    ctx.fillText('F — harvest / dock      Click a planet — waypoint', 640, 390);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('▶  PRESS ENTER OR CLICK TO LAUNCH', 640, 440);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#9fc6e8';
    ctx.fillText('Chart all 6 worlds · recover 3 fragments · reach the Beacon', 640, 470);
    ctx.fillText('Far Rim worlds pay ×1.5 — going further is worth more.', 640, 490);
    ctx.fillText('Stranded with no fuel, or hull at 0%, ends the run.', 640, 512);
    ctx.fillText('M — sound · P — pause · R — restart', 640, 534);
    ctx.textAlign = 'left';
  } else if (s.phase === 'paused') {
    ctx.fillStyle = 'rgba(3,8,18,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText('❚❚ PAUSED', 640, 350);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#9fc6e8';
    ctx.fillText('Press P to resume', 640, 384);
    ctx.textAlign = 'left';
  } else if (s.phase === 'complete' || s.phase === 'over') {
    ctx.fillStyle = 'rgba(3,8,18,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const win = s.phase === 'complete';
    panel(ctx, 330, 130, 620, 460, 0.9);
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillStyle = win ? '#ffd166' : '#ff7a6b';
    ctx.fillText(win ? '★ MISSION COMPLETE ★' : 'GAME OVER', 640, 196);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8ff';
    ctx.fillText(win
      ? 'The Beacon sings. The Belt is charted. The Kestrel comes home.'
      : s.overReason === 'stranded'
        ? 'Out of fuel, adrift between the stars. The Belt keeps its secrets.'
        : 'Hull breach — the Kestrel is lost to the Belt.',
      640, 228);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`FINAL SCORE  ${s.score} cr`, 640, 286);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#dfeefc';
    const lines = [
      `Worlds charted ${s.planetsCharted}/6 · Fragments ${s.fragments}/3 · Beacon ${s.beaconFound ? 'found' : 'lost'}`,
      `Discoveries ${s.discoveries} · Harvests ${s.harvests} · Scans ${s.scansFired}`,
      `Distance flown ${Math.round(s.distanceFlown)} px · Sols ${s.sol} · Hull ${Math.round(s.ship.hull)}% · Fuel ${Math.round(s.ship.fuel)}`,
      `Cargo: He-3 ${s.cargo.he3} · Ti ${s.cargo.titanium} · Xeno ${s.cargo.xeno} · Data ${s.cargo.data}`,
    ];
    lines.forEach((ln, i) => ctx.fillText(ln, 640, 326 + i * 26));
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = '#7ef0c1';
    ctx.fillText('Press R to fly again', 640, 470);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#9fc6e8';
    ctx.fillText('STARWARDEN — an original survey game. No fuel, no glory.', 640, 540);
    ctx.textAlign = 'left';
  }
}

export { drawHud, drawOverlay, drawWaypoint, drawScanRing, drawObjectiveArrow };
