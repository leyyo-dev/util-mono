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
    const jitter = options.jitter;
    if (
      jitter !== undefined &&
      jitter !== 'full' &&
      jitter !== 'none' &&
      (typeof jitter !== 'number' || !(jitter >= 0 && jitter <= 1))
    ) {
      throw new DeveloperError('leyyo.util.retry.invalid-options', {
        option: 'jitter',
        value: jitter,
        hint: "jitter of a retry is 'full' (a random wait up to the delay), 'none' (the delay as it is) or a number from 0 to 1 (the delay ± that share of it).",
        fix: "Give jitter as 'full', 'none' or a share such as 0.2, e.g. retryTool.run(work, { times: 3, jitter: 0.2 }).",
      });
    }
  }

  delayOf(options: RetryOptions, attempt: number, random: () => number = Math.random): number {
    const delayMs = options.delayMs ?? this.defaultDelayMs;
    const factor = options.isBackoff === false ? 1 : 2 ** Math.max(0, attempt - 1);
    const capped = Math.min(delayMs * factor, options.maxDelayMs ?? this.defaultMaxDelayMs);
    const jitter = options.jitter ?? 'full';
    if (jitter === 'none') {
      return capped;
    }
    if (jitter === 'full') {
      return Math.round(random() * capped);
    }
    return Math.max(0, Math.round(capped * (1 + jitter * (2 * random() - 1))));
  }

  afterOf(value: string | undefined): number | undefined {
    if (value === undefined) {
      return undefined;
    }
    const text = value.trim();
    if (/^\d+(\.\d+)?$/.test(text)) {
      return Math.round(Number(text) * 1000);
    }
    // An HTTP date names its day and month; numbers alone ('-1', '1.5.2') are no date.
    const at = /[a-z]/i.test(text) ? Date.parse(text) : Number.NaN;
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
    // Aborted before the first try: there is no error of the work, so the abort's reason is it.
    options.signal?.throwIfAborted();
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
        const given = options.waitOf?.(e);
        // A wait that is no number of 0 or more is ignored: the options' delay applies.
        const asked =
          given !== undefined && Number.isFinite(given) && given >= 0 ? given : undefined;
        if (asked !== undefined && asked > maxDelayMs) {
          throw e;
        }
        const delayMs = asked ?? this.delayOf(options, attempt, options.random);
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
