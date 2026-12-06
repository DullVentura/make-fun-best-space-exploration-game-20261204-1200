// Canvas helpers — one clear job: the view math every draw module shares.
// View size, zoom, world-to-screen, the camera, and the shared panel,
// bar and label-placement helpers. Nothing here draws a game object.
import { WORLD_W, WORLD_H } from './state.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const ZOOM = 0.8; // world pixels per screen pixel is 1/ZOOM: one frame shows 1600x900 world px

// World -> screen, through the camera. Labels and HUD text stay in screen
// space (unscaled) so they stay readable at contact-sheet size.
export function w2s(x, y, cam) {
  return { x: (x - cam.x) * ZOOM, y: (y - cam.y) * ZOOM };
}

export function camera(s) {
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

export function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(4,14,26,${alpha})`;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(120,200,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

export function bar(ctx, x, y, w, h, frac, color, bg = '#123') {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

export function labelOnScreen(x, y) {
  // A label must land on open space: inside the view, below the top bar,
  // above the bottom strip, and clear of the HUD panels (cargo, log,
  // minimap). A planet half off the edge keeps its disc, never a
  // clipped word or one hidden behind a panel.
  if (x < 90 || x > VIEW_W - 90 || y < 58 || y > VIEW_H - 80) return false;
  if (x < 310 && y > 545) return false; // sector map (plus text half-width)
  if (x < 310 && y < 200) return false; // cargo hold (plus text half-width)
  if (x > 850 && y < 280) return false; // discovery log (plus text half-width)
  // v3: the objective banner sits at y 60-84 across the centre — no
  // label may hide underneath it.
  if (y < 92 && x > 380 && x < 900) return false;
  return true;
}
