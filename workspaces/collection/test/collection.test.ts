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
