import { describe, expect, it } from 'vitest';
import { DatePartItems, TimeEdgeItems, TimeUnitItems } from '@leyyo/util-date';
import en from '../src/assets/i18n/en.json' with { type: 'json' };

// Every exported literal value has an en text (the leyyo `txt` rule).
const texts = en as Record<string, Record<string, string> | undefined>;

describe('[3.1] en texts', () => {
  it('[3.1.1] every literal value has a text', () => {
    const check = (fqn: string, items: readonly string[]): void => {
      expect(Object.keys(texts[fqn] ?? {}).sort(), fqn).toEqual([...items].sort());
    };
    check('leyyo.util.TimeUnit', TimeUnitItems);
    check('leyyo.util.DatePart', DatePartItems);
    check('leyyo.util.TimeEdge', TimeEdgeItems);
  });
});
