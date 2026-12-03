# Use cases

The reasons behind features, written down when they were decided, so the examples, the tutorials
and the getting-started guide (Phase 6 of leyyo/common-mono's `docs/todo.md`) can tell the story
behind each API. One section per feature: the situation, what NestJS does, what Leyyo offers and
what it brings.

Most packages here wrap a well-known library (es-toolkit, date-fns, uuid, sanitize-html); the
libraries alone are as good. What the packages add is the platform's conventions: its errors, its
logger, its literals with texts, and one copy per process.

## Masked ids: sequence numbers that cannot be counted

**Situation.** Orders are numbered by a database sequence. Shown in a URL (`/orders/567`), the id
tells a competitor how many orders there are and lets anyone try the next one.

**In NestJS.** Nothing is built in. Teams add sqids (formerly hashids), which does this well, and
wire its alphabet, its errors and its config themselves.

**What Leyyo offers.** `@leyyo/util-cloak` encodes non-negative integer ids with a shuffled
alphabet kept as a secret in config: integer, hex, letters, base36, base62, UUID-shaped or custom.
`decode` answers `undefined` for any text this cloak did not write.

```ts
@Config('velo.orders.CloakConfig', { prefix: 'CLOAK' })
export class CloakConfig {
  // CLOAK_ORDER, made once with cloak.random('base62')
  @Field('leyyo.core.PlainText')
  @Secret()
  order!: string;
}

const orders = cloak.base62(config.get(CloakConfig).order, { minLength: 10 });
orders.encode(567); // '9CfSe8PdAr'
const id = orders.decode(params.orderId);
if (id === undefined) {
  throw new NotFoundError({ entity: 'order' });
}
```

**What it brings.**

- A foreign or tampered id reads like a missing record; no error leaks how decoding works.
- The pattern never shows: a codec logged, inspected or serialized gives only its kind, base and
  minimum length, and developer errors never carry it.
- The masked ids equal those of the legacy `@leyyo/mask-id`, so ids already given out stay valid.

**Why it is shaped this way.** It is obfuscation, not encryption: it hides how many records there
are and which comes next, nothing more. Each entity gets its own pattern so masked ids of two
entities do not match, and a pattern created at start is never used: ids would change with every
pod.

**util-u4**

## One retry for the whole platform

**Situation.** HTTP calls, broker publishes, queue jobs and SQL connections all retry. Written
four times, they double delays differently, forget jitter, ignore the server's `Retry-After`, or
sleep for minutes after a shutdown signal.

**In NestJS.** Each library retries its own way: axios-retry, rxjs `retry`, the driver's options,
p-retry in application code. p-retry itself is solid.

**What Leyyo offers.** `@leyyo/util-retry` is the one retry of the platform: delays that double up
to a limit, jitter (full by default, or a share), a wait the server asks for, and waits that a
signal ends. Each area keeps only what is its own (which errors are worth another try, where the
server's wait comes from).

```ts
const answer = await retryTool.run((attempt) => callTheService(attempt), {
  times: 3,
  delayMs: 200,
  maxDelayMs: 5_000,
  isRetryable: (e) => e instanceof ServiceUnavailableError,
  waitOf: (e) => retryTool.afterOf(headersOf(e)['retry-after']), // the server's wait wins
  signal,
});
```

**What it brings.**

- Callers that failed together do not come back together ("Full Jitter" of the AWS Architecture
  Blog).
- A `Retry-After` longer than `maxDelayMs` ends the tries at once; a caller never sleeps for
  minutes.
- Callbacks never replace the work's error: an `isRetryable` that throws counts as `false` and is
  logged.
- Every wait is capped at 2,147,483,647 ms, since a longer Node.js timer would fire after 1 ms.

**util-u5**

## Retries and circuit breakers on service methods: `@Retryable`, `@CircuitBreaker` (2026-11-18)

**Situation.** A service method calls a partner that is sometimes down. It should try again a few
times, and when the partner keeps failing, stop calling it for a while instead of making every
caller wait for a timeout.

**In NestJS.** Interceptors wrap handlers only, so service methods need a wrapper in every caller
or community packages with their own models: p-retry or rxjs `retry` for tries, opossum for
circuit breakers.

**What Leyyo offers.** `@Retryable` of `@leyyo/util-retry` tries an async method again with the
options of `retryTool.run`; `@CircuitBreaker` of the new `@leyyo/util-circuit` guards it with a
circuit that counts like Resilience4j's count-based window. Both are built on
`defineMethodInterceptor` of `@leyyo/core`, and `circuits.of(name)` gives the same circuit in code.

```ts
@Injectable()
class StockService {
  @Retryable({ times: 2, isRetryable: (e) => !(e instanceof CircuitOpenError) })
  @CircuitBreaker({ failOn: [ServiceUnavailableError], openMs: 10_000 })
  async reserve(sku: string): Promise<void> { ... }
}
```

**What it brings.**

- Only the errors of `retryOn` / `failOn` count; a `DeveloperError` is never tried again.
- An open circuit fails at once with `CircuitOpenError` (503); after `openMs` a few trial calls
  close it or open it again. Opening is a warning of the logger, every repeated try too.
- Written in this order, every try goes through the circuit and an open circuit is not waited on.
- Wrong options fail as the class is defined; a method that returns no promise fails at its first
  call.

**util-u6**

## Deciding what an error becomes

**Situation.** Reading an exchange rate may fail and should fall back to 1; deleting a cache key may
fail and should be ignored; a parse should return a result or an error without `try`. Each such
`try`/`catch` is written slightly differently, and errors get logged twice or never.

**In NestJS.** Plain `try`/`catch`, or neverthrow for result types, which is richer than Leyyo's
`Either`.

**What Leyyo offers.** `@leyyo/util-enveloper` runs a callback and decides what its error becomes:
swallowed with a fallback, handled, ignored, propagated, or returned as an `Either`, each with an
`...Async` twin. Expected errors (`ignored`) are never logged; `propagate` and `either` never log,
since the error is logged once where it is handled.

```ts
const rate = enveloper.swallow(() => rates.get('EUR'), { fallback: 1 });
await enveloper.ignoreAsync(() => cache.delete(key));

const result = enveloper.either(() => parse(input)); // Either<Parsed, BaseError>
if (result.isSecond) {
  log.warn('input could not be parsed', result.second);
}
```

**What it brings.**

- The decision is named (`swallow`, `ignore`, `propagate`), not hidden in a `catch` block.
- One logging policy: an error is written once, expected ones never.
- `enveloper.fork({ log: false })` gives a quiet copy without changing the shared one.

**util-u7**

## Dates in UTC, whatever the process's time zone

**Situation.** "Orders older than 30 days" and "the start of this week" give different answers on a
developer's laptop in Istanbul and on a pod in UTC.

**In NestJS.** date-fns, Day.js or Luxon, each set to UTC by the team;
`new Date('2026-01-31T10:00')` is read as local time.

**What Leyyo offers.** `@leyyo/util-date` does date arithmetic in UTC on date-fns, reads an ISO text
without an offset as UTC, and describes relative times as data (`{ amount, unit, edge }`) with the
same unit and part names as the date validators of leyyo/rule-mono.

```ts
dateTool.add('2026-01-31T10:00:00Z', 1, 'month'); // 2026-02-28T10:00:00Z
dateTool.startOf(new Date(), 'week'); // Monday 00:00 UTC
dateTool.isBefore(order.createdAt, { amount: -30, unit: 'day' }); // older than 30 days
```

**What it brings.**

- The same answer on every machine and in every test.
- `TimeUnit`, `DatePart` and `TimeEdge` are literals with texts, shared with `@After`, `@Before` and
  `@InRange`.

**util-u8**

## Utility types for the backend and the front end

**Situation.** "Exactly one of `id` or `number`", "the keys of the string fields", "a value or a
function that gives it": the same helper types are written again in each service and in the
Angular application.

**In NestJS.** type-fest covers this and more; it is the usual choice and richer than this
package.

**What Leyyo offers.** `@leyyo/util-types` holds types only, with no code and no dependencies, so a
Node.js service and an Angular front end use it alike: `ExactlyOne`, `AtMostOne`, `Xor`,
`KeysOfType`, `PickByType`, `JsonValue`, `CamelToSnake`, `ValueOrCallback`, ...

```ts
type OrderLookup = ExactlyOne<{ id: number; number: string }>; // { id } or { number }, never both
type TextKeys = KeysOfType<Order, string>;
```

**What it brings.**

- The types the platform's own APIs use, available to applications under the same names.
- Nothing to load at runtime; `import type` erases it.

**util-u9**

## Items compared by their key

**Situation.** Bikes loaded twice must be deduplicated by `id`, a cart compared with removed
items by `id`, a list sorted by `name`. Every call repeats `(p) => p.id`.

**In NestJS.** lodash or es-toolkit `uniqBy`, `differenceBy`, `sortBy`, with the key given at every
call.

**What Leyyo offers.** `@leyyo/util-collection` wraps es-toolkit; a class says once how its items
are told apart and ordered with `@ItemKey` and `@ItemOrder`, decorators of the core's registry.

```ts
@ItemKey('id')
@ItemOrder('name')
class Bike {
  constructor(
    readonly id: number,
    readonly name: string,
  ) {}
}

collection.unique(bikes); // one bike per id
collection.sort(bikes); // by name
```

**What it brings.**

- The key is written once, on the class; subclasses inherit it or give their own.
- A key or an order that is neither a property name nor a function fails as a developer error.

**util-u10**

## The services a service calls, defined once: `@RemoteService`

**Situation.** Velo's `orders` service calls `catalog` from several clients and, later, over gRPC
as well. The address, the token, the time limit and the circuit of `catalog` must be the same for
all of them, and each called service may need its own token.

**In NestJS.** Nothing ties the clients of one service together; each module registers its own
`HttpModule` and wires its own interceptor and breaker.

**What Leyyo offers.** `@RemoteService({ baseUrl, remote, token, timeoutMs, retry, circuit })` of
`@leyyo/util-remote` on an empty class (`velo.catalog.CatalogService`); every transport reads it
with `remoteServices.get(cls)`. The full story, with the HTTP clients, is in leyyo/http-mono's
`docs/use-cases.md` ("Each called service defined once").

**What it brings.** One definition per service, checked as the class is defined (its retry and
circuit options by their own packages), and transport-free, so the core stays slim.

**util-u11**

## The failures of Redis, told apart once (2026-11-21)

**Situation.** Velo keeps its bike search, its vectors and its sensor series on Redis. A wrong
password must not be retried as a lost connection, a full server (`OOM`) is a quota, and a
refused command is the caller's mistake. node-redis gives most of its errors the name `Error`, so
each driver read the class names and the reply prefixes itself, three times, a little differently.

**In NestJS.** Each module maps the library's errors in its own exception filter.

**What Leyyo offers.** `redisErrors.classOf(e, { authentication, quota, query, timeout,
unavailable })` of `@leyyo/util-redis`: the kind of a node-redis failure, a transaction read by its
first failed reply, mapped to the driver's own classes. It depends on no Redis library.

**What it brings.** The drivers of vector, search and timeseries agree on what is retried, what is
a quota and what is the caller's fault.

**util-u12**

## At parity

- `@leyyo/util-uuid` (v4, v7 sorted by time, validation, versions) and the `uuid` library.
- `@leyyo/util-html` (finding and stripping tags, the answer still escaped HTML) and
  `sanitize-html`.
- `@leyyo/util-either` and `@leyyo/util-builder`, small tools that neverthrow and builder
  libraries also give; they exist so the other packages share one shape.

**util-u13**
