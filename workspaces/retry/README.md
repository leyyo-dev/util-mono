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

🟦 typescript

🟥 x-be-component
🟥 x-mr-child

# @leyyo/util-retry

Tries a work again: delays that double up to a limit, a wait the server asks for (`Retry-After`),
waits that a signal ends. It is the one retry of the Leyyo platform: an area (HTTP, brokers,
queues, SQL) keeps only what is its own, which errors are worth another try and where the server's
wait comes from, and runs its tries here.

```ts
import { retryTool } from '@leyyo/util-retry';

const answer = await retryTool.run((attempt) => callTheService(attempt), {
  times: 3, // tries after the first one
  delayMs: 200, // 200, 400, 800 ms (isBackoff: false keeps 200)
  maxDelayMs: 5_000,
  isRetryable: (e) => e instanceof ServiceUnavailableError,
  waitOf: (e) => retryTool.afterOf(headersOf(e)['retry-after']), // the server's wait wins
  signal, // an abort ends the wait
  aborted: (e) => new CanceledError(), // what an abort throws; the last error by default
  onRetry: ({ attempt, error, delayMs }) => log.warn('tried again', { attempt, delayMs }),
});
```

| Member                                | What it does                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------------- |
| `run(work, options)`                  | runs `work(attempt)` and again while it fails with a retryable error; throws the last error |
| `check(options)`                      | refuses `times`, `delayMs`, `maxDelayMs` that are not whole numbers of 0 or more            |
| `delayOf(options, n)`                 | the wait after try `n` failed: `delayMs`, doubled with `isBackoff`, at most `maxDelayMs`    |
| `afterOf(value)`                      | the milliseconds of a `Retry-After`: whole seconds or a date; `undefined` when unreadable   |
| `wait(ms, signal?)`                   | waits `ms`; an abort ends it early, without an error                                        |
| `defaultDelayMs`, `defaultMaxDelayMs` | 100 ms and 30 000 ms, used when the options give none                                       |

A wait the server asks for (`waitOf`) replaces the delay; one longer than `maxDelayMs` ends the
tries at once, so a caller never sleeps for minutes. Mistakes in the options are
`DeveloperError`s with the key `leyyo.util.retry.invalid-options`. An area checks its own limits
(at most 10 times, which methods may retry) itself.

## Install

```bash
npm install @leyyo/core @leyyo/util-retry
```

`@leyyo/core` is a peer dependency, so the process holds one copy of it.
