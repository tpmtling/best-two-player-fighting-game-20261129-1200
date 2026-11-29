// Keyboard + mouse input. Two players share one keyboard; edge detection
// (pressed this tick) lives here so the game logic never reads raw events.
export const P1_KEYS = {
  left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'],
  block: ['KeyS'], jab: ['KeyF'], kick: ['KeyG'],
  uppercut: ['KeyH'], fireball: ['KeyJ'],
};
export const P2_KEYS = {
  left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'],
  block: ['ArrowDown'], jab: ['Numpad1', 'Digit1'], kick: ['Numpad2', 'Digit2'],
  uppercut: ['Numpad3', 'Digit3'], fireball: ['Numpad0', 'Digit0'],
};

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, clicked: false };
    this._onKeyDown = (e) => {
      if (e.repeat) return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      this.down.add(e.code);
      this.pressed.add(e.code);
    };
    this._onKeyUp = (e) => this.down.delete(e.code);
    this._onMouse = (e) => {
      const rect = e.target.getBoundingClientRect();
      this.mouse.x = (e.clientX - rect.left) * (1280 / rect.width);
      this.mouse.y = (e.clientY - rect.top) * (720 / rect.height);
      this.mouse.clicked = true;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  attachCanvas(canvas) {
    canvas.addEventListener('mousedown', this._onMouse);
  }

  held(keys) { return keys.some((k) => this.down.has(k)); }
  hit(keys) { return keys.some((k) => this.pressed.has(k)); }

  anyPressed() { return this.pressed.size > 0; }

  // Call once per tick after the game has read input.
  endTick() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}

// A per-player view over the shared keyboard state.
export class PlayerInput {
  constructor(input, mapping) {
    this.input = input;
    this.map = mapping;
  }

  get left() { return this.input.held(this.map.left); }
  get right() { return this.input.held(this.map.right); }
  get jump() { return this.input.hit(this.map.jump); }
  get block() { return this.input.held(this.map.block); }
  get jab() { return this.input.hit(this.map.jab); }
  get kick() { return this.input.hit(this.map.kick); }
  get uppercut() { return this.input.hit(this.map.uppercut); }
  get fireball() { return this.input.hit(this.map.fireball); }
}
