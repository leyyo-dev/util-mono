import { DeveloperError, registry, type AnyClass } from '@leyyo/core';
import type { ItemCompareFn, ItemKeyFn, ItemKeySource, ItemOrderSource } from './types.ts';
import { FQN } from './leyyo/namespace.ts';

/** Whether a source is a property name or a function, as `@ItemKey` and `@ItemOrder` take. */
const isSource = (source: unknown): boolean =>
  (typeof source === 'string' && source.length > 0) || typeof source === 'function';

const itemKeyDef = registry.define<ItemKeySource, 'class'>({
  fqn: FQN.of('ItemKey'),
  targets: ['class'],
  validate: (source) => {
    if (!isSource(source)) {
      throw new DeveloperError(
        'leyyo.util.collection.invalid-item-key',
        '@ItemKey takes a property name or a function of the item',
        {
          type: typeof source,
          hint: '@ItemKey reads its value from the item, so it takes a property name or a function of the item.',
          fix: "@ItemKey('id') for a property, or @ItemKey((b: Bike) => b.sku) for a function.",
        },
      );
    }
  },
});

const itemOrderDef = registry.define<ItemOrderSource, 'class'>({
  fqn: FQN.of('ItemOrder'),
  targets: ['class'],
  validate: (source) => {
    if (!isSource(source)) {
      throw new DeveloperError(
        'leyyo.util.collection.invalid-item-order',
        '@ItemOrder takes a property name or a compare function of two items',
        {
          type: typeof source,
          hint: '@ItemOrder orders two items, so it takes a property name, compared in natural order, or a compare function of two items that returns a number.',
          fix: "@ItemOrder('name') for a property, or @ItemOrder((a: Bike, b: Bike) => a.name.localeCompare(b.name)) for a compare function.",
        },
      );
    }
  },
});

/**
 * What makes two instances of the class the same: the value of a property (`@ItemKey('id')`) or
 * of a function (`@ItemKey((b: Bike) => b.sku)`). `collection` uses it when no `by` is given.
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

  /**
   * The `@ItemOrder` compare function of the nearest class both items are instances of, if any:
   * their own class when they share it, else the closest common base (a subclass and its base, or
   * two subclasses of one base), so items of a class tree sort together by the base's order.
   */
  orderOf(first: unknown, second: unknown): ItemCompareFn<unknown> | undefined {
    const cls = this._commonClassOf(classOf(first), classOf(second));
    return cls === undefined ? undefined : this._orderFn(cls);
  }

  /** The nearest class of `first`'s chain that `second` is or extends; never `Object`. */
  private _commonClassOf(
    first: AnyClass | undefined,
    second: AnyClass | undefined,
  ): AnyClass | undefined {
    if (first === undefined || second === undefined) {
      return undefined;
    }
    for (
      let cls: unknown = first;
      typeof cls === 'function' && cls !== Object && cls !== Function.prototype;
      cls = Object.getPrototypeOf(cls)
    ) {
      if (cls === second || (second.prototype as object) instanceof (cls as AnyClass)) {
        return cls as AnyClass;
      }
    }
    return undefined;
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
