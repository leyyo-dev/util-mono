import { afterEach, describe, expect, it } from 'vitest';
import {
  BaseError,
  ConflictError,
  DeveloperError,
  logger,
  NotFoundError,
  ServiceUnavailableError,
} from '@leyyo/core';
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
  it('[1.1.1] answers the callback, or the fallback and logs the error', () => {
    const lines = logger.$testCapture();
    expect(enveloper.swallow(() => 5)).toBe(5);
    expect(enveloper.swallow(fail)).toBeUndefined();
    expect(enveloper.swallow(fail, { fallback: 3 })).toBe(3);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({
      level: 'error',
      logger: 'leyyo.util.Enveloper',
      message: 'enveloper caught an error',
      fields: { method: 'swallow' },
    });
  });

  it('[1.1.2] async, and without a log when the call or the enveloper says so', async () => {
    const lines = logger.$testCapture();
    expect(await enveloper.swallowAsync(() => Promise.resolve(5))).toBe(5);
    expect(await enveloper.swallowAsync(failAsync, { fallback: 1, log: false })).toBe(1);
    enveloper.configure({ log: false });
    expect(await enveloper.swallowAsync(failAsync)).toBeUndefined();
    expect(enveloper.swallow(fail, { log: true })).toBeUndefined();
    expect(lines.map((l) => l.fields?.['method'])).toEqual(['swallow']);
  });

  it('[1.1.3] ignored errors are never logged', () => {
    const lines = logger.$testCapture();
    enveloper.configure({ ignored: [ConflictError] });
    expect(enveloper.swallow(fail, { fallback: 0 })).toBe(0);
    expect(lines).toHaveLength(0);
  });
});

describe('[1.2] handle', () => {
  it('[1.2.1] answers onError when the callback fails, the fallback when onError fails too', () => {
    logger.$testCapture();
    expect(
      enveloper.handle(
        () => 1,
        () => 2,
      ),
    ).toBe(1);
    expect(enveloper.handle(fail, (e) => (e instanceof ConflictError ? 2 : 0))).toBe(2);
    expect(enveloper.handle(fail, fail, { fallback: 9 })).toBe(9);
  });

  it('[1.2.2] async, with an onError that answers a promise', async () => {
    logger.$testCapture();
    expect(
      await enveloper.handleAsync(
        () => Promise.resolve(1),
        () => 2,
      ),
    ).toBe(1);
    expect(await enveloper.handleAsync(failAsync, () => Promise.resolve(2))).toBe(2);
    expect(await enveloper.handleAsync(failAsync, failAsync, { fallback: 9 })).toBe(9);
  });
});

describe('[1.3] ignore', () => {
  it('[1.3.1] drops the answer and the error', async () => {
    const lines = logger.$testCapture();
    enveloper.ignore(fail);
    await expect(enveloper.ignoreAsync(failAsync, { log: false })).resolves.toBeUndefined();
    expect(lines.map((l) => l.fields?.['method'])).toEqual(['swallow']);
  });
});

describe('[1.4] propagate', () => {
  it('[1.4.1] the fallback for ignored errors, known errors as they are', () => {
    enveloper.configure({ ignored: [NotFoundError], known: [ConflictError] });
    expect(enveloper.propagate(() => 1)).toBe(1);
    expect(
      enveloper.propagate(
        () => {
          throw new NotFoundError();
        },
        { fallback: 0 },
      ),
    ).toBe(0);
    expect(() => {
      enveloper.propagate(fail);
    }).toThrow(ConflictError);
  });

  it('[1.4.2] other errors are cast to a BaseError, or mapped by onOther', () => {
    let thrown: unknown;
    try {
      enveloper.propagate(nativeFail);
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(BaseError);
    expect((thrown as BaseError).stack).toContain('third party');
    expect(() => {
      enveloper.propagate(fail);
    }).toThrow(ConflictError);
    expect(() => {
      enveloper.propagate(fail, { onOther: (e) => ServiceUnavailableError.from(e) });
    }).toThrow(ServiceUnavailableError);
    enveloper.configure({ onOther: (e) => ServiceUnavailableError.from(e) });
    expect(() => {
      enveloper.propagate(nativeFail);
    }).toThrow(ServiceUnavailableError);
  });

  it('[1.4.3] async, with an async onOther; a sync propagate refuses one', async () => {
    enveloper.configure({ ignored: [NotFoundError] });
    await expect(
      enveloper.propagateAsync(() => Promise.reject(new NotFoundError()), { fallback: 4 }),
    ).resolves.toBe(4);
    await expect(
      enveloper.propagateAsync(failAsync, {
        onOther: (e) => Promise.resolve(ServiceUnavailableError.from(e)),
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableError);
    enveloper.configure({ known: [ConflictError] });
    await expect(enveloper.propagateAsync(failAsync)).rejects.toBeInstanceOf(ConflictError);
    await expect(enveloper.propagateAsync(() => Promise.resolve(2))).resolves.toBe(2);
    expect(() => {
      enveloper.propagate(nativeFail, {
        onOther: (e) => Promise.resolve(BaseError.from(e)),
      });
    }).toThrow(DeveloperError);
  });
});

describe('[1.5] either', () => {
  it('[1.5.1] the answer as the first choice, the error cast as the second', async () => {
    expect(enveloper.either(() => 1).first).toBe(1);
    const failed = enveloper.either(nativeFail);
    expect(failed.isSecond).toBe(true);
    expect(failed.second).toBeInstanceOf(BaseError);
    expect((await enveloper.eitherAsync(() => Promise.resolve(2))).first).toBe(2);
    expect((await enveloper.eitherAsync(failAsync)).second).toBeInstanceOf(ConflictError);
  });
});

describe('[1.6] settings', () => {
  it('[1.6.1] fork copies the settings; configure changes only the given ones', () => {
    enveloper.configure({ known: [ConflictError] });
    const quiet = enveloper.fork({ log: false });
    expect(quiet.options.log).toBe(false);
    expect(quiet.options.known).toEqual([ConflictError]);
    expect(enveloper.options.log).toBe(true);
    enveloper.configure({ log: false });
    expect(enveloper.options.known).toEqual([ConflictError]);
    expect(enveloper.fork().options.log).toBe(false);
  });

  it('[1.6.2] a callback that is not a function is a developer error', () => {
    const notFunction = 'x' as unknown as () => number;
    let thrown: unknown;
    try {
      enveloper.swallow(notFunction);
    } catch (e) {
      thrown = e;
    }
    expect((thrown as DeveloperError).code).toBe('leyyo.util.enveloper.not-function');
    expect((thrown as DeveloperError).params).toMatchObject({
      method: 'swallow',
      field: 'callback',
    });
    expect(() => enveloper.handle(() => 1, notFunction)).toThrow(DeveloperError);
    expect(() => {
      enveloper.configure({ onOther: notFunction as never });
    }).toThrow(DeveloperError);
  });
});

describe('[1.7] callbacks that return a promise', () => {
  it('[1.7.1] swallow, handle and ignore catch the rejection; either refuses the callback', async () => {
    const lines = logger.$testCapture();
    const rejecting = (): Promise<number> => Promise.reject(new ConflictError('taken'));
    expect(await enveloper.swallow(rejecting, { fallback: Promise.resolve(3) })).toBe(3);
    expect(await enveloper.handle(rejecting, () => Promise.resolve(4))).toBe(4);
    enveloper.ignore(rejecting);
    await new Promise((resolve) => setImmediate(resolve));
    expect(lines.map((l) => l.fields?.['method'])).toEqual(['swallow', 'handle', 'swallow']);
    let thrown: unknown;
    try {
      enveloper.either(rejecting);
    } catch (e) {
      thrown = e;
    }
    expect((thrown as DeveloperError).code).toBe('leyyo.util.enveloper.async-callback');
  });
});
