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

          ░██                           ░██   ░██
                                              ░██
 ░███████ ░██░██░████░███████ ░██    ░██░██░████████
░██    ░██░██░███   ░██    ░██░██    ░██░██   ░██
░██       ░██░██    ░██       ░██    ░██░██   ░██
░██    ░██░██░██    ░██    ░██░██   ░███░██   ░██
 ░███████ ░██░██     ░███████  ░█████░██░██    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 circuit-breaker
🟩 resilience
🟩 stable

🟦 typescript

🟥 x-be-component
🟥 x-mr-child

Stability: stable — follows semantic versioning from 1.0.

# @leyyo/util-circuit

Circuit breakers: when calls to a service fail too often, the next ones fail at once with
`CircuitOpenError` (503) instead of waiting on a service that is down; after a while a few trial
calls go through, and their outcome closes the circuit again or keeps it open. The counting
follows Resilience4j's count-based window.

```ts
import { circuits, CircuitBreaker } from '@leyyo/util-circuit';

// in code: one circuit per name in the process
const stock = await circuits.of('stock', { failureRate: 0.5, windowSize: 20 }).run(() => callStock());

// on a service method: the circuit `StockService.reserve`
@Injectable()
class StockService {
  @CircuitBreaker({ failOn: [ServiceUnavailableError], openMs: 10_000 })
  async reserve(sku: string): Promise<void> { ... }
}
```

| Option          | Default | What it does                                                                  |
| --------------- | ------- | ----------------------------------------------------------------------------- |
| `failureRate`   | 0.5     | the share of failures among the last calls that opens the circuit             |
| `windowSize`    | 20      | the last calls the share is counted over                                      |
| `minimumCalls`  | 10      | the calls needed before the share counts at all (at most `windowSize`)        |
| `openMs`        | 30 000  | how long an open circuit fails calls before trial calls go through            |
| `halfOpenCalls` | 3       | the trial calls; their share closes the circuit or opens it again             |
| `failOn`        | all     | error classes that count as failures; an error that does not count is ignored |
| `isFailure`     | all     | whether an error counts as a failure, beside `failOn`                         |

- The states are `closed`, `open` and `half-open`; opening is a warning of the logger
  `leyyo.util.Circuit`, closing an info line.
- An open circuit sends nothing, so it cannot see the service come back; the half-open state of
  the circuit-breaker pattern tests it with `halfOpenCalls` trial calls and fails the others at
  once. A service that has just come back gets a few calls, not all the waiting load at once, and
  one that is still down costs only those few calls before the circuit opens again.
- A circuit is made with the options of its first use; later uses by the same name share it.
- `@CircuitBreaker` is for methods that return a promise.
- With `@Retryable` of `@leyyo/util-retry`, write the retry first, so every try goes through the
  circuit (as Resilience4j orders them), and keep `CircuitOpenError` out of its tries; it is a
  `ServiceUnavailableError`, so `retryOn: [ServiceUnavailableError]` would wait on an open
  circuit:

  ```ts
  @Retryable({ times: 2, isRetryable: (e) => !(e instanceof CircuitOpenError) })
  @CircuitBreaker()
  async reserve(sku: string): Promise<void> { ... }
  ```
