/** Whether `C` is an upper case letter; digits and signs are not. */
type IsUpper<C extends string> = C extends Lowercase<C> ? false : true;

/** Whether `C` is a lower case letter; digits and signs are not. */
type IsLower<C extends string> = C extends Uppercase<C> ? false : true;

/**
 * The `_` that goes before `C`: before a capital that follows a lower case letter or a digit
 * (`userId`), and before the last capital of a run that a lower case letter follows
 * (`HTMLParser`), so a run of capitals is one word.
 */
type Gap<P extends string, C extends string, R extends string> = P extends ''
  ? ''
  : IsUpper<C> extends false
    ? ''
    : IsUpper<P> extends false
      ? '_'
      : R extends `${infer N}${string}`
        ? IsLower<N> extends true
          ? '_'
          : ''
        : '';

/** A camelCase text as snake_case: `userId` -> `user_id`, `userID` -> `user_id`. */
type SnakeText<S extends string, P extends string = ''> = S extends `${infer C}${infer R}`
  ? `${Gap<P, C, R>}${Lowercase<C>}${SnakeText<R, C>}`
  : '';

/** A snake_case or CONST_CASE text as camelCase: `user_id` / `USER_ID` -> `userId`. */
type CamelText<S extends string> = S extends `${infer H}_${infer R}`
  ? `${Lowercase<H>}${Capitalize<CamelText<R>>}`
  : Lowercase<S>;

/** `T` with its camelCase keys in snake_case: `{ userId }` -> `{ user_id }`. */
export type CamelToSnake<T> = { [K in keyof T as K extends string ? SnakeText<K> : K]: T[K] };

/** `T` with its snake_case keys in camelCase: `{ user_id }` -> `{ userId }`. */
export type SnakeToCamel<T> = { [K in keyof T as K extends string ? CamelText<K> : K]: T[K] };

/** `T` with its camelCase keys in CONST_CASE: `{ userId }` -> `{ USER_ID }`, e.g. env keys. */
export type CamelToConst<T> = {
  [K in keyof T as K extends string ? Uppercase<SnakeText<K>> : K]: T[K];
};

/** `T` with its CONST_CASE keys in camelCase: `{ USER_ID }` -> `{ userId }`. */
export type ConstToCamel<T> = SnakeToCamel<T>;
