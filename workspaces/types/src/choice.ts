/** One object type for a mapped intersection, so hovers show plain properties. */
type Flat<T> = { [K in keyof T]: T[K] } & {};

/**
 * Either the properties of `A` or those of `B`, never the ones of both: a property that only one
 * of them has must be absent in the other.
 */
export type Xor<A, B> =
  | Flat<A & Partial<Record<Exclude<keyof B, keyof A>, never>>>
  | Flat<B & Partial<Record<Exclude<keyof A, keyof B>, never>>>;

/**
 * Exactly one property of `T`, required, the others absent: `ExactlyOne<{ id: number; slug:
 * string }>` takes `{ id: 1 }` or `{ slug: 'a' }`, neither `{}` nor both.
 */
export type ExactlyOne<T, K extends keyof T = keyof T> = K extends keyof T
  ? Flat<Required<Pick<T, K>> & Partial<Record<Exclude<keyof T, K>, never>>>
  : never;

/** At most one property of `T`: one of them, or none. */
export type AtMostOne<T> = ExactlyOne<T> | { [K in keyof T]?: never };
