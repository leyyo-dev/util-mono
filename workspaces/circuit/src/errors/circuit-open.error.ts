import { ErrorDef, ServiceUnavailableError } from '@leyyo/core';
import { FQN } from '../namespace.ts';

/**
 * A call that was not made: its circuit is open, since the service failed too often. Answered as
 * 503; `retryAfterMs` says when the circuit lets a trial call through.
 */
@ErrorDef(FQN, {
  message: 'the circuit {{name}} is open; try again in {{retryAfterMs}} ms',
})
export class CircuitOpenError extends ServiceUnavailableError {}
