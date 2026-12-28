import { DeveloperError, defineMethodInterceptor, logger } from '@leyyo/core';
import { retryTool } from './retry.tool.ts';
import type { RetryableOptions } from './types.ts';
import { FQN } from './leyyo/namespace.ts';

const retryableDef = defineMethodInterceptor<RetryableOptions>({
  fqn: FQN.of('Retryable'),
  validate: (options) => {
    retryTool.check(options);
  },
  around: (call, next) =>
    retryTool.run(
      () => {
        const result = next();
        if (!(result instanceof Promise)) {
          throw new DeveloperError(
            'leyyo.util.retry.not-async',
            `@Retryable needs a method that returns a promise: ${call.cls.name}.${call.member}`,
            {
              target: `${call.cls.name}.${call.member}`,
              hint: 'A try again waits between tries; a method that answers at once cannot wait without blocking the process.',
              fix: `Make ${call.member} async, or call retryTool.run(...) around the work yourself.`,
            },
          );
        }
        return result;
      },
      {
        ...call.options,
        isRetryable: (e) =>
          !(e instanceof DeveloperError) &&
          (call.options.retryOn === undefined ||
            call.options.retryOn.some((cls) => e instanceof cls)) &&
          (call.options.isRetryable?.(e) ?? true),
        onRetry: ({ attempt, error, delayMs }) => {
          logger.named(call.cls).warn('tried again', {
            method: call.member,
            attempt,
            delayMs,
            error: error instanceof Error ? error.name : typeof error,
          });
        },
      },
    ),
});

/**
 * Tries an async method of a service again when it fails, with `retryTool` (delays that double up
 * to a limit, jitter): `@Retryable({ times: 3, retryOn: [ServiceUnavailableError] })`. Every
 * failed try that is tried again is logged as a warning. Only for methods that return a promise.
 * @throws {DeveloperError} `leyyo.util.retry.invalid-options` for wrong options, as the class is
 * defined; `leyyo.util.retry.not-async` at the first call of a method that returns no promise.
 */
export const Retryable = retryableDef.factory((options: RetryableOptions) =>
  retryableDef.decorate(options),
);
