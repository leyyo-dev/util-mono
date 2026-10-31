/** Which choice an `Either` holds. */
export type EitherStatus = 'first' | 'second';

/** The plain form of an `Either`: its status and the value of that choice. */
export interface EitherFold<F = unknown, S = unknown> {
  readonly status: EitherStatus;
  readonly first?: F;
  readonly second?: S;
}

/**
 * A value that holds one of two choices, e.g. a result or the error that stopped it, without a
 * `try`/`catch` at the caller: `Either.first(order)` or `Either.second(error)`.
 */
export class Either<F = unknown, S = unknown> {
  private readonly _status: EitherStatus;
  private readonly _value: F | S;

  private constructor(status: EitherStatus, value: F | S) {
    this._status = status;
    this._value = value;
  }

  /** An `Either` that holds the first choice. */
  static first<F, S = never>(value: F): Either<F, S> {
    return new Either<F, S>('first', value);
  }

  /** An `Either` that holds the second choice. */
  static second<S, F = never>(value: S): Either<F, S> {
    return new Either<F, S>('second', value);
  }

  /** Which choice it holds. */
  get status(): EitherStatus {
    return this._status;
  }

  /** Whether it holds the first choice. */
  get isFirst(): boolean {
    return this._status === 'first';
  }

  /** Whether it holds the second choice. */
  get isSecond(): boolean {
    return this._status === 'second';
  }

  /** The first choice; `undefined` when it holds the second. */
  get first(): F | undefined {
    return this._status === 'first' ? (this._value as F) : undefined;
  }

  /** The second choice; `undefined` when it holds the first. */
  get second(): S | undefined {
    return this._status === 'second' ? (this._value as S) : undefined;
  }

  /** The plain form: the status and the value of the choice it holds. */
  fold(): EitherFold<F, S> {
    return this._status === 'first'
      ? { status: 'first', first: this._value as F }
      : { status: 'second', second: this._value as S };
  }
}
