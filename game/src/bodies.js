// Celestial bodies — one clear job: draw the places: planets, the station,
// anomalies, beacon fragments, the Ancient Beacon, and the asteroid belt.
// Labels only land on open space (see canvas.labelOnScreen), so a world
// half off the edge keeps its disc and never a clipped word.
import { VIEW_W, VIEW_H, w2s, ZOOM, labelOnScreen } from './canvas.js';

export function drawPlanet(ctx, p, cam, t, frozen = false) {
  const { x: sx, y: sy } = w2s(p.x, p.y, cam);
  const pr = p.r * ZOOM;
  if (sx < -160 || sx > VIEW_W + 160 || sy < -160 || sy > VIEW_H + 160) return;
  // v3, screenshots only (frozen): a world whose disc is mostly hidden
  // behind a HUD panel (top bar, cargo, log, map, action bar) is skipped
  // outright — a sliver of planet at a corner reads as a rendering bug,
  // and the panel is drawn over it anyway. In live play every world
  // always draws. A graze under 20 px on either side still draws.
  if (frozen) {
    const panels = [
      [0, 0, VIEW_W, 54],
      [14, 66, 190, 118],
      [VIEW_W - 330, 66, 316, 196],
      [14, VIEW_H - 150 - 14, 200, 150],
      [470, 664, 340, 40],
    ];
    for (const [px, py, pw, ph] of panels) {
      const iw = Math.min(sx + pr, px + pw) - Math.max(sx - pr, px);
      const ih = Math.min(sy + pr, py + ph) - Math.max(sy - pr, py);
      if (iw >= 20 && ih >= 20) return;
    }
  }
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
  void t;
}

export function drawStation(ctx, st, cam, t) {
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

export function drawAnomaly(ctx, a, cam, t) {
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

export function drawFragment(ctx, f, cam, t) {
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
  // v3: the label rides ABOVE the marker — below it, the waypoint
  // readout box sat on top of it in the scan shot.
  if (labelOnScreen(sx, sy - 28)) {
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('◈ FRAGMENT', sx, sy - 28);
  }
}

export function drawBeacon(ctx, b, cam, t) {
  if (!b.revealed) return;
  const { x: sx, y: sy } = w2s(b.x, b.y, cam);
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
  const gr = (90 + pulse * 30) * ZOOM;
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, gr);
  g.addColorStop(0, 'rgba(255,230,150,0.5)');
  g.addColorStop(1, 'rgba(255,230,150,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(sx, sy, gr * 1.33, 0, Math.PI * 2); ctx.fill();
  // v3: the diamond no longer rotates. In v2 it spun with t*0.5, so at
  // some frozen screenshot times it rendered as a flat line. The motion
  // now lives in the dashed ring around it (a circle: rotation-safe).
  ctx.save();
  ctx.translate(sx, sy);
  ctx.strokeStyle = '#ffe696';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -34); ctx.lineTo(10, 0); ctx.lineTo(0, 34); ctx.lineTo(-10, 0); ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,240,180,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, -14); ctx.lineTo(5, 0); ctx.lineTo(0, 14); ctx.lineTo(-5, 0); ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(sx, sy);
  ctx.setLineDash([10, 14]);
  ctx.lineDashOffset = -t * 24;
  ctx.strokeStyle = 'rgba(255,230,150,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.stroke();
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

export function drawRocks(ctx, s, cam) {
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
