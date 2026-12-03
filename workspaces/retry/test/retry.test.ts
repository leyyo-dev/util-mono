import { afterEach, beforeEach, describe, test, vi } from 'vitest';
import { strict as assert } from 'node:assert';
import { BaseError, DeveloperError } from '@leyyo/core';
import { testTool } from '@leyyo/core/testing';
import { Retryable, retryTool, type RetryAttempt } from '@leyyo/util-retry';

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

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('check', () => {
  test('[util-t141] whole numbers of 0 or more pass', () => {
    assert.doesNotThrow(() => {
      retryTool.check({ times: 0 });
    });
    assert.doesNotThrow(() => {
      retryTool.check({ times: 3, delayMs: 0, maxDelayMs: 1000 });
    });
  });

  test('[util-t142] a negative number, a fraction or a missing times is refused with its option', () => {
    const of = (options: object): unknown =>
      testTool.errorOf(() => {
        retryTool.check(options as never);
      });
    for (const [options, option] of [
      [{ times: -1 }, 'times'],
      [{ times: 1.5 }, 'times'],
      [{}, 'times'],
      [{ times: 1, delayMs: -5 }, 'delayMs'],
      [{ times: 1, maxDelayMs: 0.5 }, 'maxDelayMs'],
    ] as const) {
      const error = of(options) as DeveloperError;
      assert.ok(error instanceof DeveloperError);
      assert.equal(error.code, 'leyyo.util.retry.invalid-options');
      assert.equal(error.params['option'], option);
      assert.equal(typeof error.params['hint'], 'string');
      assert.equal(typeof error.params['fix'], 'string');
    }
  });

  test('[util-t143] jitter is full, none or a share from 0 to 1', () => {
    for (const jitter of ['full', 'none', 0, 0.2, 1] as const) {
      assert.doesNotThrow(() => {
        retryTool.check({ times: 1, jitter });
      });
    }
    for (const jitter of ['half', -0.1, 1.5, Number.NaN, Infinity]) {
      const error = testTool.errorOf(() => {
        retryTool.check({ times: 1, jitter: jitter as never });
      });
      assert.ok(error instanceof DeveloperError);
      const developer = error;
      assert.equal(developer.code, 'leyyo.util.retry.invalid-options');
      assert.equal(developer.params['option'], 'jitter');
      assert.equal(typeof developer.params['hint'], 'string');
      assert.equal(typeof developer.params['fix'], 'string');
    }
  });
});

describe('delayOf', () => {
  test('[util-t144] doubles delayMs up to maxDelayMs', () => {
    const options = { times: 10, delayMs: 100, maxDelayMs: 500, jitter: 'none' } as const;
    assert.deepEqual(
      [1, 2, 3, 4, 5].map((a) => retryTool.delayOf(options, a)),
      [100, 200, 400, 500, 500],
    );
  });

  test('[util-t145] 100 ms and 30 s by default; isBackoff false keeps the delay', () => {
    assert.equal(retryTool.delayOf({ times: 1, jitter: 'none' }, 1), retryTool.defaultDelayMs);
    assert.equal(retryTool.delayOf({ times: 20, jitter: 'none' }, 20), retryTool.defaultMaxDelayMs);
    assert.equal(
      retryTool.delayOf({ times: 3, delayMs: 50, isBackoff: false, jitter: 'none' }, 3),
      50,
    );
  });

  test('[util-t146] full jitter by default: random(0, delay) of the capped delay', () => {
    const options = { times: 10, delayMs: 100, maxDelayMs: 500 };
    assert.equal(
      retryTool.delayOf(options, 3, () => 0.5),
      200,
    );
    assert.equal(
      retryTool.delayOf(options, 5, () => 0.5),
      250,
    );
    assert.equal(
      retryTool.delayOf({ ...options, jitter: 'full' }, 1, () => 0),
      0,
    );
    assert.equal(
      retryTool.delayOf({ ...options, jitter: 'full' }, 1, () => 0.999),
      100,
    );
  });

  test('[util-t147] none keeps the delay whatever random says', () => {
    const options = { times: 10, delayMs: 100, jitter: 'none' } as const;
    assert.equal(
      retryTool.delayOf(options, 2, () => 0),
      200,
    );
    assert.equal(
      retryTool.delayOf(options, 2, () => 0.9),
      200,
    );
  });

  test('[util-t148] a share spreads the delay by ± that share of it', () => {
    const options = { times: 10, delayMs: 1_000, maxDelayMs: 1_000, jitter: 0.2 };
    assert.equal(
      retryTool.delayOf(options, 1, () => 0),
      800,
    );
    assert.equal(
      retryTool.delayOf(options, 1, () => 0.5),
      1_000,
    );
    assert.equal(
      retryTool.delayOf(options, 4, () => 0.75),
      1_100,
    );
    assert.equal(
      retryTool.delayOf({ ...options, jitter: 0 }, 1, () => 0),
      1_000,
    );
    assert.equal(
      retryTool.delayOf({ ...options, jitter: 1 }, 1, () => 0),
      0,
    );
  });
});

describe('afterOf', () => {
  test('[util-t149] whole seconds', () => {
    assert.equal(retryTool.afterOf('0'), 0);
    assert.equal(retryTool.afterOf(' 120 '), 120_000);
  });

  test('[util-t150] a date: the time until it, 0 when it has passed', () => {
    vi.setSystemTime(new Date('2026-11-14T10:00:00Z'));
    assert.equal(retryTool.afterOf('Sat, 14 Nov 2026 10:00:30 GMT'), 30_000);
    assert.equal(retryTool.afterOf('Sat, 14 Nov 2026 09:00:00 GMT'), 0);
  });

  test('[util-t151] none or unreadable', () => {
    assert.equal(retryTool.afterOf(undefined), undefined);
    assert.equal(retryTool.afterOf('soon'), undefined);
  });
  test('[util-t152] fractions of seconds are read; negative numbers and numbers that are no date are not', () => {
    assert.equal(retryTool.afterOf('1.5'), 1500);
    assert.equal(retryTool.afterOf('-1'), undefined);
    assert.equal(retryTool.afterOf('1.5.2'), undefined);
    assert.equal(retryTool.afterOf('2026'), 2_026_000);
  });
});

describe('wait', () => {
  test('[util-t153] ends after its milliseconds', async () => {
    let isDone = false;
    void retryTool.wait(1000).then(() => (isDone = true));
    await vi.advanceTimersByTimeAsync(999);
    assert.equal(isDone, false);
    await vi.advanceTimersByTimeAsync(1);
    assert.equal(isDone, true);
  });

  test('[util-t154] an abort ends it early; an aborted signal does not wait at all', async () => {
    const controller = new AbortController();
    let isDone = false;
    void retryTool.wait(60_000, controller.signal).then(() => (isDone = true));
    controller.abort();
    await vi.advanceTimersByTimeAsync(0);
    assert.equal(isDone, true);
    assert.equal(vi.getTimerCount(), 0);
    await retryTool.wait(60_000, controller.signal);
  });
});

describe('run', () => {
  test('[util-t155] tries again after doubling waits until the work succeeds', async () => {
    const { attempts, work } = flaky(2);
    const heard: RetryAttempt[] = [];
    const result = retryTool.run(work, {
      times: 3,
      delayMs: 100,
      jitter: 'none',
      onRetry: (a) => heard.push(a),
    });
    await vi.advanceTimersByTimeAsync(99);
    assert.deepEqual(attempts, [1]);
    await vi.advanceTimersByTimeAsync(1);
    assert.deepEqual(attempts, [1, 2]);
    await vi.advanceTimersByTimeAsync(200);
    assert.equal(await result, 'ok');
    assert.deepEqual(attempts, [1, 2, 3]);
    assert.deepEqual(
      heard.map((h) => [h.attempt, h.delayMs]),
      [
        [1, 100],
        [2, 200],
      ],
    );
    assert.ok(heard[0]?.error instanceof FlakyError);
  });

  test('[util-t156] throws the last error after times tries again; 0 runs once', async () => {
    const { attempts, work } = flaky(10, (attempt) => new FlakyError(attempt));
    const error = testTool.rejectionOf(retryTool.run(work, { times: 2, delayMs: 10 }));
    await vi.runAllTimersAsync();
    assert.equal(((await error) as FlakyError).value, 3);
    assert.deepEqual(attempts, [1, 2, 3]);

    const once = flaky(1);
    await assert.rejects(retryTool.run(once.work, { times: 0 }), FlakyError);
    assert.deepEqual(once.attempts, [1]);
  });

  test('[util-t157] an error that is not retryable is thrown at once', async () => {
    const { attempts, work } = flaky(1);
    await assert.rejects(
      retryTool.run(work, { times: 3, isRetryable: (e) => !(e instanceof FlakyError) }),
      FlakyError,
    );
    assert.deepEqual(attempts, [1]);
  });

  test('[util-t158] a wait the server asks for replaces the delay; a longer one than maxDelayMs ends the tries', async () => {
    const asked = flaky(1, () => new FlakyError(5_000));
    const waitOf = (e: unknown): number | undefined =>
      e instanceof FlakyError ? e.value : undefined;
    const result = retryTool.run(asked.work, { times: 2, delayMs: 10, waitOf });
    await vi.advanceTimersByTimeAsync(4_999);
    assert.deepEqual(asked.attempts, [1]);
    await vi.advanceTimersByTimeAsync(1);
    assert.equal(await result, 'ok');

    const tooLong = flaky(1, () => new FlakyError(60_000));
    await assert.rejects(
      retryTool.run(tooLong.work, { times: 2, maxDelayMs: 30_000, waitOf }),
      FlakyError,
    );
    assert.deepEqual(tooLong.attempts, [1]);
  });

  test('[util-t159] an abort in a wait stops the tries with the error of aborted, else the last error', async () => {
    const controller = new AbortController();
    const first = flaky(5);
    const canceled = new FlakyError(-1);
    const error = testTool.rejectionOf(
      retryTool.run(first.work, {
        times: 5,
        delayMs: 1_000,
        signal: controller.signal,
        aborted: () => canceled,
      }),
    );
    await vi.advanceTimersByTimeAsync(10);
    controller.abort();
    assert.equal(await error, canceled);
    assert.deepEqual(first.attempts, [1]);

    // Aborted during a wait, without aborted: the last error. (A signal aborted before the first
    // try throws its reason without a try, util-t165.)
    const again = new AbortController();
    const second = flaky(5);
    const last = testTool.rejectionOf(
      retryTool.run(second.work, { times: 5, delayMs: 1_000, signal: again.signal }),
    );
    await vi.advanceTimersByTimeAsync(10);
    again.abort();
    assert.ok((await last) instanceof FlakyError);
    assert.deepEqual(second.attempts, [1]);
  });

  test('[util-t160] invalid options are refused before the first try', async () => {
    const { attempts, work } = flaky(0);
    await assert.rejects(retryTool.run(work, { times: -1 }), {
      code: 'leyyo.util.retry.invalid-options',
    });
    assert.deepEqual(attempts, []);
  });

  test('[util-t161] the waits of run are jittered with the given random (full by default, a share)', async () => {
    const full = flaky(2);
    const heard: RetryAttempt[] = [];
    const result = retryTool.run(full.work, {
      times: 3,
      delayMs: 100,
      random: () => 0.25,
      onRetry: (a) => heard.push(a),
    });
    await vi.advanceTimersByTimeAsync(24);
    assert.deepEqual(full.attempts, [1]);
    await vi.advanceTimersByTimeAsync(1);
    assert.deepEqual(full.attempts, [1, 2]);
    await vi.advanceTimersByTimeAsync(50);
    assert.equal(await result, 'ok');
    assert.deepEqual(
      heard.map((h) => h.delayMs),
      [25, 50],
    );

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
    assert.deepEqual(share.attempts, [1]);
    await vi.advanceTimersByTimeAsync(1);
    assert.equal(await second, 'ok');
    assert.deepEqual(
      shared.map((h) => h.delayMs),
      [1_200],
    );
  });

  test('[util-t162] a wait the server asks for is never jittered', async () => {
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
    assert.deepEqual(asked.attempts, [1]);
    await vi.advanceTimersByTimeAsync(1);
    assert.equal(await result, 'ok');
    assert.deepEqual(
      heard.map((h) => h.delayMs),
      [3_000],
    );
  });

  test('[util-t163] an invalid jitter is refused before the first try', async () => {
    const { attempts, work } = flaky(0);
    await assert.rejects(retryTool.run(work, { times: 1, jitter: 2 }), {
      code: 'leyyo.util.retry.invalid-options',
    });
    assert.deepEqual(attempts, []);
  });

  test('[util-t164] a wait the server asks for that is NaN or negative is ignored: the delay applies', async () => {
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
    assert.equal(await result, 'ok');
    assert.deepEqual(
      heard.map((h) => h.delayMs),
      [10, 20],
    );
  });

  test('[util-t165] a signal aborted before the first try throws its reason at once, without a try', async () => {
    const controller = new AbortController();
    const reason = new FlakyError(0);
    controller.abort(reason);
    const work = vi.fn(() => Promise.resolve('ok'));
    await assert.rejects(
      retryTool.run(work, { times: 3, signal: controller.signal, aborted: () => 'mapped' }),
      (e: unknown) => {
        assert.equal(e, reason);
        return true;
      },
    );
    assert.equal(work.mock.calls.length, 0);
  });

  test('[util-t166] a callback that throws never replaces the error of the work', async () => {
    const failing = (): never => {
      throw new Error('callback');
    };
    const error = new FlakyError(0);
    await assert.rejects(
      retryTool.run(() => Promise.reject(error), { times: 2, isRetryable: failing }),
      (e: unknown) => e === error,
    );
    const tries = vi.fn(() => Promise.reject(error));
    const result = retryTool.run(tries, {
      times: 2,
      delayMs: 0,
      waitOf: failing,
      onRetry: failing,
    });
    const settled = assert.rejects(result, (e: unknown) => e === error);
    await vi.advanceTimersByTimeAsync(10);
    await settled;
    assert.equal(tries.mock.calls.length, 3);
  });

  test('[util-t167] delayMs 0 stays 0 at any try; a wait is capped at the longest timer', () => {
    assert.equal(retryTool.delayOf({ times: 2000, delayMs: 0, jitter: 'none' }, 1500), 0);
    assert.equal(
      retryTool.delayOf(
        { times: 1, delayMs: 3_000_000_000, maxDelayMs: 4_000_000_000, jitter: 'none' },
        1,
      ),
      2_147_483_647,
    );
  });

  test('[util-t168] a signal aborted during a try ends the tries before onRetry', async () => {
    const controller = new AbortController();
    const onRetry = vi.fn();
    const error = new FlakyError(0);
    await assert.rejects(
      retryTool.run(
        () => {
          controller.abort();
          return Promise.reject(error);
        },
        { times: 3, signal: controller.signal, onRetry },
      ),
      (e: unknown) => e === error,
    );
    assert.equal(onRetry.mock.calls.length, 0);
  });
});

describe('@Retryable', () => {
  class DownError extends BaseError {}
  class BadInputError extends BaseError {}
  const fast = { delayMs: 0, jitter: 'none' } as const;

  test('[util-t169] tries an async method again until it succeeds; only the errors of retryOn', async () => {
    class Stock {
      failures = 2;
      calls = 0;
      @Retryable({ times: 3, ...fast, retryOn: [DownError] })
      async reserve(sku: string): Promise<string> {
        await Promise.resolve();
        this.calls++;
        if (this.failures-- > 0) {
          throw new DownError('down');
        }
        return `reserved ${sku}`;
      }

      @Retryable({ times: 3, ...fast, retryOn: [DownError] })
      async check(): Promise<void> {
        await Promise.resolve();
        this.calls++;
        throw new BadInputError('bad');
      }
    }
    const stock = new Stock();
    const reserved = stock.reserve('a');
    await vi.runAllTimersAsync();
    assert.equal(await reserved, 'reserved a');
    assert.equal(stock.calls, 3);
    const other = new Stock();
    await assert.rejects(other.check(), BadInputError);
    assert.equal(other.calls, 1);
  });

  test('[util-t201] never tries a DeveloperError again, also when retryOn or isRetryable takes it', async () => {
    class Mistake {
      calls = 0;
      @Retryable({ times: 3, ...fast })
      async plain(): Promise<void> {
        await Promise.resolve();
        this.calls++;
        throw new DeveloperError('leyyo.test.mistake');
      }

      @Retryable({ times: 3, ...fast, retryOn: [DeveloperError], isRetryable: () => true })
      async listed(): Promise<void> {
        await Promise.resolve();
        this.calls++;
        throw new FlakyError(0);
      }
    }
    const plain = new Mistake();
    await assert.rejects(plain.plain(), DeveloperError);
    assert.equal(plain.calls, 1);
    const listed = new Mistake();
    await assert.rejects(listed.listed(), FlakyError);
    assert.equal(listed.calls, 1);
  });

  test('[util-t170] wrong options fail as the class is defined; a method without a promise at its first call', async () => {
    assert.equal(
      testTool.codeOf(() => Retryable({ times: -1 })),
      'leyyo.util.retry.invalid-options',
    );
    class Sync {
      calls = 0;
      @Retryable({ times: 2, ...fast })
      now(): string {
        this.calls++;
        return 'now';
      }
    }
    const sync = new Sync();
    const error = await testTool.rejectionOf(sync.now() as unknown as Promise<unknown>);
    assert.ok(error instanceof DeveloperError);
    assert.equal(error.code, 'leyyo.util.retry.not-async');
    assert.equal(sync.calls, 1);
  });
});
