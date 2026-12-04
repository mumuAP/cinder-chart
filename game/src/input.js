// Keyboard and mouse. The module keeps the held keys and the pointer, turns the held keys into
// the thrust and scan inputs the simulation reads, and passes one-shot presses and clicks to
// the handlers the page supplies.

export function createInput(canvas, handlers) {
  const down = new Set();
  const pointer = { x: -1, y: -1, scanHeld: false, pressed: false, startX: 0, startY: 0, travelled: 0 };
  const state = { thrustX: 0, thrustY: 0, brake: false, scan: false };

  function refresh() {
    let tx = 0;
    let ty = 0;
    if (down.has('KeyW') || down.has('ArrowUp')) ty -= 1;
    if (down.has('KeyS') || down.has('ArrowDown')) ty += 1;
    if (down.has('KeyA') || down.has('ArrowLeft')) tx -= 1;
    if (down.has('KeyD') || down.has('ArrowRight')) tx += 1;
    const length = Math.hypot(tx, ty) || 1;
    state.thrustX = tx / length;
    state.thrustY = ty / length;
    state.brake = down.has('KeyX');
    state.scan = down.has('Space') || pointer.scanHeld;
  }

  const SWALLOW = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Backspace']);

  window.addEventListener('keydown', (event) => {
    if (SWALLOW.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    down.add(event.code);
    refresh();
    handlers.onKey(event.code);
  });

  window.addEventListener('keyup', (event) => {
    down.delete(event.code);
    refresh();
  });

  window.addEventListener('blur', () => {
    down.clear();
    pointer.scanHeld = false;
    refresh();
  });

  function localPoint(event) {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = localPoint(event);
    if (pointer.pressed) {
      pointer.travelled = Math.max(pointer.travelled, Math.hypot(p.x - pointer.startX, p.y - pointer.startY));
      if (pointer.travelled > 4) handlers.onDrag(p.x - pointer.x, p.y - pointer.y);
    }
    pointer.x = p.x;
    pointer.y = p.y;
  });

  canvas.addEventListener('mouseleave', () => {
    pointer.x = -1;
    pointer.y = -1;
  });

  canvas.addEventListener('mousedown', (event) => {
    const p = localPoint(event);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.startX = p.x;
    pointer.startY = p.y;
    pointer.travelled = 0;
    pointer.pressed = true;
    const id = handlers.onPointerDown(p.x, p.y);
    if (id === 'scan') {
      pointer.scanHeld = true;
      refresh();
    }
  });

  window.addEventListener('mouseup', (event) => {
    if (pointer.scanHeld) {
      pointer.scanHeld = false;
      refresh();
    }
    if (!pointer.pressed) return;
    pointer.pressed = false;
    if (pointer.travelled <= 4) {
      const box = canvas.getBoundingClientRect();
      handlers.onClick(event.clientX - box.left, event.clientY - box.top);
    }
  });

  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      handlers.onWheel(event.deltaY);
    },
    { passive: false },
  );

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  refresh();
  return { state, pointer };
}
