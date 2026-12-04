// Input — one clear job: keyboard + mouse state, and translating a click
// on the canvas into a game intent (waypoint, button, or clear).
export function newInput() {
  return {
    up: false, down: false, left: false, right: false,
    mouse: { x: 0, y: 0, down: false },
    clicked: null, // {x, y} in canvas pixels, consumed by main.js
    pressed: {},   // edge-triggered keys, consumed by main.js
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function bindInput(input, canvas, onKey) {
  window.addEventListener('keydown', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) { input[dir] = true; e.preventDefault(); }
    if (['Space', 'KeyE', 'KeyF', 'KeyM', 'KeyP', 'KeyR', 'Enter'].includes(e.code)) {
      if (!e.repeat) input.pressed[e.code] = true;
      e.preventDefault();
    }
    if (onKey) onKey(e.code);
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    input.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    input.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    input.mouse.down = true;
    input.clicked = { x: input.mouse.x, y: input.mouse.y };
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
}
