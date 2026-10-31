// samet-define:literal
const ITEMS = [
  'year',
  'quarter',
  'month',
  'month-of-quarter',
  'week',
  'week-of-month',
  'day',
  'day-of-week',
  'day-of-year',
  'hour',
  'minute',
  'second',
  'millisecond',
] as const;
/**
 * A part of a date, in UTC. Months, quarters and days count from 1; `day-of-week` is ISO (1 Monday
 * ... 7 Sunday); `week` is the ISO week of the year (1-53); `week-of-month` is the day of the
 * month divided by 7, rounded up (1-5).
 */
export type DatePart = (typeof ITEMS)[number];
/** Every `DatePart`. */
export const DatePartItems: readonly [DatePart, ...DatePart[]] = ITEMS;
