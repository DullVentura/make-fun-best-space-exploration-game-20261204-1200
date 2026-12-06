// Background — one clear job: the sky behind the game: gradient, nebulae,
// parallax stars, and the sector's sun, HELIOS PRIME. The v2 frames were
// empty black in the middle because the sector had no star at all; the sun
// anchors the composition and gives the asteroid belt something to orbit.
import { VIEW_W, VIEW_H, w2s, ZOOM, labelOnScreen } from './canvas.js';

export function drawBackground(ctx, s, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#050914');
  g.addColorStop(1, '#0a1226');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Nebulae (slow parallax) — richer colour so no frame is empty black.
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

// HELIOS PRIME, the sector's sun: a hot core, a warm glow and slow corona
// rays. The glow is tight (fades by ~200 world px) so a ship flying past
// it keeps its silhouette; the rays spin slowly but are thin lines, so
// they never collapse into a shape the way a rotated diamond did in v2.
export function drawSun(ctx, sun, cam, t) {
  const { x: sx, y: sy } = w2s(sun.x, sun.y, cam);
  if (sx < -260 || sx > VIEW_W + 260 || sy < -260 || sy > VIEW_H + 260) return;
  const pulse = 0.85 + 0.15 * Math.sin(t * 0.9);
  const R = 200 * ZOOM * pulse;
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, R);
  g.addColorStop(0, 'rgba(255,214,120,0.55)');
  g.addColorStop(0.35, 'rgba(255,160,60,0.22)');
  g.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, R, 0, Math.PI * 2);
  ctx.fill();
  // Corona rays.
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(t * 0.05);
  ctx.strokeStyle = 'rgba(255,205,110,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r0 = 46 * ZOOM, r1 = (66 + (i % 2) * 16) * ZOOM;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();
  // Core: bright disc with a hot centre.
  const cg = ctx.createRadialGradient(sx - 8, sy - 8, 2, sx, sy, 46 * ZOOM);
  cg.addColorStop(0, '#fff7d6');
  cg.addColorStop(0.55, '#ffd166');
  cg.addColorStop(1, '#ff8c2e');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(sx, sy, 46 * ZOOM, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,160,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, 46 * ZOOM, 0, Math.PI * 2);
  ctx.stroke();
  if (labelOnScreen(sx, sy + 46 * ZOOM + 18)) {
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('HELIOS PRIME', sx, sy + 46 * ZOOM + 18);
  }
}
