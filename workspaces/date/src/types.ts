import type { DatePart } from './date-part.ts';
import type { TimeEdge } from './time-edge.ts';
import type { TimeUnit } from './time-unit.ts';

/**
 * A date: a `Date`, milliseconds since the epoch or a text `new Date` reads (ISO 8601). An ISO
 * text without an offset (`2026-01-31T10:00`) is UTC.
 * @see ISO 8601
 */
export type DateInput = Date | number | string;

/** A time measured from a moment (now by default), e.g. "tomorrow at 00:00". */
export interface RelativeTime {
  /** How many units; negative goes back, `0` is the moment itself. */
  readonly amount: number;
  readonly unit: TimeUnit;
  /**
   * Moves the moment to the start or the end of a unit first: `{ amount: 1, unit: 'day', edge:
   * ['start', 'day'] }` is tomorrow at 00:00.
   */
  readonly edge?: readonly [TimeEdge, TimeUnit];
}

/**
 * Date arithmetic in UTC, whatever the time zone of the process; answers are new `Date`s. Months
 * keep their day inside the month: Jan 31 plus a month is Feb 28 (or 29).
 * @throws {DeveloperError} `leyyo.util.date.invalid-date` for a date that cannot be read,
 * `leyyo.util.date.invalid-amount` for an amount that is not an integer,
 * `leyyo.util.date.out-of-range` when the answer would be past the range of a `Date`,
 * `leyyo.util.date.invalid-unit` / `leyyo.util.date.invalid-part` /
 * `leyyo.util.date.invalid-edge` for an unknown unit, part or edge.
 */
export interface DateTool {
  /** `date` plus `amount` units. */
  add(date: DateInput, amount: number, unit: TimeUnit): Date;
  /** `date` minus `amount` units. */
  subtract(date: DateInput, amount: number, unit: TimeUnit): Date;
  /** The first millisecond of the unit that holds `date`. */
  startOf(date: DateInput, unit: TimeUnit): Date;
  /** The last millisecond of the unit that holds `date`. */
  endOf(date: DateInput, unit: TimeUnit): Date;
  /** A part of `date`, e.g. its ISO day of the week. */
  part(date: DateInput, part: DatePart): number;
  /** The time `relative` points at, measured from `from` (now by default). */
  resolve(relative: RelativeTime, from?: DateInput): Date;
  /** Whether `date` is later than the time `relative` points at. */
  isAfter(date: DateInput, relative: RelativeTime, from?: DateInput): boolean;
  /** Whether `date` is earlier than the time `relative` points at. */
  isBefore(date: DateInput, relative: RelativeTime, from?: DateInput): boolean;
}
