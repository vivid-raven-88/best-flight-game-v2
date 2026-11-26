// Keyboard and mouse: arrows pitch and bank, W/S and the wheel work the
// throttle, P pauses, M mutes, Enter starts or flies again.

export class Input {
  constructor() {
    this.keys = {};
    this.mouseSteer = 0;
    this.mouseActive = false;
    this.lastMouseAt = 0;
    this.wheelDelta = 0;
    this.onKey = null; // (code) => void, for Enter / P / M
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.keys[e.code] = true;
        if (this.onKey) this.onKey(e.code);
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
    window.addEventListener('blur', () => {
      this.keys = {};
    });
    window.addEventListener('mousemove', (e) => {
      this.mouseSteer = (e.clientX / window.innerWidth - 0.5) * 2;
      this.mouseActive = true;
      this.lastMouseAt = performance.now();
    });
    window.addEventListener('wheel', (e) => {
      this.wheelDelta += e.deltaY < 0 ? 1 : -1;
    }, { passive: true });
  }

  get pitchUp() {
    return !!this.keys['ArrowUp'];
  }

  get pitchDown() {
    return !!this.keys['ArrowDown'];
  }

  get bankLeft() {
    return !!this.keys['ArrowLeft'];
  }

  get bankRight() {
    return !!this.keys['ArrowRight'];
  }

  get throttleUp() {
    return !!this.keys['KeyW'] || !!this.keys['ShiftLeft'] || !!this.keys['ShiftRight'];
  }

  get throttleDown() {
    return !!this.keys['KeyS'] || !!this.keys['ControlLeft'] || !!this.keys['ControlRight'];
  }

  // Called once per frame: the wheel is a one-shot nudge, and the mouse
  // only steers for a short while after it moves.
  frame() {
    const d = this.wheelDelta;
    this.wheelDelta = 0;
    if (performance.now() - this.lastMouseAt > 1500) this.mouseActive = false;
    return d;
  }
}
