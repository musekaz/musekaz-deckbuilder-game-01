// TIDEBOUND — mouse and keyboard input.
// Normalises every pointer event into the game's 1280x800 logical space
// and hands it to the handlers main.js registers. This file knows nothing
// about rooms, cards or combat rules.

import { VIEW_W, VIEW_H } from './config.js';

export function attachInput(canvas, handlers) {
  const toLogical = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * VIEW_W,
      y: ((clientY - rect.top) / rect.height) * VIEW_H,
    };
  };

  canvas.addEventListener('click', (ev) => {
    const p = toLogical(ev.clientX, ev.clientY);
    if (handlers.click) handlers.click(p.x, p.y);
  });
  canvas.addEventListener('mousemove', (ev) => {
    const p = toLogical(ev.clientX, ev.clientY);
    if (handlers.hover) handlers.hover(p.x, p.y);
  });
  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    const key = ev.key.toLowerCase();
    if (handlers.key) handlers.key(key);
  });
}

export function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function inCircle(x, y, cx, cy, rad) {
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= rad * rad;
}
