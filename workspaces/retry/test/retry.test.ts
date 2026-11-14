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

  it('[1.1.3] jitter is full, none or a share from 0 to 1', () => {
    for (const jitter of ['full', 'none', 0, 0.2, 1] as const) {
      expect(() => {
        retryTool.check({ times: 1, jitter });
      }).not.toThrow();
    }
    for (const jitter of ['half', -0.1, 1.5, Number.NaN, Infinity]) {
      let error: unknown;
      try {
        retryTool.check({ times: 1, jitter: jitter as never });
      } catch (e) {
        error = e;
      }
      expect(error).toBeInstanceOf(DeveloperError);
      const developer = error as DeveloperError;
      expect(developer.code).toBe('leyyo.util.retry.invalid-options');
      expect(developer.params['option']).toBe('jitter');
      expect(developer.params['hint']).toBeTypeOf('string');
      expect(developer.params['fix']).toBeTypeOf('string');
    }
  });
});

describe('[1.2] delayOf', () => {
  it('[1.2.1] doubles delayMs up to maxDelayMs', () => {
    const options = { times: 10, delayMs: 100, maxDelayMs: 500, jitter: 'none' } as const;
    expect([1, 2, 3, 4, 5].map((a) => retryTool.delayOf(options, a))).toEqual([
      100, 200, 400, 500, 500,
    ]);
  });

  it('[1.2.2] 100 ms and 30 s by default; isBackoff false keeps the delay', () => {
    expect(retryTool.delayOf({ times: 1, jitter: 'none' }, 1)).toBe(retryTool.defaultDelayMs);
    expect(retryTool.delayOf({ times: 20, jitter: 'none' }, 20)).toBe(retryTool.defaultMaxDelayMs);
    expect(retryTool.delayOf({ times: 3, delayMs: 50, isBackoff: false, jitter: 'none' }, 3)).toBe(
      50,
    );
  });

  it('[1.2.3] full jitter by default: random(0, delay) of the capped delay', () => {
    const options = { times: 10, delayMs: 100, maxDelayMs: 500 };
    expect(retryTool.delayOf(options, 3, () => 0.5)).toBe(200);
    expect(retryTool.delayOf(options, 5, () => 0.5)).toBe(250);
    expect(retryTool.delayOf({ ...options, jitter: 'full' }, 1, () => 0)).toBe(0);
    expect(retryTool.delayOf({ ...options, jitter: 'full' }, 1, () => 0.999)).toBe(100);
  });

  it('[1.2.4] none keeps the delay whatever random says', () => {
    const options = { times: 10, delayMs: 100, jitter: 'none' } as const;
    expect(retryTool.delayOf(options, 2, () => 0)).toBe(200);
    expect(retryTool.delayOf(options, 2, () => 0.9)).toBe(200);
  });

  it('[1.2.5] a share spreads the delay by ± that share of it', () => {
    const options = { times: 10, delayMs: 1_000, maxDelayMs: 1_000, jitter: 0.2 };
    expect(retryTool.delayOf(options, 1, () => 0)).toBe(800);
    expect(retryTool.delayOf(options, 1, () => 0.5)).toBe(1_000);
    expect(retryTool.delayOf(options, 4, () => 0.75)).toBe(1_100);
    expect(retryTool.delayOf({ ...options, jitter: 0 }, 1, () => 0)).toBe(1_000);
    expect(retryTool.delayOf({ ...options, jitter: 1 }, 1, () => 0)).toBe(0);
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
  it('[1.3.4] fractions of seconds are read; negative numbers and numbers that are no date are not', () => {
    expect(retryTool.afterOf('1.5')).toBe(1500);
    expect(retryTool.afterOf('-1')).toBeUndefined();
    expect(retryTool.afterOf('1.5.2')).toBeUndefined();
    expect(retryTool.afterOf('2026')).toBe(2_026_000);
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
      jitter: 'none',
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

    // Aborted during a wait, without aborted: the last error. (A signal aborted before the first
    // try throws its reason without a try, [1.5.11].)
    const again = new AbortController();
    const second = flaky(5);
    const last = caught(
      retryTool.run(second.work, { times: 5, delayMs: 1_000, signal: again.signal }),
    );
    await vi.advanceTimersByTimeAsync(10);
    again.abort();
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

  it('[1.5.7] the waits of run are jittered with the given random (full by default, a share)', async () => {
    const full = flaky(2);
    const heard: RetryAttempt[] = [];
    const result = retryTool.run(full.work, {
      times: 3,
      delayMs: 100,
      random: () => 0.25,
      onRetry: (a) => heard.push(a),
    });
    await vi.advanceTimersByTimeAsync(24);
    expect(full.attempts).toEqual([1]);
    await vi.advanceTimersByTimeAsync(1);
    expect(full.attempts).toEqual([1, 2]);
    await vi.advanceTimersByTimeAsync(50);
    await expect(result).resolves.toBe('ok');
    expect(heard.map((h) => h.delayMs)).toEqual([25, 50]);

    const share = flaky(1);
    const shared: RetryAttempt[] = [];
    const second = retryTool.run(share.work, {
      times: 1,
      delayMs: 1_000,
      jitter: 0.2,
      random: () => 1 - Number.EPSILON,
      onRetry: (a) => shared.push(a),
    });
    await vi.advanceTimersByTimeAsync(1_199);
    expect(share.attempts).toEqual([1]);
    await vi.advanceTimersByTimeAsync(1);
    await expect(second).resolves.toBe('ok');
    expect(shared.map((h) => h.delayMs)).toEqual([1_200]);
  });

  it('[1.5.8] a wait the server asks for is never jittered', async () => {
    const asked = flaky(1, () => new FlakyError(3_000));
    const heard: RetryAttempt[] = [];
    const result = retryTool.run(asked.work, {
      times: 1,
      delayMs: 10,
      jitter: 'full',
      random: () => 0,
      waitOf: (e) => (e instanceof FlakyError ? e.value : undefined),
      onRetry: (a) => heard.push(a),
    });
    await vi.advanceTimersByTimeAsync(2_999);
    expect(asked.attempts).toEqual([1]);
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toBe('ok');
    expect(heard.map((h) => h.delayMs)).toEqual([3_000]);
  });

  it('[1.5.9] an invalid jitter is refused before the first try', async () => {
    const { attempts, work } = flaky(0);
    await expect(retryTool.run(work, { times: 1, jitter: 2 })).rejects.toMatchObject({
      code: 'leyyo.util.retry.invalid-options',
    });
    expect(attempts).toEqual([]);
  });

  it('[1.5.10] a wait the server asks for that is NaN or negative is ignored: the delay applies', async () => {
    const heard: { delayMs: number }[] = [];
    const asked = flaky(2, (attempt) => new FlakyError(attempt === 1 ? Number.NaN : -5));
    const result = retryTool.run(asked.work, {
      times: 2,
      delayMs: 10,
      jitter: 'none',
      waitOf: (e) => (e instanceof FlakyError ? e.value : undefined),
      onRetry: (a) => heard.push(a),
    });
    await vi.advanceTimersByTimeAsync(30);
    await expect(result).resolves.toBe('ok');
    expect(heard.map((h) => h.delayMs)).toEqual([10, 20]);
  });

  it('[1.5.11] a signal aborted before the first try throws its reason at once, without a try', async () => {
    const controller = new AbortController();
    const reason = new FlakyError(0);
    controller.abort(reason);
    const work = vi.fn(() => Promise.resolve('ok'));
    await expect(
      retryTool.run(work, { times: 3, signal: controller.signal, aborted: () => 'mapped' }),
    ).rejects.toBe(reason);
    expect(work).not.toHaveBeenCalled();
  });
});
