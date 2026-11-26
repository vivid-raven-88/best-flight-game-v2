// Aurora Valley — Ring Run (v2): the loop that wires the world, the plane,
// the renderer, the instruments and the sound together.

import { CONFIG } from './config.js';
import { buildWorld } from './world.js';
import { Plane } from './plane.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { Renderer } from './render.js';
import { Hud } from './hud.js';

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.world = buildWorld(CONFIG.seed);
    this.plane = new Plane(this.world);
    this.input = new Input();
    this.audio = new AudioEngine();
    this.renderer = new Renderer(this.canvas, this.world);
    this.hud = new Hud();
    this.last = performance.now();
    this.fit();
    window.addEventListener('resize', () => this.fit());
    this.input.onKey = (code) => this.onKey(code);
    this.hud.showTitle();
    requestAnimationFrame((t) => this.frame(t));
  }

  fit() {
    this.renderer.resize(window.innerWidth, window.innerHeight);
  }

  onKey(code) {
    this.audio.ensure();
    if (code === 'Enter') {
      if (this.plane.phase === 'paused') return;
      const wasTitle = this.plane.phase === 'title';
      this.plane.start();
      if (this.plane.phase === 'flying') {
        this.hud.hideOverlay();
        if (!wasTitle) this.audio.setFlight(this.plane.throttle, this.plane.speed, true);
      }
    } else if (code === 'KeyP') {
      this.plane.togglePause();
      if (this.plane.phase === 'paused') this.hud.showPause();
      else if (this.plane.phase === 'flying') this.hud.hideOverlay();
    } else if (code === 'KeyM') {
      this.audio.setMuted(!this.audio.muted);
    }
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const wheel = this.input.frame();
    const input = {
      pitchUp: this.input.pitchUp,
      pitchDown: this.input.pitchDown,
      bankLeft: this.input.bankLeft,
      bankRight: this.input.bankRight,
      throttleUp: this.input.throttleUp,
      throttleDown: this.input.throttleDown,
      mouseActive: this.input.mouseActive,
      mouseSteer: this.input.mouseSteer,
      wheelDelta: wheel,
    };
    const prevPhase = this.plane.phase;
    this.plane.update(dt, input);
    for (const ev of this.plane.events.splice(0)) {
      if (ev.type === 'ring') this.audio.chime();
      else if (ev.type === 'crash') {
        this.audio.crashSound();
        this.hud.showCrash(this.plane);
      } else if (ev.type === 'win') {
        this.audio.winSound();
        this.hud.showWin(this.plane);
      } else if (ev.type === 'landed') {
        this.hud.showLanded(this.plane);
      }
    }
    if (prevPhase === 'paused' && this.plane.phase === 'flying') this.hud.hideOverlay();
    this.audio.setFlight(this.plane.throttle, this.plane.speed, this.plane.phase === 'flying');
    this.renderer.draw(this.plane);
    this.hud.update(this.plane);
    requestAnimationFrame((t) => this.frame(t));
  }
}

const game = new Game();
// A small handle the play-test drives: read the state, never the source.
window.AURORA = { game, version: 'v2' };
