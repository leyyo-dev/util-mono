<!-- prettier-ignore-start -->
<!-- banner:start -->
```text
             ░██   ░██░██                          ░██
             ░██      ░██                          ░██
░██    ░██░████████░██░██       ░██░████░███████░████████░██░████░██    ░██
░██    ░██   ░██   ░██░██░██████░███   ░██    ░██  ░██   ░███    ░██    ░██
░██    ░██   ░██   ░██░██       ░██    ░█████████  ░██   ░██     ░██    ░██
░██   ░███   ░██   ░██░██       ░██    ░██         ░██   ░██     ░██   ░███
 ░█████░██    ░████░██░██       ░██     ░███████    ░████░██      ░█████░██
                                                                        ░██
                                                                  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 retry
🟩 backoff
🟩 stable

🟦 typescript

🟥 x-be-component
🟥 x-mr-child

Stability: stable — follows semantic versioning from 1.0.

# @leyyo/util-retry

Tries a work again: delays that double up to a limit, spread at random (jitter), a wait the server
asks for (`Retry-After`), waits that a signal ends. It is the one retry of the Leyyo platform: an area (HTTP, brokers,
queues, SQL) keeps only what is its own, which errors are worth another try and where the server's
wait comes from, and runs its tries here.

```ts
import { retryTool } from '@leyyo/util-retry';

const answer = await retryTool.run((attempt) => callTheService(attempt), {
  times: 3, // tries after the first one
  delayMs: 200, // up to 200, 400, 800 ms (isBackoff: false keeps 200)
  maxDelayMs: 5_000,
  jitter: 'full', // the default; 'none' or a share such as 0.2
  isRetryable: (e) => e instanceof ServiceUnavailableError,
  waitOf: (e) => retryTool.afterOf(headersOf(e)['retry-after']), // the server's wait wins
  signal, // an abort ends the wait; one aborted before the first try throws signal.reason
  aborted: (e) => new CanceledError(), // what an abort throws; the last error by default
  onRetry: ({ attempt, error, delayMs }) => log.warn('tried again', { attempt, delayMs }),
});
```

| Member                                | What it does                                                                                          |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `run(work, options)`                  | runs `work(attempt)` and again while it fails with a retryable error; throws the last error           |
| `check(options)`                      | refuses `times`, `delayMs`, `maxDelayMs` that are not whole numbers of 0 or more, and a bad `jitter`  |
| `delayOf(options, n, random?)`        | the wait after try `n` failed: `delayMs`, doubled with `isBackoff`, at most `maxDelayMs`, jittered    |
| `afterOf(value)`                      | the milliseconds of a `Retry-After`: seconds (`1.5` too) or an HTTP date; `undefined` when unreadable |
| `wait(ms, signal?)`                   | waits `ms`; an abort ends it early, without an error                                                  |
| `defaultDelayMs`, `defaultMaxDelayMs` | 100 ms and 30 000 ms, used when the options give none                                                 |

## On service methods

`@Retryable` tries an async method of a service again, with the same options, on
`defineMethodInterceptor` of `@leyyo/core`:

```ts
import { Retryable } from '@leyyo/util-retry';

@Injectable()
class StockService {
  @Retryable({ times: 3, delayMs: 200, retryOn: [ServiceUnavailableError] })
  async reserve(sku: string): Promise<void> { ... }
}
```

- `retryOn` lists the error classes worth another try (subclasses too), `isRetryable` decides
  beside it; every error without them, never a `DeveloperError` (a mistake fails at once; util-t201).
- Every failed try that is tried again is a warning of the class's logger (`tried again`, with
  the method, the try and the wait).
- Wrong options fail as the class is defined; a method that returns no promise fails at its first
  call (`leyyo.util.retry.not-async`): a wait between tries needs an async method.

## Jitter

Callers that failed together (a server restarted, a network blip) would try again together with
plain doubling delays, and fail together again. The delay is therefore spread at random. With
`delay = min(delayMs × 2^(n−1), maxDelayMs)` (without the doubling when `isBackoff` is `false`) and
`r = random()` from 0 to 1:

| `jitter`         | Wait                                | Range                   |
| ---------------- | ----------------------------------- | ----------------------- |
| `'full'` default | `round(r × delay)`                  | 0 … `delay`             |
| `'none'`         | `delay`                             | exactly `delay`         |
| a share `p`, 0–1 | `round(delay × (1 + p × (2r − 1)))` | `delay` ± `p` × `delay` |

`'full'` is "Full Jitter" of the AWS Architecture Blog,
[Exponential Backoff And Jitter](https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/):
it spreads the load best and finishes the work in the fewest calls. A share is the jitter of the
[gRPC connection backoff](https://github.com/grpc/grpc/blob/master/doc/connection-backoff.md)
(0.2 there); like there, the wait may pass `maxDelayMs` by that share. `random` of the run options
(`Math.random` by default) is the source; tests give a fixed one. Any other `jitter` is refused
with `leyyo.util.retry.invalid-options`.

A wait the server asks for (`waitOf`) is never jittered: it replaces the delay as it is; one
longer than `maxDelayMs` ends the tries at once, so a caller never sleeps for minutes (util-t162, util-t158). Mistakes in the options are
`DeveloperError`s with the key `leyyo.util.retry.invalid-options`. An area checks its own limits
(at most 10 times, which methods may retry) itself.

The callbacks never replace the work's error: an `isRetryable` that throws counts as `false` (the
work's error is thrown), a `waitOf` that throws as `undefined`, and an `onRetry` that throws is
skipped (util-t166); each is logged at `warn` (`leyyo.util.RetryTool`). A signal that aborted during a try
ends the tries before `onRetry`, so no retry is reported that never happens (util-t168). Every wait is capped
at 2 147 483 647 ms (a longer Node.js timer would fire after 1 ms), and `delayMs: 0` stays 0 at any
try.

## Install

```bash
npm install @leyyo/core @leyyo/util-retry
```

`@leyyo/core` is a peer dependency, so the process holds one copy of it.
