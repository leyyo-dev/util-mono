import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { testTool } from '@leyyo/core/testing';
import { dateTool, DatePartItems, TimeUnitItems } from '@leyyo/util-date';

const at = (iso: string): Date => new Date(iso);

describe('[1.1] add and subtract', () => {
  test('[1.1.1] every unit, in UTC', () => {
    const base = '2026-01-31T10:20:30.400Z';
    assert.equal(dateTool.add(base, 1, 'year').toISOString(), '2027-01-31T10:20:30.400Z');
    assert.equal(dateTool.add(base, 1, 'quarter').toISOString(), '2026-04-30T10:20:30.400Z');
    assert.equal(dateTool.add(base, 1, 'month').toISOString(), '2026-02-28T10:20:30.400Z');
    assert.equal(dateTool.add(base, 1, 'week').toISOString(), '2026-02-07T10:20:30.400Z');
    assert.equal(dateTool.add(base, 1, 'day').toISOString(), '2026-02-01T10:20:30.400Z');
    assert.equal(dateTool.add(base, 2, 'hour').toISOString(), '2026-01-31T12:20:30.400Z');
    assert.equal(dateTool.add(base, 50, 'minute').toISOString(), '2026-01-31T11:10:30.400Z');
    assert.equal(dateTool.add(base, 30, 'second').toISOString(), '2026-01-31T10:21:00.400Z');
    assert.equal(dateTool.add(base, 600, 'millisecond').toISOString(), '2026-01-31T10:20:31.000Z');
  });

  test('[1.1.2] subtract goes back; inputs may be dates, numbers or texts', () => {
    const date = at('2026-03-31T00:00:00.000Z');
    assert.equal(dateTool.subtract(date, 1, 'month').toISOString(), '2026-02-28T00:00:00.000Z');
    assert.equal(
      dateTool.subtract(date.getTime(), 1, 'day').toISOString(),
      '2026-03-30T00:00:00.000Z',
    );
    assert.notEqual(dateTool.add(date, 0, 'day'), date);
  });
});

describe('[1.2] start and end of a unit', () => {
  const date = '2026-05-14T15:42:17.123Z';

  test('[1.2.1] startOf', () => {
    assert.equal(dateTool.startOf(date, 'year').toISOString(), '2026-01-01T00:00:00.000Z');
    assert.equal(dateTool.startOf(date, 'quarter').toISOString(), '2026-04-01T00:00:00.000Z');
    assert.equal(dateTool.startOf(date, 'month').toISOString(), '2026-05-01T00:00:00.000Z');
    assert.equal(dateTool.startOf(date, 'week').toISOString(), '2026-05-11T00:00:00.000Z');
    assert.equal(dateTool.startOf(date, 'day').toISOString(), '2026-05-14T00:00:00.000Z');
    assert.equal(dateTool.startOf(date, 'hour').toISOString(), '2026-05-14T15:00:00.000Z');
    assert.equal(dateTool.startOf(date, 'minute').toISOString(), '2026-05-14T15:42:00.000Z');
    assert.equal(dateTool.startOf(date, 'second').toISOString(), '2026-05-14T15:42:17.000Z');
    assert.equal(dateTool.startOf(date, 'millisecond').toISOString(), date);
  });

  test('[1.2.2] endOf', () => {
    assert.equal(dateTool.endOf(date, 'year').toISOString(), '2026-12-31T23:59:59.999Z');
    assert.equal(dateTool.endOf(date, 'quarter').toISOString(), '2026-06-30T23:59:59.999Z');
    assert.equal(dateTool.endOf(date, 'week').toISOString(), '2026-05-17T23:59:59.999Z');
    assert.equal(dateTool.endOf(date, 'day').toISOString(), '2026-05-14T23:59:59.999Z');
    assert.equal(dateTool.endOf(date, 'millisecond').toISOString(), date);
  });
});

describe('[1.3] parts', () => {
  test('[1.3.1] every part of a date', () => {
    const date = '2026-05-14T15:42:17.123Z'; // a Thursday
    const parts = Object.fromEntries(DatePartItems.map((p) => [p, dateTool.part(date, p)]));
    assert.deepEqual(parts, {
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

  test('[1.3.2] ISO weeks and Sunday at the edges of a year', () => {
    assert.equal(dateTool.part('2027-01-01T00:00:00Z', 'week'), 53);
    assert.equal(dateTool.part('2026-05-17T00:00:00Z', 'day-of-week'), 7);
  });
});

describe('[1.4] relative times', () => {
  const from = '2026-05-14T15:42:17.123Z';

  test('[1.4.1] resolve with and without an edge', () => {
    assert.equal(
      dateTool.resolve({ amount: -7, unit: 'day' }, from).toISOString(),
      '2026-05-07T15:42:17.123Z',
    );
    assert.equal(
      dateTool.resolve({ amount: 1, unit: 'day', edge: ['start', 'day'] }, from).toISOString(),
      '2026-05-15T00:00:00.000Z',
    );
    assert.equal(
      dateTool.resolve({ amount: 0, unit: 'day', edge: ['end', 'month'] }, from).toISOString(),
      '2026-05-31T23:59:59.999Z',
    );
  });

  test('[1.4.2] isAfter and isBefore', () => {
    const lastWeek = { amount: -7, unit: 'day' } as const;
    assert.equal(dateTool.isAfter('2026-05-10T00:00:00Z', lastWeek, from), true);
    assert.equal(dateTool.isBefore('2026-05-01T00:00:00Z', lastWeek, from), true);
    assert.equal(dateTool.isAfter('2026-05-01T00:00:00Z', lastWeek, from), false);
    assert.equal(dateTool.isBefore(new Date(), { amount: 1, unit: 'minute' }), true);
  });
});

describe('[1.5] developer errors', () => {
  test('[1.5.1] dates that cannot be read', () => {
    assert.equal(
      testTool.codeOf(() => dateTool.add('not a date', 1, 'day')),
      'leyyo.util.date.invalid-date',
    );
    assert.equal(
      testTool.codeOf(() => dateTool.part(null as unknown as Date, 'day')),
      'leyyo.util.date.invalid-date',
    );
  });

  test('[1.5.2] amounts, units and parts', () => {
    assert.equal(
      testTool.codeOf(() => dateTool.add(0, 1.5, 'day')),
      'leyyo.util.date.invalid-amount',
    );
    assert.equal(
      testTool.codeOf(() => dateTool.add(0, 1, 'decade' as 'year')),
      'leyyo.util.date.invalid-unit',
    );
    assert.equal(
      testTool.codeOf(() => dateTool.part(0, 'era' as 'year')),
      'leyyo.util.date.invalid-part',
    );
    assert.equal(TimeUnitItems.length, 9);
  });

  test('[1.5.3] a move past the range of a Date', () => {
    assert.equal(
      testTool.codeOf(() => dateTool.add('2026-01-01T00:00:00Z', 300_000, 'year')),
      'leyyo.util.date.out-of-range',
    );
  });
});

describe('[1.6] time zone of the process', () => {
  test('[1.6.1] ISO texts without an offset are UTC; every part is read in UTC', () => {
    const zone = process.env['TZ'];
    process.env['TZ'] = 'Asia/Kolkata';
    try {
      assert.equal(
        dateTool.add('2026-01-31T10:20:30', 0, 'day').toISOString(),
        '2026-01-31T10:20:30.000Z',
      );
      assert.equal(dateTool.part('2026-01-31 10:20', 'hour'), 10);
      assert.equal(dateTool.part('2026-01-31T10:20:30.400Z', 'second'), 30);
      assert.equal(dateTool.part('2026-01-31T10:20:30.400Z', 'millisecond'), 400);
      // Local mean time of Kolkata was +5:53:28, so the local seconds differ there.
      assert.equal(dateTool.part('1850-01-01T00:00:00Z', 'second'), 0);
    } finally {
      if (zone === undefined) {
        delete process.env['TZ'];
      } else {
        process.env['TZ'] = zone;
      }
    }
  });
});
