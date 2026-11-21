/**
 * The error classes of a driver for the kinds of a node-redis failure; a kind left out gives
 * `undefined`, so the driver's own default (its unavailable error) applies.
 */
export interface RedisErrorClasses<C> {
  /** A refused login or right: `WRONGPASS`, `NOAUTH`, `NOPERM`. */
  readonly authentication?: C;
  /** The server is out of memory: `OOM`. */
  readonly quota?: C;
  /**
   * The server refused the command: an error reply by its class, or a message that starts with
   * `ERR`, `WRONGTYPE` or `TSDB`.
   */
  readonly query?: C;
  /** A command that ran out of time while the connection stayed. */
  readonly timeout?: C;
  /** The connection is gone: a closed or offline client, a socket error, a network code. */
  readonly unavailable?: C;
}

/**
 * Tells what kind of failure an error of node-redis is, once for every Leyyo driver on Redis
 * (vector, search, timeseries), which maps it to its own error class.
 */
export interface RedisErrors {
  /**
   * The class of `classes` for the kind of `e`: a transaction's `MultiErrorReply` by its first
   * failed reply; node-redis keeps the name `Error` for its own errors, so their class tells them
   * apart. `undefined` for anything else (not an `Error`, an unknown failure).
   */
  classOf<C>(e: unknown, classes: RedisErrorClasses<C>): C | undefined;
}
