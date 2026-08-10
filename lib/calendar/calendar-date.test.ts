import {
  addLocalDays,
  calendarGridEnd,
  calendarGridStart,
  localDateKey,
  startOfLocalMonth,
} from './calendar-date';

describe('calendar date helpers', () => {
  it('builds a Monday-first six-week grid without UTC date drift', () => {
    const month = new Date(2026, 1, 15, 12);
    const start = calendarGridStart(month);
    const end = calendarGridEnd(month);

    expect(start.getDay()).toBe(1);
    expect(end.getTime() - start.getTime()).toBe(42 * 24 * 60 * 60 * 1000);
    expect(localDateKey(start)).toBe('2026-01-26');
    expect(localDateKey(end)).toBe('2026-03-09');
  });

  it('keeps selected dates on local calendar days when crossing month boundaries', () => {
    const january = startOfLocalMonth(new Date(2026, 0, 1, 12));
    const nextDay = addLocalDays(january, 31);

    expect(localDateKey(january)).toBe('2026-01-01');
    expect(localDateKey(nextDay)).toBe('2026-02-01');
  });
});
