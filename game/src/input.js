// Keyboard and mouse input, with edge-triggered "pressed" keys the game loop
// consumes once per frame.
export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, down: false, clicked: false, rightClicked: false },
    anyKey: false,
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      input.keys.add(e.code);
      input.pressed.add(e.code);
      input.anyKey = true;
    }
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
    };
  };
  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    if (e.button === 0) {
      input.mouse.down = true;
      input.mouse.clicked = true;
    } else if (e.button === 2) {
      input.mouse.rightClicked = true;
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  input.endFrame = () => {
    input.pressed.clear();
    input.mouse.clicked = false;
    input.mouse.rightClicked = false;
    input.anyKey = false;
  };
  input.wasPressed = (code) => input.pressed.has(code);
  input.isDown = (code) => input.keys.has(code);
  return input;
}
