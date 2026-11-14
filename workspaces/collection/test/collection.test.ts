import { describe, expect, it } from 'vitest';
import { DeveloperError } from '@leyyo/core';
import { collection, ItemKey, ItemOrder } from '@leyyo/util-collection';

@ItemKey('id')
@ItemOrder('name')
class Product {
  constructor(
    readonly id: number,
    readonly name: string,
  ) {}
}

@ItemKey((s: Sku) => s.code.toLowerCase())
@ItemOrder((a: Sku, b: Sku) => b.code.localeCompare(a.code))
class Sku {
  constructor(readonly code: string) {}
}

class Plain {
  constructor(readonly id: number) {}
}

class Special extends Product {}

const pen = new Product(1, 'pen');
const ink = new Product(2, 'ink');
const box = new Product(3, 'box');

describe('[1.1] keys', () => {
  it('[1.1.1] unique and isDuplicated by @ItemKey, by `by` or by the item', () => {
    const again = new Product(1, 'pen again');
    expect(collection.unique([pen, ink, again])).toEqual([pen, ink]);
    expect(collection.isDuplicated([pen, ink, again])).toBe(true);
    expect(collection.unique([pen, again], (p) => p.name)).toEqual([pen, again]);
    expect(collection.unique([1, 2, 2, Number.NaN, Number.NaN])).toEqual([1, 2, Number.NaN]);
    expect(collection.unique([new Sku('A'), new Sku('a')])).toHaveLength(1);
  });

  it('[1.1.2] instances of a class without @ItemKey are compared by themselves', () => {
    expect(collection.unique([new Plain(1), new Plain(1)])).toHaveLength(2);
  });

  it('[1.1.3] subclasses inherit the key', () => {
    expect(collection.unique([new Special(1, 'a'), new Special(1, 'b')])).toHaveLength(1);
  });

  it('[1.1.4] intersection, difference and union', () => {
    const copy = new Product(2, 'ink copy');
    expect(collection.intersection([pen, ink], [copy, box])).toEqual([ink]);
    expect(collection.difference([pen, ink], [copy])).toEqual([pen]);
    expect(collection.union([[pen, ink], [copy, box], [pen]])).toEqual([pen, ink, box]);
    expect(collection.intersection([1.2, 2.5, 3.1], [3.4], Math.floor)).toEqual([3.1]);
  });

  it('[1.1.5] includesAny and includesEvery', () => {
    expect(collection.includesAny([pen, ink], [new Product(2, 'x'), box])).toBe(true);
    expect(collection.includesEvery([pen, ink], [new Product(2, 'x'), box])).toBe(false);
    expect(collection.includesEvery(['a', 'b', 'c'], ['c', 'a'])).toBe(true);
    expect(collection.includesAny([], ['a'])).toBe(false);
  });

  it('[1.1.6] toMap and orderByKeys', () => {
    expect(collection.toMap([pen, ink]).get(2)).toBe(ink);
    expect(collection.orderByKeys([pen, ink, box], [3, 1])).toEqual([box, pen, ink]);
    expect(collection.orderByKeys(['b', 'a'], ['a', 'b'])).toEqual(['a', 'b']);
  });
});

describe('[1.2] order', () => {
  it('[1.2.1] sort by @ItemOrder, by a compare function or naturally', () => {
    expect(collection.sort([pen, ink, box])).toEqual([box, ink, pen]);
    expect(collection.sort([new Sku('a'), new Sku('c'), new Sku('b')]).map((s) => s.code)).toEqual([
      'c',
      'b',
      'a',
    ]);
    expect(collection.sort([pen, box], (a, b) => b.id - a.id)).toEqual([box, pen]);
  });

  it('[1.2.2] the natural order of mixed values', () => {
    const date = new Date(0);
    expect(collection.sort([undefined, 'b', 10, 2n, date, 'a', 1, true])).toEqual([
      1,
      2n,
      10,
      'a',
      'b',
      date,
      true,
      undefined,
    ]);
    const input = [3, 1, 2];
    expect(collection.sort(input)).toEqual([1, 2, 3]);
    expect(input).toEqual([3, 1, 2]);
  });

  it('[1.2.3] shuffle keeps every item', () => {
    const items = Array.from({ length: 20 }, (_, index) => index);
    expect(collection.sort(collection.shuffle(items))).toEqual(items);
  });
});

describe('[1.3] objects', () => {
  it('[1.3.1] isEqual compares deeply and keyed instances by their key', () => {
    expect(collection.isEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBe(true);
    expect(collection.isEqual({ a: 1 }, { a: 2 })).toBe(false);
    expect(collection.isEqual({ item: pen }, { item: new Product(1, 'renamed') })).toBe(true);
    expect(collection.isEqual(pen, new Special(1, 'pen'))).toBe(false);
    expect(collection.isEqual(new Plain(1), new Plain(1))).toBe(true);
  });

  it('[1.3.2] get reads a path', () => {
    const value = { a: { b: [{ c: 7 }] } };
    expect(collection.get(value, 'a.b[0].c')).toBe(7);
    expect(collection.get(value, ['a', 'b', 0, 'c'])).toBe(7);
    expect(collection.get(value, 'a.x.y')).toBeUndefined();
  });

  it('[1.3.3] sortKeys, deep by default', () => {
    const sorted = collection.sortKeys({ b: 1, a: { d: [{ f: 1, e: 2 }], c: 3 } });
    expect(JSON.stringify(sorted)).toBe('{"a":{"c":3,"d":[{"e":2,"f":1}]},"b":1}');
    const shallow = collection.sortKeys({ b: 1, a: { d: 1, c: 2 } }, { isDeep: false });
    expect(JSON.stringify(shallow)).toBe('{"a":{"d":1,"c":2},"b":1}');
    expect(collection.sortKeys(pen)).toBe(pen);
  });
});

describe('[1.4] developer errors', () => {
  it('[1.4.1] a key or an order that is neither a property name nor a function', () => {
    const errorOf = (fn: () => unknown): string | undefined => {
      try {
        fn();
      } catch (e) {
        return e instanceof DeveloperError ? e.code : 'other';
      }
      return undefined;
    };
    expect(
      errorOf(() => {
        @ItemKey('')
        class Empty {}
        return Empty;
      }),
    ).toBe('leyyo.util.collection.invalid-item-key');
    expect(
      errorOf(() => {
        @ItemOrder(7 as unknown as string)
        class Wrong {}
        return Wrong;
      }),
    ).toBe('leyyo.util.collection.invalid-item-order');
  });
});

describe('[1.5] equality options', () => {
  const ref = { shouldCompareInstancesByReference: true } as const;

  it('[1.5.1] shouldMatchBigint makes 5 and 5n equal, also nested', () => {
    expect(collection.isEqual(5, 5n)).toBe(false);
    expect(collection.isEqual(5, 5n, { shouldMatchBigint: true })).toBe(true);
    expect(collection.isEqual([{ x: 5 }], [{ x: 5n }], { shouldMatchBigint: true })).toBe(true);
    expect(collection.isEqual(5.5, 5n, { shouldMatchBigint: true })).toBe(false);
  });

  it('[1.5.2] shouldCompareInstancesByReference', () => {
    const plain = new Plain(1);
    expect(collection.isEqual(new Plain(1), new Plain(1), ref)).toBe(false);
    expect(collection.isEqual(plain, plain, ref)).toBe(true);
    expect(collection.isEqual(Object('a'), 'a', ref)).toBe(false);
    expect(collection.isEqual(new Uint8Array([1]), new Uint8Array([1]), ref)).toBe(false);
    expect(collection.isEqual({ a: [new Date(0)] }, { a: [new Date(0)] }, ref)).toBe(true);
    expect(collection.isEqual(pen, new Product(1, 'other'), ref)).toBe(true);
  });

  it('[1.5.3] compare decides first', () => {
    const invalidDatesDiffer = (a: unknown, b: unknown): boolean | undefined =>
      a instanceof Date && b instanceof Date && Number.isNaN(a.getTime()) ? false : undefined;
    const invalid = (): Date => new Date('x');
    expect(collection.isEqual(invalid(), invalid())).toBe(true);
    expect(collection.isEqual(invalid(), invalid(), { compare: invalidDatesDiffer })).toBe(false);
    expect(collection.isEqual([invalid()], [invalid()], { compare: invalidDatesDiffer })).toBe(
      false,
    );
  });

  it('[1.5.4] a value is equal to itself whatever compare says; regexps by value', () => {
    const never = (a: unknown): boolean | undefined => (a instanceof Date ? false : undefined);
    const date = new Date('x');
    expect(collection.isEqual(date, date, { compare: never })).toBe(true);
    expect(collection.isEqual([date], [date], { compare: never })).toBe(true);
    expect(collection.isEqual(/a/g, /a/g, ref)).toBe(true);
    expect(collection.isEqual(/a/g, /a/i, ref)).toBe(false);
  });
});

describe('[1.6] deep keys', () => {
  it('[1.6.1] by-methods compare deeply with deepKey', () => {
    const deep = collection.deepKey();
    expect(collection.unique([{ a: 1 }, { a: 1 }, { a: 2 }], deep)).toEqual([{ a: 1 }, { a: 2 }]);
    expect(collection.isDuplicated([{ a: [1] }, { a: [1] }], deep)).toBe(true);
    expect(collection.difference([{ a: 1 }, { b: 2 }], [{ b: 2 }], deep)).toEqual([{ a: 1 }]);
    expect(collection.includesEvery([{ a: 1 }, { b: 2 }], [{ b: 2 }], deep)).toBe(true);
    expect(
      collection.unique([5, 5n], collection.deepKey({ shouldMatchBigint: true })),
    ).toHaveLength(1);
  });

  it('[1.6.2] two values have the same deep key exactly when isEqual finds them equal', () => {
    const sym = Symbol('s');
    const shared = new Plain(9);
    const values: unknown[] = [
      undefined,
      null,
      0,
      -0,
      5,
      5n,
      5.5,
      Number.NaN,
      '5',
      'a',
      Object('a'),
      true,
      new Date(0),
      new Date('x'),
      /a/g,
      /a/i,
      [1, 2],
      [2, 1],
      [1, [2]],
      { a: 1, b: 2 },
      { b: 2, a: 1 },
      { a: undefined },
      {},
      { [sym]: 1 },
      new Map([[1, { a: 1 }]]),
      new Map([[1, { a: 2 }]]),
      new Set([1, 2]),
      new Set([2, 1]),
      new Set([{ a: 1 }]),
      new Uint8Array([1]),
      new Int8Array([1]),
      new Plain(1),
      new Plain(1),
      shared,
      { p: shared },
      pen,
      new Product(1, 'other'),
      new Special(1, 'pen'),
      new Error('a'),
      new Error('b'),
    ];
    const optionSets = [
      {},
      { shouldMatchBigint: true },
      { shouldCompareInstancesByReference: true },
      { shouldMatchBigint: true, shouldCompareInstancesByReference: true },
    ];
    for (const options of optionSets) {
      const key = collection.deepKey(options);
      for (const a of values) {
        for (const b of values) {
          expect(key(a) === key(b), `${String(a)} / ${String(b)} ${JSON.stringify(options)}`).toBe(
            collection.isEqual(a, b, options),
          );
        }
      }
    }
  });

  it('[1.6.3] cycles do not loop', () => {
    const loop: Record<string, unknown> = { a: 1 };
    loop['self'] = loop;
    expect(collection.deepKey()(loop)).toContain('#');
  });
});

describe('[1.7] text order', () => {
  it('[1.7.1] code point by default, a language with a collator', () => {
    const texts = ['b', 'Z', 'ä', 'a', 'B', 'z'];
    expect(collection.sort(texts)).toEqual(['B', 'Z', 'a', 'b', 'z', 'ä']);
    expect(collection.sort(texts, { collator: new Intl.Collator('en') })).toEqual([
      'a',
      'ä',
      'b',
      'B',
      'z',
      'Z',
    ]);
  });

  it('[1.7.2] @ItemOrder by a property follows the collator too', () => {
    const items = [new Product(1, 'b'), new Product(2, 'ä'), new Product(3, 'a')];
    expect(
      collection.sort(items, { collator: new Intl.Collator('en') }).map((p) => p.name),
    ).toEqual(['a', 'ä', 'b']);
  });
});

describe('[1.8] NaN', () => {
  it('[1.8.1] NaN and invalid dates go after the other values, before undefined, wherever they start', () => {
    const invalid = new Date(Number.NaN);
    const day = new Date(0);
    const expected = [1, 2, 3, day, Number.NaN, invalid, undefined];
    for (const items of [
      [Number.NaN, 3, undefined, 1, invalid, 2, day],
      [3, 1, Number.NaN, 2, day, undefined, invalid],
      [invalid, 2, 3, Number.NaN, 1, day, undefined],
    ]) {
      const sorted = collection.sort(items);
      expect(sorted.slice(0, 4)).toEqual(expected.slice(0, 4));
      expect(Number.isNaN(sorted[4]) || sorted[4] === invalid).toBe(true);
      expect(Number.isNaN(sorted[5]) || sorted[5] === invalid).toBe(true);
      expect(sorted[6]).toBeUndefined();
    }
  });
});
