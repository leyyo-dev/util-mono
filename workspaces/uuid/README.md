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

| Member         | What it gives                                                           |
| -------------- | ----------------------------------------------------------------------- |
| `v4()`         | a random UUID                                                           |
| `v7()`         | a UUID that starts with the current time; later ones sort after earlier |
| `isValid(x)`   | whether `x` is a UUID of any version, nil and max included; any case    |
| `versionOf(x)` | the version of a UUID; `undefined` when `x` is not one                  |
| `nil`, `max`   | the nil and the max UUID                                                |

Use `v7` for database keys: they sort by creation time, so indexes stay compact. Validation of
request fields is `@IsUuid` of leyyo/rule-mono.

## Install

```bash
npm install @leyyo/core @leyyo/util-uuid
```

`@leyyo/core` is a peer dependency, so the process holds one copy of it.
