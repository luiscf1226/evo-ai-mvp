import { parseTodoNaturalTime } from './natural-time';

describe('parseTodoNaturalTime', () => {
  const now = new Date(2026, 7, 11, 10, 0, 0).getTime();

  it.each([
    ['Llamar a mamá a las 5 p.m.', 17, 0],
    ['Llamar a mamá a las 5 p. m.', 17, 0],
    ['Llamar a mamá a las 12 a.m.', 0, 0],
    ['Llamar a mamá a las 12:15 p.m.', 12, 15],
    ['Llamar a mamá a las 5 de la tarde', 17, 0],
    ['Enviar informe a las 17:45', 17, 45],
  ])('extracts %s', (input, hour, minute) => {
    const result = parseTodoNaturalTime(input, now);
    expect(result).toMatchObject({ title: expect.any(String), reminderOffsetMinutes: 0 });
    expect(new Date(result!.scheduledAt).getHours()).toBe(hour);
    expect(new Date(result!.scheduledAt).getMinutes()).toBe(minute);
  });

  it('understands dictated Spanish and English day words', () => {
    const spanish = parseTodoNaturalTime('Comprar agua mañana a las 11 a. m.', now);
    const english = parseTodoNaturalTime('Call Alex tomorrow at 7:30 pm', now);

    expect(spanish?.title).toBe('Comprar agua');
    expect(new Date(spanish!.scheduledAt).getDate()).toBe(12);
    expect(english?.title).toBe('Call Alex');
    expect(new Date(english!.scheduledAt).getDate()).toBe(12);
  });

  it('rolls an unqualified past time to tomorrow', () => {
    const result = parseTodoNaturalTime('Preparar café a las 8 a.m.', now);
    expect(new Date(result!.scheduledAt).getDate()).toBe(12);
  });

  it('keeps an explicitly past time today so validation can ask for a correction', () => {
    const result = parseTodoNaturalTime('Preparar café hoy a las 8 a.m.', now);
    expect(new Date(result!.scheduledAt).getDate()).toBe(11);
    expect(result!.scheduledAt).toBeLessThan(now);
  });

  it.each(['Comprar 5 manzanas', 'Leer capítulo 5', 'Correr por la tarde', 'Reunión 17'])(
    'ignores ambiguous text: %s',
    (input) => expect(parseTodoNaturalTime(input, now)).toBeNull(),
  );
});
