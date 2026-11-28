<!-- prettier-ignore-start -->
<!-- banner:start -->
```text
             ░██   ░██░██                               ░██░██
             ░██      ░██                               ░██
░██    ░██░████████░██░██       ░██░████░███████  ░████████░██ ░███████
░██    ░██   ░██   ░██░██░██████░███   ░██    ░██░██    ░██░██░██
░██    ░██   ░██   ░██░██       ░██    ░█████████░██    ░██░██ ░███████
░██   ░███   ░██   ░██░██       ░██    ░██       ░██   ░███░██       ░██
 ░█████░██    ░████░██░██       ░██     ░███████  ░█████░██░██ ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 redis
🟩 errors
🟩 experimental

🟦 typescript

🟥 x-be-component
🟥 x-mr-child

Stability: experimental — 0.x, no stability promise yet.

# @leyyo/util-redis

Tells what kind of failure an error of node-redis is, once for every Leyyo driver on Redis
(leyyo/vector-mono, leyyo/search-mono, leyyo/timeseries-mono); each driver maps the kind to its
own error class. It reads only the class name, the message and the network code of an error, so
it depends on no Redis library.

```ts
import { redisErrors } from '@leyyo/util-redis';

protected errorClassOf(e: unknown): VectorErrorClass | undefined {
  return redisErrors.classOf(e, {
    authentication: VectorAuthenticationError,
    quota: VectorQuotaError,
    query: VectorQueryError,
    timeout: VectorTimeoutError,
    unavailable: VectorUnavailableError,
  });
}
```

| Kind             | When                                                                                                                         |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `authentication` | a reply `WRONGPASS`, `NOAUTH` or `NOPERM`                                                                                    |
| `quota`          | a reply `OOM`                                                                                                                |
| `query`          | any other error reply (`ErrorReply`, `SimpleError`, `BlobError`, `MultiErrorReply`), or a message `ERR`, `WRONGTYPE`, `TSDB` |
| `timeout`        | `TimeoutError`, `CommandTimeoutDuringMaintenanceError`: the connection stayed                                                |
| `unavailable`    | a closed or offline client, a socket error, a network code in the error or its causes                                        |

A transaction (`MultiErrorReply`) is read by its first failed reply. A kind the driver leaves
out, and any other error, give `undefined`, so the driver's own default applies.
