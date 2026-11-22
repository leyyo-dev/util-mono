import { describe, test, vi } from 'vitest';
import { strict as assert } from 'node:assert';
import { packageGuard, type DeveloperError } from '@leyyo/core';
import { testTool } from '@leyyo/core/testing';
import '@leyyo/util-enveloper';

describe('one copy per process', () => {
  test('[util-t115] the key is set on globalThis under the shared symbol', () => {
    assert.equal(
      (globalThis as Record<symbol, unknown>)[Symbol.for('@leyyo/util-enveloper/registry')],
      true,
    );
    assert.equal(packageGuard.has('@leyyo/util-enveloper'), true);
  });

  test('[util-t116] importing the package again throws a duplicate-package error with its name', async () => {
    vi.resetModules();
    packageGuard.$testReset('@leyyo/core');
    packageGuard.$testReset('@leyyo/util-either');
    const error = await testTool.rejectionOf(import('@leyyo/util-enveloper'));
    assert.equal((error as DeveloperError).code, 'leyyo.core.package.duplicate');
    assert.equal((error as DeveloperError).params['packageName'], '@leyyo/util-enveloper');
  });
});
