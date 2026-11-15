import { DeveloperError, registry, type AnyClass } from '@leyyo/core';
import type { ItemCompareFn, ItemKeyFn, ItemKeySource, ItemOrderSource } from './types.ts';

/** Whether a source is a property name or a function, as `@ItemKey` and `@ItemOrder` take. */
const isSource = (source: unknown): boolean =>
  (typeof source === 'string' && source.length > 0) || typeof source === 'function';

const itemKeyDef = registry.define<ItemKeySource>({
  fqn: 'leyyo.util.ItemKey',
  targets: ['class'],
  validate: (source) => {
    if (!isSource(source)) {
      throw new DeveloperError(
        'leyyo.util.collection.invalid-item-key',
        '@ItemKey takes a property name or a function of the item',
        {
          type: typeof source,
          hint: '@ItemKey reads its value from the item, so it takes a property name or a function of the item.',
          fix: "@ItemKey('id') for a property, or @ItemKey((p: Product) => p.sku) for a function.",
        },
      );
    }
  },
});

const itemOrderDef = registry.define<ItemOrderSource>({
  fqn: 'leyyo.util.ItemOrder',
  targets: ['class'],
  validate: (source) => {
    if (!isSource(source)) {
      throw new DeveloperError(
        'leyyo.util.collection.invalid-item-order',
        '@ItemOrder takes a property name or a function of the item',
        {
          type: typeof source,
          hint: '@ItemOrder reads its value from the item, so it takes a property name or a function of the item.',
          fix: "@ItemOrder('id') for a property, or @ItemOrder((p: Product) => p.sku) for a function.",
        },
      );
    }
  },
});

/**
 * What makes two instances of the class the same: the value of a property (`@ItemKey('id')`) or
 * of a function (`@ItemKey((p: Product) => p.sku)`). `collection` uses it when no `by` is given.
 * Subclasses inherit it, or override it with their own.
 */
export const ItemKey = itemKeyDef.factory((source: ItemKeySource) => itemKeyDef.decorate(source));

/**
 * How instances of the class are ordered: by a property in natural order (`@ItemOrder('name')`)
 * or by a compare function. `collection.sort` uses it when no `compare` is given.
 */
export const ItemOrder = itemOrderDef.factory((source: ItemOrderSource) =>
  itemOrderDef.decorate(source),
);

/** The class of an object item, or `undefined` for other values. */
const classOf = (item: unknown): AnyClass | undefined => {
  if (typeof item !== 'object' || item === null) {
    return undefined;
  }
  const ctor = (item as { constructor?: unknown }).constructor;
  return typeof ctor === 'function' && ctor !== Object ? (ctor as AnyClass) : undefined;
};

/** Reads a property of an item. */
const propertyOf = (item: unknown, name: string): unknown =>
  (item as Record<string, unknown>)[name];

/**
 * Finds the `@ItemKey` and `@ItemOrder` of item classes. One instance lives for one call, so
 * a class is looked up once per call and nothing is kept between calls.
 */
export class ItemLookup {
  private readonly _keys = new Map<AnyClass, ItemKeyFn<unknown> | undefined>();
  private readonly _orders = new Map<AnyClass, ItemCompareFn<unknown> | undefined>();
  private readonly _natural: ItemCompareFn<unknown>;

  constructor(natural: ItemCompareFn<unknown>) {
    this._natural = natural;
  }

  /** The key of an item: by its class's `@ItemKey`, or the item itself. */
  keyOf(item: unknown): unknown {
    const cls = classOf(item);
    const fn = cls === undefined ? undefined : this._keyFn(cls);
    return fn === undefined ? item : fn(item);
  }

  /** Whether the item's class has an `@ItemKey`. */
  hasKey(item: unknown): boolean {
    const cls = classOf(item);
    return cls !== undefined && this._keyFn(cls) !== undefined;
  }

  /** The `@ItemOrder` compare function shared by both items' class, if any. */
  orderOf(first: unknown, second: unknown): ItemCompareFn<unknown> | undefined {
    const cls = classOf(first);
    return cls === undefined || cls !== classOf(second) ? undefined : this._orderFn(cls);
  }

  private _keyFn(cls: AnyClass): ItemKeyFn<unknown> | undefined {
    if (!this._keys.has(cls)) {
      const source = registry.decoratorsOf(cls, { def: itemKeyDef })[0]?.options as
        ItemKeySource | undefined;
      this._keys.set(
        cls,
        source === undefined
          ? undefined
          : typeof source === 'string'
            ? (item) => propertyOf(item, source)
            : (source as ItemKeyFn<unknown>),
      );
    }
    return this._keys.get(cls);
  }

  private _orderFn(cls: AnyClass): ItemCompareFn<unknown> | undefined {
    if (!this._orders.has(cls)) {
      const source = registry.decoratorsOf(cls, { def: itemOrderDef })[0]?.options as
        ItemOrderSource | undefined;
      this._orders.set(
        cls,
        source === undefined
          ? undefined
          : typeof source === 'string'
            ? (a, b) => this._natural(propertyOf(a, source), propertyOf(b, source))
            : (source as ItemCompareFn<unknown>),
      );
    }
    return this._orders.get(cls);
  }
}
