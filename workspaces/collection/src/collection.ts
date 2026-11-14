import {
  differenceBy,
  intersectionBy,
  isEqualWith,
  isPlainObject,
  shuffle,
  unionBy,
  uniqBy,
} from 'es-toolkit';
import { get } from 'es-toolkit/compat';
import { DeepKey, isInstance } from './deep-key.ts';
import { ItemLookup } from './item.ts';
import type {
  Collection,
  DeepKeyOptions,
  EqualOptions,
  ItemCompareFn,
  ItemKeyFn,
  SortKeysOptions,
  SortOptions,
} from './types.ts';

/** The rank of a type in the natural order of mixed values. */
const RANK: Readonly<Record<string, number>> = {
  number: 0,
  bigint: 0,
  string: 1,
  date: 2,
  boolean: 3,
};

class CollectionImpl implements Collection {
  unique<T>(items: readonly T[], by?: ItemKeyFn<T>): T[] {
    return uniqBy([...items], this._by(by));
  }

  isDuplicated<T>(items: readonly T[], by?: ItemKeyFn<T>): boolean {
    return this.unique(items, by).length !== items.length;
  }

  intersection<T>(first: readonly T[], second: readonly T[], by?: ItemKeyFn<T>): T[] {
    return intersectionBy([...first], [...second], this._by(by));
  }

  difference<T>(first: readonly T[], second: readonly T[], by?: ItemKeyFn<T>): T[] {
    return differenceBy([...first], [...second], this._by(by));
  }

  union<T>(lists: readonly (readonly T[])[], by?: ItemKeyFn<T>): T[] {
    const key = this._by(by);
    return lists.reduce<T[]>((all, list) => unionBy(all, [...list], key), []);
  }

  includesAny<T>(items: readonly T[], seeds: readonly T[], by?: ItemKeyFn<T>): boolean {
    const key = this._by(by);
    const keys = new Set(items.map(key));
    return seeds.some((seed) => keys.has(key(seed)));
  }

  includesEvery<T>(items: readonly T[], seeds: readonly T[], by?: ItemKeyFn<T>): boolean {
    const key = this._by(by);
    const keys = new Set(items.map(key));
    return seeds.every((seed) => keys.has(key(seed)));
  }

  sort<T>(items: readonly T[], compareOrOptions?: ItemCompareFn<T> | SortOptions): T[] {
    if (typeof compareOrOptions === 'function') {
      return items.toSorted(compareOrOptions);
    }
    const collator = compareOrOptions?.collator;
    const lookup = this._lookup(collator);
    return items.toSorted((a, b) => lookup.orderOf(a, b)?.(a, b) ?? this._natural(a, b, collator));
  }

  orderByKeys<T>(items: readonly T[], keys: readonly unknown[], by?: ItemKeyFn<T>): T[] {
    const key = this._by(by);
    const positions = new Map(keys.map((k, index) => [k, index]));
    const rank = (item: T): number => positions.get(key(item)) ?? keys.length;
    return items.toSorted((a, b) => rank(a) - rank(b));
  }

  toMap<T>(items: readonly T[], by?: ItemKeyFn<T>): Map<unknown, T> {
    const key = this._by(by);
    return new Map(items.map((item) => [key(item), item]));
  }

  shuffle<T>(items: readonly T[]): T[] {
    return shuffle([...items]);
  }

  isEqual(first: unknown, second: unknown, options: EqualOptions = {}): boolean {
    const lookup = this._lookup();
    // The rules below decide what they know; anything else is left to the deep comparison of
    // es-toolkit. `DeepKey` writes the same rules as texts, so the two must change together.
    return isEqualWith(first, second, (a: unknown, b: unknown): boolean | undefined => {
      // A value is always equal to itself, whatever `compare` says.
      if (Object.is(a, b)) {
        return true;
      }
      const decided = options.compare?.(a, b);
      if (decided !== undefined) {
        return decided;
      }
      if (lookup.hasKey(a) && lookup.hasKey(b)) {
        return (
          (a as object).constructor === (b as object).constructor &&
          this._sameValueZero(lookup.keyOf(a), lookup.keyOf(b))
        );
      }
      if (options.shouldMatchBigint === true) {
        if (typeof a === 'bigint' && typeof b === 'number') {
          return Number.isInteger(b) && BigInt(b) === a;
        }
        if (typeof a === 'number' && typeof b === 'bigint') {
          return Number.isInteger(a) && BigInt(a) === b;
        }
      }
      if (options.shouldCompareInstancesByReference === true && (isInstance(a) || isInstance(b))) {
        return a === b;
      }
      return undefined;
    });
  }

  deepKey(options: DeepKeyOptions = {}): ItemKeyFn<unknown> {
    const deep = new DeepKey(this._lookup(), options);
    return (item) => deep.of(item);
  }

  get(value: unknown, path: string | readonly (string | number)[]): unknown {
    return get(value, typeof path === 'string' ? path : [...path]);
  }

  sortKeys<T>(value: T, options: SortKeysOptions = {}): T {
    return this._sortKeys(value, options.isDeep ?? true, true) as T;
  }

  /** `by`, or the key of the item's class, or the item itself. */
  private _by<T>(by: ItemKeyFn<T> | undefined): ItemKeyFn<T> {
    if (by !== undefined) {
      return by;
    }
    const lookup = this._lookup();
    return (item) => lookup.keyOf(item);
  }

  /** A lookup of item classes for one call. */
  private _lookup(collator?: Intl.Collator): ItemLookup {
    return new ItemLookup((a, b) => this._natural(a, b, collator));
  }

  /**
   * The natural order: numbers and bigints, then texts, dates and booleans; `NaN` and invalid
   * dates after them, `undefined` last.
   */
  private _natural(first: unknown, second: unknown, collator?: Intl.Collator): number {
    if (first === undefined || second === undefined) {
      return first === second ? 0 : first === undefined ? 1 : -1;
    }
    // NaN compares as neither smaller nor larger, which would break the order: it goes last.
    const isFirstNaN = this._isNaN(first);
    const isSecondNaN = this._isNaN(second);
    if (isFirstNaN || isSecondNaN) {
      return isFirstNaN === isSecondNaN ? 0 : isFirstNaN ? 1 : -1;
    }
    const firstRank = this._rankOf(first);
    const secondRank = this._rankOf(second);
    if (firstRank !== secondRank) {
      return firstRank - secondRank;
    }
    const a = first instanceof Date ? first.getTime() : first;
    const b = second instanceof Date ? second.getTime() : second;
    if (collator !== undefined && typeof a === 'string' && typeof b === 'string') {
      return collator.compare(a, b);
    }
    if (
      (typeof a === 'number' ||
        typeof a === 'bigint' ||
        typeof a === 'string' ||
        typeof a === 'boolean') &&
      (typeof b === 'number' ||
        typeof b === 'bigint' ||
        typeof b === 'string' ||
        typeof b === 'boolean')
    ) {
      return a < b ? -1 : a > b ? 1 : 0;
    }
    return 0;
  }

  /** Whether a value is `NaN` or an invalid date. */
  private _isNaN(value: unknown): boolean {
    return Number.isNaN(value instanceof Date ? value.getTime() : value);
  }

  private _rankOf(value: unknown): number {
    return RANK[value instanceof Date ? 'date' : typeof value] ?? Object.keys(RANK).length;
  }

  private _sameValueZero(first: unknown, second: unknown): boolean {
    return first === second || (Number.isNaN(first) && Number.isNaN(second));
  }

  private _sortKeys(value: unknown, isDeep: boolean, isTop: boolean): unknown {
    if (!isTop && !isDeep) {
      return value;
    }
    if (Array.isArray(value)) {
      const list = value as readonly unknown[];
      return isTop && !isDeep ? [...list] : list.map((i) => this._sortKeys(i, isDeep, false));
    }
    if (isPlainObject(value)) {
      const record = value as Record<string, unknown>;
      return Object.fromEntries(
        Object.keys(record)
          .sort()
          .map((key) => [key, this._sortKeys(record[key], isDeep, false)]),
      );
    }
    return value;
  }
}

/** Arrays and objects; see `Collection`. */
export const collection: Collection = new CollectionImpl();
