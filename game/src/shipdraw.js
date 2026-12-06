// Ship drawing — one clear job: the Kestrel itself, its engine flame and
// trail, the floating score texts, and the harvest progress ring.
// v3: the hull is drawn 2.6x (was 2.3x) so the silhouette reads at
// contact-sheet size, and the label drops below the ship only when there
// is room above the bottom strip.
import { VIEW_H, ZOOM, w2s } from './canvas.js';

export function drawShip(ctx, s, cam) {
  const ship = s.ship;
  const { x: sx, y: sy } = w2s(ship.x, ship.y, cam);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  ctx.scale(2.6, 2.6); // v3: a silhouette you can know at a glance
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
  // Ship label: below the ship when there is room, above it when the
  // ship flies low — never on top of the bottom strip or a planet.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText('SS KESTREL', sx, sy > VIEW_H - 120 ? sy - 44 : sy + 44);
}

export function drawParticles(ctx, s, cam) {
  for (const p of s.particles) {
    const { x: sx, y: sy } = w2s(p.x, p.y, cam);
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(sx, sy, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawFloaters(ctx, s, cam) {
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

export function drawHarvestRing(ctx, s, cam) {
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
