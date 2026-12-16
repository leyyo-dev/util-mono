import { afterEach, describe, test, vi, type Mock } from 'vitest';
import { strict as assert } from 'node:assert';
import { config, testResets } from '@leyyo/core';
import { testMatch } from '@leyyo/core/testing';
import type * as Uuid from 'uuid';
import { UuidConfig, uuidTool } from '@leyyo/util-uuid';

vi.mock('uuid', async (original) => {
  const real = await original<typeof Uuid>();
  return { ...real, v4: vi.fn(real.v4) };
});

afterEach(async () => {
  await testResets.$testRun();
  config.$testReset();
});

describe('reserved UUIDs', () => {
  test('[util-t203] reserved(n) is all zeros but its last 5 hex digits; isReserved tells one', () => {
    const system = uuidTool.reserved(1);
    assert.equal(system, '00000000-0000-0000-0000-000000000001');
    assert.equal(uuidTool.reserved(0xfffff), '00000000-0000-0000-0000-0000000fffff');
    assert.equal(uuidTool.isValid(system), true);
    assert.equal(uuidTool.isReserved(system), true);
    assert.equal(uuidTool.isReserved(system.toUpperCase()), true);
    assert.equal(uuidTool.isReserved('00000000-0000-0000-0000-000000100000'), false);
    assert.equal(uuidTool.isReserved(uuidTool.nil), false);
    assert.equal(uuidTool.isReserved(uuidTool.v4()), false);
    assert.equal(uuidTool.isReserved(uuidTool.v7()), false);
    assert.equal(uuidTool.isReserved(42), false);
  });

  test('[util-t204] a number out of the range is a developer error', () => {
    for (const n of [0, -1, 1.5, 0x100000]) {
      assert.throws(
        () => uuidTool.reserved(n),
        testMatch.error({ code: 'leyyo.uuid.reserved-out-of-range' }),
      );
    }
  });

  test('[util-t205] UUID_RESERVED_DIGITS (reservedDigits) sets the digits', () => {
    config.load();
    config.$testSet(UuidConfig, { reservedDigits: 2 });
    assert.equal(uuidTool.reserved(255), '00000000-0000-0000-0000-0000000000ff');
    assert.equal(uuidTool.isReserved('00000000-0000-0000-0000-000000000100'), false);
    assert.throws(
      () => uuidTool.reserved(256),
      testMatch.error({ code: 'leyyo.uuid.reserved-out-of-range' }),
    );
  });

  test('[util-t206] a generated id in the reserved range is made again; only reserved ones fail', async () => {
    const { v4: real } = await import('uuid');
    const v4 = vi.mocked(real) as unknown as Mock<() => string>;
    const reserved = uuidTool.reserved(7);
    v4.mockReturnValueOnce(reserved).mockReturnValueOnce(reserved);
    assert.equal(uuidTool.isReserved(uuidTool.v4()), false);
    v4.mockReturnValue(reserved);
    assert.throws(() => uuidTool.v4(), testMatch.error({ code: 'leyyo.uuid.reserved-only' }));
    assert.equal(v4.mock.calls.length, 2 + 1 + 5);
  });
});
