export type UsagePeriod = 'day' | 'week' | 'month';

type DateParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

export type LocalClock = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** 0 = Sunday … 6 = Saturday in the user's timezone. */
  weekday: number;
  dayKey: string;
};

const formatters = new Map<string, Intl.DateTimeFormat>();
const timezoneValidity = new Map<string, boolean>();

/**
 * Whether `Intl` can resolve `value` as an IANA zone. Callers that persist a
 * device-reported or user-submitted timezone should check this before
 * writing it, since every date calculation here throws on an invalid zone by
 * design (see `getUsagePeriodStart`'s "surfaces invalid IANA timezones"
 * test) rather than silently bucketing missions into the wrong day.
 */
export function isValidTimezone(value: string): boolean {
  const cached = timezoneValidity.get(value);
  if (cached !== undefined) return cached;

  let valid = true;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: value });
  } catch {
    valid = false;
  }
  timezoneValidity.set(value, valid);
  return valid;
}

function getFormatter(timezone: string) {
  const cached = formatters.get(timezone);
  if (cached) return cached;

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  formatters.set(timezone, formatter);
  return formatter;
}

function getZonedParts(timestamp: number, timezone: string): DateParts {
  const parts = getFormatter(timezone).formatToParts(new Date(timestamp));
  const values = Object.fromEntries(
    parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]),
  );

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second),
  };
}

function getTimezoneOffset(timestamp: number, timezone: string) {
  const parts = getZonedParts(timestamp, timezone);
  const roundedTimestamp = Math.floor(timestamp / 1000) * 1000;
  return (
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) -
    roundedTimestamp
  );
}

function localMidnightToUtc(year: number, month: number, day: number, timezone: string) {
  return localDateTimeToUtc(year, month, day, 0, 0, 0, timezone);
}

function localDateTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timezone: string,
) {
  const localAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  const firstGuess = localAsUtc - getTimezoneOffset(localAsUtc, timezone);
  return localAsUtc - getTimezoneOffset(firstGuess, timezone);
}

/** Local calendar/clock parts for reminder windows and delivery day keys. */
export function getLocalClock(timestamp: number, timezone: string): LocalClock {
  const parts = getZonedParts(timestamp, timezone);
  const dayKey = `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
  const weekday = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
  return { ...parts, weekday, dayKey };
}

/** Returns the UTC timestamp for the user's local calendar boundary. Weeks start Monday. */
export function getUsagePeriodStart(timestamp: number, period: UsagePeriod, timezone: string) {
  const current = getZonedParts(timestamp, timezone);
  let year = current.year;
  let month = current.month;
  let day = current.day;

  if (period === 'month') {
    day = 1;
  } else if (period === 'week') {
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    const daysSinceMonday = (weekday + 6) % 7;
    const monday = new Date(Date.UTC(year, month - 1, day - daysSinceMonday));
    year = monday.getUTCFullYear();
    month = monday.getUTCMonth() + 1;
    day = monday.getUTCDate();
  }

  return localMidnightToUtc(year, month, day, timezone);
}

/** Returns the UTC timestamp for the start of the period *after* the one containing `timestamp`. */
export function getUsagePeriodEnd(timestamp: number, period: UsagePeriod, timezone: string) {
  const start = getUsagePeriodStart(timestamp, period, timezone);
  const { year, month, day } = getZonedParts(start, timezone);

  const next =
    period === 'day'
      ? new Date(Date.UTC(year, month - 1, day + 1))
      : period === 'week'
        ? new Date(Date.UTC(year, month - 1, day + 7))
        : new Date(Date.UTC(year, month - 1 + 1, 1));

  return localMidnightToUtc(
    next.getUTCFullYear(),
    next.getUTCMonth() + 1,
    next.getUTCDate(),
    timezone,
  );
}

/** Returns the user's next local midnight without assuming every day is 24 hours. */
export function getNextLocalDayStart(timestamp: number, timezone: string) {
  return getUsagePeriodEnd(timestamp, 'day', timezone);
}

/** Returns the half-open UTC range for the local calendar day containing `timestamp`. */
export function getLocalDayRange(timestamp: number, timezone: string) {
  const start = getUsagePeriodStart(timestamp, 'day', timezone);
  return { start, end: getNextLocalDayStart(start, timezone) };
}

/** Moves an exact instant to the same local clock time on another local calendar day. */
export function getLocalTimestampForDay(
  targetDayStart: number,
  sourceTimestamp: number,
  timezone: string,
) {
  const targetDay = getLocalClock(targetDayStart, timezone);
  const sourceClock = getLocalClock(sourceTimestamp, timezone);
  return localDateTimeToUtc(
    targetDay.year,
    targetDay.month,
    targetDay.day,
    sourceClock.hour,
    sourceClock.minute,
    sourceClock.second,
    timezone,
  );
}
