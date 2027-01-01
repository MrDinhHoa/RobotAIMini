import './domStub.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { COMPACT_DIMS, computeCompactLayout, padMap, validateCompactLayout, wireObstacles } from '../../src/compactSpecs.js';
import { buildCompactRobot } from '../../src/compactBuilder.js';
import { resample, wirePath } from '../../src/wirePath.js';
import { KINDS, WIRES } from '../../src/wiring.js';
import routes from '../../src/wireRoutes.json' with { type: 'json' };
import { routeAll } from '../../scripts/route-wires.mjs';

test('kích thước phủ bì khớp vị trí bánh', () => {
  const d = COMPACT_DIMS;
  assert.equal(d.totalW, 2 * d.tw + d.wheelW);
  assert.equal(d.tw - d.wheelW / 2 - d.bodyW / 2, d.wheelSideGap);
  assert.equal(d.len, d.wheelbase + d.wheelDia);
});

test('bố trí hợp lệ, và phát hiện khi linh kiện bị đặt chồng nhau', () => {
  assert.deepEqual(validateCompactLayout().warnings, []);
  const bad = computeCompactLayout();
  bad.buck.z -= 6; // into the motor driver
  const res = validateCompactLayout(bad);
  assert.equal(res.valid, false);
  assert.ok(res.warnings.some((w) => w.includes('driver1') && w.includes('buck')));
});

// Triangle-exact check between every pair of modules, the printed shell included
function interference(shift = null) {
  const robot = buildCompactRobot();
  const mods = [];
  const collect = (obj, name) => {
    obj.traverse((m) => {
      if (!m.isMesh || !m.visible) return;
      const geo = m.geometry.clone().applyMatrix4(m.matrixWorld);
      geo.computeBoundingBox();
      mods.push({ name, geo, box: geo.boundingBox });
    });
  };
  if (shift) for (const g of [robot.gDeck2, robot.gHead]) g.children.forEach((c) => { if (c.userData.mod === shift[0]) c.position.add(shift[1]); });
  robot.root.updateMatrixWorld(true);
  for (const g of [robot.gDrive, robot.gDeck1, robot.gDeck2, robot.gHead]) g.children.forEach((c) => collect(c, c.userData.mod));
  collect(robot.gShell, 'shell');
  const hits = new Set();
  const I = new THREE.Matrix4();
  for (let i = 0; i < mods.length; i++) for (let j = i + 1; j < mods.length; j++) {
    const [a, b] = [mods[i], mods[j]];
    if (a.name === b.name) continue;
    const o = a.box.clone().intersect(b.box);
    if (o.isEmpty()) continue;
    const s = o.getSize(new THREE.Vector3());
    if (Math.min(s.x, s.y, s.z) < 0.02) continue;
    a.bvh ??= new MeshBVH(a.geo);
    if (a.bvh.intersectsGeometry(b.geo, I)) hits.add([a.name, b.name].sort().join(' x '));
  }
  return [...hits].sort();
}
test('mô hình 3D: không có hai linh kiện nào cắt nhau (kiểm tra từng tam giác)', () => {
  // Each motor shaft sits inside its own wheel hub
  assert.deepEqual(interference().filter((h) => !/^motor_(..) x wheel_\1$/.test(h)), []);
  assert.ok(interference(['speaker', new THREE.Vector3(0, 0, 18)]).includes('mic x speaker'), 'đối chứng không bị phát hiện');
});

test('dây: đường đi đã lưu đúng với bố trí hiện tại', () => {
  assert.deepEqual(routes, routeAll(), 'chạy lại: npm run route');
});

test('dây: mỗi sợi nối đúng hai điểm hàn, không xuyên linh kiện, không đè dây khác mạch', () => {
  const pads = padMap();
  const solids = wireObstacles();
  const samples = WIRES.map((w) => {
    const { pts, r } = routes[w.id - 1];
    for (const [ref, p] of [[w.from, pts[0]], [w.to, pts.at(-1)]]) {
      assert.ok(Math.hypot(...p.map((v, i) => v - pads[ref].p[i])) < 0.02, `${ref} lệch điểm hàn`);
    }
    const near = (p, a, b) => { // on the straight stub between the pad and the routing grid
      const d = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]);
      return d(p, a) + d(p, b) < d(a, b) + 0.5;
    };
    return resample(wirePath(pts, r), 0.4).map((p) => ({ p, leg: near(p, pts[0], pts[1]) || near(p, pts.at(-1), pts.at(-2)) }));
  });
  WIRES.forEach((w, i) => {
    const r = KINDS[w.kind].od / 2 - 0.1;
    for (const { p, leg } of samples[i]) {
      // The last millimetre is the solder joint itself
      if (leg && [w.from, w.to].some((ref) => Math.hypot(...p.map((v, a) => v - pads[ref].p[a])) < 1)) continue;
      const hit = solids.find((o) => p.every((v, a) => v > o.min[a] - (leg ? 0 : r) + 1e-6 && v < o.max[a] + (leg ? 0 : r) - 1e-6));
      assert.ok(!hit, `dây ${w.from} → ${w.to} xuyên ${hit?.name} tại ${p.map((v) => v.toFixed(1))}`);
    }
  });
  for (let i = 0; i < WIRES.length; i++) for (let j = i + 1; j < WIRES.length; j++) {
    if (WIRES[i].net === WIRES[j].net) continue;
    const min = (KINDS[WIRES[i].kind].od + KINDS[WIRES[j].kind].od) / 2 - 0.05;
    for (const a of samples[i]) for (const b of samples[j]) {
      if (a.leg || b.leg) continue;
      const d = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]);
      assert.ok(d >= min, `dây ${WIRES[i].from} đè ${WIRES[j].from} (${d.toFixed(2)} mm)`);
    }
  }
});
