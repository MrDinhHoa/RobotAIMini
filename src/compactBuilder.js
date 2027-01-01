/**
 * compactBuilder.js — 3D model of the smallest robot (Ø48 wheels + N20 motors).
 * Returns the same shape as buildRobotModel() so the studio can swap models freely.
 */
import * as THREE from 'three';
import { PARTS_INFO, tagPart, createStandoff, createMecanumWheel, createOledFace, makeStatusLeds } from './robotBuilder.js';
import {
  createProceduralTextures,
  makeRoundedRectShape,
  makeRoundedRectHole,
  makeCircleHole,
  normalizeExtrudeUVs,
  registerShell,
  setShellMode,
} from './shellBuilder.js';
import {
  BOARDS, BOARD_LIFT, COMPACT_DIMS, CRADLE_X, DECK, FRONT, LCD, PCB_T,
  computeCompactLayout, frontPoint, lcdPadUp, padMap, validateCompactLayout,
} from './compactSpecs.js';
import { wirePath } from './wirePath.js';
import { KINDS, NETS, WIRES } from './wiring.js';
import routes from './wireRoutes.json' with { type: 'json' };

// Only the fields that differ from the standard robot
const COMPACT_PARTS = {
  chassis: {
    layer: 'Khung xe',
    name: 'Khay đáy + Tấm đỡ mạch',
    dims: 'Khay 95 × 49.3 mm | Tấm 79 × 49 × 2 mm',
    desc: 'Khay đáy giữ motor, pin, BMS, công tắc và giắc sạc. Một tấm duy nhất phía trên giữ cả 6 mạch điện tử, thay cho 2 tầng trước đây.',
    mountNotes: '4 trụ M2 × 18 mm tại X = ±22, Z = ±17.8. Tấm đỡ mạch có khe giữa 7.2 mm để luồn dây từ dưới lên.',
  },
  shell: {
    name: 'Vỏ chụp in 3D',
    dims: '100 × 54 × 57 mm',
    desc: 'Vỏ liền khối chụp từ trên xuống, vách 2 mm (5 đường in với đầu phun 0.4). Mặt trước nghiêng 10°.',
    mountNotes: 'Hai bên có rãnh hở đáy 12.7 mm nên chụp vỏ được khi motor đã lắp. Lắp bánh sau cùng. Bánh cách vỏ 2.5 mm.',
  },
  mecanum: {
    name: '4× Bánh Mecanum Ø48 + Motor N20',
    dims: 'Bánh Ø48 × 25.5 mm | Motor 24 × 12 × 10 mm',
    desc: 'Hai motor đặt đối lưng, đuôi cách nhau 6 mm. Đây là giới hạn nhỏ nhất theo bề ngang; hai bánh nối đuôi là giới hạn theo chiều dài.',
    mountNotes: 'Hàn dây motor rồi bọc ống co nhiệt: hai chân motor đối diện chỉ cách nhau khoảng 3 mm. Còn 7.5 mm trục cắm vào khớp nối bánh.',
  },
  battery: {
    layer: 'Khay đáy',
    name: 'Pin LiPo 2S (2 × 803040) + BMS',
    dims: 'Pin 42 × 30 × 17 mm | BMS 41 × 8 × 2.3 mm',
    desc: 'Hai viên LiPo dẹt 803040 (3.7 V, khoảng 1000 mAh) nối tiếp thành 7.4 V. Mạch BMS 2S bảo vệ quá sạc, quá xả và chập.',
    mountNotes: 'Nằm giữa hai cặp motor, dán băng dính hai mặt. Chừa 1 mm phía trên vì pin LiPo phồng nhẹ khi dùng lâu. Không siết ép pin.',
  },
  buck: {
    layer: 'Tấm đỡ mạch, trước trái',
    name: 'Mạch hạ áp mini MP1584EN',
    dims: '22 × 17 × 5 mm',
    desc: 'Hạ 7.4 V từ pin xuống 5 V để nuôi ESP32-S3-Zero, XIAO ESP32S3 và ampli.',
    mountNotes: 'Hàn 1 diode SS34 nối tiếp ở OUT+ để điện USB không chạy ngược vào mạch. Chỉnh 5.3 V đo tại OUT+ (sau diode còn khoảng 5 V) trước khi nối các mạch khác.',
  },
  driver: {
    layer: 'Tấm đỡ mạch, giữa',
    name: '2× Driver DRV8833',
    dims: '18.5 × 16 mm (×2), không hàn chân cắm',
    desc: 'Mỗi mạch lái 2 motor cùng một bên xe. Điện áp 2.7–10.8 V, khoảng 1.2–1.5 A mỗi kênh.',
    mountNotes: 'Hàng chân IN quay ra sau (về phía ESP32-S3-Zero), hàng OUT quay ra trước.',
  },
  esp32: {
    layer: 'Tấm đỡ mạch, sau trái',
    name: 'ESP32-S3-Zero (lái xe)',
    dims: '23.5 × 18 mm, không hàn chân cắm',
    desc: 'Nhận tay cầm Xbox qua Bluetooth LE, phát 8 kênh PWM cho 4 motor, đọc cảm biến khoảng cách.',
    mountNotes: 'Phía sau bên trái (nhìn từ trước), cổng USB-C quay ra sau.',
  },
  s3: {
    name: 'XIAO ESP32S3 (Xiaozhi AI)',
    dims: '21 × 17.8 mm, không hàn chân cắm',
    layer: 'Tấm đỡ mạch, sau phải',
    desc: '8 MB flash + 8 MB PSRAM. Thay cho mạch ESP32-S3 N16R8 dài 58 mm. Chạy Xiaozhi: mic, loa, màn hình.',
    mountNotes: 'Cổng USB-C quay ra sau. Dán ăng-ten kèm theo lên mặt trong nóc vỏ.',
  },
  oled: {
    layer: 'Mặt trước',
    name: 'Màn hình màu LCD 1.47" (ST7789)',
    dims: '38.5 × 22 × 4.2 mm | Vùng hiện 32.4 × 17.4 mm',
    desc: 'LCD IPS màu 320 × 172 hiển thị khuôn mặt Xiaozhi. Vùng hiện lớn gấp 2.4 lần OLED 0.96" mà xe không phải to thêm.',
    mountNotes: 'Gắn nằm ngang sau mặt trước nghiêng 10°. Hàn dây trực tiếp vào 8 lỗ. Ngay tại mạch: CS nối GND, RES và BLK nối VCC.',
  },
  audio: {
    layer: 'Nóc vỏ + tấm đỡ mạch',
    name: 'Mic INMP441 + Loa 2030 + MAX98357A',
    dims: 'Loa 30 × 20 × 5.5 mm | Mic Ø14 | Ampli 19 × 18 mm',
    desc: 'Loa 2030 có sẵn hộp âm kín nên không cần in hộp loa riêng. Mic hướng lên trời để nghe đều mọi phía.',
    mountNotes: 'Loa và mic dán vào mặt trong nóc vỏ. Đệm xốp quanh mic để bớt rung từ loa và motor.',
  },
  hcsr04: {
    layer: 'Mặt trước, sát gầm',
    name: 'Cảm biến khoảng cách VL53L0X',
    dims: '25 × 12 × 4.4 mm',
    desc: 'Cảm biến laser đo khoảng cách, thay HC-SR04 (45 × 20 × 17 mm). Chạy 3.3 V nên không cần cầu chia điện trở.',
    mountNotes: 'Ngửa lên 10° theo mặt trước để tia không quét trúng sàn. Gỡ lớp phim bảo vệ trên mắt cảm biến.',
  },
};
export const COMPACT_PARTS_INFO = PARTS_INFO.map((p) => ({ ...p, ...COMPACT_PARTS[p.id] }));

const D = COMPACT_DIMS;
const std = (color, roughness = 0.5, metalness = 0.1, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

function box(parent, mat, w, h, l, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function cyl(parent, mat, r, h, axis, x, y, z, seg = 18) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** N20 gearmotor, 24 mm body centred on the origin, shaft pointing to `side` on X. */
function createN20(side) {
  const g = new THREE.Group();
  const brass = std(0xd4a72c, 0.28, 0.85);
  const silver = std(0xcbd5e1, 0.25, 0.88);
  box(g, brass, 1, 10, 12, side * 11.5, 0, 0);
  box(g, brass, 1, 10, 12, side * 3.5, 0, 0);
  for (const [z, y] of [[2.6, 1.5], [-2.4, -2]]) cyl(g, silver, 2.2, 7, 'x', side * 7.5, y, z, 12);
  const can = cyl(g, silver, 6, 14, 'x', side * -4, 0, 0, 24);
  can.scale.x = 5 / 6; // cylinder X is world Y after the rotation: 10 mm across the flats
  cyl(g, std(0xf8fafc, 0.6), 3, 1, 'x', side * -11.5, 0, 0, 14);
  for (const z of [-3.5, 3.5]) box(g, brass, 1.6, 2, 0.6, side * -12, 0, z); // solder tabs
  cyl(g, silver, 1.5, 10, 'x', side * 17, 0, 0, 14);
  return g;
}

const BOARD_LOOK = {
  s3zero: [0x111827, [0xd1d5db, 0x0f172a, 0xb91c1c]],
  xiao: [0x1f2937, [0xd1d5db, 0xc7ccd3]],
  drvR: [0x7c1d6f, [0x0f172a]],
  drvL: [0x7c1d6f, [0x0f172a]],
  buck: [0x1d4ed8, [0x1f2937, 0x0f172a, 0x27272a]],
  amp: [0x6b21a8, [0x0f172a]],
};
/** Board from the spec table: PCB, its tall components and one gold ring per solder pad. */
function createBoard(id, statusMat) {
  const b = BOARDS[id];
  const [pcb, blockColors] = BOARD_LOOK[id];
  const g = new THREE.Group();
  const y = BOARD_LIFT + PCB_T;
  box(g, std(0xe5e7eb, 0.95, 0), b.w * 0.5, BOARD_LIFT - 0.05, b.l * 0.5, 0, BOARD_LIFT / 2, 0); // foam tape
  box(g, std(pcb, 0.48), b.w, PCB_T, b.l, 0, BOARD_LIFT + PCB_T / 2, 0);
  b.blocks.forEach(([x, z, w, l, h], i) => {
    const metal = blockColors[i] > 0xc00000;
    box(g, std(blockColors[i], metal ? 0.25 : 0.55, metal ? 0.8 : 0.1), w, h, l, x, y + h / 2, z);
  });
  const gold = std(0xfacc15, 0.25, 0.85);
  const geo = new THREE.CylinderGeometry(0.85, 0.85, 0.12, 10);
  for (const [x, z] of Object.values(b.pads)) {
    const m = new THREE.Mesh(geo, gold);
    m.position.set(x, y + 0.05, z);
    g.add(m);
  }
  const silk = createSilk({ ...b, nameZ: id === 'xiao' ? 0.94 : id === 's3zero' ? 0.79 : id === 'amp' ? 0.32 : 0.94 }, { s3zero: 'S3-ZERO', xiao: 'XIAO S3', drvR: '', drvL: '', buck: 'MP1584', amp: 'MAX98357A' }[id], id === 'xiao' ? 0.75 : 0.85);
  silk.position.y = y + 0.02;
  g.add(silk);
  if (id.startsWith('drv')) { // no free space on the board, so the name goes on the chip
    const chip = createSilk({ w: 7, l: 6 }, 'DRV8833', 0.9);
    chip.position.y = y + b.blocks[0][4] + 0.02;
    g.add(chip);
  }
  if (statusMat) box(g, statusMat, 2, 0.8, 2, 5.4, y + 0.4, 5.5).userData.isStatusLed = true;
  return g;
}

function createBattery() {
  const g = new THREE.Group();
  const foil = std(0xaeb8c4, 0.32, 0.6);
  for (const y of [4.2, 12.7]) box(g, foil, 41.5, 8.3, 29.5, 0, y, 0);
  box(g, std(0xf59e0b, 0.5), 42, 16.9, 7, 0, 8.45, 4); // kapton wrap
  const label = createSilk({ w: 36, l: 12, nameZ: 0.4 }, 'LiPo 2S  7.4 V', 2);
  label.material.color.set(0x1e293b);
  label.position.set(0, 16.92, -6);
  g.add(label);
  return g;
}
function createBms() {
  const g = new THREE.Group();
  box(g, std(0x1d4ed8, 0.45), 41, 8, 1.1, 0, 0, -0.55);
  for (const x of [-7.5, -3.5, 3.5, 7.5]) box(g, std(0x0f172a), 3, 3.6, 1, x, 1.6, 0.5);
  const gold = std(0xfacc15, 0.25, 0.85);
  for (const x of [-18.5, -11, 0, 11, 18.5]) box(g, gold, 2.6, 2.6, 0.15, x, 0, 0.1);
  return g;
}

const extrude = (shape, depth) =>
  normalizeExtrudeUVs(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 }));

function createDeck() {
  const w = DECK.x * 2;
  const l = DECK.z1 - DECK.z0;
  const s = DECK.slot;
  const cz = (DECK.z0 + DECK.z1) / 2;
  const shape = makeRoundedRectShape(w, l, 2);
  // Shape +Y becomes world +Z after rotateX(90°)
  shape.holes.push(makeRoundedRectHole(s.x * 2, s.z1 - s.z0, 1, 1, 0, (s.z0 + s.z1) / 2 - cz));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: D.deckT, bevelEnabled: false, curveSegments: 6 }).rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, std(0x9fb4c8, 0.5, 0, { transparent: true, opacity: 0.55 }));
  mesh.position.set(0, D.deckY, cz);
  return mesh;
}

/** Bottom tray with the four motor saddles. */
function createTray() {
  const g = new THREE.Group();
  const mat = std(0x2b323d, 0.7);
  box(g, mat, 49.3, 1.95, 90.6, 0, D.groundClearance + 0.98, -2.35);
  for (const sx of [-1, 1]) box(g, mat, 11, 1.95, 4, sx * 19.1, D.groundClearance + 0.98, 44.95); // leaves a notch for the distance sensor
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = CRADLE_X[1] - CRADLE_X[0];
    box(g, mat, w, 4.95, 15, (sx * (CRADLE_X[0] + CRADLE_X[1])) / 2, D.trayTop + 2.47, sz * D.wb);
    for (const dz of [-6.75, 6.75]) box(g, mat, w, 6, 1.3, (sx * (CRADLE_X[0] + CRADLE_X[1])) / 2, 22, sz * D.wb + dz);
  }
  return g;
}

function createSwitch() {
  const g = new THREE.Group();
  box(g, std(0x0f172a, 0.6), 13, 9, 11.9, 0, 0, 0);
  box(g, std(0xdc2626, 0.35), 9, 6, 4, 0, 0, -7.2).rotation.x = 0.18;
  for (const x of [-3, 3]) box(g, std(0xcbd5e1, 0.3, 0.8), 2, 0.6, 2, x, 0, 6.6);
  return g;
}
function createJack() {
  const g = new THREE.Group();
  cyl(g, std(0x1e293b, 0.55), 5.4, 11.9, 'z', 0, 0, 0, 24);
  cyl(g, std(0xcbd5e1, 0.2, 0.9), 3.8, 3, 'z', 0, 0, -7.2, 24);
  for (const x of [-3, 3]) box(g, std(0xcbd5e1, 0.3, 0.8), 2, 0.6, 2, x, 0, 6.6);
  return g;
}

export function buildShell(D = COMPACT_DIMS, faceHeights = null) {
  const pro = Boolean(faceHeights);
  const slope = (D.roofY - D.groundClearance) / Math.cos(D.tilt);
  const faceY = id => (faceHeights[id] - D.groundClearance) / Math.cos(D.tilt);
  const t = D.wallThickness;
  const tex = createProceduralTextures();
  const halfW = D.bodyW / 2;
  const splitY = pro ? 60 : 34;
  const y0 = D.groundClearance;
  const R = pro ? 16 : 10;
  const printed = (color, bump, extra = {}) =>
    std(color, 0.66, 0.14, { bumpMap: tex.layerBump || null, bumpScale: tex.layerBump ? bump : 0, ...extra });
  const charcoal = printed(0x1f232b, 0.3);
  const dark = printed(0x0b0d11, 0.1);
  const orange = printed(0xff5a1f, 0.16, { roughness: 0.42 });
  const face = std(0x13161b, 0.84, 0.12, { bumpMap: tex.peiBump || null, bumpScale: tex.peiBump ? 0.4 : 0 });

  const gShell = new THREE.Group();
  const [roof, left, right, front, rear] = Array.from({ length: 5 }, () => new THREE.Group());
  gShell.add(roof, left, right, front, rear);
  const add = (parent, geo, mat, pos = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    parent.add(m);
    return m;
  };
  const innerZ = (y) => D.len / 2 - (y - y0) * Math.tan(D.tilt) - t / Math.cos(D.tilt);
  const zRear = -D.len / 2 + t;

  // Roof arch, front edge sheared to sit flush behind the tilted face
  const arch = new THREE.Shape();
  const ix = halfW - t;
  arch.moveTo(halfW, splitY);
  arch.lineTo(halfW, D.roofY - R);
  arch.absarc(halfW - R, D.roofY - R, R, 0, Math.PI / 2, false);
  arch.lineTo(-halfW + R, D.roofY);
  arch.absarc(-halfW + R, D.roofY - R, R, Math.PI / 2, Math.PI, false);
  arch.lineTo(-halfW, splitY);
  arch.lineTo(-ix, splitY);
  arch.lineTo(-ix, D.roofY - R);
  arch.absarc(-halfW + R, D.roofY - R, R - t, Math.PI, Math.PI / 2, true);
  arch.lineTo(halfW - R, D.roofY - t);
  arch.absarc(halfW - R, D.roofY - R, R - t, Math.PI / 2, 0, true);
  arch.closePath();
  const archGeo = new THREE.ExtrudeGeometry(arch, { depth: 1, bevelEnabled: false, curveSegments: 10 });
  const ap = archGeo.attributes.position;
  for (let i = 0; i < ap.count; i++) ap.setZ(i, ap.getZ(i) < 0.5 ? zRear : innerZ(ap.getY(i)));
  archGeo.computeVertexNormals();
  add(roof, normalizeExtrudeUVs(archGeo), charcoal);
  const holeGeo = new THREE.CylinderGeometry(0.9, 0.9, 0.4, 10);
  for (let i = -3; i <= 3; i++) for (let k = -2; k <= 2; k++) add(roof, holeGeo, dark, [(pro ? 18 : 0) + i * 3.4, D.roofY - 0.1, (pro ? -20 : -5) + k * 3.4]);
  add(roof, new THREE.CylinderGeometry(1.2, 1.2, 0.4, 12), dark, [0, D.roofY - 0.1, 26]);

  // Side walls: open-bottom slots let the shell drop over the mounted motors. Shape X = -world Z.
  const side = new THREE.Shape();
  const sw = 6 + D.tolerance;
  const top = D.wheelR + (pro ? 7 : 5) + D.tolerance;
  side.moveTo(-innerZ(y0), y0);
  for (const z of [D.wb, -D.wb]) {
    side.lineTo(-z - sw, y0);
    side.lineTo(-z - sw, top);
    side.lineTo(-z + sw, top);
    side.lineTo(-z + sw, y0);
  }
  side.lineTo(-zRear, y0);
  side.lineTo(-zRear, splitY);
  side.lineTo(-innerZ(splitY), splitY);
  side.closePath();
  if (pro) side.holes.push(makeRoundedRectHole(9, 6, 2, 2, 0, D.sensorY));
  const sideGeo = extrude(side, t).rotateY(Math.PI / 2);
  add(left, sideGeo, charcoal, [-halfW, 0, 0]);
  add(right, sideGeo.clone(), charcoal, [halfW - t, 0, 0]);

  // Face plate: local origin on the outer face at the bottom edge, +Y up the slope
  const plate = makeRoundedRectShape(D.bodyW, slope, R, 1, 0, slope / 2);
  plate.holes.push(makeRoundedRectHole(LCD.viewW + 0.8, LCD.viewH + 0.8, 2, 2, 0, pro ? faceY('lcd') : FRONT.lcdS));
  plate.holes.push(makeRoundedRectHole(9, pro ? 6 : 4.5, 2, 2, 0, pro ? faceY('tof-front') : FRONT.tofS + 1));
  if (pro) plate.holes.push(makeCircleHole(0, faceY('camera'), 3.7));
  const tilted = (geo, mat) => {
    const m = add(front, geo, mat, [0, y0, D.len / 2]);
    m.rotation.x = -D.tilt;
    return m;
  };
  tilted(extrude(plate, t).translate(0, 0, -t), face);
  const rim = pro ? 3.8 : 2.5;
  const trim = makeRoundedRectShape(D.bodyW, slope, R, 1, 0, slope / 2);
  trim.holes.push(makeRoundedRectHole(D.bodyW - 2 * rim, slope - 2 * rim, R - rim, 1.5, 0, slope / 2));
  tilted(extrude(trim, 0.6), orange);

  // Rear plate
  const back = makeRoundedRectShape(D.bodyW, D.roofY - y0, R, 1, 0, (D.roofY + y0) / 2);
  if (pro) {
    back.holes.push(makeRoundedRectHole(9, 6, 2, 2, 0, D.sensorY));
    for (let i = -3; i <= 3; i++) back.holes.push(makeRoundedRectHole(2, 9, 1, 1, i * 5, D.roofY - 13));
  } else {
    const usbY = D.deckY + BOARD_LIFT + PCB_T + 1.6;
    for (const id of ['s3zero', 'xiao']) back.holes.push(makeRoundedRectHole(10, 4.6, 1.2, 1.2, BOARDS[id].x, usbY));
    back.holes.push(makeRoundedRectHole(9.8, 6.8, 0.6, 0.6, -12, 23));
    back.holes.push(makeCircleHole(12, 23, 4.2));
    for (let i = -2; i <= 2; i++) back.holes.push(makeRoundedRectHole(1.6, 6, 0.7, 0.7, i * 3.4, 47.5));
  }
  add(rear, extrude(back, t), charcoal, [0, 0, -D.len / 2]);

  const { materialStates, meshStates } = registerShell(gShell);
  return { gShell, cutawayHide: new Set([roof, right]), xrayEdgeGroup: null, materialStates, meshStates };
}

/** One tube per cable, following its routed and bent path. */
function createCable(route, wire) {
  const samples = wirePath(route.pts, route.r).map((p) => new THREE.Vector3(...p));
  const line = new THREE.CatmullRomCurve3(samples);
  // Exactly through the samples: spline overshoot would touch the neighbours
  line.getPoint = function getPoint(t, out = new THREE.Vector3()) {
    const f = t * (this.points.length - 1);
    const i = Math.min(Math.floor(f), this.points.length - 2);
    return out.lerpVectors(this.points[i], this.points[i + 1], f - i);
  };
  line.getPointAt = line.getPoint;
  line.getTangentAt = line.getTangent;
  const geo = new THREE.TubeGeometry(line, samples.length - 1, KINDS[wire.kind].od / 2, 7, false);
  const m = new THREE.Mesh(geo, std(NETS[wire.net][1], 0.42, 0));
  m.userData = { wireId: wire.id, net: wire.net, group: NETS[wire.net][2], path: line };
  return m;
}

/** White silkscreen: board name in the middle, pin names beside the pads (readable when zoomed in). */
function createSilk(b, name, scale = 1) {
  const px = 22; // per mm
  const c = document.createElement('canvas');
  c.width = Math.round(b.w * px);
  c.height = Math.round(b.l * px);
  const g = c.getContext('2d');
  g.fillStyle = '#f8fafc';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [pin, [x, z]] of Object.entries(b.pads ?? {})) {
    const acrossX = Math.abs(x) > b.w / 2 - 2 && Object.values(b.pads).some(([x2, z2]) => x2 === x && z2 !== z);
    g.font = `700 ${px * 1.05}px sans-serif`;
    g.save();
    if (acrossX) {
      g.textAlign = x < 0 ? 'left' : 'right';
      g.translate((x + b.w / 2 + (x < 0 ? 1.15 : -1.15)) * px, (z + b.l / 2) * px);
    } else {
      g.textAlign = z < 0 ? 'left' : 'right';
      g.translate((x + b.w / 2) * px, (z + b.l / 2 + (z < 0 ? 1.15 : -1.15)) * px);
      g.rotate(Math.PI / 2);
    }
    g.fillText(pin, 0, 0);
    g.restore();
  }
  g.font = `700 ${px * 1.5 * scale}px sans-serif`;
  g.fillText(name, c.width / 2, c.height * (b.nameZ ?? 0.5));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(b.w, b.l),
    std(0xffffff, 0.7, 0, { map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  m.rotation.x = -Math.PI / 2;
  m.userData.noCastShadow = true;
  return m;
}

export function buildCompactRobot() {
  const layout = computeCompactLayout();
  const L = layout;
  const shellCtx = buildShell();
  setShellMode(shellCtx, 'solid');

  const root = new THREE.Group();
  const [gDrive, gDeck1, gDeck2, gHead, gWires] = Array.from({ length: 5 }, () => new THREE.Group());
  root.add(gDrive, gDeck1, gDeck2, shellCtx.gShell, gHead, gWires);
  const partGroups = { shell: [shellCtx.gShell] };
  const put = (layer, mesh, partId, mod, pos) => {
    mesh.position.set(...pos);
    mesh.userData.mod = mod;
    layer.add(tagPart(mesh, partId, partGroups));
    return mesh;
  };
  const at = (p) => [p.x, p.y, p.z];

  const wheels = {};
  for (const [key, rollerSign] of [['fl', 1], ['fr', -1], ['rl', -1], ['rr', 1]]) {
    wheels[key] = put(gDrive, createMecanumWheel(D.wheelDia, D.wheelW, rollerSign), 'mecanum', `wheel_${key}`, at(L.wheels[key]));
    put(gDrive, createN20(Math.sign(L.motors[key].x)), 'mecanum', `motor_${key}`, at(L.motors[key]));
  }
  put(gDrive, createTray(), 'chassis', 'tray', [0, 0, 0]);

  put(gDeck1, createBattery(), 'battery', 'battery', [0, D.trayTop, 0]);
  put(gDeck1, createBms(), 'battery', 'bms', at(L.bms));
  put(gDeck1, createSwitch(), 'chassis', 'switch', at(L.rearSwitch));
  put(gDeck1, createJack(), 'chassis', 'jack', at(L.rearCharge));
  for (const s of L.standoffs) {
    const post = createStandoff(s.bbox.h - 0.1);
    post.scale.set(0.68, 1, 0.68); // M2 instead of M3
    post.children.slice(1).forEach((screw) => { screw.visible = false; });
    put(gDeck1, post, 'chassis', 'standoff', at(s));
  }

  const statusMat = std(0x22d3ee, 0.2, 0.1, { emissive: 0x06b6d4, emissiveIntensity: 2 });
  const deck = createDeck();
  put(gDeck2, deck, 'chassis', 'deck', at(deck.position));
  for (const [id, partId] of [['s3zero', 'esp32'], ['xiao', 's3'], ['drvR', 'driver'], ['drvL', 'driver'], ['buck', 'buck'], ['amp', 'audio']]) {
    put(gDeck2, createBoard(id, id === 's3zero' ? statusMat : null), partId, id, [BOARDS[id].x, D.deckY + 0.02, BOARDS[id].z]);
  }

  // Display and distance sensor behind the tilted face; local -Z = depth behind the outer surface
  const { oledTex, updateOLED } = createOledFace();
  const mount = (s) => {
    const g = new THREE.Group();
    g.rotation.x = -D.tilt;
    return [g, frontPoint(0, s, 0)];
  };
  const gold = std(0xfacc15, 0.25, 0.85);
  const [lcd, lcdPos] = mount(FRONT.lcdS);
  lcdPos[0] = LCD.x;
  box(lcd, std(0x14213d, 0.45), LCD.w, LCD.h, 1.2, 0, 0, -4.3);
  box(lcd, std(0x020617, 0.15), 35, 20.4, 1.45, LCD.viewX, 0, -2.97);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(LCD.viewW, LCD.viewH),
    std(0x020617, 0.88, 0, { map: oledTex, emissiveMap: oledTex, emissive: 0xffffff, emissiveIntensity: 1.65, envMapIntensity: 0.05 })
  );
  screen.position.set(LCD.viewX, 0, -2.2);
  screen.userData.isStatusLed = true;
  lcd.add(screen);
  LCD.pins.forEach((_, i) => cyl(lcd, gold, 0.85, 0.15, 'z', LCD.padX, lcdPadUp(i), -4.95, 10));
  put(gHead, lcd, 'oled', 'lcd', lcdPos);

  const [tof, tofPos] = mount(FRONT.tofS);
  box(tof, std(0x1e3a8a, 0.45), 25, 12, 1.2, 0, 0, -4.5);
  box(tof, std(0x0b0d11, 0.2), 4.4, 2.4, 1, 0, 1, -3.4);
  for (const x of [-0.9, 1.1]) cyl(tof, std(0x7f1d1d, 0.1, 0.3), 0.5, 0.1, 'z', x, 1, -2.87, 10);
  for (let i = 0; i < 6; i++) cyl(tof, gold, 0.85, 0.15, 'z', (2.5 - i) * 2.54, -4.4, -5.15, 10);
  put(gHead, tof, 'hcsr04', 'tof', tofPos);

  const mic = new THREE.Group();
  cyl(mic, std(0x7e22ce, 0.45), 7, 1.5, 'y', 0, 0.45, 0, 28);
  box(mic, std(0xcbd5e1, 0.25, 0.8), 4.7, 1, 3.8, 0, -0.8, 0);
  for (const z of [-4.6, 4.6]) for (const x of [-2.54, 0, 2.54]) cyl(mic, gold, 0.8, 1, 'y', x, -0.8, z, 10);
  put(gHead, mic, 'audio', 'mic', at(L.inmp441));
  const spk = new THREE.Group();
  box(spk, std(0x15181d, 0.6), 30, 5.3, 20, 0, 0, 0);
  cyl(spk, std(0x334155, 0.45, 0.3), 8, 0.1, 'y', 0, 2.68, 0, 28);
  put(gHead, spk, 'audio', 'speaker', at(L.speaker));
  const ant = new THREE.Group();
  box(ant, std(0x1c1917, 0.6), 34, 0.25, 7, 0, 0, 0);
  put(gHead, ant, 's3', 'antenna', [0, D.roofY - D.wallThickness - 0.2, -25]);

  for (const w of WIRES) gWires.add(createCable(routes[w.id - 1], w));

  const ctx = { ...shellCtx, chinLedMat: statusMat };
  const updateStatusLEDs = makeStatusLeds(ctx);
  updateStatusLEDs('ready');
  return {
    root, wheels, gDrive, gDeck1, gDeck2, gHead, gWires, updateOLED, updateStatusLEDs, layout, partGroups,
    shellCtx: ctx,
    gShell: shellCtx.gShell,
    dims: D,
    pads: padMap(),
    validation: validateCompactLayout(layout),
  };
}
