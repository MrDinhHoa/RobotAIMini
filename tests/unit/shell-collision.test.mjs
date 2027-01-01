import test from 'node:test';
import assert from 'node:assert/strict';
import { shellInterference } from './collision.mjs';

for (const wheelDia of [60, 80]) {
  for (const len of [180, 220, 280]) {
    test(`vỏ không cắt linh kiện: Ø${wheelDia}, dài ${len}mm`, () => {
      assert.deepEqual(shellInterference({ wheelDia, len }).found, []);
    });
  }
  test(`tách tầng 95mm: các cụm rời nhau, Ø${wheelDia}`, () => {
    const { found, gaps } = shellInterference({ wheelDia, len: 220 }, 95);
    assert.deepEqual(found, []);
    assert.ok(gaps.shellToHead > 0 && gaps.deck2ToShell > 0, JSON.stringify(gaps));
  });
}

test('đối chứng: dịch vỏ 3mm theo mỗi trục phải bị phát hiện', () => {
  for (const off of [[3, 0, 0], [0, 3, 0], [0, -3, 0], [0, 0, 3], [0, 0, -3]]) {
    const { found } = shellInterference({ wheelDia: 60, len: 220 }, 0, off);
    assert.ok(found.length > 0, `không phát hiện va chạm khi dịch ${off}`);
  }
});
