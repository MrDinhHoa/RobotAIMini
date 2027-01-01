import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HARDWARE_SPECS,
  computeEnclosureDimensions,
  computeComponentLayout,
  getCollidableBoxes,
  validateLayout,
  computeMecanumWheelSpeeds,
} from '../../src/robotSpecs.js';

const EXPECTED_IDS = [
  'chassis',
  'mecanum',
  'battery',
  'buck',
  'driver',
  'esp32',
  's3',
  'oled',
  'audio',
  'hcsr04',
];

function independentOverlaps(a, b) {
  const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
  const oy = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);
  const oz = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
  return ox > 1e-4 && oy > 1e-4 && oz > 1e-4;
}

test('HARDWARE_SPECS includes all 10 subsystems with positive dims and Vietnamese notes', () => {
  assert.deepEqual(Object.keys(HARDWARE_SPECS).sort(), [...EXPECTED_IDS].sort());
  for (const id of EXPECTED_IDS) {
    const spec = HARDWARE_SPECS[id];
    assert.ok(spec, `Missing spec for ${id}`);
    assert.ok(Number.isFinite(spec.l) && spec.l > 0, `${id}.l must be positive`);
    assert.ok(Number.isFinite(spec.w) && spec.w > 0, `${id}.w must be positive`);
    assert.ok(Number.isFinite(spec.h) && spec.h > 0, `${id}.h must be positive`);
    assert.ok(Number.isFinite(spec.clearanceMm) && spec.clearanceMm > 0, `${id}.clearanceMm must be positive`);
    assert.equal(typeof spec.notesVi, 'string');
    assert.ok(spec.notesVi.trim().length > 10, `${id}.notesVi must be descriptive Vietnamese`);
  }
});

test('computeEnclosureDimensions produces exact values for wheelDia=60 and wheelDia=80', () => {
  const d60 = computeEnclosureDimensions({ len: 220, width: 156, wheelDia: 60 });
  assert.equal(d60.len, 220);
  assert.equal(d60.bodyW, 156);
  assert.equal(d60.railW, 164);
  assert.equal(d60.wheelR, 30);
  assert.equal(d60.wheelW, 30);
  assert.equal(d60.tw, 100);
  assert.equal(d60.totalW, 230);
  assert.equal(d60.wheelbase, 154);
  assert.equal(d60.groundClearance, 18);
  assert.equal(d60.lowerDeckY, 45);
  assert.equal(d60.midTrayY, 67);
  assert.equal(d60.roofY, 126);
  assert.equal(d60.totalH, 126);
  assert.equal(d60.wallThickness, 2.8);
  assert.equal(d60.tolerance, 0.35);
  assert.equal(d60.visorTiltDeg, 10);
  assert.deepEqual(d60.internalCavity, { l: 214.4, w: 150.4, h: 102.4 });

  const d80 = computeEnclosureDimensions({ len: 220, width: 156, wheelDia: 80 });
  assert.equal(d80.len, 220);
  assert.equal(d80.bodyW, 156);
  assert.equal(d80.railW, 164);
  assert.equal(d80.wheelR, 40);
  assert.equal(d80.wheelW, 38);
  assert.equal(d80.tw, 104);
  assert.equal(d80.totalW, 246);
  assert.equal(d80.wheelbase, 154);
  assert.equal(d80.groundClearance, 26);
  assert.equal(d80.lowerDeckY, 58);
  assert.equal(d80.midTrayY, 80);
  assert.equal(d80.roofY, 136);
  assert.equal(d80.totalH, 136);
  assert.deepEqual(d80.internalCavity, { l: 214.4, w: 150.4, h: 104.4 });
});

test('computeComponentLayout and validateLayout have zero AABB collisions and pass all clearances across len=180..280 and wheelDia=60,80', () => {
  for (const wheelDia of [60, 80]) {
    for (const len of [180, 220, 260, 280]) {
      const cfg = { len, width: 156, wheelDia };
      const layout = computeComponentLayout(cfg);
      const val = validateLayout(cfg);

      assert.equal(val.valid, true, `Expected valid=true for len=${len}, wheelDia=${wheelDia}, warnings=${val.warnings.join(' | ')}`);
      assert.equal(val.warnings.length, 0);
      assert.equal(val.clearances.collisionCount, 0);
      assert.ok(val.clearances.minRfKeepoutMm >= 12, `RF keepout < 12mm: ${val.clearances.minRfKeepoutMm}`);
      assert.ok(val.clearances.wheelSideGapMm >= 6, `Wheel sidewall gap < 6mm: ${val.clearances.wheelSideGapMm}`);
      assert.equal(val.clearances.rearMotorOverhangMm, 0, 'Rear motor must have zero overhang');
      assert.ok(val.clearances.motorToDeck1YClearanceMm > 0, 'Motor-to-Deck1 Y clearance must be > 0');
      assert.ok(val.clearances.driverTopAirflowMm >= 4, 'TB6612FNG top airflow must be >= 4mm');
      assert.ok(val.clearances.hcsr04FovClearMm > 0, 'HC-SR04 FOV must be unobstructed');

      // Independently verify pairwise AABB non-intersection
      const { modules, structures } = getCollidableBoxes(cfg);
      const all = [...modules, ...structures];
      for (let i = 0; i < all.length; i++) {
        for (let j = i + 1; j < all.length; j++) {
          const a = all[i];
          const b = all[j];
          if ((a.name === 'speaker' && b.name === 'acousticPod') || (b.name === 'speaker' && a.name === 'acousticPod')) {
            continue;
          }
          if (a.category === 'deck1' && b.category === 'deck1') {
            continue;
          }
          assert.equal(
            independentOverlaps(a, b),
            false,
            `Unexpected independent AABB overlap between ${a.name} and ${b.name} at len=${len}, wheelDia=${wheelDia}`
          );
        }
      }

      // Speaker and MAX98357A amp must be cleanly separated
      const spk = modules.find((m) => m.name === 'speaker');
      const amp = modules.find((m) => m.name === 'amp');
      assert.equal(independentOverlaps(spk, amp), false, 'Speaker and MAX98357A amp must not overlap');

      // Verify motor Z alignment and zero rear overhang
      for (const key of ['fl', 'fr', 'rl', 'rr']) {
        const m = layout.motors[key];
        const zMin = m.z - m.bbox.l / 2;
        const zMax = m.z + m.bbox.l / 2;
        assert.ok(zMin >= -len / 2, `${key} motor zMin ${zMin} < -${len / 2}`);
        assert.ok(zMax <= len / 2, `${key} motor zMax ${zMax} > ${len / 2}`);
      }
      if (wheelDia === 60) {
        assert.equal(layout.motors.rl.rotY, Math.PI);
        assert.equal(layout.motors.rr.rotY, Math.PI);
        assert.equal(layout.motors.fl.z + 20.5, layout.dims.wb);
        assert.equal(layout.motors.rl.z - 20.5, -layout.dims.wb);
      }
    }
  }
});

test('validateLayout catches invalid configurations with Vietnamese warnings', () => {
  const shortCfg = validateLayout({ len: 130, width: 156, wheelDia: 60 });
  assert.equal(shortCfg.valid, false);
  assert.ok(shortCfg.warnings.length > 0);

  const badWheel = validateLayout({ len: 220, width: 156, wheelDia: 70 });
  assert.equal(badWheel.valid, false);
  assert.ok(badWheel.warnings.some((w) => w.includes('Đường kính bánh')));

  const narrowCfg = validateLayout({ len: 220, width: 100, wheelDia: 80 });
  assert.equal(narrowCfg.valid, false);
  assert.ok(narrowCfg.warnings.some((w) => w.includes('Chiều rộng')));

  // Regression tests for explicit NaN / Infinity and out-of-envelope lengths (180..280 mm)
  assert.equal(validateLayout().valid, true);
  assert.equal(validateLayout({}).valid, true);

  for (const invalidCfg of [
    { len: NaN },
    { width: Infinity },
    { wheelDia: NaN },
    { len: 150, wheelDia: 80 },
    { len: 170, wheelDia: 60 },
    { len: 290, wheelDia: 60 },
  ]) {
    const res = validateLayout(invalidCfg);
    assert.equal(res.valid, false, `Expected valid=false for ${JSON.stringify(invalidCfg)}`);
    assert.ok(res.warnings.length > 0, `Expected warnings for ${JSON.stringify(invalidCfg)}`);
  }

  const len150 = validateLayout({ len: 150, wheelDia: 80 });
  assert.ok(len150.warnings.some((w) => w.includes('180–280')));
  assert.ok(len150.warnings.some((w) => w.includes('buck') && w.includes('khoang pin')));

  const layout80 = computeComponentLayout({ len: 220, width: 156, wheelDia: 80 });
  assert.equal(layout80.motors.fl.bbox.l, 30);
});

test('computeMecanumWheelSpeeds computes exact X-pattern kinematics and normalizes to [-1, 1]', () => {
  assert.deepEqual(computeMecanumWheelSpeeds(0, 0, 0), { fl: 0, fr: 0, rl: 0, rr: 0 });
  assert.deepEqual(computeMecanumWheelSpeeds(0, 1, 0), { fl: 1, fr: 1, rl: 1, rr: 1 });
  assert.deepEqual(computeMecanumWheelSpeeds(0, -1, 0), { fl: -1, fr: -1, rl: -1, rr: -1 });
  assert.deepEqual(computeMecanumWheelSpeeds(1, 0, 0), { fl: 1, fr: -1, rl: -1, rr: 1 });
  assert.deepEqual(computeMecanumWheelSpeeds(-1, 0, 0), { fl: -1, fr: 1, rl: 1, rr: -1 });
  assert.deepEqual(computeMecanumWheelSpeeds(0, 0, 1), { fl: 1, fr: -1, rl: 1, rr: -1 });
  assert.deepEqual(computeMecanumWheelSpeeds(0, 0, -1), { fl: -1, fr: 1, rl: -1, rr: 1 });

  // Regression tests for numeric string coercion and independent per-axis NaN guarding
  assert.deepEqual(computeMecanumWheelSpeeds('1', '0', '0'), { fl: 1, fr: -1, rl: -1, rr: 1 });
  assert.deepEqual(computeMecanumWheelSpeeds(1, NaN, 0), { fl: 1, fr: -1, rl: -1, rr: 1 });

  const combined = computeMecanumWheelSpeeds(1, 1, 1);
  assert.equal(combined.fl, 1);
  assert.ok(Math.abs(combined.fr - -1 / 3) < 1e-12);
  assert.ok(Math.abs(combined.rl - 1 / 3) < 1e-12);
  assert.ok(Math.abs(combined.rr - 1 / 3) < 1e-12);
  for (const val of Object.values(combined)) {
    assert.ok(val >= -1 && val <= 1);
  }
});
