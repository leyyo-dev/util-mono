import { packageGuard } from '@leyyo/core';

packageGuard.register('@leyyo/util-enveloper');

export { enveloper } from './enveloper.ts';
export type {
  EnvelopeOptions,
  EnvelopeOptionsWithFallback,
  Enveloper,
  EnveloperOptions,
  OtherErrorMapper,
  PropagateOptions,
} from './types.ts';
