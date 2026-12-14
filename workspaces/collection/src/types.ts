/** What makes two items the same, e.g. `(order) => order.id`. */
export type ItemKeyFn<T> = (item: T) => unknown;

/** Orders two items as `Array.prototype.sort` does: negative, zero or positive. */
export type ItemCompareFn<T> = (first: T, second: T) => number;

/** Where `@ItemKey` takes the key of an item from: a property name or a function. */
export type ItemKeySource = string | ItemKeyFn<never>;

/** How `@ItemOrder` orders the items: by a property in natural order, or a compare function. */
export type ItemOrderSource = string | ItemCompareFn<never>;

/** Options of `collection.deepKey`; the same as those of `collection.isEqual` without `compare`. */
export interface DeepKeyOptions {
  /** Whether a number and a bigint of the same value are equal: `5` and `5n`; `false` by default. */
  readonly shouldMatchBigint?: boolean;
  /**
   * Whether objects other than plain objects, arrays, dates, regular expressions, maps and sets
   * (class instances,
   * boxed primitives, typed arrays, ...) are equal only when they are the same object; `false` by
   * default, so they are compared field by field. Instances of a class with `@ItemKey` are
   * compared by their key either way.
   */
  readonly shouldCompareInstancesByReference?: boolean;
}

/** Options of `collection.isEqual`. */
export interface EqualOptions extends DeepKeyOptions {
  /**
   * Decides two values first, also nested ones: `true` or `false` settles them, `undefined` leaves
   * them to the other rules. It is not asked about a value and itself, which is always equal.
   */
  readonly compare?: (first: unknown, second: unknown) => boolean | undefined;
}

/** Options of `collection.sort`. */
export interface SortOptions {
  /**
   * Orders texts by a language: `new Intl.Collator()` for the default one, `new
   * Intl.Collator('tr')` for Turkish. Without it, texts are ordered by code point.
   * @see Unicode
   */
  readonly collator?: Intl.Collator;
}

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
   * The items in order, by `compare`. Without it, instances of a class with `@ItemOrder` follow
   * it, and other values their natural order: numbers and bigints, then texts, dates, booleans and
   * any other value, then `NaN` and invalid dates, `undefined` last; values of one kind by their value, texts by code point or
   * by `options.collator`.
   */
  sort<T>(items: readonly T[], compare?: ItemCompareFn<T>): T[];
  /** {@inheritDoc Collection.(sort:1)} */
  sort<T>(items: readonly T[], options: SortOptions): T[];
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
  isEqual(first: unknown, second: unknown, options?: EqualOptions): boolean;
  /**
   * A `by` that compares items deeply, as `isEqual` does with the same options:
   * `collection.unique(items, collection.deepKey())` drops a second `{ a: 1 }`. It writes each
   * item as a text, so a call stays one pass.
   */
  deepKey(options?: DeepKeyOptions): ItemKeyFn<unknown>;
  /**
   * The value at `path` (`'a.b[0].c'` or `['a', 'b', 0, 'c']`); `undefined` when it is not there.
   */
  get(value: unknown, path: string | readonly (string | number)[]): unknown;
  /** A copy of `value` whose plain objects have their keys in alphabetical order. */
  sortKeys<T>(value: T, options?: SortKeysOptions): T;
}
