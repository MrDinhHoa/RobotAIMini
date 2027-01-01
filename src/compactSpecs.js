/**
 * compactSpecs.js — smallest buildable robot: Ø48 Mecanum wheels + N20 gearmotors, one electronics deck.
 * mm, Y up, +Z = front. X < 0 is the robot's own RIGHT side. Boxes are { x, y, z, bbox: { w: X, h: Y, l: Z } }.
 */
import { makePlacement, toAABB, aabbFromBounds, aabbOverlapDepth } from './robotSpecs.js';

const TILT = (10 * Math.PI) / 180;

export const COMPACT_DIMS = Object.freeze({
  model: 'compact',
  len: 100,
  bodyW: 54,
  width: 54,
  railW: 54,
  totalW: 110,
  tw: 42.25, // wheel centre, X
  wb: 26, // half wheelbase; 4 mm between front and rear wheel
  wheelbase: 52,
  wheelDia: 48,
  wheelR: 24,
  wheelW: 25.5,
  wheelSideGap: 2.5,
  is370: false,
  groundClearance: 12,
  clearance: 12,
  trayTop: 14,
  deckT: 2,
  deckY: 34, // top of the only electronics deck
  roofY: 57,
  totalH: 57,
  wallThickness: 2,
  tolerance: 0.35,
  tilt: TILT,
});
const D = COMPACT_DIMS;
const ROOF_IN = D.roofY - D.wallThickness;

export const DECK = Object.freeze({ x: 24.6, z0: -47.6, z1: 31.5, slot: { x: 3.6, z0: -46, z1: -17 } });

/** Point on the 10° front plate: s mm up the slope, `depth` mm behind its outer face. */
export function frontPoint(x, s, depth) {
  const c = Math.cos(TILT);
  const n = Math.sin(TILT);
  return [x, D.groundClearance + s * c - depth * n, D.len / 2 - s * n - depth * c];
}
export const FRONT = Object.freeze({ slope: (D.roofY - D.groundClearance) / Math.cos(TILT), tofS: 8.2, lcdS: 29.5 });
// 1.47" LCD lying on its side: the board sits off-centre so that the picture is centred on the face
export const LCD = Object.freeze({ x: 1.4, w: 38.5, h: 22, viewX: -1.4, viewW: 32.35, viewH: 17.39, padX: 17.7, pins: ['GND', 'VCC', 'SCL', 'SDA', 'RES', 'DC', 'CS', 'BLK'] });
export const lcdPadUp = (i) => (3.5 - i) * 2.54; // from the board centre, first pin on top

// ---------- Boards lying on the deck: pads are soldered from above, no pin headers ----------
export const BOARD_LIFT = 1.5; // foam tape
export const PCB_T = 1.2;
const row = (names, fixed, axis, pitch = 2.54) =>
  Object.fromEntries(names.map((n, i) => {
    const o = (i - (names.length - 1) / 2) * pitch;
    return [n, axis === 'x' ? [o, fixed] : [fixed, o]];
  }));

const drvPads = {
  ...row(['IN4', 'IN3', 'GND', 'VCC', 'IN2', 'IN1'], -7.65, 'x'),
  ...row(['EEP', 'OUT1', 'OUT2', 'OUT3', 'OUT4', 'ULT'], 7.65, 'x'),
};
const drvBlocks = [[0, 0, 7, 6, 1.3]];

// blocks: [x, z, w, l, height above the PCB]; pads: [x, z] relative to the board centre
export const BOARDS = Object.freeze({
  s3zero: {
    x: -13.5, z: -36, w: 18, l: 23.5,
    blocks: [[0, -8.5, 9, 7.4, 3.2], [0, 1.5, 7, 7, 1], [0, 9.8, 5, 2, 1.2]],
    pads: {
      ...row(['5V', 'GND', '3V3', 'GP1', 'GP2', 'GP3', 'GP4', 'GP5', 'GP6'], -7.9, 'z'),
      ...row(['TX', 'RX', 'GP13', 'GP12', 'GP11', 'GP10', 'GP9', 'GP8', 'GP7'], 7.9, 'z'),
    },
  },
  xiao: {
    x: 13.5, z: -37.3, w: 17.8, l: 21,
    blocks: [[0, -7.2, 9, 7.4, 3.2], [0, 3.5, 11, 10.5, 2]],
    pads: {
      ...row(['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6'], -7.7, 'z'),
      ...row(['5V', 'GND', '3V3', 'D10', 'D9', 'D8', 'D7'], 7.7, 'z'),
      ANT: [-3, 9.5],
    },
  },
  drvR: { x: -9.5, z: -5, w: 16, l: 18.5, blocks: drvBlocks, pads: drvPads },
  drvL: { x: 9.5, z: -5, w: 16, l: 18.5, blocks: drvBlocks, pads: drvPads },
  buck: {
    x: -11.5, z: 18, w: 17, l: 22,
    // Last block: SS34 Schottky soldered on OUT+, so USB power cannot flow back into the regulator
    blocks: [[0, 2, 7, 7, 3], [3.5, -4.5, 5, 4, 1.5], [-7, 6.2, 2.6, 5, 2.2]],
    pads: { 'IN+': [-7, -9.5], 'IN-': [7, -9.5], '5V': [-7, 2.2], 'OUT-': [7, 9.5] },
  },
  amp: {
    x: 11.5, z: 18, w: 18, l: 19,
    blocks: [[0, 0, 5, 5, 1.2]],
    pads: { ...row(['VIN', 'GND', 'SD', 'GAIN', 'DIN', 'BCLK', 'LRC'], -8, 'x'), 'SPK+': [-2.5, 7.5], 'SPK-': [2.5, 7.5] },
  },
});
const boardTop = D.deckY + BOARD_LIFT + PCB_T;

// ---------- Everything else that carries a wire ----------
const MOTORS = { FR: [-1, 1], FL: [1, 1], RR: [-1, -1], RL: [1, -1] };
const BMS = { x: 0, y: 24, z: 34.7, w: 41, h: 8, l: 2.3 };
const MIC = { x: 0, z: 26, r: 7, y: ROOF_IN - 1.4 };
const SPK = { x: 0, z: -5, w: 30, l: 20, h: 5.5 };
const REAR = { swX: -12, jackX: 12, y: 23, depth: 12 };

/** World position and outgoing direction of every solder point, keyed "part.PIN". */
export function padMap() {
  const out = {};
  for (const [id, b] of Object.entries(BOARDS)) {
    for (const [pin, [px, pz]] of Object.entries(b.pads)) out[`${id}.${pin}`] = { p: [b.x + px, boardTop, b.z + pz], n: [0, 1, 0] };
  }
  for (const [k, [sx, sz]] of Object.entries(MOTORS)) {
    out[`m${k}.M1`] = { p: [sx * 2.2, D.wheelR, sz * D.wb - 3.5], n: [-sx, 0, 0] };
    out[`m${k}.M2`] = { p: [sx * 2.2, D.wheelR, sz * D.wb + 3.5], n: [-sx, 0, 0] };
  }
  for (const [pin, x] of [['B-', -8], ['BM', 0], ['B+', 8]]) out[`bat.${pin}`] = { p: [x, 22.5, 15], n: [0, 0, 1] };
  for (const [pin, x] of [['B-', -18.5], ['P-', -11], ['BM', 0], ['P+', 11], ['B+', 18.5]]) {
    out[`bms.${pin}`] = { p: [x, BMS.y, BMS.z + BMS.l / 2], n: [0, 0, 1] };
  }
  const zr = -D.len / 2 + D.wallThickness + REAR.depth;
  out['sw.1'] = { p: [REAR.swX - 3, REAR.y, zr], n: [0, 0, 1] };
  out['sw.2'] = { p: [REAR.swX + 3, REAR.y, zr], n: [0, 0, 1] };
  out['jack.-'] = { p: [REAR.jackX - 3, REAR.y, zr], n: [0, 0, 1] };
  out['jack.+'] = { p: [REAR.jackX + 3, REAR.y, zr], n: [0, 0, 1] };
  const back = [0, -Math.sin(TILT), -Math.cos(TILT)];
  LCD.pins.forEach((pin, i) => { out[`lcd.${pin}`] = { p: frontPoint(LCD.x + LCD.padX, FRONT.lcdS + lcdPadUp(i), 4.9), n: back }; });
  ['VIN', 'GND', 'SCL', 'SDA', 'GPIO1', 'XSHUT'].forEach((pin, i) => { out[`tof.${pin}`] = { p: frontPoint((2.5 - i) * 2.54, FRONT.tofS - 4.4, 5.1), n: back }; });
  ['L/R', 'WS', 'SCK'].forEach((pin, i) => { out[`mic.${pin}`] = { p: [MIC.x + (i - 1) * 2.54, MIC.y - 1.6, MIC.z - 4.6], n: [0, -1, 0] }; });
  ['SD', 'VDD', 'GND'].forEach((pin, i) => { out[`mic.${pin}`] = { p: [MIC.x + (i - 1) * 2.54, MIC.y - 1.6, MIC.z + 4.6], n: [0, -1, 0] }; });
  out['ant.1'] = { p: [0, ROOF_IN - 0.6, -22], n: [0, -1, 0] };
  out['spk.+'] = { p: [SPK.x - 2, ROOF_IN - 4, SPK.z + SPK.l / 2], n: [0, 0, 1] };
  out['spk.-'] = { p: [SPK.x + 2, ROOF_IN - 4, SPK.z + SPK.l / 2], n: [0, 0, 1] };
  return out;
}

export function computeCompactLayout() {
  const wheel = (sx, sz) => makePlacement(sx * D.tw, D.wheelR, sz * D.wb, { w: D.wheelW, h: D.wheelDia, l: D.wheelDia });
  const motor = (sx, sz) => makePlacement(sx * (D.bodyW / 2 - 12), D.wheelR, sz * D.wb, { w: 24, h: 10, l: 12 });
  const board = (id) => {
    const b = BOARDS[id];
    const h = BOARD_LIFT + PCB_T + Math.max(...b.blocks.map((k) => k[4]));
    return makePlacement(b.x, D.deckY + h / 2, b.z, { w: b.w, h: +h.toFixed(2), l: b.l });
  };
  const post = (x, z) => makePlacement(x, 23, z, { w: 3.6, h: 18, l: 3.6 });
  const tilted = (s, w, h, depth, x0 = 0) => {
    const [x, y, z] = frontPoint(x0, s, depth);
    return makePlacement(x, y, z, { w, h, l: 4 }, -TILT);
  };
  return {
    dims: D,
    // Keys follow the mesh convention of robotSpecs.js: left/right as seen facing the robot
    wheels: { fl: wheel(-1, 1), fr: wheel(1, 1), rl: wheel(-1, -1), rr: wheel(1, -1) },
    motors: { fl: motor(-1, 1), fr: motor(1, 1), rl: motor(-1, -1), rr: motor(1, -1) },
    battery: makePlacement(0, D.trayTop + 8.5, 0, { w: 42, h: 17, l: 30 }),
    bms: makePlacement(BMS.x, BMS.y, BMS.z, { w: BMS.w, h: BMS.h, l: BMS.l }),
    rearSwitch: makePlacement(REAR.swX, REAR.y, -D.len / 2 + D.wallThickness + REAR.depth / 2, { w: 13, h: 9, l: REAR.depth }),
    rearCharge: makePlacement(REAR.jackX, REAR.y, -D.len / 2 + D.wallThickness + REAR.depth / 2, { w: 11, h: 11, l: REAR.depth }),
    esp32: board('s3zero'),
    s3: board('xiao'),
    driver1: board('drvR'),
    driver2: board('drvL'),
    buck: board('buck'),
    amp: board('amp'),
    speaker: makePlacement(SPK.x, ROOF_IN - SPK.h / 2, SPK.z, { w: SPK.w, h: SPK.h, l: SPK.l }),
    inmp441: makePlacement(MIC.x, MIC.y - 0.1, MIC.z, { w: 14, h: 3, l: 14 }),
    oled: tilted(FRONT.lcdS, LCD.w, LCD.h, 4.2, LCD.x),
    tof: tilted(FRONT.tofS, 25, 12, 4.4),
    standoffs: [post(-22, 17.8), post(22, 17.8), post(-22, -17.8), post(22, -17.8)],
  };
}

const CRADLE_X = [13, 20]; // motor saddle under each gearbox

/** Axis-aligned solids the wires must go around. Tilted parts are sliced so their boxes stay tight. */
export function wireObstacles() {
  const L = computeCompactLayout();
  const list = [];
  const add = (name, x0, x1, y0, y1, z0, z1) => list.push({ name, min: [x0, y0, z0], max: [x1, y1, z1] });
  const place = (name, p) => {
    const { w, h, l } = p.bbox;
    add(name, p.x - w / 2, p.x + w / 2, p.y - h / 2, p.y + h / 2, p.z - l / 2, p.z + l / 2);
  };
  const s = DECK.slot;
  const y0 = D.deckY - D.deckT;
  add('deck', -DECK.x, -s.x, y0, D.deckY, DECK.z0, DECK.z1);
  add('deck', s.x, DECK.x, y0, D.deckY, DECK.z0, DECK.z1);
  add('deck', -s.x, s.x, y0, D.deckY, DECK.z0, s.z0);
  add('deck', -s.x, s.x, y0, D.deckY, s.z1, DECK.z1);
  for (const [id, b] of Object.entries(BOARDS)) {
    add(id, b.x - b.w / 2, b.x + b.w / 2, D.deckY, boardTop, b.z - b.l / 2, b.z + b.l / 2);
    for (const [x, z, w, l, h] of b.blocks) add(id, b.x + x - w / 2, b.x + x + w / 2, boardTop, boardTop + h, b.z + z - l / 2, b.z + z + l / 2);
  }
  for (const [k, m] of Object.entries(L.motors)) {
    place(`motor_${k}`, m);
    for (const sx of [Math.sign(m.x)]) {
      const [a, b] = CRADLE_X.map((v) => v * sx).sort((p, q) => p - q);
      add('cradle', a, b, D.trayTop, 19, m.z - 7.5, m.z + 7.5);
    }
  }
  for (const k of ['battery', 'bms', 'rearSwitch', 'rearCharge', 'speaker', 'inmp441']) place(k, L[k]);
  for (const p of L.standoffs) place('standoff', p);
  const slab = (name, sMid, w, h, d0, d1, x0 = 0) => {
    const n = Math.ceil(h / 3);
    for (let i = 0; i < n; i++) {
      const a = sMid - h / 2 + (h * i) / n;
      const c = [frontPoint(0, a, d0), frontPoint(0, a + h / n, d0), frontPoint(0, a, d1), frontPoint(0, a + h / n, d1)];
      const ys = c.map((p) => p[1]);
      const zs = c.map((p) => p[2]);
      add(name, x0 - w / 2, x0 + w / 2, Math.min(...ys), Math.max(...ys), Math.min(...zs), Math.max(...zs));
    }
  };
  slab('lcd', FRONT.lcdS, LCD.w, LCD.h, 2, 4.9, LCD.x);
  slab('tof', FRONT.tofS, 25, 12, 2, 5.1);
  slab('front', FRONT.slope / 2, D.bodyW, FRONT.slope, 0, 2);
  return list;
}
export { CRADLE_X };

export function validateCompactLayout(layout = computeCompactLayout()) {
  const warnings = [];
  const box = (name) => toAABB(name, layout[name]);
  const inner = ['battery', 'bms', 'rearSwitch', 'rearCharge', 'esp32', 's3', 'driver1', 'driver2', 'buck', 'amp', 'speaker', 'inmp441'].map(box);
  const parts = [
    ...inner,
    ...Object.entries(layout.motors).map(([k, m]) => toAABB(`motor_${k}`, m, 'motor')),
    ...Object.entries(layout.wheels).map(([k, m]) => toAABB(`wheel_${k}`, m, 'wheel')),
    ...layout.standoffs.map((m, i) => toAABB(`standoff_${i + 1}`, m)),
    aabbFromBounds('deck', 'plate', -DECK.x, DECK.x, D.deckY - D.deckT, D.deckY, DECK.z0, DECK.z1),
    aabbFromBounds('tray', 'plate', -25, 25, D.groundClearance, D.trayTop, -48, 43),
  ];
  let collisionCount = 0;
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      if (aabbOverlapDepth(parts[i], parts[j])) {
        collisionCount++;
        warnings.push(`Va chạm giữa ${parts[i].name} và ${parts[j].name}.`);
      }
    }
  }
  const limX = D.bodyW / 2 - D.wallThickness;
  for (const b of inner) {
    if (b.maxX > limX || b.minX < -limX || b.minZ < -D.len / 2 + D.wallThickness - 1e-6 || b.maxY > ROOF_IN + 0.2) {
      warnings.push(`${b.name} vượt khoang trong vỏ.`);
    }
  }
  const boardsTop = Math.max(...['esp32', 's3', 'driver1', 'driver2', 'buck', 'amp'].map((k) => box(k).maxY));
  const motorInner = Math.abs(layout.motors.fl.x) - 12;
  const clearances = {
    collisionCount,
    wheelSideGapMm: D.wheelSideGap,
    wheelToWheelMm: D.wheelbase - D.wheelDia,
    motorBackGapMm: 2 * motorInner,
    motorToDeck1YClearanceMm: +(D.deckY - D.deckT - box('battery').maxY).toFixed(2),
    wireSpaceMm: +(box('speaker').minY - boardsTop).toFixed(2),
  };
  const need = (key, min, label) => {
    if (clearances[key] < min) warnings.push(`${label} chỉ còn ${clearances[key]} mm (cần ≥ ${min} mm).`);
  };
  need('wheelSideGapMm', 2, 'Khe bánh xe tới vỏ');
  need('wheelToWheelMm', 3, 'Khe bánh trước tới bánh sau');
  need('motorBackGapMm', 5, 'Khe giữa hai đuôi motor');
  need('motorToDeck1YClearanceMm', 1, 'Khe pin tới tấm đỡ mạch');
  need('wireSpaceMm', 6, 'Khoang đi dây trên mạch');
  return { valid: warnings.length === 0, warnings, clearances };
}
