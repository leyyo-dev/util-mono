import { packageGuard } from '@leyyo/core';

packageGuard.register('@leyyo/util-builder');

export { builder } from './builder.ts';
export type {
  Builder,
  BuilderCallback,
  BuilderChain,
  BuilderClass,
  BuilderControls,
  BuilderItemCallback,
  BuilderLambda,
  BuilderSetters,
  BuilderTuples,
} from './types.ts';
