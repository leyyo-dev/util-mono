import { Config, Field } from '@leyyo/core';
import { FQN } from '../leyyo/namespace.ts';

/** The reserved UUIDs of the project (`UUID_*`). */
@Config(FQN, { prefix: 'UUID', onDemand: true })
export class UuidConfig {
  /**
   * `UUID_RESERVED_DIGITS`: how many hex digits at the end a reserved UUID uses (1 to 12, 5 when
   * unset): `00000000-0000-0000-0000-0000000xxxxx` with 5.
   */
  @Field('number | undefined')
  reservedDigits?: number;
}
