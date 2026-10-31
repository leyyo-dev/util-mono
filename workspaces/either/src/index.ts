import { packageGuard } from '@leyyo/core';

packageGuard.register('@leyyo/util-either');

export { Either, type EitherFold, type EitherStatus } from './either.ts';
