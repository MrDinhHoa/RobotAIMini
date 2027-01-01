import * as THREE from 'three';

const NOOP_RAYCAST = () => {};

let cachedTextures = null;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Normalizes ExtrudeGeometry UVs from raw millimeter WorldUVGenerator values
 * to scaled [0..1] per 100mm so procedural bump/roughness maps never moiré.
 */
export function normalizeExtrudeUVs(geo, scale = 0.01) {
  const uv = geo?.attributes?.uv;
  if (!uv) return geo;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * scale, uv.getY(i) * scale);
  }
  uv.needsUpdate = true;
  return geo;
}

export function makeRoundedRectShape(w, h, rTop, rBot = rTop, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const y0 = cy - h / 2;
  const y1 = cy + h / 2;
  const rt = Math.min(rTop, w / 2 - 0.1, h / 2 - 0.1);
  const rb = Math.min(rBot, w / 2 - 0.1, h / 2 - 0.1);

  s.moveTo(x0 + rb, y0);
  s.lineTo(x1 - rb, y0);
  s.quadraticCurveTo(x1, y0, x1, y0 + rb);
  s.lineTo(x1, y1 - rt);
  s.quadraticCurveTo(x1, y1, x1 - rt, y1);
  s.lineTo(x0 + rt, y1);
  s.quadraticCurveTo(x0, y1, x0, y1 - rt);
  s.lineTo(x0, y0 + rb);
  s.quadraticCurveTo(x0, y0, x0 + rb, y0);
  return s;
}

export function makeRoundedRectHole(w, h, rTop, rBot = rTop, cx = 0, cy = 0) {
  const p = new THREE.Path();
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const y0 = cy - h / 2;
  const y1 = cy + h / 2;
  const rt = Math.min(rTop, w / 2 - 0.05, h / 2 - 0.05);
  const rb = Math.min(rBot, w / 2 - 0.05, h / 2 - 0.05);

  // Clockwise winding opposite to CCW outer Shape
  p.moveTo(x0 + rb, y0);
  p.quadraticCurveTo(x0, y0, x0, y0 + rb);
  p.lineTo(x0, y1 - rt);
  p.quadraticCurveTo(x0, y1, x0 + rt, y1);
  p.lineTo(x1 - rt, y1);
  p.quadraticCurveTo(x1, y1, x1, y1 - rt);
  p.lineTo(x1, y0 + rb);
  p.quadraticCurveTo(x1, y0, x1 - rb, y0);
  p.lineTo(x0 + rb, y0);
  return p;
}

export function makeCircleHole(cx, cy, radius) {
  const p = new THREE.Path();
  p.absarc(cx, cy, radius, 0, Math.PI * 2, true);
  return p;
}

function makeFdmLayerTextures() {
  const size = 512;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const rand = mulberry32(0x46444d31);

  const layerCount = 32;
  for (let y = 0; y < size; y++) {
    const phase = ((y / size) * layerCount) % 1;
    const ridge = Math.sin(phase * Math.PI); // 0 in valley, 1 at crest
    const layerJitter = (rand() - 0.5) * 14;
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const micro = (rand() - 0.5) * 14;
      const streak = Math.sin((x / size) * Math.PI * 10 + y * 0.13) * 4;
      const bVal = Math.max(0, Math.min(255, Math.round(96 + ridge * 92 + layerJitter + micro + streak)));
      const rVal = Math.max(0, Math.min(255, Math.round(188 - ridge * 32 + micro * 0.8)));

      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;

      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }

  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const layerBump = new THREE.CanvasTexture(bumpCanvas);
  layerBump.colorSpace = THREE.NoColorSpace;
  layerBump.wrapS = THREE.RepeatWrapping;
  layerBump.wrapT = THREE.RepeatWrapping;
  layerBump.repeat.set(4, 4);

  const layerRoughness = new THREE.CanvasTexture(roughCanvas);
  layerRoughness.colorSpace = THREE.NoColorSpace;
  layerRoughness.wrapS = THREE.RepeatWrapping;
  layerRoughness.wrapT = THREE.RepeatWrapping;
  layerRoughness.repeat.set(4, 4);

  return { layerBump, layerRoughness };
}

function makePeiTextures() {
  const size = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const rand = mulberry32(0x50454932);

  // Base coarse stipple
  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    const n1 = rand();
    const n2 = rand();
    const spike = n1 > 0.88 ? 65 : n1 < 0.14 ? -45 : 0;
    const bVal = Math.max(0, Math.min(255, Math.round(120 + (n2 - 0.5) * 90 + spike)));
    const rVal = Math.max(0, Math.min(255, Math.round(168 + (0.5 - n1) * 75)));

    bImg.data[idx] = bVal;
    bImg.data[idx + 1] = bVal;
    bImg.data[idx + 2] = bVal;
    bImg.data[idx + 3] = 255;

    rImg.data[idx] = rVal;
    rImg.data[idx + 1] = rVal;
    rImg.data[idx + 2] = rVal;
    rImg.data[idx + 3] = 255;
  }

  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Overlay subtle powder-coat micro-beads for tactile PEI glint
  for (let k = 0; k < 420; k++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rad = 0.8 + rand() * 1.4;
    const lum = Math.round(170 + rand() * 75);
    bCtx.fillStyle = `rgb(${lum},${lum},${lum})`;
    bCtx.beginPath();
    bCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    bCtx.fill();

    const rLum = Math.round(115 + rand() * 65);
    rCtx.fillStyle = `rgb(${rLum},${rLum},${rLum})`;
    rCtx.beginPath();
    rCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  const peiBump = new THREE.CanvasTexture(bumpCanvas);
  peiBump.colorSpace = THREE.NoColorSpace;
  peiBump.wrapS = THREE.RepeatWrapping;
  peiBump.wrapT = THREE.RepeatWrapping;
  peiBump.repeat.set(5, 5);

  const peiRoughness = new THREE.CanvasTexture(roughCanvas);
  peiRoughness.colorSpace = THREE.NoColorSpace;
  peiRoughness.wrapS = THREE.RepeatWrapping;
  peiRoughness.wrapT = THREE.RepeatWrapping;
  peiRoughness.repeat.set(5, 5);

  return { peiBump, peiRoughness };
}

function makeDeskMatTexture() {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const rand = mulberry32(0x4d415433);

  // Dark charcoal-slate ESD silicone soldering mat base
  ctx.fillStyle = '#121720';
  ctx.fillRect(0, 0, size, size);

  // Subtle woven ESD mat grain
  const img = ctx.getImageData(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const weave = ((x + y) & 3) === 0 ? 3 : -1;
      const noise = (rand() - 0.5) * 6 + weave;
      img.data[idx] = Math.max(0, Math.min(255, img.data[idx] + noise));
      img.data[idx + 1] = Math.max(0, Math.min(255, img.data[idx + 1] + noise));
      img.data[idx + 2] = Math.max(0, Math.min(255, img.data[idx + 2] + noise));
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle metric calibration grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  const step = 64;
  for (let i = step; i < size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 24);
    ctx.lineTo(i, size - 24);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(24, i);
    ctx.lineTo(size - 24, i);
    ctx.stroke();
  }

  // Outer perimeter border & corner calibration ticks
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(20, 20, size - 40, size - 40);

  // Coiled soldering wire spool schematic (bottom-left quadrant, inspired by reference photo)
  ctx.save();
  ctx.translate(150, 760);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 76, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SOLDER WIRE', 0, -56);
  ctx.fillText('0.8mm Sn63', 0, 66);
  ctx.restore();

  // Dotted PCB component/pad array & schematic traces (lower center-left)
  ctx.save();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(150, 684);
  ctx.quadraticCurveTo(260, 560, 410, 620);
  ctx.quadraticCurveTo(510, 665, 510, 790);
  ctx.stroke();
  ctx.setLineDash([]);

  // Multi-pad SMD ribbon curve
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const px = 280 + t * 210;
    const py = 740 + Math.sin(t * Math.PI) * 58;
    ctx.strokeRect(px - 6, py - 18, 12, 36);
  }
  ctx.restore();

  // Tweezers callout box + icon (bottom-right)
  ctx.save();
  ctx.translate(760, 700);
  ctx.rotate(-0.18);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.75)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 185, 130);
  ctx.fillStyle = 'rgba(241, 245, 249, 0.14)';
  ctx.fillRect(10, 10, 118, 24);
  ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('TWEEZERS', 18, 27);
  ctx.font = '12px monospace';
  ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
  ctx.fillText('ESD-SAFE PRECISION', 12, 56);
  ctx.fillText('SMDs & RIBBON HARNESS', 12, 76);
  ctx.fillText('KEEP CLEARANCE >= 6MM', 12, 96);
  ctx.restore();

  // Pliers & screwdriver technical line art (right & upper-right)
  ctx.save();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.56)';
  ctx.lineWidth = 2.2;
  // Pliers jaws
  ctx.beginPath();
  ctx.moveTo(575, 920);
  ctx.quadraticCurveTo(590, 845, 625, 835);
  ctx.quadraticCurveTo(615, 880, 625, 920);
  ctx.moveTo(685, 920);
  ctx.quadraticCurveTo(670, 845, 635, 835);
  ctx.quadraticCurveTo(645, 880, 635, 920);
  ctx.stroke();

  // Screwdriver outline (upper-right)
  ctx.translate(820, 220);
  ctx.rotate(0.28);
  ctx.strokeRect(-90, -10, 95, 20);
  ctx.beginPath();
  ctx.moveTo(5, -3);
  ctx.lineTo(75, -3);
  ctx.lineTo(85, 0);
  ctx.lineTo(75, 3);
  ctx.lineTo(5, 3);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // IC & resistor footprints (upper-left)
  ctx.save();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(95, 110, 120, 84);
  for (let p = 0; p < 6; p++) {
    const px = 108 + p * 18;
    ctx.strokeRect(px, 98, 9, 12);
    ctx.strokeRect(px, 194, 9, 12);
  }
  ctx.fillStyle = 'rgba(226, 232, 240, 0.58)';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('ESP32-S3 / MCU BAY', 104, 156);

  // Subtle concentric calibration target at center
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 160, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 220, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Bottom ruler scale ticks
  ctx.fillStyle = 'rgba(203, 213, 225, 0.48)';
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.48)';
  ctx.lineWidth = 1.4;
  ctx.font = '11px monospace';
  for (let x = 64; x <= size - 64; x += 32) {
    const major = x % 128 === 0;
    ctx.beginPath();
    ctx.moveTo(x, size - 20);
    ctx.lineTo(x, size - (major ? 38 : 28));
    ctx.stroke();
    if (major) {
      ctx.fillText(`${Math.round((x - size / 2) * 1.5)}`, x - 12, size - 44);
    }
  }

  const deskMatMap = new THREE.CanvasTexture(c);
  deskMatMap.colorSpace = THREE.SRGBColorSpace;
  deskMatMap.wrapS = THREE.RepeatWrapping;
  deskMatMap.wrapT = THREE.RepeatWrapping;
  deskMatMap.anisotropy = 8;
  return deskMatMap;
}

/**
 * Generates or returns cached procedural CanvasTextures (Node-safe).
 */
export function createProceduralTextures() {
  if (typeof document === 'undefined') {
    return {
      layerBump: null,
      layerRoughness: null,
      peiBump: null,
      peiRoughness: null,
      deskMatMap: null,
    };
  }
  if (cachedTextures) return cachedTextures;

  const { layerBump, layerRoughness } = makeFdmLayerTextures();
  const { peiBump, peiRoughness } = makePeiTextures();
  const deskMatMap = makeDeskMatTexture();

  cachedTextures = {
    layerBump,
    layerRoughness,
    peiBump,
    peiRoughness,
    deskMatMap,
  };
  return cachedTextures;
}

export function disposeProceduralTextures() {
  if (!cachedTextures) return;
  for (const tex of Object.values(cachedTextures)) {
    if (tex && typeof tex.dispose === 'function') {
      tex.dispose();
    }
  }
  cachedTextures = null;
}

/** Tags every shell mesh and records the pristine state that setShellMode() restores. */
export function registerShell(gShell) {
  const materialStates = new Map();
  const meshStates = new Map();

  gShell.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.userData.partId = 'shell';
    const shouldCast = !obj.userData.noCastShadow;
    obj.castShadow = shouldCast;
    obj.receiveShadow = true;

    meshStates.set(obj, {
      visible: obj.visible,
      castShadow: shouldCast,
      receiveShadow: obj.receiveShadow,
      raycast: obj.raycast,
    });

    const mat = obj.material;
    if (mat && !Array.isArray(mat) && !materialStates.has(mat)) {
      materialStates.set(mat, {
        transparent: mat.transparent,
        opacity: mat.opacity,
        depthWrite: mat.depthWrite,
        wireframe: mat.wireframe,
        side: mat.side,
      });
    }
  });

  return { materialStates, meshStates };
}

/**
 * Builds the game-styled stylized companion robot shell strictly conforming
 * to robotSpecs.js dims & layout across len ∈ [180, 280] and wheelDia ∈ {60, 80}.
 */
export function buildGameShell(cfg, layout, textures = null) {
  const tex = textures || createProceduralTextures();
  const { dims } = layout;
  const {
    len,
    bodyW,
    wheelR,
    wheelDia,
    totalW,
    wb,
    is370,
    groundClearance,
    lowerDeckY,
    midTrayY,
    roofY,
    wallThickness,
  } = dims;

  const halfW = bodyW / 2; // 78
  const halfL = len / 2;
  const canopyBotY = lowerDeckY + 11; // 56 (Ø60) / 67 (Ø80)
  const canopyH = roofY - canopyBotY; // 70 / 69
  const canopyMidY = canopyBotY + canopyH / 2;

  const gShell = new THREE.Group();
  const upperHoodGroup = new THREE.Group();
  const visorGroup = new THREE.Group();
  const chinGroup = new THREE.Group();
  const grilleGroup = new THREE.Group();
  const sidePods = new THREE.Group();
  const sidePodsLeft = new THREE.Group();
  const sidePodsRight = new THREE.Group();
  const leftRailGroup = new THREE.Group();
  const rightRailGroup = new THREE.Group();
  const rearPanel = new THREE.Group();
  const xrayEdgeGroup = new THREE.Group();
  xrayEdgeGroup.visible = false;

  sidePods.add(sidePodsLeft, sidePodsRight);
  gShell.add(
    upperHoodGroup,
    visorGroup,
    chinGroup,
    grilleGroup,
    sidePods,
    leftRailGroup,
    rightRailGroup,
    rearPanel,
    xrayEdgeGroup
  );

  // Materials (every mesh uses a single material, never a material array)
  const charcoalMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e24,
    roughness: 0.66,
    metalness: 0.14,
    bumpMap: tex.layerBump || null,
    bumpScale: tex.layerBump ? 0.32 : 0,
    roughnessMap: tex.layerRoughness || null,
  });

  const charcoalDarkMat = new THREE.MeshStandardMaterial({
    color: 0x12151b,
    roughness: 0.72,
    metalness: 0.16,
    bumpMap: tex.layerBump || null,
    bumpScale: tex.layerBump ? 0.24 : 0,
  });

  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xff5a1f,
    roughness: 0.42,
    metalness: 0.08,
    bumpMap: tex.layerBump || null,
    bumpScale: tex.layerBump ? 0.16 : 0,
  });

  const peiMat = new THREE.MeshStandardMaterial({
    color: 0x13161b,
    roughness: 0.86,
    metalness: 0.12,
    bumpMap: tex.peiBump || null,
    bumpScale: tex.peiBump ? 0.48 : 0,
    roughnessMap: tex.peiRoughness || null,
  });

  const podWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xbcc6d4,
    roughness: 0.78,
    metalness: 0.04,
    bumpMap: tex.layerBump || null,
    bumpScale: tex.layerBump ? 0.16 : 0,
  });

  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x262c36,
    roughness: 0.48,
    metalness: 0.45,
  });

  const acousticClothMat = new THREE.MeshStandardMaterial({
    color: 0x06080d,
    roughness: 0.96,
    metalness: 0.02,
  });

  const visorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x020617,
    transparent: true,
    opacity: 0.08,
    roughness: 0.14,
    metalness: 0.02,
    clearcoat: 0.35,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.25,
    depthWrite: false,
  });

  const chinLedMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.1,
  });

  const rearLedMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.9,
    roughness: 0.22,
    metalness: 0.1,
  });

  const xrayEdgeMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.34,
  });

  const shellMaterials = [
    charcoalMat,
    charcoalDarkMat,
    orangeMat,
    peiMat,
    podWhiteMat,
    gunmetalMat,
    acousticClothMat,
    visorGlassMat,
    chinLedMat,
    rearLedMat,
  ];

  function addXrayEdge(geo, targetSource, localOffset = null) {
    const edges = new THREE.EdgesGeometry(geo, 26);
    const line = new THREE.LineSegments(edges, xrayEdgeMat);
    line.position.copy(targetSource.position);
    if (localOffset) {
      line.position.add(localOffset.clone().applyEuler(targetSource.rotation));
    }
    line.rotation.copy(targetSource.rotation);
    line.scale.copy(targetSource.scale);
    line.raycast = NOOP_RAYCAST;
    xrayEdgeGroup.add(line);
  }

  // ---------------------------------------------------------------------------
  // 1. Matte-Charcoal Upper Canopy Hood (Open-Bottom Inverted-U Arch)
  // ---------------------------------------------------------------------------
  const hoodZRear = -halfL + 2.8;
  const hoodZFront = halfL - 15.6;
  const hoodDepth = hoodZFront - hoodZRear;

  // Open-bottom inverted-U cross-section: side walls span |X| ∈ [75.2, 78.0],
  // roof spans Y ∈ [roofY - 2.75, roofY], bottom open at canopyBotY across |X| < 75.2.
  const bevelSz = 0.8;
  const bevelTh = 2.0;
  const xOut = halfW - bevelSz; // 77.2 (+0.8 bevel -> 78.0)
  const xIn = halfW - wallThickness + bevelSz; // 76.0 (-0.8 bevel -> 75.2)
  const yBot = -canopyH / 2 + bevelSz;
  const yTopOut = canopyH / 2 - bevelSz;
  const yTopIn = canopyH / 2 - 2.75 + bevelSz;
  const rOut = 18 - bevelSz; // 17.2
  const rIn = 15.25 + bevelSz; // 16.05

  const hoodShapeExact = new THREE.Shape();
  hoodShapeExact.moveTo(xOut, yBot);
  hoodShapeExact.lineTo(xOut, yTopOut - rOut);
  hoodShapeExact.absarc(xOut - rOut, yTopOut - rOut, rOut, 0, Math.PI / 2, false);
  hoodShapeExact.lineTo(-xOut + rOut, yTopOut);
  hoodShapeExact.absarc(-xOut + rOut, yTopOut - rOut, rOut, Math.PI / 2, Math.PI, false);
  hoodShapeExact.lineTo(-xOut, yBot);
  hoodShapeExact.lineTo(-xIn, yBot);
  hoodShapeExact.lineTo(-xIn, yTopIn - rIn);
  hoodShapeExact.absarc(-xIn + rIn, yTopIn - rIn, rIn, Math.PI, Math.PI / 2, true);
  hoodShapeExact.lineTo(xIn - rIn, yTopIn);
  hoodShapeExact.absarc(xIn - rIn, yTopIn - rIn, rIn, Math.PI / 2, 0, true);
  hoodShapeExact.lineTo(xIn, yBot);
  hoodShapeExact.closePath();

  const hoodBodyGeo = normalizeExtrudeUVs(
    new THREE.ExtrudeGeometry(hoodShapeExact, {
      depth: hoodDepth - bevelTh * 2,
      bevelEnabled: true,
      bevelThickness: bevelTh,
      bevelSize: bevelSz,
      bevelSegments: 5,
    })
  );
  const hoodMesh = new THREE.Mesh(hoodBodyGeo, charcoalMat);
  hoodMesh.position.set(0, canopyMidY, hoodZRear + bevelTh);
  upperHoodGroup.add(hoodMesh);
  addXrayEdge(hoodBodyGeo, hoodMesh);

  // Subtle horizontal & vertical panel-line seams along flanks
  const seamY = canopyBotY + canopyH * 0.44;
  const seamLen = Math.max(40, hoodDepth - 12);
  const seamZ = (hoodZRear + hoodZFront) / 2;
  const hSeamGeo = new THREE.BoxGeometry(0.9, 1.1, seamLen);
  for (const sx of [-halfW + 0.1, halfW - 0.1]) {
    const seam = new THREE.Mesh(hSeamGeo, charcoalDarkMat);
    seam.position.set(sx, seamY, seamZ);
    upperHoodGroup.add(seam);
  }
  const vSeamGeo = new THREE.BoxGeometry(0.8, canopyH * 0.56, 1.1);
  for (const sx of [-halfW + 0.1, halfW - 0.1]) {
    for (const sz of [-len * 0.24, len * 0.14]) {
      const vSeam = new THREE.Mesh(vSeamGeo, charcoalDarkMat);
      vSeam.position.set(sx, canopyBotY + canopyH * 0.36, sz);
      upperHoodGroup.add(vSeam);
    }
  }

  // 4 angled side ventilation louvers on both flanks
  const louverBackingGeo = new THREE.BoxGeometry(0.7, 13, 3.2);
  const louverFinGeo = new THREE.BoxGeometry(1.1, 13.5, 1.4);
  for (const sideSign of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const lz = -len * 0.18 + i * 9.5;
      const ly = canopyBotY + 25;
      const slot = new THREE.Mesh(louverBackingGeo, charcoalDarkMat);
      slot.position.set(sideSign * (halfW - 0.1), ly, lz);
      slot.rotation.x = -0.45;
      upperHoodGroup.add(slot);

      const fin = new THREE.Mesh(louverFinGeo, gunmetalMat);
      fin.position.set(sideSign * (halfW + 0.15), ly, lz + 0.8);
      fin.rotation.x = -0.45;
      upperHoodGroup.add(fin);
    }
  }

  // Rear safety-orange perimeter accent rim (open-bottom inverted-U arch at Z = -halfL)
  const rimBevel = 0.5;
  const rimXOut = halfW - rimBevel; // 77.5 -> 78.0
  const rimXIn = 74.4 + rimBevel; // 74.9 -> 74.4 (clears rearPanel X<=75.2 & rearSwitch/rearCharge)
  const rimYBot = -canopyH / 2 + rimBevel;
  const rimYTopOut = canopyH / 2 + 0.2 - rimBevel;
  const rimYTopIn = canopyH / 2 - 2.6 + rimBevel;
  const rimROut = 18.0 - rimBevel;
  const rimRIn = 15.0 + rimBevel;

  const rimOuter = new THREE.Shape();
  rimOuter.moveTo(rimXOut, rimYBot);
  rimOuter.lineTo(rimXOut, rimYTopOut - rimROut);
  rimOuter.absarc(rimXOut - rimROut, rimYTopOut - rimROut, rimROut, 0, Math.PI / 2, false);
  rimOuter.lineTo(-rimXOut + rimROut, rimYTopOut);
  rimOuter.absarc(-rimXOut + rimROut, rimYTopOut - rimROut, rimROut, Math.PI / 2, Math.PI, false);
  rimOuter.lineTo(-rimXOut, rimYBot);
  rimOuter.lineTo(-rimXIn, rimYBot);
  rimOuter.lineTo(-rimXIn, rimYTopIn - rimRIn);
  rimOuter.absarc(-rimXIn + rimRIn, rimYTopIn - rimRIn, rimRIn, Math.PI, Math.PI / 2, true);
  rimOuter.lineTo(rimXIn - rimRIn, rimYTopIn);
  rimOuter.absarc(rimXIn - rimRIn, rimYTopIn - rimRIn, rimRIn, Math.PI / 2, 0, true);
  rimOuter.lineTo(rimXIn, rimYBot);
  rimOuter.closePath();

  const rearRimGeo = normalizeExtrudeUVs(
    new THREE.ExtrudeGeometry(rimOuter, {
      depth: 2.0,
      bevelEnabled: true,
      bevelThickness: rimBevel,
      bevelSize: rimBevel,
      bevelSegments: 4,
    })
  );
  const rearRimMesh = new THREE.Mesh(rearRimGeo, orangeMat);
  rearRimMesh.position.set(0, canopyMidY, -halfL + 0.2);
  upperHoodGroup.add(rearRimMesh);

  // Tapered dark collar bridging canopy front rim to canted visor ring (inverted-U, tilted -10°
  // in visor frame, strictly behind visorRingMesh & above upperPlate/standoffs)
  const colBevel = 0.5;
  const colXOut = 75.1; // +0.5 bevel -> 75.6 (tucks inside hood wall without outer Z-fighting)
  const colXIn = 66.7; // -0.5 bevel -> 66.2 (outside visor opening |X|<=64.5)
  const colYBot = -23.5; // -0.5 bevel -> -24.0 (worldY >= 70.7 Ø60 / 81.7 Ø80, strictly above upperPlate)
  const colYTopOut = 27.0; // +0.5 bevel -> 27.5
  const colYTopIn = 21.0; // -0.5 bevel -> 20.5 (above visor opening & micCollar)
  const colROut = 14.0;
  const colRIn = 9.5;

  const collarShape = new THREE.Shape();
  collarShape.moveTo(colXOut, colYBot);
  collarShape.lineTo(colXOut, colYTopOut - colROut);
  collarShape.absarc(colXOut - colROut, colYTopOut - colROut, colROut, 0, Math.PI / 2, false);
  collarShape.lineTo(-colXOut + colROut, colYTopOut);
  collarShape.absarc(-colXOut + colROut, colYTopOut - colROut, colROut, Math.PI / 2, Math.PI, false);
  collarShape.lineTo(-colXOut, colYBot);
  collarShape.lineTo(-colXIn, colYBot);
  collarShape.lineTo(-colXIn, colYTopIn - colRIn);
  collarShape.absarc(-colXIn + colRIn, colYTopIn - colRIn, colRIn, Math.PI, Math.PI / 2, true);
  collarShape.lineTo(colXIn - colRIn, colYTopIn);
  collarShape.absarc(colXIn - colRIn, colYTopIn - colRIn, colRIn, Math.PI / 2, 0, true);
  collarShape.lineTo(colXIn, colYBot);
  collarShape.closePath();

  const collarGeo = normalizeExtrudeUVs(
    new THREE.ExtrudeGeometry(collarShape, {
      depth: 4.1,
      bevelEnabled: true,
      bevelThickness: colBevel,
      bevelSize: colBevel,
      bevelSegments: 3,
    })
  );
  const collarMesh = new THREE.Mesh(collarGeo, charcoalDarkMat);
  // Positioned in the same tilted pivot as visorGroup; z_local ∈ [-3.6, +1.5]
  collarMesh.position.set(0, layout.oled.y, layout.oled.z);
  collarMesh.rotation.x = layout.oled.rotX;
  collarGeo.translate(0, 0, -3.1);
  upperHoodGroup.add(collarMesh);

  // Side gussets closing the wedge between the vertical hood front edge and the 10° canted visor ring
  const visorBackZ = (localY) =>
    layout.oled.z + 1.4 * Math.cos(layout.oled.rotX) + localY * Math.sin(layout.oled.rotX);
  const gussetBotY = canopyBotY + 10.6; // directly above cheek armor
  const gussetTopY = roofY - 19;
  const gussetShape = new THREE.Shape();
  gussetShape.moveTo(hoodZFront - 2, gussetBotY);
  gussetShape.lineTo(visorBackZ(gussetBotY - layout.oled.y), gussetBotY);
  gussetShape.lineTo(visorBackZ(gussetTopY - layout.oled.y), gussetTopY);
  gussetShape.lineTo(hoodZFront - 2, gussetTopY);
  gussetShape.closePath();
  const gussetGeo = normalizeExtrudeUVs(new THREE.ExtrudeGeometry(gussetShape, { depth: 1.9, bevelEnabled: false }));
  gussetGeo.rotateY(-Math.PI / 2); // extrude depth -> X ∈ [-1.9, 0]
  for (const sideSign of [-1, 1]) {
    const gusset = new THREE.Mesh(gussetGeo, charcoalMat);
    gusset.position.x = sideSign > 0 ? halfW - 0.3 : -halfW + 2.2; // |X| ∈ [75.8, 77.7]
    upperHoodGroup.add(gusset);
  }

  // ---------------------------------------------------------------------------
  // 2. Safety-Orange Beveled Visor Ring + PEI Faceplate + Smoked Glass Visor
  // ---------------------------------------------------------------------------
  visorGroup.position.set(0, layout.oled.y, layout.oled.z);
  visorGroup.rotation.x = layout.oled.rotX;

  const micLocalX = layout.inmp441.x; // -40
  const micLocalY = layout.inmp441.y - layout.oled.y; // +11 (Ø60) / +10 (Ø80)

  // Orange beveled visor perimeter ring: z_local ∈ [+1.50, +5.00]
  // Clears upperPlate (Z_max=halfL-6.6), standoff_fl/fr (Z_max=halfL-7.4), and stays <= halfL.
  const visorRingShape = makeRoundedRectShape(149, 56, 14.5, 14.5, 0, -1.5);
  visorRingShape.holes.push(makeRoundedRectHole(132, 44, 10, 10, 0, -1.5));
  const visorRingGeo = normalizeExtrudeUVs(
    new THREE.ExtrudeGeometry(visorRingShape, {
      depth: 0.9,
      bevelEnabled: true,
      bevelThickness: 1.3,
      bevelSize: 1.5,
      bevelSegments: 4,
    })
  );
  const visorRingMesh = new THREE.Mesh(visorRingGeo, orangeMat);
  visorRingMesh.position.set(0, 0, 2.8);
  visorGroup.add(visorRingMesh);
  addXrayEdge(visorRingGeo, visorGroup, visorRingMesh.position);

  // Recessed matte-black textured PEI faceplate: z_local ∈ [+1.68, +3.08]
  // Strictly in front of oledPcb (<=+1.1), bezel (+1.5), screenMesh (+1.55) and inmp441 (Z_max=halfL-12.0).
  const peiShape = makeRoundedRectShape(133, 45, 10, 10, 0, -1.5);
  peiShape.holes.push(makeRoundedRectHole(30, 16, 1.5, 1.5, 0, -1));
  peiShape.holes.push(makeCircleHole(micLocalX, micLocalY, 1.4));
  const peiGeo = normalizeExtrudeUVs(
    new THREE.ExtrudeGeometry(peiShape, {
      depth: 1.0,
      bevelEnabled: true,
      bevelThickness: 0.2,
      bevelSize: 0.2,
      bevelSegments: 2,
    })
  );
  const peiMesh = new THREE.Mesh(peiGeo, peiMat);
  peiMesh.position.set(0, 0, 1.88);
  visorGroup.add(peiMesh);

  // Subtle gunmetal grommet around INMP441 mic pinhole: z_local ∈ [+3.10, +3.45]
  const micGrommetShape = new THREE.Shape();
  micGrommetShape.absarc(micLocalX, micLocalY, 2.7, 0, Math.PI * 2, false);
  micGrommetShape.holes.push(makeCircleHole(micLocalX, micLocalY, 1.4));
  const micGrommetGeo = normalizeExtrudeUVs(
    new THREE.ExtrudeGeometry(micGrommetShape, {
      depth: 0.35,
      bevelEnabled: false,
    })
  );
  const micGrommetMesh = new THREE.Mesh(micGrommetGeo, gunmetalMat);
  micGrommetMesh.position.set(0, 0, 3.10);
  visorGroup.add(micGrommetMesh);

  // Clearcoat smoked glass visor pane: z_local ∈ [+3.52, +4.02]
  const glassShape = makeRoundedRectShape(130.5, 42.5, 9.8, 9.8, 0, -1.5);
  glassShape.holes.push(makeCircleHole(micLocalX, micLocalY, 1.4));
  const glassGeo = normalizeExtrudeUVs(
    new THREE.ExtrudeGeometry(glassShape, {
      depth: 0.5,
      bevelEnabled: false,
    })
  );
  const glassMesh = new THREE.Mesh(glassGeo, visorGlassMat);
  glassMesh.position.set(0, 0, 3.52);
  glassMesh.userData.noCastShadow = true;
  visorGroup.add(glassMesh);

  // ---------------------------------------------------------------------------
  // 3. Lower Armored Front Chin (Hollow Fascia, Corner Cheeks, HC-SR04 Bezels & Cyan LED Bar)
  // ---------------------------------------------------------------------------
  const chinBotY = groundClearance + 0.8; // 18.8 (Ø60) / 26.8 (Ø80)
  const chinTopY = canopyBotY + 9.5; // 65.5 (Ø60) / 78.5 (Ø80) — meets visorRing underside cleanly
  const chinH = chinTopY - chinBotY;
  const chinMidY = (chinBotY + chinTopY) / 2;

  // Front chin faceplate (Z ∈ [halfL - 2.20, halfL - 0.30], >= 0.4mm ahead of lowerPlate)
  // Twin R_actual = 8.4mm cutouts around HC-SR04 cans (R = 8.0mm)
  const chinPlateShape = makeRoundedRectShape(153.6, chinH - 0.4, 5, 5, 0, chinMidY);
  chinPlateShape.holes.push(makeCircleHole(-13, layout.hcsr04.y, 8.6));
  chinPlateShape.holes.push(makeCircleHole(13, layout.hcsr04.y, 8.6));
  const chinPlateGeo = normalizeExtrudeUVs(
    new THREE.ExtrudeGeometry(chinPlateShape, {
      depth: 1.4,
      bevelEnabled: true,
      bevelThickness: 0.25,
      bevelSize: 0.2,
      bevelSegments: 3,
    })
  );
  const chinPlateMesh = new THREE.Mesh(chinPlateGeo, charcoalMat);
  chinPlateMesh.position.set(0, 0, halfL - 1.95);
  chinGroup.add(chinPlateMesh);
  addXrayEdge(chinPlateGeo, chinPlateMesh);

  // Upper-chin visor-bridge skirt & rounded corner cheek pods strictly above lowerDeckY+0.5
  // and ahead of standoff_fl/fr (Z_max = halfL - 7.4) & upperPlate (Z_max = halfL - 6.6)
  const bridgeBotY = lowerDeckY + 0.6;
  const bridgeTopY = canopyBotY + 10.8;
  const bridgeH = bridgeTopY - bridgeBotY;
  const bridgeMidY = (bridgeBotY + bridgeTopY) / 2;
  const bridgeShape = makeRoundedRectShape(152.0, bridgeH, 5, 4, 0, bridgeMidY);
  const bridgeGeo = normalizeExtrudeUVs(
    new THREE.ExtrudeGeometry(bridgeShape, {
      depth: 4.8,
      bevelEnabled: true,
      bevelThickness: 0.3,
      bevelSize: 0.3,
      bevelSegments: 3,
    })
  );
  const bridgeMesh = new THREE.Mesh(bridgeGeo, charcoalDarkMat);
  bridgeMesh.position.set(0, 0, halfL - 5.9); // Z ∈ [halfL - 6.2, halfL - 0.8]
  chinGroup.add(bridgeMesh);

  // Corner fillers behind the rounded visor corners (between bridge top and collar bottom)
  const fillBotY = bridgeTopY - 1;
  const fillTopY = layout.oled.y - 21;
  const fillGeo = new THREE.BoxGeometry(13, fillTopY - fillBotY, 0.75);
  for (const sideSign of [-1, 1]) {
    const filler = new THREE.Mesh(fillGeo, charcoalDarkMat);
    filler.position.set(sideSign * 69, (fillBotY + fillTopY) / 2, halfL - 6.1);
    chinGroup.add(filler);
  }

  // Outer hollow side cheek armor walls (|X| ∈ [75.8, 78.0], Z ∈ [halfL - 17.5, halfL - 1.5])
  // Strictly outside lowerPlate (|X|<=75.4) & standoffs (|X|<=74.6), ahead of JGA25-370 (Z_max=halfL-18.0)
  const cheekH = canopyBotY + 10.5 - (groundClearance + 1.0);
  const cheekMidY = groundClearance + 1.0 + cheekH / 2;
  const cheekGeo = new THREE.BoxGeometry(2.2, cheekH, 16.0);
  for (const sideSign of [-1, 1]) {
    const cheekMesh = new THREE.Mesh(cheekGeo, charcoalMat);
    cheekMesh.position.set(sideSign * 76.9, cheekMidY, halfL - 9.5);
    chinGroup.add(cheekMesh);
    addXrayEdge(cheekGeo, cheekMesh);
  }

  // Lower front chin skid plate underneath lowerPlate (Y ∈ [groundClearance+0.2, groundClearance+2.8])
  // Clears hcsr04 (Y_min=22|31), lowerPlate (Y_min=42.5|55.5), motor_fl/fr (Z_max=halfL-18.0)
  const skidGeo = new THREE.BoxGeometry(151.0, 2.6, 15.2);
  const skidMesh = new THREE.Mesh(skidGeo, charcoalDarkMat);
  skidMesh.position.set(0, groundClearance + 1.5, halfL - 9.8);
  chinGroup.add(skidMesh);

  // Twin flush HC-SR04 bezel collars (R_in_actual = 8.4mm > 8.0mm cans, Z ∈ [halfL-1.2, halfL-0.1])
  for (const sx of [-13, 13]) {
    const bezelShape = new THREE.Shape();
    bezelShape.absarc(sx, layout.hcsr04.y, 10.1, 0, Math.PI * 2, false);
    bezelShape.holes.push(makeCircleHole(sx, layout.hcsr04.y, 8.6));
    const bezelGeo = normalizeExtrudeUVs(
      new THREE.ExtrudeGeometry(bezelShape, {
        depth: 0.7,
        bevelEnabled: true,
        bevelThickness: 0.2,
        bevelSize: 0.2,
        bevelSegments: 2,
      })
    );
    const bezelMesh = new THREE.Mesh(bezelGeo, gunmetalMat);
    bezelMesh.position.set(0, 0, halfL - 1.0);
    chinGroup.add(bezelMesh);
  }

  // Segmented 5-segment Glowing Cyan LED Lightbar above HC-SR04
  const ledBarY = canopyBotY - 5.8;
  const troughMesh = new THREE.Mesh(new THREE.BoxGeometry(96, 5.8, 1.6), charcoalDarkMat);
  troughMesh.position.set(0, ledBarY, halfL - 0.9);
  chinGroup.add(troughMesh);

  const ledSegGeo = new THREE.BoxGeometry(15, 3.3, 1.4);
  for (let i = -2; i <= 2; i++) {
    const seg = new THREE.Mesh(ledSegGeo, chinLedMat);
    seg.position.set(i * 18, ledBarY, halfL - 0.72);
    seg.userData.isStatusLed = true;
    chinGroup.add(seg);
  }

  // ---------------------------------------------------------------------------
  // 4. Top-Roof 6×6 Perforated Speaker Grille & Forward Recessed Emblem
  // ---------------------------------------------------------------------------
  const spkX = layout.speaker.x;
  const spkZ = layout.speaker.z; // +12

  // Acoustic dark cloth backing directly under the 6×6 grid
  const clothMesh = new THREE.Mesh(new THREE.BoxGeometry(31, 0.35, 31), acousticClothMat);
  clothMesh.position.set(spkX, roofY + 0.1, spkZ);
  grilleGroup.add(clothMesh);

  // 6×6 perforated speaker grille bezel
  const grilleSize = 35;
  const grilleShape = makeRoundedRectShape(grilleSize, grilleSize, 3.2, 3.2, 0, 0);
  const holeSide = 3.1;
  const pitch = 4.6;
  const gridOffset = ((6 - 1) * pitch) / 2; // 11.5
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      const hx = -gridOffset + c * pitch;
      const hy = -gridOffset + r * pitch;
      grilleShape.holes.push(makeRoundedRectHole(holeSide, holeSide, 0.55, 0.55, hx, hy));
    }
  }
  const grilleGeo = normalizeExtrudeUVs(
    new THREE.ExtrudeGeometry(grilleShape, {
      depth: 0.9,
      bevelEnabled: true,
      bevelThickness: 0.25,
      bevelSize: 0.25,
      bevelSegments: 2,
    })
  );
  grilleGeo.rotateX(-Math.PI / 2);
  const grilleMesh = new THREE.Mesh(grilleGeo, charcoalMat);
  grilleMesh.position.set(spkX, roofY + 0.28, spkZ);
  grilleGroup.add(grilleMesh);

  // Subtle forward circular recessed emblem/badge on flat roof
  const emblemZ = Math.min(42, halfL - 36);
  const emblemOuter = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 0.45, 24), charcoalDarkMat);
  emblemOuter.position.set(0, roofY + 0.22, emblemZ);
  grilleGroup.add(emblemOuter);

  const emblemRing = new THREE.Mesh(new THREE.RingGeometry(5.2, 6.8, 24), gunmetalMat);
  emblemRing.rotation.x = -Math.PI / 2;
  emblemRing.position.set(0, roofY + 0.48, emblemZ);
  grilleGroup.add(emblemRing);

  const emblemCore = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.5, 16), orangeMat);
  emblemCore.position.set(0, roofY + 0.3, emblemZ);
  grilleGroup.add(emblemCore);

  // ---------------------------------------------------------------------------
  // 5. Swept Safety-Orange Side Fender Wing Rails (railW = 164mm) & Outboard Pods
  // ---------------------------------------------------------------------------
  const railBotFrontY = is370 ? 88.5 : 68.0; // >= 7.1mm above roller outer envelope
  const railBotRearY = railBotFrontY + 6.5;
  const railTopFrontY = railBotFrontY + 13.5;
  const railTopRearY = railBotRearY + 18.0;
  const railZFront = halfL - 16.5;
  const railZRear = -halfL + 2.5;

  const railShape = new THREE.Shape();
  railShape.moveTo(railZRear, railBotRearY);
  railShape.lineTo(railZFront, railBotFrontY);
  railShape.lineTo(railZFront - 3, railTopFrontY);
  railShape.lineTo(railZRear + 2, railTopRearY);
  railShape.closePath();

  const railGeo = normalizeExtrudeUVs(
    new THREE.ExtrudeGeometry(railShape, {
      depth: 2.8,
      bevelEnabled: true,
      bevelThickness: 0.6,
      bevelSize: 0.6,
      bevelSegments: 3,
    })
  );
  // Rotate so shape's X (+Z in world) maps to +Z, Y stays Y, extrude depth maps to X
  railGeo.rotateY(-Math.PI / 2);

  for (const sideSign of [-1, 1]) {
    const railMesh = new THREE.Mesh(railGeo, orangeMat);
    // After rotateY(-PI/2), extrude [0..2.8] + bevel [-0.6..+0.6] spans X ∈ [-3.4, +0.6]
    // Place inner edge at |X| = 78 and outer edge at |X| = 82 (railW = 164)
    railMesh.position.x = sideSign > 0 ? halfW + 3.4 : -halfW - 0.6;
    if (sideSign < 0) {
      leftRailGroup.add(railMesh);
    } else {
      rightRailGroup.add(railMesh);
    }
  }

  // Mid-flank contrasting white/orange side-skirt armor pods (between front & rear wheels)
  const podZHalf = Math.max(6.5, wb - wheelR - 7.5);
  const podLen = podZHalf * 2;
  const podBotY = groundClearance + 4;
  const podTopY = wheelDia - 8;
  const podH = podTopY - podBotY;
  const podMidY = (podBotY + podTopY) / 2;
  const podOutX = 104;
  const podDepthX = podOutX - halfW; // 26mm outboard (inside totalW/2 = 115 / 123)

  const podShape = makeRoundedRectShape(podLen - 1.6, podH - 1.6, 5, 5, 0, 0);
  const podGeo = normalizeExtrudeUVs(
    new THREE.ExtrudeGeometry(podShape, {
      depth: podDepthX - 1.6,
      bevelEnabled: true,
      bevelThickness: 0.8,
      bevelSize: 0.8,
      bevelSegments: 4,
    })
  );
  podGeo.rotateY(-Math.PI / 2);

  const podAccentShape = makeRoundedRectShape(Math.max(8, podLen * 0.64), Math.max(8, podH * 0.44), 3, 3, 0, 0);
  const podAccentGeo = normalizeExtrudeUVs(
    new THREE.ExtrudeGeometry(podAccentShape, {
      depth: 1.2,
      bevelEnabled: true,
      bevelThickness: 0.25,
      bevelSize: 0.25,
      bevelSegments: 2,
    })
  );
  podAccentGeo.rotateY(-Math.PI / 2);

  for (const sideSign of [-1, 1]) {
    const targetSideGroup = sideSign < 0 ? sidePodsLeft : sidePodsRight;
    const podMesh = new THREE.Mesh(podGeo, podWhiteMat);
    podMesh.position.set(sideSign > 0 ? podOutX - 0.8 : -halfW - 0.8, podMidY, 0);
    targetSideGroup.add(podMesh);

    const accentMesh = new THREE.Mesh(podAccentGeo, orangeMat);
    accentMesh.position.set(sideSign > 0 ? podOutX + 0.6 : -podOutX + 0.6, podMidY, 0);
    targetSideGroup.add(accentMesh);
  }

  // Lower flank walls closing the hull between canopy and belly, with round motor-shaft/screw windows
  const flankZRear = -halfL + 3;
  const flankZFront = halfL - 17.6;
  const flankShape = new THREE.Shape();
  flankShape.moveTo(flankZRear, groundClearance + 1);
  flankShape.lineTo(flankZFront, groundClearance + 1);
  flankShape.lineTo(flankZFront, canopyBotY - 0.05);
  flankShape.lineTo(flankZRear, canopyBotY - 0.05);
  flankShape.closePath();
  const shaftHoleR = is370 ? 12.6 : 7;
  for (const zSign of [-1, 1]) flankShape.holes.push(makeCircleHole(zSign * wb, wheelR, shaftHoleR));
  const flankGeo = normalizeExtrudeUVs(new THREE.ExtrudeGeometry(flankShape, { depth: 2, bevelEnabled: false }));
  flankGeo.rotateY(-Math.PI / 2);
  for (const sideSign of [-1, 1]) {
    const flank = new THREE.Mesh(flankGeo, charcoalDarkMat);
    flank.position.x = sideSign > 0 ? halfW - 0.2 : -halfW + 2.2; // |X| ∈ [75.8, 77.8]
    (sideSign < 0 ? sidePodsLeft : sidePodsRight).add(flank);
    addXrayEdge(flankGeo, flank);
  }

  // 4× Sculpted Wheel-Arch Guard Brows above each wheel
  const archRin = wheelR + (is370 ? 8.5 : 8.0); // 38.0 (Ø60) / 48.5 (Ø80) -> >= 7.16mm above roller tip
  const archRout = archRin + 5.5;
  const archTheta = (48 * Math.PI) / 180;
  const archSpanX = totalW / 2 - halfW; // 37mm (Ø60) / 45mm (Ø80)

  const archShape = new THREE.Shape();
  const segs = 16;
  for (let i = 0; i <= segs; i++) {
    const t = -archTheta + (i / segs) * (archTheta * 2);
    const px = Math.sin(t) * archRout;
    const py = Math.cos(t) * archRout;
    if (i === 0) archShape.moveTo(px, py);
    else archShape.lineTo(px, py);
  }
  for (let i = segs; i >= 0; i--) {
    const t = -archTheta + (i / segs) * (archTheta * 2);
    const px = Math.sin(t) * archRin;
    const py = Math.cos(t) * archRin;
    archShape.lineTo(px, py);
  }
  archShape.closePath();

  const archGeo = normalizeExtrudeUVs(
    new THREE.ExtrudeGeometry(archShape, {
      depth: archSpanX - 3.8,
      bevelEnabled: true,
      bevelThickness: 0.7,
      bevelSize: 0.7,
      bevelSegments: 3,
    })
  );
  archGeo.rotateY(-Math.PI / 2);

  // Thin safety-orange lip strictly outboard of archMesh (X bands disjoint by 0.2mm -> zero Z-fighting)
  const lipShape = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const t = -archTheta + (i / segs) * (archTheta * 2);
    const px = Math.sin(t) * (archRout + 0.5);
    const py = Math.cos(t) * (archRout + 0.5);
    if (i === 0) lipShape.moveTo(px, py);
    else lipShape.lineTo(px, py);
  }
  for (let i = segs; i >= 0; i--) {
    const t = -archTheta + (i / segs) * (archTheta * 2);
    const px = Math.sin(t) * (archRout - 1.5);
    const py = Math.cos(t) * (archRout - 1.5);
    lipShape.lineTo(px, py);
  }
  lipShape.closePath();
  const archLipGeo = normalizeExtrudeUVs(
    new THREE.ExtrudeGeometry(lipShape, {
      depth: 1.7,
      bevelEnabled: true,
      bevelThickness: 0.2,
      bevelSize: 0.2,
      bevelSegments: 2,
    })
  );
  archLipGeo.rotateY(-Math.PI / 2);

  for (const sideSign of [-1, 1]) {
    const targetSideGroup = sideSign < 0 ? sidePodsLeft : sidePodsRight;
    for (const zSign of [-1, 1]) {
      const archMesh = new THREE.Mesh(archGeo, podWhiteMat);
      // archGeo local X spans [-(archSpanX - 3.1), +0.7]; world |X| ∈ [78.1, totalW/2 - 2.3]
      archMesh.position.set(sideSign > 0 ? totalW / 2 - 3.0 : -halfW - 0.8, wheelR, zSign * wb);
      targetSideGroup.add(archMesh);

      const lipMesh = new THREE.Mesh(archLipGeo, orangeMat);
      // archLipGeo local X spans [-1.9, +0.2]; world |X| ∈ [totalW/2 - 2.1, totalW/2]
      lipMesh.position.set(sideSign > 0 ? totalW / 2 - 0.2 : -totalW / 2 + 1.9, wheelR, zSign * wb);
      targetSideGroup.add(lipMesh);
    }
  }

  // ---------------------------------------------------------------------------
  // 6. Rear Service Panel (Z = -len / 2) aligned with layout cutouts
  // ---------------------------------------------------------------------------
  const rearBotY = groundClearance;
  const rearTopY = roofY - 2.9; // full height: closes the hood opening behind the electronics tray
  const rearH = rearTopY - rearBotY;
  const rearMidY = (rearBotY + rearTopY) / 2;
  const chargeCenterY = lowerDeckY + 6.5;

  const rearShape = makeRoundedRectShape(bodyW - 6.6, rearH, 15, 6, 0, rearMidY);
  // ESP32-S3 dual USB-C window (x = +26, y = midTrayY + 6.2)
  rearShape.holes.push(makeRoundedRectHole(22, 9, 2, 2, layout.s3.x, midTrayY + 6.2));
  // ESP32 WROOM-32 USB window (x = -26, y = midTrayY + 6.2)
  rearShape.holes.push(makeRoundedRectHole(14, 9, 2, 2, layout.esp32.x, midTrayY + 6.2));
  // Main power rocker switch (x = -46)
  rearShape.holes.push(makeRoundedRectHole(16.8, 16.8, 1.5, 1.5, layout.rearSwitch.x, layout.rearSwitch.y));
  // 2S BMS charge jack (x = +46, centered on 13×13mm housing at lowerDeckY + 6.5 with >=1.2mm clearance)
  rearShape.holes.push(makeRoundedRectHole(16.0, 16.0, 2.5, 2.5, layout.rearCharge.x, chargeCenterY));
  // LM2596S exhaust vent slots (x = 0)
  for (let i = 0; i < 4; i++) {
    rearShape.holes.push(makeRoundedRectHole(36, 2.2, 0.8, 0.8, 0, lowerDeckY + 5 + i * 4));
  }

  const rearPanelGeo = normalizeExtrudeUVs(
    new THREE.ExtrudeGeometry(rearShape, {
      depth: 1.6,
      bevelEnabled: true,
      bevelThickness: 0.25,
      bevelSize: 0.25,
      bevelSegments: 2,
    })
  );
  const rearPanelMesh = new THREE.Mesh(rearPanelGeo, charcoalDarkMat);
  // World Z ∈ [-halfL + 0.20, -halfL + 2.30] (>= 0.30mm clear of lowerPlate Z_min = -halfL + 2.60)
  rearPanelMesh.position.set(0, 0, -halfL + 0.45);
  rearPanel.add(rearPanelMesh);
  addXrayEdge(rearPanelGeo, rearPanelMesh);

  // Rear port bezels
  const s3BezelShape = makeRoundedRectShape(25, 12, 2.4, 2.4, layout.s3.x, midTrayY + 6.2);
  s3BezelShape.holes.push(makeRoundedRectHole(21.6, 8.6, 1.8, 1.8, layout.s3.x, midTrayY + 6.2));
  const espBezelShape = makeRoundedRectShape(17, 12, 2.4, 2.4, layout.esp32.x, midTrayY + 6.2);
  espBezelShape.holes.push(makeRoundedRectHole(13.6, 8.6, 1.8, 1.8, layout.esp32.x, midTrayY + 6.2));
  const swBezelShape = makeRoundedRectShape(19.4, 19.4, 2.2, 2.2, layout.rearSwitch.x, layout.rearSwitch.y);
  swBezelShape.holes.push(makeRoundedRectHole(16.4, 16.4, 1.5, 1.5, layout.rearSwitch.x, layout.rearSwitch.y));
  const chgBezelShape = makeRoundedRectShape(18.8, 18.8, 3.0, 3.0, layout.rearCharge.x, chargeCenterY);
  chgBezelShape.holes.push(makeRoundedRectHole(15.6, 15.6, 2.2, 2.2, layout.rearCharge.x, chargeCenterY));

  for (const [bShape, bMat] of [
    [s3BezelShape, gunmetalMat],
    [espBezelShape, gunmetalMat],
    [swBezelShape, orangeMat],
    [chgBezelShape, gunmetalMat],
  ]) {
    const bGeo = normalizeExtrudeUVs(new THREE.ExtrudeGeometry(bShape, { depth: 0.45, bevelEnabled: false }));
    const bMesh = new THREE.Mesh(bGeo, bMat);
    bMesh.position.set(0, 0, -halfL - 0.25);
    rearPanel.add(bMesh);
  }

  // Twin rear status LED indicators
  const rearLedGeo = new THREE.BoxGeometry(10, 3, 1.5);
  for (const sx of [-15, 15]) {
    const rLed = new THREE.Mesh(rearLedGeo, rearLedMat);
    rLed.position.set(sx, midTrayY + 19, -halfL - 0.1);
    rLed.userData.isStatusLed = true;
    rearPanel.add(rLed);
  }

  // ---------------------------------------------------------------------------
  // Tag every shell mesh, record immutable materialStates & meshStates
  // ---------------------------------------------------------------------------
  const { materialStates, meshStates } = registerShell(gShell);

  const cutawayHide = new Set([upperHoodGroup, grilleGroup, sidePodsRight, rightRailGroup]);

  return {
    gShell,
    shellMaterials,
    chinLedMat,
    rearLedMat,
    grilleGroup,
    visorGroup,
    sidePods,
    rearPanel,
    cutawayHide,
    xrayEdgeGroup,
    materialStates,
    meshStates,
  };
}

/**
 * Transitions shell visualization cleanly across 'solid' | 'xray' | 'cutaway' | 'skeleton'
 * without mutating geometry, idempotently restoring saved materialStates & meshStates.
 */
export function setShellMode(shellCtx, mode = 'solid') {
  if (!shellCtx || !shellCtx.gShell) return;
  const normalized = ['solid', 'xray', 'cutaway', 'skeleton'].includes(mode) ? mode : 'solid';

  const { cutawayHide, xrayEdgeGroup, materialStates, meshStates } = shellCtx;

  // 1. Restore all materials to their pristine initial state first
  for (const [mat, orig] of materialStates.entries()) {
    mat.transparent = orig.transparent;
    mat.opacity = orig.opacity;
    mat.depthWrite = orig.depthWrite;
    mat.wireframe = orig.wireframe;
    mat.side = orig.side;
    mat.needsUpdate = true;
  }

  // 2. Helper to check if a mesh belongs to any cutaway-hidden subgroup
  const isCutawayHidden = (obj) => {
    let cur = obj;
    while (cur) {
      if (cutawayHide.has(cur)) return true;
      cur = cur.parent;
    }
    return false;
  };

  if (xrayEdgeGroup) {
    xrayEdgeGroup.visible = normalized === 'xray';
  }

  if (normalized === 'xray') {
    for (const [mat, orig] of materialStates.entries()) {
      if (mat === shellCtx.chinLedMat || mat === shellCtx.rearLedMat) {
        mat.transparent = true;
        mat.opacity = 0.92;
        mat.depthWrite = true;
      } else if (orig.transparent) {
        // Smoked glass visor
        mat.transparent = true;
        mat.opacity = Math.min(orig.opacity, 0.12);
        mat.depthWrite = false;
      } else {
        mat.transparent = true;
        mat.opacity = 0.2;
        mat.depthWrite = false;
      }
      mat.needsUpdate = true;
    }
  }

  for (const [mesh, orig] of meshStates.entries()) {
    if (normalized === 'skeleton') {
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.raycast = NOOP_RAYCAST;
      mesh.userData.xrayGhost = false;
    } else if (normalized === 'xray') {
      mesh.visible = orig.visible;
      mesh.castShadow = false;
      mesh.raycast = NOOP_RAYCAST;
      mesh.userData.xrayGhost = true;
    } else if (normalized === 'cutaway') {
      const hidden = isCutawayHidden(mesh);
      mesh.visible = !hidden && orig.visible;
      mesh.castShadow = !hidden && orig.castShadow;
      mesh.raycast = hidden ? NOOP_RAYCAST : orig.raycast;
      mesh.userData.xrayGhost = false;
    } else {
      // 'solid'
      mesh.visible = orig.visible;
      mesh.castShadow = orig.castShadow;
      mesh.raycast = orig.raycast;
      mesh.userData.xrayGhost = false;
    }
  }
}
