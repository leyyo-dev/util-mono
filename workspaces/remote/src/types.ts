import type { AnyClass } from '@leyyo/core';
import type { CircuitOptions } from '@leyyo/util-circuit';
import type { RetryOptions } from '@leyyo/util-retry';

/**
 * Gives the token a call carries (`Authorization: Bearer ...` over HTTP, `authorization` metadata
 * over gRPC); it caches and refreshes it, a client never stores it. `undefined` sends none.
 */
export type TokenProvider = () => string | undefined | Promise<string | undefined>;

/**
 * A service this one calls, written once on an empty class: `@RemoteService({ ... })`. Every
 * transport that calls it (`@Remote` and `HttpClient` of `@leyyo/http`, `GrpcClient` of `@leyyo/grpc`)
 * takes these values unless it gives its own.
 */
export interface RemoteServiceOptions {
  /**
   * The HTTP address of the service, e.g. `http://stock-service:8040/stock-service`; a function is
   * read when the first client is made, after the config is loaded:
   * `() => config.get(StockConfig).baseUrl`.
   */
  readonly baseUrl?: string | (() => string);
  /**
   * The gRPC address of the service, `host:port` (`stock-service:50052`); a function is read when
   * the client is made, after the config is loaded: `() => config.get(StockConfig).grpcTarget`.
   * A service may give both addresses: each transport takes its own.
   */
  readonly grpcTarget?: string | (() => string);
  /**
   * The name of the service on the hub (`stock-service`), the `remote` of its call endpoints; the
   * transport's own default (the context path of `baseUrl`) when not given. Lowercase kebab-case.
   */
  readonly remote?: string;
  /**
   * The token of every call (client credentials, the token exchange of the caller's token); none
   * for a service that takes no token, such as a third party.
   */
  readonly token?: TokenProvider;
  /** The time limit of every call, whole milliseconds above 0; the transport's default without it. */
  readonly timeoutMs?: number;
  /**
   * Tries a call again when the service could not be reached or did not answer in time; each
   * transport decides which calls are safe to repeat (an HTTP `POST` is not).
   */
  readonly retry?: RetryOptions;
  /**
   * One circuit for every call of the service, named after its FQN, whatever client or transport
   * makes the call.
   */
  readonly circuit?: CircuitOptions;
}

/** A service defined with `@RemoteService`. */
export interface RemoteServiceDef extends RemoteServiceOptions {
  /** The FQN of the class (`velo.stock.StockService`), its name everywhere: logs, the hub, the circuit. */
  readonly fqn: string;
  /** The class it is written on. */
  readonly cls: AnyClass;
}

/** The services defined with `@RemoteService`. */
export interface RemoteServices {
  /**
   * The definition written on `cls`.
   * @throws {DeveloperError} `leyyo.util.remote.not-a-service` when the class has no `@RemoteService`.
   */
  get(cls: AnyClass): RemoteServiceDef;
  /** The definition written on `cls`; `undefined` when it has none. */
  find(cls: AnyClass): RemoteServiceDef | undefined;
  /**
   * The HTTP address of the service, its function read now; `undefined` when it gives none.
   * @throws {DeveloperError} `leyyo.util.remote.not-a-service`.
   */
  baseUrlOf(cls: AnyClass): string | undefined;
  /**
   * The gRPC address of the service (`host:port`), its function read now; `undefined` when it
   * gives none.
   * @throws {DeveloperError} `leyyo.util.remote.not-a-service`.
   */
  grpcTargetOf(cls: AnyClass): string | undefined;
  /**
   * Checks the options.
   * @throws {DeveloperError} `leyyo.util.remote.invalid-options`, and the checks of `retry`
   * (`leyyo.util.retry.invalid-options`) and `circuit` (`leyyo.util.circuit.invalid-options`).
   */
  check(options: RemoteServiceOptions): void;
}
