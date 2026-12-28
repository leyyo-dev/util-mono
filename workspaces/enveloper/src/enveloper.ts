import { BaseError, DeveloperError, logger, type AnyClass } from '@leyyo/core';
import { Either } from '@leyyo/util-either';
import type { EnvelopeOptions, Enveloper, EnveloperOptions, PropagateOptions } from './types.ts';
import { FQN } from './leyyo/namespace.ts';

const log = logger.named(FQN.of('Enveloper'));

const DEFAULTS: Required<EnveloperOptions> = {
  log: true,
  ignored: [],
  known: [],
  onOther: (error) => BaseError.cast(error),
};

class EnveloperImpl implements Enveloper {
  private _options: Required<EnveloperOptions>;

  constructor(options: Required<EnveloperOptions>) {
    this._options = options;
  }

  get options(): Readonly<Required<EnveloperOptions>> {
    return this._options;
  }

  configure(options: EnveloperOptions): void {
    this._options = this._merge(options);
  }

  fork(options: EnveloperOptions = {}): Enveloper {
    return new EnveloperImpl(this._merge(options));
  }

  swallow<T>(callback: () => T, options: EnvelopeOptions<T> = {}): T | undefined {
    this._checkFunction('swallow', 'callback', callback);
    try {
      const answer = callback();
      if (this._isPromise(answer)) {
        // A callback that returns a promise is swallowed when the promise rejects too.
        return answer.then(undefined, (e: unknown) => {
          this._log('swallow', e, options.log);
          return options.fallback;
        }) as T;
      }
      return answer;
    } catch (e) {
      this._log('swallow', e, options.log);
      return options.fallback;
    }
  }

  async swallowAsync<T>(
    callback: () => Promise<T>,
    options: EnvelopeOptions<T> = {},
  ): Promise<T | undefined> {
    this._checkFunction('swallowAsync', 'callback', callback);
    try {
      return await callback();
    } catch (e) {
      this._log('swallowAsync', e, options.log);
      return options.fallback;
    }
  }

  handle<T>(
    callback: () => T,
    onError: (error: unknown) => T,
    options: EnvelopeOptions<T> = {},
  ): T | undefined {
    this._checkFunction('handle', 'callback', callback);
    this._checkFunction('handle', 'onError', onError);
    try {
      const answer = callback();
      if (this._isPromise(answer)) {
        // A callback that returns a promise is handled when the promise rejects too.
        return answer.then(undefined, (e: unknown) => {
          this._log('handle', e, options.log);
          return this.swallow(() => onError(e), options);
        }) as T;
      }
      return answer;
    } catch (e) {
      this._log('handle', e, options.log);
      return this.swallow(() => onError(e), options);
    }
  }

  async handleAsync<T>(
    callback: () => Promise<T>,
    onError: (error: unknown) => T | Promise<T>,
    options: EnvelopeOptions<T> = {},
  ): Promise<T | undefined> {
    this._checkFunction('handleAsync', 'callback', callback);
    this._checkFunction('handleAsync', 'onError', onError);
    try {
      return await callback();
    } catch (e) {
      this._log('handleAsync', e, options.log);
      return this.swallowAsync(async () => onError(e), options);
    }
  }

  ignore(callback: () => unknown, options: Pick<EnvelopeOptions<unknown>, 'log'> = {}): void {
    this.swallow(callback, options);
  }

  async ignoreAsync(
    callback: () => Promise<unknown>,
    options: Pick<EnvelopeOptions<unknown>, 'log'> = {},
  ): Promise<void> {
    await this.swallowAsync(callback, options);
  }

  propagate<T>(callback: () => T, options: PropagateOptions<T> = {}): T | undefined {
    this._checkFunction('propagate', 'callback', callback);
    const onOther = options.onOther ?? this._options.onOther;
    this._checkFunction('propagate', 'onOther', onOther);
    try {
      return callback();
    } catch (e) {
      if (this._isOf(e, this._options.ignored)) {
        return options.fallback;
      }
      if (this._isOf(e, this._options.known)) {
        throw e;
      }
      const mapped = onOther(e);
      if (this._isPromise(mapped)) {
        // Its rejection is reported through the developer error, never left unhandled.
        mapped.then(undefined, () => undefined);
        throw new DeveloperError(
          'leyyo.util.enveloper.async-on-other',
          'propagate takes an onOther that answers at once; use propagateAsync',
          {
            hint: 'propagate is synchronous, so it cannot wait for a promise that onOther returns.',
            fix: 'Use await enveloper.propagateAsync(callback, { onOther }) with an async onOther, or make onOther return the error at once: onOther: (e) => ServiceUnavailableError.from(e).',
          },
        );
      }
      throw mapped;
    }
  }

  async propagateAsync<T>(
    callback: () => Promise<T>,
    options: PropagateOptions<T> = {},
  ): Promise<T | undefined> {
    this._checkFunction('propagateAsync', 'callback', callback);
    const onOther = options.onOther ?? this._options.onOther;
    this._checkFunction('propagateAsync', 'onOther', onOther);
    try {
      return await callback();
    } catch (e) {
      if (this._isOf(e, this._options.ignored)) {
        return options.fallback;
      }
      if (this._isOf(e, this._options.known)) {
        throw e;
      }
      throw await onOther(e);
    }
  }

  either<T>(callback: () => T): Either<T, BaseError> {
    this._checkFunction('either', 'callback', callback);
    let answer: T;
    try {
      answer = callback();
    } catch (e) {
      return Either.second(BaseError.cast(e));
    }
    if (this._isPromise(answer)) {
      // Its rejection is reported through the developer error, never left unhandled.
      answer.then(undefined, () => undefined);
      throw new DeveloperError(
        'leyyo.util.enveloper.async-callback',
        'either takes a callback that answers at once; use eitherAsync',
        {
          hint: 'either is synchronous, so it cannot put the rejection of a promise into the Either.',
          fix: 'Use await enveloper.eitherAsync(callback) for a callback that returns a promise.',
        },
      );
    }
    return Either.first(answer);
  }

  async eitherAsync<T>(callback: () => Promise<T>): Promise<Either<T, BaseError>> {
    this._checkFunction('eitherAsync', 'callback', callback);
    try {
      return Either.first(await callback());
    } catch (e) {
      return Either.second(BaseError.cast(e));
    }
  }

  /** The current settings with the given ones in place. */
  private _merge(options: EnveloperOptions): Required<EnveloperOptions> {
    const merged = { ...this._options };
    for (const [key, value] of Object.entries(options) as [string, unknown][]) {
      if (value !== undefined) {
        Object.assign(merged, { [key]: value });
      }
    }
    this._checkFunction('configure', 'onOther', merged.onOther);
    return merged;
  }

  /**
   * @throws {DeveloperError} `leyyo.util.enveloper.not-function` when a callback is not one.
   */
  private _checkFunction(method: string, field: string, value: unknown): void {
    if (typeof value !== 'function') {
      throw new DeveloperError(
        'leyyo.util.enveloper.not-function',
        `${field} of ${method} is not a function`,
        {
          method,
          field,
          hint: `enveloper.${method} calls ${field}, so it must be a function.`,
          fix:
            field === 'onOther'
              ? 'Pass a function that turns an error into the one to throw: onOther: (e) => ServiceUnavailableError.from(e).'
              : `Pass the work as a function: enveloper.${method}(() => service.load(id)).`,
        },
      );
    }
  }

  private _isPromise(value: unknown): value is PromiseLike<unknown> {
    return (
      (typeof value === 'object' || typeof value === 'function') &&
      value !== null &&
      typeof (value as { then?: unknown }).then === 'function'
    );
  }

  private _isOf(error: unknown, classes: readonly AnyClass[]): boolean {
    return classes.some((cls) => error instanceof cls);
  }

  /** Logs a caught error unless it is ignored or logging is off. */
  private _log(method: string, error: unknown, isLogged: boolean | undefined): void {
    if ((isLogged ?? this._options.log) && !this._isOf(error, this._options.ignored)) {
      log.error('enveloper caught an error', error, { method });
    }
  }
}

/** The enveloper of the process; `enveloper.fork(...)` makes one with other settings. */
export const enveloper: Enveloper = new EnveloperImpl(DEFAULTS);
