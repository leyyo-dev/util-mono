<!-- prettier-ignore-start -->
<!-- banner:start -->
```text
             ░██   ░██░██
             ░██      ░██
░██    ░██░████████░██░██
░██    ░██   ░██   ░██░██
░██    ░██   ░██   ░██░██
░██   ░███   ░██   ░██░██
 ░█████░██    ░████░██░██

                                            ░██
                                            ░██
░██░████░███████ ░█████████████  ░███████░████████░███████
░███   ░██    ░██░██   ░██   ░██░██    ░██  ░██  ░██    ░██
░██    ░█████████░██   ░██   ░██░██    ░██  ░██  ░█████████
░██    ░██       ░██   ░██   ░██░██    ░██  ░██  ░██
░██     ░███████ ░██   ░██   ░██ ░███████    ░████░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 remote
🟩 service-client
🟩 resilience
🟩 stable

🟦 typescript

🟥 x-be-component
🟥 x-mr-child

Stability: stable — follows semantic versioning from 1.0.

# @leyyo/util-remote

The services a Leyyo service calls, each defined once on an empty class with `@RemoteService`:
its address, its token, its time limit, retry and circuit, and its name on the hub. The class's
FQN names the service everywhere. Every client of the service takes these values unless it gives
its own: `@Remote(StockService)` and `new HttpClient({ service: StockService })` of `@leyyo/http`, and
`GrpcClient` of `@leyyo/grpc` (`.options({ remoteService: StockService })`). So one service has one circuit and one token setup, whatever client
calls it, and each service may get a different token (or none, for a third party).

```ts
import { config } from '@leyyo/core';
import { oidcClientCredentials, Remote } from '@leyyo/http';
import { RemoteService } from '@leyyo/util-remote';

@RemoteService({
  baseUrl: () => config.get(StockConfig).baseUrl,
  remote: 'stock-service',
  token: oidcClientCredentials({ issuer, clientId, clientSecret, audience: 'velo.stock' }),
  timeoutMs: 3000,
  retry: { times: 2 },
  circuit: { failureRate: 0.5 },
})
export class StockService {}

@Remote(StockService)
export class StockRemote extends StockApi {}
```

| Option       | What it does                                                                          |
| ------------ | ------------------------------------------------------------------------------------- |
| `baseUrl`    | the HTTP address; a function is read when the first client is made                    |
| `grpcTarget` | the gRPC address, `host:port`; a function is read when the client is made (util-t207) |
| `remote`     | the name on the hub (lowercase kebab-case); the transport's default without it        |
| `token`      | a `TokenProvider` for every call; none sends no token                                 |
| `timeoutMs`  | the time limit of every call                                                          |
| `retry`      | the options of `@leyyo/util-retry`; each transport decides which calls may repeat     |
| `circuit`    | the options of `@leyyo/util-circuit`; one circuit named after the FQN of the service  |

- `remoteServices.get(cls)` gives the definition (`fqn`, `cls` and the options); `find(cls)`
  answers `undefined` for a class without it, `baseUrlOf(cls)` reads the address, `grpcTargetOf(cls)` the gRPC one.
- Wrong options fail as the class is defined (`leyyo.util.remote.invalid-options`, and the checks
  of the retry and circuit packages).
- The token providers live with the transport that fetches the token: `oidcClientCredentials` of
  `@leyyo/http`.
