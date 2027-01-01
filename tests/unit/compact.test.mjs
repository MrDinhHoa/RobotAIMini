import test from 'node:test';
import assert from 'node:assert/strict';
import { COMPACT_DIMS, computeCompactLayout, validateCompactLayout } from '../../src/compactSpecs.js';

test('bản nhỏ nhất: kích thước phủ bì khớp vị trí bánh', () => {
  const d = COMPACT_DIMS;
  assert.equal(d.totalW, 2 * d.tw + d.wheelW);
  assert.equal(d.tw - d.wheelW / 2 - d.bodyW / 2, d.wheelSideGap);
  assert.ok(d.wb + d.wheelR <= d.len / 2, 'bánh không được thò quá đầu xe');
});

test('bản nhỏ nhất: bố trí hợp lệ, và phát hiện khi linh kiện bị đặt chồng nhau', () => {
  const ok = validateCompactLayout();
  assert.deepEqual(ok.warnings, []);
  const bad = computeCompactLayout();
  bad.buck.z += 20; // into the battery
  const res = validateCompactLayout(bad);
  assert.equal(res.valid, false);
  assert.ok(res.warnings.some((w) => w.includes('battery') && w.includes('buck')));
});
