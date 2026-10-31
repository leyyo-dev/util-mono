/** `T` with its `readonly` properties made writable; the opposite of `Readonly<T>`. */
export type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** One value or a list of them, e.g. a parameter that takes `'a'` as well as `['a', 'b']`. */
export type OneOrMore<T> = T | readonly T[];

/** The types of the properties of `T`, as a union. */
export type ValueOf<T> = T[keyof T];

/** The string keys of `T`; `keyof T` also holds number and symbol keys. */
export type StrKey<T> = Extract<keyof T, string>;

/**
 * The keys of `T` whose property type fits `M`, e.g. the keys of the string properties. An
 * optional property counts by its type: `nick?: string` is a string property.
 */
export type KeysOfType<T, M> = {
  [K in keyof T]-?: Required<T>[K] extends M ? K : never;
}[keyof T];

/** The keys of `T` whose property type does not fit `M`. */
export type KeysNotOfType<T, M> = {
  [K in keyof T]-?: Required<T>[K] extends M ? never : K;
}[keyof T];

/** The properties of `T` whose type fits `M`. */
export type PickByType<T, M> = Pick<T, KeysOfType<T, M>>;

/** The properties of `T` whose type does not fit `M`. */
export type OmitByType<T, M> = Pick<T, KeysNotOfType<T, M>>;

/** `T` with the properties whose type fits `O` changed to `N`, e.g. dates to texts. */
export type ReplaceType<T, O, N> = { [K in keyof T]: T[K] extends O ? N : T[K] };
