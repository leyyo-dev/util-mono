import { DeveloperError } from '@leyyo/core';
import type {
  Builder,
  BuilderCallback,
  BuilderChain,
  BuilderClass,
  BuilderItemCallback,
  BuilderLambda,
  BuilderTuples,
} from './types.ts';

type Values = Record<PropertyKey, unknown>;

/**
 * Keys that are never setters: `then` (awaiting a chain), `toJSON`, and the members of
 * `Object.prototype` (`constructor`, `toString`, `valueOf`, `__proto__`...), which serialization,
 * conversion and inspection read; a setter there would also replace the prototype.
 */
const NOT_SETTERS: ReadonlySet<string> = new Set([
  'then',
  'toJSON',
  ...Object.getOwnPropertyNames(Object.prototype),
]);

class BuilderImpl implements Builder {
  /** Every chain this builder made, so `retrieve` can tell a chain from a value. */
  private readonly _chains = new WeakSet<object>();

  build<T extends object>(
    first?: BuilderClass<T> | Partial<T> | BuilderTuples<T>,
    second?: Partial<T> | readonly unknown[],
  ): BuilderChain<T> {
    const target = this._create(first, second) as Values;
    let callback: BuilderCallback<T> | undefined;
    let onItem: BuilderItemCallback<T> | undefined;
    let isFinalized = false;
    const check = (control: string): void => {
      if (isFinalized) {
        throw new DeveloperError(
          'leyyo.util.builder.finalized',
          `${control} on a builder that is already finalized`,
          {
            control,
            hint: '$finalize ends a chain and hands its object on; after it the chain takes no more calls.',
            fix: 'Set every value and $callback/$setItem before $finalize(), and call $finalize() once; start a new chain with builder.build(...) for another object.',
          },
        );
      }
    };
    const controls: Values = {
      $finalize: (): T => {
        check('$finalize');
        isFinalized = true;
        callback?.(target as T);
        return target as T;
      },
      $callback: (fn: BuilderCallback<T>): BuilderChain<T> => {
        check('$callback');
        callback = fn;
        return chain;
      },
      $setItem: (fn: BuilderItemCallback<T>): BuilderChain<T> => {
        check('$setItem');
        onItem = fn;
        return chain;
      },
    };
    const chain = new Proxy(target, {
      get: (_target, key) => {
        // Symbols (inspection, iteration) are not setters.
        if (typeof key === 'symbol') {
          return undefined;
        }
        if (NOT_SETTERS.has(key)) {
          return key === 'then' ? undefined : Reflect.get<Values, string>(target, key);
        }
        if (Object.hasOwn(controls, key)) {
          return controls[key];
        }
        return (value: unknown): BuilderChain<T> => {
          check(key);
          target[key] = value;
          onItem?.(key as keyof T, value as T[keyof T]);
          return chain;
        };
      },
    }) as unknown as BuilderChain<T>;
    this._chains.add(chain);
    return chain;
  }

  retrieve<T extends object>(
    lambda: BuilderLambda<T>,
    first?: BuilderClass<T> | Partial<T> | BuilderTuples<T>,
    second?: Partial<T> | readonly unknown[],
  ): T {
    const result = lambda(this.build<T>(first, second));
    return this._chains.has(result) ? (result as BuilderChain<T>).$finalize() : (result as T);
  }

  /** The value a chain starts from, as `build` describes it. */
  private _create<T extends object>(
    first: BuilderClass<T> | Partial<T> | BuilderTuples<T> | undefined,
    second: Partial<T> | readonly unknown[] | undefined,
  ): T {
    if (typeof first === 'function') {
      if (Array.isArray(second)) {
        return new first(...(second as never[]));
      }
      if (second instanceof first) {
        return second;
      }
      const target = new first() as Values;
      for (const key of Object.keys(second ?? {})) {
        this._put(target, key, (second as Values)[key]);
      }
      return target as T;
    }
    if (Array.isArray(first)) {
      const target: Values = {};
      for (const [key, value] of first as BuilderTuples<T>) {
        this._put(target, key, value);
      }
      return target as T;
    }
    return { ...(first as Partial<T> | undefined) } as T;
  }

  /**
   * Sets a default: by assignment, so the setters of a class run, but a `__proto__` key (as
   * `JSON.parse` makes it) as a data property, so it never replaces the prototype.
   */
  private _put(target: Values, key: PropertyKey, value: unknown): void {
    if (key === '__proto__') {
      Object.defineProperty(target, key, {
        value,
        writable: true,
        enumerable: true,
        configurable: true,
      });
    } else {
      target[key] = value;
    }
  }
}

/** The builder: `builder.build<Person>().name('Lena').age(50).$finalize()`. */
export const builder: Builder = new BuilderImpl();
