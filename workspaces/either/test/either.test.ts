import { describe, expect, it } from 'vitest';
import { DeveloperError } from '@leyyo/core';
import { Either } from '@leyyo/util-either';

describe('[1.1] Either', () => {
  it('[1.1.1] first holds the first choice', () => {
    const either = Either.first<number, Error>(7);
    expect(either.status).toBe('first');
    expect(either.isFirst).toBe(true);
    expect(either.isSecond).toBe(false);
    expect(either.first).toBe(7);
    expect(either.second).toBeUndefined();
    expect(either.fold()).toEqual({ status: 'first', first: 7 });
  });

  it('[1.1.2] second holds the second choice', () => {
    const error = new DeveloperError('test.either.failed');
    const either = Either.second<DeveloperError, number>(error);
    expect(either.status).toBe('second');
    expect(either.isFirst).toBe(false);
    expect(either.isSecond).toBe(true);
    expect(either.first).toBeUndefined();
    expect(either.second).toBe(error);
    expect(either.fold()).toEqual({ status: 'second', second: error });
  });

  it('[1.1.3] an undefined choice is still that choice', () => {
    const either = Either.first(undefined);
    expect(either.isFirst).toBe(true);
    expect(either.fold()).toEqual({ status: 'first', first: undefined });
  });
});
