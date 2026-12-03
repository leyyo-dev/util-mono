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
 ░███████ ░████████ ░██    ░██ ░███████ ░██ ░███████ ░████████  ░███████ ░██░████
░██    ░██░██    ░██░██    ░██░██    ░██░██░██    ░██░██    ░██░██    ░██░███
░█████████░██    ░██ ░██  ░██ ░█████████░██░██    ░██░██    ░██░█████████░██
░██       ░██    ░██  ░██░██  ░██       ░██░██    ░██░███   ░██░██       ░██
 ░███████ ░██    ░██   ░███    ░███████ ░██ ░███████ ░██░█████  ░███████ ░██
                                                     ░██
                                                     ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 error
🟩 enveloper
🟩 stable

🟦 typescript

🟥 x-be-component
🟥 x-mr-child

Stability: stable — follows semantic versioning from 1.0.

# @leyyo/util-enveloper

Runs a callback and decides what its error becomes: swallowed, handled, ignored, propagated or
returned as an `Either` of `@leyyo/util-either`. Each method has an `...Async` twin for callbacks
that return a promise.

```ts
import { enveloper } from '@leyyo/util-enveloper';

const rate = enveloper.swallow(() => rates.get('EUR'), { fallback: 1 }); // 1 when it throws
await enveloper.ignoreAsync(() => cache.delete(key)); // drops the answer and the error

const result = enveloper.either(() => parse(input)); // Either<Parsed, BaseError>
if (result.isSecond) {
  log.warn('input could not be parsed', result.second);
}
```

## Methods

| Method                                 | When the callback throws                                                                 | Logs |
| -------------------------------------- | ---------------------------------------------------------------------------------------- | ---- |
| `swallow(fn, { fallback, log })`       | answers the fallback (`undefined` without one)                                           | yes  |
| `handle(fn, onError, { fallback })`    | answers `onError(e)`; the fallback when `onError` throws too                             | yes  |
| `ignore(fn, { log })`                  | drops the error; the answer is dropped too                                               | yes  |
| `propagate(fn, { fallback, onOther })` | ignored error: the fallback; known error: thrown as it is; other: thrown as `onOther(e)` | no   |
| `either(fn)`                           | answers `Either.second(e)`, the error cast to a `BaseError`                              | no   |

`propagate` and `either` never log: the error is logged once, where it is handled (util-t200).
Ignored errors are never logged (util-t103). `log: false` on a call turns logging off for that call.

When the callback of `swallow`, `handle` or `ignore` returns a promise, its rejection is caught
the same way (the answer is then a promise). `either` refuses such a callback with the developer
error `leyyo.util.enveloper.async-callback`; use `eitherAsync`.

## Settings

```ts
enveloper.configure({
  log: true, // log caught errors; true by default
  ignored: [NotFoundError], // expected errors: never logged, `propagate` answers its fallback
  known: [ConflictError], // thrown by `propagate` as they are
  onOther: (e) => ServiceUnavailableError.from(e), // BaseError.cast by default
});

const quiet = enveloper.fork({ log: false }); // a new enveloper with these settings changed
```

`configure` changes the given settings of the shared `enveloper`, the others stay; `fork` leaves
it as it is. `options` shows the current settings. A synchronous `propagate` refuses an async
`onOther`.

## Errors

| Key                                   | When                                                                     |
| ------------------------------------- | ------------------------------------------------------------------------ |
| `leyyo.util.enveloper.not-function`   | a callback, or `onOther` of the settings or of a call, is not a function |
| `leyyo.util.enveloper.async-on-other` | `onOther` returns a promise or another thenable in a sync `propagate`    |
| `leyyo.util.enveloper.async-callback` | the callback of a sync `either` returns a promise (or another thenable)  |

All are `DeveloperError`s of `@leyyo/core`. Lines are written by `logger` of `@leyyo/core` under
the name `leyyo.util.Enveloper`.

## Install

```bash
npm install @leyyo/core @leyyo/util-either @leyyo/util-enveloper
```

`@leyyo/core` and `@leyyo/util-either` are peer dependencies, so the process holds one copy of
each.
