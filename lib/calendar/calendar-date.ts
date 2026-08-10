const DAY_MS = 24 * 60 * 60 * 1000;

/** Calendar math intentionally uses local date parts, never UTC date strings. */
export function startOfLocalDay(value: Date | number) {
  const date = value instanceof Date ? value : new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
}

export function startOfLocalMonth(value: Date | number) {
  const date = value instanceof Date ? value : new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), 1, 12);
}

export function addLocalDays(value: Date | number, days: number) {
  const date = value instanceof Date ? value : new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
}

export function addLocalMonths(value: Date | number, months: number) {
  const date = value instanceof Date ? value : new Date(value);
  return new Date(date.getFullYear(), date.getMonth() + months, 1, 12);
}

/** Monday-first grid; six weeks keeps month transitions stable and bounded. */
export function calendarGridStart(month: Date | number) {
  const first = startOfLocalMonth(month);
  const daysSinceMonday = (first.getDay() + 6) % 7;
  return addLocalDays(first, -daysSinceMonday);
}

export function calendarGridEnd(month: Date | number) {
  return addLocalDays(calendarGridStart(month), 42);
}

export function localDateKey(value: Date | number) {
  const date = value instanceof Date ? value : new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

export function timestampForLocalDay(value: Date | number) {
  return startOfLocalDay(value).getTime();
}

export function isSameLocalDay(left: Date | number, right: Date | number) {
  return localDateKey(left) === localDateKey(right);
}

export function formatMonth(value: Date | number) {
  return new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' }).format(
    value instanceof Date ? value : new Date(value),
  );
}

export function formatLongDate(value: Date | number) {
  return new Intl.DateTimeFormat('es', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(value instanceof Date ? value : new Date(value));
}

export function formatShortDay(value: Date | number) {
  return new Intl.DateTimeFormat('es', { day: 'numeric' }).format(
    value instanceof Date ? value : new Date(value),
  );
}

export function formatMissionTime(timestamp: number) {
  return new Intl.DateTimeFormat('es', { hour: 'numeric', minute: '2-digit' }).format(
    new Date(timestamp),
  );
}

export function formatMissionDate(timestamp: number) {
  return new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' }).format(
    new Date(timestamp),
  );
}

export function localDayDifference(left: Date | number, right: Date | number) {
  return Math.round((timestampForLocalDay(left) - timestampForLocalDay(right)) / DAY_MS);
}
