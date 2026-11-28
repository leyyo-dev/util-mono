<!-- prettier-ignore-start -->
<!-- banner:start -->
```text
             ░██   ░██░██       ░██
             ░██      ░██       ░██
░██    ░██░████████░██░██    ░████████░██    ░██░████████  ░███████  ░███████
░██    ░██   ░██   ░██░██░██████░██   ░██    ░██░██    ░██░██    ░██░██
░██    ░██   ░██   ░██░██       ░██   ░██    ░██░██    ░██░█████████ ░███████
░██   ░███   ░██   ░██░██       ░██   ░██   ░███░███   ░██░██              ░██
 ░█████░██    ░████░██░██        ░████ ░█████░██░██░█████  ░███████  ░███████
                                             ░██░██
                                       ░███████ ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 types
🟩 utility-types
🟩 stable

🟦 typescript

🟥 x-js-component
🟥 x-mr-child

Stability: stable — follows semantic versioning from 1.0.

# @leyyo/util-types

Utility types of the Leyyo platform. The package holds types only, no code and no dependencies,
so Node.js projects and front ends (Angular, ...) use it alike.

```ts
import type { ExactlyOne, KeysOfType, ValueOrCallback } from '@leyyo/util-types';

type OrderLookup = ExactlyOne<{ id: number; number: string }>; // { id } or { number }, never both
type TextKeys = KeysOfType<Order, string>; // the keys of the string properties
interface ClientOptions {
  timeoutMs: ValueOrCallback<number>; // a value, or a function that gives it
}
```

## Objects

| Type                   | What it is                                                      |
| ---------------------- | --------------------------------------------------------------- |
| `Mutable<T>`           | `T` with its `readonly` properties made writable                |
| `OneOrMore<T>`         | one value or a list of them                                     |
| `ValueOf<T>`           | the types of the properties of `T`, as a union                  |
| `StrKey<T>`            | the string keys of `T` (`keyof` also holds numbers and symbols) |
| `KeysOfType<T, M>`     | the keys whose property type fits `M`                           |
| `KeysNotOfType<T, M>`  | the keys whose property type does not fit `M`                   |
| `PickByType<T, M>`     | the properties whose type fits `M`                              |
| `OmitByType<T, M>`     | the properties whose type does not fit `M`                      |
| `ReplaceType<T, O, N>` | `T` with the properties of type `O` changed to `N`              |

An optional property counts by its type: `nick?: string` is a string property, and `PickByType`
keeps it optional.

## Choices

| Type            | Takes                                                         |
| --------------- | ------------------------------------------------------------- |
| `Xor<A, B>`     | the properties of `A` or those of `B`, never the ones of both |
| `ExactlyOne<T>` | exactly one property of `T`; none or two are refused          |
| `AtMostOne<T>`  | one property of `T` or none; two are refused                  |

The other properties are `?: never`, so they must be absent: `{ id: 1, slug: undefined }` is
refused too.

## JSON

`JsonValue` is any JSON value: `JsonPrimitive` (`string`, `number`, `boolean`, `null`),
`JsonArray` or `JsonObject`. Dates, functions and bigints are refused.

## Key cases

| Type              | Keys                                   |
| ----------------- | -------------------------------------- |
| `CamelToSnake<T>` | `{ userId }` -> `{ user_id }`          |
| `SnakeToCamel<T>` | `{ user_id }` -> `{ userId }`          |
| `CamelToConst<T>` | `{ dbPoolSize }` -> `{ DB_POOL_SIZE }` |
| `ConstToCamel<T>` | `{ DB_POOL_SIZE }` -> `{ dbPoolSize }` |

A run of capitals is one word: `userID` and `HTMLParser` become `user_id` and `html_parser`.

## Lazy values

`ValueOrCallback<T>` is a value, a `ValueCallback<T>` (`() => T`) or a `ValueCallbackAsync<T>`
(`() => Promise<T>`). `T` should not be a function itself, or the two cannot be told apart.

## Install

```bash
npm install @leyyo/util-types
```

It has no runtime code, so it does not register with `packageGuard` and needs no `@leyyo/core`.
