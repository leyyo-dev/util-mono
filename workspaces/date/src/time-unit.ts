// leyyo-define:literal
const ITEMS = [
  'year',
  'quarter',
  'month',
  'week',
  'day',
  'hour',
  'minute',
  'second',
  'millisecond',
] as const;
/** A unit of time; weeks are ISO weeks, starting on Monday. */
export type TimeUnit = (typeof ITEMS)[number];
/** Every `TimeUnit`. */
export const TimeUnitItems: readonly [TimeUnit, ...TimeUnit[]] = ITEMS;
