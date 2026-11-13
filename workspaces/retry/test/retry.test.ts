import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DeveloperError } from '@leyyo/core';
import { retryTool, type RetryAttempt } from '@leyyo/util-retry';

/** An error of a test that a work fails with. */
class FlakyError extends DeveloperError {
  /** `value`: a wait in ms the server asked for, or a mark of the test. */
  constructor(readonly value?: number) {
    super('test.flaky', { hint: 'a test failure', fix: 'none' });
  }
}

/** A work that fails `failures` times, then answers `ok`; it counts its tries. */
function flaky(failures: number, error: (attempt: number) => FlakyError = () => new FlakyError()) {
  const attempts: number[] = [];
  const work = (attempt: number): Promise<string> => {
    attempts.push(attempt);
    return attempts.length > failures ? Promise.resolve('ok') : Promise.reject(error(attempt));
  };
  return { attempts, work };
}

/** The error a promise is rejected with. */
function caught(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => undefined,
    (e: unknown) => e,
  );
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('[1.1] check', () => {
  it('[1.1.1] whole numbers of 0 or more pass', () => {
    expect(() => {
      retryTool.check({ times: 0 });
    }).not.toThrow();
    expect(() => {
      retryTool.check({ times: 3, delayMs: 0, maxDelayMs: 1000 });
    }).not.toThrow();
  });

  it('[1.1.2] a negative number, a fraction or a missing times is refused with its option', () => {
    const of = (options: object): unknown => {
      try {
        retryTool.check(options as never);
        return undefined;
      } catch (e) {
        return e;
      }
    };
    for (const [options, option] of [
      [{ times: -1 }, 'times'],
      [{ times: 1.5 }, 'times'],
      [{}, 'times'],
      [{ times: 1, delayMs: -5 }, 'delayMs'],
      [{ times: 1, maxDelayMs: 0.5 }, 'maxDelayMs'],
    ] as const) {
      const error = of(options) as DeveloperError;
      expect(error).toBeInstanceOf(DeveloperError);
      expect(error.code).toBe('leyyo.util.retry.invalid-options');
      expect(error.params['option']).toBe(option);
      expect(error.params['hint']).toBeTypeOf('string');
      expect(error.params['fix']).toBeTypeOf('string');
    }
  });
});

describe('[1.2] delayOf', () => {
  it('[1.2.1] doubles delayMs up to maxDelayMs', () => {
    const options = { times: 10, delayMs: 100, maxDelayMs: 500 };
    expect([1, 2, 3, 4, 5].map((a) => retryTool.delayOf(options, a))).toEqual([
      100, 200, 400, 500, 500,
    ]);
  });

  it('[1.2.2] 100 ms and 30 s by default; isBackoff false keeps the delay', () => {
    expect(retryTool.delayOf({ times: 1 }, 1)).toBe(retryTool.defaultDelayMs);
    expect(retryTool.delayOf({ times: 20 }, 20)).toBe(retryTool.defaultMaxDelayMs);
    expect(retryTool.delayOf({ times: 3, delayMs: 50, isBackoff: false }, 3)).toBe(50);
  });
});

describe('[1.3] afterOf', () => {
  it('[1.3.1] whole seconds', () => {
    expect(retryTool.afterOf('0')).toBe(0);
    expect(retryTool.afterOf(' 120 ')).toBe(120_000);
  });

  it('[1.3.2] a date: the time until it, 0 when it has passed', () => {
    vi.setSystemTime(new Date('2026-11-14T10:00:00Z'));
    expect(retryTool.afterOf('Sat, 14 Nov 2026 10:00:30 GMT')).toBe(30_000);
    expect(retryTool.afterOf('Sat, 14 Nov 2026 09:00:00 GMT')).toBe(0);
  });

  it('[1.3.3] none or unreadable', () => {
    expect(retryTool.afterOf(undefined)).toBeUndefined();
    expect(retryTool.afterOf('soon')).toBeUndefined();
  });
});

describe('[1.4] wait', () => {
  it('[1.4.1] ends after its milliseconds', async () => {
    let isDone = false;
    void retryTool.wait(1000).then(() => (isDone = true));
    await vi.advanceTimersByTimeAsync(999);
    expect(isDone).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(isDone).toBe(true);
  });

  it('[1.4.2] an abort ends it early; an aborted signal does not wait at all', async () => {
    const controller = new AbortController();
    let isDone = false;
    void retryTool.wait(60_000, controller.signal).then(() => (isDone = true));
    controller.abort();
    await vi.advanceTimersByTimeAsync(0);
    expect(isDone).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    await retryTool.wait(60_000, controller.signal);
  });
});

describe('[1.5] run', () => {
  it('[1.5.1] tries again after doubling waits until the work succeeds', async () => {
    const { attempts, work } = flaky(2);
    const heard: RetryAttempt[] = [];
    const result = retryTool.run(work, {
      times: 3,
      delayMs: 100,
      onRetry: (a) => heard.push(a),
    });
    await vi.advanceTimersByTimeAsync(99);
    expect(attempts).toEqual([1]);
    await vi.advanceTimersByTimeAsync(1);
    expect(attempts).toEqual([1, 2]);
    await vi.advanceTimersByTimeAsync(200);
    await expect(result).resolves.toBe('ok');
    expect(attempts).toEqual([1, 2, 3]);
    expect(heard.map((h) => [h.attempt, h.delayMs])).toEqual([
      [1, 100],
      [2, 200],
    ]);
    expect(heard[0]?.error).toBeInstanceOf(FlakyError);
  });

  it('[1.5.2] throws the last error after times tries again; 0 runs once', async () => {
    const { attempts, work } = flaky(10, (attempt) => new FlakyError(attempt));
    const error = caught(retryTool.run(work, { times: 2, delayMs: 10 }));
    await vi.runAllTimersAsync();
    expect(((await error) as FlakyError).value).toBe(3);
    expect(attempts).toEqual([1, 2, 3]);

    const once = flaky(1);
    await expect(retryTool.run(once.work, { times: 0 })).rejects.toBeInstanceOf(FlakyError);
    expect(once.attempts).toEqual([1]);
  });

  it('[1.5.3] an error that is not retryable is thrown at once', async () => {
    const { attempts, work } = flaky(1);
    await expect(
      retryTool.run(work, { times: 3, isRetryable: (e) => !(e instanceof FlakyError) }),
    ).rejects.toBeInstanceOf(FlakyError);
    expect(attempts).toEqual([1]);
  });

  it('[1.5.4] a wait the server asks for replaces the delay; a longer one than maxDelayMs ends the tries', async () => {
    const asked = flaky(1, () => new FlakyError(5_000));
    const waitOf = (e: unknown): number | undefined =>
      e instanceof FlakyError ? e.value : undefined;
    const result = retryTool.run(asked.work, { times: 2, delayMs: 10, waitOf });
    await vi.advanceTimersByTimeAsync(4_999);
    expect(asked.attempts).toEqual([1]);
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toBe('ok');

    const tooLong = flaky(1, () => new FlakyError(60_000));
    await expect(
      retryTool.run(tooLong.work, { times: 2, maxDelayMs: 30_000, waitOf }),
    ).rejects.toBeInstanceOf(FlakyError);
    expect(tooLong.attempts).toEqual([1]);
  });

  it('[1.5.5] an abort in a wait stops the tries with the error of aborted, else the last error', async () => {
    const controller = new AbortController();
    const first = flaky(5);
    const canceled = new FlakyError(-1);
    const error = caught(
      retryTool.run(first.work, {
        times: 5,
        delayMs: 1_000,
        signal: controller.signal,
        aborted: () => canceled,
      }),
    );
    await vi.advanceTimersByTimeAsync(10);
    controller.abort();
    expect(await error).toBe(canceled);
    expect(first.attempts).toEqual([1]);

    const second = flaky(5);
    const last = caught(
      retryTool.run(second.work, { times: 5, delayMs: 1_000, signal: controller.signal }),
    );
    expect(await last).toBeInstanceOf(FlakyError);
    expect(second.attempts).toEqual([1]);
  });

  it('[1.5.6] invalid options are refused before the first try', async () => {
    const { attempts, work } = flaky(0);
    await expect(retryTool.run(work, { times: -1 })).rejects.toMatchObject({
      code: 'leyyo.util.retry.invalid-options',
    });
    expect(attempts).toEqual([]);
  });
});
