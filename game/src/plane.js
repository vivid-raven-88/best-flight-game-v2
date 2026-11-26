// The Kestrel K-2: flight model, ring course, fuel, landing and the
// win/loss state machine. Pure numbers, no drawing, no sound.

import { CONFIG } from './config.js';
import { clamp, degToRad, wrapAngleDeg } from './random.js';

const KTS_TO_FPS = 1.6878;

export class Plane {
  constructor(world) {
    this.world = world;
    this.events = [];
    this.reset();
  }

  reset() {
    this.x = 0;
    this.z = 0;
    this.alt = CONFIG.startAltFt;
    this.heading = 0;
    this.speed = CONFIG.startSpeedKts;
    this.throttle = 70;
    this.pitch = 0;
    this.bank = 0;
    this.vspeed = 0;
    this.fuel = 100;
    this.score = 0;
    this.rings = 0;
    this.missed = 0;
    this.elapsed = 0;
    this.phase = 'title'; // title | flying | paused | win | crash | landed
    this.reason = '';
    this.winKind = '';
    this.timeBonus = 0;
    this.landingBonus = 0;
    this.nextRing = 0;
    this.events.length = 0;
    this.banner = '';
    this.bannerUntil = 0;
    this.announcedRunway = false;
    this.engineOut = false;
  }

  groundClearance() {
    return this.alt - this.world.terrainHeight(this.x, this.z);
  }

  nextRingTarget() {
    return this.nextRing < this.world.rings.length
      ? this.world.rings[this.nextRing]
      : null;
  }

  showBanner(text, seconds) {
    this.banner = text;
    this.bannerUntil = this.elapsed + seconds;
  }

  start() {
    if (this.phase === 'title' || this.phase === 'win' || this.phase === 'crash' || this.phase === 'landed') {
      this.reset();
      this.phase = 'flying';
      this.showBanner('Fly the rings — RING 1/8 ahead', 4);
    }
  }

  togglePause() {
    if (this.phase === 'flying') this.phase = 'paused';
    else if (this.phase === 'paused') this.phase = 'flying';
  }

  crash(reason) {
    if (this.phase !== 'flying') return;
    this.phase = 'crash';
    this.reason = reason;
    this.events.push({ type: 'crash', reason });
  }

  win(kind) {
    if (this.phase !== 'flying') return;
    this.phase = 'win';
    this.winKind = kind;
    if (kind === 'rings') {
      this.timeBonus = Math.max(0, Math.round(CONFIG.parSeconds - this.elapsed)) * CONFIG.timeBonusPerSec;
      this.score += this.timeBonus;
      this.reason = 'All 8 rings flown';
    } else {
      this.landingBonus = CONFIG.landingBonus;
      this.score += this.landingBonus;
      this.reason = `Runway landing with ${this.rings} rings`;
    }
    this.events.push({ type: 'win', kind });
  }

  update(dt, input) {
    if (this.phase !== 'flying') return;
    const prevZ = this.z;

    // Throttle: W / S keys, or the mouse wheel.
    if (input.throttleUp) this.throttle += CONFIG.throttleStepPerSec * dt;
    if (input.throttleDown) this.throttle -= CONFIG.throttleStepPerSec * dt;
    if (input.wheelDelta !== 0) this.throttle += input.wheelDelta * 6;
    this.throttle = clamp(this.throttle, 0, 100);

    // Bank: arrow keys win; otherwise the mouse steers.
    let bankTarget = 0;
    if (input.bankLeft) bankTarget = -CONFIG.maxBankDeg;
    else if (input.bankRight) bankTarget = CONFIG.maxBankDeg;
    else if (input.mouseActive) bankTarget = input.mouseSteer * CONFIG.maxBankDeg;
    const bankRate = 95;
    this.bank += clamp(bankTarget - this.bank, -bankRate * dt, bankRate * dt);

    // Pitch: up climbs, down dives, hands off levels out.
    let pitchTarget = 0;
    if (input.pitchUp) pitchTarget = CONFIG.pitchClimbDeg;
    else if (input.pitchDown) pitchTarget = CONFIG.pitchDiveDeg;
    if (this.engineOut) pitchTarget = -6;
    const pitchRate = 30;
    this.pitch += clamp(pitchTarget - this.pitch, -pitchRate * dt, pitchRate * dt);

    // Speed chases the throttle; heading follows the bank.
    const speedTarget = CONFIG.minSpeedKts + (this.throttle / 100) * (CONFIG.maxSpeedKts - CONFIG.minSpeedKts);
    const accel = this.speed < speedTarget ? 9 : 13;
    this.speed += clamp(speedTarget - this.speed, -accel * dt, accel * dt);
    this.heading = (this.heading + this.bank * CONFIG.turnRatePerBank * dt + 360) % 360;

    // Motion: forward along the heading, up/down with the pitch.
    const hRad = degToRad(this.heading);
    const fps = this.speed * KTS_TO_FPS;
    this.vspeed = fps * Math.sin(degToRad(this.pitch));
    this.x += fps * Math.sin(hRad) * dt;
    this.z += fps * Math.cos(hRad) * dt;
    this.alt += this.vspeed * dt;
    this.elapsed += dt;

    // Fuel: the throttle sets the burn; a ring tops the tank up.
    this.fuel -= CONFIG.fuelDrainPerSec * (0.25 + 0.75 * (this.throttle / 100)) * dt;
    if (this.fuel <= 0) {
      this.fuel = 0;
      if (!this.engineOut) {
        this.engineOut = true;
        this.throttle = 0;
        this.showBanner('OUT OF FUEL — glide her down', 4);
      }
    }

    // Rings: crossing a ring's plane scores it or misses it.
    const ring = this.nextRingTarget();
    if (ring && prevZ < ring.z && this.z >= ring.z) {
      const dx = this.x - ring.x;
      const dy = this.alt - ring.alt;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= ring.radius) {
        this.rings += 1;
        this.score += CONFIG.ringScore;
        this.fuel = Math.min(100, this.fuel + CONFIG.ringFuelBonus);
        this.events.push({ type: 'ring', n: this.rings });
        this.showBanner(`RING ${this.rings}/8 — +100 pts, fuel topped up`, 3);
      } else {
        this.missed += 1;
        this.showBanner(`RING ${ring.index + 1}/8 MISSED — keep flying`, 3);
      }
      this.nextRing += 1;
      if (this.rings >= CONFIG.ringCount) {
        this.win('rings');
        return;
      }
    }

    // The runway is coming up: say so once, then watch for a landing.
    if (!this.announcedRunway && this.z > 46000) {
      this.announcedRunway = true;
      this.showBanner('Runway ahead — line up for landing', 4);
    }

    // Terrain: the valley floor and its walls end a flight.
    const clearance = this.groundClearance();
    if (clearance <= 6) {
      this.crash(this.engineOut ? 'Out of fuel — ditched in the valley' : 'Terrain strike');
      return;
    }

    // Landing: slow, level, on the strip.
    const rw = this.world.runway;
    if (
      this.z >= rw.z0 && this.z <= rw.z1 &&
      Math.abs(this.x) <= CONFIG.runwayHalfWidthFt + 10 &&
      this.alt <= 14 && Math.abs(this.vspeed) < 22 && this.speed < 115
    ) {
      if (this.rings >= CONFIG.landingMinRings) {
        this.win('landing');
      } else {
        this.phase = 'landed';
        this.reason = `Landed with only ${this.rings} rings — fly again for the win`;
        this.events.push({ type: 'landed' });
      }
      return;
    }

    // Flew past the airfield entirely.
    if (this.z > CONFIG.courseLengthFt + 3000) {
      this.crash('Overshot the valley — out of course');
    }
  }
}
