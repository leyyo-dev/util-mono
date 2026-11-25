import type { AnyClass, BaseError } from '@leyyo/core';
import type { Either } from '@leyyo/util-either';

/** Turns an error that is neither ignored nor known into the error `propagate` throws. */
export type OtherErrorMapper = (error: unknown) => BaseError | Promise<BaseError>;

/** The settings of an enveloper. */
export interface EnveloperOptions {
  /** Whether caught errors are logged; `true` by default. Ignored errors are never logged. */
  readonly log?: boolean;
  /** Errors of these classes are expected: never logged, and `propagate` answers its fallback. */
  readonly ignored?: readonly AnyClass[];
  /** Errors of these classes are thrown by `propagate` as they are. */
  readonly known?: readonly AnyClass[];
  /**
   * The error `propagate` throws for any other error; `BaseError.cast` by default, so an error of
   * leyyo/core stays as it is and anything else is wrapped.
   */
  readonly onOther?: OtherErrorMapper;
}

/** The options of one call. */
export interface EnvelopeOptions<T> {
  /** Answered when the call fails; `undefined` when not given. */
  readonly fallback?: T;
  /** Whether this call logs a caught error; the enveloper's setting when not given. */
  readonly log?: boolean;
}

/** The options of one `propagate` call. */
export interface PropagateOptions<T> {
  /** Answered when the error is ignored; `undefined` when not given. */
  readonly fallback?: T;
  /** The error to throw for an error that is neither ignored nor known, over the enveloper's. */
  readonly onOther?: OtherErrorMapper;
}

/** An `EnvelopeOptions` with a fallback, so the call always answers a `T`. */
export type EnvelopeOptionsWithFallback<T> = EnvelopeOptions<T> & { readonly fallback: T };

/**
 * Runs a callback and decides what its error becomes: swallowed, handled, ignored, propagated or
 * returned as an `Either`. Each method has an `...Async` twin for callbacks that return a promise.
 */
export interface Enveloper {
  /** The current settings. */
  readonly options: Readonly<Required<EnveloperOptions>>;
  /** Changes the given settings of this enveloper; the others stay. */
  configure(options: EnveloperOptions): void;
  /** A new enveloper with the settings of this one, changed by `options`. */
  fork(options?: EnveloperOptions): Enveloper;

  /**
   * The callback's answer, or the fallback when it throws; the error is logged. A callback that
   * returns a promise gets a promise that answers the fallback when it rejects.
   */
  swallow<T>(callback: () => T, options: EnvelopeOptionsWithFallback<T>): T;
  /** {@inheritDoc Enveloper.(swallow:1)} */
  swallow<T>(callback: () => T, options?: EnvelopeOptions<T>): T | undefined;
  /** {@inheritDoc Enveloper.(swallow:1)} */
  swallowAsync<T>(callback: () => Promise<T>, options: EnvelopeOptionsWithFallback<T>): Promise<T>;
  /** {@inheritDoc Enveloper.(swallow:1)} */
  swallowAsync<T>(callback: () => Promise<T>, options?: EnvelopeOptions<T>): Promise<T | undefined>;

  /**
   * The callback's answer, or `onError`'s answer when it throws; the fallback when `onError`
   * throws too. Errors are logged. A promise the callback returns is handled when it rejects.
   */
  handle<T>(
    callback: () => T,
    onError: (error: unknown) => T,
    options: EnvelopeOptionsWithFallback<T>,
  ): T;
  /** {@inheritDoc Enveloper.(handle:1)} */
  handle<T>(
    callback: () => T,
    onError: (error: unknown) => T,
    options?: EnvelopeOptions<T>,
  ): T | undefined;
  /** {@inheritDoc Enveloper.(handle:1)} */
  handleAsync<T>(
    callback: () => Promise<T>,
    onError: (error: unknown) => T | Promise<T>,
    options: EnvelopeOptionsWithFallback<T>,
  ): Promise<T>;
  /** {@inheritDoc Enveloper.(handle:1)} */
  handleAsync<T>(
    callback: () => Promise<T>,
    onError: (error: unknown) => T | Promise<T>,
    options?: EnvelopeOptions<T>,
  ): Promise<T | undefined>;

  /**
   * Runs the callback and drops its answer and its error; the error is logged, also the rejection
   * of a promise the callback returns.
   */
  ignore(callback: () => unknown, options?: Pick<EnvelopeOptions<unknown>, 'log'>): void;
  /** {@inheritDoc Enveloper.ignore} */
  ignoreAsync(
    callback: () => Promise<unknown>,
    options?: Pick<EnvelopeOptions<unknown>, 'log'>,
  ): Promise<void>;

  /**
   * The callback's answer. When it throws: the fallback for an ignored error, the error itself
   * for a known one, otherwise the error that `onOther` makes of it. Nothing is logged; the error
   * is logged where it is handled.
   * @throws {DeveloperError} `leyyo.util.enveloper.not-function` when the callback or the
   * `onOther` of the call is not a function (checked before the callback runs);
   * `leyyo.util.enveloper.async-on-other` when the `onOther` of a sync `propagate` returns a
   * promise or another thenable.
   */
  propagate<T>(callback: () => T, options: PropagateOptions<T> & { readonly fallback: T }): T;
  /** {@inheritDoc Enveloper.(propagate:1)} */
  propagate<T>(callback: () => T, options?: PropagateOptions<T>): T | undefined;
  /** {@inheritDoc Enveloper.(propagate:1)} */
  propagateAsync<T>(
    callback: () => Promise<T>,
    options: PropagateOptions<T> & { readonly fallback: T },
  ): Promise<T>;
  /** {@inheritDoc Enveloper.(propagate:1)} */
  propagateAsync<T>(
    callback: () => Promise<T>,
    options?: PropagateOptions<T>,
  ): Promise<T | undefined>;

  /**
   * The callback's answer as the first choice, or its error as the second, cast to a `BaseError`
   * of leyyo/core. Nothing is logged.
   * @throws {DeveloperError} `leyyo.util.enveloper.async-callback` when the callback returns a
   * promise; that is `eitherAsync`.
   */
  either<T>(callback: () => T): Either<T, BaseError>;
  /** {@inheritDoc Enveloper.either} */
  eitherAsync<T>(callback: () => Promise<T>): Promise<Either<T, BaseError>>;
}
