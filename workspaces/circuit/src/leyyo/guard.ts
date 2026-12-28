// The entry point imports this module before any other code of the package, so a second copy
// fails here, before it touches the shared registries.
import { packageGuard } from '@leyyo/core';

packageGuard.register('@leyyo/util-circuit', import.meta.url);
