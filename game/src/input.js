// Mouse and keyboard input. Translates raw events into game intents and
// hands them to main.js through the handlers object.
import { W, H, HACK } from './config.js';
import { clamp } from './world.js';

export function attachInput(canvas, state, handlers) {
  const mouse = { x: W * 0.7, y: H / 2, down: false };

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (W / rect.width),
      y: (event.clientY - rect.top) * (H / rect.height),
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    mouse.x = p.x;
    mouse.y = p.y;
    if (state.phase === 'aim' && !state.charging) {
      const angle = Math.atan2(p.y - HACK.y, Math.max(p.x - HACK.x, 60));
      state.aimAngle = clamp(angle, -0.21, 0.21);
    }
    state.brush.y = p.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    const p = toCanvas(event);
    mouse.down = true;
    mouse.x = p.x;
    mouse.y = p.y;
    handlers.onPress(p);
  });

  window.addEventListener('mouseup', () => {
    if (mouse.down) handlers.onRelease();
    mouse.down = false;
  });

  canvas.addEventListener('touchstart', (event) => {
    event.preventDefault();
    const p = toCanvas(event.touches[0]);
    mouse.x = p.x;
    mouse.y = p.y;
    if (state.phase === 'aim' && !state.charging) {
      state.aimAngle = clamp(Math.atan2(p.y - HACK.y, Math.max(p.x - HACK.x, 60)), -0.21, 0.21);
    }
    handlers.onPress(p);
  }, { passive: false });

  canvas.addEventListener('touchmove', (event) => {
    event.preventDefault();
    const p = toCanvas(event.touches[0]);
    mouse.x = p.x;
    mouse.y = p.y;
    state.brush.y = p.y;
  }, { passive: false });

  canvas.addEventListener('touchend', (event) => {
    event.preventDefault();
    handlers.onRelease();
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      event.preventDefault();
      handlers.onPress({ x: mouse.x, y: mouse.y, keyboard: true });
    } else if (key === 'q' || key === 'z') {
      if (state.phase === 'aim') state.aimSpin = -1;
    } else if (key === 'e' || key === 'x') {
      if (state.phase === 'aim') state.aimSpin = 1;
    } else if (key === 'arrowleft' || key === 'a') {
      if (state.phase === 'aim') state.aimAngle = clamp(state.aimAngle - 0.006, -0.21, 0.21);
    } else if (key === 'arrowright' || key === 'd') {
      if (state.phase === 'aim') state.aimAngle = clamp(state.aimAngle + 0.006, -0.21, 0.21);
    } else if (key === 'arrowup' || key === 'w') {
      if (state.phase === 'aim') state.aimPower = clamp(state.aimPower + 0.02, 0, 1);
    } else if (key === 'arrowdown' || key === 's') {
      if (state.phase === 'aim') state.aimPower = clamp(state.aimPower - 0.02, 0, 1);
    } else if (key === 'm') {
      handlers.onToggleMute();
    } else if (key === 'p') {
      handlers.onTogglePause();
    } else if (key === 'r') {
      handlers.onRestart();
    }
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') handlers.onRelease();
  });

  return mouse;
}
