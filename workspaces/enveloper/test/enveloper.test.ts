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

describe('[1.1] swallow', () => {
  test('[1.1.1] answers the callback, or the fallback and logs the error', () => {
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

  test('[1.1.2] async, and without a log when the call or the enveloper says so', async () => {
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

  test('[1.1.3] ignored errors are never logged', () => {
    const lines = logger.$testCapture();
    enveloper.configure({ ignored: [ConflictError] });
    assert.equal(enveloper.swallow(fail, { fallback: 0 }), 0);
    assert.equal(lines.length, 0);
  });
});

describe('[1.2] handle', () => {
  test('[1.2.1] answers onError when the callback fails, the fallback when onError fails too', () => {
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

  test('[1.2.2] async, with an onError that answers a promise', async () => {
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

describe('[1.3] ignore', () => {
  test('[1.3.1] drops the answer and the error', async () => {
    const lines = logger.$testCapture();
    enveloper.ignore(fail);
    await assert.doesNotReject(enveloper.ignoreAsync(failAsync, { log: false }));
    assert.deepEqual(
      lines.map((l) => l.fields?.['method']),
      ['swallow'],
    );
  });
});

describe('[1.4] propagate', () => {
  test('[1.4.1] the fallback for ignored errors, known errors as they are', () => {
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

  test('[1.4.2] other errors are cast to a BaseError, or mapped by onOther', () => {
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

  test('[1.4.3] async, with an async onOther; a sync propagate refuses one', async () => {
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

describe('[1.5] either', () => {
  test('[1.5.1] the answer as the first choice, the error cast as the second', async () => {
    assert.equal(enveloper.either(() => 1).first, 1);
    const failed = enveloper.either(nativeFail);
    assert.equal(failed.isSecond, true);
    assert.ok(failed.second instanceof BaseError);
    assert.equal((await enveloper.eitherAsync(() => Promise.resolve(2))).first, 2);
    assert.ok((await enveloper.eitherAsync(failAsync)).second instanceof ConflictError);
  });
});

describe('[1.6] settings', () => {
  test('[1.6.1] fork copies the settings; configure changes only the given ones', () => {
    enveloper.configure({ known: [ConflictError] });
    const quiet = enveloper.fork({ log: false });
    assert.equal(quiet.options.log, false);
    assert.deepEqual(quiet.options.known, [ConflictError]);
    assert.equal(enveloper.options.log, true);
    enveloper.configure({ log: false });
    assert.deepEqual(enveloper.options.known, [ConflictError]);
    assert.equal(enveloper.fork().options.log, false);
  });

  test('[1.6.2] a callback that is not a function is a developer error', () => {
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
});

describe('[1.7] callbacks that return a promise', () => {
  test('[1.7.1] swallow, handle and ignore catch the rejection; either refuses the callback', async () => {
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
  test('[1.7.2] a sync propagate refuses an async onOther without leaving its rejection unhandled', async () => {
    const thrown = testTool.errorOf(() =>
      enveloper.propagate(nativeFail, {
        onOther: (e) => Promise.reject(BaseError.from(e)),
      }),
    );
    assert.equal((thrown as DeveloperError).code, 'leyyo.util.enveloper.async-on-other');
    await testTool.flush();
  });
});
