import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { DeveloperError } from '@leyyo/core';
import { Either } from '@leyyo/util-either';

describe('Either', () => {
  test('[util-t96] first holds the first choice', () => {
    const either = Either.first<number, Error>(7);
    assert.equal(either.status, 'first');
    assert.equal(either.isFirst, true);
    assert.equal(either.isSecond, false);
    assert.equal(either.first, 7);
    assert.equal(either.second, undefined);
    assert.deepEqual(either.fold(), { status: 'first', first: 7 });
  });

  test('[util-t97] second holds the second choice', () => {
    const error = new DeveloperError('test.either.failed');
    const either = Either.second<DeveloperError, number>(error);
    assert.equal(either.status, 'second');
    assert.equal(either.isFirst, false);
    assert.equal(either.isSecond, true);
    assert.equal(either.first, undefined);
    assert.equal(either.second, error);
    assert.deepEqual(either.fold(), { status: 'second', second: error });
  });

  test('[util-t98] an undefined choice is still that choice', () => {
    const either = Either.first(undefined);
    assert.equal(either.isFirst, true);
    assert.deepEqual(either.fold(), { status: 'first', first: undefined });
  });
});
