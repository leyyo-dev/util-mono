import { DeveloperError, defineMethodInterceptor } from '@leyyo/core';
import { circuits } from './circuits.ts';
import type { CircuitBreakerOptions } from './types.ts';
import { FQN } from './leyyo/namespace.ts';

const circuitBreakerDef = defineMethodInterceptor<CircuitBreakerOptions>({
  fqn: FQN.of('CircuitBreaker'),
  validate: (options) => {
    circuits.check(options);
  },
  around: (call, next) => {
    const { name, ...options } = call.options;
    return circuits.of(name ?? `${call.cls.name}.${call.member}`, options).run(() => {
      const result = next();
      if (!(result instanceof Promise)) {
        throw new DeveloperError(
          'leyyo.util.circuit.not-async',
          `@CircuitBreaker needs a method that returns a promise: ${call.cls.name}.${call.member}`,
          {
            target: `${call.cls.name}.${call.member}`,
            hint: 'A circuit counts how calls to a remote service end; such calls are async.',
            fix: `Make ${call.member} async, or call circuits.of(name).run(...) yourself.`,
          },
        );
      }
      return result;
    });
  },
});

/**
 * Guards an async method of a service with a circuit: when its calls fail too often, the next
 * ones fail at once with `CircuitOpenError` (503) for `openMs`, then a few trial calls close it
 * again: `@CircuitBreaker({ failOn: [ServiceUnavailableError] })`. The circuit is named
 * `Class.method` unless `name` shares one between methods. With `@Retryable` of
 * `@leyyo/util-retry`, write the retry first (outside), so every try goes through the circuit,
 * and keep `CircuitOpenError` out of its tries (`isRetryable`).
 * @throws {DeveloperError} `leyyo.util.circuit.invalid-options` as the class is defined;
 * `leyyo.util.circuit.not-async` at the first call of a method that returns no promise.
 */
export const CircuitBreaker = circuitBreakerDef.factory((options: CircuitBreakerOptions = {}) =>
  circuitBreakerDef.decorate(options),
);
