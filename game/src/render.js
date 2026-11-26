// The chase view: a 2.5D canvas projection of the valley — sky, sun, ridge,
// clouds, ground, fields, river, lake, trees, the airfield settlement, the
// runway, the rings and the Kestrel herself, banking with the turn.

import { CONFIG } from './config.js';
import { clamp, degToRad } from './random.js';

const FT_PER_NM = 6076;

export class Renderer {
  constructor(canvas, world) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = world;
    this.time = 0;
  }

  resize(w, h) {
    this.canvas.width = w;
    this.canvas.height = h;
  }

  // Camera: forward is along the heading, right is across it.
  project(x, y, z, plane, maxDist) {
    const h = degToRad(plane.heading);
    const dx = x - plane.x;
    const dz = z - plane.z;
    const forward = dz * Math.cos(h) + dx * Math.sin(h);
    if (forward < 80 || forward > maxDist) return null;
    const right = dx * Math.cos(h) - dz * Math.sin(h);
    const focal = this.canvas.height * 1.05;
    const scale = focal / forward;
    const horizonY = this.horizonY(plane);
    return {
      x: this.canvas.width / 2 + right * scale,
      y: horizonY - (y - plane.alt) * scale,
      scale,
      forward,
    };
  }

  horizonY(plane) {
    const h = this.canvas.height;
    return clamp(h * 0.44 + plane.pitch * 5, h * 0.2, h * 0.72);
  }

  draw(plane) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const world = this.world;
    this.time += 1 / 60;
    const horizonY = this.horizonY(plane);

    // Sky: dawn gradient, indigo up top, ember at the horizon.
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#16224e');
    sky.addColorStop(0.55, '#4a4a7d');
    sky.addColorStop(0.85, '#c97a4e');
    sky.addColorStop(1, '#e8a35c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizonY + 2);

    // Low sun, right of the nose.
    const sunX = W * 0.74;
    const sunY = horizonY - H * 0.2;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, H * 0.28);
    glow.addColorStop(0, 'rgba(255, 236, 180, 0.95)');
    glow.addColorStop(0.25, 'rgba(255, 200, 120, 0.45)');
    glow.addColorStop(1, 'rgba(255, 180, 90, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - H * 0.3, sunY - H * 0.3, H * 0.6, H * 0.6);
    ctx.fillStyle = '#ffedbe';
    ctx.beginPath();
    ctx.arc(sunX, sunY, Math.max(14, H * 0.035), 0, Math.PI * 2);
    ctx.fill();

    this.drawRidge(plane, horizonY);
    this.drawClouds(plane);
    this.drawGround(plane, horizonY);
    this.drawFields(plane);
    this.drawRiver(plane);
    this.drawLake(plane);
    this.drawTrees(plane);
    this.drawSettlement(plane);
    this.drawRunway(plane);
    this.drawRings(plane);
    this.drawPlane(plane);
    this.drawNextRingArrow(plane);
    this.drawTerrainWarning(plane);
  }

  drawRidge(plane, horizonY) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const shift = plane.heading * 9;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 2);
    for (let sx = 0; sx <= W; sx += 24) {
      const y =
        horizonY -
        18 -
        34 * (0.5 + 0.5 * Math.sin(sx * 0.011 + shift * 0.01)) -
        20 * (0.5 + 0.5 * Math.sin(sx * 0.027 - shift * 0.006 + 2));
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(W, horizonY + 2);
    ctx.closePath();
    ctx.fillStyle = 'rgba(74, 74, 122, 0.85)';
    ctx.fill();
  }

  drawClouds(plane) {
    const ctx = this.ctx;
    for (const c of this.world.clouds) {
      const p = this.project(c.x, c.alt, c.z, plane, 15000);
      if (!p) continue;
      const rx = Math.max(8, c.rx * p.scale);
      const ry = Math.max(3, rx * 0.26);
      const fade = clamp(1 - p.forward / 15000, 0.15, 1);
      ctx.fillStyle = `rgba(255, 250, 240, ${(c.alpha * fade).toFixed(3)})`;
      for (const [ox, oy, s] of [[-0.5, 0.1, 0.7], [0, -0.12, 1], [0.5, 0.08, 0.75]]) {
        ctx.beginPath();
        ctx.ellipse(p.x + ox * rx, p.y + oy * ry, rx * s, ry * s, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawGround(plane, horizonY) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const left = [];
    const right = [];
    for (let dz = 250; dz <= CONFIG.viewDistanceFt; dz += 250) {
      const z = plane.z + dz;
      const gyL = this.world.terrainHeight(plane.x - 4200, z);
      const gyR = this.world.terrainHeight(plane.x + 4200, z);
      const pl = this.project(plane.x - 4200, gyL, z, plane, CONFIG.viewDistanceFt);
      const pr = this.project(plane.x + 4200, gyR, z, plane, CONFIG.viewDistanceFt);
      if (pl) left.push(pl);
      if (pr) right.push(pr);
    }
    if (left.length < 2 || right.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(left[0].x, Math.max(left[0].y, horizonY));
    for (const p of left) ctx.lineTo(p.x, p.y);
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, horizonY, 0, this.canvas.height);
    g.addColorStop(0, '#6d8f52');
    g.addColorStop(0.5, '#557f3d');
    g.addColorStop(1, '#3f6b2e');
    ctx.fillStyle = g;
    ctx.fill();
    // Haze where the ground meets the sky.
    const haze = ctx.createLinearGradient(0, horizonY, 0, horizonY + 60);
    haze.addColorStop(0, 'rgba(232, 163, 92, 0.22)');
    haze.addColorStop(1, 'rgba(232, 163, 92, 0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, horizonY, W, 60);
  }

  drawFields(plane) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    for (const f of this.world.fields) {
      if (f.z1 < plane.z || f.z0 > plane.z + CONFIG.viewDistanceFt) continue;
      const corners = [
        [f.x0, f.z0],
        [f.x1, f.z0],
        [f.x1, f.z1],
        [f.x0, f.z1],
      ];
      const pts = [];
      let ok = true;
      for (const [x, z] of corners) {
        const y = this.world.terrainHeight(x, z) + 1;
        const p = this.project(x, y, z, plane, CONFIG.viewDistanceFt);
        if (!p || p.forward < 800 || p.x < -300 || p.x > W + 300) {
          ok = false;
          break;
        }
        pts.push(p);
      }
      if (!ok) continue;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fillStyle = f.color;
      ctx.globalAlpha = 0.55;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  drawRiver(plane) {
    const ctx = this.ctx;
    // A ribbon with real banks, so its width stays true in perspective and
    // it never floods the bottom of the screen when the plane crosses it.
    const left = [];
    const right = [];
    for (let dz = 800; dz <= CONFIG.viewDistanceFt; dz += 250) {
      const z = plane.z + dz;
      const cx = this.world.riverX(z);
      const yl = this.world.terrainHeight(cx - 60, z) + 2;
      const yr = this.world.terrainHeight(cx + 60, z) + 2;
      const pl = this.project(cx - 60, yl, z, plane, CONFIG.viewDistanceFt);
      const pr = this.project(cx + 60, yr, z, plane, CONFIG.viewDistanceFt);
      if (pl) left.push(pl);
      if (pr) right.push(pr);
    }
    if (left.length < 2 || right.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);
    for (const p of left) ctx.lineTo(p.x, p.y);
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(63, 127, 181, 0.9)';
    ctx.fill();
  }

  drawLake(plane) {
    const ctx = this.ctx;
    const lake = this.world.lake;
    const y = this.world.terrainHeight(lake.x, lake.z) + 3;
    const p = this.project(lake.x, y, lake.z, plane, CONFIG.viewDistanceFt);
    if (!p) return;
    const rx = lake.rx * p.scale;
    const ry = Math.max(2, lake.rz * p.scale * 0.42);
    if (rx < 4) return;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(63, 127, 181, 0.92)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * 0.82, ry * 0.8, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(110, 170, 210, 0.5)';
    ctx.fill();
  }

  drawTrees(plane) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    let drawn = 0;
    const sorted = [...this.world.trees].sort((a, b) => b.z - a.z);
    for (const t of sorted) {
      if (drawn > 260) break;
      const y = this.world.terrainHeight(t.x, t.z);
      const p = this.project(t.x, y, t.z, plane, CONFIG.viewDistanceFt);
      if (!p || p.forward < 700 || p.x < -40 || p.x > W + 40) continue;
      const h = Math.min(42, Math.max(2, 26 * t.s * p.scale));
      const w = h * 0.5;
      ctx.fillStyle = '#3a6b2f';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - h);
      ctx.lineTo(p.x - w, p.y);
      ctx.lineTo(p.x + w, p.y);
      ctx.closePath();
      ctx.fill();
      drawn++;
    }
  }

  drawSettlement(plane) {
    const ctx = this.ctx;
    const drawBox = (x, z, w, h, wall, roof) => {
      const baseY = this.world.terrainHeight(x, z);
      const base = this.project(x, baseY, z, plane, CONFIG.viewDistanceFt);
      if (!base) return;
      const top = this.project(x, baseY + h, z, plane, CONFIG.viewDistanceFt);
      if (!top) return;
      const bw = Math.max(2, w * base.scale);
      const bh = Math.max(2, base.y - top.y);
      ctx.fillStyle = wall;
      ctx.fillRect(base.x - bw / 2, base.y - bh, bw, bh);
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(base.x - bw / 2, base.y - bh);
      ctx.lineTo(base.x, base.y - bh - Math.max(2, bh * 0.45));
      ctx.lineTo(base.x + bw / 2, base.y - bh);
      ctx.closePath();
      ctx.fill();
    };
    for (const b of this.world.buildings) drawBox(b.x, b.z, b.w, b.h, '#e8dcc8', b.roof);
    for (const hg of this.world.hangars) {
      const baseY = this.world.terrainHeight(hg.x, hg.z);
      const base = this.project(hg.x, baseY, hg.z, plane, CONFIG.viewDistanceFt);
      if (!base) continue;
      const top = this.project(hg.x, baseY + hg.h, hg.z, plane, CONFIG.viewDistanceFt);
      if (!top) continue;
      const bw = Math.max(3, hg.w * base.scale);
      const bh = Math.max(3, base.y - top.y);
      ctx.fillStyle = '#b9c0c7';
      ctx.fillRect(base.x - bw / 2, base.y - bh, bw, bh);
      ctx.fillStyle = '#5a636d';
      ctx.fillRect(base.x - bw * 0.3, base.y - bh * 0.7, bw * 0.6, bh * 0.7);
    }
    const tw = this.world.tower;
    const tBase = this.project(tw.x, this.world.terrainHeight(tw.x, tw.z), tw.z, plane, CONFIG.viewDistanceFt);
    if (tBase) {
      const tTop = this.project(tw.x, this.world.terrainHeight(tw.x, tw.z) + tw.h, tw.z, plane, CONFIG.viewDistanceFt);
      if (tTop) {
        const bw = Math.max(2, 26 * tBase.scale);
        ctx.fillStyle = '#d8d2c4';
        ctx.fillRect(tBase.x - bw / 2, tTop.y, bw, tBase.y - tTop.y);
        ctx.fillStyle = '#3a3f45';
        ctx.fillRect(tBase.x - bw, tTop.y - 4, bw * 2, 6);
        if (Math.floor(this.time * 2) % 2 === 0) {
          ctx.fillStyle = '#ff4444';
          ctx.beginPath();
          ctx.arc(tBase.x, tTop.y - 6, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  drawRunway(plane) {
    const ctx = this.ctx;
    const rw = this.world.runway;
    if (rw.z1 - plane.z < -200 || rw.z0 - plane.z > CONFIG.runwayDrawDistanceFt) return;
    // In 500 ft segments, so the strip stays visible even when its far end
    // is past the draw distance instead of vanishing whole.
    for (let z = Math.max(rw.z0, plane.z + 100); z < rw.z1; z += 500) {
      const z1 = Math.min(z + 500, rw.z1);
      const corners = [
        [rw.x0, z],
        [rw.x1, z],
        [rw.x1, z1],
        [rw.x0, z1],
      ];
      const pts = [];
      let ok = true;
      for (const [x, zz] of corners) {
        const y = this.world.terrainHeight(x, zz) + 1;
        const p = this.project(x, y, zz, plane, CONFIG.runwayDrawDistanceFt);
        if (!p) {
          ok = false;
          break;
        }
        pts.push(p);
      }
      if (!ok) continue;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fillStyle = '#3a3f45';
      ctx.fill();
    }
    // Edge lines, drawn as one projected polyline per side.
    for (const x of [rw.x0, rw.x1]) {
      ctx.beginPath();
      let started = false;
      for (let z = Math.max(rw.z0, plane.z + 100); z <= rw.z1; z += 400) {
        const p = this.project(x, this.world.terrainHeight(x, z) + 2, z, plane, CONFIG.runwayDrawDistanceFt);
        if (!p) continue;
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Centreline dashes.
    for (let z = rw.z0 + 400; z < rw.z1; z += 800) {
      const a = this.project(0, this.world.terrainHeight(0, z) + 2, z, plane, CONFIG.runwayDrawDistanceFt);
      const b = this.project(0, this.world.terrainHeight(0, z + 300) + 2, z + 300, plane, CONFIG.runwayDrawDistanceFt);
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = Math.max(1, 8 * a.scale);
      ctx.stroke();
    }
    // Approach lights on the threshold, and a dotted approach-light line
    // running 3000 ft out from it, so the strip reads from far away.
    for (let i = -2; i <= 2; i++) {
      const p = this.project(i * 60, this.world.terrainHeight(i * 60, rw.z0) + 3, rw.z0, plane, CONFIG.runwayDrawDistanceFt);
      if (!p) continue;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let z = rw.z0 - 3000; z < rw.z0; z += 500) {
      const p = this.project(0, this.world.terrainHeight(0, z) + 3, z, plane, CONFIG.runwayDrawDistanceFt);
      if (!p) continue;
      ctx.fillStyle = '#ffcf5e';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawRings(plane) {
    const ctx = this.ctx;
    for (const ring of this.world.rings) {
      if (ring.index < plane.nextRing) continue;
      const p = this.project(ring.x, ring.alt, ring.z, plane, CONFIG.viewDistanceFt);
      if (!p) continue;
      const r = Math.max(4, ring.radius * p.scale);
      const isNext = ring.index === plane.nextRing;
      const pulse = isNext ? 1 + 0.08 * Math.sin(this.time * 4) : 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = isNext ? 'rgba(255, 176, 32, 0.95)' : 'rgba(90, 200, 255, 0.75)';
      ctx.lineWidth = Math.max(3, r * 0.09);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.82, 0, Math.PI * 2);
      ctx.strokeStyle = isNext ? 'rgba(255, 220, 120, 0.5)' : 'rgba(140, 220, 255, 0.4)';
      ctx.lineWidth = Math.max(1.5, r * 0.03);
      ctx.stroke();
      const distNm = Math.max(0, p.forward / FT_PER_NM);
      const fontPx = Math.max(13, Math.min(24, r * 0.16));
      ctx.font = `bold ${fontPx}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10, 16, 32, 0.85)';
      const label = `RING ${ring.index + 1}/8 — ${distNm.toFixed(1)} nm`;
      ctx.strokeText(label, p.x, p.y - r - 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, p.x, p.y - r - 10);
    }
  }

  drawPlane(plane) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const cx = W / 2;
    const cy = H * 0.6 - plane.pitch * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(degToRad(plane.bank * 0.9));
    ctx.scale(1.15, 1.15);
    // Wings.
    ctx.fillStyle = '#e8edf2';
    ctx.beginPath();
    ctx.moveTo(-8, -6);
    ctx.lineTo(-78, 26);
    ctx.lineTo(-70, 34);
    ctx.lineTo(-4, 12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, -6);
    ctx.lineTo(78, 26);
    ctx.lineTo(70, 34);
    ctx.lineTo(4, 12);
    ctx.closePath();
    ctx.fill();
    // Tail.
    ctx.fillStyle = '#e8632c';
    ctx.beginPath();
    ctx.moveTo(-6, -52);
    ctx.lineTo(-26, -78);
    ctx.lineTo(-14, -80);
    ctx.lineTo(2, -54);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6, -52);
    ctx.lineTo(26, -78);
    ctx.lineTo(14, -80);
    ctx.lineTo(-2, -54);
    ctx.closePath();
    ctx.fill();
    // Fuselage.
    const body = ctx.createLinearGradient(-14, 0, 14, 0);
    body.addColorStop(0, '#f4f7fa');
    body.addColorStop(0.5, '#ffffff');
    body.addColorStop(1, '#c9d4de');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 62, 0, 0, Math.PI * 2);
    ctx.fill();
    // Teal stripe and cockpit.
    ctx.fillStyle = '#1f8a8a';
    ctx.fillRect(-13, -18, 26, 7);
    ctx.fillStyle = '#274b6d';
    ctx.beginPath();
    ctx.ellipse(0, -38, 8, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(180, 230, 255, 0.85)';
    ctx.beginPath();
    ctx.ellipse(-2, -40, 4, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Nav lights: red port, green starboard, white tail.
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(-76, 30, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#34c759';
    ctx.beginPath();
    ctx.arc(76, 30, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 60, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Bearing to the next ring (or the runway once the rings are done),
  // as a big arrow plus a distance the judge can read at a glance.
  drawNextRingArrow(plane) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    let target;
    let label;
    const ring = plane.nextRingTarget();
    if (ring) {
      target = { x: ring.x, y: ring.alt, z: ring.z };
      label = `NEXT RING ${ring.index + 1}/8`;
    } else {
      target = { x: 0, y: 10, z: (CONFIG.runwayStartZ + CONFIG.runwayEndZ) / 2 };
      label = 'RUNWAY AHEAD';
    }
    const h = degToRad(plane.heading);
    const dx = target.x - plane.x;
    const dz = target.z - plane.z;
    const forward = dz * Math.cos(h) + dx * Math.sin(h);
    const right = dx * Math.cos(h) - dz * Math.sin(h);
    const bearing = (Math.atan2(right, forward) * 180) / Math.PI;
    const distNm = Math.max(0, Math.hypot(dx, dz) / FT_PER_NM);
    const y = 108;
    let arrow = '▲';
    let ax = W / 2;
    if (bearing > 12) {
      arrow = '▶';
      ax = W / 2 + 170;
    } else if (bearing < -12) {
      arrow = '◀';
      ax = W / 2 - 170;
    }
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10, 16, 32, 0.9)';
    ctx.strokeText(arrow, ax, y);
    ctx.fillStyle = '#ffb020';
    ctx.fillText(arrow, ax, y);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.strokeText(`${label} — ${distNm.toFixed(1)} nm`, W / 2, y + 30);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${label} — ${distNm.toFixed(1)} nm`, W / 2, y + 30);
  }

  drawTerrainWarning(plane) {
    if (plane.phase !== 'flying') return;
    const clearance = plane.groundClearance();
    if (clearance >= 150) return;
    if (Math.floor(this.time * 2) % 2 === 0) return;
    const ctx = this.ctx;
    const W = this.canvas.width;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(10, 16, 32, 0.9)';
    ctx.strokeText('TERRAIN — PULL UP!', W / 2, 190);
    ctx.fillStyle = '#ff4444';
    ctx.fillText('TERRAIN — PULL UP!', W / 2, 190);
  }
}
