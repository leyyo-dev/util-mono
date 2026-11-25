import { utc } from '@date-fns/utc';
import {
  addDays,
  addHours,
  addMilliseconds,
  addMinutes,
  addMonths,
  addQuarters,
  addSeconds,
  addWeeks,
  addYears,
  endOfDay,
  endOfHour,
  endOfISOWeek,
  endOfMinute,
  endOfMonth,
  endOfQuarter,
  endOfSecond,
  endOfYear,
  getDate,
  getDayOfYear,
  getHours,
  getISODay,
  getISOWeek,
  getMinutes,
  getMonth,
  getQuarter,
  getYear,
  startOfDay,
  startOfHour,
  startOfISOWeek,
  startOfMinute,
  startOfMonth,
  startOfQuarter,
  startOfSecond,
  startOfYear,
} from 'date-fns';
import { DeveloperError } from '@leyyo/core';
import { DatePartItems, type DatePart } from './date-part.ts';
import { TimeEdgeItems, type TimeEdge } from './time-edge.ts';
import { TimeUnitItems, type TimeUnit } from './time-unit.ts';
import type { DateInput, DateTool, RelativeTime } from './types.ts';

/** Every date-fns call works in UTC. */
const IN_UTC = { in: utc };

/**
 * An ISO 8601 date and time without an offset, which `new Date` would read as local time.
 * @see ISO 8601
 */
const ISO_WITHOUT_OFFSET = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)$/;

type Shift = (date: Date, amount: number, options: typeof IN_UTC) => Date;
type Edge = (date: Date, options: typeof IN_UTC) => Date;

const ADD: Readonly<Record<TimeUnit, Shift>> = {
  year: addYears,
  quarter: addQuarters,
  month: addMonths,
  week: addWeeks,
  day: addDays,
  hour: addHours,
  minute: addMinutes,
  second: addSeconds,
  millisecond: addMilliseconds,
};

const START: Readonly<Record<TimeUnit, Edge>> = {
  year: startOfYear,
  quarter: startOfQuarter,
  month: startOfMonth,
  week: startOfISOWeek,
  day: startOfDay,
  hour: startOfHour,
  minute: startOfMinute,
  second: startOfSecond,
  millisecond: (date) => date,
};

const END: Readonly<Record<TimeUnit, Edge>> = {
  year: endOfYear,
  quarter: endOfQuarter,
  month: endOfMonth,
  week: endOfISOWeek,
  day: endOfDay,
  hour: endOfHour,
  minute: endOfMinute,
  second: endOfSecond,
  millisecond: (date) => date,
};

const PART: Readonly<Record<DatePart, (date: Date) => number>> = {
  year: (date) => getYear(date, IN_UTC),
  quarter: (date) => getQuarter(date, IN_UTC),
  month: (date) => getMonth(date, IN_UTC) + 1,
  'month-of-quarter': (date) => (getMonth(date, IN_UTC) % 3) + 1,
  week: (date) => getISOWeek(date, IN_UTC),
  'week-of-month': (date) => Math.ceil(getDate(date, IN_UTC) / 7),
  day: (date) => getDate(date, IN_UTC),
  'day-of-week': (date) => getISODay(date, IN_UTC),
  'day-of-year': (date) => getDayOfYear(date, IN_UTC),
  hour: (date) => getHours(date, IN_UTC),
  minute: (date) => getMinutes(date, IN_UTC),
  // date-fns reads seconds in local time (a zone of the past may shift them), so UTC here too.
  second: (date) => date.getUTCSeconds(),
  millisecond: (date) => date.getUTCMilliseconds(),
};

class DateToolImpl implements DateTool {
  add(date: DateInput, amount: number, unit: TimeUnit): Date {
    return this._shift(date, this._checkAmount(amount), unit);
  }

  subtract(date: DateInput, amount: number, unit: TimeUnit): Date {
    return this._shift(date, -this._checkAmount(amount), unit);
  }

  startOf(date: DateInput, unit: TimeUnit): Date {
    return this._plain(START[this._checkUnit(unit)](this._read(date), IN_UTC));
  }

  endOf(date: DateInput, unit: TimeUnit): Date {
    return this._plain(END[this._checkUnit(unit)](this._read(date), IN_UTC));
  }

  part(date: DateInput, part: DatePart): number {
    if (!(DatePartItems as readonly string[]).includes(part)) {
      throw new DeveloperError('leyyo.util.date.invalid-part', `Unknown date part: ${part}`, {
        part,
        hint: `dateTool.part reads one of the parts ${DatePartItems.join(', ')}.`,
        fix: `Pass one of them, e.g. dateTool.part(date, '${DatePartItems[0]}').`,
      });
    }
    return PART[part](this._read(date));
  }

  resolve(relative: RelativeTime, from: DateInput = new Date()): Date {
    let base = this._read(from);
    if (relative.edge !== undefined) {
      const [edge, unit] = relative.edge;
      base = this._checkEdge(edge) === 'start' ? this.startOf(base, unit) : this.endOf(base, unit);
    }
    return this.add(base, relative.amount, relative.unit);
  }

  isAfter(date: DateInput, relative: RelativeTime, from?: DateInput): boolean {
    return this._read(date).getTime() > this.resolve(relative, from).getTime();
  }

  isBefore(date: DateInput, relative: RelativeTime, from?: DateInput): boolean {
    return this._read(date).getTime() < this.resolve(relative, from).getTime();
  }

  /** `date` moved by `amount` units. */
  private _shift(date: DateInput, amount: number, unit: TimeUnit): Date {
    const shifted = this._plain(ADD[this._checkUnit(unit)](this._read(date), amount, IN_UTC));
    if (Number.isNaN(shifted.getTime())) {
      throw new DeveloperError(
        'leyyo.util.date.out-of-range',
        `Moving a date by ${String(amount)} ${unit} goes past the range of a Date`,
        {
          amount,
          unit,
          hint: 'A Date holds times up to 100,000,000 days before or after 1970; the move went past them.',
          fix: "Keep the amount small enough for the answer to stay a valid date, e.g. dateTool.add(date, 10, 'year'); check an amount from outside before passing it.",
        },
      );
    }
    return shifted;
  }

  /**
   * `date` as a valid `Date`, or a developer error.
   * @see ISO 8601
   */
  private _read(date: DateInput): Date {
    // An ISO text without an offset is UTC, never the local time `new Date` would read.
    const iso = typeof date === 'string' ? ISO_WITHOUT_OFFSET.exec(date.trim()) : null;
    const value =
      iso !== null
        ? new Date(`${iso[1] ?? ''}T${iso[2] ?? ''}Z`)
        : date instanceof Date || typeof date === 'number' || typeof date === 'string'
          ? new Date(date)
          : undefined;
    if (value === undefined || Number.isNaN(value.getTime())) {
      throw new DeveloperError(
        'leyyo.util.date.invalid-date',
        `Not a valid date: a ${typeof date} that cannot be read as a time`,
        {
          type: typeof date,
          hint: 'A date is a Date, milliseconds since the epoch or a text new Date reads (ISO 8601), and it must be a valid time.',
          fix: "Pass a valid Date, a number or an ISO 8601 text, e.g. dateTool.add('2026-01-31T00:00:00Z', 1, 'month'); check a value from outside before passing it.",
        },
      );
    }
    return value;
  }

  /** A plain `Date` of the same time, not the UTC date of date-fns. */
  private _plain(date: Date): Date {
    return new Date(date.getTime());
  }

  private _checkAmount(amount: number): number {
    if (!Number.isSafeInteger(amount)) {
      throw new DeveloperError(
        'leyyo.util.date.invalid-amount',
        `A date moves by a whole number of units: ${String(amount)}`,
        {
          amount,
          hint: 'Dates move by whole units, so the amount is a safe integer (negative goes back).',
          fix: "Pass a whole number, e.g. dateTool.add(date, -2, 'day'); for part of a unit use a smaller unit (90 minutes, not 1.5 hours).",
        },
      );
    }
    return amount;
  }

  /** Every edge but `start` would silently be taken as `end`, so an unknown one fails. */
  private _checkEdge(edge: TimeEdge): TimeEdge {
    if (!(TimeEdgeItems as readonly string[]).includes(edge)) {
      throw new DeveloperError('leyyo.util.date.invalid-edge', `Unknown time edge: ${edge}`, {
        edge,
        hint: `The edge of a relative time is one of ${TimeEdgeItems.join(', ')}.`,
        fix: "Pass one of them, e.g. dateTool.resolve({ amount: 1, unit: 'day', edge: ['start', 'day'] }).",
      });
    }
    return edge;
  }

  private _checkUnit(unit: TimeUnit): TimeUnit {
    if (!(TimeUnitItems as readonly string[]).includes(unit)) {
      throw new DeveloperError('leyyo.util.date.invalid-unit', `Unknown time unit: ${unit}`, {
        unit,
        hint: `Dates move by the units ${TimeUnitItems.join(', ')}.`,
        fix: "Pass one of them, e.g. dateTool.add(date, 1, 'day').",
      });
    }
    return unit;
  }
}

/** Date arithmetic in UTC; see `DateTool`. */
export const dateTool: DateTool = new DateToolImpl();
