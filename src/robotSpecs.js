/**
 * robotSpecs.js — Pure JS Mechanical Specifications, 3-Zone Component Layout,
 * Layout Clearance Validator, and Mecanum Kinematics.
 *
 * ZERO DOM / window / three imports so this module executes directly in Node.
 * Coordinate convention: 1 unit = 1 mm, right-handed Y-up, +Z = front, +X = right, Y = 0 floor.
 * Bounding box convention: { w (X width), h (Y height), l (Z length) }.
 */

export const HARDWARE_SPECS = {
  chassis: {
    l: 220,
    w: 156,
    h: 126,
    clearanceMm: 18,
    notesVi:
      'Khung vỏ 2 tầng + khoang bụng hạ thấp chuẩn 220×156×126mm (bánh Ø60 TT) hoặc 220×156×136mm (bánh Ø80 JGA25-370), vách dày 2.8mm, dung sai lắp ghép FDM 0.35mm.',
  },
  mecanum: {
    l: 60,
    w: 30,
    h: 60,
    clearanceMm: 7,
    notesVi:
      '4 bánh Mecanum chữ X (Ø60×30mm gồm 9 con lăn với motor TT đối xứng trục, hoặc Ø80×38mm gồm 11 con lăn với JGA25-370 kèm ke chữ L 32×28×30mm), khe hở thành vỏ 7mm.',
  },
  battery: {
    l: 77,
    w: 41,
    h: 25,
    clearanceMm: 4,
    notesVi:
      'Khối pin 2S 18650 (7.4V–8.4V) + mạch BMS bảo vệ 10A đặt gọn trong khoang bụng hạ thấp trung tâm giữa hai trục bánh, tách biệt hoàn toàn với động cơ.',
  },
  buck: {
    l: 21,
    w: 43,
    h: 17,
    clearanceMm: 4,
    notesVi:
      'Mạch hạ áp LM2596S 5V 3A đặt xoay ngang ở khoang sau có khe thoát nhiệt, cấp nguồn 5V ổn định cho 2 vi điều khiển, âm thanh và cảm biến siêu âm.',
  },
  driver: {
    l: 20.3,
    w: 20.3,
    h: 15,
    clearanceMm: 4.5,
    notesVi:
      '2 mạch công suất TB6612FNG gắn hai bên sườn tầng 1 gần đường dây motor trước/sau, giữ khe thoáng đối lưu phía trên >= 4mm dưới khay tầng 2.',
  },
  esp32: {
    l: 54,
    w: 28,
    h: 19,
    clearanceMm: 12,
    notesVi:
      'ESP32 WROOM-32 đặt bên trái tầng 2 song song ESP32-S3, cổng USB hướng ra sau (-Z), vùng ăng-ten PCB hướng ra trước (+Z) giữ khoảng cách RF >= 12mm.',
  },
  s3: {
    l: 58,
    w: 28,
    h: 19,
    clearanceMm: 12,
    notesVi:
      'ESP32-S3 N16R8 đặt bên phải tầng 2 song song WROOM-32, 2 cổng USB-C hướng ra sau (-Z), vùng ăng-ten PCB hướng ra trước (+Z) giữ khoảng cách RF >= 12mm.',
  },
  oled: {
    l: 14,
    w: 35.4,
    h: 34,
    clearanceMm: 2,
    notesVi:
      'Màn hình OLED 1.3" I2C lắp trên khung mặt nạ trước nghiêng ngửa 10°, hiển thị đôi mắt biểu cảm Xiaozhi AI và thông số trạng thái.',
  },
  audio: {
    l: 32,
    w: 32,
    h: 16,
    clearanceMm: 4,
    notesVi:
      'Loa 2828 (28×28×11mm) nằm trong hộp cộng hưởng kín 32×32×16mm trên nóc, mạch MAX98357A (19×18×10mm) gắn giá kề bên và mic INMP441 (14×14×11mm) cách âm sau lỗ thu trước trái.',
  },
  hcsr04: {
    l: 17,
    w: 45,
    h: 20,
    clearanceMm: 15,
    notesVi:
      'Cảm biến siêu âm HC-SR04 lắp phẳng tại mũi trước, góc quét ±15° hoàn toàn thông thoáng và tâm cao >= 32mm tránh phản xạ mặt sàn.',
  },
};

export function computeEnclosureDimensions(cfg = {}) {
  const len = Number.isFinite(cfg?.len) ? cfg.len : 220;
  const width = Number.isFinite(cfg?.width) ? cfg.width : 156;
  const wheelDia = Number.isFinite(cfg?.wheelDia) ? cfg.wheelDia : 60;

  const is370 = wheelDia === 80;
  const bodyW = width;
  const railW = bodyW + 8;
  const wheelR = wheelDia / 2;
  const wheelW = is370 ? 38 : 30;
  const wheelSideGap = 7;
  const tw = bodyW / 2 + wheelSideGap + wheelW / 2;
  const totalW = tw * 2 + wheelW;

  const wb = (len - 66) / 2;
  const wheelbase = Math.round(wb * 2);

  const groundClearance = is370 ? 26 : 18;
  const lowerDeckY = is370 ? 58 : 45;
  const midTrayY = is370 ? 80 : 67;
  const roofY = is370 ? 136 : 126;
  const totalH = roofY;

  const wallThickness = 2.8;
  const tolerance = 0.35;
  const visorTiltDeg = 10;

  const internalCavity = {
    l: +(len - 2 * wallThickness).toFixed(2),
    w: +(bodyW - 2 * wallThickness).toFixed(2),
    h: +(totalH - groundClearance - 2 * wallThickness).toFixed(2),
  };

  return {
    len,
    bodyW,
    railW,
    totalW,
    tw,
    wb,
    wheelbase,
    wheelDia,
    wheelR,
    wheelW,
    wheelSideGap,
    is370,
    groundClearance,
    lowerDeckY,
    midTrayY,
    roofY,
    totalH,
    wallThickness,
    tolerance,
    visorTiltDeg,
    internalCavity,
  };
}

export function makePlacement(x, y, z, bbox, rotX = 0, rotY = 0, rotZ = 0) {
  return { x, y, z, rotX, rotY, rotZ, bbox };
}

/**
 * Computes exact 3-zone component center coordinates, rotations, and AABB sizes
 * { bbox: { w (X), h (Y), l (Z) } }.
 */
export function computeComponentLayout(cfg = {}) {
  const dims = computeEnclosureDimensions(cfg);
  const { len, bodyW, tw, wb, wheelDia, wheelR, wheelW, is370, groundClearance, lowerDeckY, midTrayY, roofY, wallThickness, visorTiltDeg } = dims;

  const wheelBBox = { w: wheelW, h: wheelDia, l: wheelDia };
  const wheels = {
    fl: makePlacement(-tw, wheelR, wb, { ...wheelBBox }),
    fr: makePlacement(tw, wheelR, wb, { ...wheelBBox }),
    rl: makePlacement(-tw, wheelR, -wb, { ...wheelBBox }),
    rr: makePlacement(tw, wheelR, -wb, { ...wheelBBox }),
  };

  // TT motors: local geometry shifted so shaft is at Z = 0; rear motors rotated PI around Y
  // so body extends inward (+Z) with zero rear overhang beyond -len/2.
  // JGA25-370: transverse coaxial at z = ±wb, motor body + L-bracket (32x28x30mm) inside bodyW.
  const ttCenterX = bodyW / 2 + wheelSideGapOffset(dims) - 22; // 63 at bodyW=156
  const jgaCenterX = bodyW / 2 - 29; // 49 at bodyW=156 -> spans [23, 75] inside 78mm wall

  const motors = is370
    ? {
        fl: makePlacement(-jgaCenterX, wheelR, wb, { w: 52, h: 28, l: 30 }, 0, 0, 0),
        fr: makePlacement(jgaCenterX, wheelR, wb, { w: 52, h: 28, l: 30 }, 0, 0, 0),
        rl: makePlacement(-jgaCenterX, wheelR, -wb, { w: 52, h: 28, l: 30 }, 0, 0, 0),
        rr: makePlacement(jgaCenterX, wheelR, -wb, { w: 52, h: 28, l: 30 }, 0, 0, 0),
      }
    : {
        fl: makePlacement(-ttCenterX, wheelR, wb - 20.5, { w: 24, h: 22, l: 61 }, 0, 0, 0),
        fr: makePlacement(ttCenterX, wheelR, wb - 20.5, { w: 24, h: 22, l: 61 }, 0, 0, 0),
        rl: makePlacement(-ttCenterX, wheelR, -(wb - 20.5), { w: 24, h: 22, l: 61 }, 0, Math.PI, 0),
        rr: makePlacement(ttCenterX, wheelR, -(wb - 20.5), { w: 24, h: 22, l: 61 }, 0, Math.PI, 0),
      };

  // Zone 1 — Lower belly & Deck 1
  const battery = makePlacement(0, groundClearance + 15.5, 0, { w: 41, h: 25, l: 77 });
  const driver1 = makePlacement(-52, lowerDeckY + 7.5, +(0.45 * wb), { w: 20.3, h: 15, l: 20.3 });
  const driver2 = makePlacement(52, lowerDeckY + 7.5, -(0.45 * wb), { w: 20.3, h: 15, l: 20.3 });
  const buck = makePlacement(0, lowerDeckY + 8.5, -(len / 2 - 28), { w: 43, h: 17, l: 21 }, 0, Math.PI / 2, 0);
  const rearSwitch = makePlacement(-46, lowerDeckY + 8, -(len / 2 - 10), { w: 15, h: 16, l: 14 });
  const rearCharge = makePlacement(46, lowerDeckY + 8, -(len / 2 - 10), { w: 14, h: 14, l: 16 });
  const hcsr04 = makePlacement(0, is370 ? 41 : 32, len / 2 - 9.5, { w: 45, h: 20, l: 17 });

  // Zone 2 — Middle electronics tray (Deck 2)
  const esp32 = makePlacement(-26, midTrayY + 9.5, -(len / 2 - 12) + 27, { w: 28, h: 19, l: 54 });
  const s3 = makePlacement(26, midTrayY + 9.5, -(len / 2 - 12) + 29, { w: 28, h: 19, l: 58 });

  const standoffX = bodyW / 2 - 6;
  const standoffZ = len / 2 - 10;
  const standoffY = lowerDeckY + 9.75;
  const standoffBBox = { w: 6, h: 19.5, l: 6 };
  const standoffs = [
    makePlacement(-standoffX, standoffY, standoffZ, { ...standoffBBox }),
    makePlacement(standoffX, standoffY, standoffZ, { ...standoffBBox }),
    makePlacement(-standoffX, standoffY, -standoffZ, { ...standoffBBox }),
    makePlacement(standoffX, standoffY, -standoffZ, { ...standoffBBox }),
  ];

  // Zone 3 — Upper visor & top-roof acoustic pod
  const visorRad = (-visorTiltDeg * Math.PI) / 180;
  const oled = makePlacement(0, is370 ? 106 : 95, len / 2 - 11, { w: 35.4, h: 34, l: 14 }, visorRad, 0, 0);
  const inmp441 = makePlacement(-40, is370 ? 116 : 106, len / 2 - 11, { w: 14, h: 14, l: 11 });

  const acousticPodY = roofY - wallThickness - 8;
  const acousticPod = makePlacement(0, acousticPodY, 12, { w: 32, h: 16, l: 32 });
  const speaker = makePlacement(0, acousticPodY, 12, { w: 28, h: 11, l: 28 });
  const amp = makePlacement(0, roofY - wallThickness - 6, -15, { w: 19, h: 10, l: 18 });

  return {
    dims,
    wheels,
    motors,
    battery,
    driver1,
    driver2,
    buck,
    rearSwitch,
    rearCharge,
    hcsr04,
    esp32,
    s3,
    standoffs,
    oled,
    inmp441,
    speaker,
    amp,
    acousticPod,
  };
}

function wheelSideGapOffset(dims) {
  return dims.tw - dims.wheelW / 2 - dims.bodyW / 2;
}

export function toAABB(name, item, category = 'module') {
  const hw = item.bbox.w / 2;
  const hh = item.bbox.h / 2;
  const hl = item.bbox.l / 2;
  return {
    name,
    category,
    minX: item.x - hw,
    maxX: item.x + hw,
    minY: item.y - hh,
    maxY: item.y + hh,
    minZ: item.z - hl,
    maxZ: item.z + hl,
  };
}

export function aabbFromBounds(name, category, minX, maxX, minY, maxY, minZ, maxZ) {
  return { name, category, minX, maxX, minY, maxY, minZ, maxZ };
}

/**
 * Returns non-overlapping structural plate slabs + all component AABBs.
 * Deck 1 has a central cutout (|x| <= 23.5, |z| <= 41.5) for the sunken battery bay,
 * represented as 4 non-overlapping slabs so real battery-to-deck overlaps are detected
 * without false self-collisions.
 */
export function getCollidableBoxes(cfg = {}) {
  const layout = computeComponentLayout(cfg);
  const { dims } = layout;
  const cavityHalfW = dims.bodyW / 2 - dims.wallThickness;
  const cavityHalfL = dims.len / 2 - dims.wallThickness;
  const plateT = 2.5;
  const bayHalfW = 23.5;
  const bayHalfL = 41.5;

  const modules = [
    toAABB('wheel_fl', layout.wheels.fl, 'wheel'),
    toAABB('wheel_fr', layout.wheels.fr, 'wheel'),
    toAABB('wheel_rl', layout.wheels.rl, 'wheel'),
    toAABB('wheel_rr', layout.wheels.rr, 'wheel'),
    toAABB('motor_fl', layout.motors.fl, 'motor'),
    toAABB('motor_fr', layout.motors.fr, 'motor'),
    toAABB('motor_rl', layout.motors.rl, 'motor'),
    toAABB('motor_rr', layout.motors.rr, 'motor'),
    toAABB('battery', layout.battery, 'module'),
    toAABB('driver1', layout.driver1, 'module'),
    toAABB('driver2', layout.driver2, 'module'),
    toAABB('buck', layout.buck, 'module'),
    toAABB('rearSwitch', layout.rearSwitch, 'panel'),
    toAABB('rearCharge', layout.rearCharge, 'panel'),
    toAABB('hcsr04', layout.hcsr04, 'front_sensor'),
    toAABB('esp32', layout.esp32, 'module'),
    toAABB('s3', layout.s3, 'module'),
    toAABB('standoff_fl', layout.standoffs[0], 'standoff'),
    toAABB('standoff_fr', layout.standoffs[1], 'standoff'),
    toAABB('standoff_rl', layout.standoffs[2], 'standoff'),
    toAABB('standoff_rr', layout.standoffs[3], 'standoff'),
    toAABB('oled', layout.oled, 'module'),
    toAABB('inmp441', layout.inmp441, 'module'),
    toAABB('speaker', layout.speaker, 'speaker'),
    toAABB('amp', layout.amp, 'module'),
  ];

  // Structural plates (Deck 1 split around battery bay cutout + Deck 2)
  const deck1MinY = dims.lowerDeckY - plateT;
  const deck1MaxY = dims.lowerDeckY;
  const deck2MinY = dims.midTrayY - plateT;
  const deck2MaxY = dims.midTrayY;
  const deck2HalfW = cavityHalfW - 2;
  const deck2HalfL = cavityHalfL - 4;

  const structures = [
    aabbFromBounds('deck1_front', 'deck1', -cavityHalfW, cavityHalfW, deck1MinY, deck1MaxY, bayHalfL, cavityHalfL),
    aabbFromBounds('deck1_rear', 'deck1', -cavityHalfW, cavityHalfW, deck1MinY, deck1MaxY, -cavityHalfL, -bayHalfL),
    aabbFromBounds('deck1_left', 'deck1', -cavityHalfW, -bayHalfW, deck1MinY, deck1MaxY, -bayHalfL, bayHalfL),
    aabbFromBounds('deck1_right', 'deck1', bayHalfW, cavityHalfW, deck1MinY, deck1MaxY, -bayHalfL, bayHalfL),
    aabbFromBounds('deck2_tray', 'deck2', -deck2HalfW, deck2HalfW, deck2MinY, deck2MaxY, -deck2HalfL, deck2HalfL),
    toAABB('acousticPod', layout.acousticPod, 'acousticPod'),
  ];

  return { modules, structures, layout };
}

export function aabbOverlapDepth(a, b) {
  const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
  const oy = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);
  const oz = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
  if (ox > 1e-4 && oy > 1e-4 && oz > 1e-4) {
    return { ox, oy, oz };
  }
  return null;
}

export function aabbDistance3D(a, b) {
  const dx = Math.max(0, a.minX - b.maxX, b.minX - a.maxX);
  const dy = Math.max(0, a.minY - b.maxY, b.minY - a.maxY);
  const dz = Math.max(0, a.minZ - b.maxZ, b.minZ - a.maxZ);
  return Math.hypot(dx, dy, dz);
}

/**
 * Performs real 3D geometric, AABB, RF antenna keepout, wheel-gap,
 * overhang, and HC-SR04 FOV validation for a robot configuration.
 */
export function validateLayout(cfg = {}) {
  const warnings = [];
  const clearances = {};

  // 0. Validate explicit non-finite / non-numeric properties before defaulting
  if (cfg && typeof cfg === 'object') {
    if ('len' in cfg && cfg.len !== undefined && (typeof cfg.len !== 'number' || !Number.isFinite(cfg.len))) {
      warnings.push(`Chiều dài khung (${String(cfg.len)}) không hợp lệ; phải là số hữu hạn trong khoảng 180–280 mm.`);
    }
    if ('width' in cfg && cfg.width !== undefined && (typeof cfg.width !== 'number' || !Number.isFinite(cfg.width))) {
      warnings.push(`Chiều rộng thân vỏ (${String(cfg.width)}) không hợp lệ; phải là số hữu hạn >= 120 mm.`);
    }
    if ('wheelDia' in cfg && cfg.wheelDia !== undefined && (typeof cfg.wheelDia !== 'number' || !Number.isFinite(cfg.wheelDia))) {
      warnings.push(`Đường kính bánh (${String(cfg.wheelDia)}) không hợp lệ; chỉ hỗ trợ 60 mm (TT) hoặc 80 mm (JGA25-370).`);
    }
  }

  const dims = computeEnclosureDimensions(cfg);
  const { len, bodyW, wheelDia, wallThickness, groundClearance, lowerDeckY, midTrayY, roofY } = dims;

  // 1. Envelope sanity checks
  if (!Number.isFinite(len) || len < 180 || len > 280) {
    warnings.push(`Chiều dài khung (${len} mm) nằm ngoài dải hỗ trợ 180–280 mm để bố trí linh kiện.`);
  }
  if (!Number.isFinite(bodyW) || bodyW < 120) {
    warnings.push(`Chiều rộng thân vỏ (${bodyW} mm) nhỏ hơn mức tối thiểu 120 mm.`);
  }
  if (wheelDia !== 60 && wheelDia !== 80) {
    warnings.push(`Đường kính bánh (${wheelDia} mm) không hợp lệ; chỉ hỗ trợ 60 mm (TT) hoặc 80 mm (JGA25-370).`);
  }

  const { modules, structures, layout } = getCollidableBoxes(cfg);
  const allBoxes = [...modules, ...structures];

  // 2. Pairwise 3D AABB intersection checks
  let collisionCount = 0;
  for (let i = 0; i < allBoxes.length; i++) {
    for (let j = i + 1; j < allBoxes.length; j++) {
      const a = allBoxes[i];
      const b = allBoxes[j];
      // Speaker sits intentionally inside the sealed acousticPod enclosure
      if ((a.name === 'speaker' && b.name === 'acousticPod') || (b.name === 'speaker' && a.name === 'acousticPod')) {
        continue;
      }
      // Deck1 slabs are adjacent by construction; Deck2 doesn't collide with itself
      if (a.category === 'deck1' && b.category === 'deck1') {
        continue;
      }
      const overlap = aabbOverlapDepth(a, b);
      if (overlap) {
        collisionCount++;
        warnings.push(
          `Va chạm 3D giữa ${a.name} và ${b.name} (chồng lấn X=${overlap.ox.toFixed(1)}, Y=${overlap.oy.toFixed(1)}, Z=${overlap.oz.toFixed(1)} mm).`
        );
      }
    }
  }
  clearances.collisionCount = collisionCount;

  // 3. Motor-to-Deck1 Y clearance & rear motor overhang
  const deck1BottomY = lowerDeckY - 2.5;
  const motorBoxes = modules.filter((m) => m.category === 'motor');
  let minMotorDeckGap = Infinity;
  let maxRearOverhang = 0;
  let maxFrontOverhang = 0;

  for (const m of motorBoxes) {
    minMotorDeckGap = Math.min(minMotorDeckGap, deck1BottomY - m.maxY);
    if (m.minZ < -len / 2) {
      maxRearOverhang = Math.max(maxRearOverhang, -len / 2 - m.minZ);
    }
    if (m.maxZ > len / 2) {
      maxFrontOverhang = Math.max(maxFrontOverhang, m.maxZ - len / 2);
    }
  }
  clearances.motorToDeck1YClearanceMm = +minMotorDeckGap.toFixed(2);
  clearances.rearMotorOverhangMm = +maxRearOverhang.toFixed(2);

  if (minMotorDeckGap <= 0) {
    warnings.push(`Khoảng hở đứng giữa motor và đáy tầng 1 (${minMotorDeckGap.toFixed(1)} mm) không đạt (> 0 mm).`);
  }
  if (maxRearOverhang > 0) {
    warnings.push(`Motor sau nhô ra ngoài mép sau khung ${maxRearOverhang.toFixed(1)} mm.`);
  }
  if (maxFrontOverhang > 0) {
    warnings.push(`Motor trước nhô ra ngoài mép trước khung ${maxFrontOverhang.toFixed(1)} mm.`);
  }

  // 4. Internal envelope bounds check
  const cavityHalfW = bodyW / 2 - wallThickness;
  const cavityHalfL = len / 2 - wallThickness;
  const roofBottomY = roofY - wallThickness;

  for (const m of modules) {
    if (m.category === 'wheel') continue;
    // Allow flush front sensor and rear panel components to sit up to outer shell face (±len/2)
    const maxZLimit = m.category === 'front_sensor' || m.category === 'panel' ? len / 2 : cavityHalfL;
    const minZLimit = m.category === 'panel' ? -len / 2 : -cavityHalfL;
    if (m.minX < -cavityHalfW - 1e-4 || m.maxX > cavityHalfW + 1e-4) {
      warnings.push(`Linh kiện ${m.name} vượt giới hạn bề rộng khoang trong (±${cavityHalfW.toFixed(1)} mm).`);
    }
    if (m.minY < groundClearance - 1e-4 || m.maxY > roofBottomY + 1e-4) {
      warnings.push(`Linh kiện ${m.name} vượt giới hạn chiều cao khoang trong [${groundClearance}, ${roofBottomY.toFixed(1)}] mm.`);
    }
    if (m.minZ < minZLimit - 1e-4 || m.maxZ > maxZLimit + 1e-4) {
      warnings.push(`Linh kiện ${m.name} vượt giới hạn chiều dài khung [${minZLimit.toFixed(1)}, ${maxZLimit.toFixed(1)}] mm.`);
    }
  }

  // 4b. Deck 1 components must not overhang/intersect central sunken battery bay cutout (|x| < 23.5, |z| < 41.5)
  const bayHalfW = 23.5;
  const bayHalfL = 41.5;
  for (const name of ['buck', 'driver1', 'driver2', 'hcsr04', 'rearSwitch', 'rearCharge']) {
    const box = modules.find((m) => m.name === name);
    if (!box) continue;
    const ox = Math.min(box.maxX, bayHalfW) - Math.max(box.minX, -bayHalfW);
    const oz = Math.min(box.maxZ, bayHalfL) - Math.max(box.minZ, -bayHalfL);
    if (ox > 1e-4 && oz > 1e-4) {
      warnings.push(`Linh kiện tầng 1 (${name}) chồm vào vùng khoét khoang pin trung tâm (|x| < 23.5, |z| < 41.5 mm).`);
    }
  }

  // 5. Wheel-to-sidewall gap (>= 6 mm)
  const wheelFl = modules.find((m) => m.name === 'wheel_fl');
  const wheelSideGapMm = +(-wheelFl.maxX - bodyW / 2).toFixed(2);
  clearances.wheelSideGapMm = wheelSideGapMm;
  if (wheelSideGapMm < 6) {
    warnings.push(`Khe hở giữa bánh xe và thành thân (${wheelSideGapMm.toFixed(1)} mm) nhỏ hơn mức tối thiểu 6 mm.`);
  }

  // 6. TB6612FNG top airflow (>= 4 mm below Deck 2)
  const deck2BottomY = midTrayY - 2.5;
  const drv1 = modules.find((m) => m.name === 'driver1');
  const drv2 = modules.find((m) => m.name === 'driver2');
  const driverTopAirflowMm = +Math.min(deck2BottomY - drv1.maxY, deck2BottomY - drv2.maxY).toFixed(2);
  clearances.driverTopAirflowMm = driverTopAirflowMm;
  if (driverTopAirflowMm < 4) {
    warnings.push(`Khe thoáng tản nhiệt phía trên Driver TB6612FNG (${driverTopAirflowMm.toFixed(1)} mm) nhỏ hơn 4 mm.`);
  }

  // 7. RF antenna keepout checks (>= 12 mm)
  // PCB antenna resides on the front (+Z) 8 mm edge of each ESP32 board (width 18 mm centered on board)
  const esp32Box = modules.find((m) => m.name === 'esp32');
  const s3Box = modules.find((m) => m.name === 's3');
  const batteryBox = modules.find((m) => m.name === 'battery');
  const buckBox = modules.find((m) => m.name === 'buck');
  const speakerBox = modules.find((m) => m.name === 'speaker');
  const podBox = structures.find((m) => m.name === 'acousticPod');
  const ampBox = modules.find((m) => m.name === 'amp');

  const esp32Ant = aabbFromBounds(
    'esp32_antenna',
    'antenna',
    layout.esp32.x - 9,
    layout.esp32.x + 9,
    midTrayY + 5,
    midTrayY + 8,
    esp32Box.maxZ - 8,
    esp32Box.maxZ
  );
  const s3Ant = aabbFromBounds(
    's3_antenna',
    'antenna',
    layout.s3.x - 9,
    layout.s3.x + 9,
    midTrayY + 5,
    midTrayY + 8,
    s3Box.maxZ - 8,
    s3Box.maxZ
  );

  const rfChecks = [
    ['rfEsp32ToBatteryMm', esp32Ant, batteryBox, 'ăng-ten ESP32 tới Pin 2S'],
    ['rfS3ToBatteryMm', s3Ant, batteryBox, 'ăng-ten ESP32-S3 tới Pin 2S'],
    ['rfEsp32ToSpeakerMm', esp32Ant, speakerBox, 'ăng-ten ESP32 tới Loa 2828'],
    ['rfS3ToSpeakerMm', s3Ant, speakerBox, 'ăng-ten ESP32-S3 tới Loa 2828'],
    ['rfEsp32ToAcousticPodMm', esp32Ant, podBox, 'ăng-ten ESP32 tới khoang loa'],
    ['rfS3ToAcousticPodMm', s3Ant, podBox, 'ăng-ten ESP32-S3 tới khoang loa'],
    ['rfEsp32ToBuckMm', esp32Ant, buckBox, 'ăng-ten ESP32 tới LM2596S'],
    ['rfS3ToBuckMm', s3Ant, buckBox, 'ăng-ten ESP32-S3 tới LM2596S'],
    ['rfEsp32ToDriver1Mm', esp32Ant, drv1, 'ăng-ten ESP32 tới TB6612FNG #1'],
    ['rfEsp32ToDriver2Mm', esp32Ant, drv2, 'ăng-ten ESP32 tới TB6612FNG #2'],
    ['rfS3ToDriver1Mm', s3Ant, drv1, 'ăng-ten ESP32-S3 tới TB6612FNG #1'],
    ['rfS3ToDriver2Mm', s3Ant, drv2, 'ăng-ten ESP32-S3 tới TB6612FNG #2'],
    ['rfEsp32ToAmpMm', esp32Ant, ampBox, 'ăng-ten ESP32 tới MAX98357A'],
    ['rfS3ToAmpMm', s3Ant, ampBox, 'ăng-ten ESP32-S3 tới MAX98357A'],
    ['rfEsp32ToS3Mm', esp32Box, s3Box, 'ESP32 tới ESP32-S3'],
  ];

  let minRfKeepout = Infinity;
  for (const [key, a, b, label] of rfChecks) {
    const d = +aabbDistance3D(a, b).toFixed(2);
    clearances[key] = d;
    minRfKeepout = Math.min(minRfKeepout, d);
    if (d < 12) {
      warnings.push(`Khoảng cách RF (${label}) chỉ đạt ${d.toFixed(1)} mm (< 12 mm).`);
    }
  }
  clearances.minRfKeepoutMm = +minRfKeepout.toFixed(2);

  // 8. HC-SR04 ±15° unobstructed FOV check
  const hcsrBox = modules.find((m) => m.name === 'hcsr04');
  const hcsrFrontZ = hcsrBox.maxZ;
  const tan15 = Math.tan((15 * Math.PI) / 180);
  const wheelFr = modules.find((m) => m.name === 'wheel_fr');
  const oledBox = modules.find((m) => m.name === 'oled');

  // Check if front tires protrude past hcsrFrontZ and intrude into the ±15° lateral FOV cone
  let hcsrFovClearMm = Infinity;
  if (wheelFr.maxZ > hcsrFrontZ) {
    const dz = wheelFr.maxZ - hcsrFrontZ;
    const coneMaxX = 13 + 8 + dz * tan15; // outer transducer rim (13+8=21mm) + cone expansion
    hcsrFovClearMm = Math.min(hcsrFovClearMm, wheelFr.minX - coneMaxX);
  } else {
    hcsrFovClearMm = Math.min(hcsrFovClearMm, wheelFr.minX - (13 + 8));
  }
  // Check floor bounce margin at 50 mm range
  const hcsrFloorMarginMm = +(layout.hcsr04.y - 8 - 50 * tan15).toFixed(2);
  // Check visor/OLED doesn't overhang in front of HC-SR04 face
  if (oledBox.maxZ > hcsrFrontZ) {
    const dzUp = oledBox.maxZ - hcsrFrontZ;
    const coneMaxY = layout.hcsr04.y + 8 + dzUp * tan15;
    hcsrFovClearMm = Math.min(hcsrFovClearMm, oledBox.minY - coneMaxY);
  }

  clearances.hcsr04FovClearMm = +hcsrFovClearMm.toFixed(2);
  clearances.hcsr04FloorMarginMm = hcsrFloorMarginMm;

  if (hcsrFovClearMm <= 0) {
    warnings.push(`Góc quét ±15° của HC-SR04 bị cản trở (${hcsrFovClearMm.toFixed(1)} mm).`);
  }
  if (hcsrFloorMarginMm <= 0) {
    warnings.push(`Tâm HC-SR04 quá thấp dễ bị dội sàn trong vùng 50mm (${hcsrFloorMarginMm.toFixed(1)} mm).`);
  }

  return {
    valid: warnings.length === 0,
    warnings,
    clearances,
  };
}

/**
 * Mecanum X-pattern inverse kinematics matching main.js conventions:
 * vy = forward (+1) / reverse (-1)
 * vx = strafe right (+1) / strafe left (-1)
 * w  = yaw clockwise (+1) / counter-clockwise (-1)
 * Normalized to [-1, 1] without negative zero.
 */
export function computeMecanumWheelSpeeds(vx = 0, vy = 0, w = 0) {
  const toFinite = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const nvx = toFinite(vx);
  const nvy = toFinite(vy);
  const nw = toFinite(w);
  let fl = nvy + nvx + nw;
  let fr = nvy - nvx - nw;
  let rl = nvy - nvx + nw;
  let rr = nvy + nvx - nw;
  const maxMag = Math.max(1, Math.abs(fl), Math.abs(fr), Math.abs(rl), Math.abs(rr));
  fl = fl / maxMag || 0;
  fr = fr / maxMag || 0;
  rl = rl / maxMag || 0;
  rr = rr / maxMag || 0;
  return { fl, fr, rl, rr };
}
