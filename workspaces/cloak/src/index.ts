import { packageGuard } from '@leyyo/core';

packageGuard.register('@leyyo/util-cloak', import.meta.url);

export { cloak } from './cloak.ts';
export { CloakKindItems } from './cloak-kind.ts';
export type { CloakKind } from './cloak-kind.ts';
export type { Cloak, CloakCodec, CloakCodecInfo, CloakOptions, CloakUuidOptions } from './types.ts';
