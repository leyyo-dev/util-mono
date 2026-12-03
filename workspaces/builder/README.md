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

░██                 ░██░██       ░██
░██                    ░██       ░██
░████████ ░██    ░██░██░██ ░████████ ░███████ ░██░████
░██    ░██░██    ░██░██░██░██    ░██░██    ░██░███
░██    ░██░██    ░██░██░██░██    ░██░█████████░██
░███   ░██░██   ░███░██░██░██   ░███░██       ░██
░██░█████  ░█████░██░██░██ ░█████░██ ░███████ ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 builder
🟩 fluent
🟩 stable

🟦 typescript

🟥 x-be-component
🟥 x-mr-child

Stability: stable — follows semantic versioning from 1.0.

# @leyyo/util-builder

Builds values of classes and interfaces with a fluent chain: one setter per property, then
`$finalize()`.

```ts
import { builder } from '@leyyo/util-builder';

interface Person {
  name: string;
  age: number;
}

const lena = builder.build<Person>().name('Lena').age(31).$finalize();

class Order {
  id = 0;
  status = 'new';
}

const order = builder.build(Order, { status: 'paid' }).id(42).$finalize(); // an Order
```

## Starting a chain

| Call                           | Starts from                                 |
| ------------------------------ | ------------------------------------------- |
| `builder.build<T>()`           | an empty plain object                       |
| `builder.build<T>(defaults)`   | a plain object with `defaults`              |
| `builder.build<T>(tuples)`     | a plain object with `[key, value]` pairs    |
| `builder.build(Cls)`           | `new Cls()`                                 |
| `builder.build(Cls, args)`     | `new Cls(...args)`, when `args` is an array |
| `builder.build(Cls, instance)` | the given instance of `Cls`, as it is       |
| `builder.build(Cls, defaults)` | `new Cls()` with the values of `defaults`   |

`builder.retrieve(lambda, ...)` takes the same arguments after the lambda, runs it on a new chain
and returns the built value; a chain returned by the lambda is finalized:

```ts
const lena = builder.retrieve<Person>((b) => b.name('Lena').age(31));
```

## Controls

The controls start with `$`, so they never clash with a property of another name: `finalize` or
`callback` is a setter like any other (util-t196):

| Control         | What it does                                                |
| --------------- | ----------------------------------------------------------- |
| `$finalize()`   | ends the chain and returns the built value                  |
| `$callback(fn)` | calls `fn` with the built value when the chain is finalized |
| `$setItem(fn)`  | calls `fn(key, value)` after every setter                   |

A finalized chain cannot be used again: any setter or control throws a `DeveloperError` with the
key `leyyo.util.builder.finalized`. Symbols, `then`, `toJSON` and the members of `Object.prototype`
(`constructor`, `toString`, `valueOf`, `__proto__`...) are not setters, so a chain is never taken
for a promise, `JSON.stringify` and `String` never call a setter, and no key replaces the
prototype (util-t21, util-t22). A `__proto__` key of the defaults (as `JSON.parse` makes it), for a plain object, pairs
or a class, stays a plain property too.

## Install

```bash
npm install @leyyo/core @leyyo/util-builder
```

`@leyyo/core` is a peer dependency, so the process holds one copy of it.
