import { describe, expect, it } from 'vitest';
import { uuidTool } from '@leyyo/util-uuid';

describe('[1.1] uuidTool', () => {
  it('[1.1.1] v4 creates random UUIDs of version 4', () => {
    const first = uuidTool.v4();
    expect(uuidTool.versionOf(first)).toBe(4);
    expect(uuidTool.v4()).not.toBe(first);
  });

  it('[1.1.2] v7 creates UUIDs of version 7 that sort by time', () => {
    const ids = Array.from({ length: 50 }, () => uuidTool.v7());
    expect(ids.every((id) => uuidTool.versionOf(id) === 7)).toBe(true);
    expect([...ids].sort()).toEqual(ids);
  });

  it('[1.1.3] the nil and the max UUID are valid', () => {
    expect(uuidTool.nil).toBe('00000000-0000-0000-0000-000000000000');
    expect(uuidTool.max).toBe('ffffffff-ffff-ffff-ffff-ffffffffffff');
    expect(uuidTool.isValid(uuidTool.nil)).toBe(true);
    expect(uuidTool.isValid(uuidTool.max)).toBe(true);
  });

  it('[1.1.4] texts that are not UUIDs', () => {
    expect(uuidTool.isValid('not-a-uuid')).toBe(false);
    expect(uuidTool.isValid(42)).toBe(false);
    expect(uuidTool.isValid(undefined)).toBe(false);
    expect(uuidTool.versionOf('9d4c1a1e-0000')).toBeUndefined();
    expect(uuidTool.isValid(uuidTool.v4().toUpperCase())).toBe(true);
  });
});
