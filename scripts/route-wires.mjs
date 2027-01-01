// Finds a collision-free path for every wire inside the robot (negotiated-congestion A*) -> src/wireRoutes.json
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { COMPACT_DIMS as D, padMap, wireObstacles } from '../src/compactSpecs.js';
import { cornerPoints, maxRadius, resample, wirePath } from '../src/wirePath.js';
import { KINDS, WIRES } from '../src/wiring.js';

const P = 1.7; // grid pitch = the thickest cable, so neighbouring wires never overlap
const LO = [-23.8, D.trayTop + 0.9, -46.9];
const HI = [23.8, D.roofY - D.wallThickness - 0.9, 47];
const N = LO.map((v, i) => Math.floor((HI[i] - v) / P) + 1);
const idx = (x, y, z) => x + N[0] * (y + N[1] * z);
const pos = (c) => {
  const x = c % N[0];
  const y = Math.floor(c / N[0]) % N[1];
  const z = Math.floor(c / (N[0] * N[1]));
  return [x, y, z];
};
const world = (c) => pos(c).map((v, i) => LO[i] + v * P);
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

class Heap {
  constructor() { this.k = []; this.v = []; }
  push(key, val) {
    const { k, v } = this;
    let i = k.length;
    k.push(key); v.push(val);
    while (i) {
      const p = (i - 1) >> 1;
      if (k[p] <= key) break;
      k[i] = k[p]; v[i] = v[p]; i = p;
    }
    k[i] = key; v[i] = val;
  }
  pop() {
    const { k, v } = this;
    const out = v[0];
    const key = k.pop();
    const val = v.pop();
    const n = k.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && k[c + 1] < k[c]) c++;
        if (k[c] >= key) break;
        k[i] = k[c]; v[i] = v[c]; i = c;
      }
      k[i] = key; v[i] = val;
    }
    return out;
  }
}

export function routeAll({ maxIter = 60, log = () => {} } = {}) {
  const pads = padMap();
  const obstacles = wireObstacles();
  const total = N[0] * N[1] * N[2];
  const blockedFor = {};
  for (const od of new Set(Object.values(KINDS).map((k) => k.od))) {
    const b = new Uint8Array(total);
    const r = od / 2 - 0.05;
    for (let c = 0; c < total; c++) {
      const w = world(c);
      if (obstacles.some((o) => w.every((v, i) => v > o.min[i] - r && v < o.max[i] + r))) b[c] = 1;
    }
    blockedFor[od] = b;
  }
  // Free cell nearest to the solder point, on the side the pad faces
  const entry = (ref, od) => {
    const { p, n } = pads[ref];
    let best = -1;
    let bd = Infinity;
    for (let c = 0; c < total; c++) {
      if (blockedFor[od][c]) continue;
      const w = world(c);
      const d = w.map((v, i) => v - p[i]);
      const along = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
      if (along < 0.2) continue;
      const side = Math.sqrt(Math.max(0, d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - along * along));
      const s = along + side * 2.5;
      if (s < bd) { bd = s; best = c; }
    }
    if (bd > 9) throw new Error(`Không có chỗ cho dây ra khỏi ${ref} (${bd.toFixed(1)})`);
    return best;
  };
  const jobs = WIRES.map((w) => ({ ...w, od: KINDS[w.kind].od, a: entry(w.from, KINDS[w.kind].od), b: entry(w.to, KINDS[w.kind].od), path: null }));
  const users = Array.from({ length: total }, () => null); // cell -> Map(net -> count)
  const hist = new Float32Array(total);
  const mark = (j, d) => {
    for (const c of j.path) {
      const m = (users[c] ??= new Map());
      const v = (m.get(j.net) || 0) + d;
      if (v) m.set(j.net, v); else m.delete(j.net);
    }
  };
  const g = new Float64Array(total * 7);
  const from = new Int32Array(total * 7);
  const search = (j, pressure) => {
    g.fill(Infinity);
    const goal = pos(j.b);
    const block = blockedFor[j.od];
    const h = (x, y, z) => Math.abs(x - goal[0]) + Math.abs(y - goal[1]) + Math.abs(z - goal[2]);
    const heap = new Heap();
    const s = j.a * 7 + 6;
    g[s] = 0; from[s] = -1;
    heap.push(h(...pos(j.a)), s);
    while (heap.k.length) {
      const st = heap.pop();
      const c = Math.floor(st / 7);
      const dir = st % 7;
      if (c === j.b) {
        const path = [];
        for (let q = st; q >= 0; q = from[q]) path.push(Math.floor(q / 7));
        return path.reverse();
      }
      const [x, y, z] = pos(c);
      for (let d = 0; d < 6; d++) {
        const nx = x + DIRS[d][0], ny = y + DIRS[d][1], nz = z + DIRS[d][2];
        if (nx < 0 || ny < 0 || nz < 0 || nx >= N[0] || ny >= N[1] || nz >= N[2]) continue;
        const nc = idx(nx, ny, nz);
        if (block[nc]) continue;
        const u = users[nc];
        const others = u ? u.size - (u.has(j.net) ? 1 : 0) : 0;
        const cost = (1 + hist[nc]) * (1 + others * pressure) + (u?.has(j.net) ? 0.6 : 0) + (dir !== 6 && dir !== d ? 1.5 : 0);
        const ns = nc * 7 + d;
        const ng = g[st] + cost;
        if (ng < g[ns]) {
          g[ns] = ng; from[ns] = st;
          heap.push(ng + h(nx, ny, nz), ns);
        }
      }
    }
    throw new Error(`Không có đường cho dây ${j.from} → ${j.to}`);
  };
  let over = [];
  for (let it = 0; it < maxIter; it++) {
    for (const j of jobs) {
      // After the first pass only wires that still share a cell are ripped up
      if (it && !j.path.some((c) => users[c].size > 1)) continue;
      if (j.path) mark(j, -1);
      j.path = search(j, 0.6 * 1.5 ** it);
      mark(j, 1);
    }
    over = users.flatMap((u, c) => (u && u.size > 1 ? [c] : []));
    log(`vòng ${it + 1}: ${over.length} ô bị trùng`);
    if (!over.length) break;
    for (const c of over) hist[c] += 1;
  }
  if (over.length) throw new Error(`Còn ${over.length} ô có 2 dây khác nhau: ${over.map((c) => world(c).map((v) => v.toFixed(0)) + ' ' + [...users[c].keys()]).join(' | ')}`);

  const r2 = (v) => +v.toFixed(2);
  const wires = jobs.map((j) => {
    const pts = [pads[j.from].p, ...j.path.map(world), pads[j.to].p].map((p) => p.map(r2));
    // Drop the points in the middle of straight runs
    const keep = pts.filter((p, i) => {
      if (!i || i === pts.length - 1) return true;
      const a = pts[i - 1], b = pts[i + 1];
      return [0, 1, 2].some((k) => Math.abs((p[k] - a[k]) - (b[k] - p[k])) > 0.02);
    });
    return { id: j.id, net: j.net, od: j.od, pts: keep, r: keep.slice(1, -1).map(() => 0) };
  });

  // Bend every corner as softly as the free space allows, like a hand-laid wire
  const shape = wires.map((w) => resample(wirePath(w.pts, w.r), 0.6));
  const clear = (w, points, i) => {
    const rad = w.od / 2 - 0.08;
    const joint = [w.pts[0], w.pts.at(-1)];
    for (const p of points) {
      if (joint.some((e) => Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) < 1)) continue;
      if (obstacles.some((o) => p.every((v, a) => v > o.min[a] - rad && v < o.max[a] + rad))) return false;
      for (let k = 0; k < wires.length; k++) {
        if (k === i || wires[k].net === w.net) continue;
        const min = (w.od + wires[k].od) / 2 + 0.06; // sampling error included
        const box = wires[k].box;
        if (p.some((v, a) => v < box[0][a] - min || v > box[1][a] + min)) continue;
        if (shape[k].some((q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 < min * min)) return false;
      }
    }
    return true;
  };
  for (const w of wires) w.box = [0, 1].map((m) => [0, 1, 2].map((a) => Math[m ? 'max' : 'min'](...w.pts.map((p) => p[a]))));
  wires.forEach((w, i) => {
    for (let c = 1; c < w.pts.length - 1; c++) {
      const most = Math.min(7, maxRadius(w.pts, c));
      for (const f of [1, 0.75, 0.55, 0.4, 0.25, 0.12]) {
        const r = Math.floor(most * f * 100) / 100;
        if (!clear(w, cornerPoints(w.pts, c, r, 10), i)) continue;
        w.r[c - 1] = r;
        break;
      }
    }
    shape[i] = resample(wirePath(w.pts, w.r), 0.6);
  });
  const length = (p) => p.slice(1).reduce((s, q, i) => s + Math.hypot(...q.map((v, k) => v - p[i][k])), 0);
  return wires.map(({ id, pts, r }) => ({ id, len: Math.round(length(wirePath(pts, r))), pts, r }));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const routes = routeAll({ log: console.log });
  writeFileSync(new URL('../src/wireRoutes.json', import.meta.url), `[\n${routes.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`);
  console.log(`${routes.length} dây, tổng ${routes.reduce((s, r) => s + r.len, 0)} mm`);
}
