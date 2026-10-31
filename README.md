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

Small utilities of the Leyyo platform for Node.js: a value with one of two choices, a fluent
builder, error envelopes and masked ids. The core (`@leyyo/core`) lives in leyyo/common-mono and is installed
from the registry. All workspaces share one version.

| Workspace | Folder                 | Package                 | What it is                                                        |
| --------- | ---------------------- | ----------------------- | ----------------------------------------------------------------- |
| either    | `workspaces/either`    | `@leyyo/util-either`    | `Either`: a value that holds one of two choices                   |
| builder   | `workspaces/builder`   | `@leyyo/util-builder`   | a fluent chain of setters for classes and interfaces              |
| enveloper | `workspaces/enveloper` | `@leyyo/util-enveloper` | runs a callback and decides what its error becomes (`Either`)     |
| cloak     | `workspaces/cloak`     | `@leyyo/util-cloak`     | masked ids: incremental integer ids shown outside in another form |

More utilities come later; see `docs/todo.md`.

## Commands

| Command                     | What it does                                              |
| --------------------------- | --------------------------------------------------------- |
| `npm run check`             | typecheck, lint, format check, knip and the tests         |
| `npm run build`             | builds every workspace into its `dist/`                   |
| `npm test`                  | runs the tests of every workspace                         |
| `npm run test:dist`         | runs the tests against the built `dist/` output           |
| `npm run fix`               | formats and fixes lint problems                           |
| `npm run version:bump`      | raises the version of every workspace (the last number)   |
| `npm run publish:verdaccio` | publishes every workspace that is not in the registry yet |
