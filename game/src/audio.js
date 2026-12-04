// Sound — one clear job: tiny synthesized bleeps (WebAudio, no files).
// Everything is guarded: no audio context, no crash (headless included).
let ctx = null;

function ac() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  } catch { return null; }
}

export function ensureAudio() { try { const c = ac(); if (c && c.state === 'suspended') c.resume(); } catch { /* silent */ } }

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0, slideTo = 0) {
  const c = ac();
  if (!c) return;
  try {
    const t0 = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  } catch { /* silent */ }
}

export function playScan() { tone(880, 0.5, 'sine', 0.06, 0, 220); tone(1320, 0.3, 'sine', 0.04, 0.05); }
export function playHarvest() { tone(660, 0.12, 'triangle', 0.07); tone(990, 0.16, 'triangle', 0.07, 0.09); }
export function playDiscovery() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.07, i * 0.09)); }
export function playThud() { tone(140, 0.18, 'sawtooth', 0.08, 0, 60); }
export function playClick() { tone(1200, 0.05, 'square', 0.03); }
export function playWin() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, 'triangle', 0.08, i * 0.12)); }
