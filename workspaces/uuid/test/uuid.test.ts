import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { uuidTool } from '@leyyo/util-uuid';

describe('[1.1] uuidTool', () => {
  test('[1.1.1] v4 creates random UUIDs of version 4', () => {
    const first = uuidTool.v4();
    assert.equal(uuidTool.versionOf(first), 4);
    assert.notEqual(uuidTool.v4(), first);
  });

  test('[1.1.2] v7 creates UUIDs of version 7 that sort by time', () => {
    const ids = Array.from({ length: 50 }, () => uuidTool.v7());
    assert.equal(
      ids.every((id) => uuidTool.versionOf(id) === 7),
      true,
    );
    assert.deepEqual([...ids].sort(), ids);
  });

  test('[1.1.3] the nil and the max UUID are valid', () => {
    assert.equal(uuidTool.nil, '00000000-0000-0000-0000-000000000000');
    assert.equal(uuidTool.max, 'ffffffff-ffff-ffff-ffff-ffffffffffff');
    assert.equal(uuidTool.isValid(uuidTool.nil), true);
    assert.equal(uuidTool.isValid(uuidTool.max), true);
  });

  test('[1.1.4] texts that are not UUIDs', () => {
    assert.equal(uuidTool.isValid('not-a-uuid'), false);
    assert.equal(uuidTool.isValid(42), false);
    assert.equal(uuidTool.isValid(undefined), false);
    assert.equal(uuidTool.versionOf('9d4c1a1e-0000'), undefined);
    assert.equal(uuidTool.isValid(uuidTool.v4().toUpperCase()), true);
  });
});
