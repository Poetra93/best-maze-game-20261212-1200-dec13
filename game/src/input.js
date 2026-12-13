// Keyboard, mouse and touch intentions. Held keys steer, a click sets a
// walking route to that cell, and a touch-drag steers like a thumbstick.

import { boardGeometry } from './render.js';
import { setWaypoint } from './world.js';

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createInput(canvas, game, hooks) {
  const held = new Set();
  const input = { x: 0, y: 0, dash: false };
  let drag = null;

  function refresh() {
    let x = 0;
    let y = 0;
    for (const code of held) {
      const dir = KEY_DIRS[code];
      if (dir) {
        x += dir[0];
        y += dir[1];
      }
    }
    if (drag) {
      x = drag.x;
      y = drag.y;
    }
    input.x = x;
    input.y = y;
    input.dash = held.has('ShiftLeft') || held.has('ShiftRight');
  }

  function stagePoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code] || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    hooks.onKey(event.code);
    refresh();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    refresh();
  });
  window.addEventListener('blur', () => {
    held.clear();
    drag = null;
    refresh();
  });

  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    const point = stagePoint(event);
    hooks.onPointer(point);
    if (game.screen !== 'play' || game.paused) return;
    const geo = boardGeometry(game);
    const cellX = Math.floor((point.x - geo.x) / geo.cell);
    const cellY = Math.floor((point.y - geo.y) / geo.cell);
    if (event.pointerType === 'touch') {
      drag = { originX: point.x, originY: point.y, x: 0, y: 0 };
    } else if (cellX >= 0 && cellY >= 0 && cellX < game.wing.maze.cols && cellY < game.wing.maze.rows) {
      setWaypoint(game, cellX, cellY);
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const point = stagePoint(event);
    const dx = point.x - drag.originX;
    const dy = point.y - drag.originY;
    const norm = Math.hypot(dx, dy);
    if (norm > 14) {
      drag.x = dx / norm;
      drag.y = dy / norm;
    } else {
      drag.x = 0;
      drag.y = 0;
    }
    refresh();
  });
  const endDrag = () => {
    drag = null;
    refresh();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  return input;
}
