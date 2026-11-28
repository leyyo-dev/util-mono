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

          ░██   ░██   ░██
                ░██   ░██
 ░███████ ░██░████████░████████  ░███████ ░██░████
░██    ░██░██   ░██   ░██    ░██░██    ░██░███
░█████████░██   ░██   ░██    ░██░█████████░██
░██       ░██   ░██   ░██    ░██░██       ░██
 ░███████ ░██    ░████░██    ░██ ░███████ ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 either
🟩 result
🟩 stable

🟦 typescript

🟥 x-be-component
🟥 x-mr-child

Stability: stable — follows semantic versioning from 1.0.

# @leyyo/util-either

A value that holds one of two choices, e.g. a result or the error that stopped it, so the caller
gets an answer without a `try`/`catch`.

```ts
import { Either } from '@leyyo/util-either';

const found = Either.first<Order, NotFoundError>(order);
const missing = Either.second<NotFoundError, Order>(new NotFoundError({ entity: 'order', id }));

if (found.isFirst) {
  send(found.first);
}
missing.status; // 'second'
missing.fold(); // { status: 'second', second: NotFoundError }
```

| Member                 | What it gives                                               |
| ---------------------- | ----------------------------------------------------------- |
| `Either.first(value)`  | an `Either` that holds the first choice                     |
| `Either.second(value)` | an `Either` that holds the second choice                    |
| `status`               | `'first'` or `'second'`                                     |
| `isFirst`, `isSecond`  | which choice it holds                                       |
| `first`, `second`      | the value of that choice, `undefined` for the other         |
| `fold()`               | the plain form: `{ status, first }` or `{ status, second }` |

The constructor is private; an `Either` is made only through `Either.first` and `Either.second`.

## Install

```bash
npm install @leyyo/core @leyyo/util-either
```

`@leyyo/core` is a peer dependency, so the process holds one copy of it.
