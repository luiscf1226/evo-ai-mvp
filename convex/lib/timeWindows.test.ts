import { getUsagePeriodStart } from './timeWindows';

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
