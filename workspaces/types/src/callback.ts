/** A function without arguments that gives a value. */
export type ValueCallback<T> = () => T;

/** A function without arguments that gives a value later. */
export type ValueCallbackAsync<T> = () => Promise<T>;

/**
 * A value, or a function that gives it, at once or later; e.g. an option that is read only when
 * it is needed. `T` should not be a function itself, or the two cannot be told apart.
 */
export type ValueOrCallback<T> = T | ValueCallback<T> | ValueCallbackAsync<T>;
