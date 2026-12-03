<!-- prettier-ignore-start -->
<!-- banner:start -->
```text
             ░██   ░██░██                 ░██                    ░██
             ░██      ░██                 ░██                    ░██
░██    ░██░████████░██░██        ░███████ ░██ ░███████  ░██████  ░██    ░██
░██    ░██   ░██   ░██░██░██████░██    ░██░██░██    ░██      ░██ ░██   ░██
░██    ░██   ░██   ░██░██       ░██       ░██░██    ░██ ░███████ ░███████
░██   ░███   ░██   ░██░██       ░██    ░██░██░██    ░██░██   ░██ ░██   ░██
 ░█████░██    ░████░██░██        ░███████ ░██ ░███████  ░█████░██░██    ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 id
🟩 mask
🟩 obfuscation
🟩 stable

🟦 typescript

🟥 x-be-component
🟥 x-mr-child

Stability: stable — follows semantic versioning from 1.0.

# @leyyo/util-cloak

Masked ids: the incremental integer ids a service uses inside (database sequences) are shown
outside in another form, so they cannot be counted or guessed.

```ts
import { cloak } from '@leyyo/util-cloak';

const orders = cloak.base62('FrEJBMHLo90QGuzv7RsCYf2qSWkOex4yw8Uita1PhgX3K6d5ZDIVcpAlmTnjNb', {
  minLength: 10,
});

orders.encode(567); // '9CfSe8PdAr'
orders.decode('9CfSe8PdAr'); // 567
orders.decode('9CfSe8PdAx'); // undefined
```

The pattern is the alphabet of the kind in a shuffled order, and it is the secret: anyone who
knows it can read the ids. This is obfuscation, not encryption; it hides how many records there
are and which id comes next, nothing more.

## Kinds

| Method                   | Alphabet (shuffled in the pattern)    | Masked id of 99 (sample)               |
| ------------------------ | ------------------------------------- | -------------------------------------- |
| `cloak.integer(pattern)` | `0-9`                                 | `00`                                   |
| `cloak.hex(pattern)`     | `0-9a-f`                              | `04`                                   |
| `cloak.lower(pattern)`   | `a-z`                                 | `wf`                                   |
| `cloak.upper(pattern)`   | `A-Z`                                 | `KA`                                   |
| `cloak.letter(pattern)`  | `a-zA-Z`                              | `PC`                                   |
| `cloak.base36(pattern)`  | `0-9a-z`                              | `xr`                                   |
| `cloak.base62(pattern)`  | `0-9a-zA-Z`                           | `WX`                                   |
| `cloak.uuid(pattern)`    | `0-9a-f`, always 32 digits            | `80ab86ed-2c15-493f-f394-51c2de68ba07` |
| `cloak.custom(pattern)`  | 2 to 62 distinct chars of `0-9a-zA-Z` |                                        |

Every method but `uuid` takes `{ minLength }` (1 to 32, `1` by default): shorter masked ids are
padded. `uuid` takes `{ hasHyphens }` (`true` by default); its id `0` is the nil UUID. The kinds are
listed in `CloakKindItems`, their type is `CloakKind`. Their English texts are in `dist/assets/i18n/en.json`
under `leyyo.util.CloakKind`.

The masked ids are the same as those of the legacy `@leyyo/mask-id` for the same pattern and
minimum length, so ids already given out stay valid.

## Patterns in config

Create a pattern once and keep it in the config of the service, as a secret:

```ts
cloak.random('base62'); // a new shuffled alphabet; cloak.random('custom', 20) for custom
```

```ts
import { Config, Field, Secret } from '@leyyo/core';
import { FQN } from '../namespace.ts';

@Config(FQN.of('CloakConfig'), { prefix: 'CLOAK' })
export class CloakConfig {
  @Field('leyyo.core.PlainText')
  @Secret()
  order!: string; // CLOAK_ORDER
}
```

Create the codecs after the config is loaded, e.g. in an injectable, never at module level. Never
use a pattern created at start: masked ids would change on every start and every pod. Give each
entity its own pattern, so the masked ids of two entities do not match.

## Encoding and decoding

- `encode(id)` takes a non-negative integer, a `number` up to `Number.MAX_SAFE_INTEGER` or a
  `bigint` below `base^64`, so its masked form fits the 64 characters `decode` reads (a UUID
  holds ids below 2^128); a larger id is a developer error.
- `decode(text)` answers the id as a `number`; `decodeBigint(text)` as a `bigint`, for every id
  `encode` takes.
- Both answer `undefined` for a text this cloak did not write: an unknown character, another
  spelling of the same id (extra padding, misplaced hyphens, spaces), a text over 64 characters,
  or, for `decode`, an id above `Number.MAX_SAFE_INTEGER`. The text comes from outside, so answer
  `undefined` like a missing record:

```ts
const id = orders.decode(params.orderId);
if (id === undefined) {
  throw new NotFoundError({ entity: 'order' });
}
```

A codec never shows its pattern: logged, inspected or serialized it shows only `kind`, `base` and
`minLength` (util-t39).

## Errors

Mistakes of the code are `DeveloperError`s of `@leyyo/core`. The pattern never goes into their
params; wrong characters only into `$sensitive` (util-t49, util-t197).

| Key                                   | When                                                      |
| ------------------------------------- | --------------------------------------------------------- |
| `leyyo.util.cloak.invalid-pattern`    | the pattern is not a string                               |
| `leyyo.util.cloak.pattern-length`     | the pattern does not have the length of the alphabet      |
| `leyyo.util.cloak.duplicate-chars`    | a character of the pattern repeats                        |
| `leyyo.util.cloak.unknown-chars`      | a character of the pattern is not in the alphabet         |
| `leyyo.util.cloak.invalid-min-length` | `minLength` is not an integer from 1 to 32                |
| `leyyo.util.cloak.invalid-id`         | `encode` gets a negative, fractional or unsafe id         |
| `leyyo.util.cloak.custom-length`      | `random('custom', length)` with a length not from 2 to 62 |
| `leyyo.util.cloak.invalid-kind`       | `random` with an unknown kind                             |

## Install

```bash
npm install @leyyo/core @leyyo/util-cloak
```

`@leyyo/core` is a peer dependency, so the process holds one copy of it.
