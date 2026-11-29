// Mouse and keyboard input: converts screen pixels to field coordinates,
// tracks the pointer for the placement ghost, and reports actions the game
// loop consumes once per frame.

import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESET = 4;

export function createInput(canvas) {
  let actions = 0;
  const mouse = { x: FIELD.width / 2, y: 300, down: false, clicked: false, clickX: 0, clickY: 0, wheel: 0 };
  let keyHandler = null;

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (clientX - rect.left - ox) / scale,
      y: (clientY - rect.top - oy) / scale,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toField(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toField(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
    mouse.clickX = p.x;
    mouse.clickY = p.y;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointerup', () => {
    mouse.down = false;
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    mouse.wheel += event.deltaY > 0 ? 1 : -1;
  }, { passive: false });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  keyHandler = (event) => {
    if (event.repeat) return;
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyC') {
      actions |= ACTION_RESET;
    }
  };
  window.addEventListener('keydown', keyHandler);

  return {
    mouse,
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    takeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.clickX, y: mouse.clickY };
    },
    takeWheel() {
      const w = mouse.wheel;
      mouse.wheel = 0;
      return w;
    },
    dispose() {
      window.removeEventListener('keydown', keyHandler);
    },
  };
}
