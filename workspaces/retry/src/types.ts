/**
 * How a work is tried again: how many times and how long to wait in between. An area keeps its
 * own options (`@Retry` of http-mono) and passes them on; its own limits (e.g. at most 10 times)
 * it checks itself.
 */
export interface RetryOptions {
  /** Tries after the first one, a whole number of 0 or more; 0 runs the work once. */
  readonly times: number;
  /**
   * The wait before the first try again, whole milliseconds; 100 by default. Every wait is capped
   * at 2 147 483 647 ms, the longest delay of a Node.js timer.
   */
  readonly delayMs?: number;
  /**
   * The longest wait, whole milliseconds: a doubled delay stops growing there, and a wait the
   * server asks for that is longer ends the tries (the error is thrown). 30 000 by default.
   */
  readonly maxDelayMs?: number;
  /** Doubles the wait before each further try (100, 200, 400 ms ...); `true` by default. */
  readonly isBackoff?: boolean;
  /**
   * How the computed delay is spread, so that many callers that failed together do not try again
   * together; `'full'` by default. See `RetryJitter`.
   */
  readonly jitter?: RetryJitter;
}

/**
 * The jitter of a retry's delay, where `delay` is the computed (doubled, capped) delay:
 * - `'full'`: a random wait from 0 up to `delay` ("Full Jitter" of the AWS Architecture Blog,
 *   "Exponential Backoff And Jitter").
 * - `'none'`: exactly `delay`.
 * - a number `p` from 0 to 1: a random wait within `delay` ± `p` × `delay`, as the gRPC
 *   connection backoff does with 0.2; the result may pass `maxDelayMs` by that share.
 */
export type RetryJitter = 'full' | 'none' | number;

/** What `onRetry` hears before each wait. */
export interface RetryAttempt {
  /** The try that failed, 1 for the first one. */
  readonly attempt: number;
  /** The error it failed with. */
  readonly error: unknown;
  /** The wait before the next try, in milliseconds. */
  readonly delayMs: number;
}

/** The options of `retryTool.run`: the retry and what the area knows about its errors. */
export interface RetryRunOptions extends RetryOptions {
  /**
   * Whether an error is worth another try; every error by default. One that throws is logged and
   * counts as `false`: the work's error is thrown, never the callback's.
   */
  readonly isRetryable?: (e: unknown) => boolean;
  /**
   * The wait the server asked for with an error, in milliseconds (an HTTP `Retry-After`, read
   * with `retryTool.afterOf`); `undefined` to wait as the options say. A value that is no number
   * of 0 or more (`NaN`, negative) is ignored like `undefined`, and so is a `waitOf` that throws
   * (logged).
   */
  readonly waitOf?: (e: unknown) => number | undefined;
  /**
   * Ends a wait early; the tries stop and `aborted` decides what is thrown. A signal already
   * aborted before the first try throws its `reason` at once, without trying the work.
   */
  readonly signal?: AbortSignal | undefined;
  /**
   * Hears every failed try that is tried again, before its wait (logs, metrics); never called when
   * the signal aborted during the try. One that throws is logged and the tries go on.
   */
  readonly onRetry?: (attempt: RetryAttempt) => void;
  /**
   * The source of the jitter's randomness, a number from 0 (inclusive) to 1 (exclusive);
   * `Math.random` by default. Tests give a fixed one.
   */
  readonly random?: () => number;
  /**
   * The error thrown when `signal` aborts during a wait, from the last error of the work; that
   * error itself by default.
   */
  readonly aborted?: (e: unknown) => unknown;
}

/** Tries a work again: delays that double, a wait the server asks for, waits that abort. */
export interface RetryTool {
  /** The wait before the first try again when the options give none: 100 ms. */
  readonly defaultDelayMs: number;
  /** The longest wait when the options give none: 30 000 ms. */
  readonly defaultMaxDelayMs: number;
  /**
   * Checks the options.
   * @throws {DeveloperError} `leyyo.util.retry.invalid-options` for times, delayMs or maxDelayMs
   * that is not a whole number of 0 or more, or a jitter that is not `'full'`, `'none'` or a
   * number from 0 to 1.
   */
  check(options: RetryOptions): void;
  /**
   * The wait before try `attempt + 1` after try `attempt` failed (1 for the first one), in whole
   * milliseconds: `delayMs`, doubled every time with `isBackoff`, never longer than `maxDelayMs`,
   * then spread by `jitter` (see `RetryJitter`) with `random` (`Math.random` by default).
   */
  delayOf(options: RetryOptions, attempt: number, random?: () => number): number;
  /**
   * The milliseconds of a `Retry-After` value (HTTP and the protocols that copy it): seconds
   * (`120`; a fraction such as `1.5` is read too), or an HTTP date (0 when it has passed);
   * `undefined` when there is none or it is unreadable (a negative number, a number that is no
   * date).
   */
  afterOf(value: string | undefined): number | undefined;
  /** Waits `ms`; a signal that aborts ends the wait early, without an error. */
  wait(ms: number, signal?: AbortSignal): Promise<void>;
  /**
   * Runs `work`, and again as the options say while it fails with a retryable error; the last
   * error is thrown. A wait the server asked for (`waitOf`) replaces the delay as it is, without
   * jitter; one longer than `maxDelayMs` ends the tries.
   * @throws {DeveloperError} `leyyo.util.retry.invalid-options`, see `check`.
   */
  run<R>(work: (attempt: number) => Promise<R>, options: RetryRunOptions): Promise<R>;
}

/** The options of `@Retryable`: the retry, and which errors are worth another try. */
export interface RetryableOptions extends RetryOptions {
  /** Error classes worth another try (an error of a subclass too); every error without it. */
  readonly retryOn?: readonly (abstract new (...args: never[]) => unknown)[];
  /** Whether an error is worth another try, beside `retryOn` (both must say yes). */
  readonly isRetryable?: (e: unknown) => boolean;
}
