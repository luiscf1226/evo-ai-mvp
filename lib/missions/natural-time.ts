export type ParsedTodoTime = {
  title: string;
  targetDate: number;
  scheduledAt: number;
  reminderOffsetMinutes: 0;
};

const DATE_TOKEN = '(hoy|ma(?:ñ|n)ana|today|tomorrow)';
const CONNECTOR = '(?:(?:a|para)\\s+las?|at)';
const MERIDIEM =
  '(a\\s*\\.?\\s*m\\.?|p\\s*\\.?\\s*m\\.?|de\\s+la\\s+ma(?:ñ|n)ana|de\\s+la\\s+tarde|de\\s+la\\s+noche)';

const twelveHourSuffix = new RegExp(
  `\\s+(?:${DATE_TOKEN}\\s+)?(?:${CONNECTOR}\\s+)?(0?[1-9]|1[0-2])(?:[:.]([0-5]\\d))?\\s*${MERIDIEM}\\s*[.!?]?\\s*$`,
  'i',
);
const twentyFourHourSuffix = new RegExp(
  `\\s+(?:${DATE_TOKEN}\\s+)?${CONNECTOR}\\s+([01]?\\d|2[0-3])[:.]([0-5]\\d)\\s*(?:h(?:oras?)?)?\\s*[.!?]?\\s*$`,
  'i',
);

function localDayAtNoon(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate(), 12, 0, 0, 0).getTime();
}

function cleanTitle(value: string) {
  return value
    .slice(0, value.length)
    .replace(/[\s,;:\-–—]+$/u, '')
    .trim();
}

/**
 * Extracts an unambiguous time suffix from a typed or dictated to-do.
 *
 * Examples: "Llamar a mamá a las 5 p. m.", "Gym tomorrow at 7:30 am",
 * and "Enviar informe a las 17:45". Bare numbers are intentionally ignored.
 */
export function parseTodoNaturalTime(value: string, now = Date.now()): ParsedTodoTime | null {
  const input = value.trim();
  const twelveHourMatch = twelveHourSuffix.exec(input);
  const twentyFourHourMatch = twelveHourMatch ? null : twentyFourHourSuffix.exec(input);
  const match = twelveHourMatch ?? twentyFourHourMatch;
  if (!match || match.index <= 0) return null;

  const dateToken = (match[1] ?? '')
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  let hour = Number(match[2]);
  const minute = Number(match[3] ?? 0);

  if (twelveHourMatch) {
    const meridiem = (match[4] ?? '').toLocaleLowerCase('es').replace(/[.\s]/g, '');
    const isPm = meridiem === 'pm' || meridiem.includes('tarde') || meridiem.includes('noche');
    if (hour === 12) hour = 0;
    if (isPm) hour += 12;
  }

  const explicitToday = dateToken === 'hoy' || dateToken === 'today';
  const explicitTomorrow = dateToken === 'manana' || dateToken === 'tomorrow';
  let dayOffset = explicitTomorrow ? 1 : 0;
  let scheduled = new Date(now);
  scheduled = new Date(
    scheduled.getFullYear(),
    scheduled.getMonth(),
    scheduled.getDate() + dayOffset,
    hour,
    minute,
    0,
    0,
  );

  if (!explicitToday && !explicitTomorrow && scheduled.getTime() <= now) {
    dayOffset = 1;
    scheduled = new Date(
      scheduled.getFullYear(),
      scheduled.getMonth(),
      scheduled.getDate() + 1,
      hour,
      minute,
      0,
      0,
    );
  }

  const title = cleanTitle(input.slice(0, match.index));
  if (title.length < 3) return null;

  return {
    title,
    targetDate: localDayAtNoon(scheduled),
    scheduledAt: scheduled.getTime(),
    reminderOffsetMinutes: 0,
  };
}
