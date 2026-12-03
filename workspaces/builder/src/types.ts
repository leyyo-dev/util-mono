/** A class whose instances a builder fills. */
export type BuilderClass<T> = new (...args: never[]) => T;

/** Default values given as `[key, value]` pairs. */
export type BuilderTuples<T> = readonly (readonly [keyof T, T[keyof T]])[];

/** Called once by `$finalize`, with the built value. */
export type BuilderCallback<T> = (value: T) => void;

/** Called by every setter, after the value is set. */
export type BuilderItemCallback<T> = (key: keyof T, value: T[keyof T]) => void;

/** One setter per property of `T`; each sets the value and returns the chain. */
export type BuilderSetters<T> = {
  readonly [K in keyof T]-?: (value: T[K]) => BuilderChain<T>;
};

/**
 * The controls of a chain. They start with `$`, so they never clash with a property of `T` of
 * another name: `finalize` or `callback` is a setter like any other.
 */
export interface BuilderControls<T> {
  /** Ends the chain and returns the built value; the chain cannot be used afterwards. */
  $finalize(): T;
  /** Calls `callback` with the built value when the chain is finalized. */
  $callback(callback: BuilderCallback<T>): BuilderChain<T>;
  /** Calls `callback` after every setter, e.g. to check or copy the values. */
  $setItem(callback: BuilderItemCallback<T>): BuilderChain<T>;
}

/** A fluent chain that fills a value of `T`: `builder.build<Person>().name('Lena').$finalize()`. */
export type BuilderChain<T> = BuilderSetters<T> & BuilderControls<T>;

/** Writes the chain of a builder: takes it and returns the chain or the value. */
export type BuilderLambda<T> = (chain: BuilderChain<T>) => BuilderChain<T> | T;

/** Builds values of classes and interfaces with a fluent chain of setters. */
export interface Builder {
  /**
   * A chain that fills an instance of `cls`: created with the constructor arguments when an
   * array is given, taken as it is when an instance of `cls` is given, or created without
   * arguments and given the values of `defaults`.
   */
  build<T extends object>(
    cls: BuilderClass<T>,
    defaultsOrArgs?: Partial<T> | readonly unknown[],
  ): BuilderChain<T>;
  /**
   * A chain that fills a plain object, starting from `defaults` (an object or `[key, value]`
   * pairs).
   */
  build<T extends object>(defaults?: Partial<T> | BuilderTuples<T>): BuilderChain<T>;
  /**
   * Runs `lambda` on a new chain (the same arguments as `build`) and returns the built value;
   * a chain returned by `lambda` is finalized.
   */
  retrieve<T extends object>(
    lambda: BuilderLambda<T>,
    cls: BuilderClass<T>,
    defaultsOrArgs?: Partial<T> | readonly unknown[],
  ): T;
  /** {@inheritDoc Builder.retrieve} */
  retrieve<T extends object>(lambda: BuilderLambda<T>, defaults?: Partial<T> | BuilderTuples<T>): T;
}
