import {
  getLocalClock,
  getLocalDayRange,
  getLocalTimestampForDay,
  getNextLocalDayStart,
  getUsagePeriodEnd,
  getUsagePeriodStart,
  isValidTimezone,
} from './timeWindows';

describe('getLocalClock', () => {
  it('returns a stable local day key and weekday', () => {
    const clock = getLocalClock(Date.parse('2026-08-09T20:15:00.000Z'), 'UTC');
    expect(clock).toMatchObject({
      dayKey: '2026-08-09',
      hour: 20,
      minute: 15,
      weekday: 0,
    });
  });
});

describe('getUsagePeriodStart', () => {
  it.each([
    ['day', '2026-08-01T00:00:00.000Z'],
    ['week', '2026-07-27T00:00:00.000Z'],
    ['month', '2026-08-01T00:00:00.000Z'],
  ] as const)('finds the UTC %s boundary', (period, expected) => {
    const timestamp = Date.parse('2026-08-01T17:45:12.000Z');
    expect(new Date(getUsagePeriodStart(timestamp, period, 'UTC')).toISOString()).toBe(expected);
  });

  it('uses the user calendar rather than the UTC calendar', () => {
    const timestamp = Date.parse('2026-08-01T02:30:00.000Z');

    expect(
      new Date(getUsagePeriodStart(timestamp, 'day', 'America/Tegucigalpa')).toISOString(),
    ).toBe('2026-07-31T06:00:00.000Z');
    expect(
      new Date(getUsagePeriodStart(timestamp, 'month', 'America/Tegucigalpa')).toISOString(),
    ).toBe('2026-07-01T06:00:00.000Z');
  });

  it('handles month and year rollover when finding Monday', () => {
    const timestamp = Date.parse('2027-01-01T12:00:00.000Z');
    expect(new Date(getUsagePeriodStart(timestamp, 'week', 'UTC')).toISOString()).toBe(
      '2026-12-28T00:00:00.000Z',
    );
  });

  it('accounts for daylight-saving offsets at the requested boundary', () => {
    const summer = Date.parse('2026-07-15T16:00:00.000Z');
    const winter = Date.parse('2026-01-15T16:00:00.000Z');

    expect(new Date(getUsagePeriodStart(summer, 'day', 'America/New_York')).toISOString()).toBe(
      '2026-07-15T04:00:00.000Z',
    );
    expect(new Date(getUsagePeriodStart(winter, 'day', 'America/New_York')).toISOString()).toBe(
      '2026-01-15T05:00:00.000Z',
    );
  });

  it('surfaces invalid IANA timezones', () => {
    expect(() => getUsagePeriodStart(Date.now(), 'day', 'Not/A_Timezone')).toThrow();
  });
});

describe('isValidTimezone', () => {
  it('accepts real IANA zones', () => {
    expect(isValidTimezone('UTC')).toBe(true);
    expect(isValidTimezone('America/Tegucigalpa')).toBe(true);
  });

  it('rejects a zone Intl cannot resolve, without throwing', () => {
    expect(isValidTimezone('Not/A_Timezone')).toBe(false);
  });
});

describe('local day boundaries', () => {
  it('uses a 23-hour UTC interval across spring DST', () => {
    const timezone = 'America/New_York';
    const beforeDst = Date.parse('2026-03-08T12:00:00.000Z');
    const start = getUsagePeriodStart(beforeDst, 'day', timezone);
    const end = getNextLocalDayStart(start, timezone);

    expect(new Date(start).toISOString()).toBe('2026-03-08T05:00:00.000Z');
    expect(new Date(end).toISOString()).toBe('2026-03-09T04:00:00.000Z');
    expect(end - start).toBe(23 * 60 * 60 * 1000);
  });

  it('uses a 25-hour UTC interval across autumn DST', () => {
    const timezone = 'America/New_York';
    const afterDst = Date.parse('2026-11-01T12:00:00.000Z');
    const { start, end } = getLocalDayRange(afterDst, timezone);

    expect(new Date(start).toISOString()).toBe('2026-11-01T04:00:00.000Z');
    expect(new Date(end).toISOString()).toBe('2026-11-02T05:00:00.000Z');
    expect(end - start).toBe(25 * 60 * 60 * 1000);
  });

  it('preserves the local clock when moving a scheduled mission across DST', () => {
    const timezone = 'America/New_York';
    const source = Date.parse('2026-03-07T15:30:00.000Z');
    const targetDay = Date.parse('2026-03-08T12:00:00.000Z');

    expect(new Date(getLocalTimestampForDay(targetDay, source, timezone)).toISOString()).toBe(
      '2026-03-08T14:30:00.000Z',
    );
  });
});

describe('getUsagePeriodEnd', () => {
  it.each([
    ['day', '2026-08-02T00:00:00.000Z'],
    ['week', '2026-08-03T00:00:00.000Z'],
    ['month', '2026-09-01T00:00:00.000Z'],
  ] as const)('finds the UTC %s boundary after the current period', (period, expected) => {
    const timestamp = Date.parse('2026-08-01T17:45:12.000Z');
    expect(new Date(getUsagePeriodEnd(timestamp, period, 'UTC')).toISOString()).toBe(expected);
  });

  it('rolls a week over a month and year boundary', () => {
    const timestamp = Date.parse('2026-12-30T12:00:00.000Z');
    expect(new Date(getUsagePeriodEnd(timestamp, 'week', 'UTC')).toISOString()).toBe(
      '2027-01-04T00:00:00.000Z',
    );
  });

  it('rolls a month over a year boundary', () => {
    const timestamp = Date.parse('2026-12-15T12:00:00.000Z');
    expect(new Date(getUsagePeriodEnd(timestamp, 'month', 'UTC')).toISOString()).toBe(
      '2027-01-01T00:00:00.000Z',
    );
  });

  it('uses the user calendar rather than the UTC calendar', () => {
    const timestamp = Date.parse('2026-08-01T02:30:00.000Z');

    expect(
      new Date(getUsagePeriodEnd(timestamp, 'month', 'America/Tegucigalpa')).toISOString(),
    ).toBe('2026-08-01T06:00:00.000Z');
  });
});
