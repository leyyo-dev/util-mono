<!-- prettier-ignore-start -->
<!-- banner:start -->
```text
             ░██   ░██░██              ░██           ░██
             ░██      ░██              ░██           ░██
░██    ░██░████████░██░██        ░████████ ░██████░████████░███████
░██    ░██   ░██   ░██░██░██████░██    ░██      ░██  ░██  ░██    ░██
░██    ░██   ░██   ░██░██       ░██    ░██ ░███████  ░██  ░█████████
░██   ░███   ░██   ░██░██       ░██   ░███░██   ░██  ░██  ░██
 ░█████░██    ░████░██░██        ░█████░██ ░█████░██  ░████░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 date
🟩 time
🟩 stable

🟦 typescript

🟥 x-be-component
🟥 x-mr-child

Stability: stable — follows semantic versioning from 1.0.

# @leyyo/util-date

Date arithmetic in UTC, whatever the time zone of the process, on `date-fns`. Every answer is a
new `Date`; inputs are `Date`s, milliseconds since the epoch or texts `new Date` reads (ISO 8601).
An ISO text without an offset (`2026-01-31T10:00`) is read as UTC, not as local time.

```ts
import { dateTool } from '@leyyo/util-date';

dateTool.add('2026-01-31T10:00:00Z', 1, 'month'); // 2026-02-28T10:00:00Z
dateTool.startOf(new Date(), 'week'); // Monday 00:00 UTC
dateTool.endOf(new Date(), 'month'); // the last millisecond of the month
dateTool.part('2026-05-14T15:42:17Z', 'day-of-week'); // 4 (Thursday)

const tomorrow = { amount: 1, unit: 'day', edge: ['start', 'day'] } as const;
dateTool.resolve(tomorrow); // tomorrow at 00:00 UTC
dateTool.isBefore(order.createdAt, { amount: -30, unit: 'day' }); // older than 30 days
```

| Method                            | What it gives                                       |
| --------------------------------- | --------------------------------------------------- |
| `add(date, amount, unit)`         | `date` plus `amount` units                          |
| `subtract(date, amount, unit)`    | `date` minus `amount` units                         |
| `startOf(date, unit)`             | the first millisecond of the unit that holds `date` |
| `endOf(date, unit)`               | the last millisecond of the unit that holds `date`  |
| `part(date, part)`                | a part of `date`, e.g. its quarter                  |
| `resolve(relative, from?)`        | the time `relative` points at, from now or `from`   |
| `isAfter(date, relative, from?)`  | whether `date` is later than that time              |
| `isBefore(date, relative, from?)` | whether `date` is earlier than that time            |

Months keep their day inside the month: Jan 31 plus a month is Feb 28 (or 29).

## Units and parts

- `TimeUnit` (`TimeUnitItems`): `year`, `quarter`, `month`, `week`, `day`, `hour`, `minute`,
  `second`, `millisecond`. Weeks are ISO weeks, starting on Monday.
- `DatePart` (`DatePartItems`): `year`, `quarter`, `month`, `month-of-quarter`, `week`,
  `week-of-month`, `day`, `day-of-week`, `day-of-year`, `hour`, `minute`, `second`,
  `millisecond`. Months, quarters and days count from 1; `day-of-week` is ISO (1 Monday ... 7
  Sunday); `week` is the ISO week of the year (1-53); `week-of-month` is the day of the month
  divided by 7, rounded up.
- `TimeEdge` (`TimeEdgeItems`): `start`, `end`, for the `edge` of a `RelativeTime`.

The names and meanings are the same as those of the date validators of leyyo/rule-mono
(`@After`, `@Before`, `@InRange`). Their English texts are in `dist/assets/i18n/en.json`
under `leyyo.util.TimeUnit`, `leyyo.util.DatePart` and `leyyo.util.TimeEdge`.

## Errors

| Key                              | When                                             |
| -------------------------------- | ------------------------------------------------ |
| `leyyo.util.date.invalid-date`   | a date that cannot be read                       |
| `leyyo.util.date.invalid-amount` | an amount that is not an integer                 |
| `leyyo.util.date.invalid-unit`   | an unknown unit                                  |
| `leyyo.util.date.invalid-part`   | an unknown part                                  |
| `leyyo.util.date.invalid-edge`   | an edge other than `start` or `end` in `resolve` |
| `leyyo.util.date.out-of-range`   | a move past the range of a `Date`                |

All are `DeveloperError`s of `@leyyo/core`.

## Install

```bash
npm install @leyyo/core @leyyo/util-date
```

`@leyyo/core` is a peer dependency, so the process holds one copy of it.
