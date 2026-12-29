import { DeveloperError, errorHeaders, logger } from '@leyyo/core';
import { CircuitOpenError } from './errors/circuit-open.error.ts';
import type { Circuit, CircuitOptions, Circuits, CircuitState } from './types.ts';

/** The options with their defaults. */
interface Settings {
  readonly failureRate: number;
  readonly windowSize: number;
  readonly minimumCalls: number;
  readonly openMs: number;
  readonly halfOpenCalls: number;
  readonly isFailure: (e: unknown) => boolean;
}

const log = logger.named('leyyo.util.Circuit');

/** One circuit: a window of the last outcomes, and when it opened. */
class CircuitImpl implements Circuit {
  /** The last outcomes, `true` for a failure. */
  private _window: boolean[] = [];
  private _state: CircuitState = 'closed';
  private _openedAt = 0;
  /** Trial calls started and their outcomes, while half-open. */
  private _trials = 0;
  /** Raised at every change of the state: an outcome counts only in the turn its call began in. */
  private _turn = 0;
  private _trialOutcomes: boolean[] = [];

  constructor(
    readonly name: string,
    private readonly _settings: Settings,
  ) {}

  get state(): CircuitState {
    if (this._state === 'open' && Date.now() - this._openedAt >= this._settings.openMs) {
      return 'half-open';
    }
    return this._state;
  }

  async run<R>(work: () => Promise<R>): Promise<R> {
    const turn = this._admit();
    let outcome: boolean | undefined;
    try {
      const result = await work();
      outcome = false;
      return result;
    } catch (e) {
      outcome = this._settings.isFailure(e) ? true : undefined;
      throw e;
    } finally {
      // A call of an earlier turn says how the service was then: one that hung through the outage
      // and fails now must not open the circuit of a service that is back.
      if (turn === this._turn) {
        this._record(outcome);
      }
    }
  }

  /**
   * Lets a call through and answers the turn it belongs to, or throws when the circuit is open or
   * its trial calls are taken.
   */
  private _admit(): number {
    if (this._state === 'open') {
      const left = this._settings.openMs - (Date.now() - this._openedAt);
      if (left > 0) {
        throw this._refusal(left);
      }
      this._moveTo('half-open');
    }
    if (this._state === 'half-open') {
      if (this._trials >= this._settings.halfOpenCalls) {
        throw this._refusal(0);
      }
      this._trials++;
    }
    return this._turn;
  }

  /**
   * The refusal of a call. `Retry-After` goes with it, in whole seconds and at least 1, so the 503
   * a service answers tells its callers when to try again (http-394).
   */
  private _refusal(retryAfterMs: number): CircuitOpenError {
    return errorHeaders.set(new CircuitOpenError({ name: this.name, retryAfterMs }), {
      'Retry-After': String(Math.max(1, Math.ceil(retryAfterMs / 1000))),
    });
  }

  /** Counts an outcome: `true` a failure, `false` a success, `undefined` not counted. */
  private _record(outcome: boolean | undefined): void {
    if (this._state === 'half-open') {
      if (outcome === undefined) {
        // A call that does not count gives its trial back.
        this._trials--;
        return;
      }
      this._trialOutcomes.push(outcome);
      if (this._trialOutcomes.length >= this._settings.halfOpenCalls) {
        this._moveTo(
          this._rateOf(this._trialOutcomes) >= this._settings.failureRate ? 'open' : 'closed',
        );
      }
      return;
    }
    if (outcome === undefined || this._state !== 'closed') {
      return;
    }
    this._window.push(outcome);
    if (this._window.length > this._settings.windowSize) {
      this._window.shift();
    }
    if (
      this._window.length >= this._settings.minimumCalls &&
      this._rateOf(this._window) >= this._settings.failureRate
    ) {
      this._moveTo('open');
    }
  }

  private _rateOf(outcomes: readonly boolean[]): number {
    return outcomes.length === 0 ? 0 : outcomes.filter((o) => o).length / outcomes.length;
  }

  private _moveTo(state: CircuitState): void {
    this._state = state;
    this._turn++;
    this._trials = 0;
    this._trialOutcomes = [];
    if (state === 'open') {
      this._openedAt = Date.now();
      log.warn('circuit opened', { circuit: this.name, openMs: this._settings.openMs });
    } else if (state === 'closed') {
      this._window = [];
      log.info('circuit closed', { circuit: this.name });
    }
  }
}

class CircuitsImpl implements Circuits {
  private readonly _circuits = new Map<string, CircuitImpl>();

  of(name: string, options: CircuitOptions = {}): Circuit {
    let circuit = this._circuits.get(name);
    if (circuit === undefined) {
      this.check(options);
      circuit = new CircuitImpl(name, this._settingsOf(options));
      this._circuits.set(name, circuit);
    }
    return circuit;
  }

  check(options: CircuitOptions): void {
    const isWhole = (v: number | undefined, min: number): boolean =>
      v === undefined || (Number.isInteger(v) && v >= min);
    const rate = options.failureRate;
    const bad = [
      ...(rate === undefined || (rate > 0 && rate <= 1) ? [] : ['failureRate']),
      ...(isWhole(options.windowSize, 1) ? [] : ['windowSize']),
      ...(isWhole(options.minimumCalls, 1) ? [] : ['minimumCalls']),
      ...(isWhole(options.openMs, 0) ? [] : ['openMs']),
      ...(isWhole(options.halfOpenCalls, 1) ? [] : ['halfOpenCalls']),
      ...((options.minimumCalls ?? 10) <= (options.windowSize ?? 20) ? [] : ['minimumCalls']),
    ];
    if (bad.length > 0) {
      throw new DeveloperError(
        'leyyo.util.circuit.invalid-options',
        `Circuit options out of range: ${[...new Set(bad)].join(', ')}`,
        {
          options: [...new Set(bad)],
          hint: 'failureRate is above 0 and at most 1; windowSize, minimumCalls and halfOpenCalls are whole numbers of 1 or more, minimumCalls at most windowSize; openMs a whole number of 0 or more.',
          fix: 'Give the options in range, e.g. { failureRate: 0.5, windowSize: 20, minimumCalls: 10, openMs: 30000, halfOpenCalls: 3 }.',
        },
      );
    }
  }

  $testReset(): void {
    this._circuits.clear();
  }

  private _settingsOf(options: CircuitOptions): Settings {
    const { failOn, isFailure } = options;
    return {
      failureRate: options.failureRate ?? 0.5,
      windowSize: options.windowSize ?? 20,
      minimumCalls: options.minimumCalls ?? 10,
      openMs: options.openMs ?? 30_000,
      halfOpenCalls: options.halfOpenCalls ?? 3,
      isFailure: (e) =>
        (failOn === undefined || failOn.some((cls) => e instanceof cls)) &&
        (isFailure?.(e) ?? true),
    };
  }
}

/** The circuits of the process, by name: `circuits.of('stock').run(() => call())`. */
export const circuits: Circuits = new CircuitsImpl();
