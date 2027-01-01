/**
 * environment.js — miniature industrial park (scale 1:20) the robot can drive through.
 * World unit is still 1 mm; layout numbers below are real-world metres times M.
 * +X = east, +Z = south (the main road), origin = robot start in front of the office.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const M = 50; // mm per real metre at 1:20
const TAU = Math.PI * 2;

// ---------- Plan data (metres) ----------
const SITE = { x0: -70, x1: 58, z0: -62, z1: 42 };
const AVENUE = { z0: 47, z1: 65, median: 56 };
const SIDE_ROAD = { x0: 63, x1: 72 };
const MAIN_GATE = { x0: -6, x1: 6 };
const SIDE_GATE = { z0: -5, z1: 5 };
export const DRIVE_BOUNDS = { x0: -95, x1: 82, z0: -60, z1: 64 };

const BUILDINGS = {
  office: { x0: -15, x1: 15, z0: -30, z1: -16, h: 14 },
  store1: { x0: -67, x1: -27, z0: -58, z1: -12, h: 11 },
  store2: { x0: -16, x1: 52, z0: -58, z1: -39, h: 10 },
  guard1: { x0: 7.5, x1: 11.5, z0: 36.5, z1: 40.5, h: 3.4 },
  guard2: { x0: 52.5, x1: 56, z0: 6, z1: 9.5, h: 3.4 },
};
const LAWNS = [
  { x0: -66, x1: -13, z0: 7, z1: 38 },
  { x0: 14, x1: 50, z0: 12, z1: 38 },
  { x0: 18, x1: 50, z0: -35, z1: -29 },
];
const FOUNTAIN = { x: 0, z: 21, r: 4.6 };
const PARKING = { x0: 23, x1: 50, z0: -24, z1: -3 };

export const AREAS = [
  { id: 'office', name: 'Nhà điều hành', x: 0, y: 17, z: -23 },
  { id: 'store1', name: 'Kho 1', x: -47, y: 14, z: -35 },
  { id: 'store2', name: 'Kho 2', x: 20, y: 13, z: -48 },
  { id: 'parking', name: 'Bãi xe mái pin mặt trời', x: 36, y: 6, z: -14 },
  { id: 'fountain', name: 'Đài phun nước', x: 0, y: 7, z: 21 },
  { id: 'garden', name: 'Vườn cây', x: -40, y: 6, z: 23 },
  { id: 'gate', name: 'Cổng chính', x: 0, y: 7, z: 42 },
  { id: 'gate2', name: 'Cổng phụ', x: 58, y: 6, z: 0 },
  { id: 'avenue', name: 'Đường số 1', x: -45, y: 4, z: 56 },
];

// pos/target in metres
export const VIEWS = [
  { id: 'overview', name: 'Toàn cảnh', pos: [82, 58, 88], target: [-4, 0, -6] },
  { id: 'west', name: 'Tổng thể phía tây', pos: [-105, 52, 74], target: [-10, 0, -8] },
  { id: 'drone', name: 'Nhìn từ trên (drone)', pos: [-4, 150, 2], target: [-4, 0, -6] },
  { id: 'office', name: 'Nhà điều hành', pos: [21, 8, 17], target: [0, 5, -18] },
  { id: 'gate', name: 'Cổng chính', pos: [-17, 9, 63], target: [3, 2, 34] },
  { id: 'dock', name: 'Sân bốc hàng', pos: [-20, 9, -4], target: [-23, 2, -36] },
  { id: 'garden', name: 'Vườn và đài phun nước', pos: [-44, 17, 47], target: [-20, 0, 18] },
  { id: 'avenue', name: 'Đường số 1', pos: [-62, 9, 68], target: [0, 1, 52] },
];

// ---------- Time of day ----------
const C = (h) => new THREE.Color(h);
const SKY_KEYS = [
  // hour, zenith, horizon, sun colour, sun power, ambient power, night factor
  [0, 0x050a1c, 0x101a33, 0x9db7ff, 0.5, 0.3, 1],
  [5, 0x0c1633, 0x2a3357, 0x9db7ff, 0.5, 0.32, 1],
  [6, 0x3b5f9a, 0xf3a873, 0xffb27a, 1.3, 0.48, 0.45],
  [7.5, 0x2c6fc0, 0xa9c9e4, 0xffe0b8, 2.3, 0.62, 0],
  [12, 0x1f63bd, 0x9cc4e6, 0xfff3e0, 2.9, 0.72, 0],
  [16, 0x2a6cbc, 0xa9c8e0, 0xffe6c2, 2.7, 0.66, 0],
  [17.6, 0x3f609f, 0xf7a062, 0xff9a52, 1.9, 0.5, 0.25],
  [18.5, 0x26335f, 0xc9705a, 0xff9468, 0.8, 0.42, 0.85],
  [19.5, 0x0a1430, 0x232c50, 0x9db7ff, 0.5, 0.32, 1],
  [24, 0x050a1c, 0x101a33, 0x9db7ff, 0.5, 0.3, 1],
].map(([t, z, h, s, p, a, n]) => ({ t, zenith: C(z), horizon: C(h), sun: C(s), power: p, ambient: a, night: n }));

export function timeLabel(hour) {
  const h = Math.floor(hour) % 24;
  const m = Math.round((hour - Math.floor(hour)) * 60);
  const part =
    hour < 5 ? 'Ban đêm' : hour < 7 ? 'Bình minh' : hour < 11 ? 'Buổi sáng' : hour < 13 ? 'Buổi trưa'
      : hour < 17 ? 'Buổi chiều' : hour < 19 ? 'Hoàng hôn' : 'Ban đêm';
  return [`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`, part];
}

/** Interpolated lighting for an hour in [0, 24]; sunDir points from the ground to the sun or moon. */
export function lightingAt(hour) {
  const t = Math.min(24, Math.max(0, hour));
  let i = 0;
  while (i < SKY_KEYS.length - 2 && SKY_KEYS[i + 1].t < t) i++;
  const a = SKY_KEYS[i];
  const b = SKY_KEYS[i + 1];
  const k = (t - a.t) / (b.t - a.t);
  const mix = (key) => a[key] + (b[key] - a[key]) * k;
  const col = (key) => a[key].clone().lerp(b[key], k);
  const day = t > 5.6 && t < 18.9;
  const arc = day ? ((t - 5.6) / 13.3) * Math.PI : Math.PI * 0.4; // moon stays put
  const elev = Math.max(0.16, Math.sin(arc));
  const sunDir = new THREE.Vector3(Math.cos(arc), elev * 1.15, 0.62).normalize();
  return {
    zenith: col('zenith'), horizon: col('horizon'), sun: col('sun'),
    power: mix('power'), ambient: mix('ambient'), night: mix('night'), sunDir, day,
  };
}

// ---------- Driving limits ----------
const fenceRects = () => {
  const t = 0.25;
  const { x0, x1, z0, z1 } = SITE;
  return [
    { x0, x1: MAIN_GATE.x0, z0: z1 - t, z1: z1 + t },
    { x0: MAIN_GATE.x1, x1, z0: z1 - t, z1: z1 + t },
    { x0, x1, z0: z0 - t, z1: z0 + t },
    { x0: x0 - t, x1: x0 + t, z0, z1 },
    { x0: x1 - t, x1: x1 + t, z0, z1: SIDE_GATE.z0 },
    { x0: x1 - t, x1: x1 + t, z0: SIDE_GATE.z1, z1 },
  ];
};
const ENTRANCE_POSTS = [-4.2, 4.2].map((x) => ({ x, z: -12.5, r: 0.2 }));
const CANOPY_POSTS = [];
for (const z of [-20.5, -6.5]) for (let x = 25; x <= 48.5; x += 7.8) CANOPY_POSTS.push({ x, z, r: 0.25 });
const SIGN = { x0: 20, x1: 46, z0: 39.4, z1: 40.4 };

export const OBSTACLES = {
  rects: [...Object.values(BUILDINGS), ...fenceRects(), SIGN],
  circles: [FOUNTAIN, ...CANOPY_POSTS, ...ENTRANCE_POSTS],
};

/** True when a disc of radius r (mm) centred at x,z (mm) touches something solid. */
export function isBlocked(x, z, r, extraCircles = []) {
  const px = x / M;
  const pz = z / M;
  const pr = r / M;
  const b = DRIVE_BOUNDS;
  if (px < b.x0 + pr || px > b.x1 - pr || pz < b.z0 + pr || pz > b.z1 - pr) return true;
  for (const o of OBSTACLES.rects) {
    const dx = px - Math.max(o.x0, Math.min(o.x1, px));
    const dz = pz - Math.max(o.z0, Math.min(o.z1, pz));
    if (dx * dx + dz * dz < pr * pr) return true;
  }
  for (const list of [OBSTACLES.circles, extraCircles]) {
    for (const o of list) if (Math.hypot(px - o.x, pz - o.z) < pr + o.r) return true;
  }
  return false;
}

// ---------- Small helpers ----------
function rng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const mat4 = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    tmpQ.setFromEuler(tmpE.set(rx, ry, rz, 'YXZ')).clone(),
    new THREE.Vector3(sx, sy, sz)
  );

/** Collects vertex-coloured geometry and bakes it into one mesh. Inputs are metres. */
class Batch {
  constructor() { this.parts = []; }
  add(geo, color, matrix) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (matrix) g.applyMatrix4(matrix);
    const c = C(color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.parts.push(g);
    return this;
  }
  box(color, w, h, l, x, y, z, ry = 0) {
    return this.add(new THREE.BoxGeometry(w, h, l), color, mat4(x, y, z, ry));
  }
  rect(color, r, h, y0 = 0) { // solid block over a plan rectangle
    return this.box(color, r.x1 - r.x0, h, r.z1 - r.z0, (r.x0 + r.x1) / 2, y0 + h / 2, (r.z0 + r.z1) / 2);
  }
  cyl(color, r0, r1, h, x, y, z, seg = 10) {
    return this.add(new THREE.CylinderGeometry(r1, r0, h, seg), color, mat4(x, y, z));
  }
  geometry(scale = M) {
    const g = mergeGeometries(this.parts);
    this.parts.forEach((p) => p.dispose());
    return g.scale(scale, scale, scale);
  }
}

function canvasTexture(w, h, draw, { repeat = null, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}
function grainTexture(base, spread, count, seed, size = 256) {
  const r = rng(seed);
  return canvasTexture(size, size, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < count; i++) {
      const v = Math.round((r() - 0.5) * spread);
      ctx.fillStyle = v > 0 ? `rgba(255,255,255,${v / 255})` : `rgba(0,0,0,${-v / 255})`;
      const s = 1 + r() * 3;
      ctx.fillRect(r() * size, r() * size, s, s);
    }
  });
}
function textTexture(text, { w = 1024, h = 128, fg = '#ffffff', bg = null, font = 'bold 84px Arial, sans-serif' } = {}) {
  return canvasTexture(w, h, (ctx) => {
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.fillStyle = fg;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 4);
  });
}

// ---------- Environment ----------
export function createEnvironment() {
  const root = new THREE.Group();
  root.name = 'industrial-park';
  const rand = rng(2027);
  const nightMats = []; // [material, emissive intensity at full night]
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
  const solidMat = std({ vertexColors: true });
  const foliageMat = std({ vertexColors: true, flatShading: true, roughness: 0.95 });
  const mesh = (geo, mat, { cast = true, receive = true } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = receive;
    root.add(m);
    return m;
  };
  // Flat ground layer: plan rectangle, UV repeat in metres
  const ground = (r, y, mat, tile = 0) => {
    const g = new THREE.PlaneGeometry((r.x1 - r.x0) * M, (r.z1 - r.z0) * M).rotateX(-Math.PI / 2);
    if (tile) {
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (r.x1 - r.x0)) / tile, (uv.getY(i) * (r.z1 - r.z0)) / tile);
    }
    g.translate(((r.x0 + r.x1) / 2) * M, y, ((r.z0 + r.z1) / 2) * M);
    return mesh(g, mat, { cast: false });
  };
  const wrap = [1, 1];
  const grassTex = grainTexture('#6d8f45', 90, 9000, 3);
  const asphaltTex = grainTexture('#55585d', 60, 8000, 5);
  const paveTex = canvasTexture(256, 256, (ctx) => {
    const r = rng(8);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const v = 168 + Math.round(r() * 18);
      ctx.fillStyle = `rgb(${v},${v - 3},${v - 10})`;
      ctx.fillRect(i * 64, j * 64, 64, 64);
      ctx.strokeStyle = 'rgba(70,70,70,.4)';
      ctx.strokeRect(i * 64, j * 64, 64, 64);
    }
  }, { repeat: wrap });
  for (const t of [grassTex, asphaltTex]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  const grass = std({ map: grassTex, roughness: 1 });
  const asphalt = std({ map: asphaltTex, roughness: 0.92 });
  const concrete = std({ map: paveTex, roughness: 0.9 });
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xf1f1ea, roughness: 0.8 });

  // --- Ground, roads, lawns. All layers sit just below Y = 0 where the robot drives.
  const far = mesh(new THREE.CircleGeometry(700 * M, 64).rotateX(-Math.PI / 2).translate(0, -3, 0), std({ color: 0x7f9a58, roughness: 1 }), { cast: false });
  far.receiveShadow = false;
  ground({ x0: -170, x1: 170, z0: -130, z1: 130 }, -2.4, grass, 6);
  ground({ x0: -260, x1: 260, z0: AVENUE.z0, z1: AVENUE.z1 }, -1.4, asphalt, 5);
  ground({ x0: SIDE_ROAD.x0, x1: SIDE_ROAD.x1, z0: -200, z1: AVENUE.z0 }, -1.3, asphalt, 5);
  ground({ x0: -260, x1: 260, z0: AVENUE.z1, z1: AVENUE.z1 + 3 }, -1.5, concrete, 4);
  ground({ x0: -260, x1: SIDE_ROAD.x0, z0: SITE.z1 + 0.3, z1: AVENUE.z0 }, -1.2, concrete, 4);
  ground({ x0: SITE.x1 + 0.3, x1: SIDE_ROAD.x0, z0: -130, z1: AVENUE.z0 }, -1.1, concrete, 4);
  ground(SITE, -1, asphalt, 5);
  ground({ x0: MAIN_GATE.x0, x1: MAIN_GATE.x1, z0: SITE.z1, z1: AVENUE.z0 }, -0.8, asphalt, 5);
  ground({ x0: SITE.x1, x1: SIDE_ROAD.x0, z0: SIDE_GATE.z0, z1: SIDE_GATE.z1 }, -0.8, asphalt, 5);
  ground({ x0: -12, x1: 12, z0: -16, z1: 12 }, -0.7, concrete, 4);
  for (const l of LAWNS) ground(l, -0.5, grass, 6);

  // Road markings
  const marks = new Batch();
  const mark = (x, z, w, l, ry = 0) => marks.add(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), 0xffffff, mat4(x, 0, z, ry));
  for (const z of [AVENUE.z0 + 0.4, AVENUE.z1 - 0.4]) mark(0, z, 520, 0.15);
  for (const z of [51, 61]) for (let x = -250; x < 250; x += 8) mark(x, z, 3.5, 0.15);
  for (let z = -195; z < 44; z += 8) mark((SIDE_ROAD.x0 + SIDE_ROAD.x1) / 2, z, 0.15, 3.5);
  for (let i = 0; i < 9; i++) { // zebra crossings
    mark(-4.6 + i * 1.15, 44.6, 0.6, 3);
    mark(60.8, -4.6 + i * 1.15, 3, 0.6);
  }
  for (let x = PARKING.x0 + 1; x <= PARKING.x1 - 1; x += 2.6) {
    for (const z of [-20.5, -6.5]) mark(x, z, 0.12, 5);
  }
  for (let x = -14; x < 50; x += 8) mark(x + 3, -36.5, 0.14, 4.4); // dock bays
  const markMesh = mesh(marks.geometry(), lineMat, { cast: false });
  markMesh.position.y = -0.35;

  const roadText = (text, x, z, w, ry) => {
    const m = mesh(
      new THREE.PlaneGeometry(w * M, (w / 8) * M).rotateX(-Math.PI / 2).rotateY(ry),
      std({ map: textTexture(text), transparent: true, depthWrite: false }), { cast: false });
    m.position.set(x * M, -0.25, z * M);
  };
  roadText('ĐƯỜNG SỐ 1', -30, 53.4, 20, 0);
  roadText('ĐƯỜNG SỐ 2', 65.3, 24, 16, Math.PI / 2);

  // --- Kerbs, fence, gates, furniture
  const solid = new Batch();
  const kerb = (r, c = 0xc9c6bb) => {
    const k = 0.18;
    const h = 0.02; // flush kerb: the robot only has 12 mm of ground clearance
    solid.box(c, r.x1 - r.x0, h, k, (r.x0 + r.x1) / 2, -h / 2 + 0.004, r.z0);
    solid.box(c, r.x1 - r.x0, h, k, (r.x0 + r.x1) / 2, -h / 2 + 0.004, r.z1);
    solid.box(c, k, h, r.z1 - r.z0, r.x0, -h / 2 + 0.004, (r.z0 + r.z1) / 2);
    solid.box(c, k, h, r.z1 - r.z0, r.x1, -h / 2 + 0.004, (r.z0 + r.z1) / 2);
  };
  LAWNS.forEach((l) => kerb(l));
  for (const f of fenceRects()) {
    const along = f.x1 - f.x0 > f.z1 - f.z0;
    const len = along ? f.x1 - f.x0 : f.z1 - f.z0;
    const cx = (f.x0 + f.x1) / 2;
    const cz = (f.z0 + f.z1) / 2;
    const bar = (h, y, t, c) => solid.box(c, along ? len : t, h, along ? t : len, cx, y, cz);
    bar(0.5, 0.25, 0.3, 0xd9d6cb);
    bar(0.08, 1.9, 0.08, 0xf3f4f6);
    bar(0.08, 0.8, 0.08, 0xf3f4f6);
    const n = Math.round(len / 1.1);
    for (let i = 0; i <= n; i++) {
      const p = -len / 2 + (len * i) / n;
      const post = i % 6 === 0;
      solid.box(post ? 0xd9d6cb : 0xf3f4f6, post ? 0.35 : 0.07, post ? 2.3 : 1.7, post ? 0.35 : 0.07,
        along ? cx + p : cx, post ? 1.15 : 1.1, along ? cz : cz + p);
    }
  }
  // Median with low hedge
  ground({ x0: -260, x1: 57, z0: 55, z1: 57 }, -0.6, grass, 6);
  // Guard houses
  for (const g of [BUILDINGS.guard1, BUILDINGS.guard2]) {
    solid.rect(0xe8e6df, g, 1.1).rect(0xe8e6df, { x0: g.x0 + 0.1, x1: g.x0 + 0.5, z0: g.z0 + 0.1, z1: g.z1 - 0.1 }, 2.6);
    solid.rect(0x1d4ed8, { x0: g.x0 - 0.6, x1: g.x1 + 0.6, z0: g.z0 - 0.6, z1: g.z1 + 0.6 }, 0.35, 2.8);
  }
  // Main gate portal
  for (const x of [MAIN_GATE.x0 - 0.7, MAIN_GATE.x1 + 0.7]) solid.box(0x24324a, 1.1, 6.6, 1.1, x, 3.3, 42);
  solid.box(0x24324a, 15, 1.5, 1.2, 0, 6.4, 42).box(0xff5a1f, 15.2, 0.25, 1.3, 0, 5.55, 42);
  // Park sign wall with planter
  solid.rect(0xf1efe9, SIGN, 3.2).box(0xff5a1f, 26, 0.3, 1.1, 33, 3.3, 39.9);

  const sign = (text, x, y, z, w, h, ry = 0, opt = {}) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w * M, h * M),
      std({ map: textTexture(text, { h: Math.round((1024 * h) / w), ...opt }), transparent: !opt.bg, roughness: 0.6 }));
    m.material.emissive = C(0xffffff);
    m.material.emissiveMap = m.material.map;
    nightMats.push([m.material, 0.75]);
    m.position.set(x * M, y * M, z * M);
    m.rotation.y = ry;
    root.add(m);
  };
  sign('KHU CÔNG NGHIỆP ROBOT MINI', 33, 1.85, 40.43, 24, 2, 0, { fg: '#1e3a8a', font: 'bold 62px Arial, sans-serif' });
  sign('ROBOT MINI PARK', 0, 6.45, 42.63, 13, 1.2, 0, { font: 'bold 80px Arial, sans-serif' });
  sign('CẢM ƠN QUÝ KHÁCH', 0, 6.45, 41.37, 13, 1.2, Math.PI, { font: 'bold 76px Arial, sans-serif' });

  // --- Office: glass volume with slabs and fins
  const O = BUILDINGS.office;
  const winTex = canvasTexture(512, 256, (ctx) => {
    const r = rng(11);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) {
      if (r() < 0.35) continue;
      ctx.fillStyle = r() < 0.75 ? '#ffd79a' : '#dbeafe';
      ctx.globalAlpha = 0.45 + r() * 0.55;
      ctx.fillRect(i * 32 + 3, j * 64 + 5, 26, 52);
    }
    ctx.globalAlpha = 1;
  });
  const glassMat = std({ color: 0x3c6d96, roughness: 0.12, metalness: 0.55, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0, envMapIntensity: 1.3 });
  nightMats.push([glassMat, 0.95]);
  const glass = mesh(new THREE.BoxGeometry(29 * M, 13 * M, 13 * M), glassMat);
  glass.position.set(0, 6.5 * M, -23 * M);
  for (let f = 0; f <= 4; f++) solid.box(0xeef0f2, 30.2, 0.45, 14.2, 0, f * 3.25 + 0.1, -23);
  for (let i = 0; i <= 20; i++) {
    const x = -14.6 + i * 1.46;
    if (Math.abs(x) < 3.5) continue;
    solid.box(0xf6f7f8, 0.22, 13, 0.6, x, 6.5, O.z1 - 0.15).box(0xf6f7f8, 0.22, 13, 0.6, x, 6.5, O.z0 + 0.15);
  }
  for (let i = 0; i <= 9; i++) for (const x of [-14.8, 14.8]) solid.box(0xf6f7f8, 0.6, 13, 0.22, x, 6.5, -29.4 + i * 1.42);
  solid.box(0x1e3a8a, 0.9, 15, 0.9, -3.8, 7.5, -15.9).box(0xff5a1f, 0.9, 15, 0.9, 3.8, 7.5, -15.9);
  solid.box(0xeef0f2, 9.5, 0.35, 4.4, 0, 3.5, -14.2); // entrance canopy
  for (const p of ENTRANCE_POSTS) solid.cyl(0xd1d5db, 0.16, 0.16, 3.4, p.x, 1.7, p.z);
  solid.box(0xf3f4f6, 32, 0.5, 16, 0, 13.9, -23);
  sign('NHÀ ĐIỀU HÀNH', 0, 11.9, -15.35, 6.6, 1, 0, { bg: '#1e3a8a', font: 'bold 110px Arial, sans-serif' });

  // --- Warehouses
  const corrugated = canvasTexture(64, 64, (ctx) => {
    for (let i = 0; i < 64; i++) {
      const v = 226 + Math.round(Math.sin((i / 64) * TAU * 4) * 9);
      ctx.fillStyle = `rgb(${v},${v},${v - 4})`;
      ctx.fillRect(i, 0, 1, 64);
    }
  }, { repeat: wrap });
  const wallMat = std({ map: corrugated, roughness: 0.7 });
  const pvTex = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#9aa3ad';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      ctx.fillStyle = '#16233f';
      ctx.fillRect(i * 62 + 6, j * 120 + 6, 58, 112);
      ctx.strokeStyle = 'rgba(148,170,205,.35)';
      for (let k = 1; k < 6; k++) {
        ctx.beginPath();
        ctx.moveTo(i * 62 + 6, j * 120 + 6 + k * 18.6);
        ctx.lineTo(i * 62 + 64, j * 120 + 6 + k * 18.6);
        ctx.stroke();
      }
    }
  }, { repeat: wrap });
  const pvMat = std({ map: pvTex, roughness: 0.28, metalness: 0.35 });
  const pv = (w, l, x, y, z, rx = 0) => {
    const g = new THREE.BoxGeometry(w * M, 0.12 * M, l * M);
    const uv = g.attributes.uv;
    for (let i = 8; i < 16; i++) uv.setXY(i, (uv.getX(i) * w) / 4.4, (uv.getY(i) * l) / 4);
    const m = mesh(g, pvMat);
    m.position.set(x * M, y * M, z * M);
    m.rotation.x = rx;
  };
  for (const x of [-10.2, 0, 10.2]) for (const z of [-26.6, -19.4]) pv(9.4, 6, x, 14.5, z, 0.05);
  const warehouse = (b) => {
    const w = b.x1 - b.x0;
    const l = b.z1 - b.z0;
    const cx = (b.x0 + b.x1) / 2;
    const cz = (b.z0 + b.z1) / 2;
    const eave = b.h - 2;
    const g = new THREE.BoxGeometry(w * M, eave * M, l * M);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * (i < 8 ? l : w)) / 2);
    mesh(g, wallMat).position.set(cx * M, (eave / 2) * M, cz * M);
    solid.box(0x1e3a8a, w + 0.3, 1, l + 0.3, cx, eave - 0.4, cz).box(0x8b929b, w + 0.2, 0.9, l + 0.2, cx, 0.3, cz);
    // Gable roof, ridge along X
    const rise = 2;
    const ang = Math.atan2(rise, l / 2);
    const slope = Math.hypot(rise, l / 2) + 0.5;
    for (const s of [-1, 1]) {
      const m = mat4(cx, eave + rise / 2 + 0.1, cz + (s * l) / 4, 0, 1, 1, 1, s * ang);
      solid.add(new THREE.BoxGeometry(w + 1, 0.25, slope), 0xcfd5db, m);
      const rows = Math.max(2, Math.floor(w / 13));
      for (let i = 0; i < rows; i++) pv(w / rows - 1.6, slope - 2.6, cx - w / 2 + (w / rows) * (i + 0.5), eave + rise / 2 + 0.34, cz + (s * l) / 4, s * ang);
    }
    const tri = new THREE.Shape([new THREE.Vector2(-l / 2, 0), new THREE.Vector2(l / 2, 0), new THREE.Vector2(0, rise)]);
    for (const x of [b.x0 + 0.02, b.x1 - 0.02]) solid.add(new THREE.ExtrudeGeometry(tri, { depth: 0.1, bevelEnabled: false }), 0xe5e7eb, mat4(x, eave, cz, Math.PI / 2));
  };
  const W1 = BUILDINGS.store1;
  const W2 = BUILDINGS.store2;
  warehouse(W1);
  warehouse(W2);
  // Dock doors: store 2 faces the service road (south), store 1 faces east
  for (let i = 0; i < 7; i++) {
    const x = -10 + i * 9;
    solid.box(0x374151, 4.4, 4.6, 0.2, x, 2.6, W2.z1 + 0.06).box(i % 3 === 1 ? 0xff5a1f : 0xb6bdc6, 3.8, 4.2, 0.2, x, 2.5, W2.z1 + 0.12);
    solid.box(0x1e3a8a, 5, 0.2, 1.6, x, 5.4, W2.z1 + 0.7);
  }
  for (let i = 0; i < 4; i++) {
    const z = -51 + i * 10.5;
    solid.box(0x374151, 0.2, 4.6, 4.4, W1.x1 + 0.06, 2.6, z).box(i === 2 ? 0xff5a1f : 0xb6bdc6, 0.2, 4.2, 3.8, W1.x1 + 0.12, 2.5, z);
    solid.box(0x1e3a8a, 1.6, 0.2, 5, W1.x1 + 0.7, 5.4, z);
  }
  sign('KHO 1', W1.x1 + 0.2, 7.2, -35, 9, 1.5, Math.PI / 2, { fg: '#1e3a8a', font: 'bold 130px Arial, sans-serif' });
  sign('KHO 1', -47, 6.6, W1.z1 + 0.2, 10, 1.6, 0, { fg: '#1e3a8a', font: 'bold 130px Arial, sans-serif' });
  sign('KHO 2', 34, 6.7, W2.z1 + 0.2, 8, 1.3, 0, { fg: '#1e3a8a', font: 'bold 130px Arial, sans-serif' });

  // --- Solar parking canopies
  for (const p of CANOPY_POSTS) solid.cyl(0xe5e7eb, 0.14, 0.14, 3, p.x, 1.5, p.z);
  for (const z of [-20.5, -6.5]) {
    solid.box(0xe5e7eb, 25.5, 0.2, 0.25, 36.6, 3, z);
    pv(26, 6, 36.6, 3.35, z, 0.07);
  }

  // --- Fountain
  const water = std({ color: 0x4bb3d6, roughness: 0.08, metalness: 0.25, emissive: 0x38bdf8, emissiveIntensity: 0 });
  nightMats.push([water, 0.55]);
  const fx = FOUNTAIN.x;
  const fz = FOUNTAIN.z;
  solid.add(new THREE.LatheGeometry([[4.1, 0], [4.6, 0], [4.6, 0.75], [4.1, 0.75], [4.1, 0]].map((p) => new THREE.Vector2(...p)), 40), 0xe7e2d6, mat4(fx, 0, fz));
  solid.cyl(0xe7e2d6, 0.5, 0.35, 2, fx, 1, fz, 16).cyl(0xe7e2d6, 0.5, 1.7, 0.45, fx, 2.1, fz, 28);
  mesh(new THREE.CylinderGeometry(4.12 * M, 4.12 * M, 0.5 * M, 40).translate(fx * M, 0.27 * M, fz * M), water, { cast: false });
  mesh(new THREE.CylinderGeometry(1.6 * M, 1.6 * M, 0.06 * M, 28).translate(fx * M, 2.32 * M, fz * M), water, { cast: false });
  const DROPS = 220;
  const drops = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.085 * M, 0),
    std({ color: 0xe8f7ff, roughness: 0.1, transparent: true, opacity: 0.8, emissive: 0x9bdcff, emissiveIntensity: 0.25 }), DROPS);
  drops.frustumCulled = false;
  root.add(drops);

  // --- Garden paths and flower beds
  const pathBatch = new Batch();
  const stroke = (pts, w) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const n = 60;
    const pos = [];
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n);
      const t = curve.getTangentAt(i / n);
      pos.push([p.x - t.z * w / 2, p.z + t.x * w / 2], [p.x + t.z * w / 2, p.z - t.x * w / 2]);
    }
    const v = [];
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = pos.slice(i * 2, i * 2 + 4);
      for (const q of [a, c, b, b, c, d]) v.push(q[0], 0, q[1]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    pathBatch.add(g, 0xd8cbb0);
  };
  stroke([[-13, 20], [-24, 15], [-36, 22], [-48, 17], [-60, 24]], 1.9);
  stroke([[-36, 22], [-34, 30], [-26, 36]], 1.7);
  stroke([[14, 22], [24, 27], [34, 20], [44, 25], [50, 19]], 1.9);
  const pathMat = std({ vertexColors: true, side: THREE.DoubleSide });
  mesh(pathBatch.geometry(), pathMat, { cast: false }).position.y = -0.2;

  const flowers = [];
  const PALETTE = [0xe11d48, 0xf59e0b, 0xfacc15, 0xd946ef, 0xf43f5e, 0xffffff];
  const ring = (x, z, r, c) => {
    const n = Math.round(r * 9);
    for (let i = 0; i < n; i++) flowers.push([x + Math.cos((i / n) * TAU) * r, z + Math.sin((i / n) * TAU) * r, c]);
  };
  for (const [x, z] of [[-26, 27], [-50, 31], [30, 32], [43, 15.5]]) [3.4, 2.6, 1.8, 1].forEach((r, i) => ring(x, z, r, PALETTE[(i + Math.abs(x)) % 5]));
  for (let x = 19; x < 47; x += 0.55) for (const k of [0, 1]) flowers.push([x, 41 + k * 0.5, PALETTE[(Math.round(x * 2) + k) % 4]]);
  for (let x = -120; x < 56; x += 0.9) flowers.push([x, 55.4 + rand() * 1.2, PALETTE[Math.floor(rand() * 5)]]);
  const flowerMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.24 * M, 0), std({ flatShading: true }), flowers.length);
  flowers.forEach(([x, z, c], i) => {
    flowerMesh.setMatrixAt(i, mat4(x * M, 0.2 * M, z * M, i, 0.8 + rand() * 0.5));
    flowerMesh.setColorAt(i, C(c));
  });
  flowerMesh.receiveShadow = true;
  root.add(flowerMesh);

  // --- Trees: one merged geometry per species, instanced
  const jitter = (geo, amt, seed) => {
    const r = rng(seed);
    const p = geo.attributes.position;
    const seen = new Map();
    for (let i = 0; i < p.count; i++) {
      const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
      if (!seen.has(key)) seen.set(key, 1 + (r() - 0.5) * amt);
      const k = seen.get(key);
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const broad = new Batch().cyl(0x6b4f35, 0.24, 0.16, 2.2, 0, 1.1, 0, 7);
  for (const [x, y, z, r, c, s] of [[0, 3.5, 0, 1.75, 0x4d7c2f, 1], [0.9, 2.9, 0.5, 1.15, 0x44702a, 2], [-0.85, 3, -0.45, 1.2, 0x5a8a36, 3], [0.1, 4.5, -0.1, 1.15, 0x679a40, 4]]) {
    broad.add(jitter(new THREE.IcosahedronGeometry(r, 1), 0.3, s), c, mat4(x, y, z));
  }
  const palm = new Batch();
  palm.cyl(0x8a7355, 0.22, 0.14, 5, 0, 2.5, 0, 7);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const leaf = new THREE.ConeGeometry(0.34, 2.7, 4).scale(1, 1, 0.25).translate(0, 1.3, 0);
    palm.add(leaf, i % 2 ? 0x4f8a34 : 0x5f9a3c, new THREE.Matrix4().makeTranslation(0, 4.9, 0).multiply(mat4(0, 0, 0, a, 1, 1, 1, 1.75 + (i % 2) * 0.25)));
  }
  const trees = [];
  const palms = [];
  const clear = (x, z, r) => !isBlocked(x * M, z * M, r * M) && Math.hypot(x, z) > 9;
  const addTree = (x, z, s = 1, list = trees) => { if (clear(x, z, 0.6)) list.push({ x, z, r: 0.28 * s, s }); };
  for (let x = -66; x <= 54; x += 6) if (x < -12 || (x > 14 && (x < 18 || x > 48))) addTree(x, 39.9, 0.95);
  for (let z = -8; z <= 36; z += 6.2) addTree(-68, z, 1);
  for (let z = 14; z <= 36; z += 6) addTree(54, z, 0.95);
  for (const [x, z] of [[-60, 12], [-54, 35], [-42, 11], [-40, 34], [-31, 11], [-18, 33], [-19, 10], [-63, 30], [-45, 27], [-30, 32], [18, 16], [19, 34], [25, 20], [37, 29], [47, 34], [47, 29], [22, -32], [29, -32], [36, -32], [43, -32], [48, -32]]) addTree(x, z, 0.85 + rand() * 0.4);
  for (const [x, z] of [[-13.5, 9], [-13.5, 15], [-13.5, 27], [-13.5, 33], [14.5, 14], [14.5, 20], [14.5, 27], [14.5, 33], [-17, -13], [17, -13], [-56, 19], [39, 24]]) addTree(x, z, 1, palms);
  const streetTrees = [];
  for (let x = -250; x <= 250; x += 7.5) {
    streetTrees.push({ x: x + rand() * 2, z: 67.2 + rand(), s: 0.9 + rand() * 0.35 });
    if (x < 55) streetTrees.push({ x, z: 56, s: 0.55 });
  }
  for (let z = -190; z < 40; z += 7.5) streetTrees.push({ x: 74 + rand(), z, s: 0.9 + rand() * 0.3 });
  // Woodland and countryside around the site
  const wild = [];
  const outside = (x, z) => x < SITE.x0 - 4 || x > 77 || z < SITE.z0 - 4 || z > 70;
  const blocks = [];
  for (let i = 0; i < 4000 && blocks.length < 85; i++) {
    const a = rand() * TAU;
    const d = 95 + rand() ** 0.8 * 330;
    const b = { x: Math.cos(a) * d, z: Math.sin(a) * d, w: 16 + rand() * 30, l: 12 + rand() * 18, h: 6 + rand() * 5, house: rand() < 0.4 };
    if (b.house) { b.w = 7 + rand() * 4; b.l = 6 + rand() * 3; b.h = 4 + rand() * 3; }
    const R = Math.hypot(b.w, b.l) / 2;
    if (Math.abs(b.z - 56) < R + 16 || (Math.abs(b.x - 67) < R + 9 && b.z < 60) || !outside(b.x - R * Math.sign(b.x), b.z - R * Math.sign(b.z))) continue;
    if (b.x > SITE.x0 - R - 5 && b.x < 78 + R && b.z > SITE.z0 - R - 5 && b.z < 75 + R) continue;
    if (blocks.some((o) => Math.hypot(o.x - b.x, o.z - b.z) < o.R + R + 3)) continue;
    blocks.push({ ...b, R, ry: rand() < 0.5 ? 0 : Math.PI / 2 });
  }
  for (let i = 0; i < 9000 && wild.length < 1100; i++) {
    const a = rand() * TAU;
    const d = 78 + rand() ** 1.15 * 360;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!outside(x, z) || Math.abs(z - 56) < 13 || (Math.abs(x - 67) < 7 && z < 60)) continue;
    if (blocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.R + 2)) continue;
    wild.push({ x, z, s: 0.9 + rand() * 1.1 });
  }
  const broadGeo = broad.geometry();
  const plant = (list, geo, cast) => {
    const im = new THREE.InstancedMesh(geo, foliageMat, list.length);
    list.forEach((t, i) => {
      im.setMatrixAt(i, mat4(t.x * M, 0, t.z * M, rand() * TAU, t.s, t.s * (0.9 + rand() * 0.25), t.s));
      im.setColorAt(i, new THREE.Color().setHSL(0.24 + rand() * 0.05, 0.25, 0.78 + rand() * 0.2));
    });
    im.castShadow = cast;
    im.receiveShadow = true;
    im.frustumCulled = false;
    root.add(im);
    return im;
  };
  plant([...trees, ...streetTrees], broadGeo, true);
  plant(palms, palm.geometry(), true);
  const wildMesh = plant(wild, broadGeo, false);

  // Distant factories and houses
  const town = new Batch();
  for (const b of blocks) {
    const roofC = b.house ? 0xb5533c : [0xaab4bf, 0x8fa3b8, 0xc4c9ce][Math.floor(rand() * 3)];
    const wallC = b.house ? 0xe9dfcc : [0xe4e6e8, 0xd6dade, 0xcfd8de][Math.floor(rand() * 3)];
    const base = mat4(b.x, 0, b.z, b.ry);
    town.add(new THREE.BoxGeometry(b.w, b.h, b.l).translate(0, b.h / 2, 0), wallC, base);
    const rise = b.house ? 2.2 : 1.8;
    const tri = new THREE.Shape([new THREE.Vector2(-b.l / 2 - 0.5, 0), new THREE.Vector2(b.l / 2 + 0.5, 0), new THREE.Vector2(0, rise)]);
    town.add(new THREE.ExtrudeGeometry(tri, { depth: b.w + 1, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-b.w / 2 - 0.5, b.h, 0), roofC, base);
  }
  mesh(town.geometry(), solidMat, { cast: false });

  // --- Street lamps with fake light pools (cheap enough for a tablet)
  const lamps = [];
  for (let x = -130; x <= 110; x += 20) lamps.push([x, 46.3, 1], [x + 10, 66.2, -1]);
  for (const [x, z] of [[-11, 7], [11, 7], [-11, 30], [11, 30], [-22, -20], [-22, -45], [20, -27], [51.5, -25], [-45, 8], [-65, -9], [30, 11], [51.5, 20]]) lamps.push([x, z, 0]);
  const bulbs = new Batch();
  const glowTex = canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,214,150,1)');
    g.addColorStop(0.5, 'rgba(255,196,120,.35)');
    g.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  const poolMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(15 * M, 15 * M).rotateX(-Math.PI / 2), poolMat, lamps.length);
  pools.frustumCulled = false;
  pools.renderOrder = 2;
  lamps.forEach(([x, z, arm], i) => {
    const h = arm ? 7 : 4.2;
    solid.cyl(0x4b5563, 0.1, 0.07, h, x, h / 2, z, 7);
    if (arm) solid.box(0x4b5563, 0.1, 0.1, 1.8, x, h, z + arm * 0.9);
    bulbs.box(0xfff1d0, arm ? 0.35 : 0.5, 0.16, arm ? 0.8 : 0.5, x, h - 0.05, z + arm * 1.7);
    pools.setMatrixAt(i, mat4(x * M, 0.6, (z + arm * 2.5) * M));
  });
  root.add(pools);
  const bulbMat = std({ vertexColors: true, emissive: 0xffdca3, emissiveIntensity: 0 });
  nightMats.push([bulbMat, 2.4]);
  mesh(bulbs.geometry(), bulbMat, { cast: false });
  mesh(solid.geometry(), solidMat);

  // --- Barriers that lift when the robot comes close
  const barrier = (x, z, len, ry) => {
    const b = new Batch();
    for (let i = 0; i < 8; i++) b.box(i % 2 ? 0xffffff : 0xdc2626, len / 8, 0.16, 0.12, -(i + 0.5) * (len / 8), 0, 0);
    const g = new THREE.Group();
    g.position.set(x * M, 1.05 * M, z * M);
    g.rotation.y = ry;
    const arm = new THREE.Mesh(b.geometry(), solidMat);
    arm.castShadow = true;
    g.add(arm);
    root.add(g);
    return { arm, x, z, open: 0 };
  };
  const barriers = [barrier(6, 39.5, 11.5, 0), barrier(55.5, 5, 9.5, -Math.PI / 2)];

  // ---------- Traffic ----------
  const traffic = new THREE.Group();
  root.add(traffic);
  const headMat = std({ color: 0xfffbe8, emissive: 0xfff3c9, emissiveIntensity: 0.1 });
  const tailMat = std({ color: 0xb91c1c, emissive: 0xff2a2a, emissiveIntensity: 0.15 });
  nightMats.push([headMat, 2.6], [tailMat, 1.6]);
  const wheelsOf = (b, xs, w, r) => {
    for (const x of xs) for (const z of [-w / 2, w / 2]) {
      b.add(new THREE.CylinderGeometry(r, r, 0.26, 12).rotateX(Math.PI / 2), 0x16181c, mat4(x, r, z));
    }
  };
  // Vehicles are modelled heading +X
  const KINDS = {
    car: { len: 4.4, build(c) {
      const b = new Batch().box(c, 4.3, 0.62, 1.75, 0, 0.66, 0);
      const cab = new THREE.CylinderGeometry(1, 1.38, 0.62, 4, 1).rotateY(Math.PI / 4).scale(1.25, 1, 0.82);
      b.add(cab, 0x22303f, mat4(-0.2, 1.24, 0)).box(c, 1.7, 0.07, 1.1, -0.2, 1.57, 0);
      wheelsOf(b, [-1.35, 1.35], 1.6, 0.33);
      return b;
    } },
    van: { len: 5.6, build(c) {
      const b = new Batch().box(c, 5.4, 1.5, 2, 0, 1.15, 0).box(0x22303f, 1.3, 0.62, 1.94, 1.9, 1.65, 0);
      wheelsOf(b, [-1.7, 1.7], 1.85, 0.38);
      return b;
    } },
    truck: { len: 11, build(c) {
      const b = new Batch().box(c, 8, 2.7, 2.45, -1.4, 2.35, 0).box(0xf3f4f6, 2, 2.3, 2.35, 4.2, 1.8, 0);
      b.box(0x22303f, 0.15, 0.85, 2.1, 5.2, 2.3, 0).box(0x374151, 10, 0.35, 1.2, -0.2, 0.75, 0);
      for (let i = 0; i < 9; i++) b.box(0x000000, 0.06, 2.5, 2.5, -5 + i * 0.9, 2.35, 0);
      wheelsOf(b, [-4.3, -3.2, 4], 2.2, 0.5);
      return b;
    } },
    moto: { len: 1.9, build(c) {
      const b = new Batch().box(c, 1.3, 0.35, 0.3, 0, 0.62, 0).box(0x334155, 0.35, 0.75, 0.42, -0.15, 1.2, 0);
      b.add(new THREE.IcosahedronGeometry(0.18, 1), c, mat4(-0.1, 1.75, 0));
      for (const x of [-0.62, 0.62]) b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 12).rotateX(Math.PI / 2), 0x16181c, mat4(x, 0.3, 0));
      return b;
    } },
  };
  const geoCache = new Map();
  const vehicle = (kind, color) => {
    const key = kind + color;
    if (!geoCache.has(key)) geoCache.set(key, KINDS[kind].build(color).geometry());
    const g = new THREE.Group();
    const body = new THREE.Mesh(geoCache.get(key), solidMat);
    body.castShadow = body.receiveShadow = true;
    g.add(body);
    const L = KINDS[kind].len / 2;
    const w = kind === 'moto' ? 0 : 0.62;
    for (const [mat, x] of [[headMat, L - 0.02], [tailMat, -L + 0.02]]) {
      const k = `${kind}${x}`;
      if (!geoCache.has(k)) {
        const b = new Batch();
        for (const z of w ? [-w, w] : [0]) b.box(0xffffff, 0.14, 0.18, 0.3, x, kind === 'truck' ? 1 : 0.72, z);
        geoCache.set(k, b.geometry());
      }
      g.add(new THREE.Mesh(geoCache.get(k), mat));
    }
    traffic.add(g);
    return g;
  };
  const COLORS = [0xd94141, 0xf3f4f6, 0x3b6fb5, 0x9aa3ad, 0x2b2f36, 0xe0a526, 0x3f8f63];
  const lanes = [
    { axis: 'x', dir: 1, at: 59, v: 9 }, { axis: 'x', dir: 1, at: 62.9, v: 7.5 },
    { axis: 'x', dir: -1, at: 53, v: 9 }, { axis: 'x', dir: -1, at: 49.1, v: 7.5 },
    { axis: 'z', dir: 1, at: 65.2, v: 6, z1: 46 }, { axis: 'z', dir: -1, at: 69.8, v: 6, z1: 46 },
  ];
  const PLAN = [['car', 'truck', 'car', 'van'], ['moto', 'truck', 'moto', 'car'], ['car', 'car', 'van', 'truck'], ['truck', 'moto', 'car', 'moto'], ['car', 'truck'], ['van', 'moto']];
  let ci = 0;
  lanes.forEach((lane, li) => {
    lane.lo = lane.axis === 'x' ? -200 : -190;
    lane.hi = lane.axis === 'x' ? 200 : lane.z1;
    const span = lane.hi - lane.lo;
    lane.cars = PLAN[li].map((kind, i) => ({
      kind, len: KINDS[kind].len, s: (span * (i + 0.15 + rand() * 0.5)) / PLAN[li].length, v: lane.v,
      obj: vehicle(kind, COLORS[ci++ % COLORS.length]),
    }));
  });
  // Parked vehicles are solid for the robot
  const parked = [];
  const park = (kind, color, x, z, ry) => {
    const g = vehicle(kind, color);
    root.add(g);
    g.position.set(x * M, 0, z * M);
    g.rotation.y = ry;
    const half = KINDS[kind].len / 2;
    const n = kind === 'truck' ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const o = -half + (half * 2 * (i + 0.5)) / n;
      parked.push({ x: x + Math.cos(ry) * o, z: z - Math.sin(ry) * o, r: kind === 'truck' ? 1.35 : 1.05 });
    }
  };
  for (let i = 0; i < 9; i++) {
    if (i % 4 !== 2) park(i % 5 === 3 ? 'van' : 'car', COLORS[(i * 3) % 7], 25.3 + i * 2.6, -20.5, Math.PI / 2);
    if (i % 3 !== 1) park('car', COLORS[(i * 2 + 1) % 7], 25.3 + i * 2.6, -6.5, -Math.PI / 2);
  }
  park('truck', 0xff7a3c, -21.2, -51, Math.PI);
  park('truck', 0x3b6fb5, -21.2, -30, Math.PI);

  // People: body + head instances following closed loops
  const LOOPS = [
    [[-9, 10], [-9, 31], [9, 31], [9, 10]],
    [[-10, -9], [10, -9], [10, 4], [-10, 4]],
    [[-15, 19], [-24, 15], [-36, 22], [-48, 17], [-60, 24], [-48, 19], [-36, 24], [-24, 17]],
    [[21, -2], [51, -2], [51, 9], [21, 9]],
    [[-120, 45], [-10, 45], [-10, 46], [-120, 46]],
    [[16, 23], [24, 27.6], [34, 20.6], [44, 25.6], [34, 19.4], [24, 26.4]],
  ].map((l) => {
    const c = new THREE.CatmullRomCurve3(l.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'catmullrom', 0.15);
    c.arcLengthDivisions = 400;
    return { c, len: c.getLength() };
  });
  const people = Array.from({ length: 26 }, (_, i) => ({ loop: LOOPS[i % LOOPS.length], u: rand(), v: (0.9 + rand() * 0.5) * (i % 2 ? 1 : -1), ph: rand() * 9, x: 0, z: 0 }));
  const torso = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.2 * M, 0.42 * M, 3, 8).translate(0, 1.13 * M, 0), std({}), people.length);
  const limbs = new Batch().box(0x27303f, 0.16, 0.82, 0.16, 0, 0.41, -0.1).box(0x27303f, 0.16, 0.82, 0.16, 0, 0.41, 0.1);
  limbs.add(new THREE.IcosahedronGeometry(0.15, 1), 0xd9a67e, mat4(0, 1.72, 0)).add(new THREE.SphereGeometry(0.17, 10, 6, 0, TAU, 0, 1.5), 0xfacc15, mat4(0, 1.75, 0));
  const limbMesh = new THREE.InstancedMesh(limbs.geometry(), solidMat, people.length);
  people.forEach((_, i) => torso.setColorAt(i, C([0xff7a3c, 0x3b82f6, 0xf3f4f6, 0x22a06b, 0xe2e8f0][i % 5])));
  for (const im of [torso, limbMesh]) {
    im.castShadow = true;
    im.frustumCulled = false;
    traffic.add(im);
  }

  // ---------- Sky ----------
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      zenith: { value: C(0) }, horizon: { value: C(0) }, sunColor: { value: C(0) },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, night: { value: 0 },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `
      uniform vec3 zenith, horizon, sunColor, sunDir; uniform float night; varying vec3 vDir;
      float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(vec3(i,0.)), hash(vec3(i+vec2(1,0),0.)), f.x), mix(hash(vec3(i+vec2(0,1),0.)), hash(vec3(i+1.0,0.)), f.x), f.y); }
      void main(){
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 c = mix(horizon, zenith, pow(smoothstep(0.0, 0.75, h), 0.6));
        float s = max(dot(d, sunDir), 0.0);
        c += sunColor * (pow(s, 900.0) * mix(1.6, 0.7, night) + pow(s, 12.0) * 0.16 * (1.0 - night));
        vec2 q = d.xz / (d.y + 0.12) * 1.6;
        float cl = noise(q) * 0.55 + noise(q * 2.3 + 7.0) * 0.3 + noise(q * 5.1) * 0.15;
        cl = smoothstep(0.58, 0.86, cl) * smoothstep(0.02, 0.25, h);
        c = mix(c, mix(vec3(0.96), horizon, 0.45) * mix(1.0, 0.16, night), cl * 0.6);
        c += vec3(step(0.9985, hash(floor(d * 260.0)))) * night * 0.7 * smoothstep(0.05, 0.3, h) * (1.0 - cl);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  root.add(sky);

  // ---------- Runtime ----------
  const solidCircles = [...trees, ...palms, ...parked];
  let hour = 15;
  let moving = true;
  const robotAhead = (lane, car, rx, rz, rr) => {
    const across = lane.axis === 'x' ? rz - lane.at : rx - lane.at;
    if (Math.abs(across) > 1.2 + rr) return Infinity;
    const along = ((lane.axis === 'x' ? rx : rz) * lane.dir) - (car.pos * lane.dir);
    return along > -car.len / 2 ? along - car.len / 2 - rr : Infinity;
  };
  const dropSeeds = Array.from({ length: DROPS }, (_, i) => ({ a: rand() * TAU, p: rand(), inner: i % 3 === 0 }));

  function update(dt, time, robotX, robotZ, robotR) {
    const rx = robotX / M;
    const rz = robotZ / M;
    const rr = robotR / M;
    for (const b of barriers) {
      const want = Math.hypot(rx - b.x + (b.z > 20 ? 6 : 0), rz - b.z) < 13 ? 1 : 0;
      b.open += Math.sign(want - b.open) * Math.min(Math.abs(want - b.open), dt * 0.9);
      b.arm.rotation.z = -b.open * 1.35;
    }
    dropSeeds.forEach((d, i) => {
      const t = (time * (d.inner ? 0.62 : 0.8) + d.p) % 1;
      const r = d.inner ? t * 1.3 : 3.7 - t * 2.4;
      const y = d.inner ? 2.4 + 7.5 * t * (1 - t) : 0.55 + 8.4 * t * (1 - t);
      drops.setMatrixAt(i, tmpM.makeTranslation((fx + Math.cos(d.a) * r) * M, y * M, (fz + Math.sin(d.a) * r) * M));
    });
    drops.instanceMatrix.needsUpdate = true;
    if (!moving) return;

    for (const lane of lanes) {
      const span = lane.hi - lane.lo;
      for (const car of lane.cars) car.pos = lane.dir > 0 ? lane.lo + car.s : lane.hi - car.s;
      for (const car of lane.cars) {
        let gap = robotAhead(lane, car, rx, rz, rr);
        for (const o of lane.cars) {
          if (o === car) continue;
          const ahead = (o.s - car.s + span) % span;
          gap = Math.min(gap, ahead - (o.len + car.len) / 2);
        }
        const want = lane.v * Math.min(1, Math.max(0, (gap - 1.5) / 8));
        car.v += Math.max(-14 * dt, Math.min(4 * dt, want - car.v));
        if (gap < 1.2) car.v = 0;
        car.s = (car.s + car.v * dt) % span;
        const p = lane.dir > 0 ? lane.lo + car.s : lane.hi - car.s;
        if (lane.axis === 'x') {
          car.obj.position.set(p * M, 0, lane.at * M);
          car.obj.rotation.y = lane.dir > 0 ? 0 : Math.PI;
        } else {
          car.obj.position.set(lane.at * M, 0, p * M);
          car.obj.rotation.y = lane.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
        }
      }
    }
    people.forEach((p, i) => {
      if (Math.hypot(p.x - rx, p.z - rz) > rr + 1.1) p.u = (p.u + (p.v * dt) / p.loop.len + 1) % 1;
      const q = p.loop.c.getPointAt(p.u);
      const t = p.loop.c.getTangentAt(p.u);
      p.x = q.x;
      p.z = q.z;
      const m = mat4(q.x * M, Math.abs(Math.sin(time * 6 + p.ph)) * 2, q.z * M, Math.atan2(-t.z * p.v, t.x * p.v));
      torso.setMatrixAt(i, m);
      limbMesh.setMatrixAt(i, m);
    });
    torso.instanceMatrix.needsUpdate = true;
    limbMesh.instanceMatrix.needsUpdate = true;
  }

  function setTime(h) {
    hour = h;
    const L = lightingAt(h);
    skyMat.uniforms.zenith.value.copy(L.zenith);
    skyMat.uniforms.horizon.value.copy(L.horizon);
    skyMat.uniforms.sunColor.value.copy(L.sun);
    skyMat.uniforms.sunDir.value.copy(L.sunDir);
    skyMat.uniforms.night.value = L.night;
    for (const [mat, k] of nightMats) mat.emissiveIntensity = k * L.night;
    poolMat.opacity = L.night * 0.5;
    pools.visible = L.night > 0.05;
    return L;
  }

  update(0, 0, 0, 0, 60);
  setTime(hour);
  return {
    root,
    update,
    setTime,
    get hour() { return hour; },
    get traffic() { return traffic.visible; },
    setTraffic(on) { moving = on; traffic.visible = on; },
    setDetail(high) { wildMesh.count = high ? wild.length : Math.round(wild.length * 0.45); },
    blocked: (x, z, r) => isBlocked(x, z, r, solidCircles),
    solidCircles,
  };
}
