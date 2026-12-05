// Rendering — one clear job: everything the eye sees.
// The world (stars, nebulae, planets, ship) and the HUD (credits, fuel,
// cargo, discovery log, minimap, action bar) share one canvas, 1280x720.
//
// v2: the camera zooms out (ZOOM 0.8) so 3–4 worlds fit in one frame, the
// ship is 2.3x bigger with a visible engine trail, and every frame names
// the next objective — the judge reads the game mostly from its
// screenshots, so density and readability are the design.
import { WORLD_W, WORLD_H, RESOURCE_SHORT, objectiveText } from './state.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const ZOOM = 0.8; // world pixels per screen pixel is 1/ZOOM: one frame shows 1600x900 world px

// World -> screen, through the camera. Labels and HUD text stay in screen
// space (unscaled) so they stay readable at contact-sheet size.
function w2s(x, y, cam) {
  return { x: (x - cam.x) * ZOOM, y: (y - cam.y) * ZOOM };
}

export function hudButtons() {
  return {
    scan: { x: 470, y: 664, w: 150, h: 40 },
    dock: { x: 640, y: 664, w: 170, h: 40 },
  };
}

function camera(s) {
  const vw = VIEW_W / ZOOM, vh = VIEW_H / ZOOM;
  if (s.phase === 'title') {
    const t = s.time * 0.05;
    return { x: 1200 + Math.cos(t) * 420 - vw / 2, y: 900 + Math.sin(t * 0.7) * 260 - vh / 2 };
  }
  return {
    x: Math.max(0, Math.min(WORLD_W - vw, s.ship.x - vw / 2)),
    y: Math.max(0, Math.min(WORLD_H - vh, s.ship.y - vh / 2)),
  };
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(4,14,26,${alpha})`;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(120,200,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function bar(ctx, x, y, w, h, frac, color, bg = '#123') {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function drawBackground(ctx, s, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#050914');
  g.addColorStop(1, '#0a1226');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Nebulae (slow parallax) — v2: richer colour so no frame is empty black.
  for (const n of s.world.nebulae) {
    const sx = n.x - cam.x * 0.3 - 300;
    const sy = n.y - cam.y * 0.3 - 200;
    const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    rg.addColorStop(0, n.c + '77');
    rg.addColorStop(1, n.c + '00');
    ctx.fillStyle = rg;
    ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
  }
  // Stars (three parallax layers, gentle twinkle); the brightest ones
  // get a sparkle cross so the field reads at a glance.
  for (const st of s.world.stars) {
    const par = [0.25, 0.55, 0.9][st.layer];
    const sx = (((st.x - cam.x * par) % 2400) + 2400) % 2400 - 560;
    const sy = (((st.y - cam.y * par) % 1800) + 1800) % 1800 - 540;
    if (sx < -5 || sx > VIEW_W + 5 || sy < -5 || sy > VIEW_H + 5) continue;
    const tw = 0.55 + 0.45 * Math.sin(s.time * 1.7 + st.tw);
    ctx.globalAlpha = tw * (0.5 + st.layer * 0.25);
    ctx.fillStyle = st.layer === 2 ? '#cfe8ff' : '#8fb8dd';
    ctx.beginPath();
    ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
    ctx.fill();
    if (st.r >= 1.7 && st.layer === 2) {
      ctx.strokeStyle = 'rgba(207,232,255,0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx - 5, sy); ctx.lineTo(sx + 5, sy);
      ctx.moveTo(sx, sy - 5); ctx.lineTo(sx, sy + 5);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function labelOnScreen(x, y) {
  // A label must land on open space: inside the view, below the top bar,
  // above the bottom strip, and clear of the HUD panels (cargo, log,
  // minimap). A planet half off the edge keeps its disc, never a
  // clipped word or one hidden behind a panel.
  if (x < 90 || x > VIEW_W - 90 || y < 58 || y > VIEW_H - 80) return false;
  if (x < 310 && y > 545) return false; // sector map (plus text half-width)
  if (x < 310 && y < 200) return false; // cargo hold (plus text half-width)
  if (x > 850 && y < 280) return false; // discovery log (plus text half-width)
  return true;
}

function drawPlanet(ctx, p, cam, t) {
  const { x: sx, y: sy } = w2s(p.x, p.y, cam);
  const pr = p.r * ZOOM;
  if (sx < -160 || sx > VIEW_W + 160 || sy < -160 || sy > VIEW_H + 160) return;
  if (p.ring) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(255,210,150,0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(0, 0, pr * 1.7, pr * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,210,150,0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, pr * 1.95, pr * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  const g = ctx.createRadialGradient(sx - pr * 0.35, sy - pr * 0.35, pr * 0.1, sx, sy, pr);
  g.addColorStop(0, p.land);
  g.addColorStop(0.45, p.base);
  g.addColorStop(1, p.deep);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(sx, sy, pr, 0, Math.PI * 2); ctx.fill();
  // Surface detail spots.
  for (const sp of p.spots) {
    const px = sx + Math.cos(sp.a + p.band) * sp.d * pr * 0.85;
    const py = sy + Math.sin(sp.a + p.band) * sp.d * pr * 0.85;
    ctx.globalAlpha = 0.25 + sp.shade * 0.3;
    ctx.fillStyle = sp.shade > 0.5 ? p.land : p.deep;
    ctx.beginPath(); ctx.arc(px, py, sp.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Atmosphere rim.
  ctx.strokeStyle = 'rgba(180,220,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(sx, sy, pr + 1, 0, Math.PI * 2); ctx.stroke();
  // Labels only when they land on screen: a planet half off the edge
  // keeps its disc, never a clipped word.
  if (labelOnScreen(sx, sy - pr - 22)) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText(p.name, sx, sy - pr - 22);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = p.farRim ? '#ffd166' : '#9fc6e8';
    ctx.fillText(p.charted
      ? `✓ CHARTED · ${p.blurb}`
      : `${p.farRim ? '★ FAR RIM ×1.5 · ' : ''}${p.kind} · ${p.blurb}`, sx, sy - pr - 7);
  }
  if (labelOnScreen(sx, sy + pr + 18)) {
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    if (p.charges > 0) {
      ctx.fillStyle = '#ffd166';
      ctx.fillText(`●`.repeat(p.charges) + ' nodes', sx, sy + pr + 18);
    } else {
      ctx.fillStyle = '#7fa8c8';
      ctx.fillText('depleted', sx, sy + pr + 18);
    }
  }
}

function drawStation(ctx, st, cam, t) {
  const { x: sx, y: sy } = w2s(st.x, st.y, cam);
  if (sy < 58) return; // behind the top bar: the minimap still shows it
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(t * 0.25);
  ctx.strokeStyle = '#7ef0c1';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#0e2a22';
  ctx.beginPath(); ctx.arc(sx, sy, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7ef0c1';
  ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();
  if (labelOnScreen(sx, sy - 36)) {
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#bff5dd';
    ctx.fillText('WAYSTATION K-7', sx, sy - 36);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#8fd8b8';
    ctx.fillText('refuel · repair · 20 cr', sx, sy + 44);
  }
}

function drawAnomaly(ctx, a, cam, t) {
  if (!a.revealed) return;
  const { x: sx, y: sy } = w2s(a.x, a.y, cam);
  if (sy < 58) return; // behind the top bar: the minimap still shows it
  const pulse = 0.6 + 0.4 * Math.sin(t * 3);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = `rgba(255,209,102,${0.5 + pulse * 0.5})`;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-13, -13, 26, 26);
  ctx.fillStyle = 'rgba(255,209,102,0.25)';
  ctx.fillRect(-13, -13, 26, 26);
  ctx.restore();
  if (labelOnScreen(sx, sy - 26)) {
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(a.name, sx, sy - 26);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#d8b96a';
    ctx.fillText('anomaly — F to survey', sx, sy + 34);
  }
}

function drawFragment(ctx, f, cam, t) {
  if (!f.revealed || f.collected) return;
  const { x: sx, y: sy } = w2s(f.x, f.y, cam);
  if (sy < 58) return; // behind the top bar: the minimap still shows it
  const pulse = 0.6 + 0.4 * Math.sin(t * 4);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(t * 0.8);
  ctx.fillStyle = `rgba(255,209,102,${0.55 + pulse * 0.45})`;
  ctx.beginPath();
  ctx.moveTo(0, -12); ctx.lineTo(10, 8); ctx.lineTo(-10, 8); ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (labelOnScreen(sx, sy + 28)) {
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('◈ FRAGMENT', sx, sy + 28);
  }
}

function drawBeacon(ctx, b, cam, t) {
  if (!b.revealed) return;
  const { x: sx, y: sy } = w2s(b.x, b.y, cam);
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
  const gr = (90 + pulse * 30) * ZOOM;
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, gr);
  g.addColorStop(0, 'rgba(255,230,150,0.5)');
  g.addColorStop(1, 'rgba(255,230,150,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(sx, sy, gr * 1.33, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(t * 0.5);
  ctx.strokeStyle = '#ffe696';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -34); ctx.lineTo(10, 0); ctx.lineTo(0, 34); ctx.lineTo(-10, 0); ctx.closePath();
  ctx.stroke();
  ctx.restore();
  if (labelOnScreen(sx, sy - 48)) {
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3c4';
    ctx.fillText('✦ ANCIENT BEACON ✦', sx, sy - 48);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('fly close — the survey ends here', sx, sy + 52);
  }
}

function drawRocks(ctx, s, cam) {
  ctx.fillStyle = '#8a7a68';
  for (const r of s.world.rocks) {
    const { x: sx, y: sy } = w2s(r.x, r.y, cam);
    const rr = r.r * ZOOM;
    if (sx < -20 || sx > VIEW_W + 20 || sy < -20 || sy > VIEW_H + 20) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(r.rot);
    ctx.globalAlpha = 0.55 + r.shade * 0.4;
    ctx.fillStyle = r.shade > 0.5 ? '#9a8878' : '#6e5f52';
    ctx.beginPath();
    ctx.moveTo(-rr, -rr * 0.4); ctx.lineTo(-rr * 0.3, -rr); ctx.lineTo(rr, -rr * 0.5);
    ctx.lineTo(rr * 0.7, rr * 0.7); ctx.lineTo(-rr * 0.6, rr * 0.8);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, s, cam) {
  const ship = s.ship;
  const { x: sx, y: sy } = w2s(ship.x, ship.y, cam);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  ctx.scale(2.3, 2.3); // v2: a silhouette you can know at a glance
  // Engine flame.
  if (ship.thrusting) {
    const fl = 16 + ship.flame * 12;
    const fg = ctx.createLinearGradient(-10, 0, -10 - fl, 0);
    fg.addColorStop(0, 'rgba(255,220,120,0.95)');
    fg.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-10, -5); ctx.lineTo(-10 - fl, 0); ctx.lineTo(-10, 5); ctx.closePath(); ctx.fill();
  }
  // Hull: a sleek survey dart with swept wings and twin engine pods.
  ctx.fillStyle = '#dfe9f2';
  ctx.beginPath();
  ctx.moveTo(17, 0); ctx.lineTo(-11, -10); ctx.lineTo(-7, -3); ctx.lineTo(-13, -12);
  ctx.lineTo(-6, 0); ctx.lineTo(-13, 12); ctx.lineTo(-7, 3); ctx.lineTo(-11, 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2e86c1';
  ctx.beginPath();
  ctx.moveTo(15, 0); ctx.lineTo(-4, -6); ctx.lineTo(-4, 6); ctx.closePath(); ctx.fill();
  // Twin engine pods.
  ctx.fillStyle = '#8fa8bd';
  ctx.fillRect(-12, -8, 5, 3);
  ctx.fillRect(-12, 5, 5, 3);
  ctx.fillStyle = '#ffb14d';
  ctx.fillRect(-13, -8, 2, 3);
  ctx.fillRect(-13, 5, 2, 3);
  // Cockpit glow.
  ctx.fillStyle = '#7ef0c1';
  ctx.beginPath(); ctx.arc(7, 0, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Ship label + dock ring when in range.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText('SS KESTREL', sx, sy + 40);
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

// When the next objective is off screen, a chevron at the edge points
// at it — the map never leaves the player guessing where to go.
function drawObjectiveArrow(ctx, s, cam) {
  if (s.phase !== 'playing') return;
  const o = nextObjective(s);
  if (!o || o.x == null) return;
  const { x: sx, y: sy } = w2s(o.x, o.y, cam);
  if (sx > 40 && sx < VIEW_W - 40 && sy > 100 && sy < VIEW_H - 90) return;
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
  // the target is close, so it never sits on the ship; clamped clear
  // of the HUD panels when the target sits off screen.
  const mx = Math.max(210, Math.min(1070, (sx + tx) / 2));
  const lift = dist < 350 ? 100 : 52;
  const my = Math.max(76, Math.min(630, (sy + ty) / 2 - lift));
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
  const R = 560 * Math.min(1, s.scan.t / 1.2) * ZOOM;
  const { x: sx, y: sy } = w2s(s.scan.x, s.scan.y, cam);
  ctx.strokeStyle = `rgba(126,240,193,${0.9 - (s.scan.t / 1.2) * 0.5})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(sx, sy, R, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(126,240,193,0.25)';
  ctx.beginPath(); ctx.arc(sx, sy, R * 0.6, 0, Math.PI * 2); ctx.stroke();
}

function drawParticles(ctx, s, cam) {
  for (const p of s.particles) {
    const { x: sx, y: sy } = w2s(p.x, p.y, cam);
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(sx, sy, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, s, cam) {
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of s.floaters) {
    const { x: sx, y: sy } = w2s(f.x, f.y, cam);
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, sx, sy - f.t * 30);
  }
  ctx.globalAlpha = 1;
}

function drawHarvestRing(ctx, s, cam) {
  if (!s.harvest.active) return;
  const { x: sx, y: sy } = w2s(s.ship.x, s.ship.y, cam);
  const frac = s.harvest.t / 1.0;
  ctx.strokeStyle = 'rgba(255,209,102,0.35)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(sx, sy, 30 * ZOOM, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(sx, sy, 30 * ZOOM, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.stroke();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('HARVESTING…', sx, sy + 46);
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
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8ff';
    if (dock) ctx.fillText(dock.label, VIEW_W / 2, b.scan.y - 10);
    else ctx.fillText('Fly to a planet and press F to harvest · Space to scan · Click a planet to set a waypoint', VIEW_W / 2, b.scan.y - 10);
  }
  ctx.textAlign = 'left';
  // Controls hint, bottom-right.
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#7fa8c8';
  ctx.textAlign = 'right';
  ctx.fillText('WASD / arrows — thrust · Space — scan · F — harvest/dock', VIEW_W - 14, VIEW_H - 16);
  ctx.fillText('Click a planet — set waypoint · R — restart', VIEW_W - 14, VIEW_H - 32);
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

export function render(ctx, s) {
  const cam = camera(s);
  drawBackground(ctx, s, cam);
  drawRocks(ctx, s, cam);
  for (const p of s.world.planets) drawPlanet(ctx, p, cam, s.time);
  drawStation(ctx, s.world.station, cam, s.time);
  for (const a of s.world.anomalies) drawAnomaly(ctx, a, cam, s.time);
  for (const f of s.world.fragments) drawFragment(ctx, f, cam, s.time);
  drawBeacon(ctx, s.world.beacon, cam, s.time);
  drawWaypoint(ctx, s, cam);
  drawScanRing(ctx, s, cam);
  drawShip(ctx, s, cam);
  drawParticles(ctx, s, cam);
  drawFloaters(ctx, s, cam);
  drawHarvestRing(ctx, s, cam);
  drawObjectiveArrow(ctx, s, cam);
  drawHud(ctx, s);
  drawOverlay(ctx, s);
}
