import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { PARTS_INFO, buildRobotModel } from './robotBuilder.js';
import { buildCompactRobot, COMPACT_PARTS_INFO } from './compactBuilder.js';
import { computeMecanumWheelSpeeds } from './robotSpecs.js';
import { AREAS, M, VIEWS, createEnvironment, timeLabel } from './environment.js';
import { stackLabel } from './labelStack.js';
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

const btnFocus = document.getElementById('btn-focus-part');
const btnFull = document.getElementById('btn-full');
const selShellMode = document.getElementById('sel-shell-mode');
const selQuality = document.getElementById('sel-quality');
const joystickEl = document.getElementById('touch-joystick');
const knobEl = document.getElementById('joystick-knob');

const scenePanelEl = document.getElementById('scene-panel');
const slTime = document.getElementById('sl-time');
const timeTextEl = document.getElementById('time-text');
const btnTraffic = document.getElementById('btn-traffic');
const btnNotes = document.getElementById('btn-notes');
const btnFast = document.getElementById('btn-fast');
const btnHideUi = document.getElementById('btn-hide-ui');
const areaLabelsEl = document.getElementById('area-labels');
const viewChipsEl = document.getElementById('view-chips');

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
const specsLayoutEl = document.getElementById('specs-layout');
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
controls.minDistance = 70;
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
const lightOffset = KEY_LIGHT_OFFSET.clone();
const lightRight = new THREE.Vector3();
const lightUp = new THREE.Vector3();
const lightForward = new THREE.Vector3();
let shadowTexel = (dShadow * 2) / 2048;
let shadowHalf = dShadow;

function setKeyLightOffset(offset) {
  lightOffset.copy(offset);
  lightBasisObj.position.copy(offset);
  lightBasisObj.lookAt(0, 0, 0);
  lightBasisObj.updateMatrixWorld();
  lightBasisObj.matrixWorld.extractBasis(lightRight, lightUp, lightForward);
}
setKeyLightOffset(KEY_LIGHT_OFFSET);

/** Half-width of the shadowed square, in mm. Bias grows with texel size to avoid acne. */
function setShadowExtent(half, near, far) {
  shadowHalf = half;
  shadowTexel = (half * 2) / 2048;
  const cam = keyLight.shadow.camera;
  cam.left = cam.bottom = -half;
  cam.right = cam.top = half;
  cam.near = near;
  cam.far = far;
  cam.updateProjectionMatrix();
  keyLight.shadow.normalBias = Math.max(0.6, shadowTexel * 1.5);
  keyLight.shadow.bias = -0.54 / (far - near);
}

function updateKeyLightShadow(tx, tz) {
  const rx = Math.round((tx * lightRight.x + tz * lightRight.z) / shadowTexel) * shadowTexel;
  const ry = Math.round((tx * lightUp.x + tz * lightUp.z) / shadowTexel) * shadowTexel;
  const rz = tx * lightForward.x + tz * lightForward.z;
  keyLight.target.position.set(
    rx * lightRight.x + ry * lightUp.x + rz * lightForward.x,
    rx * lightRight.y + ry * lightUp.y + rz * lightForward.y,
    rx * lightRight.z + ry * lightUp.z + rz * lightForward.z
  );
  keyLight.position.copy(keyLight.target.position).add(lightOffset);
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
const studioGroup = new THREE.Group();
scene.add(studioGroup);
const floorGeo = new THREE.PlaneGeometry(3200, 3200);
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x0a0f18,
  roughness: 0.88,
  metalness: 0.08,
});
const floorMesh = new THREE.Mesh(floorGeo, floorMat);
floorMesh.rotation.x = -Math.PI / 2;
floorMesh.receiveShadow = true;
studioGroup.add(floorMesh);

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
  studioGroup.add(deskMatMesh);
}

const grid = new THREE.GridHelper(2400, 24, 0x1e3a5f, 0x142238); // 2400mm / 24 = 100mm/cell
grid.position.y = 0.2;
grid.material.transparent = true;
grid.material.opacity = 0.26;
studioGroup.add(grid);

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

/** Sunlit white walls would glow at the lab threshold, so daylight needs a much higher one. */
let daylight = 0;
function updateBloom() {
  if (bloomPass) bloomPass.threshold = 1.18 + daylight * 5;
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
    updateBloom();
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
// ?xe=48|60|80 and ?canh=lab|park choose what opens first
const query = new URLSearchParams(location.search);
const state = {
  len: 220,
  width: 156,
  wheelDia: [48, 60, 80].includes(Number(query.get('xe'))) ? Number(query.get('xe')) : 48,
  scene: 'lab',
  fast: false,
  notes: true,
  explode: 0,
  shellMode: 'solid',
  qualityMode: 'high',
  selectedPart: 'shell',
  x: 0,
  z: 0,
  yaw: 0,
  joystick: { id: null, vx: 0, vy: 0 },
  rotPointers: new Map(), // pointerId -> -1 | 1
  estopLatched: false, // stays on until every held input returns to neutral
  keys: new Set(),
  aiTask: null, // { vy, vx, w, until, label }
  oledMood: 'happy',
  oledText: 'XIAOZHI SẴN SÀNG',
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
let park = null; // industrial park, built the first time it is opened
const isCompact = () => state.wheelDia === 48;
const partsInfo = () => (isCompact() ? COMPACT_PARTS_INFO : PARTS_INFO);
let dimGroup = null;
let dimAnchors = [];
let dimTags = [];
const originalEmissive = new WeakMap();
const materialsOf = (obj) => (Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : []);
const sharedTextures = new Set(Object.values(studioTextures));

function disposeTree(root) {
  root.traverse((obj) => {
    obj.geometry?.dispose();
    for (const mat of materialsOf(obj)) {
      for (const key of ['map', 'emissiveMap']) {
        if (mat[key] && !sharedTextures.has(mat[key])) mat[key].dispose();
      }
      mat.dispose();
    }
  });
}
let lastWheelSpeeds = { fl: 0, fr: 0, rl: 0, rr: 0 };

function updateDebugSnapshot() {
  if (!robot) return;
  window.__ROBOT_STUDIO_DEBUG__ = {
    scene: state.scene,
    hour: park?.hour ?? null,
    traffic: park?.traffic ?? null,
    dims: robot.dims,
    validation: robot.validation,
    shellMode: state.shellMode,
    quality: state.qualityMode,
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
      for (const mat of materialsOf(obj)) {
        if (mat.emissive && !originalEmissive.has(mat)) {
          originalEmissive.set(mat, { color: mat.emissive.clone(), intensity: mat.emissiveIntensity ?? 1 });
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

// Explode travel per layer, as a multiple of the slider value
const EXPLODE_K = { drive: 0, deck1: 0.28, deck2: 0.68, shell: 1.42, head: 2.25 };

// Real hardware envelopes (from robotSpecs layout) + the layer each part travels with
function getPartBoxes(id) {
  const L = robot.layout;
  const map = {
    mecanum: ['drive', [['Bánh', L.wheels.fr], ['', L.wheels.fl], ['', L.wheels.rl], ['', L.wheels.rr]]],
    battery: ['deck1', [['Pin 2S + BMS', L.battery]]],
    buck: ['deck1', [[isCompact() ? 'MP1584EN' : 'LM2596S', L.buck]]],
    driver: ['deck1', [[isCompact() ? 'DRV8833' : 'TB6612FNG', L.driver1], ['', L.driver2]]],
    hcsr04: ['deck1', [['HC-SR04', L.hcsr04]]],
    esp32: ['deck2', [[isCompact() ? 'ESP32-S3-Zero' : 'ESP32 WROOM-32', L.esp32]]],
    s3: ['deck2', [['ESP32-S3', L.s3]]],
    oled: ['head', [['OLED 1.3"', L.oled]]],
    audio: ['head', [['Hộp loa 2828', L.acousticPod], ['MAX98357A', L.amp], ['INMP441', L.inmp441]]],
  };
  return map[id] ?? null; // shell & chassis are already covered by the overall guides
}

function addPartCallouts(specs) {
  const entry = getPartBoxes(state.selectedPart);
  if (!entry) return;
  const [layer, items] = entry;
  const dy = state.explode * EXPLODE_K[layer];
  for (const [label, p] of items) {
    const { w, h, l } = p.bbox;
    const box = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 1, h + 1, l + 1)),
      new THREE.LineBasicMaterial({ color: 0xf0abfc, transparent: true, opacity: 0.95, depthTest: false })
    );
    box.renderOrder = 10;
    box.position.set(p.x, p.y + dy, p.z);
    dimGroup.add(box);
    if (label) {
      specs.push({
        pos: new THREE.Vector3(p.x, p.y + dy + h / 2 + 7, p.z),
        text: `${label}: ${l}×${w}×${h} mm`,
        color: '#f0abfc',
      });
    }
  }
}

function rebuildDimGuides() {
  if (dimGroup) {
    dimGroup.removeFromParent();
    disposeTree(dimGroup);
  }
  dimLabelsEl.innerHTML = '';
  dimAnchors = [];
  dimTags = [];

  if (!robot) return;
  const { len, totalW, totalH, clearance } = robot.dims;
  const expOffset = state.explode * EXPLODE_K.head;
  const hTotal = Math.round(totalH + expOffset);
  const heightText =
    state.explode > 0
      ? `Đang tách tầng: ${hTotal} mm (lắp xong ${totalH} mm)`
      : `Cao: ${totalH} mm (Gầm ${clearance} mm)`;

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
    { pos: new THREE.Vector3(hx, hTotal + 16, hz), text: heightText, color: '#4ade80' },
  ];

  addPartCallouts(specs);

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
    dimGroup?.removeFromParent();
    scene.remove(robot.root);
    disposeTree(robot.root);
  }
  robot = isCompact()
    ? buildCompactRobot()
    : buildRobotModel({ len: state.len, width: state.width, wheelDia: state.wheelDia });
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
  robot.gDeck1.position.y = e * EXPLODE_K.deck1;
  robot.gDeck2.position.y = e * EXPLODE_K.deck2;
  if (robot.gShell) robot.gShell.position.y = e * EXPLODE_K.shell;
  robot.gHead.position.y = e * EXPLODE_K.head;
  // Hide curved wires if heavily exploded so layers look clean
  robot.gWires.visible = chkWires.checked && e < 12;
}

function updateDimsHUD() {
  if (!robot) return;
  const d = robot.dims;
  hudDimsEl.textContent =
    `Khung: ${d.len}×${d.width}mm | Phủ bánh: ${d.len}×${d.totalW}mm | Cao: ${d.totalH}mm | Gầm: ${d.clearance}mm | ${state.scene === 'park' ? 'Sa bàn 1:20' : 'Lưới: 100mm'}`;

  const hw = isCompact()
    ? { post: 'M3 × 12', brain: 'ESP32-S3-Zero', buck: 'MP1584EN', driver: 'DRV8833' }
    : { post: 'M3 × 19.5', brain: 'ESP32', buck: 'LM2596S', driver: 'TB6612FNG' };

  specsListEl.innerHTML = `
    <div><strong>Vỏ ngoài:</strong> ${d.len} × ${d.railW} × ${d.totalH} mm, vách ${d.wallThickness} mm, dung sai in ${d.tolerance} mm</div>
    <div><strong>Phủ ngoài 4 bánh:</strong> ${d.len} × ${d.totalW} mm (trục cơ sở ${d.wheelbase} mm)</div>
    <div><strong>Khoảng sáng gầm:</strong> ${d.clearance} mm</div>
    <div><strong>Khung 2 tầng:</strong> tấm dày 2.5 mm, 4 trụ đồng ${hw.post} mm</div>
    <div><strong>2 bộ não:</strong> ${hw.brain} (tay cầm Xbox + 4 kênh PWM) ↔ UART ↔ ESP32-S3 (Xiaozhi AI ↔ NAS DS224+)</div>
    <div><strong>Nguồn:</strong> Pin 2S 18650 (7.4 V) → ${hw.buck} 5 V cho mạch; ${hw.driver} lấy thẳng 7.4 V cho motor</div>
  `;
  renderLayoutReport();
}

const CLEARANCE_ROWS = [
  ['wheelSideGapMm', 'Bánh xe ↔ thành vỏ', 6],
  ['motorToDeck1YClearanceMm', 'Motor ↔ đáy tầng 1', 0],
  ['driverTopAirflowMm', 'Khe thoáng trên TB6612FNG', 4],
  ['minRfKeepoutMm', 'Ăng-ten ↔ linh kiện gần nhất', 12],
  ['hcsr04FovClearMm', 'Góc quét HC-SR04 ↔ vật cản', 0],
];
const COMPACT_CLEARANCE_ROWS = [
  ['wheelSideGapMm', 'Bánh xe ↔ thành vỏ', 2],
  ['motorToDeck1YClearanceMm', 'Motor ↔ đáy tầng 1', 1],
  ['driverTopAirflowMm', 'Khe thoáng trên DRV8833', 4],
  ['minRfKeepoutMm', 'Ăng-ten ↔ linh kiện gần nhất', 10],
  ['hcsr04FloorMarginMm', 'Tia HC-SR04 ↔ mặt sàn (ở 50 mm)', 0],
];

function renderLayoutReport() {
  const { valid, warnings, clearances } = robot.validation;
  specsLayoutEl.replaceChildren();
  const head = document.createElement('div');
  head.className = `fit-status ${valid ? 'ok' : 'bad'}`;
  head.textContent = valid ? '✔ Bố trí hợp lệ, không va chạm' : `✖ Có ${warnings.length} cảnh báo bố trí`;
  specsLayoutEl.append(head);
  const addRow = (label, value) => {
    const row = document.createElement('div');
    row.className = 'fit-row';
    const a = document.createElement('span');
    a.textContent = label;
    const b = document.createElement('strong');
    b.textContent = value;
    row.append(a, b);
    specsLayoutEl.append(row);
  };
  for (const [key, label, min] of isCompact() ? COMPACT_CLEARANCE_ROWS : CLEARANCE_ROWS) {
    addRow(label, `${clearances[key].toFixed(1)} mm${min ? ` (cần ≥ ${min})` : ''}`);
  }
  for (const w of warnings) addRow(w, '');
}

// ---------- Part Inspector & Highlight ----------
function renderPartChips() {
  partChipsEl.innerHTML = '';
  for (const p of partsInfo()) {
    const btn = document.createElement('button');
    btn.className = 'part-btn';
    btn.dataset.part = p.id;
    btn.textContent = p.name.split('(')[0].trim();
    btn.addEventListener('click', () => selectPart(p.id));
    partChipsEl.appendChild(btn);
  }
}

function applyPartHighlight() {
  if (!robot) return;
  // The shell covers the whole robot, so it only gets a faint tint
  const strength = state.selectedPart === 'shell' ? 0.03 : 0.28;
  robot.root.traverse((obj) => {
    if (!obj.isMesh || obj.userData?.isStatusLed) return;
    const selected = obj.userData.partId === state.selectedPart;
    for (const mat of materialsOf(obj)) {
      const orig = originalEmissive.get(mat);
      if (!orig || mat === robot.shellCtx.chinLedMat || mat === robot.shellCtx.rearLedMat) continue;
      if (selected) {
        mat.emissive.setHex(0x38bdf8);
        mat.emissiveIntensity = strength;
      } else {
        mat.emissive.copy(orig.color);
        mat.emissiveIntensity = orig.intensity;
      }
    }
  });
}

function selectPart(id) {
  state.selectedPart = id;
  const info = partsInfo().find((p) => p.id === id) || partsInfo()[0];
  for (const btn of partChipsEl.querySelectorAll('.part-btn')) {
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
    <div style="color:#94a3b8"><strong style="color:#e2e8f0">Cách lắp:</strong> ${info.mountNotes}</div>
  `;
  applyPartHighlight();
  rebuildDimGuides();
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
const CAM_MS = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 350;
let camTween = null;
let camMs = CAM_MS;

function flyCamera(pos, target, ms = 350) {
  camMs = CAM_MS && ms;
  camTween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: target, start: performance.now() };
  if (CAM_MS === 0) stepCamera(Infinity);
}
function stepCamera(now) {
  if (!camTween) return;
  const k = Math.min(1, (now - camTween.start) / Math.max(1, camMs));
  const e = 1 - (1 - Math.max(0, k)) ** 3;
  camera.position.lerpVectors(camTween.p0, camTween.p1, e);
  controls.target.lerpVectors(camTween.t0, camTween.t1, e);
  if (k >= 1) camTween = null;
}
// Move the camera rig with the robot, including any flight in progress
function shiftCamera(dx, dz) {
  for (const v of [camera.position, controls.target, camTween?.p0, camTween?.t0, camTween?.p1, camTween?.t1]) {
    if (v) v.set(v.x + dx, v.y, v.z + dz);
  }
}
const cancelCamTween = () => { camTween = null; };
canvas.addEventListener('pointerdown', cancelCamTween);
canvas.addEventListener('wheel', cancelCamTween, { passive: true });

// Offsets are in the robot frame (+Z = robot front), so presets stay right after the robot turns
const CAM_PRESETS = {
  iso: { pos: [275, 163, 315], y: 42 },
  top: { pos: [0, 450, 1], y: 0 },
  side: { pos: [350, 46, 0], y: 42 },
  front: { pos: [0, 54, 340], y: 42 },
  drive: { pos: [0, 190, -400], y: 50 },
};
const Y_AXIS = new THREE.Vector3(0, 1, 0);
let activePreset = null; // cleared as soon as the user moves the camera by hand
controls.addEventListener('start', () => { activePreset = null; });

function setCameraPreset(preset) {
  const cfg = CAM_PRESETS[preset];
  if (!cfg) return;
  activePreset = preset;
  document.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('active', b.dataset.cam === preset));
  // Step back on narrow canvases and when the exploded stack gets tall
  const size = isCompact() ? 0.7 : 1;
  const fit = size * Math.max(1, 1.45 / camera.aspect) * (1 + state.explode * 0.011);
  const target = new THREE.Vector3(state.x, cfg.y * size + state.explode * 1.25, state.z);
  const pos = new THREE.Vector3(...cfg.pos).multiplyScalar(fit).applyAxisAngle(Y_AXIS, state.yaw).add(target);
  viewChipsEl.querySelectorAll('.active').forEach((b) => b.classList.remove('active'));
  flyCamera(pos, target);
}

const FOCUS_DIR = {
  oled: [0.35, 0.3, 1], hcsr04: [0.35, 0.25, 1], buck: [0.45, 0.8, -1], audio: [0.5, 1, 0.7], mecanum: [1, 0.35, 0.55],
};
const OUTSIDE_PARTS = new Set(['shell', 'mecanum', 'oled', 'hcsr04']);

function focusSelectedPart() {
  const id = state.selectedPart;
  if (!OUTSIDE_PARTS.has(id) && state.shellMode === 'solid') applyShellMode('xray'); // hidden inside a closed shell
  const entry = getPartBoxes(id);
  let center;
  let size;
  if (entry) {
    const p = entry[1][0][1];
    center = new THREE.Vector3(p.x, p.y + state.explode * EXPLODE_K[entry[0]], p.z);
    size = Math.max(p.bbox.w, p.bbox.h, p.bbox.l);
  } else {
    const k = id === 'shell' ? EXPLODE_K.shell : EXPLODE_K.deck1;
    center = new THREE.Vector3(0, robot.dims.totalH / 2 + state.explode * k, 0);
    size = robot.dims.len * 0.62;
  }
  robot.root.updateMatrixWorld();
  const target = robot.root.localToWorld(center);
  const dir = new THREE.Vector3(...(FOCUS_DIR[id] ?? [0.7, 0.8, 0.8])).normalize().applyAxisAngle(Y_AXIS, state.yaw);
  const dist = Math.max(130, size * 2.9) * Math.max(1, 1.2 / camera.aspect);
  document.querySelectorAll('[data-cam]').forEach((b) => b.classList.remove('active'));
  activePreset = null;
  flyCamera(dir.multiplyScalar(dist).add(target), target);
  canvasWrap.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
btnFocus.addEventListener('click', focusSelectedPart);

btnFull.addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else canvasWrap.requestFullscreen?.().catch(() => {});
});
document.addEventListener('fullscreenchange', () => {
  btnFull.textContent = document.fullscreenElement ? 'Thu nhỏ' : 'Toàn màn hình';
});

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

function applyShellMode(mode) {
  state.shellMode = mode;
  selShellMode.value = mode;
  setShellMode(robot.shellCtx, mode);
  updateDebugSnapshot();
}
selShellMode.addEventListener('change', () => applyShellMode(selShellMode.value));

selQuality.addEventListener('change', () => {
  state.qualityMode = selQuality.value;
  keyLight.castShadow = state.qualityMode === 'high';
  if (state.qualityMode === 'eco') disposeComposer();
  park?.setDetail(state.qualityMode === 'high');
  resizeRenderer();
  updateDebugSnapshot();
});

slExplode.addEventListener('input', () => {
  state.explode = Number(slExplode.value);
  valExplode.textContent = `${state.explode} mm`;
  applyExplode();
  rebuildDimGuides();
  if (activePreset) setCameraPreset(activePreset);
});

selWheel.addEventListener('change', () => {
  state.wheelDia = Number(selWheel.value);
  onWheelChanged();
  if (robotBlocked(state.x, state.z)) btnReset.click(); // a bigger body may no longer fit here
  if (activePreset) setCameraPreset(activePreset);
});

function onWheelChanged() {
  selWheel.value = String(state.wheelDia);
  valWheel.textContent = `${state.wheelDia} mm`;
  slLen.disabled = isCompact();
  rebuildRobot();
  valLen.textContent = `${robot.dims.len} mm`;
  renderPartChips();
  selectPart(state.selectedPart);
}

slLen.addEventListener('input', () => {
  state.len = Number(slLen.value);
  valLen.textContent = `${state.len} mm`;
  rebuildRobot();
});

function emergencyStop() {
  state.estopLatched = true;
  state.aiTask = null;
  state.oledMood = 'alert';
  state.oledText = 'DỪNG KHẨN CẤP';
  state.ledMode = 'estop';
  state.lastActivityAt = performance.now();
  if (robot) {
    robot.updateOLED('alert', 'DỪNG KHẨN CẤP', false);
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
  state.oledText = 'XIAOZHI SẴN SÀNG';
  state.ledMode = 'ready';
  state.lastActivityAt = performance.now();
  trailPoints.length = 0;
  trailGeo.setDrawRange(0, 0);
  if (state.scene === 'lab') updateKeyLightShadow(0, 0);
  contactShadowGroup.position.set(0, 0, 0);
  contactShadowGroup.rotation.y = 0;
  if (robot) {
    robot.root.position.set(0, 0, 0);
    robot.root.rotation.y = 0;
    robot.updateOLED('happy', 'XIAOZHI SẴN SÀNG', false);
    robot.updateStatusLEDs?.('ready');
  }
  if (chkFollow.checked) {
    shiftCamera(dx, dz);
    controls.update();
  }
  badgeModeEl.textContent = 'CHẾ ĐỘ: VỀ GỐC (0,0)';
  updateDebugSnapshot();
});

// Analog joystick + rotate pad: each finger is tracked by its own pointerId, so
// strafing and turning work at the same time on a tablet.
function setJoystick(dx, dy) {
  const radius = joystickEl.clientWidth * 0.36;
  const mag = Math.hypot(dx, dy);
  const k = mag > radius ? radius / mag : 1;
  knobEl.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
  const nx = (dx * k) / radius;
  const ny = (dy * k) / radius;
  const dead = Math.hypot(nx, ny) < 0.12;
  state.joystick.vx = dead ? 0 : nx;
  state.joystick.vy = dead ? 0 : -ny;
}
function joystickFromEvent(e) {
  const b = joystickEl.getBoundingClientRect();
  setJoystick(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2);
}
function releaseJoystick() {
  state.joystick.id = null;
  joystickEl.classList.remove('active');
  setJoystick(0, 0);
}
joystickEl.addEventListener('pointerdown', (e) => {
  if (state.joystick.id !== null) return;
  e.preventDefault();
  joystickEl.setPointerCapture(e.pointerId);
  state.joystick.id = e.pointerId;
  state.aiTask = null;
  joystickEl.classList.add('active');
  joystickFromEvent(e);
});
joystickEl.addEventListener('pointermove', (e) => {
  if (e.pointerId === state.joystick.id) joystickFromEvent(e);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  joystickEl.addEventListener(type, (e) => {
    if (e.pointerId === state.joystick.id) releaseJoystick();
  });
}

document.querySelectorAll('[data-rot]').forEach((btn) => {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    state.aiTask = null;
    state.rotPointers.set(e.pointerId, Number(btn.dataset.rot));
    btn.classList.add('active');
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    btn.addEventListener(type, (e) => {
      state.rotPointers.delete(e.pointerId);
      btn.classList.remove('active');
    });
  }
});
document.querySelectorAll('.touch-pad').forEach((el) => el.addEventListener('contextmenu', (e) => e.preventDefault()));

// Never keep driving after the page loses focus
window.addEventListener('blur', () => {
  state.keys.clear();
  state.rotPointers.clear();
  releaseJoystick();
});

// Keyboard WASD / Arrows / Q-E / Space
window.addEventListener('keydown', (e) => {
  const el = document.activeElement;
  const typing = el && ((el.tagName === 'INPUT' && ['text', 'password'].includes(el.type)) || el.tagName === 'TEXTAREA');
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
    e.preventDefault(); // arrows would scroll the page or move a focused slider
    if (e.repeat) return;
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

  const has = (...words) => words.some((w) => s.includes(w));
  const move = (vy, vx, w, label, mood = 'happy') => ({ vy, vx, w, durMs, label, mood });

  if (has('dừng', 'stop')) return { action: 'stop' };
  if (has('ngủ', 'nghỉ', 'zzz')) return { action: 'mood', label: 'NGHỈ NGƠI', mood: 'sleep' };
  if (has('vui', 'cười')) return { action: 'mood', label: 'XIAOZHI VUI VẺ', mood: 'happy' };

  const math = s.match(/(\d+(?:\.\d+)?)\s*([+\-*/x:])\s*(\d+(?:\.\d+)?)/);
  if (math) {
    const a = parseFloat(math[1]);
    const b = parseFloat(math[3]);
    const op = math[2];
    const res = op === '+' ? a + b : op === '-' ? a - b : op === '*' || op === 'x' ? a * b : b ? a / b : NaN;
    const shown = Number.isFinite(res) ? +res.toFixed(2) : 'LỖI';
    return { action: 'mood', label: `${a}${op}${b}=${shown}`, mood: 'happy' };
  }

  const side = has('trái') ? -1 : has('phải') ? 1 : 0;
  const back = has('lùi', 'xuống');
  if (has('chéo') && side) {
    return move(back ? -0.85 : 0.85, side * 0.85, 0, `CHÉO ${back ? 'LÙI' : 'TIẾN'} ${side < 0 ? 'TRÁI' : 'PHẢI'}`);
  }
  if (has('xoay', 'quay', 'rẽ')) return move(0, 0, side || 1, side < 0 ? 'XOAY TRÁI' : 'XOAY PHẢI');
  if (has('trượt', 'sang') && side) return move(0, side, 0, side < 0 ? 'TRƯỢT TRÁI' : 'TRƯỢT PHẢI');
  if (back) return move(-1, 0, 0, 'LÙI', 'idle');
  if (has('tiến', 'lên', 'tới', 'thẳng')) return move(1, 0, 0, 'TIẾN');
  return { action: 'mood', label: 'CHƯA HIỂU LỆNH', mood: 'idle' };
}

async function runAICommand(text) {
  const clean = text.trim();
  if (!clean) return;
  const apiKey = geminiKeyEl.value.trim();

  if (apiKey) {
    badgeModeEl.textContent = 'CHẾ ĐỘ: XIAOZHI AI ĐANG XỬ LÝ...';
    try {
      const prompt =
        `Return ONLY compact JSON for a 4WD Mecanum robot: {"vy":number(-1..1),"vx":number(-1..1),"w":number(-1..1),"durMs":number(500..5000),"label":string(Vietnamese uppercase, max 14 chars),"mood":"happy"|"idle"|"alert"}. User command: "${clean}"`;
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        }
      );
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        applyParsedAICommand(parsed);
        return;
      }
    } catch {
      // fall through to the offline parser below
    }
    applyParsedAICommand(parseLocalCommand(clean));
    badgeModeEl.textContent = 'GEMINI LỖI: DÙNG LỆNH MẪU';
    return;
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
  state.oledText = String(cmd.label || 'AI ĐANG CHẠY');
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
    until: performance.now() + Math.min(8000, Math.max(300, Number(cmd.durMs) || 2000)),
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
// Tablets have very dense screens; 1.5x keeps bloom + shadows smooth there
const MAX_DPR = window.matchMedia('(pointer: coarse)').matches ? 1.5 : 2;
const projVec = new THREE.Vector3();

function resizeRenderer() {
  const w = Math.max(1, canvasWrap.clientWidth || 800);
  const h = Math.max(1, canvasWrap.clientHeight || 460);
  const dpr = state.qualityMode === 'eco' ? 1 : Math.min(window.devicePixelRatio || 1, MAX_DPR);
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
  // From far away the robot is tiny and its dimensions would only cover the scene
  const near = camera.position.distanceTo(robot.root.position) < 1500;
  dimLabelsEl.style.display = near ? 'block' : 'none';
  if (!near) return;
  const w = canvasWrap.clientWidth;
  const h = canvasWrap.clientHeight;
  const worldVec = projVec;

  const placed = [];
  for (let i = 0; i < dimAnchors.length; i++) {
    worldVec.copy(dimAnchors[i]).applyMatrix4(robot.root.matrixWorld);
    worldVec.project(camera);
    const tag = dimTags[i];
    if (worldVec.z > 1) {
      tag.style.display = 'none';
      continue;
    }
    const sx = (worldVec.x * 0.5 + 0.5) * w;
    tag.style.display = 'block';
    const halfTag = tag.offsetWidth / 2;
    const sy = stackLabel(placed, sx, (-worldVec.y * 0.5 + 0.5) * h, halfTag);
    placed.push({ x: sx, y: sy, half: halfTag });
    tag.style.left = `${sx}px`;
    tag.style.top = `${sy}px`;
  }
}

// ---------- Scenes: dark lab <-> industrial park ----------
const robotRadius = () => Math.max(robot.dims.totalW, robot.dims.len) * 0.48;

function robotBlocked(x, z) {
  if (state.scene === 'park') return park.blocked(x, z, robotRadius());
  return Math.abs(x) > 1050 || Math.abs(z) > 1050;
}
/** Splits a step into the part that is free of obstacles, sliding along walls. */
function allowedMove(dx, dz) {
  const okX = !robotBlocked(state.x + dx, state.z);
  const mx = okX ? dx : 0;
  return [mx, robotBlocked(state.x + mx, state.z + dz) ? 0 : dz];
}

function applyTimeOfDay(hour) {
  const L = park.setTime(hour);
  slTime.value = String(hour);
  const [clock, part] = timeLabel(hour);
  timeTextEl.innerHTML = `<strong>${clock}</strong> ${part}`;
  document.querySelectorAll('[data-hour]').forEach((b) => b.classList.toggle('active', Number(b.dataset.hour) === hour));
  keyLight.color.copy(L.sun);
  keyLight.intensity = L.power;
  hemiLight.color.copy(L.zenith).lerp(L.horizon, 0.5);
  hemiLight.groundColor.set(0x59604a);
  hemiLight.intensity = L.ambient * 1.5;
  scene.environmentIntensity = 0.12 + 0.34 * L.ambient;
  daylight = 1 - L.night;
  updateBloom();
  scene.fog.color.copy(L.horizon);
  scene.background.copy(L.horizon);
  setKeyLightOffset(L.sunDir);
  parkShadowHalf = 0; // recompute with the new sun direction
  updateDebugSnapshot();
}

let parkShadowHalf = 0;
function stepPark(dt, now) {
  controls.target.y = Math.max(0, Math.min(1500, controls.target.y));
  const dist = camera.position.distanceTo(controls.target);
  const near = Math.min(60, Math.max(1, dist * 0.02));
  if (Math.abs(near - camera.near) > camera.near * 0.1) {
    camera.near = near;
    camera.updateProjectionMatrix();
  }
  // Shadow map covers what is on screen: sharp near the robot, wide for the overview
  const half = Math.min(5200, 240 * 1.5 ** Math.max(0, Math.ceil(Math.log(dist / 430) / Math.log(1.5))));
  if (half !== parkShadowHalf) {
    parkShadowHalf = half;
    const reach = half * 2 + 900;
    setShadowExtent(half, 10, reach * 2 + half);
    lightOffset.setLength(reach);
  }
  updateKeyLightShadow(controls.target.x, controls.target.z);
  park.update(dt, now * 0.001, state.x, state.z, robotRadius());
}

function setScene(name) {
  const toPark = name === 'park';
  if (toPark && !park) {
    park = createEnvironment();
    scene.add(park.root);
    park.setDetail(state.qualityMode === 'high');
  }
  state.scene = toPark ? 'park' : 'lab';
  studioGroup.visible = !toPark;
  if (park) park.root.visible = toPark;
  rimLight.visible = fillLight.visible = !toPark;
  canvasWrap.classList.toggle('park', toPark);
  scenePanelEl.hidden = viewChipsEl.hidden = areaLabelsEl.hidden = !toPark;
  document.querySelectorAll('[data-scene]').forEach((b) => b.classList.toggle('active', b.dataset.scene === state.scene));
  controls.maxDistance = toPark ? 11000 : 1100;
  camera.far = toPark ? 45000 : 4000;
  camera.near = 1;
  camera.updateProjectionMatrix();
  scene.fog.near = toPark ? 11000 : 900;
  scene.fog.far = toPark ? 30000 : 2400;
  if (toPark) {
    applyTimeOfDay(park.hour);
  } else {
    setFast(false);
    daylight = 0;
    updateBloom();
    scene.background.set(0x090f1d);
    scene.fog.color.set(0x090f1d);
    scene.environmentIntensity = 0.58;
    hemiLight.color.set(0xdbeafe);
    hemiLight.groundColor.set(0x0f172a);
    hemiLight.intensity = 0.55;
    keyLight.color.set(0xfffaf2);
    keyLight.intensity = 1.72;
    setKeyLightOffset(KEY_LIGHT_OFFSET);
    setShadowExtent(dShadow, 50, 1400);
    updateKeyLightShadow(state.x, state.z);
  }
  if (robot) {
    if (robotBlocked(state.x, state.z)) btnReset.click();
    updateDimsHUD();
    setCameraPreset('iso');
  }
}

function setFast(on) {
  state.fast = on;
  btnFast.setAttribute('aria-pressed', String(on));
}
document.querySelectorAll('[data-scene]').forEach((b) => b.addEventListener('click', () => setScene(b.dataset.scene)));
document.querySelectorAll('[data-hour]').forEach((b) => b.addEventListener('click', () => applyTimeOfDay(Number(b.dataset.hour))));
slTime.addEventListener('input', () => applyTimeOfDay(Number(slTime.value)));
btnFast.addEventListener('click', () => setFast(!state.fast));
btnTraffic.addEventListener('click', () => {
  park.setTraffic(!park.traffic);
  btnTraffic.setAttribute('aria-pressed', String(park.traffic));
});
btnNotes.addEventListener('click', () => {
  state.notes = !state.notes;
  btnNotes.setAttribute('aria-pressed', String(state.notes));
});
// The panel would cover the robot on a tablet, so it starts folded there
function foldScenePanel(fold) {
  scenePanelEl.classList.toggle('folded', fold);
  timeTextEl.setAttribute('aria-expanded', String(!fold));
}
timeTextEl.addEventListener('click', () => foldScenePanel(!scenePanelEl.classList.contains('folded')));
foldScenePanel(window.matchMedia('(pointer: coarse), (max-width: 700px)').matches);
btnHideUi.addEventListener('click', () => {
  const clean = canvasWrap.classList.toggle('clean');
  btnHideUi.textContent = clean ? 'Hiện giao diện' : 'Ẩn giao diện';
});

for (const v of VIEWS) {
  const btn = document.createElement('button');
  btn.className = 'view-btn';
  btn.dataset.view = v.id;
  btn.textContent = v.name;
  btn.addEventListener('click', () => {
    activePreset = null;
    document.querySelectorAll('[data-cam], .view-btn').forEach((b) => b.classList.toggle('active', b === btn));
    const target = new THREE.Vector3(...v.target).multiplyScalar(M);
    const fit = Math.max(1, 1.5 / camera.aspect);
    flyCamera(new THREE.Vector3(...v.pos).multiplyScalar(M).sub(target).multiplyScalar(fit).add(target), target, 1100);
  });
  viewChipsEl.append(btn);
}

const areaTags = AREAS.map((a) => {
  const tag = document.createElement('div');
  tag.className = 'area-tag';
  tag.textContent = a.name;
  areaLabelsEl.append(tag);
  return { tag, pos: new THREE.Vector3(a.x, a.y, a.z).multiplyScalar(M) };
});
const robotTag = document.createElement('div');
robotTag.className = 'area-tag robot';
robotTag.textContent = 'Robot';
areaLabelsEl.append(robotTag);
areaTags.push({ tag: robotTag, pos: null });

function projectAreaLabels() {
  if (state.scene !== 'park') return;
  const show = state.notes && camera.position.distanceTo(robot.root.position) >= 1500;
  areaLabelsEl.style.display = show ? 'block' : 'none';
  if (!show) return;
  const w = canvasWrap.clientWidth;
  const h = canvasWrap.clientHeight;
  for (const { tag, pos } of areaTags) {
    if (pos) projVec.copy(pos);
    else projVec.set(state.x, robot.dims.totalH + 60, state.z);
    projVec.project(camera);
    const on = projVec.z < 1 && Math.abs(projVec.x) < 1 && Math.abs(projVec.y) < 1;
    tag.style.display = on ? 'block' : 'none';
    tag.style.left = `${(projVec.x * 0.5 + 0.5) * w}px`;
    tag.style.top = `${(-projVec.y * 0.5 + 0.5) * h}px`;
  }
}

let lastTime = performance.now();
let fpsFrames = 0;
let fpsWindowStart = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.2, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  fpsFrames++;
  if (now - fpsWindowStart >= 300) {
    state.fps = Math.max(1, Math.round((fpsFrames * 1000) / (now - fpsWindowStart)));
    fpsFrames = 0;
    fpsWindowStart = now;
  }

  // 1. Resolve input priority: Xbox > Touch/Keyboard > AI Task (robot frame: vx > 0 = robot's right)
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
    modeLabel = 'CHẾ ĐỘ: XBOX (ƯU TIÊN 1)';
  } else {
    if (state.keys.has('w') || state.keys.has('arrowup')) vy += 1;
    if (state.keys.has('s') || state.keys.has('arrowdown')) vy -= 1;
    if (state.keys.has('d') || state.keys.has('arrowright')) vx += 1;
    if (state.keys.has('a') || state.keys.has('arrowleft')) vx -= 1;
    if (state.keys.has('q')) w -= 1;
    if (state.keys.has('e')) w += 1;

    if (state.joystick.vx || state.joystick.vy) {
      vx = state.joystick.vx;
      vy = state.joystick.vy;
    }
    for (const dir of state.rotPointers.values()) w += dir;
    w = Math.max(-1, Math.min(1, w));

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
  // Emergency stop holds until the driver lets go of everything (or a new AI command is given)
  if (state.estopLatched) {
    if (state.aiTask || (vy === 0 && vx === 0 && w === 0)) {
      state.estopLatched = false;
    } else {
      vy = vx = w = 0;
      modeLabel = null;
    }
  }
  if (modeLabel) badgeModeEl.textContent = modeLabel;

  const isMoving = vy !== 0 || vx !== 0 || w !== 0;
  if (isMoving) {
    state.lastActivityAt = now;
    if (state.oledMood === 'sleep' || state.oledMood === 'alert') {
      state.oledMood = 'happy';
      state.oledText = 'XIAOZHI SẴN SÀNG';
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
    const moveSpeed = (isCompact() ? 200 : state.wheelDia === 80 ? 210 : 165) * (state.fast ? 3 : 1); // mm/s
    const rotSpeed = 1.85; // rad/s

    // Wheels saturate at 100% PWM, so combined moves slow down by the same factor
    const sat = 1 / Math.max(1, Math.abs(vx) + Math.abs(vy) + Math.abs(w));
    // Front is +Z with Y up, therefore the robot's own right-hand side is -X
    const worldVx = (-vx * Math.cos(state.yaw) + vy * Math.sin(state.yaw)) * sat;
    const worldVz = (vx * Math.sin(state.yaw) + vy * Math.cos(state.yaw)) * sat;

    const [dx, dz] = allowedMove(worldVx * moveSpeed * dt, worldVz * moveSpeed * dt);
    state.x += dx;
    state.z += dz;
    state.yaw -= w * sat * rotSpeed * dt; // w > 0 = clockwise seen from above

    robot.root.position.set(state.x, 0, state.z);
    robot.root.rotation.y = state.yaw;
    contactShadowGroup.position.set(state.x, 0, state.z);
    contactShadowGroup.rotation.y = state.yaw;
    if (state.scene === 'lab' && (dx !== 0 || dz !== 0)) {
      updateKeyLightShadow(state.x, state.z);
    }

    const wheelAngSpeed = (moveSpeed / (state.wheelDia / 2)) * dt;
    // Layout names wheels as seen facing the robot; its own left side is the +X mesh
    robot.wheels.fr.rotation.x += fl * wheelAngSpeed;
    robot.wheels.fl.rotation.x += fr * wheelAngSpeed;
    robot.wheels.rr.rotation.x += rl * wheelAngSpeed;
    robot.wheels.rl.rotation.x += rr * wheelAngSpeed;

    if (chkFollow.checked && (dx !== 0 || dz !== 0)) {
      shiftCamera(dx, dz);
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

  stepCamera(now);
  controls.update();
  if (state.scene === 'park') stepPark(dt, now);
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
  projectAreaLabels();
  updateDebugSnapshot();
}

// ---------- Init ----------
onWheelChanged();
resizeRenderer();
setScene(query.get('canh') === 'lab' ? 'lab' : 'park');
stepCamera(Infinity);
requestAnimationFrame(animate);

if (import.meta.env.PROD && location.protocol === 'https:' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
