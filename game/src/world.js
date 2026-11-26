// The valley: terrain, river, lake, fields, trees, the airfield settlement
// and the eight-ring course. Everything is seeded, so the course never moves.

import { CONFIG } from './config.js';
import { mulberry32, clamp, smoothstep } from './random.js';

const FIELD_COLORS = ['#5d8a3c', '#7a9a45', '#c2a44a', '#4e7d38', '#8aa84f', '#b3913f'];

export function buildWorld(seed) {
  const rng = mulberry32(seed);
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const p3 = rng() * Math.PI * 2;
  const riverPhase = rng() * Math.PI * 2;

  // Gentle valley floor, flattened into the airfield plateau at the far end.
  function terrainHeight(x, z) {
    const base =
      55 +
      45 * Math.sin(z * 0.00011 + p1) +
      28 * Math.sin(z * 0.00029 + p2) +
      14 * Math.sin(z * 0.00061 + p3);
    const flat = smoothstep(52000, 56000, z);
    let h = base * (1 - flat) + 4 * flat;
    const ax = Math.abs(x);
    if (ax > 2400) h += (ax - 2400) * 0.35;
    return Math.max(2, h);
  }

  function riverX(z) {
    return 800 * Math.sin(z * 0.00007 + riverPhase) + 300 * Math.sin(z * 0.00019 + riverPhase * 2);
  }

  const lake = { x: -1300, z: 30000, rx: 1500, rz: 2100 };

  const fields = [];
  for (let i = 0; i < 14; i++) {
    const z0 = 3000 + rng() * 50000;
    fields.push({
      z0,
      z1: z0 + 800 + rng() * 1000,
      x0: -2200 + rng() * 3200,
      x1: 0,
      color: FIELD_COLORS[Math.floor(rng() * FIELD_COLORS.length)],
    });
    fields[i].x1 = fields[i].x0 + 500 + rng() * 700;
  }

  const trees = [];
  for (let i = 0; i < 220; i++) {
    const x = -2600 + rng() * 5200;
    const z = 2000 + rng() * 53000;
    const dx = (x - lake.x) / lake.rx;
    const dz = (z - lake.z) / lake.rz;
    if (dx * dx + dz * dz < 1.15) continue; // keep the lake clear
    if (z > 54500 && Math.abs(x) < 500) continue; // keep the runway clear
    trees.push({ x, z, s: 0.7 + rng() * 0.9 });
  }

  // A small settlement beside the airfield: houses, two hangars, a tower.
  const buildings = [];
  for (let i = 0; i < 16; i++) {
    buildings.push({
      x: 600 + rng() * 1100,
      z: 54000 + rng() * 1800,
      w: 60 + rng() * 80,
      h: 26 + rng() * 22,
      roof: ['#b0563a', '#7a4a35', '#5a6b7d'][Math.floor(rng() * 3)],
    });
  }
  const hangars = [
    { x: -520, z: 55000, w: 300, h: 62 },
    { x: -850, z: 55600, w: 260, h: 58 },
  ];
  const tower = { x: 350, z: 55400, h: 150 };

  const rings = [];
  for (let i = 0; i < CONFIG.ringCount; i++) {
    rings.push({
      index: i,
      z: 6000 + i * 6000,
      x: -1100 + rng() * 2200,
      alt: 520 + rng() * 320,
      radius: CONFIG.ringRadiusFt,
    });
  }

  const clouds = [];
  const layers = [
    { alt: 2500, count: 10 },
    { alt: 1900, count: 12 },
    { alt: 1300, count: 8 },
  ];
  for (const layer of layers) {
    for (let i = 0; i < layer.count; i++) {
      clouds.push({
        x: -6000 + rng() * 12000,
        z: rng() * 64000,
        alt: layer.alt + rng() * 200,
        rx: 500 + rng() * 900,
        alpha: 0.35 + rng() * 0.35,
      });
    }
  }

  return {
    terrainHeight,
    riverX,
    lake,
    fields,
    trees,
    buildings,
    hangars,
    tower,
    rings,
    clouds,
    runway: {
      z0: CONFIG.runwayStartZ,
      z1: CONFIG.runwayEndZ,
      x0: -CONFIG.runwayHalfWidthFt,
      x1: CONFIG.runwayHalfWidthFt,
    },
    groundAtStart: terrainHeight(0, 0),
  };
}
