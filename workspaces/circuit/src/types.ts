/** The state of a circuit (Resilience4j's names): calls go through, fail at once, or a few try. */
export type CircuitState = 'closed' | 'open' | 'half-open';

/**
 * How a circuit opens and closes: by the share of failures among the last calls, as Resilience4j's
 * count-based window does.
 */
export interface CircuitOptions {
  /** The share of failures that opens the circuit, above 0 and at most 1; 0.5 by default. */
  readonly failureRate?: number;
  /** The last calls the share is counted over; 20 by default. */
  readonly windowSize?: number;
  /** The calls needed before the share counts at all; 10 by default, at most `windowSize`. */
  readonly minimumCalls?: number;
  /** How long an open circuit fails calls before it lets trial calls through; 30 000 ms by default. */
  readonly openMs?: number;
  /** The trial calls of a half-open circuit; 3 by default. Their share closes or opens it again. */
  readonly halfOpenCalls?: number;
  /** Error classes that count as failures (subclasses too); every error without it. */
  readonly failOn?: readonly (abstract new (...args: never[]) => unknown)[];
  /** Whether an error counts as a failure, beside `failOn`; an error that does not is not counted. */
  readonly isFailure?: (e: unknown) => boolean;
}

/** One circuit, shared by its name in the process. */
export interface Circuit {
  readonly name: string;
  /** The state now (an open circuit whose time is up is half-open). */
  readonly state: CircuitState;
  /**
   * Runs `work` when the circuit lets it through and counts how it ended.
   * @throws {CircuitOpenError} without running it when the circuit is open.
   */
  run<R>(work: () => Promise<R>): Promise<R>;
}

/** The circuits of the process, by name. */
export interface Circuits {
  /**
   * The circuit of `name`, made with `options` at its first use; later calls get the same one
   * (their options are ignored).
   * @throws {DeveloperError} `leyyo.util.circuit.invalid-options` for options out of range.
   */
  of(name: string, options?: CircuitOptions): Circuit;
  /**
   * Checks the options.
   * @throws {DeveloperError} `leyyo.util.circuit.invalid-options`.
   */
  check(options: CircuitOptions): void;
  /** Only for tests: forgets every circuit. */
  $testReset(): void;
}

/** The options of `@CircuitBreaker`: the circuit's, and its name (`Class.method` by default). */
export interface CircuitBreakerOptions extends CircuitOptions {
  readonly name?: string;
}
