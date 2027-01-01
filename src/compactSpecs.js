/**
 * compactSpecs.js — smallest buildable version: Ø48 Mecanum wheels + N20 gearmotors.
 * Same conventions as robotSpecs.js: mm, Y up, +Z = front, bbox { w: X, h: Y, l: Z }.
 */
import { makePlacement, toAABB, aabbFromBounds, aabbOverlapDepth, aabbDistance3D } from './robotSpecs.js';

const DEG = Math.PI / 180;

export const COMPACT_DIMS = Object.freeze({
  model: 'compact',
  len: 146,
  bodyW: 88,
  width: 88,
  railW: 90,
  totalW: 145,
  tw: 59.75, // wheel centre, X
  wb: 48, // half wheelbase
  wheelbase: 96,
  wheelDia: 48,
  wheelR: 24,
  wheelW: 25.5,
  wheelSideGap: 3,
  is370: false,
  groundClearance: 12,
  clearance: 12,
  lowerDeckY: 33,
  midTrayY: 47.5,
  roofY: 84,
  totalH: 84,
  wallThickness: 2.4,
  tolerance: 0.35,
  visorTiltDeg: 10,
  visorBaseY: 39,
  internalCavity: { l: 141.2, w: 83.2, h: 67.2 },
});

// Deck plates: centre Z, length, width, thickness
export const COMPACT_DECKS = Object.freeze({
  deck1: { z: -8.4, l: 124, w: 82.4, t: 2.5, cut: { w: 47, l: 83 } },
  deck2: { z: -5.4, l: 130, w: 82.4, t: 2.5 },
});

export function computeCompactLayout() {
  const d = COMPACT_DIMS;
  const wheelBox = { w: d.wheelW, h: d.wheelDia, l: d.wheelDia };
  const motorBox = { w: 24, h: 10, l: 12 };
  const mx = d.bodyW / 2 - 12; // gearbox face flush with the outer wall -> 7 mm of shaft inside the wheel
  const wheel = (sx, sz) => makePlacement(sx * d.tw, d.wheelR, sz * d.wb, { ...wheelBox });
  const motor = (sx, sz) => makePlacement(sx * mx, d.wheelR, sz * d.wb, { ...motorBox });
  const post = (x, z) => makePlacement(x, d.lowerDeckY + 6, z, { w: 6, h: 12, l: 6 });
  const deck1 = (x, z, bbox) => makePlacement(x, d.lowerDeckY + bbox.h / 2, z, bbox);
  const deck2 = (x, z, bbox) => makePlacement(x, d.midTrayY + bbox.h / 2, z, bbox);

  return {
    dims: d,
    wheels: { fl: wheel(-1, 1), fr: wheel(1, 1), rl: wheel(-1, -1), rr: wheel(1, -1) },
    motors: { fl: motor(-1, 1), fr: motor(1, 1), rl: motor(-1, -1), rr: motor(1, -1) },
    battery: makePlacement(0, d.groundClearance + 15.5, 0, { w: 41, h: 25, l: 77 }),
    driver1: deck1(-32.4, 4, { w: 16, h: 5, l: 18.5 }),
    driver2: deck1(32.4, 4, { w: 16, h: 5, l: 18.5 }),
    buck: deck1(0, -53, { w: 22, h: 5, l: 17 }),
    rearSwitch: deck1(-26, -63.5, { w: 13, h: 9, l: 14 }),
    rearCharge: deck1(26, -63.5, { w: 11, h: 11, l: 14 }),
    hcsr04: makePlacement(0, 28, 64, { w: 45, h: 20, l: 17 }),
    esp32: deck2(-25, -58.5, { w: 18, h: 8, l: 23.5 }),
    s3: deck2(24, -41, { w: 28, h: 19, l: 58 }),
    amp: deck2(-25, -18, { w: 19, h: 10, l: 18 }),
    oled: makePlacement(0, 60.8, 65.14, { w: 35.4, h: 34, l: 9 }, -d.visorTiltDeg * DEG),
    inmp441: makePlacement(-30, 65, 64, { w: 14, h: 14, l: 11 }),
    acousticPod: makePlacement(0, d.roofY - d.wallThickness - d.tolerance - 8, 14, { w: 32, h: 16, l: 32 }),
    speaker: makePlacement(0, d.roofY - d.wallThickness - d.tolerance - 8, 14, { w: 28, h: 11, l: 28 }),
    standoffs: [post(-37.5, 47), post(37.5, 47), post(-37.5, -47), post(37.5, -47)],
  };
}

export function validateCompactLayout(layout = computeCompactLayout()) {
  const d = layout.dims;
  const { deck1: p1, deck2: p2 } = COMPACT_DECKS;
  const warnings = [];
  const box = (name) => toAABB(name, layout[name]);
  const names = ['battery', 'driver1', 'driver2', 'buck', 'rearSwitch', 'rearCharge', 'hcsr04', 'esp32', 's3', 'amp', 'oled', 'inmp441', 'acousticPod'];
  const parts = [
    ...names.map(box),
    ...Object.entries(layout.motors).map(([k, m]) => toAABB(`motor_${k}`, m, 'motor')),
    ...Object.entries(layout.wheels).map(([k, m]) => toAABB(`wheel_${k}`, m, 'wheel')),
    ...layout.standoffs.map((m, i) => toAABB(`standoff_${i + 1}`, m)),
  ];
  const slab = (name, p, topY, x0, x1, z0, z1) => aabbFromBounds(name, 'plate', x0, x1, topY - p.t, topY, z0, z1);
  const z0 = p1.z - p1.l / 2;
  const z1 = p1.z + p1.l / 2;
  const cx = p1.cut.w / 2;
  const cz = p1.cut.l / 2;
  const hw = p1.w / 2;
  const plates = [
    slab('deck1_front', p1, d.lowerDeckY, -hw, hw, cz, z1),
    slab('deck1_rear', p1, d.lowerDeckY, -hw, hw, z0, -cz),
    slab('deck1_left', p1, d.lowerDeckY, -hw, -cx, -cz, cz),
    slab('deck1_right', p1, d.lowerDeckY, cx, hw, -cz, cz),
    slab('deck2', p2, d.midTrayY, -p2.w / 2, p2.w / 2, p2.z - p2.l / 2, p2.z + p2.l / 2),
  ];
  const all = [...parts, ...plates];
  let collisionCount = 0;
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      if (all[i].category === 'plate' && all[j].category === 'plate') continue;
      if (aabbOverlapDepth(all[i], all[j])) {
        collisionCount++;
        warnings.push(`Va chạm giữa ${all[i].name} và ${all[j].name}.`);
      }
    }
  }

  // Everything except wheels and the flush motor faces / front sensor stays inside the shell walls
  for (const b of parts) {
    if (b.category === 'wheel' || b.category === 'motor') continue;
    const limX = d.bodyW / 2 - d.wallThickness;
    const limZ = b.name === 'hcsr04' ? d.len / 2 : d.len / 2 - d.wallThickness;
    if (b.maxX > limX + 1e-6 || b.minX < -limX - 1e-6) warnings.push(`${b.name} vượt bề rộng khoang trong.`);
    if (b.maxZ > limZ + 1e-6 || b.minZ < -limZ - 1e-6) warnings.push(`${b.name} vượt chiều dài khoang trong.`);
    if (b.minY < d.groundClearance || b.maxY > d.roofY - d.wallThickness + 1e-6) warnings.push(`${b.name} vượt chiều cao khoang trong.`);
  }

  // Antenna end of each board: 8 mm (S3) / 5 mm (S3-Zero) at the +Z edge
  const ant = (b, len, halfW) => aabbFromBounds('ant', 'ant', (b.minX + b.maxX) / 2 - halfW, (b.minX + b.maxX) / 2 + halfW, d.midTrayY + 4.5, d.midTrayY + 8, b.maxZ - len, b.maxZ);
  const metal = ['battery', 'driver1', 'driver2', 'buck', 'acousticPod', 'amp'].map(box);
  const rf = [ant(box('s3'), 8, 9), ant(box('esp32'), 5, 5)].flatMap((a) => metal.map((m) => aabbDistance3D(a, m)));
  const motorTop = d.wheelR + 5;
  const clearances = {
    collisionCount,
    wheelSideGapMm: d.wheelSideGap,
    motorToDeck1YClearanceMm: +(d.lowerDeckY - p1.t - motorTop).toFixed(2),
    driverTopAirflowMm: +(d.midTrayY - p2.t - box('driver1').maxY).toFixed(2),
    minRfKeepoutMm: +Math.min(...rf).toFixed(2),
    hcsr04FloorMarginMm: +(layout.hcsr04.y - 8 - 50 * Math.tan(15 * DEG)).toFixed(2),
  };
  const need = (key, min, label) => {
    if (clearances[key] < min) warnings.push(`${label} chỉ còn ${clearances[key]} mm (cần ≥ ${min} mm).`);
  };
  need('wheelSideGapMm', 2, 'Khe bánh xe tới vỏ');
  need('motorToDeck1YClearanceMm', 1, 'Khe motor tới tầng 1');
  need('driverTopAirflowMm', 4, 'Khe thoáng trên DRV8833');
  need('minRfKeepoutMm', 10, 'Khoảng cách ăng-ten');
  need('hcsr04FloorMarginMm', 0, 'Khoảng tránh dội sàn HC-SR04');
  return { valid: warnings.length === 0, warnings, clearances };
}
