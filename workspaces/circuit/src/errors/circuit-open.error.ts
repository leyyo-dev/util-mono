import { ErrorDef, ServiceUnavailableError } from '@leyyo/core';
import { FQN } from '../leyyo/namespace.ts';

/**
 * A call that was not made: its circuit is open, since the service failed too often. Answered as
 * 503; `retryAfterMs` says when the circuit lets a trial call through. A refusal made on purpose
 * (`isRefusal`): its call is logged at `warn` without a stack; the circuit logs its opening once.
 */
@ErrorDef(FQN, {
  message: 'the circuit {{name}} is open; try again in {{retryAfterMs}} ms',
  isRefusal: true,
})
export class CircuitOpenError extends ServiceUnavailableError {}
