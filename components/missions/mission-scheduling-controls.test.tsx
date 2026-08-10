import { fireEvent, render, waitFor } from '@testing-library/react-native';

import {
  MissionSchedulingControls,
  validateMissionScheduleDraft,
} from './mission-scheduling-controls';

jest.mock('@react-native-community/datetimepicker', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text } = require('react-native');
  return function MockDateTimePicker({
    mode,
    onChange,
  }: {
    mode: string;
    onChange: (event: { type: string }, date: Date) => void;
  }) {
    return React.createElement(
      Pressable,
      {
        accessibilityLabel: `mock picker ${mode}`,
        onPress: () => onChange({ type: 'set' }, new Date('2099-01-02T15:30:00.000Z')),
      },
      React.createElement(Text, null, `mock picker ${mode}`),
    );
  };
});

describe('MissionSchedulingControls', () => {
  it('keeps untimed missions simple and disables reminders until a time exists', () => {
    const onDraftChange = jest.fn();
    const screen = render(<MissionSchedulingControls onDraftChange={onDraftChange} />);

    expect(screen.getByText('Sin fecha ni hora')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Programar fecha y hora' }));

    expect(screen.getByText('Añade una hora para activar recordatorios.')).toBeTruthy();
    expect(
      screen.getByRole('radio', { name: '15 min antes' }).props.accessibilityState,
    ).toMatchObject({
      disabled: true,
    });
    expect(onDraftChange).not.toHaveBeenCalled();
  });

  it('lets the user choose a time, enable a reminder, then clear the time', () => {
    const onDraftChange = jest.fn();
    const screen = render(<MissionSchedulingControls onDraftChange={onDraftChange} />);

    fireEvent.press(screen.getByRole('button', { name: 'Programar fecha y hora' }));
    fireEvent.press(screen.getByRole('button', { name: 'Añadir hora' }));
    fireEvent.press(screen.getByLabelText('mock picker time'));

    expect(
      screen.getByRole('radio', { name: '15 min antes' }).props.accessibilityState,
    ).toMatchObject({
      disabled: false,
    });
    fireEvent.press(screen.getByRole('radio', { name: '15 min antes' }));
    expect(onDraftChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ reminderOffsetMinutes: 15, scheduledAt: expect.any(Number) }),
    );

    fireEvent.press(screen.getByRole('button', { name: 'Quitar hora' }));
    expect(screen.getByText('Añade una hora para activar recordatorios.')).toBeTruthy();
    expect(onDraftChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ scheduledAt: undefined, reminderOffsetMinutes: undefined }),
    );
  });

  it('saves an edit only when the schedule is valid', async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    const initialValue = {
      targetDate: new Date('2099-01-02T12:00:00.000Z').getTime(),
      scheduledAt: new Date('2099-01-02T15:30:00.000Z').getTime(),
      reminderOffsetMinutes: 30 as const,
    };
    const screen = render(
      <MissionSchedulingControls initialValue={initialValue} mode="edit" onSave={onSave} />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Guardar programación' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(initialValue));
  });
});

describe('validateMissionScheduleDraft', () => {
  it('rejects a past day and a past time before submission', () => {
    const now = new Date('2026-08-10T12:00:00.000Z').getTime();
    expect(
      validateMissionScheduleDraft(
        { targetDate: new Date('2026-08-09T12:00:00.000Z').getTime() },
        now,
      ),
    ).toBe('Elige hoy o una fecha futura.');
    expect(
      validateMissionScheduleDraft(
        {
          targetDate: new Date('2026-08-10T12:00:00.000Z').getTime(),
          scheduledAt: new Date('2026-08-10T11:59:00.000Z').getTime(),
        },
        now,
      ),
    ).toBe('La hora elegida ya pasó.');
  });
});
