import './domStub.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { AREAS, DRIVE_BOUNDS, M, createEnvironment, lightingAt, timeLabel } from '../../src/environment.js';

const park = createEnvironment();

// Flood fill on a 0.5 m grid: every place the robot can actually drive to from the start
function reachable(radius) {
  const key = (x, z) => `${x},${z}`;
  const seen = new Set([key(0, 0)]);
  const queue = [[0, 0]];
  for (let i = 0; i < queue.length; i++) {
    const [x, z] = queue[i];
    for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) {
      const k = key(x + dx, z + dz);
      if (seen.has(k) || park.blocked((x + dx) * M, (z + dz) * M, radius)) continue;
      seen.add(k);
      queue.push([x + dx, z + dz]);
    }
  }
  return queue;
}

for (const [name, radius] of [['Ø48', 70], ['Ø80 dài 280', 135]]) {
  test(`robot ${name} đi từ vạch xuất phát tới được mọi khu, qua cả hai cổng`, () => {
    const cells = reachable(radius);
    for (const a of AREAS) {
      const best = Math.min(...cells.map(([x, z]) => Math.hypot(x - a.x, z - a.z)));
      assert.ok(best < 27, `${a.name}: gần nhất ${best.toFixed(1)} m`);
    }
    assert.ok(cells.some(([, z]) => z > 50), 'không ra được đường lớn');
    assert.ok(cells.some(([x]) => x > 66), 'không ra được đường số 2');
    for (const [x, z] of cells) {
      assert.ok(x > DRIVE_BOUNDS.x0 && x < DRIVE_BOUNDS.x1 && z > DRIVE_BOUNDS.z0 && z < DRIVE_BOUNDS.z1);
    }
  });
}

test('nhà, hàng rào, đài phun nước chặn robot', () => {
  for (const [x, z] of [[0, -23], [-47, -35], [20, -48], [-30, 42], [0, 21]]) assert.equal(park.blocked(x * M, z * M, 70), true);
});

test('ánh sáng: liên tục theo giờ, đêm bật đèn, trưa tắt đèn', () => {
  assert.equal(lightingAt(12).night, 0);
  assert.equal(lightingAt(22).night, 1);
  for (let h = 0; h < 24; h += 0.05) {
    const a = lightingAt(h);
    const b = lightingAt(h + 0.05);
    assert.ok(Math.abs(a.power - b.power) < 0.12, `nhảy sáng lúc ${h}`);
    assert.ok(a.sunDir.y > 0.1, `mặt trời dưới chân trời lúc ${h}`);
  }
  assert.deepEqual(timeLabel(15), ['15:00', 'Buổi chiều']);
});

test('chạy 60 giây mô phỏng: xe không đâm nhau và dừng lại trước robot', () => {
  for (let i = 0; i < 1800; i++) park.update(1 / 30, i / 30, 0, 59 * M, 70); // robot parked in a lane
  const lanes = new Map();
  park.root.traverse((o) => {
    if (o.isGroup && o.children.length === 3 && Math.abs(o.position.z - 59 * M) < 1 && o.parent.isGroup) lanes.set(o, o.position.x / M);
  });
  const xs = [...lanes.values()].sort((a, b) => a - b);
  assert.ok(xs.length === 4, `số xe trong làn: ${xs.length}`);
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] > 3, `xe chồng nhau: ${xs}`);
  for (const x of xs) assert.ok(Math.abs(x) > 2.5, `xe đè lên robot: ${x}`);
});
