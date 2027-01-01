import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { PARTS_INFO, buildRobotModel } from './robotBuilder.js';
import { computeMecanumWheelSpeeds } from './robotSpecs.js';
import { createProceduralTextures, setShellMode } from './shellBuilder.js';

// ---------- DOM Elements ----------
const canvasWrap = document.getElementById('canvas-wrap');
const canvas = document.getElementById('gl-canvas');
const dimLabelsEl = document.getElementById('dim-labels');
const hudDimsEl = document.getElementById('hud-dims');
const badgeModeEl = document.getElementById('badge-mode');
const badgeXboxEl = document.getElementById('badge-xbox');

const chkDims = document.getElementById('chk-dims');
const chkWires = document.getElementById('chk-wires');
const chkFollow = document.getElementById('chk-follow');
const btnReset = document.getElementById('btn-reset');
const btnEstop = document.getElementById('btn-estop');

const slExplode = document.getElementById('sl-explode');
const valExplode = document.getElementById('val-explode');
const selWheel = document.getElementById('sel-wheel');
const valWheel = document.getElementById('val-wheel');
const slLen = document.getElementById('sl-len');
const valLen = document.getElementById('val-len');

const pwmEls = {
  fl: document.getElementById('pwm-fl'),
  fr: document.getElementById('pwm-fr'),
  rl: document.getElementById('pwm-rl'),
  rr: document.getElementById('pwm-rr'),
};

const partChipsEl = document.getElementById('part-chips');
const partDetailEl = document.getElementById('part-detail');
const specsListEl = document.getElementById('specs-list');
const geminiKeyEl = document.getElementById('gemini-key');
const cmdInputEl = document.getElementById('cmd-input');
const btnSendEl = document.getElementById('btn-send');

// ---------- Three.js Studio Setup ----------
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090f1d);
scene.fog = new THREE.Fog(0x090f1d, 900, 2400);

const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.58;

const camera = new THREE.PerspectiveCamera(40, 16 / 10, 1, 4000);
camera.position.set(275, 205, 315);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.minDistance = 120;
controls.maxDistance = 1100;
controls.target.set(0, 42, 0);
controls.update();

// Studio 3-point + rim/fill lighting with texel-snapped keyLight shadow tracking
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.55);
scene.add(hemiLight);

const KEY_LIGHT_OFFSET = new THREE.Vector3(260, 420, 280);
const dShadow = 240;
const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.72);
keyLight.position.copy(KEY_LIGHT_OFFSET);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 50;
keyLight.shadow.camera.far = 1400;
keyLight.shadow.camera.left = -dShadow;
keyLight.shadow.camera.right = dShadow;
keyLight.shadow.camera.top = dShadow;
keyLight.shadow.camera.bottom = -dShadow;
keyLight.shadow.bias = -0.0004;
keyLight.shadow.normalBias = 0.6;
keyLight.shadow.radius = 2.5;
scene.add(keyLight);
scene.add(keyLight.target);

const lightBasisObj = new THREE.Object3D();
lightBasisObj.position.copy(KEY_LIGHT_OFFSET);
lightBasisObj.lookAt(0, 0, 0);
lightBasisObj.updateMatrixWorld();
const lightRight = new THREE.Vector3().setFromMatrixColumn(lightBasisObj.matrixWorld, 0).normalize();
const lightUp = new THREE.Vector3().setFromMatrixColumn(lightBasisObj.matrixWorld, 1).normalize();
const lightForward = new THREE.Vector3().setFromMatrixColumn(lightBasisObj.matrixWorld, 2).normalize();
const SHADOW_TEXEL = (dShadow * 2) / 2048;

function updateKeyLightShadow(tx, tz) {
  const rx = Math.round((tx * lightRight.x + tz * lightRight.z) / SHADOW_TEXEL) * SHADOW_TEXEL;
  const ry = Math.round((tx * lightUp.x + tz * lightUp.z) / SHADOW_TEXEL) * SHADOW_TEXEL;
  const rz = tx * lightForward.x + tz * lightForward.z;
  keyLight.target.position.set(
    rx * lightRight.x + ry * lightUp.x + rz * lightForward.x,
    rx * lightRight.y + ry * lightUp.y + rz * lightForward.y,
    rx * lightRight.z + ry * lightUp.z + rz * lightForward.z
  );
  keyLight.position.copy(keyLight.target.position).add(KEY_LIGHT_OFFSET);
  keyLight.target.updateMatrixWorld();
}
updateKeyLightShadow(0, 0);

const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.05);
rimLight.position.set(-280, 220, -240);
scene.add(rimLight);

const fillLight = new THREE.DirectionalLight(0xffedd5, 0.4);
fillLight.position.set(-220, 140, 240);
scene.add(fillLight);

// Studio floor + procedural workbench soldering mat + 100mm calibration grid
const studioTextures = createProceduralTextures();
const floorGeo = new THREE.PlaneGeometry(3200, 3200);
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x0a0f18,
  roughness: 0.88,
  metalness: 0.08,
});
const floorMesh = new THREE.Mesh(floorGeo, floorMat);
floorMesh.rotation.x = -Math.PI / 2;
floorMesh.receiveShadow = true;
scene.add(floorMesh);

if (studioTextures.deskMatMap) {
  studioTextures.deskMatMap.colorSpace = THREE.SRGBColorSpace;
  studioTextures.deskMatMap.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  const deskMatMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1600, 1200),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: studioTextures.deskMatMap,
      roughness: 0.84,
      metalness: 0.06,
    })
  );
  deskMatMesh.rotation.x = -Math.PI / 2;
  deskMatMesh.position.y = 0.08;
  deskMatMesh.receiveShadow = true;
  scene.add(deskMatMesh);
}

const grid = new THREE.GridHelper(2400, 24, 0x1e3a5f, 0x142238); // 2400mm / 24 = 100mm/cell
grid.position.y = 0.2;
grid.material.transparent = true;
grid.material.opacity = 0.26;
scene.add(grid);

// Subtle yaw-synced radial contact shadow under chassis
function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.36)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const contactShadowGroup = new THREE.Group();
const contactShadowMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 1),
  new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  })
);
contactShadowMesh.rotation.x = -Math.PI / 2;
contactShadowMesh.position.y = 0.35;
contactShadowGroup.add(contactShadowMesh);
scene.add(contactShadowGroup);

// Optional EffectComposer + UnrealBloomPass + OutputPass with safe fallback
let composer = null;
let renderPass = null;
let bloomPass = null;
let outputPass = null;
let bloomAvailable = false;

function disposeComposer() {
  try {
    bloomPass?.dispose?.();
    outputPass?.dispose?.();
    renderPass?.dispose?.();
    composer?.dispose?.();
  } catch {
    // ignore cleanup errors
  }
  composer = null;
  renderPass = null;
  bloomPass = null;
  outputPass = null;
  bloomAvailable = false;
}

function initComposer(w, h) {
  disposeComposer();
  try {
    const safeW = Math.max(1, w);
    const safeH = Math.max(1, h);
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(safeW, safeH);
    renderPass = new RenderPass(scene, camera);
    bloomPass = new UnrealBloomPass(new THREE.Vector2(safeW, safeH), 0.28, 0.32, 1.18);
    outputPass = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);
    bloomAvailable = true;
  } catch (err) {
    console.warn('EffectComposer init failed, falling back to direct renderer:', err);
    disposeComposer();
  }
}

// Path trail line on floor
const MAX_TRAIL = 240;
const trailPoints = [];
const trailGeo = new THREE.BufferGeometry();
const trailPositions = new Float32Array(MAX_TRAIL * 3);
trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
trailGeo.setDrawRange(0, 0);
const trailMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 });
const trailLine = new THREE.Line(trailGeo, trailMat);
scene.add(trailLine);

// ---------- App & Robot State ----------
const state = {
  len: 220,
  width: 156,
  wheelDia: 60,
  explode: 0,
  shellMode: 'solid',
  qualityMode: 'high',
  selectedPart: 's3',
  x: 0,
  z: 0,
  yaw: 0,
  touchMove: { vy: 0, vx: 0, w: 0 },
  keys: new Set(),
  aiTask: null, // { vy, vx, w, until, label }
  oledMood: 'happy',
  oledText: 'XIAOZHI READY',
  ledMode: 'ready',
  lastTrailX: 0,
  lastTrailZ: 0,
  lastActivityAt: performance.now(),
  lastOledAnimAt: 0,
  nextBlinkAt: performance.now() + 3000,
  blinkUntil: 0,
  fps: 60,
};

let robot = null;
let dimGroup = null;
let dimAnchors = [];
let dimTags = [];
const originalEmissive = new WeakMap();
let lastWheelSpeeds = { fl: 0, fr: 0, rl: 0, rr: 0 };

function updateDebugSnapshot() {
  if (!robot) return;
  window.__ROBOT_STUDIO_DEBUG__ = {
    dims: robot.dims,
    validation: robot.validation,
    shellMode: state.shellMode,
    qualityMode: state.qualityMode,
    selectedPart: state.selectedPart,
    wheelSpeeds: { ...lastWheelSpeeds },
    pose: { x: +state.x.toFixed(2), z: +state.z.toFixed(2), yaw: +state.yaw.toFixed(4) },
    oledMood: state.oledMood,
    oledText: state.oledText,
    renderer: {
      shadowMapType: renderer.shadowMap.type,
      bloomActive: state.qualityMode === 'high' && bloomAvailable,
      fps: state.fps,
    },
  };
}

// ---------- Build / Rebuild Robot ----------
function enableShadowsAndStoreEmissive(root) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = !obj.userData?.noCastShadow;
      obj.receiveShadow = true;
      if (obj.material && !Array.isArray(obj.material) && obj.material.emissive) {
        if (!originalEmissive.has(obj.material)) {
          originalEmissive.set(obj.material, {
            color: obj.material.emissive.clone(),
            intensity: obj.material.emissiveIntensity ?? 1,
          });
        }
      }
    }
  });
}

function createDimSegment(p1, p2, color) {
  const geo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(...p1),
    new THREE.Vector3(...p2),
  ]);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 });
  return new THREE.Line(geo, mat);
}

function rebuildDimGuides() {
  if (dimGroup) {
    robot.root.remove(dimGroup);
  }
  dimLabelsEl.innerHTML = '';
  dimAnchors = [];
  dimTags = [];

  if (!robot) return;
  const { len, totalW, totalH, clearance } = robot.dims;
  const expOffset = state.explode * 2.25;
  const hTotal = Math.round(totalH + expOffset);

  dimGroup = new THREE.Group();
  const halfL = len / 2;
  const halfW = totalW / 2;

  // Length guide along +X side (yellow)
  const lx = halfW + 22;
  dimGroup.add(createDimSegment([lx, 2, -halfL], [lx, 2, halfL], 0xfacc15));
  dimGroup.add(createDimSegment([lx - 7, 2, -halfL], [lx + 7, 2, -halfL], 0xfacc15));
  dimGroup.add(createDimSegment([lx - 7, 2, halfL], [lx + 7, 2, halfL], 0xfacc15));

  // Total track width guide in front +Z (cyan)
  const wz = halfL + 24;
  dimGroup.add(createDimSegment([-halfW, 2, wz], [halfW, 2, wz], 0x38bdf8));
  dimGroup.add(createDimSegment([-halfW, 2, wz - 7], [-halfW, 2, wz + 7], 0x38bdf8));
  dimGroup.add(createDimSegment([halfW, 2, wz - 7], [halfW, 2, wz + 7], 0x38bdf8));

  // Height guide at rear-left (green)
  const hx = -halfW - 18;
  const hz = -halfL;
  dimGroup.add(createDimSegment([hx, 0, hz], [hx, hTotal, hz], 0x4ade80));
  dimGroup.add(createDimSegment([hx - 6, 0, hz], [hx + 6, 0, hz], 0x4ade80));
  dimGroup.add(createDimSegment([hx - 6, hTotal, hz], [hx + 6, hTotal, hz], 0x4ade80));

  robot.root.add(dimGroup);
  dimGroup.visible = chkDims.checked;

  const specs = [
    { pos: new THREE.Vector3(lx + 10, 6, 0), text: `Dài khung: ${len} mm`, color: '#facc15' },
    { pos: new THREE.Vector3(0, 6, wz + 12), text: `Phủ bánh: ${totalW} mm`, color: '#38bdf8' },
    { pos: new THREE.Vector3(hx, hTotal + 16, hz), text: `Cao: ${hTotal} mm (Gầm ${clearance}mm)`, color: '#4ade80' },
  ];

  for (const s of specs) {
    const tag = document.createElement('div');
    tag.className = 'dim-tag';
    tag.style.color = s.color;
    tag.textContent = s.text;
    dimLabelsEl.appendChild(tag);
    dimAnchors.push(s.pos);
    dimTags.push(tag);
  }
}

function rebuildRobot() {
  if (robot) {
    scene.remove(robot.root);
  }
  robot = buildRobotModel({
    len: state.len,
    width: state.width,
    wheelDia: state.wheelDia,
  });
  enableShadowsAndStoreEmissive(robot.root);
  robot.root.position.set(state.x, 0, state.z);
  robot.root.rotation.y = state.yaw;
  robot.gWires.visible = chkWires.checked;
  if (robot.shellCtx) {
    setShellMode(robot.shellCtx, state.shellMode);
  }
  contactShadowMesh.scale.set(robot.dims.totalW * 1.12, robot.dims.len * 1.14, 1);
  contactShadowGroup.position.set(state.x, 0, state.z);
  contactShadowGroup.rotation.y = state.yaw;

  applyExplode();
  robot.updateOLED(state.oledMood, state.oledText, false, performance.now() * 0.001);
  robot.updateStatusLEDs?.(state.ledMode);
  scene.add(robot.root);

  rebuildDimGuides();
  applyPartHighlight();
  updateDimsHUD();
  updateDebugSnapshot();
}

function applyExplode() {
  if (!robot) return;
  const e = state.explode;
  robot.gDeck1.position.y = e * 0.28;
  robot.gDeck2.position.y = e * 0.68;
  if (robot.gShell) robot.gShell.position.y = e * 1.42;
  robot.gHead.position.y = e * 2.25;
  // Hide curved wires if heavily exploded so layers look clean
  robot.gWires.visible = chkWires.checked && e < 12;
}

function updateDimsHUD() {
  if (!robot) return;
  const d = robot.dims;
  hudDimsEl.textContent =
    `Khung: ${d.len}×${d.width}mm | Phủ bánh: ${d.len}×${d.totalW}mm | Cao: ${d.totalH}mm | Gầm: ${d.clearance}mm | Lưới: 100mm`;

  specsListEl.innerHTML = `
    <div><strong>Khung mica 2 tầng:</strong> ${d.len} × ${d.width} × 3 mm (trụ đồng 35mm)</div>
    <div><strong>Phủ ngoài 4 bánh:</strong> ${d.len} × ${d.totalW} mm (Trục cơ sở ${d.wheelbase} mm)</div>
    <div><strong>Chiều cao tổng thể:</strong> ${d.totalH} mm (Khoảng sáng gầm ${d.clearance} mm)</div>
    <div><strong>Kiến trúc 2 não:</strong> ESP32 (Xbox BLE + 4 PWM) ↔ UART ↔ ESP32-S3 (Xiaozhi ↔ NAS DS224+)</div>
    <div><strong>Nguồn 2S 18650:</strong> 7.4V 3000mAh → Buck LM2596 5V 3A → Mạch &amp; TB6612FNG</div>
  `;
}

// ---------- Part Inspector & Highlight ----------
function renderPartChips() {
  partChipsEl.innerHTML = '';
  for (const p of PARTS_INFO) {
    const btn = document.createElement('button');
    btn.className = 'chip-btn';
    btn.dataset.part = p.id;
    btn.textContent = p.name.split('(')[0].trim();
    btn.addEventListener('click', () => selectPart(p.id));
    partChipsEl.appendChild(btn);
  }
}

function applyPartHighlight() {
  if (!robot) return;
  robot.root.traverse((obj) => {
    if (!obj.isMesh || !obj.material || Array.isArray(obj.material) || !obj.material.emissive) return;
    if (obj.userData?.isStatusLed) return;
    const orig = originalEmissive.get(obj.material);
    if (!orig) return;
    if (obj.userData.partId === state.selectedPart) {
      obj.material.emissive.setHex(0x38bdf8);
      obj.material.emissiveIntensity = 0.42;
    } else {
      obj.material.emissive.copy(orig.color);
      obj.material.emissiveIntensity = orig.intensity;
    }
  });
}

function selectPart(id) {
  state.selectedPart = id;
  const info = PARTS_INFO.find((p) => p.id === id) || PARTS_INFO[0];
  for (const btn of partChipsEl.querySelectorAll('.chip-btn')) {
    btn.classList.toggle('active', btn.dataset.part === info.id);
    if (btn.dataset.part === info.id) {
      btn.style.borderColor = info.color;
      btn.style.background = 'rgba(56, 189, 248, 0.16)';
    } else {
      btn.style.borderColor = '';
      btn.style.background = '';
    }
  }
  partDetailEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
      <strong style="color:${info.color};font-size:13px;">${info.name}</strong>
      <span class="tag">${info.layer}</span>
    </div>
    <div><strong>Kích thước thật:</strong> <code style="color:#facc15">${info.dims}</code></div>
    <div style="color:#cbd5e1">${info.desc}</div>
  `;
  applyPartHighlight();
  updateDebugSnapshot();
}

// Raycast click on 3D mesh (skip if user dragged to orbit)
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let downPos = null;

function isHierarchyVisible(obj) {
  let cur = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

canvas.addEventListener('pointerdown', (e) => {
  downPos = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointerup', (e) => {
  if (!downPos || !robot) return;
  const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
  downPos = null;
  if (dist > 6) return;

  const rect = canvas.getBoundingClientRect();
  pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(robot.root.children, true);
  const hit = hits.find(
    (h) => h.object.userData?.partId && isHierarchyVisible(h.object) && !h.object.userData?.xrayGhost
  );
  if (hit) {
    selectPart(hit.object.userData.partId);
  }
});

// ---------- Camera Presets ----------
function setCameraPreset(preset) {
  document.querySelectorAll('[data-cam]').forEach((b) => {
    b.classList.toggle('active', b.dataset.cam === preset);
  });
  const cx = state.x;
  const cz = state.z;
  controls.target.set(cx, 42, cz);

  if (preset === 'iso') {
    camera.position.set(cx + 275, 205, cz + 315);
  } else if (preset === 'top') {
    camera.position.set(cx, 450, cz + 1);
    controls.target.set(cx, 0, cz);
  } else if (preset === 'side') {
    camera.position.set(cx + 350, 88, cz);
  } else if (preset === 'front') {
    camera.position.set(cx, 96, cz + 340);
  }
  controls.update();
}

document.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => setCameraPreset(btn.dataset.cam));
});

// ---------- Controls & Inputs ----------
chkDims.addEventListener('change', () => {
  if (dimGroup) dimGroup.visible = chkDims.checked;
  dimLabelsEl.style.display = chkDims.checked ? 'block' : 'none';
});

chkWires.addEventListener('change', () => {
  applyExplode();
});

slExplode.addEventListener('input', () => {
  state.explode = Number(slExplode.value);
  valExplode.textContent = `${state.explode} mm`;
  applyExplode();
  rebuildDimGuides();
});

selWheel.addEventListener('change', () => {
  state.wheelDia = Number(selWheel.value);
  valWheel.textContent = `${state.wheelDia} mm`;
  rebuildRobot();
});

slLen.addEventListener('input', () => {
  state.len = Number(slLen.value);
  valLen.textContent = `${state.len} mm`;
  rebuildRobot();
});

function emergencyStop() {
  state.touchMove = { vy: 0, vx: 0, w: 0 };
  state.aiTask = null;
  state.keys.clear();
  state.oledMood = 'alert';
  state.oledText = 'E-STOP';
  state.ledMode = 'estop';
  state.lastActivityAt = performance.now();
  if (robot) {
    robot.updateOLED('alert', 'E-STOP ACTIVE', false);
    robot.updateStatusLEDs?.('estop');
  }
  badgeModeEl.textContent = 'CHẾ ĐỘ: DỪNG KHẨN CẤP';
  updateDebugSnapshot();
}

btnEstop.addEventListener('click', emergencyStop);

btnReset.addEventListener('click', () => {
  const dx = -state.x;
  const dz = -state.z;
  state.x = 0;
  state.z = 0;
  state.yaw = 0;
  state.aiTask = null;
  state.oledMood = 'happy';
  state.oledText = 'XIAOZHI READY';
  state.ledMode = 'ready';
  state.lastActivityAt = performance.now();
  trailPoints.length = 0;
  trailGeo.setDrawRange(0, 0);
  updateKeyLightShadow(0, 0);
  contactShadowGroup.position.set(0, 0, 0);
  contactShadowGroup.rotation.y = 0;
  if (robot) {
    robot.root.position.set(0, 0, 0);
    robot.root.rotation.y = 0;
    robot.updateOLED('happy', 'XIAOZHI READY', false);
    robot.updateStatusLEDs?.('ready');
  }
  if (chkFollow.checked) {
    camera.position.x += dx;
    camera.position.z += dz;
    controls.target.x += dx;
    controls.target.z += dz;
    controls.update();
  }
  badgeModeEl.textContent = 'CHẾ ĐỘ: VỀ GỐC (0,0)';
  updateDebugSnapshot();
});

// Touch D-Pad & Rotate buttons
document.querySelectorAll('[data-move]').forEach((btn) => {
  const [vy, vx, w] = btn.dataset.move.split(',').map(Number);
  const start = (e) => {
    e.preventDefault();
    state.aiTask = null;
    state.touchMove = { vy, vx, w };
    btn.classList.add('active');
  };
  const end = () => {
    state.touchMove = { vy: 0, vx: 0, w: 0 };
    btn.classList.remove('active');
  };
  btn.addEventListener('pointerdown', start);
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointerleave', end);
  btn.addEventListener('pointercancel', end);
});

// Keyboard WASD / Arrows / Q-E / Space
window.addEventListener('keydown', (e) => {
  if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
  const k = e.key.toLowerCase();
  if (['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
    state.aiTask = null;
    state.keys.add(k);
  } else if (k === ' ') {
    e.preventDefault();
    emergencyStop();
  }
});

window.addEventListener('keyup', (e) => {
  state.keys.delete(e.key.toLowerCase());
});

// ---------- AI / Xiaozhi Command Engine ----------
function parseLocalCommand(raw) {
  const s = raw.toLowerCase().trim();
  const secMatch = s.match(/(\d+(?:\.\d+)?)\s*(?:giây|s\b)/);
  const durMs = (secMatch ? Math.min(8, Math.max(0.5, parseFloat(secMatch[1]))) : 2) * 1000;

  if (s.includes('dừng') || s.includes('stop')) {
    return { action: 'stop', label: 'STOP', mood: 'alert' };
  }
  if (s.includes('ngủ') || s.includes('sleep') || s.includes('zzz')) {
    return { action: 'mood', label: 'NGHỈ NGƠI', mood: 'sleep' };
  }
  if (s.includes('vui') || s.includes('happy') || s.includes('cười')) {
    return { action: 'mood', label: 'XIAOZHI HAPPY', mood: 'happy' };
  }
  const mathMatch = s.match(/(\d+(?:\.\d+)?)\s*([+\-*/x])\s*(\d+(?:\.\d+)?)/);
  if (mathMatch) {
    const a = parseFloat(mathMatch[1]);
    const op = mathMatch[2];
    const b = parseFloat(mathMatch[3]);
    let res = 0;
    if (op === '+') res = a + b;
    else if (op === '-') res = a - b;
    else if (op === '*' || op === 'x') res = a * b;
    else if (op === '/') res = b !== 0 ? +(a / b).toFixed(2) : 'ERR';
    return { action: 'mood', label: `${a}${op}${b}=${res}`, mood: 'happy' };
  }
  if (s.includes('chéo') && s.includes('trái') && (s.includes('lên') || s.includes('tiến'))) {
    return { vy: 0.85, vx: -0.85, w: 0, durMs, label: 'DIAG FL', mood: 'happy' };
  }
  if (s.includes('chéo') && s.includes('phải') && (s.includes('lên') || s.includes('tiến'))) {
    return { vy: 0.85, vx: 0.85, w: 0, durMs, label: 'DIAG FR', mood: 'happy' };
  }
  if (s.includes('trượt') && s.includes('phải')) {
    return { vy: 0, vx: 1, w: 0, durMs, label: 'STRAFE RIGHT', mood: 'happy' };
  }
  if (s.includes('trượt') && s.includes('trái')) {
    return { vy: 0, vx: -1, w: 0, durMs, label: 'STRAFE LEFT', mood: 'happy' };
  }
  if (s.includes('xoay')) {
    const dir = s.includes('trái') ? -1 : 1;
    return { vy: 0, vx: 0, w: dir, durMs, label: 'SPIN 360', mood: 'happy' };
  }
  if (s.includes('tiến') || s.includes('lên') || s.includes('tới')) {
    return { vy: 1, vx: 0, w: 0, durMs, label: 'FORWARD', mood: 'happy' };
  }
  if (s.includes('lùi') || s.includes('xuống')) {
    return { vy: -1, vx: 0, w: 0, durMs, label: 'REVERSE', mood: 'idle' };
  }
  return { action: 'mood', label: raw.slice(0, 16).toUpperCase(), mood: 'idle' };
}

async function runAICommand(text) {
  const clean = text.trim();
  if (!clean) return;
  const apiKey = geminiKeyEl.value.trim();

  if (apiKey) {
    badgeModeEl.textContent = 'CHẾ ĐỘ: XIAOZHI AI ĐANG XỬ LÝ...';
    try {
      const prompt =
        `Return ONLY compact JSON for a 4WD Mecanum robot: {"vy":number(-1..1),"vx":number(-1..1),"w":number(-1..1),"durMs":number(500..5000),"label":string(max 14 chars),"mood":"happy"|"idle"|"alert"}. User command: "${clean}"`;
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        }
      );
      const data = await resp.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        applyParsedAICommand(parsed);
        return;
      }
    } catch {
      // Fallback gracefully to offline parser
    }
  }
  applyParsedAICommand(parseLocalCommand(clean));
}

function applyParsedAICommand(cmd) {
  if (cmd.action === 'stop') {
    emergencyStop();
    return;
  }
  state.lastActivityAt = performance.now();
  state.oledMood = cmd.mood || 'happy';
  state.oledText = cmd.label || 'AI ACTIVE';
  state.ledMode = state.oledMood === 'alert' ? 'alert' : state.oledMood === 'sleep' ? 'sleep' : 'active';
  if (robot) {
    robot.updateOLED(state.oledMood, state.oledText, false, performance.now() * 0.001);
    robot.updateStatusLEDs?.(state.ledMode);
  }

  if (cmd.action === 'mood') {
    state.aiTask = null;
    badgeModeEl.textContent = `XIAOZHI: ${state.oledText}`;
    updateDebugSnapshot();
    return;
  }
  state.aiTask = {
    vy: Math.max(-1, Math.min(1, Number(cmd.vy) || 0)),
    vx: Math.max(-1, Math.min(1, Number(cmd.vx) || 0)),
    w: Math.max(-1, Math.min(1, Number(cmd.w) || 0)),
    until: performance.now() + (Number(cmd.durMs) || 2000),
    label: state.oledText,
  };
  badgeModeEl.textContent = `AI LỆNH: ${state.oledText}`;
  updateDebugSnapshot();
}

btnSendEl.addEventListener('click', () => runAICommand(cmdInputEl.value));
cmdInputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') runAICommand(cmdInputEl.value);
});
document.querySelectorAll('[data-cmd]').forEach((btn) => {
  btn.addEventListener('click', () => {
    cmdInputEl.value = btn.dataset.cmd;
    runAICommand(btn.dataset.cmd);
  });
});

// ---------- Gamepad (Xbox BLE Priority 1) ----------
function readGamepad() {
  if (!navigator.getGamepads) return null;
  const pads = navigator.getGamepads();
  const gp = Array.from(pads || []).find((p) => p && p.connected);
  if (!gp) {
    badgeXboxEl.textContent = 'Xbox: Chưa kết nối';
    badgeXboxEl.classList.add('muted');
    return null;
  }
  badgeXboxEl.textContent = `Xbox: ${gp.id.slice(0, 18)}`;
  badgeXboxEl.classList.remove('muted');

  if (gp.buttons[1]?.pressed) {
    emergencyStop();
    return { vy: 0, vx: 0, w: 0, active: false };
  }
  const dead = (v) => (Math.abs(v) < 0.14 ? 0 : v);
  const vx = dead(gp.axes[0] || 0);
  const vy = dead(-(gp.axes[1] || 0));
  const w = dead(gp.axes[2] || 0);
  const active = vx !== 0 || vy !== 0 || w !== 0;
  return { vy, vx, w, active };
}

// ---------- Resize & Animation Loop ----------
function resizeRenderer() {
  const w = Math.max(1, canvasWrap.clientWidth || 800);
  const h = Math.max(1, canvasWrap.clientHeight || 460);
  const dpr = state.qualityMode === 'eco' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();

  if (state.qualityMode === 'high') {
    if (!composer) {
      initComposer(w, h);
    } else {
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
    }
  }
}

const resizeObserver = new ResizeObserver(resizeRenderer);
resizeObserver.observe(canvasWrap);

function projectDimLabels() {
  if (!robot || !chkDims.checked) return;
  const w = canvasWrap.clientWidth;
  const h = canvasWrap.clientHeight;
  const worldVec = new THREE.Vector3();

  for (let i = 0; i < dimAnchors.length; i++) {
    worldVec.copy(dimAnchors[i]).applyMatrix4(robot.root.matrixWorld);
    worldVec.project(camera);
    const tag = dimTags[i];
    if (worldVec.z > 1) {
      tag.style.display = 'none';
      continue;
    }
    const sx = (worldVec.x * 0.5 + 0.5) * w;
    const sy = (-worldVec.y * 0.5 + 0.5) * h;
    tag.style.display = 'block';
    tag.style.left = `${sx}px`;
    tag.style.top = `${sy}px`;
  }
}

let lastTime = performance.now();
let fpsFrames = 0;
let fpsWindowStart = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  fpsFrames++;
  if (now - fpsWindowStart >= 300) {
    state.fps = Math.max(1, Math.round((fpsFrames * 1000) / (now - fpsWindowStart)));
    fpsFrames = 0;
    fpsWindowStart = now;
  }

  // 1. Resolve input priority: Xbox > Touch/Keyboard > AI Task
  let vy = 0;
  let vx = 0;
  let w = 0;
  let modeLabel = null;
  let usingXbox = false;

  const gp = readGamepad();
  if (gp && gp.active) {
    vy = gp.vy;
    vx = gp.vx;
    w = gp.w;
    state.aiTask = null;
    usingXbox = true;
    modeLabel = 'CHẾ ĐỘ: XBOX PRIORITY 1';
  } else {
    if (state.keys.has('w') || state.keys.has('arrowup')) vy += 1;
    if (state.keys.has('s') || state.keys.has('arrowdown')) vy -= 1;
    if (state.keys.has('d') || state.keys.has('arrowright')) vx += 1;
    if (state.keys.has('a') || state.keys.has('arrowleft')) vx -= 1;
    if (state.keys.has('q')) w -= 1;
    if (state.keys.has('e')) w += 1;

    if (state.touchMove.vy || state.touchMove.vx || state.touchMove.w) {
      vy = state.touchMove.vy;
      vx = state.touchMove.vx;
      w = state.touchMove.w;
    }

    if (vy !== 0 || vx !== 0 || w !== 0) {
      modeLabel = 'CHẾ ĐỘ: ĐIỀU KHIỂN TRỰC TIẾP';
    } else if (state.aiTask) {
      if (now < state.aiTask.until) {
        vy = state.aiTask.vy;
        vx = state.aiTask.vx;
        w = state.aiTask.w;
        modeLabel = `AI LỆNH: ${state.aiTask.label}`;
      } else {
        state.aiTask = null;
        modeLabel = 'CHẾ ĐỘ: SẴN SÀNG';
      }
    }
  }
  if (modeLabel) badgeModeEl.textContent = modeLabel;

  const isMoving = vy !== 0 || vx !== 0 || w !== 0;
  if (isMoving) {
    state.lastActivityAt = now;
    if (state.oledMood === 'sleep' || state.oledMood === 'alert') {
      state.oledMood = 'happy';
      state.oledText = 'XIAOZHI READY';
      robot?.updateOLED(state.oledMood, state.oledText, false, now * 0.001);
    }
  }

  // 2. Mecanum inverse kinematics + normalize to [-1, 1]
  const speeds = computeMecanumWheelSpeeds(vx, vy, w);
  lastWheelSpeeds = speeds;
  const { fl, fr, rl, rr } = speeds;

  pwmEls.fl.textContent = `${Math.round(fl * 255)} PWM`;
  pwmEls.fr.textContent = `${Math.round(fr * 255)} PWM`;
  pwmEls.rl.textContent = `${Math.round(rl * 255)} PWM`;
  pwmEls.rr.textContent = `${Math.round(rr * 255)} PWM`;

  // 3. Integrate 3D chassis pose & spin Mecanum wheels
  if (robot) {
    const moveSpeed = state.wheelDia === 80 ? 210 : 165; // mm/s
    const rotSpeed = 1.85; // rad/s

    const worldVx = vx * Math.cos(state.yaw) + vy * Math.sin(state.yaw);
    const worldVz = -vx * Math.sin(state.yaw) + vy * Math.cos(state.yaw);

    const dx = worldVx * moveSpeed * dt;
    const dz = worldVz * moveSpeed * dt;
    state.x = Math.max(-1050, Math.min(1050, state.x + dx));
    state.z = Math.max(-1050, Math.min(1050, state.z + dz));
    state.yaw += w * rotSpeed * dt;

    robot.root.position.set(state.x, 0, state.z);
    robot.root.rotation.y = state.yaw;
    contactShadowGroup.position.set(state.x, 0, state.z);
    contactShadowGroup.rotation.y = state.yaw;
    if (dx !== 0 || dz !== 0) {
      updateKeyLightShadow(state.x, state.z);
    }

    const wheelAngSpeed = (moveSpeed / (state.wheelDia / 2)) * dt;
    robot.wheels.fl.rotation.x += fl * wheelAngSpeed;
    robot.wheels.fr.rotation.x += fr * wheelAngSpeed;
    robot.wheels.rl.rotation.x += rl * wheelAngSpeed;
    robot.wheels.rr.rotation.x += rr * wheelAngSpeed;

    if (chkFollow.checked && (dx !== 0 || dz !== 0)) {
      camera.position.x += dx;
      camera.position.z += dz;
      controls.target.x += dx;
      controls.target.z += dz;
    }

    // Trail update every 12mm
    if (Math.hypot(state.x - state.lastTrailX, state.z - state.lastTrailZ) > 12) {
      state.lastTrailX = state.x;
      state.lastTrailZ = state.z;
      trailPoints.push(state.x, 1.2, state.z);
      if (trailPoints.length > MAX_TRAIL * 3) {
        trailPoints.splice(0, 3);
      }
      trailPositions.set(trailPoints);
      trailGeo.attributes.position.needsUpdate = true;
      trailGeo.setDrawRange(0, trailPoints.length / 3);
    }

    // Auto-transition to sleeping Zzz... OLED after > 8000ms inactivity
    if (!isMoving && !state.aiTask && state.oledMood !== 'alert' && state.oledMood !== 'sleep') {
      if (now - state.lastActivityAt > 8000) {
        state.oledMood = 'sleep';
        state.oledText = '';
        state.lastOledAnimAt = 0;
      }
    }

    // Sync status LEDs (chin cyan bar & rear status LEDs)
    const desiredLedMode =
      state.oledMood === 'alert'
        ? 'estop'
        : usingXbox
          ? 'xbox'
          : isMoving || state.aiTask
            ? 'active'
            : state.oledMood === 'sleep'
              ? 'sleep'
              : 'ready';
    if (desiredLedMode !== state.ledMode) {
      state.ledMode = desiredLedMode;
      robot.updateStatusLEDs?.(desiredLedMode);
    }

    // Animated sleep Zzz... or natural awake eye blink
    if (state.oledMood === 'sleep') {
      if (now - state.lastOledAnimAt > 140) {
        state.lastOledAnimAt = now;
        robot.updateOLED('sleep', state.oledText, false, now * 0.001);
      }
    } else if (now > state.nextBlinkAt) {
      robot.updateOLED(state.oledMood, state.oledText, true, now * 0.001);
      state.blinkUntil = now + 130;
      state.nextBlinkAt = now + 3200 + Math.random() * 2000;
    } else if (state.blinkUntil && now > state.blinkUntil) {
      state.blinkUntil = 0;
      robot.updateOLED(state.oledMood, state.oledText, false, now * 0.001);
    }
  }

  controls.update();
  if (state.qualityMode === 'high' && bloomAvailable && composer) {
    try {
      composer.render();
    } catch (err) {
      console.warn('EffectComposer render failed, falling back to direct renderer:', err);
      disposeComposer();
      renderer.render(scene, camera);
    }
  } else {
    renderer.render(scene, camera);
  }
  projectDimLabels();
  updateDebugSnapshot();
}

// ---------- Init ----------
renderPartChips();
rebuildRobot();
selectPart('s3');
resizeRenderer();
requestAnimationFrame(animate);
