import { ErrorDef, ServiceUnavailableError } from '@leyyo/core';

/**
 * A call that was not made: its circuit is open, since the service failed too often. Answered as
 * 503; `retryAfterMs` says when the circuit lets a trial call through.
 */
@ErrorDef({
  message: 'the circuit {{name}} is open; try again in {{retryAfterMs}} ms',
  fqn: 'leyyo.util.circuit.CircuitOpenError',
})
export class CircuitOpenError extends ServiceUnavailableError {}
