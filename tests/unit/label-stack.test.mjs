import test from 'node:test';
import assert from 'node:assert/strict';
import { stackLabel } from '../../src/labelStack.js';

test('xếp nhãn luôn dừng, kể cả khi 24 px bị làm tròn thành 23.999...', () => {
  const y = -12.245800924840484;
  assert.ok(y - (y - 24) < 24, 'số liệu phải gây lỗi làm tròn');
  assert.equal(stackLabel([{ x: 0, y, half: 50 }], 0, y, 50), y - 24);
});

test('nhãn đã xếp không che nhau', () => {
  const placed = [];
  for (let i = 0; i < 6; i++) placed.push({ x: i * 10, y: stackLabel(placed, i * 10, 100 + i, 40), half: 40 });
  for (const a of placed) for (const b of placed) assert.ok(a === b || Math.abs(a.y - b.y) >= 23.5);
});
