# Contributing

Leyyo monorepo of small utilities for Node.js (the leyyo `mon` rules). Every utility lives in
`workspaces/{role}` and is published as `@leyyo/util-{role}` (`workspaces/either` is
`@leyyo/util-either`). The root `workspaces` field lists them in build order. The developer
tools (version, commit, publish, banner) come from the global leyyo CLI (`npm i -g
@leyyo/cli-runner`); nothing a CI runs needs it.

## Dependencies

- `@leyyo/core` comes from the registry (leyyo/common-mono publishes it). It is a peer dependency
  of every package, and a dev dependency for its own tests.
- A package that builds on another one of this repository has it as a peer dependency too
  (`@leyyo/util-enveloper` on `@leyyo/util-either`), linked with `"*"` as a dev dependency.
- A package that wraps a library (`es-toolkit`, `date-fns`, `uuid`, `sanitize-html`) has it as
  its own dependency; only that package installs it.
- There is no `util-contracts`; `@leyyo/util-types` holds only utility types, and the other
  packages share nothing but `@leyyo/core`.
- Inside this repository packages resolve to their source through the `@leyyo/util-mono`
  condition (tsconfig `customConditions`, Vitest `resolve.conditions`), in builds to `dist/`.
  Every Leyyo monorepo has its own condition, so packages of another one resolve to their `dist/`.

## Code

The code rules of leyyo/common-mono's `CONTRIBUTING.md` apply here as they are: English, JSDoc on
every export, `.ts` extensions in relative imports, `import type`, full strictness, no `any`,
standard TC39 decorators, `@leyyo/core` imported first.

- `@leyyo/util-types` holds types only, for Node.js and front ends alike: no runtime code, no
  dependencies, no `packageGuard`, and its tsconfig loads neither Node.js nor DOM types.
- Every package registers itself with `packageGuard` of `@leyyo/core` in its own `src/leyyo/guard.ts`,
  with `import.meta.url`, imported first by `index.ts`, so a second copy fails before any of its
  code runs (ESM runs every import before the body of `index.ts`).
- A package with literals ships their English texts in `src/assets/i18n/en.json`, under
  the FQN it registers, `leyyo.util.{role}.<TypeName>` (the leyyo `txt` rule); its `test/texts.test.ts` checks that every value
  has one.
- Mistakes of the caller are `DeveloperError`s with a key under the package:
  `leyyo.util.{role}.{mistake}`.

- `@leyyo/util-retry` is the one retry of the platform (the leyyo `prd.5.4` rule): an area keeps
  only what is its own (which errors retry, where the server's wait comes from, its own limits)
  and runs its tries with `retryTool.run`. The areas run on it (http-mono, broker-mono,
  queue-mono, sql-mono, pubsub-mono, mqtt-mono, websocket-mono, document-mono's DynamoDB,
  entity-mono's outbox, flow-mono's sagas, scheduler-mono, security-mono's JWT); a new retry loop of an
  area is written on it, never on its own.

## Tests

- Vitest; tests live in each package's `test/` folder as `*.test.ts`, named by their id
  (`[util-t12] ...`, numbers from `commands/next-id.cjs` of leyyo/common-mono).
- `describe`/`test` are imported from `vitest` (never `it`); assertions use `node:assert`
  (`import { strict as assert } from 'node:assert'`), and `testMatch` of `@leyyo/core/testing`
  where it has no form (`same`, `like`, `error`, `anyOf`, `text`, `someOf`). Never Vitest's
  `expect`; ESLint asks for `test` and for an assertion in every test.
- Every package tests its guard in `test/guard.test.ts`.
- Shared helpers come from `@leyyo/core/testing` (`testTool`: `errorOf`, `codeOf`, `rejectionOf`,
  `flush`, ...); never copy them into a test file.
- Test runs are quiet: console output shows only for failing tests, and test workers write
  nothing to stdout (`vitest.setup.ts`).

## Before committing

`npm run check` must pass. Packages version on their own: every commit raises the version of each package it changes and leaves the others as they are. Stage the files (`git add`), then `leyyo commit "<message>"` raises the build number of the changed packages when needed (`leyyo bump minor -w <workspace>` and the like for a bigger step). The pre-commit hook (`leyyo guard`) refuses a commit that leaves a changed package at its version in `HEAD` or moves the version of a package that did not change. `leyyo publish` pushes, tests, builds and publishes to Verdaccio what is not there yet.
