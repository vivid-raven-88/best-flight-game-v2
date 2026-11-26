// The instruments: DOM panels over the canvas — altitude, speed, heading
// with a compass strip, throttle, fuel, rings, score and time. The compass
// only ever draws ticks that fit whole inside its strip: a tick whose
// centre would sit within 10 px of either edge is left out entirely.

import { wrapAngleDeg } from './random.js';

const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export class Hud {
  constructor() {
    this.alt = document.getElementById('alt');
    this.vspeed = document.getElementById('vspeed');
    this.altPanel = document.getElementById('alt-panel');
    this.heading = document.getElementById('heading');
    this.strip = document.getElementById('compass-strip');
    this.speed = document.getElementById('speed');
    this.throttleFill = document.getElementById('throttle-fill');
    this.fuelFill = document.getElementById('fuel-fill');
    this.fuelText = document.getElementById('fuel-text');
    this.rings = document.getElementById('rings');
    this.score = document.getElementById('score');
    this.time = document.getElementById('time');
    this.banner = document.getElementById('banner');
    this.overlay = document.getElementById('overlay');
    this.stripWidth = 260;
    this.pxPerDeg = 2.2;
  }

  update(plane) {
    this.alt.textContent = `${Math.max(0, Math.round(plane.alt))}`;
    const fpm = Math.round(plane.vspeed * 60);
    this.vspeed.textContent = `${fpm >= 0 ? '+' : ''}${fpm} fpm`;
    const clearance = plane.groundClearance();
    this.altPanel.classList.toggle('danger', plane.phase === 'flying' && clearance < 150);

    const hdg = Math.round(((plane.heading % 360) + 360) % 360);
    const point = COMPASS_POINTS[Math.round(hdg / 45) % 8];
    this.heading.textContent = `${String(hdg).padStart(3, '0')}° ${point}`;
    this.drawCompass(plane.heading);

    this.speed.textContent = `${Math.round(plane.speed)}`;
    this.throttleFill.style.width = `${plane.throttle}%`;
    this.fuelFill.style.width = `${Math.max(0, plane.fuel)}%`;
    this.fuelFill.classList.toggle('low', plane.fuel < 25);
    this.fuelText.textContent = `${Math.round(plane.fuel)}%`;
    this.rings.textContent = `${plane.rings}/8`;
    this.score.textContent = `${plane.score}`;
    const t = Math.floor(plane.elapsed);
    this.time.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;

    if (plane.banner && plane.elapsed < plane.bannerUntil) {
      this.banner.textContent = plane.banner;
      this.banner.classList.add('show');
    } else {
      this.banner.classList.remove('show');
    }
  }

  drawCompass(heading) {
    const strip = this.strip;
    strip.innerHTML = '';
    const centre = this.stripWidth / 2;
    const edge = 10; // no tick is ever drawn within 10 px of an edge
    for (let d = -180; d <= 180; d += 15) {
      const hdg = Math.round(((heading + d) % 360 + 360) % 360);
      const x = centre + wrapAngleDeg(hdg - heading) * this.pxPerDeg;
      if (x < edge || x > this.stripWidth - edge) continue;
      const major = hdg % 45 === 0;
      const tick = document.createElement('div');
      tick.className = major ? 'tick major' : 'tick';
      tick.style.left = `${x}px`;
      strip.appendChild(tick);
      if (major) {
        const label = document.createElement('div');
        label.className = 'tick-label';
        label.style.left = `${x}px`;
        label.textContent = COMPASS_POINTS[Math.round(hdg / 45) % 8];
        strip.appendChild(label);
      }
    }
    const needle = document.createElement('div');
    needle.className = 'needle';
    needle.style.left = `${centre}px`;
    strip.appendChild(needle);
  }

  showTitle() {
    this.overlay.innerHTML = `
      <div class="card">
        <h1>AURORA VALLEY</h1>
        <h2>RING RUN</h2>
        <p>Fly the Kestrel K-2 down a dawn valley, thread all eight glowing rings,
        then bring her home to the strip. Watch the hills — and the fuel gauge.</p>
        <p class="controls">↑ ↓ pitch &nbsp;·&nbsp; ← → bank &nbsp;·&nbsp; W / S throttle &nbsp;·&nbsp; mouse steers, wheel throttles<br>
        P pause &nbsp;·&nbsp; M mute &nbsp;·&nbsp; ENTER fly</p>
        <p class="press">Press ENTER to fly</p>
      </div>`;
    this.overlay.classList.add('show');
  }

  showPause() {
    this.overlay.innerHTML = `
      <div class="card">
        <h2>PAUSED</h2>
        <p class="press">Press P to keep flying</p>
      </div>`;
    this.overlay.classList.add('show');
  }

  showWin(plane) {
    const rows = [];
    rows.push(`<div class="row"><span>Rings flown</span><b>${plane.rings} × 100</b></div>`);
    if (plane.winKind === 'rings') {
      rows.push(`<div class="row"><span>Time bonus</span><b>+${plane.timeBonus}</b></div>`);
    } else {
      rows.push(`<div class="row"><span>Landing bonus</span><b>+${plane.landingBonus}</b></div>`);
    }
    rows.push(`<div class="row"><span>Fuel left</span><b>${Math.round(plane.fuel)}%</b></div>`);
    this.overlay.innerHTML = `
      <div class="card">
        <h2>MISSION COMPLETE</h2>
        <p class="sub">${plane.reason}</p>
        ${rows.join('')}
        <p class="final-score">Score ${plane.score}</p>
        <p class="press">Press ENTER to fly again</p>
      </div>`;
    this.overlay.classList.add('show');
  }

  showCrash(plane) {
    this.overlay.innerHTML = `
      <div class="card crash">
        <h2>CRASHED</h2>
        <p class="sub">${plane.reason}</p>
        <p class="final-score">Score ${plane.score} — ${plane.rings}/8 rings</p>
        <p class="press">Press ENTER to fly again</p>
      </div>`;
    this.overlay.classList.add('show');
  }

  showLanded(plane) {
    this.overlay.innerHTML = `
      <div class="card">
        <h2>LANDED</h2>
        <p class="sub">${plane.reason}</p>
        <p class="final-score">Score ${plane.score}</p>
        <p class="press">Press ENTER to fly again</p>
      </div>`;
    this.overlay.classList.add('show');
  }

  hideOverlay() {
    this.overlay.classList.remove('show');
    this.overlay.innerHTML = '';
  }
}
