import { packageGuard } from '@leyyo/core';

// Its own module, imported first: a second copy of the package fails here, before it defines
// its decorators again.
packageGuard.register('@leyyo/util-collection');
