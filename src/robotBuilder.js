import * as THREE from 'three';
import {
  HARDWARE_SPECS,
  computeEnclosureDimensions,
  computeComponentLayout,
  validateLayout,
} from './robotSpecs.js';
import {
  createProceduralTextures,
  buildGameShell,
  setShellMode,
} from './shellBuilder.js';

export const PARTS_INFO = [
  {
    id: 'chassis',
    name: 'Khung vỏ 2 tầng + Khoang bụng',
    dims: '220 × 156 × 126 mm (Ø60) | 220 × 156 × 136 mm (Ø80)',
    layer: 'Khung xe chính',
    color: '#38bdf8',
    desc: HARDWARE_SPECS.chassis.notesVi,
    mountNotes: 'Vách dày 2.8mm, dung sai FDM 0.35mm; 4 trụ đồng M3×19.5mm nối Tầng 1 lên Tầng 2; khoang bụng hạ thấp chứa pin 2S; giắc sạc & công tắc ở mặt sau.',
  },
  {
    id: 'shell',
    name: 'Vỏ giáp Game-Style + Mặt nạ',
    dims: '220 × 164 × 126 mm (Ø60) | 220 × 164 × 136 mm (Ø80)',
    layer: 'Lớp vỏ bảo vệ ngoài',
    color: '#ff5a1f',
    desc: 'Vỏ in 3D FDM màu than chì nhám (#1b1e24) kết hợp viền mặt nạ cam an toàn (#ff5a1f), mặt PEI đen nhám, kính khói nghiêng 10°, thanh LED mũi cyan, lưới loa nóc 6×6 và ốp hông bánh Mecanum.',
    mountNotes: 'Ngàm trượt vào khung Tầng 1/2, chừa lỗ thoáng HC-SR04 ±15°, lỗ mic INMP441 Ø2.8mm, khe hở bánh Mecanum >= 7.1mm và bảng cổng USB/công tắc/sạc phía sau.',
  },
  {
    id: 'mecanum',
    name: '4× Bánh Mecanum + Motor',
    dims: 'Ø60×30mm (9 con lăn) / Ø80×38mm (11 con lăn)',
    layer: '4 góc gầm xe',
    color: '#eab308',
    desc: 'Mỗi bánh Ø60mm gồm 9 con lăn cao su vát 45° (hoặc 11 con lăn cho Ø80mm) lắp đúng chuẩn chữ X, khe hở thành vỏ 7mm (>= 6mm).',
    mountNotes: 'Motor TT vàng quay đối xứng trục trước/sau (rotY=π ở bánh sau, không thò đuôi); JGA25-370 gắn ngang đồng trục bằng ke nhôm chữ L 32×28×30mm và ốc M3.',
  },
  {
    id: 'battery',
    name: 'Pin Li-ion 2S 18650 + BMS',
    dims: '77 × 41 × 25 mm',
    layer: 'Khoang bụng hạ thấp (Tâm xe)',
    color: '#3b82f6',
    desc: HARDWARE_SPECS.battery.notesVi,
    mountNotes: 'Đặt lọt trong hốc khoét trung tâm Tầng 1 (47×83mm), đáy tì trên sàn bụng (cách mặt đất 21mm/29mm), tránh hoàn toàn motor ngang.',
  },
  {
    id: 'buck',
    name: 'Mạch hạ áp Buck LM2596S 5V 3A',
    dims: '43 × 21 × 17 mm',
    layer: 'Tầng 1 (Khoang sau)',
    color: '#ef4444',
    desc: HARDWARE_SPECS.buck.notesVi,
    mountNotes: 'Lắp xoay ngang ở phía sau Tầng 1 gần khe thoát nhiệt, giữ khoảng cách >= 13mm tới khay pin và >= 26mm tới ăng-ten RF.',
  },
  {
    id: 'driver',
    name: '2× Driver TB6612FNG',
    dims: '20.3 × 20.3 × 15 mm (×2)',
    layer: 'Tầng 1 (2 bên sườn)',
    color: '#f97316',
    desc: HARDWARE_SPECS.driver.notesVi,
    mountNotes: 'Đặt tại 2 bên sườn Tầng 1 (±52mm) gần cụm dây motor trước/sau, đảm bảo khe thoáng đối lưu >= 4.5mm phía trên dưới khay Tầng 2.',
  },
  {
    id: 'esp32',
    name: 'ESP32 WROOM-32',
    dims: '54 × 28 × 19 mm (cả chân)',
    layer: 'Tầng 2 (Bên trái, nhìn từ trước)',
    color: '#22c55e',
    desc: HARDWARE_SPECS.esp32.notesVi,
    mountNotes: 'Đặt song song bên trái Tầng 2 (x=-26mm), cổng USB hướng ra sau (-Z), vùng ăng-ten PCB hướng ra trước (+Z) giữ keepout >= 12mm.',
  },
  {
    id: 's3',
    name: 'ESP32-S3 N16R8',
    dims: '58 × 28 × 19 mm (cả chân)',
    layer: 'Tầng 2 (Bên phải, nhìn từ trước)',
    color: '#6366f1',
    desc: HARDWARE_SPECS.s3.notesVi,
    mountNotes: 'Đặt song song bên phải Tầng 2 (x=+26mm, cách WROOM-32 24mm), 2 cổng USB-C hướng ra sau (-Z), ăng-ten PCB hướng ra trước (+Z).',
  },
  {
    id: 'oled',
    name: 'Màn hình OLED 1.3" I2C',
    dims: '35.4 × 34 × 14 mm',
    layer: 'Cụm đầu (Mặt nạ nghiêng 10°)',
    color: '#06b6d4',
    desc: HARDWARE_SPECS.oled.notesVi,
    mountNotes: 'Gắn trên giá đỡ mặt nạ trước nghiêng ngửa 10° (rotX=-10°) liên kết cứng xuống Tầng 2, phía trên thanh LED mũi xe.',
  },
  {
    id: 'audio',
    name: 'Mic INMP441 + Loa 2828 + MAX98357A',
    dims: 'Khoang loa 32×32×16mm | Mic 14×14×11mm',
    layer: 'Nóc hộp âm & Lỗ thu trước trái',
    color: '#a855f7',
    desc: HARDWARE_SPECS.audio.notesVi,
    mountNotes: 'Loa 2828 đặt kín trong hộp cộng hưởng nóc 32×32×16mm; mạch MAX98357A gắn trên giá kề sau (z=-15mm) không chồng lấn; mic INMP441 gắn giá cách âm góc trên trái.',
  },
  {
    id: 'hcsr04',
    name: 'Cảm biến siêu âm HC-SR04',
    dims: '45 × 20 × 17 mm',
    layer: 'Mũi xe phía trước',
    color: '#14b8a6',
    desc: HARDWARE_SPECS.hcsr04.notesVi,
    mountNotes: 'Lắp phẳng sát mặt nạ mũi trước (z=len/2-9.5mm), tâm cao 32mm (Ø60) / 41mm (Ø80) tránh dội sàn và giữ góc quét ±15° thông thoáng.',
  },
];

export function tagPart(obj, partId, partGroups = null) {
  if (partGroups && partId) {
    if (!partGroups[partId]) partGroups[partId] = [];
    partGroups[partId].push(obj);
  }
  obj.traverse((child) => {
    if (child.isMesh) {
      child.userData.partId = partId;
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return obj;
}

function makeLabelTexture(title, sub = '', bg = '#1e293b', fg = '#f8fafc') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 120);
  ctx.fillStyle = fg;
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 128, sub ? 48 : 64);
  if (sub) {
    ctx.font = '18px monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(sub, 128, 86);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function makeRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function makeRoundedRectHole(w, h, r) {
  const p = new THREE.Path();
  const x = -w / 2;
  const y = -h / 2;
  // Clockwise path for inner hole opposite to CCW outer shape
  p.moveTo(x + r, y);
  p.quadraticCurveTo(x, y, x, y + r);
  p.lineTo(x, y + h - r);
  p.quadraticCurveTo(x, y + h, x + r, y + h);
  p.lineTo(x + w - r, y + h);
  p.quadraticCurveTo(x + w, y + h, x + w, y + h - r);
  p.lineTo(x + w, y + r);
  p.quadraticCurveTo(x + w, y, x + w - r, y);
  p.lineTo(x + r, y);
  return p;
}

export function createAcrylicPlate(lengthZ, widthX, thickness = 2.5, cutout = null) {
  const shape = makeRoundedRectShape(widthX, lengthZ, 10);
  if (cutout) {
    const hole = makeRoundedRectHole(cutout.w, cutout.l, cutout.r ?? 4);
    // Shape +Y becomes world +Z after the rotation below
    shape.holes.push(new THREE.Path(hole.getPoints(6).map((p) => new THREE.Vector2(p.x, p.y + (cutout.dz ?? 0)))));
  }
  const bevel = 0.2;
  const depth = Math.max(0.5, thickness - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  // Shift so local top face is exactly Y = 0 and bottom face is Y = -thickness
  geo.translate(0, -bevel, 0);

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.3,
    roughness: 0.45,
    metalness: 0,
    reflectivity: 0.3,
    envMapIntensity: 0.5,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);

  const edges = new THREE.EdgesGeometry(geo);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
  );
  mesh.add(line);
  return mesh;
}

export function createSunkenBatteryBay(dims) {
  const g = new THREE.Group();
  const bayMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.15 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.2 });

  const bayW = 47;
  const bayL = 83;
  const floorT = 2.8;
  const deck1BottomY = dims.lowerDeckY - 2.5;
  const floorTopY = dims.groundClearance + floorT;
  const wallH = Math.max(2, deck1BottomY - floorTopY);

  // Sunken floor plate
  const floor = new THREE.Mesh(new THREE.BoxGeometry(bayW, floorT, bayL), bayMat);
  floor.position.set(0, dims.groundClearance + floorT / 2, 0);
  g.add(floor);

  // Perimeter retaining walls up to Deck 1 underside
  const sideWallGeo = new THREE.BoxGeometry(2, wallH, bayL);
  for (const sx of [-bayW / 2 + 1, bayW / 2 - 1]) {
    const wall = new THREE.Mesh(sideWallGeo, rimMat);
    wall.position.set(sx, floorTopY + wallH / 2, 0);
    g.add(wall);
  }
  const endWallGeo = new THREE.BoxGeometry(bayW - 4, wallH, 2);
  for (const sz of [-bayL / 2 + 1, bayL / 2 - 1]) {
    const wall = new THREE.Mesh(endWallGeo, rimMat);
    wall.position.set(0, floorTopY + wallH / 2, sz);
    g.add(wall);
  }
  return g;
}

export function createStandoff(height) {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.85, roughness: 0.25 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.2 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, height, 6), brass);
  g.add(body);

  const screwTop = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 1.4, 12), steel);
  screwTop.position.y = height / 2 + 0.7;
  g.add(screwTop);

  const screwBot = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 1.4, 12), steel);
  screwBot.position.y = -height / 2 - 0.7;
  g.add(screwBot);
  return g;
}

export function createMecanumWheel(dia, width, rollerSign) {
  const group = new THREE.Group();
  const r = dia / 2;
  const rHub = r * 0.68;

  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });
  const goldPlate = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.72, roughness: 0.28 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.08, roughness: 0.85 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.22 });

  const drum = new THREE.Mesh(new THREE.CylinderGeometry(rHub, rHub, width * 0.84, 24), darkMetal);
  drum.rotation.z = Math.PI / 2;
  group.add(drum);

  for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(rHub * 0.96, rHub * 0.96, 1.8, 24), goldPlate);
    plate.rotation.z = Math.PI / 2;
    plate.position.x = side * (width * 0.42);
    group.add(plate);

    for (let b = 0; b < 5; b++) {
      const a = (b / 5) * Math.PI * 2;
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.6, 6), brass);
      bolt.rotation.z = Math.PI / 2;
      bolt.position.set(side * (width * 0.43), Math.cos(a) * rHub * 0.6, Math.sin(a) * rHub * 0.6);
      group.add(bolt);
    }
  }

  const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, width + 3, 16), brass);
  hubCap.rotation.z = Math.PI / 2;
  group.add(hubCap);

  const rollerLen = width * 0.92;
  const rollerMaxR = dia === 48 ? 4.6 : dia === 60 ? 5.6 : 7.4;
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const y = (t - 0.5) * rollerLen;
    const profile = Math.sin(t * Math.PI);
    const rad = rollerMaxR * (0.62 + 0.38 * profile);
    pts.push(new THREE.Vector2(rad, y));
  }
  const rollerGeo = new THREE.LatheGeometry(pts, 12);

  const numRollers = dia === 48 ? 8 : dia === 60 ? 9 : 11;
  const rollerOrbitR = r - rollerMaxR * 0.85;
  for (let i = 0; i < numRollers; i++) {
    const theta = (i / numRollers) * Math.PI * 2;
    const rHolder = new THREE.Group();
    rHolder.position.set(0, Math.cos(theta) * rollerOrbitR, Math.sin(theta) * rollerOrbitR);
    rHolder.rotation.x = theta;

    const rollerMesh = new THREE.Mesh(rollerGeo, rubber);
    rollerMesh.rotation.z = Math.PI / 2;
    rollerMesh.rotation.y = rollerSign * (Math.PI / 4);
    rHolder.add(rollerMesh);

    const pin = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, rollerLen + 2, 8), brass);
    pin.rotation.z = Math.PI / 2;
    pin.rotation.y = rollerSign * (Math.PI / 4);
    rHolder.add(pin);

    group.add(rHolder);
  }
  return group;
}

function createGearedMotor(is370, sideSign) {
  const g = new THREE.Group();
  const silver = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.22 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4, metalness: 0.1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 });
  const bracketMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.82, roughness: 0.28 });

  if (!is370) {
    // Classic Yellow TT Gear Motor — shifted -8mm in Z so output shaft aligns cleanly at local Z = 0
    const gearbox = new THREE.Mesh(new THREE.BoxGeometry(24, 22, 36), yellow);
    gearbox.position.set(0, 0, -8);
    g.add(gearbox);

    const motorCan = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 25, 16), silver);
    motorCan.rotation.x = Math.PI / 2;
    motorCan.position.set(0, 0, -36);
    g.add(motorCan);

    const backCap = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 4, 16), dark);
    backCap.rotation.x = Math.PI / 2;
    backCap.position.set(0, 0, -49);
    g.add(backCap);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.6, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(sideSign * 14, 0, 0);
    g.add(shaft);
  } else {
    // JGA25-370 Cylindrical Metal Gearmotor + Real Aluminum L-Bracket (32×28×30mm) & M3 Mounts
    const gear = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 12.5, 22, 20), silver);
    gear.rotation.z = Math.PI / 2;
    gear.position.x = sideSign * 6;
    g.add(gear);

    const can = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 30, 20), dark);
    can.rotation.z = Math.PI / 2;
    can.position.x = -sideSign * 20;
    g.add(can);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 14, 12), silver);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = sideSign * 22;
    g.add(shaft);

    // L-bracket vertical flange (4×28×30) + horizontal top mounting plate (32×3.2×30)
    const vFlange = new THREE.Mesh(new THREE.BoxGeometry(4, 28, 30), bracketMat);
    vFlange.position.set(sideSign * 15, 0, 0);
    g.add(vFlange);

    const hFlange = new THREE.Mesh(new THREE.BoxGeometry(32, 3.2, 30), bracketMat);
    hFlange.position.set(sideSign * 1, 12.4, 0);
    g.add(hFlange);

    // 4× M3 gearbox face screws + 2× M3 top mounting screws
    for (const [oy, oz] of [[-7, -7], [-7, 7], [7, -7], [7, 7]]) {
      const m3Face = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.2, 8), silver);
      m3Face.rotation.z = Math.PI / 2;
      m3Face.position.set(sideSign * 17.6, oy, oz);
      g.add(m3Face);
    }
    for (const [ox, oz] of [[-8, -9], [8, 9], [-8, 9], [8, -9]]) {
      const m3Top = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.8, 8), silver);
      m3Top.position.set(sideSign * 1 + ox, 14.4, oz);
      g.add(m3Top);
    }
  }
  return g;
}

export function createBatteryPack2S() {
  const g = new THREE.Group();
  const holderMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
  const cellMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.25, roughness: 0.35 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 });
  const green = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 });

  const tray = new THREE.Mesh(new THREE.BoxGeometry(40, 10, 72), holderMat);
  tray.position.y = 5;
  g.add(tray);

  for (const ox of [-9.5, 9.5]) {
    const cell = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 64, 20), cellMat);
    cell.rotation.x = Math.PI / 2;
    cell.position.set(ox, 11, 0);
    g.add(cell);

    const posCap = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 2, 16), silver);
    posCap.rotation.x = Math.PI / 2;
    posCap.position.set(ox, 11, 32.5);
    g.add(posCap);
  }

  const bms = new THREE.Mesh(new THREE.BoxGeometry(34, 2, 12), green);
  bms.position.set(0, 20.5, -26);
  g.add(bms);
  return g;
}

function createBuckConverter() {
  const g = new THREE.Group();
  const bluePcb = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.1 });
  const black = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.2 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });
  const redLed = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 });

  const pcb = new THREE.Mesh(new THREE.BoxGeometry(21, 2, 43), bluePcb);
  pcb.position.y = 1;
  g.add(pcb);

  const ind = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 10), black);
  ind.position.set(2, 5, 3);
  g.add(ind);

  for (const oz of [-14, 14]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 10, 16), black);
    cap.position.set(-4, 7, oz);
    g.add(cap);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 0.6, 16), silver);
    capTop.position.set(-4, 12.1, oz);
    g.add(capTop);
  }

  const pot = new THREE.Mesh(new THREE.BoxGeometry(5, 9, 9), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }));
  pot.position.set(6, 6.5, -10);
  g.add(pot);
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 1.5, 10), brass);
  screw.position.set(6, 11.5, -10);
  g.add(screw);

  const led = new THREE.Mesh(new THREE.BoxGeometry(2, 1.2, 2), redLed);
  led.position.set(7, 2.5, 14);
  g.add(led);
  return g;
}

function createTB6612Board() {
  const g = new THREE.Group();
  const redPcb = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const icMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 });

  const pcb = new THREE.Mesh(new THREE.BoxGeometry(20, 1.8, 20), redPcb);
  pcb.position.y = 0.9;
  g.add(pcb);

  const chip = new THREE.Mesh(new THREE.BoxGeometry(6, 1.2, 6), icMat);
  chip.position.y = 2.4;
  g.add(chip);

  for (const ox of [-8.2, 8.2]) {
    for (let i = -3; i <= 3; i++) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.8, 5, 0.8), gold);
      pin.position.set(ox, 2.5, i * 2.54);
      g.add(pin);
    }
  }
  return g;
}

function createRearSwitchMesh() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(14, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 })
  );
  body.position.y = 7;
  g.add(body);
  const rocker = new THREE.Mesh(
    new THREE.BoxGeometry(10, 8, 5),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 })
  );
  rocker.position.set(0, 7, -5.5);
  rocker.rotation.x = 0.25;
  g.add(rocker);
  return g;
}

function createRearChargePortMesh() {
  const g = new THREE.Group();
  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(13, 13, 14),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 })
  );
  housing.position.y = 6.5;
  g.add(housing);
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(4.5, 4.5, 4, 16),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.2 })
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 6.5, -6.5);
  g.add(barrel);
  return g;
}

export function createESP32Board(isS3) {
  const g = new THREE.Group();
  const len = isS3 ? 58 : 54;
  const wid = 28;
  const pcbMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.48, metalness: 0.1 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.88, roughness: 0.22 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 });

  const pcb = new THREE.Mesh(new THREE.BoxGeometry(wid, 1.8, len), pcbMat);
  pcb.position.y = 4;
  g.add(pcb);

  const canTex = makeLabelTexture(isS3 ? 'ESP32-S3' : 'ESP-WROOM-32', isS3 ? 'N16R8 8MB' : 'WiFi + BLE', '#cbd5e1', '#0f172a');
  const canMat = [
    silver,
    silver,
    new THREE.MeshStandardMaterial({ map: canTex, color: 0x94a3b8, metalness: 0.3, roughness: 0.55 }),
    silver,
    silver,
    silver,
  ];
  const rfCan = new THREE.Mesh(new THREE.BoxGeometry(18, 3.2, 19), canMat);
  rfCan.position.set(0, 6.5, len / 2 - 17);
  g.add(rfCan);

  // PCB meandering trace antenna zone at +Z tip
  const antZone = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.3, 6),
    new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.25 })
  );
  antZone.position.set(0, 5.0, len / 2 - 3.5);
  g.add(antZone);

  const portOffsets = isS3 ? [-5.5, 5.5] : [0];
  for (const px of portOffsets) {
    const usb = new THREE.Mesh(new THREE.BoxGeometry(8.5, 3.2, 7), silver);
    usb.position.set(px, 6.2, -len / 2 + 2.5);
    g.add(usb);
  }

  const led = new THREE.Mesh(
    new THREE.BoxGeometry(2, 1, 2),
    new THREE.MeshStandardMaterial({
      color: isS3 ? 0x6366f1 : 0x22c55e,
      emissive: isS3 ? 0x6366f1 : 0x22c55e,
      emissiveIntensity: 1.6,
    })
  );
  led.position.set(-8, 5.2, -len / 2 + 12);
  g.add(led);

  for (const bx of [-7, 7]) {
    const btn = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 4), dark);
    btn.position.set(bx, 5.5, -len / 2 + 10);
    g.add(btn);
  }

  const pinCount = isS3 ? 19 : 15;
  for (const ox of [-12.5, 12.5]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.5, pinCount * 2.54), dark);
    bar.position.set(ox, 2.2, 0);
    g.add(bar);
    for (let i = 0; i < pinCount; i++) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.7, 7, 0.7), gold);
      pin.position.set(ox, 3.5, (i - (pinCount - 1) / 2) * 2.54);
      g.add(pin);
    }
  }
  return g;
}

export function createHCSR04() {
  const g = new THREE.Group();
  const bluePcb = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 });
  const alu = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 });
  const meshMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.3 });

  const pcb = new THREE.Mesh(new THREE.BoxGeometry(45, 20, 2), bluePcb);
  g.add(pcb);

  for (const ox of [-13, 13]) {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 12, 24), alu);
    can.rotation.x = Math.PI / 2;
    can.position.set(ox, 0, 7);
    g.add(can);

    const grill = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, 0.8, 20), meshMat);
    grill.rotation.x = Math.PI / 2;
    grill.position.set(ox, 0, 12.8);
    g.add(grill);
  }

  const xtal = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 3.5), alu);
  xtal.position.set(0, 6, 2.5);
  g.add(xtal);
  return g;
}

export function createOLEDAndAudioHead(layout, dims, partGroups) {
  const g = new THREE.Group();
  const darkHousing = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.12 });
  const podWallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.52, metalness: 0.2 });
  const bluePcb = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.4 });
  const purplePcb = new THREE.MeshStandardMaterial({ color: 0x7e22ce, roughness: 0.45 });
  const speakerMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });

  // 1. Structural Visor Carrier Bracket anchored to Deck 2 (zero floating meshes)
  const chassisBrackets = new THREE.Group();
  const visorPillarH = Math.max(8, layout.oled.y - dims.midTrayY);
  const micPillarH = Math.max(visorPillarH, layout.inmp441.y - 4.5 - dims.midTrayY);
  for (const sx of [-19, 19]) {
    const pH = sx < 0 ? micPillarH : visorPillarH;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.2, pH, 6), darkHousing);
    pillar.position.set(sx, dims.midTrayY + pH / 2, layout.oled.z - 5);
    chassisBrackets.add(pillar);
  }
  const visorCrossbar = new THREE.Mesh(new THREE.BoxGeometry(42, 4, 6), darkHousing);
  visorCrossbar.position.set(0, dims.midTrayY + 2, layout.oled.z - 5);
  chassisBrackets.add(visorCrossbar);

  // 2. Isolated Front-Upper-Left Pinhole Bracket for INMP441
  const micArmSpan = Math.abs(layout.inmp441.x - -19);
  const micArm = new THREE.Mesh(new THREE.BoxGeometry(micArmSpan + 4, 3, 4), darkHousing);
  micArm.position.set((-19 + layout.inmp441.x) / 2, layout.inmp441.y - 6, layout.inmp441.z - 5.2);
  chassisBrackets.add(micArm);
  const micCollar = new THREE.Mesh(new THREE.BoxGeometry(16, 16, 2.5), darkHousing);
  micCollar.position.set(layout.inmp441.x, layout.inmp441.y, layout.inmp441.z - 4.8);
  chassisBrackets.add(micCollar);

  // 3. Sealed Top-Roof Acoustic Pod (32×32×16 mm) + Adjacent MAX98357A Shelf + Deck 2 Support Struts
  const pod = layout.acousticPod;
  const podBottomY = pod.y - pod.bbox.h / 2;
  const podFloor = new THREE.Mesh(new THREE.BoxGeometry(pod.bbox.w, 2, pod.bbox.l), podWallMat);
  podFloor.position.set(pod.x, podBottomY + 1, pod.z);
  chassisBrackets.add(podFloor);

  for (const sx of [-pod.bbox.w / 2 + 1, pod.bbox.w / 2 - 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2, pod.bbox.h, pod.bbox.l), podWallMat);
    wall.position.set(pod.x + sx, pod.y, pod.z);
    chassisBrackets.add(wall);
  }
  for (const sz of [-pod.bbox.l / 2 + 1, pod.bbox.l / 2 - 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(pod.bbox.w - 4, pod.bbox.h, 2), podWallMat);
    wall.position.set(pod.x, pod.y, pod.z + sz);
    chassisBrackets.add(wall);
  }

  // Adjacent Amp Mounting Shelf extending from acoustic pod rear (-4mm) to amp rear (-24mm)
  const ampShelf = new THREE.Mesh(new THREE.BoxGeometry(22, 2.2, 22), darkHousing);
  ampShelf.position.set(layout.amp.x, layout.amp.y - layout.amp.bbox.h / 2 + 1.1, layout.amp.z + 1);
  chassisBrackets.add(ampShelf);

  // Twin central aisle vertical struts connecting acoustic pod floor down to Deck 2 (between ESP32 & S3)
  const strutH = Math.max(8, podBottomY - dims.midTrayY);
  for (const sx of [-9, 9]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(2.5, strutH, 4), darkHousing);
    strut.position.set(sx, dims.midTrayY + strutH / 2, pod.z - 8);
    chassisBrackets.add(strut);
  }

  tagPart(chassisBrackets, 'chassis', partGroups);
  g.add(chassisBrackets);

  // 4. OLED 1.3" Assembly (10° upward canted pivot at layout.oled)
  const oledGroup = new THREE.Group();
  oledGroup.position.set(layout.oled.x, layout.oled.y, layout.oled.z);
  oledGroup.rotation.x = layout.oled.rotX;

  const oledPcb = new THREE.Mesh(new THREE.BoxGeometry(35.4, 34, 2.2), bluePcb);
  oledGroup.add(oledPcb);

  const oledCanvas = document.createElement('canvas');
  oledCanvas.width = 256;
  oledCanvas.height = 128;
  const octx = oledCanvas.getContext('2d');
  const oledTex = new THREE.CanvasTexture(oledCanvas);
  oledTex.colorSpace = THREE.SRGBColorSpace;

  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(31, 18),
    new THREE.MeshStandardMaterial({
      color: 0x020617,
      map: oledTex,
      emissiveMap: oledTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.65,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.05,
    })
  );
  screenMesh.position.set(0, -1, 1.55);
  screenMesh.userData.isStatusLed = true;
  oledGroup.add(screenMesh);

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(33, 21, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.15 })
  );
  bezel.position.set(0, -1, 1.1);
  oledGroup.add(bezel);

  tagPart(oledGroup, 'oled', partGroups);
  g.add(oledGroup);

  // 5. Audio Group: INMP441 (front pinhole) + 2828 Speaker (inside roof pod) + MAX98357A (adjacent shelf)
  const audioGroup = new THREE.Group();

  const mic = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 2.2, 20), purplePcb);
  mic.rotation.x = Math.PI / 2;
  mic.position.set(layout.inmp441.x, layout.inmp441.y, layout.inmp441.z - 2.6);
  audioGroup.add(mic);
  const micHole = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.4, 12), silver);
  micHole.rotation.x = Math.PI / 2;
  micHole.position.set(layout.inmp441.x, layout.inmp441.y, layout.inmp441.z - 2.2);
  audioGroup.add(micHole);

  // 2828 Speaker facing +Y inside sealed 32×32×16mm roof pod (seated flush on podFloor at pod.y - 6.0)
  const spkBox = new THREE.Mesh(new THREE.BoxGeometry(28, 9.5, 28), speakerMat);
  spkBox.position.set(layout.speaker.x, layout.speaker.y - 1.25, layout.speaker.z);
  audioGroup.add(spkBox);
  const spkCone = new THREE.Mesh(
    new THREE.CylinderGeometry(10, 8, 1.5, 20),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.4 })
  );
  spkCone.position.set(layout.speaker.x, layout.speaker.y + 4.25, layout.speaker.z);
  audioGroup.add(spkCone);

  // MAX98357A I2S Amp mounted flat and flush on adjacent shelf (shelf top at layout.amp.y - 2.80)
  const amp = new THREE.Mesh(new THREE.BoxGeometry(19, 2.5, 18), purplePcb);
  amp.position.set(layout.amp.x, layout.amp.y - 1.55, layout.amp.z);
  audioGroup.add(amp);
  const ampChip = new THREE.Mesh(new THREE.BoxGeometry(5, 1.5, 5), speakerMat);
  ampChip.position.set(layout.amp.x, layout.amp.y + 0.45, layout.amp.z);
  audioGroup.add(ampChip);

  tagPart(audioGroup, 'audio', partGroups);
  g.add(audioGroup);

  function updateOLED(mood, text, blink, animPhase = 0) {
    octx.fillStyle = '#020617';
    octx.fillRect(0, 0, 256, 128);
    octx.strokeStyle = mood === 'alert' ? '#ef4444' : '#0ea5e9';
    octx.lineWidth = 3;
    octx.strokeRect(2, 2, 252, 124);

    const accent = mood === 'alert' ? '#ef4444' : '#38bdf8';
    octx.fillStyle = accent;
    octx.strokeStyle = accent;

    if (mood === 'sleep') {
      // Cute sleeping face matching reference photo: droopy half-closed eyes, pill mouth, lower dash & Zzz...
      const bob = Math.sin(animPhase * 2.2) * 2.5;
      // Drooping half-closed cyan eyes (semicircle wedges)
      for (const ex of [72, 184]) {
        octx.beginPath();
        octx.moveTo(ex - 22, 54);
        octx.lineTo(ex + 22, 54);
        octx.quadraticCurveTo(ex, 69, ex - 22, 54);
        octx.fill();
      }
      // Center pill mouth/nose & tiny bottom dash
      octx.beginPath();
      octx.roundRect(114, 52, 28, 9, 4.5);
      octx.fill();
      octx.beginPath();
      octx.roundRect(120, 74, 16, 3, 1.5);
      octx.fill();

      // Animated Zzz...
      const dotCount = (Math.floor(animPhase * 2) % 3) + 1;
      const dots = '.'.repeat(dotCount);
      octx.font = 'bold 24px monospace';
      octx.textAlign = 'left';
      octx.fillStyle = '#67e8f9';
      octx.fillText('Z', 112, 34 + bob * 0.6);
      octx.font = 'bold 19px monospace';
      octx.fillText('z', 130, 29 - bob * 0.5);
      octx.font = 'bold 15px monospace';
      octx.fillText(`z${dots}`, 144, 26 + bob * 0.4);

      if (text) {
        octx.fillStyle = '#94a3b8';
        octx.font = 'bold 16px monospace';
        octx.textAlign = 'center';
        octx.fillText(String(text).slice(0, 18), 128, 108);
      }
    } else if (blink) {
      octx.fillRect(52, 46, 48, 8);
      octx.fillRect(156, 46, 48, 8);
      octx.fillStyle = '#e2e8f0';
      octx.font = 'bold 20px monospace';
      octx.textAlign = 'center';
      octx.fillText(String(text || '').slice(0, 18), 128, 104);
    } else if (mood === 'happy') {
      octx.lineWidth = 8;
      octx.lineCap = 'round';
      octx.beginPath();
      octx.moveTo(52, 56);
      octx.quadraticCurveTo(76, 22, 100, 56);
      octx.stroke();
      octx.beginPath();
      octx.moveTo(156, 56);
      octx.quadraticCurveTo(180, 22, 204, 56);
      octx.stroke();
      octx.lineWidth = 4;
      octx.beginPath();
      octx.arc(128, 56, 12, 0.15 * Math.PI, 0.85 * Math.PI);
      octx.stroke();
      octx.fillStyle = '#e2e8f0';
      octx.font = 'bold 20px monospace';
      octx.textAlign = 'center';
      octx.fillText(String(text || '').slice(0, 18), 128, 104);
    } else if (mood === 'alert') {
      octx.lineWidth = 7;
      octx.beginPath();
      octx.moveTo(54, 28);
      octx.lineTo(96, 46);
      octx.lineTo(54, 64);
      octx.stroke();
      octx.beginPath();
      octx.moveTo(202, 28);
      octx.lineTo(160, 46);
      octx.lineTo(202, 64);
      octx.stroke();
      octx.fillStyle = '#fecaca';
      octx.font = 'bold 20px monospace';
      octx.textAlign = 'center';
      octx.fillText(String(text || '').slice(0, 18), 128, 104);
    } else {
      octx.beginPath();
      octx.roundRect(54, 22, 44, 48, 12);
      octx.fill();
      octx.beginPath();
      octx.roundRect(158, 22, 44, 48, 12);
      octx.fill();
      octx.fillStyle = '#e2e8f0';
      octx.font = 'bold 20px monospace';
      octx.textAlign = 'center';
      octx.fillText(String(text || '').slice(0, 18), 128, 104);
    }

    oledTex.needsUpdate = true;
  }

  updateOLED('happy', 'XIAOZHI SẴN SÀNG', false, 0);
  return { headGroup: g, updateOLED };
}

export function createWire(pts, color) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const geo = new THREE.TubeGeometry(curve, 16, 0.9, 6, false);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
  return new THREE.Mesh(geo, mat);
}

/** Returns the function that recolours the chin and rear status LEDs of a shell. */
export function makeStatusLeds({ chinLedMat, rearLedMat }) {
  return function updateStatusLEDs(mode = 'idle') {
    const m = String(mode || 'idle').toLowerCase();
    let colorHex = 0x22d3ee;
    let emissiveHex = 0x0891b2;
    let intensity = 1.75;

    if (m === 'alert' || m === 'estop') {
      colorHex = 0xef4444;
      emissiveHex = 0xdc2626;
      intensity = 2.6;
    } else if (m === 'xbox') {
      colorHex = 0x22c55e;
      emissiveHex = 0x16a34a;
      intensity = 2.2;
    } else if (m === 'active' || m === 'happy' || m === 'ready') {
      colorHex = 0x38bdf8;
      emissiveHex = 0x0ea5e9;
      intensity = 2.3;
    } else if (m === 'sleep') {
      colorHex = 0x22d3ee;
      emissiveHex = 0x0891b2;
      intensity = 1.35;
    }

    for (const mat of [chinLedMat, rearLedMat]) {
      if (!mat) continue;
      mat.color.setHex(colorHex);
      mat.emissive.setHex(emissiveHex);
      mat.emissiveIntensity = intensity;
    }
  };
}

export function buildRobotModel(cfg = {}) {
  const normalizedCfg = {
    len: Number.isFinite(cfg?.len) ? cfg.len : 220,
    width: Number.isFinite(cfg?.width) ? cfg.width : 156,
    wheelDia: Number.isFinite(cfg?.wheelDia) ? cfg.wheelDia : 60,
  };

  const layout = computeComponentLayout(normalizedCfg);
  const validation = validateLayout(normalizedCfg);
  const { dims } = layout;

  const textures = createProceduralTextures();
  const shellCtx = buildGameShell(normalizedCfg, layout, textures);
  const gShell = shellCtx.gShell;
  setShellMode(shellCtx, 'solid');

  const root = new THREE.Group();
  const gDrive = new THREE.Group();
  const gDeck1 = new THREE.Group();
  const gDeck2 = new THREE.Group();
  const gHead = new THREE.Group();
  const gWires = new THREE.Group();
  root.add(gDrive, gDeck1, gDeck2, gShell, gHead, gWires);

  const partGroups = {
    shell: [gShell],
  };

  // 1. 4 Mecanum Wheels (X-Pattern!) + Mirrored/Bracketed Motors
  const wheelDefs = [
    { key: 'fl', rollerSign: 1, w: layout.wheels.fl },
    { key: 'fr', rollerSign: -1, w: layout.wheels.fr },
    { key: 'rl', rollerSign: -1, w: layout.wheels.rl },
    { key: 'rr', rollerSign: 1, w: layout.wheels.rr },
  ];
  const wheels = {};
  for (const wd of wheelDefs) {
    const wMesh = createMecanumWheel(dims.wheelDia, dims.wheelW, wd.rollerSign);
    wMesh.position.set(wd.w.x, wd.w.y, wd.w.z);
    tagPart(wMesh, 'mecanum', partGroups);
    gDrive.add(wMesh);
    wheels[wd.key] = wMesh;

    const sideSign = wd.w.x > 0 ? 1 : -1;
    const isRear = wd.w.z < 0;
    const motorSideSign = !dims.is370 && isRear ? -sideSign : sideSign;
    const motor = createGearedMotor(dims.is370, motorSideSign);
    const motorX = dims.is370
      ? sideSign * (dims.bodyW / 2 - 20)
      : sideSign * (dims.tw - dims.wheelW / 2 - 22);
    motor.position.set(motorX, dims.wheelR, wd.w.z);
    if (!dims.is370 && isRear) {
      motor.rotation.y = Math.PI;
    }
    tagPart(motor, 'mecanum', partGroups);
    gDrive.add(motor);
  }

  // 2. Deck 1 with Central Sunken Battery Cutout + Belly Bay + Corner Standoffs
  const lowerPlate = createAcrylicPlate(
    dims.len - dims.wallThickness * 2,
    dims.bodyW - dims.wallThickness * 2,
    2.5,
    { w: 47, l: 83, r: 4 }
  );
  lowerPlate.position.y = dims.lowerDeckY;
  tagPart(lowerPlate, 'chassis', partGroups);
  gDeck1.add(lowerPlate);

  const sunkenBay = createSunkenBatteryBay(dims);
  tagPart(sunkenBay, 'chassis', partGroups);
  gDeck1.add(sunkenBay);

  for (const stSpec of layout.standoffs) {
    const st = createStandoff(stSpec.bbox.h);
    st.position.set(stSpec.x, stSpec.y, stSpec.z);
    tagPart(st, 'chassis', partGroups);
    gDeck1.add(st);
  }

  // Rear Switch & Charge Port
  const rearSwitch = createRearSwitchMesh();
  rearSwitch.position.set(layout.rearSwitch.x, dims.lowerDeckY, layout.rearSwitch.z);
  tagPart(rearSwitch, 'chassis', partGroups);
  gDeck1.add(rearSwitch);

  const rearCharge = createRearChargePortMesh();
  rearCharge.position.set(layout.rearCharge.x, dims.lowerDeckY, layout.rearCharge.z);
  tagPart(rearCharge, 'chassis', partGroups);
  gDeck1.add(rearCharge);

  // Lower Deck Electronics
  const batt = createBatteryPack2S();
  batt.position.set(layout.battery.x, dims.groundClearance + 3, layout.battery.z);
  tagPart(batt, 'battery', partGroups);
  gDeck1.add(batt);

  const buck = createBuckConverter();
  buck.position.set(layout.buck.x, dims.lowerDeckY, layout.buck.z);
  buck.rotation.y = layout.buck.rotY;
  tagPart(buck, 'buck', partGroups);
  gDeck1.add(buck);

  const drv1 = createTB6612Board();
  drv1.position.set(layout.driver1.x, dims.lowerDeckY, layout.driver1.z);
  tagPart(drv1, 'driver', partGroups);
  gDeck1.add(drv1);

  const drv2 = createTB6612Board();
  drv2.position.set(layout.driver2.x, dims.lowerDeckY, layout.driver2.z);
  tagPart(drv2, 'driver', partGroups);
  gDeck1.add(drv2);

  const hcsr = createHCSR04();
  hcsr.position.set(layout.hcsr04.x, layout.hcsr04.y, layout.hcsr04.z - 4.5);
  tagPart(hcsr, 'hcsr04', partGroups);
  gDeck1.add(hcsr);

  // 3. Deck 2 (Mid Electronics Tray) + Side-by-Side ESP32 WROOM-32 & ESP32-S3
  const upperPlate = createAcrylicPlate(
    dims.len - dims.wallThickness * 2 - 8,
    dims.bodyW - dims.wallThickness * 2 - 4,
    2.5
  );
  upperPlate.position.y = dims.midTrayY;
  tagPart(upperPlate, 'chassis', partGroups);
  gDeck2.add(upperPlate);

  const esp32 = createESP32Board(false);
  esp32.position.set(layout.esp32.x, dims.midTrayY, layout.esp32.z);
  tagPart(esp32, 'esp32', partGroups);
  gDeck2.add(esp32);

  const s3 = createESP32Board(true);
  s3.position.set(layout.s3.x, dims.midTrayY, layout.s3.z);
  tagPart(s3, 's3', partGroups);
  gDeck2.add(s3);

  // 4. Head & Roof Acoustic Pod Assembly
  const { headGroup, updateOLED } = createOLEDAndAudioHead(layout, dims, partGroups);
  gHead.add(headGroup);

  // 5. Parameterized 3D Wiring Harness driven by layout coordinates
  const wireSpecs = [
    // Battery -> Buck power pair
    {
      pts: [
        [layout.battery.x + 8, layout.battery.y + 8, layout.battery.z - 30],
        [layout.battery.x + 14, dims.lowerDeckY + 5, (layout.battery.z - 30 + layout.buck.z) / 2],
        [layout.buck.x + 10, dims.lowerDeckY + 5, layout.buck.z + 6],
      ],
      col: 0xef4444,
    },
    {
      pts: [
        [layout.battery.x - 8, layout.battery.y + 8, layout.battery.z - 30],
        [layout.battery.x - 14, dims.lowerDeckY + 5, (layout.battery.z - 30 + layout.buck.z) / 2],
        [layout.buck.x - 10, dims.lowerDeckY + 5, layout.buck.z + 6],
      ],
      col: 0x1e293b,
    },
    // ESP32 <-> S3 UART cross-links
    {
      pts: [
        [layout.esp32.x + 12, dims.midTrayY + 7, layout.esp32.z - 6],
        [0, dims.midTrayY + 13, (layout.esp32.z + layout.s3.z) / 2],
        [layout.s3.x - 12, dims.midTrayY + 7, layout.s3.z - 6],
      ],
      col: 0x3b82f6,
    },
    {
      pts: [
        [layout.esp32.x + 12, dims.midTrayY + 7, layout.esp32.z + 6],
        [0, dims.midTrayY + 11, (layout.esp32.z + layout.s3.z) / 2 + 8],
        [layout.s3.x - 12, dims.midTrayY + 7, layout.s3.z + 6],
      ],
      col: 0x14b8a6,
    },
    // ESP32 -> Driver #1 & Driver #2 PWM harnesses
    {
      pts: [
        [layout.esp32.x - 12, dims.midTrayY + 6, layout.esp32.z + 10],
        [-44, dims.midTrayY + 3, (layout.esp32.z + layout.driver1.z) / 2],
        [layout.driver1.x, dims.lowerDeckY + 6, layout.driver1.z],
      ],
      col: 0xf97316,
    },
    {
      pts: [
        [layout.esp32.x + 10, dims.midTrayY + 6, layout.esp32.z - 10],
        [24, dims.midTrayY - 4, layout.driver2.z],
        [layout.driver2.x, dims.lowerDeckY + 6, layout.driver2.z],
      ],
      col: 0xeab308,
    },
    // S3 -> OLED & Acoustic Pod I2C/I2S ribbon
    {
      pts: [
        [layout.s3.x, dims.midTrayY + 7, layout.s3.z + 14],
        [14, dims.midTrayY + 18, (layout.s3.z + layout.oled.z) / 2],
        [layout.oled.x + 6, layout.oled.y - 10, layout.oled.z - 4],
      ],
      col: 0x06b6d4,
    },
    {
      pts: [
        [layout.s3.x - 10, dims.midTrayY + 7, layout.s3.z + 4],
        [8, (dims.midTrayY + layout.amp.y) / 2, layout.amp.z - 4],
        [layout.amp.x, layout.amp.y, layout.amp.z],
      ],
      col: 0xa855f7,
    },
  ];
  for (const ws of wireSpecs) gWires.add(createWire(ws.pts, ws.col));

  const updateStatusLEDs = makeStatusLeds(shellCtx);
  updateStatusLEDs('ready');

  return {
    root,
    wheels,
    gDrive,
    gDeck1,
    gDeck2,
    gShell,
    gHead,
    gWires,
    shellCtx,
    baseY: { deck1: 0, deck2: 0, shell: 0, head: 0 },
    updateOLED,
    updateStatusLEDs,
    dims: {
      ...dims,
      width: dims.bodyW,
      clearance: dims.groundClearance,
    },
    partGroups,
    layout,
    validation,
  };
}
