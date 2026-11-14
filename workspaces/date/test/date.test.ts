import { describe, expect, it } from 'vitest';
import { DeveloperError } from '@leyyo/core';
import { dateTool, DatePartItems, TimeUnitItems } from '@leyyo/util-date';

const at = (iso: string): Date => new Date(iso);

/** The key of the developer error `fn` throws. */
const keyOf = (fn: () => unknown): string | undefined => {
  try {
    fn();
  } catch (e) {
    return e instanceof DeveloperError ? e.code : 'not-a-developer-error';
  }
  return undefined;
};

describe('[1.1] add and subtract', () => {
  it('[1.1.1] every unit, in UTC', () => {
    const base = '2026-01-31T10:20:30.400Z';
    expect(dateTool.add(base, 1, 'year').toISOString()).toBe('2027-01-31T10:20:30.400Z');
    expect(dateTool.add(base, 1, 'quarter').toISOString()).toBe('2026-04-30T10:20:30.400Z');
    expect(dateTool.add(base, 1, 'month').toISOString()).toBe('2026-02-28T10:20:30.400Z');
    expect(dateTool.add(base, 1, 'week').toISOString()).toBe('2026-02-07T10:20:30.400Z');
    expect(dateTool.add(base, 1, 'day').toISOString()).toBe('2026-02-01T10:20:30.400Z');
    expect(dateTool.add(base, 2, 'hour').toISOString()).toBe('2026-01-31T12:20:30.400Z');
    expect(dateTool.add(base, 50, 'minute').toISOString()).toBe('2026-01-31T11:10:30.400Z');
    expect(dateTool.add(base, 30, 'second').toISOString()).toBe('2026-01-31T10:21:00.400Z');
    expect(dateTool.add(base, 600, 'millisecond').toISOString()).toBe('2026-01-31T10:20:31.000Z');
  });

  it('[1.1.2] subtract goes back; inputs may be dates, numbers or texts', () => {
    const date = at('2026-03-31T00:00:00.000Z');
    expect(dateTool.subtract(date, 1, 'month').toISOString()).toBe('2026-02-28T00:00:00.000Z');
    expect(dateTool.subtract(date.getTime(), 1, 'day').toISOString()).toBe(
      '2026-03-30T00:00:00.000Z',
    );
    expect(dateTool.add(date, 0, 'day')).not.toBe(date);
  });
});

describe('[1.2] start and end of a unit', () => {
  const date = '2026-05-14T15:42:17.123Z';

  it('[1.2.1] startOf', () => {
    expect(dateTool.startOf(date, 'year').toISOString()).toBe('2026-01-01T00:00:00.000Z');
    expect(dateTool.startOf(date, 'quarter').toISOString()).toBe('2026-04-01T00:00:00.000Z');
    expect(dateTool.startOf(date, 'month').toISOString()).toBe('2026-05-01T00:00:00.000Z');
    expect(dateTool.startOf(date, 'week').toISOString()).toBe('2026-05-11T00:00:00.000Z');
    expect(dateTool.startOf(date, 'day').toISOString()).toBe('2026-05-14T00:00:00.000Z');
    expect(dateTool.startOf(date, 'hour').toISOString()).toBe('2026-05-14T15:00:00.000Z');
    expect(dateTool.startOf(date, 'minute').toISOString()).toBe('2026-05-14T15:42:00.000Z');
    expect(dateTool.startOf(date, 'second').toISOString()).toBe('2026-05-14T15:42:17.000Z');
    expect(dateTool.startOf(date, 'millisecond').toISOString()).toBe(date);
  });

  it('[1.2.2] endOf', () => {
    expect(dateTool.endOf(date, 'year').toISOString()).toBe('2026-12-31T23:59:59.999Z');
    expect(dateTool.endOf(date, 'quarter').toISOString()).toBe('2026-06-30T23:59:59.999Z');
    expect(dateTool.endOf(date, 'week').toISOString()).toBe('2026-05-17T23:59:59.999Z');
    expect(dateTool.endOf(date, 'day').toISOString()).toBe('2026-05-14T23:59:59.999Z');
    expect(dateTool.endOf(date, 'millisecond').toISOString()).toBe(date);
  });
});

describe('[1.3] parts', () => {
  it('[1.3.1] every part of a date', () => {
    const date = '2026-05-14T15:42:17.123Z'; // a Thursday
    const parts = Object.fromEntries(DatePartItems.map((p) => [p, dateTool.part(date, p)]));
    expect(parts).toEqual({
      year: 2026,
      quarter: 2,
      month: 5,
      'month-of-quarter': 2,
      week: 20,
      'week-of-month': 2,
      day: 14,
      'day-of-week': 4,
      'day-of-year': 134,
      hour: 15,
      minute: 42,
      second: 17,
      millisecond: 123,
    });
  });

  it('[1.3.2] ISO weeks and Sunday at the edges of a year', () => {
    expect(dateTool.part('2027-01-01T00:00:00Z', 'week')).toBe(53);
    expect(dateTool.part('2026-05-17T00:00:00Z', 'day-of-week')).toBe(7);
  });
});

describe('[1.4] relative times', () => {
  const from = '2026-05-14T15:42:17.123Z';

  it('[1.4.1] resolve with and without an edge', () => {
    expect(dateTool.resolve({ amount: -7, unit: 'day' }, from).toISOString()).toBe(
      '2026-05-07T15:42:17.123Z',
    );
    expect(
      dateTool.resolve({ amount: 1, unit: 'day', edge: ['start', 'day'] }, from).toISOString(),
    ).toBe('2026-05-15T00:00:00.000Z');
    expect(
      dateTool.resolve({ amount: 0, unit: 'day', edge: ['end', 'month'] }, from).toISOString(),
    ).toBe('2026-05-31T23:59:59.999Z');
  });

  it('[1.4.2] isAfter and isBefore', () => {
    const lastWeek = { amount: -7, unit: 'day' } as const;
    expect(dateTool.isAfter('2026-05-10T00:00:00Z', lastWeek, from)).toBe(true);
    expect(dateTool.isBefore('2026-05-01T00:00:00Z', lastWeek, from)).toBe(true);
    expect(dateTool.isAfter('2026-05-01T00:00:00Z', lastWeek, from)).toBe(false);
    expect(dateTool.isBefore(new Date(), { amount: 1, unit: 'minute' })).toBe(true);
  });
});

describe('[1.5] developer errors', () => {
  it('[1.5.1] dates that cannot be read', () => {
    expect(keyOf(() => dateTool.add('not a date', 1, 'day'))).toBe('leyyo.util.date.invalid-date');
    expect(keyOf(() => dateTool.part(null as unknown as Date, 'day'))).toBe(
      'leyyo.util.date.invalid-date',
    );
  });

  it('[1.5.2] amounts, units and parts', () => {
    expect(keyOf(() => dateTool.add(0, 1.5, 'day'))).toBe('leyyo.util.date.invalid-amount');
    expect(keyOf(() => dateTool.add(0, 1, 'decade' as 'year'))).toBe(
      'leyyo.util.date.invalid-unit',
    );
    expect(keyOf(() => dateTool.part(0, 'era' as 'year'))).toBe('leyyo.util.date.invalid-part');
    expect(TimeUnitItems).toHaveLength(9);
  });

  it('[1.5.3] a move past the range of a Date', () => {
    expect(keyOf(() => dateTool.add('2026-01-01T00:00:00Z', 300_000, 'year'))).toBe(
      'leyyo.util.date.out-of-range',
    );
  });
});

describe('[1.6] time zone of the process', () => {
  it('[1.6.1] ISO texts without an offset are UTC; every part is read in UTC', () => {
    const zone = process.env['TZ'];
    process.env['TZ'] = 'Asia/Kolkata';
    try {
      expect(dateTool.add('2026-01-31T10:20:30', 0, 'day').toISOString()).toBe(
        '2026-01-31T10:20:30.000Z',
      );
      expect(dateTool.part('2026-01-31 10:20', 'hour')).toBe(10);
      expect(dateTool.part('2026-01-31T10:20:30.400Z', 'second')).toBe(30);
      expect(dateTool.part('2026-01-31T10:20:30.400Z', 'millisecond')).toBe(400);
      // Local mean time of Kolkata was +5:53:28, so the local seconds differ there.
      expect(dateTool.part('1850-01-01T00:00:00Z', 'second')).toBe(0);
    } finally {
      if (zone === undefined) {
        delete process.env['TZ'];
      } else {
        process.env['TZ'] = zone;
      }
    }
  });
});
