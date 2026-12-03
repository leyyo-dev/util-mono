import { afterEach, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import {
  BaseError,
  ConflictError,
  DeveloperError,
  logger,
  NotFoundError,
  ServiceUnavailableError,
} from '@leyyo/core';
import { testTool } from '@leyyo/core/testing';
import { enveloper } from '@leyyo/util-enveloper';

const DEFAULTS = enveloper.options;

afterEach(() => {
  enveloper.configure(DEFAULTS);
  logger.$testReset();
});

const fail = (): number => {
  throw new ConflictError('taken');
};
const failAsync = (): Promise<number> => Promise.reject(new ConflictError('taken'));
const nativeFail = (): number => {
  // A native error of third-party code.
  throw new RangeError('third party');
};

describe('swallow', () => {
  test('[util-t101] answers the callback, or the fallback and logs the error', () => {
    const lines = logger.$testCapture();
    assert.equal(
      enveloper.swallow(() => 5),
      5,
    );
    assert.equal(enveloper.swallow(fail), undefined);
    assert.equal(enveloper.swallow(fail, { fallback: 3 }), 3);
    assert.equal(lines.length, 2);
    assert.partialDeepStrictEqual(lines[0], {
      level: 'error',
      logger: 'leyyo.util.Enveloper',
      message: 'enveloper caught an error',
      fields: { method: 'swallow' },
    });
  });

  test('[util-t102] async, and without a log when the call or the enveloper says so', async () => {
    const lines = logger.$testCapture();
    assert.equal(await enveloper.swallowAsync(() => Promise.resolve(5)), 5);
    assert.equal(await enveloper.swallowAsync(failAsync, { fallback: 1, log: false }), 1);
    enveloper.configure({ log: false });
    assert.equal(await enveloper.swallowAsync(failAsync), undefined);
    assert.equal(enveloper.swallow(fail, { log: true }), undefined);
    assert.deepEqual(
      lines.map((l) => l.fields?.['method']),
      ['swallow'],
    );
  });

  test('[util-t103] ignored errors are never logged', () => {
    const lines = logger.$testCapture();
    enveloper.configure({ ignored: [ConflictError] });
    assert.equal(enveloper.swallow(fail, { fallback: 0 }), 0);
    assert.equal(lines.length, 0);
  });
});

describe('handle', () => {
  test('[util-t104] answers onError when the callback fails, the fallback when onError fails too', () => {
    logger.$testCapture();
    assert.equal(
      enveloper.handle(
        () => 1,
        () => 2,
      ),
      1,
    );
    assert.equal(
      enveloper.handle(fail, (e) => (e instanceof ConflictError ? 2 : 0)),
      2,
    );
    assert.equal(enveloper.handle(fail, fail, { fallback: 9 }), 9);
  });

  test('[util-t105] async, with an onError that answers a promise', async () => {
    logger.$testCapture();
    assert.equal(
      await enveloper.handleAsync(
        () => Promise.resolve(1),
        () => 2,
      ),
      1,
    );
    assert.equal(await enveloper.handleAsync(failAsync, () => Promise.resolve(2)), 2);
    assert.equal(await enveloper.handleAsync(failAsync, failAsync, { fallback: 9 }), 9);
  });
});

describe('ignore', () => {
  test('[util-t106] drops the answer and the error', async () => {
    const lines = logger.$testCapture();
    enveloper.ignore(fail);
    await assert.doesNotReject(enveloper.ignoreAsync(failAsync, { log: false }));
    assert.deepEqual(
      lines.map((l) => l.fields?.['method']),
      ['swallow'],
    );
  });
});

describe('propagate', () => {
  test('[util-t107] the fallback for ignored errors, known errors as they are', () => {
    enveloper.configure({ ignored: [NotFoundError], known: [ConflictError] });
    assert.equal(
      enveloper.propagate(() => 1),
      1,
    );
    assert.equal(
      enveloper.propagate(
        () => {
          throw new NotFoundError();
        },
        { fallback: 0 },
      ),
      0,
    );
    assert.throws(() => {
      enveloper.propagate(fail);
    }, ConflictError);
  });

  test('[util-t108] other errors are cast to a BaseError, or mapped by onOther', () => {
    const thrown = testTool.errorOf(() => enveloper.propagate(nativeFail));
    assert.ok(thrown instanceof BaseError);
    assert.ok(thrown.stack?.includes('third party'));
    assert.throws(() => {
      enveloper.propagate(fail);
    }, ConflictError);
    assert.throws(() => {
      enveloper.propagate(fail, { onOther: (e) => ServiceUnavailableError.from(e) });
    }, ServiceUnavailableError);
    enveloper.configure({ onOther: (e) => ServiceUnavailableError.from(e) });
    assert.throws(() => {
      enveloper.propagate(nativeFail);
    }, ServiceUnavailableError);
  });

  test('[util-t109] async, with an async onOther; a sync propagate refuses one', async () => {
    enveloper.configure({ ignored: [NotFoundError] });
    assert.equal(
      await enveloper.propagateAsync(() => Promise.reject(new NotFoundError()), { fallback: 4 }),
      4,
    );
    await assert.rejects(
      enveloper.propagateAsync(failAsync, {
        onOther: (e) => Promise.resolve(ServiceUnavailableError.from(e)),
      }),
      ServiceUnavailableError,
    );
    enveloper.configure({ known: [ConflictError] });
    await assert.rejects(enveloper.propagateAsync(failAsync), ConflictError);
    assert.equal(await enveloper.propagateAsync(() => Promise.resolve(2)), 2);
    assert.throws(() => {
      enveloper.propagate(nativeFail, {
        onOther: (e) => Promise.resolve(BaseError.from(e)),
      });
    }, DeveloperError);
  });
});

describe('either', () => {
  test('[util-t110] the answer as the first choice, the error cast as the second', async () => {
    assert.equal(enveloper.either(() => 1).first, 1);
    const failed = enveloper.either(nativeFail);
    assert.equal(failed.isSecond, true);
    assert.ok(failed.second instanceof BaseError);
    assert.equal((await enveloper.eitherAsync(() => Promise.resolve(2))).first, 2);
    assert.ok((await enveloper.eitherAsync(failAsync)).second instanceof ConflictError);
  });
});

describe('logging', () => {
  test('[util-t200] propagate and either never log, whatever the error', async () => {
    const lines = logger.$testCapture();
    enveloper.configure({ ignored: [NotFoundError], known: [ConflictError] });
    const notFound = (): number => {
      throw new NotFoundError();
    };
    assert.equal(enveloper.propagate(notFound, { fallback: 0 }), 0);
    testTool.errorOf(() => enveloper.propagate(fail));
    testTool.errorOf(() => enveloper.propagate(nativeFail));
    await testTool.rejectionOf(enveloper.propagateAsync(failAsync));
    await testTool.rejectionOf(enveloper.propagateAsync(() => Promise.reject(new RangeError('x'))));
    assert.equal(enveloper.either(fail).isSecond, true);
    assert.equal(enveloper.either(nativeFail).isSecond, true);
    assert.equal((await enveloper.eitherAsync(failAsync)).isSecond, true);
    assert.equal(lines.length, 0);
  });
});

describe('settings', () => {
  test('[util-t111] fork copies the settings; configure changes only the given ones', () => {
    enveloper.configure({ known: [ConflictError] });
    const quiet = enveloper.fork({ log: false });
    assert.equal(quiet.options.log, false);
    assert.deepEqual(quiet.options.known, [ConflictError]);
    assert.equal(enveloper.options.log, true);
    enveloper.configure({ log: false });
    assert.deepEqual(enveloper.options.known, [ConflictError]);
    assert.equal(enveloper.fork().options.log, false);
  });

  test('[util-t112] a callback that is not a function is a developer error', () => {
    const notFunction = 'x' as unknown as () => number;
    const thrown = testTool.errorOf(() => enveloper.swallow(notFunction));
    assert.equal((thrown as DeveloperError).code, 'leyyo.util.enveloper.not-function');
    assert.partialDeepStrictEqual((thrown as DeveloperError).params, {
      method: 'swallow',
      field: 'callback',
    });
    assert.throws(() => enveloper.handle(() => 1, notFunction), DeveloperError);
    assert.throws(() => {
      enveloper.configure({ onOther: notFunction as never });
    }, DeveloperError);
  });

  test('[util-t192] an onOther of a propagate call that is not a function is a developer error, before the callback runs', () => {
    let calls = 0;
    const work = (): number => {
      calls += 1;
      return 1;
    };
    const thrown = testTool.errorOf(() =>
      enveloper.propagate(work, { onOther: 'x' as unknown as () => BaseError }),
    );
    assert.equal((thrown as DeveloperError).code, 'leyyo.util.enveloper.not-function');
    assert.partialDeepStrictEqual((thrown as DeveloperError).params, {
      method: 'propagate',
      field: 'onOther',
    });
    assert.equal(calls, 0);
    // Without one of its own, the call takes the settings' onOther.
    assert.equal(enveloper.propagate(work, {}), 1);
  });

  test('[util-t193] an onOther of a propagateAsync call that is not a function is a developer error', async () => {
    let calls = 0;
    const work = (): Promise<number> => {
      calls += 1;
      return Promise.resolve(1);
    };
    const thrown = await enveloper
      .propagateAsync(work, { onOther: 42 as unknown as () => BaseError })
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    assert.equal((thrown as DeveloperError).code, 'leyyo.util.enveloper.not-function');
    assert.partialDeepStrictEqual((thrown as DeveloperError).params, {
      method: 'propagateAsync',
      field: 'onOther',
    });
    assert.equal(calls, 0);
  });
});

describe('callbacks that return a promise', () => {
  test('[util-t113] swallow, handle and ignore catch the rejection; either refuses the callback', async () => {
    const lines = logger.$testCapture();
    const rejecting = (): Promise<number> => Promise.reject(new ConflictError('taken'));
    assert.equal(await enveloper.swallow(rejecting, { fallback: Promise.resolve(3) }), 3);
    assert.equal(await enveloper.handle(rejecting, () => Promise.resolve(4)), 4);
    enveloper.ignore(rejecting);
    await testTool.flush();
    assert.deepEqual(
      lines.map((l) => l.fields?.['method']),
      ['swallow', 'handle', 'swallow'],
    );
    const thrown = testTool.errorOf(() => enveloper.either(rejecting));
    assert.equal((thrown as DeveloperError).code, 'leyyo.util.enveloper.async-callback');
  });
  test('[util-t194] a sync propagate refuses a thenable onOther, and its rejection is still caught', async () => {
    let rejectionHandlers = 0;
    const thenable = {
      then(_resolve?: unknown, reject?: unknown): void {
        if (typeof reject === 'function') {
          rejectionHandlers += 1;
        }
      },
    };
    const thrown = testTool.errorOf(() =>
      enveloper.propagate(nativeFail, { onOther: () => thenable as unknown as BaseError }),
    );
    assert.equal((thrown as DeveloperError).code, 'leyyo.util.enveloper.async-on-other');
    assert.equal(rejectionHandlers, 1);
    await testTool.flush();
  });
  test('[util-t114] a sync propagate refuses an async onOther without leaving its rejection unhandled', async () => {
    const thrown = testTool.errorOf(() =>
      enveloper.propagate(nativeFail, {
        onOther: (e) => Promise.reject(BaseError.from(e)),
      }),
    );
    assert.equal((thrown as DeveloperError).code, 'leyyo.util.enveloper.async-on-other');
    await testTool.flush();
  });
});
