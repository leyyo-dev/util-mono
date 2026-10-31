import type { ItemLookup } from './item.ts';
import type { DeepKeyOptions } from './types.ts';

/** Whether a value is a plain object: made by `{}`, `Object.create(null)` or `new Object()`. */
const isPlainRecord = (value: object): boolean => {
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

/**
 * Whether an object is compared by reference when `shouldCompareInstancesByReference` is on:
 * anything but plain objects, arrays, dates, regular expressions, maps and sets.
 */
export const isInstance = (value: unknown): boolean =>
  typeof value === 'object' &&
  value !== null &&
  !isPlainRecord(value) &&
  !Array.isArray(value) &&
  !(value instanceof Date) &&
  !(value instanceof RegExp) &&
  !(value instanceof Map) &&
  !(value instanceof Set);

/**
 * Writes a value as a text that is the same for two values exactly when `collection.isEqual`
 * finds them equal with the same options, so deep comparisons work with any `by` method in one
 * pass. One instance serves one call: the ids it gives to objects, classes and symbols are only
 * stable within it.
 */
export class DeepKey {
  private readonly _ids = new Map<unknown, number>();
  private readonly _path = new Set<object>();
  private readonly _lookup: ItemLookup;
  private readonly _options: DeepKeyOptions;

  constructor(lookup: ItemLookup, options: DeepKeyOptions) {
    this._lookup = lookup;
    this._options = options;
  }

  /** The deep key of `value`. */
  of(value: unknown): string {
    switch (typeof value) {
      case 'undefined':
        return 'u';
      case 'boolean':
        return `b:${String(value)}`;
      case 'string':
        return `s:${JSON.stringify(value)}`;
      case 'number':
        if (this._options.shouldMatchBigint === true && Number.isInteger(value)) {
          return `i:${BigInt(value).toString()}`;
        }
        return `n:${Object.is(value, -0) ? '0' : String(value)}`;
      case 'bigint':
        return this._options.shouldMatchBigint === true
          ? `i:${value.toString()}`
          : `g:${value.toString()}`;
      case 'symbol':
      case 'function':
        return `#${String(this._idOf(value))}`;
      case 'object':
        return value === null ? 'z' : this._ofObject(value);
    }
  }

  private _ofObject(value: object): string {
    if (this._lookup.hasKey(value)) {
      return `k${String(this._idOf(value.constructor))}:${this.of(this._lookup.keyOf(value))}`;
    }
    if (
      this._path.has(value) ||
      (this._options.shouldCompareInstancesByReference === true && isInstance(value))
    ) {
      return `#${String(this._idOf(value))}`;
    }
    this._path.add(value);
    try {
      return this._write(value);
    } finally {
      this._path.delete(value);
    }
  }

  private _write(value: object): string {
    if (Array.isArray(value)) {
      return `[${Array.from(value as readonly unknown[], (i) => this.of(i)).join(',')}]`;
    }
    if (value instanceof Date) {
      return `d:${String(value.getTime())}`;
    }
    if (value instanceof RegExp) {
      return `r:${String(value)}`;
    }
    if (
      value instanceof String ||
      value instanceof Number ||
      value instanceof Boolean ||
      value instanceof BigInt
    ) {
      return this.of(value.valueOf());
    }
    if (value instanceof Map) {
      const entries = [...(value as Map<unknown, unknown>)].map(
        ([k, v]) =>
          `${typeof k === 'object' && k !== null ? `#${String(this._idOf(k))}` : this.of(k)}=>${this.of(v)}`,
      );
      return `m{${entries.sort().join(',')}}`;
    }
    if (value instanceof Set) {
      return `s{${[...(value as Set<unknown>)]
        .map((i) => this.of(i))
        .sort()
        .join(',')}}`;
    }
    if (ArrayBuffer.isView(value) && !(value instanceof DataView)) {
      const items = Array.from(value as unknown as ArrayLike<number | bigint>, (i) => this.of(i));
      return `t${String(this._idOf(value.constructor))}[${items.join(',')}]`;
    }
    if (value instanceof Error) {
      return `e${String(this._idOf(value.constructor))}:${this.of(value.name)}:${this.of(value.message)}`;
    }
    const record = value as Record<PropertyKey, unknown>;
    const fields = [
      ...Object.keys(record).map((k) => `${JSON.stringify(k)}:${this.of(record[k])}`),
      ...Object.getOwnPropertySymbols(record)
        .filter((k) => Object.prototype.propertyIsEnumerable.call(record, k))
        .map((k) => `#${String(this._idOf(k))}:${this.of(record[k])}`),
    ].sort();
    const kind = isPlainRecord(value) ? 'o' : `c${String(this._idOf(value.constructor))}`;
    return `${kind}{${fields.join(',')}}`;
  }

  private _idOf(value: unknown): number {
    let id = this._ids.get(value);
    if (id === undefined) {
      id = this._ids.size;
      this._ids.set(value, id);
    }
    return id;
  }
}
