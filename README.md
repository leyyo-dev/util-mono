<!-- prettier-ignore-start -->
<!-- banner:start -->
```text
             ░██   ░██░██
             ░██      ░██
░██    ░██░████████░██░██       ░█████████████  ░███████ ░████████  ░███████
░██    ░██   ░██   ░██░██░██████░██   ░██   ░██░██    ░██░██    ░██░██    ░██
░██    ░██   ░██   ░██░██       ░██   ░██   ░██░██    ░██░██    ░██░██    ░██
░██   ░███   ░██   ░██░██       ░██   ░██   ░██░██    ░██░██    ░██░██    ░██
 ░█████░██    ░████░██░██       ░██   ░██   ░██ ░███████ ░██    ░██ ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

_General-purpose utility libraries used across Leyyo projects._

🟩 leyyo
🟩 monorepo

🟦 typescript

🟥 x-monorepo

# @leyyo/util-mono

Small utilities of the Leyyo platform for Node.js: utility types, a value with one of two
choices, a fluent builder, error envelopes, masked ids, collections, dates, UUIDs, HTML and
retries.
The core (`@leyyo/core`) lives in leyyo/common-mono and is installed from the registry. Each
workspace versions on its own.

| Workspace                                                                            | Package                                                                          | What it is                                                                 |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| [types](https://github.com/leyyo-dev/util-mono/tree/main/workspaces/types)           | [`@leyyo/util-types`](https://www.npmjs.com/package/@leyyo/util-types)           | utility types only, for Node.js and front ends (`x-js-component`)          |
| [either](https://github.com/leyyo-dev/util-mono/tree/main/workspaces/either)         | [`@leyyo/util-either`](https://www.npmjs.com/package/@leyyo/util-either)         | `Either`: a value that holds one of two choices                            |
| [builder](https://github.com/leyyo-dev/util-mono/tree/main/workspaces/builder)       | [`@leyyo/util-builder`](https://www.npmjs.com/package/@leyyo/util-builder)       | a fluent chain of setters for classes and interfaces                       |
| [enveloper](https://github.com/leyyo-dev/util-mono/tree/main/workspaces/enveloper)   | [`@leyyo/util-enveloper`](https://www.npmjs.com/package/@leyyo/util-enveloper)   | runs a callback and decides what its error becomes (`Either`)              |
| [cloak](https://github.com/leyyo-dev/util-mono/tree/main/workspaces/cloak)           | [`@leyyo/util-cloak`](https://www.npmjs.com/package/@leyyo/util-cloak)           | masked ids: incremental integer ids shown outside in another form          |
| [collection](https://github.com/leyyo-dev/util-mono/tree/main/workspaces/collection) | [`@leyyo/util-collection`](https://www.npmjs.com/package/@leyyo/util-collection) | set operations, sorting, deep equality, item keys (es-toolkit)             |
| [date](https://github.com/leyyo-dev/util-mono/tree/main/workspaces/date)             | [`@leyyo/util-date`](https://www.npmjs.com/package/@leyyo/util-date)             | date arithmetic in UTC (date-fns)                                          |
| [uuid](https://github.com/leyyo-dev/util-mono/tree/main/workspaces/uuid)             | [`@leyyo/util-uuid`](https://www.npmjs.com/package/@leyyo/util-uuid)             | v4 and v7 UUIDs, validation, versions (uuid)                               |
| [html](https://github.com/leyyo-dev/util-mono/tree/main/workspaces/html)             | [`@leyyo/util-html`](https://www.npmjs.com/package/@leyyo/util-html)             | finding and stripping HTML tags (sanitize-html)                            |
| [retry](https://github.com/leyyo-dev/util-mono/tree/main/workspaces/retry)           | [`@leyyo/util-retry`](https://www.npmjs.com/package/@leyyo/util-retry)           | tries a work again: doubling waits, `Retry-After`, abortable waits         |
| [circuit](https://github.com/leyyo-dev/util-mono/tree/main/workspaces/circuit)       | [`@leyyo/util-circuit`](https://www.npmjs.com/package/@leyyo/util-circuit)       | circuit breakers: fail at once while a service recovers, `@CircuitBreaker` |
| [remote](https://github.com/leyyo-dev/util-mono/tree/main/workspaces/remote)         | [`@leyyo/util-remote`](https://www.npmjs.com/package/@leyyo/util-remote)         | the services this one calls, defined once by FQN (`@RemoteService`)        |
| [redis](https://github.com/leyyo-dev/util-mono/tree/main/workspaces/redis)           | [`@leyyo/util-redis`](https://www.npmjs.com/package/@leyyo/util-redis)           | the kind of a node-redis failure, for every driver on Redis                |

More utilities come later; see `docs/todo.md` of leyyo/common-mono.

## Commands

| Command                    | What it does                                             |
| -------------------------- | -------------------------------------------------------- |
| `npm run check`            | typecheck, lint, format check, knip and the tests        |
| `npm run build`            | builds every workspace into its `dist/`                  |
| `npm test`                 | runs the tests of every workspace                        |
| `npm run test:dist`        | runs the tests against the built `dist/` output          |
| `npm run fix`              | formats and fixes lint problems                          |
| `leyyo commit "<message>"` | commits everything, raising the version when needed      |
| `leyyo publish`            | pushes, tests, builds and publishes what Verdaccio lacks |
