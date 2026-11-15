import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { getFqn } from '@leyyo/core';
import { DatePartItems, TimeEdgeItems, TimeUnitItems } from '@leyyo/util-date';
import en from '../src/assets/i18n/en.json' with { type: 'json' };

// Every exported literal value has an en text under its registered FQN (the leyyo `txt` rule).
const texts = en as Record<string, Record<string, string> | undefined>;

describe('[3.1] en texts', () => {
  test('[3.1.1] every literal value has a text', () => {
    const check = (items: readonly string[]): void => {
      const fqn = getFqn(items) ?? '';
      assert.notEqual(fqn, '');
      assert.deepEqual(Object.keys(texts[fqn] ?? {}).sort(), [...items].sort(), fqn);
    };
    check(TimeUnitItems);
    check(DatePartItems);
    check(TimeEdgeItems);
  });
});
