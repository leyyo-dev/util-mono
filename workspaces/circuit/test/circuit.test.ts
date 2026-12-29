import { afterEach, beforeEach, describe, test, vi } from 'vitest';
import { strict as assert } from 'node:assert';
import { BaseError, DeveloperError, errorHeaders } from '@leyyo/core';
import { testTool } from '@leyyo/core/testing';
import { CircuitBreaker, CircuitOpenError, circuits } from '@leyyo/util-circuit';

class DownError extends BaseError {}
class BadInputError extends BaseError {}

const fail = (): Promise<never> => Promise.reject(new DownError('down'));
const pass = (): Promise<string> => Promise.resolve('ok');

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  circuits.$testReset();
});

describe('a circuit', () => {
  test('[util-t27] opens when the share of failures reaches the rate, then fails calls at once', async () => {
    const circuit = circuits.of('c1', { windowSize: 4, minimumCalls: 4, failureRate: 0.5 });
    await circuit.run(pass);
    await circuit.run(pass);
    await assert.rejects(circuit.run(fail), DownError);
    assert.equal(circuit.state, 'closed');
    await assert.rejects(circuit.run(fail), DownError);
    assert.equal(circuit.state, 'open');
    let isRun = false;
    const error = await testTool.rejectionOf(
      circuit.run(() => {
        isRun = true;
        return pass();
      }),
    );
    assert.ok(error instanceof CircuitOpenError);
    assert.equal(error.params['name'], 'c1');
    assert.equal(isRun, false);
  });

  test('[util-t211] a refusal carries Retry-After: until the next trial, at least one second', async () => {
    const circuit = circuits.of('c-after', { windowSize: 1, minimumCalls: 1, halfOpenCalls: 1 });
    await assert.rejects(circuit.run(fail), DownError);
    const open = await testTool.rejectionOf(circuit.run(pass));
    assert.deepEqual(errorHeaders.of(open), { 'Retry-After': '30' });
    vi.advanceTimersByTime(30_000);
    const trial = circuit.run(() => new Promise<string>((ok) => setTimeout(ok, 10, 'ok')));
    const taken = await testTool.rejectionOf(circuit.run(pass));
    assert.deepEqual(errorHeaders.of(taken), { 'Retry-After': '1' });
    vi.advanceTimersByTime(10);
    assert.equal(await trial, 'ok');
  });

  test('[util-t208] calls of before the outage neither take a trial nor open the circuit of a service that is back', async () => {
    const options = { windowSize: 2, minimumCalls: 2, openMs: 1000, halfOpenCalls: 2 };
    const circuit = circuits.of('c-late', options);
    const failLate: (() => void)[] = [];
    const hung = [1, 2, 3, 4].map(() =>
      circuit
        .run(
          () =>
            new Promise<never>((_, reject) => {
              failLate.push(() => {
                reject(new DownError('late'));
              });
            }),
        )
        .catch(() => undefined),
    );
    await assert.rejects(circuit.run(fail));
    await assert.rejects(circuit.run(fail));
    vi.advanceTimersByTime(1000);
    await circuit.run(pass);
    failLate.slice(0, 2).forEach((f) => {
      f();
    });
    await Promise.all(hung.slice(0, 2));
    assert.equal(circuit.state, 'half-open');
    await circuit.run(pass);
    assert.equal(circuit.state, 'closed');
    failLate.slice(2).forEach((f) => {
      f();
    });
    await Promise.all(hung);
    assert.equal(circuit.state, 'closed');
  });

  test('[util-t28] after openMs a few trial calls close it again, or open it again', async () => {
    const options = { windowSize: 2, minimumCalls: 2, openMs: 1000, halfOpenCalls: 2 };
    const circuit = circuits.of('c2', options);
    await assert.rejects(circuit.run(fail));
    await assert.rejects(circuit.run(fail));
    assert.equal(circuit.state, 'open');
    vi.advanceTimersByTime(1000);
    assert.equal(circuit.state, 'half-open');
    await circuit.run(pass);
    await circuit.run(pass);
    assert.equal(circuit.state, 'closed');
    await assert.rejects(circuit.run(fail));
    await assert.rejects(circuit.run(fail));
    vi.advanceTimersByTime(1000);
    await assert.rejects(circuit.run(fail));
    await circuit.run(pass);
    assert.equal(circuit.state, 'open');
  });

  test('[util-t29] only the errors of failOn count; wrong options are a developer error', async () => {
    const circuit = circuits.of('c3', { windowSize: 2, minimumCalls: 2, failOn: [DownError] });
    for (let i = 0; i < 3; i++) {
      await assert.rejects(circuit.run(() => Promise.reject(new BadInputError('bad'))));
    }
    assert.equal(circuit.state, 'closed');
    assert.equal(
      testTool.codeOf(() => circuits.of('c4', { failureRate: 2 })),
      'leyyo.util.circuit.invalid-options',
    );
    assert.equal(
      testTool.codeOf(() => circuits.of('c5', { windowSize: 5, minimumCalls: 6 })),
      'leyyo.util.circuit.invalid-options',
    );
  });
});

describe('@CircuitBreaker', () => {
  test('[util-t30] guards an async method; the circuit is named after the class and the method', async () => {
    class Stock {
      calls = 0;
      @CircuitBreaker({ windowSize: 2, minimumCalls: 2 })
      async reserve(): Promise<void> {
        await Promise.resolve();
        this.calls++;
        throw new DownError('down');
      }
    }
    const stock = new Stock();
    await assert.rejects(stock.reserve(), DownError);
    await assert.rejects(stock.reserve(), DownError);
    await assert.rejects(stock.reserve(), CircuitOpenError);
    assert.equal(stock.calls, 2);
    assert.equal(circuits.of('Stock.reserve').state, 'open');
  });

  test('[util-t31] a method that returns no promise fails at its first call', async () => {
    class Sync {
      @CircuitBreaker()
      now(): string {
        return 'now';
      }
    }
    const error = await testTool.rejectionOf(new Sync().now() as unknown as Promise<unknown>);
    assert.ok(error instanceof DeveloperError);
    assert.equal(error.code, 'leyyo.util.circuit.not-async');
  });

  test('[util-t202] a call an open circuit refuses is a refusal made on purpose, logged without a stack', () => {
    assert.equal(CircuitOpenError.isRefusal, true);
  });
});
