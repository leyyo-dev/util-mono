<!-- prettier-ignore-start -->
<!-- banner:start -->
```text
             ░██   ░██░██                           ░██       ░██
             ░██      ░██                                     ░██
░██    ░██░████████░██░██       ░██    ░██░██    ░██░██ ░████████
░██    ░██   ░██   ░██░██░██████░██    ░██░██    ░██░██░██    ░██
░██    ░██   ░██   ░██░██       ░██    ░██░██    ░██░██░██    ░██
░██   ░███   ░██   ░██░██       ░██   ░███░██   ░███░██░██   ░███
 ░█████░██    ░████░██░██        ░█████░██ ░█████░██░██ ░█████░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 uuid
🟩 id
🟩 stable

🟦 typescript

🟥 x-be-component
🟥 x-mr-child

Stability: stable — follows semantic versioning from 1.0.

# @leyyo/util-uuid

Creates and reads UUIDs (RFC 9562), on the `uuid` library.

```ts
import { uuidTool } from '@leyyo/util-uuid';

uuidTool.v7(); // '019a3b1e-7c2f-7d41-9e0a-5b6c7d8e9f10', sorts by time
uuidTool.v4(); // random
uuidTool.isValid('not-a-uuid'); // false
uuidTool.versionOf(uuidTool.v7()); // 7
uuidTool.nil; // '00000000-0000-0000-0000-000000000000'
```

| Member          | What it gives                                                           |
| --------------- | ----------------------------------------------------------------------- |
| `v4()`          | a random UUID                                                           |
| `v7()`          | a UUID that starts with the current time; later ones sort after earlier |
| `isValid(x)`    | whether `x` is a UUID of any version, nil and max included; any case    |
| `versionOf(x)`  | the version of a UUID; `undefined` when `x` is not one                  |
| `nil`, `max`    | the nil and the max UUID                                                |
| `reserved(n)`   | the reserved UUID `n`, for a fixed record a project seeds               |
| `isReserved(x)` | whether `x` is a reserved UUID                                          |

Use `v7` for database keys: they sort by creation time, so indexes stay compact. Validation of
request fields is `@IsUuid` of leyyo/rule-mono.

### Reserved UUIDs

A reserved UUID is all zeros but its last hex digits: `UUID_RESERVED_DIGITS` of them, 5 by default
(`00000000-0000-0000-0000-0000000xxxxx`). A project names its fixed records with them:

```ts
export const SYSTEM_USER = uuidTool.reserved(1); // '00000000-0000-0000-0000-000000000001'
uuidTool.isReserved(SYSTEM_USER); // true
```

Their version digit is 0, so `v4` and `v7` never make one; an id a generator makes in that range is
made again, at most 5 times, then `leyyo.uuid.reserved-only` is thrown. `isValid` accepts them. A
number outside 1 to the largest the digits hold is `leyyo.uuid.reserved-out-of-range`. Read at import
(before the config loads), the digits come from the sources as they are then; set them once per
deploy and never change them, or ids named earlier stop being reserved.

## Install

```bash
npm install @leyyo/core @leyyo/util-uuid
```

`@leyyo/core` is a peer dependency, so the process holds one copy of it.
