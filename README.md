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

| Workspace  | Folder                  | Package                  | What it is                                                                 |
| ---------- | ----------------------- | ------------------------ | -------------------------------------------------------------------------- |
| types      | `workspaces/types`      | `@leyyo/util-types`      | utility types only, for Node.js and front ends (`x-js-component`)          |
| either     | `workspaces/either`     | `@leyyo/util-either`     | `Either`: a value that holds one of two choices                            |
| builder    | `workspaces/builder`    | `@leyyo/util-builder`    | a fluent chain of setters for classes and interfaces                       |
| enveloper  | `workspaces/enveloper`  | `@leyyo/util-enveloper`  | runs a callback and decides what its error becomes (`Either`)              |
| cloak      | `workspaces/cloak`      | `@leyyo/util-cloak`      | masked ids: incremental integer ids shown outside in another form          |
| collection | `workspaces/collection` | `@leyyo/util-collection` | set operations, sorting, deep equality, item keys (es-toolkit)             |
| date       | `workspaces/date`       | `@leyyo/util-date`       | date arithmetic in UTC (date-fns)                                          |
| uuid       | `workspaces/uuid`       | `@leyyo/util-uuid`       | v4 and v7 UUIDs, validation, versions (uuid)                               |
| html       | `workspaces/html`       | `@leyyo/util-html`       | finding and stripping HTML tags (sanitize-html)                            |
| retry      | `workspaces/retry`      | `@leyyo/util-retry`      | tries a work again: doubling waits, `Retry-After`, abortable waits         |
| circuit    | `workspaces/circuit`    | `@leyyo/util-circuit`    | circuit breakers: fail at once while a service recovers, `@CircuitBreaker` |
| remote     | `workspaces/remote`     | `@leyyo/util-remote`     | the services this one calls, defined once by FQN (`@RemoteService`)        |
| redis      | `workspaces/redis`      | `@leyyo/util-redis`      | the kind of a node-redis failure, for every driver on Redis                |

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
