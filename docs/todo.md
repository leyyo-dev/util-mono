# Todo

- [1][low] One **wildcard matcher** (`*`, `?`, `/regex/` of the `matches` operator, g:pag.2.5):
  document-mono `base/src/query.ts` and entity-mono `base/src/store/query.ts` have one each
  (audit of 2026-11-15, section 7).

## From the notes (user, 2026-11-17)

- [2][low] `enveloper/src/enveloper.ts` near 125 checks `mapped instanceof Promise`, so a non-native
  thenable slips through; use `_isPromise` (audit 3, S2).

## Docs out of date (user, 2026-11-17)

Found while writing `docs/use-cases.md`; the code is right, the docs follow it.

- [3][mid] The README of `@leyyo/util-cloak` still writes `@Field('text')`; use
  `leyyo.core.PlainText`.
