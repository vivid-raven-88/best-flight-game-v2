// Tuning constants for Aurora Valley — Ring Run (v2).
// One foot is one world unit; speeds are knots, altitudes feet.

export const CONFIG = {
  seed: 20261126,
  courseLengthFt: 60000,
  runwayStartZ: 56000,
  runwayEndZ: 60000,
  runwayHalfWidthFt: 150,
  ringCount: 8,
  ringRadiusFt: 230,
  ringFuelBonus: 12,
  ringScore: 100,
  landingBonus: 200,
  landingMinRings: 4,
  startAltFt: 700,
  startSpeedKts: 120,
  minSpeedKts: 55,
  maxSpeedKts: 175,
  // Fuel: percent per second at full throttle, eased down at low throttle.
  fuelDrainPerSec: 0.35,
  // How far ahead the camera draws the world, in feet.
  viewDistanceFt: 9000,
  runwayDrawDistanceFt: 14000,
  // Flight feel.
  pitchClimbDeg: 10,
  pitchDiveDeg: -12,
  maxBankDeg: 38,
  turnRatePerBank: 0.11,
  throttleStepPerSec: 45,
  // Win: time bonus is 2 points per second under 300 s on the 8-ring win.
  parSeconds: 300,
  timeBonusPerSec: 2,
};
