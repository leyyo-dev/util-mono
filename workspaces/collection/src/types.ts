/** What makes two items the same, e.g. `(order) => order.id`. */
export type ItemKeyFn<T> = (item: T) => unknown;

/** Orders two items as `Array.prototype.sort` does: negative, zero or positive. */
export type ItemCompareFn<T> = (first: T, second: T) => number;

/** Where `@ItemKey` takes the key of an item from: a property name or a function. */
export type ItemKeySource = string | ItemKeyFn<never>;

/** How `@ItemOrder` orders the items: by a property in natural order, or a compare function. */
export type ItemOrderSource = string | ItemCompareFn<never>;

/** Options of `collection.sortKeys`. */
export interface SortKeysOptions {
  /** Whether nested plain objects (also inside arrays) are sorted too; `true` by default. */
  readonly isDeep?: boolean;
}

/**
 * Arrays and objects. Methods that compare items take an optional `by`; without it, an instance
 * of a class with `@ItemKey` is compared by its key and any other item by itself
 * (`SameValueZero`). Answers are new arrays; inputs are never changed.
 */
export interface Collection {
  /** The items without repeats; the first of each key stays. */
  unique<T>(items: readonly T[], by?: ItemKeyFn<T>): T[];
  /** Whether a key repeats. */
  isDuplicated<T>(items: readonly T[], by?: ItemKeyFn<T>): boolean;
  /** The items of `first` whose key is also in `second`. */
  intersection<T>(first: readonly T[], second: readonly T[], by?: ItemKeyFn<T>): T[];
  /** The items of `first` whose key is not in `second`. */
  difference<T>(first: readonly T[], second: readonly T[], by?: ItemKeyFn<T>): T[];
  /** The items of all lists without repeats, in their order. */
  union<T>(lists: readonly (readonly T[])[], by?: ItemKeyFn<T>): T[];
  /** Whether `items` holds at least one of `seeds`. */
  includesAny<T>(items: readonly T[], seeds: readonly T[], by?: ItemKeyFn<T>): boolean;
  /** Whether `items` holds every one of `seeds`. */
  includesEvery<T>(items: readonly T[], seeds: readonly T[], by?: ItemKeyFn<T>): boolean;
  /**
   * The items in order. Without `compare`, instances of a class with `@ItemOrder` follow it;
   * numbers, bigints, texts and dates follow their natural order; `undefined` goes last.
   */
  sort<T>(items: readonly T[], compare?: ItemCompareFn<T>): T[];
  /**
   * The items in the order of `keys`, e.g. records loaded by ids put back in the order of the
   * ids; items whose key is not in `keys` follow in their own order.
   */
  orderByKeys<T>(items: readonly T[], keys: readonly unknown[], by?: ItemKeyFn<T>): T[];
  /** The items by their key; a later item with the same key wins. */
  toMap<T>(items: readonly T[], by?: ItemKeyFn<T>): Map<unknown, T>;
  /** The items in a random order. */
  shuffle<T>(items: readonly T[]): T[];
  /**
   * Whether two values are deeply equal: plain objects, arrays, maps, sets, dates, ... Instances
   * of a class with `@ItemKey` are equal when their keys are.
   */
  isEqual(first: unknown, second: unknown): boolean;
  /**
   * The value at `path` (`'a.b[0].c'` or `['a', 'b', 0, 'c']`); `undefined` when it is not there.
   */
  get(value: unknown, path: string | readonly (string | number)[]): unknown;
  /** A copy of `value` whose plain objects have their keys in alphabetical order. */
  sortKeys<T>(value: T, options?: SortKeysOptions): T;
}
