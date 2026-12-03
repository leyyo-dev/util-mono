import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { testTool } from '@leyyo/core/testing';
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

describe('keys', () => {
  test('[util-t56] unique and isDuplicated by @ItemKey, by `by` or by the item', () => {
    const again = new Product(1, 'pen again');
    assert.deepEqual(collection.unique([pen, ink, again]), [pen, ink]);
    assert.equal(collection.isDuplicated([pen, ink, again]), true);
    assert.deepEqual(
      collection.unique([pen, again], (p) => p.name),
      [pen, again],
    );
    assert.deepEqual(collection.unique([1, 2, 2, Number.NaN, Number.NaN]), [1, 2, Number.NaN]);
    assert.equal(collection.unique([new Sku('A'), new Sku('a')]).length, 1);
  });

  test('[util-t57] instances of a class without @ItemKey are compared by themselves', () => {
    assert.equal(collection.unique([new Plain(1), new Plain(1)]).length, 2);
  });

  test('[util-t58] subclasses inherit the key', () => {
    assert.equal(collection.unique([new Special(1, 'a'), new Special(1, 'b')]).length, 1);
  });

  test('[util-t59] intersection, difference and union', () => {
    const copy = new Product(2, 'ink copy');
    assert.deepEqual(collection.intersection([pen, ink], [copy, box]), [ink]);
    assert.deepEqual(collection.difference([pen, ink], [copy]), [pen]);
    assert.deepEqual(collection.union([[pen, ink], [copy, box], [pen]]), [pen, ink, box]);
    assert.deepEqual(collection.intersection([1.2, 2.5, 3.1], [3.4], Math.floor), [3.1]);
  });

  test('[util-t60] includesAny and includesEvery', () => {
    assert.equal(collection.includesAny([pen, ink], [new Product(2, 'x'), box]), true);
    assert.equal(collection.includesEvery([pen, ink], [new Product(2, 'x'), box]), false);
    assert.equal(collection.includesEvery(['a', 'b', 'c'], ['c', 'a']), true);
    assert.equal(collection.includesAny([], ['a']), false);
  });

  test('[util-t61] toMap and orderByKeys', () => {
    assert.equal(collection.toMap([pen, ink]).get(2), ink);
    assert.deepEqual(collection.orderByKeys([pen, ink, box], [3, 1]), [box, pen, ink]);
    assert.deepEqual(collection.orderByKeys(['b', 'a'], ['a', 'b']), ['a', 'b']);
  });
});

describe('order', () => {
  test('[util-t62] sort by @ItemOrder, by a compare function or naturally', () => {
    assert.deepEqual(collection.sort([pen, ink, box]), [box, ink, pen]);
    assert.deepEqual(
      collection.sort([new Sku('a'), new Sku('c'), new Sku('b')]).map((s) => s.code),
      ['c', 'b', 'a'],
    );
    assert.deepEqual(
      collection.sort([pen, box], (a, b) => b.id - a.id),
      [box, pen],
    );
  });

  test('[util-t63] the natural order of mixed values', () => {
    const date = new Date(0);
    assert.deepEqual(collection.sort([undefined, 'b', 10, 2n, date, 'a', 1, true]), [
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
    assert.deepEqual(collection.sort(input), [1, 2, 3]);
    assert.deepEqual(input, [3, 1, 2]);
  });

  test('[util-t64] shuffle keeps every item', () => {
    const items = Array.from({ length: 20 }, (_, index) => index);
    assert.deepEqual(collection.sort(collection.shuffle(items)), items);
  });
});

describe('objects', () => {
  test('[util-t65] isEqual compares deeply and keyed instances by their key', () => {
    assert.equal(collection.isEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }), true);
    assert.equal(collection.isEqual({ a: 1 }, { a: 2 }), false);
    assert.equal(collection.isEqual({ item: pen }, { item: new Product(1, 'renamed') }), true);
    assert.equal(collection.isEqual(pen, new Special(1, 'pen')), false);
    assert.equal(collection.isEqual(new Plain(1), new Plain(1)), true);
  });

  test('[util-t66] get reads a path', () => {
    const value = { a: { b: [{ c: 7 }] } };
    assert.equal(collection.get(value, 'a.b[0].c'), 7);
    assert.equal(collection.get(value, ['a', 'b', 0, 'c']), 7);
    assert.equal(collection.get(value, 'a.x.y'), undefined);
  });

  test('[util-t67] sortKeys, deep by default', () => {
    const sorted = collection.sortKeys({ b: 1, a: { d: [{ f: 1, e: 2 }], c: 3 } });
    assert.equal(JSON.stringify(sorted), '{"a":{"c":3,"d":[{"e":2,"f":1}]},"b":1}');
    const shallow = collection.sortKeys({ b: 1, a: { d: 1, c: 2 } }, { isDeep: false });
    assert.equal(JSON.stringify(shallow), '{"a":{"d":1,"c":2},"b":1}');
    assert.equal(collection.sortKeys(pen), pen);
  });
});

describe('developer errors', () => {
  test('[util-t68] a key or an order that is neither a property name nor a function', () => {
    assert.equal(
      testTool.codeOf(() => {
        @ItemKey('')
        class Empty {}
        return Empty;
      }),
      'leyyo.util.collection.invalid-item-key',
    );
    assert.equal(
      testTool.codeOf(() => {
        @ItemOrder(7 as unknown as string)
        class Wrong {}
        return Wrong;
      }),
      'leyyo.util.collection.invalid-item-order',
    );
  });
});

describe('equality options', () => {
  const ref = { shouldCompareInstancesByReference: true } as const;

  test('[util-t69] shouldMatchBigint makes 5 and 5n equal, also nested', () => {
    assert.equal(collection.isEqual(5, 5n), false);
    assert.equal(collection.isEqual(5, 5n, { shouldMatchBigint: true }), true);
    assert.equal(collection.isEqual([{ x: 5 }], [{ x: 5n }], { shouldMatchBigint: true }), true);
    assert.equal(collection.isEqual(5.5, 5n, { shouldMatchBigint: true }), false);
  });

  test('[util-t70] shouldCompareInstancesByReference', () => {
    const plain = new Plain(1);
    assert.equal(collection.isEqual(new Plain(1), new Plain(1), ref), false);
    assert.equal(collection.isEqual(plain, plain, ref), true);
    assert.equal(collection.isEqual(Object('a'), 'a', ref), false);
    assert.equal(collection.isEqual(new Uint8Array([1]), new Uint8Array([1]), ref), false);
    assert.equal(collection.isEqual({ a: [new Date(0)] }, { a: [new Date(0)] }, ref), true);
    assert.equal(collection.isEqual(pen, new Product(1, 'other'), ref), true);
  });

  test('[util-t71] compare decides first', () => {
    const invalidDatesDiffer = (a: unknown, b: unknown): boolean | undefined =>
      a instanceof Date && b instanceof Date && Number.isNaN(a.getTime()) ? false : undefined;
    const invalid = (): Date => new Date('x');
    assert.equal(collection.isEqual(invalid(), invalid()), true);
    assert.equal(collection.isEqual(invalid(), invalid(), { compare: invalidDatesDiffer }), false);
    assert.equal(
      collection.isEqual([invalid()], [invalid()], { compare: invalidDatesDiffer }),
      false,
    );
  });

  test('[util-t72] a value is equal to itself whatever compare says; regexps by value', () => {
    const never = (a: unknown): boolean | undefined => (a instanceof Date ? false : undefined);
    const date = new Date('x');
    assert.equal(collection.isEqual(date, date, { compare: never }), true);
    assert.equal(collection.isEqual([date], [date], { compare: never }), true);
    assert.equal(collection.isEqual(/a/g, /a/g, ref), true);
    assert.equal(collection.isEqual(/a/g, /a/i, ref), false);
  });
});

describe('inputs', () => {
  test('[util-t198] answers new arrays and objects and never changes the inputs', () => {
    const freeze = <T>(value: T): T => {
      if (typeof value === 'object' && value !== null) {
        for (const v of Object.values(value)) {
          freeze(v);
        }
        Object.freeze(value);
      }
      return value;
    };
    const [first, second, third] = [
      new Product(3, 'box'),
      new Product(1, 'pen'),
      new Product(2, 'ink'),
    ];
    const items = freeze([first, second, third, second]);
    const other = freeze([third]);
    const nested = freeze({ b: { d: 1, c: [2, 1] }, a: 0 });
    const sorted = freeze({ a: 1, b: 2 });
    const answers: [unknown, object][] = [
      [collection.unique(items), items],
      [collection.intersection(items, other), items],
      [collection.difference(items, other), items],
      [collection.union([items, other]), items],
      [collection.sort(items), items],
      [collection.orderByKeys(items, [3, 2, 1]), items],
      [collection.shuffle(items), items],
      [collection.sortKeys(nested), nested],
      [collection.sortKeys(sorted), sorted],
    ];
    for (const [answer, input] of answers) {
      assert.notEqual(answer, input);
    }
    assert.deepEqual(items, [first, second, third, second]);
    assert.deepEqual(nested, { b: { d: 1, c: [2, 1] }, a: 0 });
  });

  test('[util-t199] compare is not asked about a value and itself', () => {
    const asked: unknown[][] = [];
    const compare = (first: unknown, second: unknown): boolean | undefined => {
      asked.push([first, second]);
      return false;
    };
    const date = new Date('x');
    const list = [1];
    assert.equal(collection.isEqual(date, date, { compare }), true);
    assert.equal(collection.isEqual(list, list, { compare }), true);
    assert.deepEqual(asked, []);
  });
});

describe('deep keys', () => {
  test('[util-t73] by-methods compare deeply with deepKey', () => {
    const deep = collection.deepKey();
    assert.deepEqual(collection.unique([{ a: 1 }, { a: 1 }, { a: 2 }], deep), [{ a: 1 }, { a: 2 }]);
    assert.equal(collection.isDuplicated([{ a: [1] }, { a: [1] }], deep), true);
    assert.deepEqual(collection.difference([{ a: 1 }, { b: 2 }], [{ b: 2 }], deep), [{ a: 1 }]);
    assert.equal(collection.includesEvery([{ a: 1 }, { b: 2 }], [{ b: 2 }], deep), true);
    assert.equal(
      collection.unique([5, 5n], collection.deepKey({ shouldMatchBigint: true })).length,
      1,
    );
  });

  test('[util-t74] two values have the same deep key exactly when isEqual finds them equal', () => {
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
          assert.equal(
            key(a) === key(b),
            collection.isEqual(a, b, options),
            `${String(a)} / ${String(b)} ${JSON.stringify(options)}`,
          );
        }
      }
    }
  });

  test('[util-t75] cycles do not loop', () => {
    const loop: Record<string, unknown> = { a: 1 };
    loop['self'] = loop;
    assert.ok(String(collection.deepKey()(loop)).includes('#'));
  });
});

describe('text order', () => {
  test('[util-t76] code point by default, a language with a collator', () => {
    const texts = ['b', 'Z', 'ä', 'a', 'B', 'z'];
    assert.deepEqual(collection.sort(texts), ['B', 'Z', 'a', 'b', 'z', 'ä']);
    assert.deepEqual(collection.sort(texts, { collator: new Intl.Collator('en') }), [
      'a',
      'ä',
      'b',
      'B',
      'z',
      'Z',
    ]);
  });

  test('[util-t190] subclasses sort by the @ItemOrder of their nearest common class', () => {
    class Other extends Product {}
    @ItemOrder((a: Product, b: Product) => b.id - a.id)
    class Reversed extends Product {}
    const cup = new Special(4, 'cup');
    const axe = new Other(5, 'axe');
    // A class and its subclasses, and two siblings, follow the @ItemOrder of Product (by name).
    assert.deepEqual(
      collection.sort([pen, cup, axe, box]).map((p) => p.name),
      ['axe', 'box', 'cup', 'pen'],
    );
    // A subclass with its own @ItemOrder keeps it among its own instances ...
    const one = new Reversed(1, 'z');
    const two = new Reversed(2, 'a');
    assert.deepEqual(collection.sort([one, two]), [two, one]);
    // ... and follows the base's against the other items of the tree.
    assert.deepEqual(
      collection.sort([one, ink]).map((p) => p.name),
      ['ink', 'z'],
    );
  });

  test('[util-t77] @ItemOrder by a property follows the collator too', () => {
    const items = [new Product(1, 'b'), new Product(2, 'ä'), new Product(3, 'a')];
    assert.deepEqual(
      collection.sort(items, { collator: new Intl.Collator('en') }).map((p) => p.name),
      ['a', 'ä', 'b'],
    );
  });
});

describe('NaN', () => {
  test('[util-t78] NaN and invalid dates go after the other values, before undefined, wherever they start', () => {
    const invalid = new Date(Number.NaN);
    const day = new Date(0);
    const expected = [1, 2, 3, day, Number.NaN, invalid, undefined];
    for (const items of [
      [Number.NaN, 3, undefined, 1, invalid, 2, day],
      [3, 1, Number.NaN, 2, day, undefined, invalid],
      [invalid, 2, 3, Number.NaN, 1, day, undefined],
    ]) {
      const sorted = collection.sort(items);
      assert.deepEqual(sorted.slice(0, 4), expected.slice(0, 4));
      assert.equal(Number.isNaN(sorted[4]) || sorted[4] === invalid, true);
      assert.equal(Number.isNaN(sorted[5]) || sorted[5] === invalid, true);
      assert.equal(sorted[6], undefined);
    }
  });
});
