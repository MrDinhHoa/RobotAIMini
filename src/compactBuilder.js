/**
 * compactBuilder.js — 3D model of the smallest version (Ø48 wheels + N20 motors).
 * Returns the same shape as buildRobotModel() so the studio can swap models freely.
 */
import * as THREE from 'three';
import {
  PARTS_INFO,
  tagPart,
  createAcrylicPlate,
  createSunkenBatteryBay,
  createStandoff,
  createMecanumWheel,
  createBatteryPack2S,
  createESP32Board,
  createHCSR04,
  createOLEDAndAudioHead,
  createWire,
  makeStatusLeds,
} from './robotBuilder.js';
import {
  createProceduralTextures,
  makeRoundedRectShape,
  makeRoundedRectHole,
  makeCircleHole,
  normalizeExtrudeUVs,
  registerShell,
  setShellMode,
} from './shellBuilder.js';
import { COMPACT_DIMS, COMPACT_DECKS, computeCompactLayout, validateCompactLayout } from './compactSpecs.js';

const DEG = Math.PI / 180;

// Only the fields that differ from the standard robot
const COMPACT_PARTS = {
  chassis: {
    name: 'Khung 2 tầng + Khoang pin',
    dims: '146 × 88 × 84 mm',
    desc: 'Hai tấm mica hoặc in 3D dày 2.5 mm, rộng 82.4 mm. Tấm dưới dài 124 mm khoét giữa 83 × 47 mm cho pin, tấm trên dài 130 mm.',
    mountNotes: '4 trụ đồng M3 × 12 mm tại X = ±37.5, Z = ±47. Pin treo thấp dưới tầng 1, gầm cách sàn 12 mm. Công tắc và giắc sạc ở mặt sau.',
  },
  shell: {
    name: 'Vỏ in 3D bản nhỏ',
    dims: '146 × 90 × 84 mm (kể cả nẹp cam)',
    desc: 'Vách dày 2.4 mm, tức 6 đường in với đầu phun 0.4. Gồm vòm nóc, 2 vách sườn, mặt nạ nghiêng 10°, mũi trước và tấm sau.',
    mountNotes: 'Vách sườn có lỗ 12.7 × 10.7 mm cho mặt hộp số N20. Bánh nằm ngoài vỏ, cách vách 3 mm, không có vè che.',
  },
  mecanum: {
    name: '4× Bánh Mecanum Ø48 + Motor N20',
    dims: 'Bánh Ø48 × 25.5 mm (8 con lăn) | Motor 24 × 12 × 10 mm',
    desc: 'Bánh Mecanum Ø48 (2 trái + 2 phải) kèm khớp nối lỗ trục 3 mm. Motor GA12-N20 6 V, khoảng 200 vòng/phút, trục D Ø3 × 10 mm.',
    mountNotes: 'Mặt hộp số ngang bằng mặt ngoài vỏ, nên còn 7 mm trục cắm vào khớp nối. Giữ motor bằng ke N20 và vít M2 dưới tầng 1.',
  },
  buck: {
    name: 'Mạch hạ áp mini MP1584EN',
    dims: '22 × 17 × 5 mm',
    desc: 'Hạ áp từ pin 2S (6.0–8.4 V) xuống 5 V để nuôi hai mạch ESP32, loa và cảm biến.',
    mountNotes: 'Nằm ngang phía sau tầng 1. Chỉnh đúng 5.0 V bằng đồng hồ đo trước khi nối vào mạch.',
  },
  driver: {
    name: '2× Driver DRV8833',
    dims: '18.5 × 16 × 5 mm (×2)',
    desc: 'Mỗi mạch lái 2 motor, điện áp vào 2.7–10.8 V, dòng khoảng 1.2–1.5 A mỗi kênh. Hợp với motor N20 loại thường.',
    mountNotes: 'Nằm hai bên khoang pin ở tầng 1 (X = ±32.4). Phía trên còn 7 mm để thoát nhiệt.',
  },
  esp32: {
    name: 'ESP32-S3-Zero (lái motor)',
    dims: '23.5 × 18 × 8 mm',
    desc: 'Thay ESP32 WROOM-32 cỡ 54 × 28 mm. Nhận tay cầm Xbox qua Bluetooth LE, phát PWM cho 4 motor và đọc HC-SR04.',
    mountNotes: 'Tầng 2, góc sau bên trái (nhìn từ trước), cổng USB-C quay ra sau. Cấp 5 V vào chân 5V.',
  },
  s3: {
    dims: '58 × 28 × 19 mm (cả chân)',
    mountNotes: 'Tầng 2, bên phải (nhìn từ trước), 2 cổng USB-C quay ra sau, ăng-ten quay ra trước.',
  },
  battery: {
    mountNotes: 'Nằm trong khoang 83 × 47 mm giữa xe, đáy pin cách sàn 15 mm. Hai cặp motor nằm trước và sau khoang pin.',
  },
  oled: {
    mountNotes: 'Sau mặt nạ nghiêng 10°, tâm cao 60.8 mm. Ô nhìn 32 × 19 mm.',
  },
  audio: {
    mountNotes: 'Loa 2828 trong hộp kín 32 × 32 × 16 mm sát nóc; MAX98357A nằm trên tầng 2 bên trái; mic INMP441 sau lỗ Ø2.8 mm ở mặt nạ.',
  },
  hcsr04: {
    mountNotes: 'Sát mũi trước, tâm cao 28 mm, 2 mắt chui qua lỗ Ø16.8 mm.',
  },
};

export const COMPACT_PARTS_INFO = PARTS_INFO.map((p) => ({ ...p, ...COMPACT_PARTS[p.id] }));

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
  // Front plate, gear train and motor plate
  box(g, brass, 1, 10, 12, side * 11.5, 0, 0);
  box(g, brass, 1, 10, 12, side * 3.5, 0, 0);
  for (const r of [[2.6, 1.5], [-2.4, -2]]) cyl(g, silver, 2.2, 7, 'x', side * 7.5, r[1], r[0], 12);
  // Flat-sided motor can
  const can = cyl(g, silver, 6, 14, 'x', side * -4, 0, 0, 24);
  can.scale.x = 5 / 6; // cylinder X is world Y after the rotation: 10 mm across the flats
  cyl(g, std(0xf8fafc, 0.6), 3, 1, 'x', side * -11.5, 0, 0, 14);
  cyl(g, silver, 1.5, 10, 'x', side * 17, 0, 0, 14);
  return g;
}

function createDRV8833() {
  const g = new THREE.Group();
  box(g, std(0x7c1d6f, 0.45), 16, 1.6, 18.5, 0, 0.8, 0);
  box(g, std(0x0f172a), 5, 1.2, 6.5, 0, 2.2, 0);
  const gold = std(0xfacc15, 0.2, 0.9);
  for (const x of [-6.8, 6.8]) for (let i = 0; i < 6; i++) box(g, gold, 0.8, 3.2, 0.8, x, 1.7, (i - 2.5) * 2.54);
  return g;
}

function createMP1584() {
  const g = new THREE.Group();
  box(g, std(0x1d4ed8, 0.45), 22, 1.6, 17, 0, 0.8, 0);
  box(g, std(0x1f2937, 0.6), 7, 3, 7, -3, 3.1, 0);
  box(g, std(0x0f172a), 4, 1.5, 5, 4.5, 2.35, -3);
  cyl(g, std(0xe2e8f0, 0.25, 0.85), 1.6, 1.6, 'y', 5, 2.4, 4.5, 12);
  box(g, std(0xef4444, 0.4, 0, { emissive: 0xef4444, emissiveIntensity: 1.4 }), 1.4, 0.8, 1.4, 9, 2, 0);
  return g;
}

/** Waveshare ESP32-S3-Zero footprint; USB-C at -Z, antenna at +Z. */
function createS3Zero() {
  const g = new THREE.Group();
  const silver = std(0xd1d5db, 0.24, 0.86);
  const gold = std(0xfacc15, 0.2, 0.9);
  box(g, std(0x111827, 0.48), 18, 1.4, 23.5, 0, 4, 0);
  box(g, silver, 9, 3.2, 7.3, 0, 6.3, -9.1);
  box(g, std(0x0f172a), 7, 1, 7, 0, 5.2, 0.5);
  box(g, std(0xb91c1c, 0.4), 5, 1.2, 1.6, 0, 5.3, 9.6);
  box(g, std(0x6366f1, 0.3, 0, { emissive: 0x6366f1, emissiveIntensity: 1.6 }), 2, 1, 2, -5.5, 5.2, 4.5);
  for (const x of [-7.9, 7.9]) {
    box(g, std(0x1f2937, 0.6), 2, 2.5, 22.8, x, 2.05, 0);
    for (let i = 0; i < 9; i++) box(g, gold, 0.7, 5, 0.7, x, 2.9, (i - 4) * 2.54);
  }
  return g;
}

function createSwitch() {
  const g = new THREE.Group();
  box(g, std(0x0f172a, 0.6), 13, 9, 11, 0, 4.5, 1.5);
  box(g, std(0xf97316, 0.35), 8, 5.5, 5, 0, 4.5, -6.4).rotation.x = 0.2;
  return g;
}

function createDCJack() {
  const g = new THREE.Group();
  box(g, std(0x1e293b, 0.55), 11, 11, 12, 0, 5.5, 1);
  cyl(g, std(0xcbd5e1, 0.2, 0.9), 3.9, 4, 'z', 0, 5.5, -6.9);
  return g;
}

const extrude = (shape, depth) =>
  normalizeExtrudeUVs(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 }));

function buildCompactShell() {
  const d = COMPACT_DIMS;
  const t = d.wallThickness;
  const tex = createProceduralTextures();
  const halfW = d.bodyW / 2;
  const halfL = d.len / 2;
  const tilt = d.visorTiltDeg * DEG;
  const splitY = 51; // skirts end and the one-piece roof arch starts
  const y0 = d.groundClearance;
  const printed = (color, bump, extra = {}) =>
    std(color, 0.66, 0.14, { bumpMap: tex.layerBump || null, bumpScale: tex.layerBump ? bump : 0, ...extra });

  const charcoal = printed(0x1f232b, 0.3);
  const dark = printed(0x12151b, 0.2);
  const orange = printed(0xff5a1f, 0.16, { roughness: 0.42 });
  const face = std(0x13161b, 0.84, 0.12, { bumpMap: tex.peiBump || null, bumpScale: tex.peiBump ? 0.4 : 0 });
  const glass = std(0x020617, 0.14, 0, { transparent: true, opacity: 0.1, depthWrite: false });
  const led = () => std(0x22d3ee, 0.2, 0.1, { emissive: 0x06b6d4, emissiveIntensity: 2 });
  const chinLedMat = led();
  const rearLedMat = led();

  const gShell = new THREE.Group();
  const roof = new THREE.Group();
  const left = new THREE.Group();
  const right = new THREE.Group();
  const front = new THREE.Group();
  const rear = new THREE.Group();
  const xrayEdgeGroup = new THREE.Group();
  xrayEdgeGroup.visible = false;
  gShell.add(roof, left, right, front, rear, xrayEdgeGroup);
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.4 });

  const add = (parent, geo, mat, { edges = false, pos = [0, 0, 0], rotX = 0 } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.rotation.x = rotX;
    parent.add(m);
    if (edges) {
      const line = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 26), edgeMat);
      line.position.copy(m.position);
      line.rotation.copy(m.rotation);
      line.raycast = () => {};
      xrayEdgeGroup.add(line);
    }
    return m;
  };

  // Inner face of the tilted visor at height y; everything behind it is trimmed to this plane
  const visorInnerZ = (y) => halfL - Math.max(0, y - d.visorBaseY) * Math.tan(tilt) - t / Math.cos(tilt);
  const zRear = -halfL + t;

  // 1. Roof arch, front edge sheared to sit flush behind the visor
  const R = 13;
  const arch = new THREE.Shape();
  const ix = halfW - t;
  const iy = d.roofY - t;
  arch.moveTo(halfW, splitY);
  arch.lineTo(halfW, d.roofY - R);
  arch.absarc(halfW - R, d.roofY - R, R, 0, Math.PI / 2, false);
  arch.lineTo(-halfW + R, d.roofY);
  arch.absarc(-halfW + R, d.roofY - R, R, Math.PI / 2, Math.PI, false);
  arch.lineTo(-halfW, splitY);
  arch.lineTo(-ix, splitY);
  arch.lineTo(-ix, d.roofY - R);
  arch.absarc(-halfW + R, d.roofY - R, R - t, Math.PI, Math.PI / 2, true);
  arch.lineTo(halfW - R, iy);
  arch.absarc(halfW - R, d.roofY - R, R - t, Math.PI / 2, 0, true);
  arch.closePath();
  const archGeo = new THREE.ExtrudeGeometry(arch, { depth: 1, bevelEnabled: false, curveSegments: 10 });
  const ap = archGeo.attributes.position;
  for (let i = 0; i < ap.count; i++) {
    ap.setZ(i, ap.getZ(i) < 0.5 ? zRear : visorInnerZ(ap.getY(i)));
  }
  archGeo.computeVertexNormals();
  add(roof, normalizeExtrudeUVs(archGeo), charcoal, { edges: true });

  // Speaker perforation over the acoustic pod
  const holeGeo = new THREE.CylinderGeometry(1.1, 1.1, 0.5, 10);
  for (let ix2 = -2; ix2 <= 2; ix2++) {
    for (let iz = -2; iz <= 2; iz++) add(roof, holeGeo, dark, { pos: [ix2 * 4.6, d.roofY - 0.12, 14 + iz * 4.6] });
  }
  // Cooling louvres on the roof sides
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      add(roof, new THREE.BoxGeometry(0.5, 9, 2.2), dark, { pos: [s * (halfW + 0.05), 62, -44 + i * 6], rotX: -0.4 });
    }
    add(roof, new THREE.BoxGeometry(1, 2.4, 126), orange, { pos: [s * (halfW + 0.5), splitY + 1.2, -6] });
  }

  // 2. Side skirts with the N20 gearbox openings
  const skirt = new THREE.Shape();
  const zf0 = halfL - t; // straight part below the visor
  // Shape X = -world Z, so the extrusion runs along +X after rotateY(90°)
  skirt.moveTo(-zf0, y0);
  skirt.lineTo(-zRear, y0);
  skirt.lineTo(-zRear, splitY);
  skirt.lineTo(-visorInnerZ(splitY), splitY);
  skirt.lineTo(-visorInnerZ(d.visorBaseY + 0.01), d.visorBaseY);
  skirt.closePath();
  const gap = d.tolerance;
  for (const z of [d.wb, -d.wb]) skirt.holes.push(makeRoundedRectHole(12 + gap * 2, 10 + gap * 2, 0.6, 0.6, -z, d.wheelR));
  const skirtGeo = extrude(skirt, t).rotateY(Math.PI / 2);
  add(left, skirtGeo, charcoal, { edges: true, pos: [-halfW, 0, 0] });
  add(right, skirtGeo.clone(), charcoal, { edges: true, pos: [halfW - t, 0, 0] });

  // 3. Nose plate with the HC-SR04 openings and chin light
  const nose = makeRoundedRectShape(d.bodyW, d.visorBaseY - y0, 0.5, 4, 0, (d.visorBaseY + y0) / 2);
  for (const x of [-13, 13]) nose.holes.push(makeCircleHole(x, 28, 8.4));
  add(front, extrude(nose, t), face, { edges: true, pos: [0, 0, halfL - t] });
  for (const x of [-13, 13]) {
    const ring = new THREE.Shape().absarc(x, 28, 9.8, 0, Math.PI * 2, false);
    ring.holes.push(makeCircleHole(x, 28, 8.4));
    add(front, extrude(ring, 0.5), orange, { pos: [0, 0, halfL] });
  }
  add(front, new THREE.BoxGeometry(50, 2, 0.6), chinLedMat, { pos: [0, 15.5, halfL + 0.3] }).userData.isStatusLed = true;

  // 4. Tilted visor: local origin on the outer face, at the hinge line
  const visorH = (d.roofY - d.visorBaseY) / Math.cos(tilt);
  const visor = makeRoundedRectShape(d.bodyW, visorH, R, 0.5, 0, visorH / 2);
  const winY = (60.8 - d.visorBaseY) / Math.cos(tilt) - 0.3;
  visor.holes.push(makeRoundedRectHole(32, 19, 2, 2, 0, winY));
  visor.holes.push(makeCircleHole(-30, (65 - d.visorBaseY) / Math.cos(tilt), 1.4));
  const hinge = { pos: [0, d.visorBaseY, halfL], rotX: -tilt };
  const inset = (geo, z) => geo.translate(0, 0, z);
  add(front, inset(extrude(visor, t), -t), face, { ...hinge, edges: true });
  const trim = makeRoundedRectShape(d.bodyW, visorH, R, 0.5, 0, visorH / 2);
  trim.holes.push(makeRoundedRectHole(d.bodyW - 7, visorH - 7, R - 3.5, 3, 0, visorH / 2));
  add(front, extrude(trim, 0.7), orange, hinge);
  add(front, new THREE.PlaneGeometry(32, 19).translate(0, winY, -0.4), glass, hinge).userData.noCastShadow = true;

  // 5. Rear panel: USB, switch, charger and vents
  const back = makeRoundedRectShape(d.bodyW, d.roofY - y0, R, 4, 0, (d.roofY + y0) / 2);
  // Seen from world space (X not mirrored): board positions come straight from the layout
  const usbY = d.midTrayY + 6.2;
  back.holes.push(makeRoundedRectHole(22, 5, 1.5, 1.5, 24, usbY));
  back.holes.push(makeRoundedRectHole(11, 5, 1.5, 1.5, -25, usbY));
  back.holes.push(makeRoundedRectHole(9.5, 7.5, 1, 1, -26, d.lowerDeckY + 4.5));
  back.holes.push(makeCircleHole(26, d.lowerDeckY + 5.5, 4.4));
  for (let i = 0; i < 5; i++) back.holes.push(makeRoundedRectHole(2, 10, 0.9, 0.9, -8 + i * 4, d.lowerDeckY + 3));
  add(rear, extrude(back, t), charcoal, { edges: true, pos: [0, 0, -halfL] });
  for (const x of [-9, 9]) {
    add(rear, new THREE.BoxGeometry(8, 2, 0.6), rearLedMat, { pos: [x, 70, -halfL - 0.3] }).userData.isStatusLed = true;
  }

  const { materialStates, meshStates } = registerShell(gShell);
  return {
    gShell,
    chinLedMat,
    rearLedMat,
    cutawayHide: new Set([roof, right]),
    xrayEdgeGroup,
    materialStates,
    meshStates,
  };
}

export function buildCompactRobot() {
  const layout = computeCompactLayout();
  const { dims } = layout;
  const shellCtx = buildCompactShell();
  setShellMode(shellCtx, 'solid');

  const root = new THREE.Group();
  const [gDrive, gDeck1, gDeck2, gHead, gWires] = Array.from({ length: 5 }, () => new THREE.Group());
  root.add(gDrive, gDeck1, gDeck2, shellCtx.gShell, gHead, gWires);
  const partGroups = { shell: [shellCtx.gShell] };
  const put = (layer, mesh, partId, x, y, z) => {
    mesh.position.set(x, y, z);
    layer.add(tagPart(mesh, partId, partGroups));
    return mesh;
  };

  const wheels = {};
  for (const [key, rollerSign] of [['fl', 1], ['fr', -1], ['rl', -1], ['rr', 1]]) {
    const w = layout.wheels[key];
    const m = layout.motors[key];
    wheels[key] = put(gDrive, createMecanumWheel(dims.wheelDia, dims.wheelW, rollerSign), 'mecanum', w.x, w.y, w.z);
    put(gDrive, createN20(Math.sign(m.x)), 'mecanum', m.x, m.y, m.z);
  }

  const { deck1, deck2 } = COMPACT_DECKS;
  put(gDeck1, createAcrylicPlate(deck1.l, deck1.w, deck1.t, { ...deck1.cut, r: 4, dz: -deck1.z }), 'chassis', 0, dims.lowerDeckY, deck1.z);
  put(gDeck1, createSunkenBatteryBay(dims), 'chassis', 0, 0, 0);
  for (const s of layout.standoffs) put(gDeck1, createStandoff(s.bbox.h), 'chassis', s.x, s.y, s.z);
  put(gDeck1, createSwitch(), 'chassis', layout.rearSwitch.x, dims.lowerDeckY, layout.rearSwitch.z);
  put(gDeck1, createDCJack(), 'chassis', layout.rearCharge.x, dims.lowerDeckY, layout.rearCharge.z);
  put(gDeck1, createBatteryPack2S(), 'battery', 0, dims.groundClearance + 3, 0);
  put(gDeck1, createMP1584(), 'buck', layout.buck.x, dims.lowerDeckY, layout.buck.z);
  put(gDeck1, createDRV8833(), 'driver', layout.driver1.x, dims.lowerDeckY, layout.driver1.z);
  put(gDeck1, createDRV8833(), 'driver', layout.driver2.x, dims.lowerDeckY, layout.driver2.z);
  put(gDeck1, createHCSR04(), 'hcsr04', 0, layout.hcsr04.y, layout.hcsr04.z - 4.5);

  put(gDeck2, createAcrylicPlate(deck2.l, deck2.w, deck2.t), 'chassis', 0, dims.midTrayY, deck2.z);
  put(gDeck2, createS3Zero(), 'esp32', layout.esp32.x, dims.midTrayY, layout.esp32.z);
  put(gDeck2, createESP32Board(true), 's3', layout.s3.x, dims.midTrayY, layout.s3.z);

  const { headGroup, updateOLED } = createOLEDAndAudioHead(layout, dims, partGroups);
  gHead.add(headGroup);

  const y1 = dims.lowerDeckY;
  const y2 = dims.midTrayY;
  const L = layout;
  for (const [pts, color] of [
    [[[8, y1 + 1, -32], [9, y1 + 5, -40], [7, y1 + 4, L.buck.z + 6]], 0xef4444],
    [[[-8, y1 + 1, -32], [-9, y1 + 5, -40], [-7, y1 + 4, L.buck.z + 6]], 0x1e293b],
    [[[-18, y2 + 6, L.esp32.z], [-4, y2 + 9, -50], [11, y2 + 7, L.s3.z - 6]], 0x3b82f6],
    [[[-18, y2 + 6, L.esp32.z + 4], [-4, y2 + 7, -44], [11, y2 + 7, L.s3.z]], 0x14b8a6],
    [[[-33, y2 + 5, L.esp32.z + 6], [-38, y2 + 3, -28], [-39.5, y2 - 3, -6], [L.driver1.x - 5, y1 + 4, 2]], 0xf97316],
    [[[L.s3.x, y2 + 7, -16], [18, y2 + 9, 22], [8, L.oled.y - 8, L.oled.z - 5]], 0x06b6d4],
    [[[L.s3.x - 12, y2 + 7, -24], [-4, y2 + 8, -22], [L.amp.x + 8, L.amp.y, L.amp.z]], 0xa855f7],
  ]) gWires.add(createWire(pts, color));

  const updateStatusLEDs = makeStatusLeds(shellCtx);
  updateStatusLEDs('ready');
  return {
    root, wheels, gDrive, gDeck1, gDeck2, gHead, gWires, shellCtx, updateOLED, updateStatusLEDs, dims, layout, partGroups,
    gShell: shellCtx.gShell,
    validation: validateCompactLayout(layout),
  };
}
