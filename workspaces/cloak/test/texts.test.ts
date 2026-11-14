import { describe, expect, it } from 'vitest';
import { getFqn } from '@leyyo/core';
import { CloakKindItems } from '@leyyo/util-cloak';
import en from '../src/assets/i18n/en.json' with { type: 'json' };

// Every exported literal value has an en text under its registered FQN (the leyyo `txt` rule).
const texts = en as Record<string, Record<string, string> | undefined>;

describe('[3.1] en texts', () => {
  it('[3.1.1] every literal value has a text', () => {
    const fqn = getFqn(CloakKindItems) ?? '';
    expect(fqn).toBe('leyyo.util.cloak.CloakKind');
    expect(Object.keys(texts[fqn] ?? {}).sort()).toEqual([...CloakKindItems].sort());
  });
});
