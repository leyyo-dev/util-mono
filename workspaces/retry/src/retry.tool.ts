import { DeveloperError } from '@leyyo/core';
import type { RetryOptions, RetryRunOptions, RetryTool } from './types.ts';

class RetryToolImpl implements RetryTool {
  readonly defaultDelayMs: number = 100;
  readonly defaultMaxDelayMs: number = 30_000;

  check(options: RetryOptions): void {
    const values = {
      times: options.times,
      delayMs: options.delayMs,
      maxDelayMs: options.maxDelayMs,
    };
    for (const [option, value] of Object.entries(values)) {
      if (option !== 'times' && value === undefined) {
        continue;
      }
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
        throw new DeveloperError('leyyo.util.retry.invalid-options', {
          option,
          value,
          hint: `${option} of a retry is a whole number of 0 or more: times counts the tries after the first one, delayMs and maxDelayMs are milliseconds.`,
          fix: `Give ${option} as a whole number, e.g. retryTool.run(work, { times: 3, delayMs: 200, maxDelayMs: 5_000 }).`,
        });
      }
    }
  }

  delayOf(options: RetryOptions, attempt: number): number {
    const delayMs = options.delayMs ?? this.defaultDelayMs;
    const factor = options.isBackoff === false ? 1 : 2 ** Math.max(0, attempt - 1);
    return Math.min(delayMs * factor, options.maxDelayMs ?? this.defaultMaxDelayMs);
  }

  afterOf(value: string | undefined): number | undefined {
    if (value === undefined) {
      return undefined;
    }
    const text = value.trim();
    if (/^\d+$/.test(text)) {
      return Number(text) * 1000;
    }
    const at = Date.parse(text);
    return Number.isNaN(at) ? undefined : Math.max(0, at - Date.now());
  }

  wait(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      if (signal?.aborted === true) {
        resolve();
        return;
      }
      const done = (): void => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', done);
        resolve();
      };
      const timer = setTimeout(done, ms);
      signal?.addEventListener('abort', done, { once: true });
    });
  }

  async run<R>(work: (attempt: number) => Promise<R>, options: RetryRunOptions): Promise<R> {
    this.check(options);
    const maxDelayMs = options.maxDelayMs ?? this.defaultMaxDelayMs;
    for (let attempt = 1; ; attempt++) {
      try {
        return await work(attempt);
      } catch (e) {
        if (
          attempt > options.times ||
          (options.isRetryable !== undefined && !options.isRetryable(e))
        ) {
          throw e;
        }
        const asked = options.waitOf?.(e);
        if (asked !== undefined && asked > maxDelayMs) {
          throw e;
        }
        const delayMs = asked ?? this.delayOf(options, attempt);
        options.onRetry?.({ attempt, error: e, delayMs });
        await this.wait(delayMs, options.signal);
        if (options.signal?.aborted === true) {
          throw options.aborted === undefined ? e : options.aborted(e);
        }
      }
    }
  }
}

/** Tries a work again; see `RetryTool`. */
export const retryTool: RetryTool = new RetryToolImpl();
