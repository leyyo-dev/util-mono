// The entry point imports this module before any other code of the package, so a second copy
// fails here, before it touches the shared registries. @leyyo/core comes first.
import { packageGuard } from '@leyyo/core';

packageGuard.register('@leyyo/util-redis', import.meta.url);
