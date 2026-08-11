import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';

import { AppButton, AppText } from '@/components/ui';
import { colors, radius, spacing } from '@/lib/theme';

export type ReminderOffsetMinutes = 0 | 5 | 10 | 15 | 30 | 60;

export type MissionScheduleDraft = {
  targetDate?: number;
  scheduledAt?: number;
  reminderOffsetMinutes?: ReminderOffsetMinutes;
};

type MissionSchedulingControlsProps = {
  disabled?: boolean;
  initialValue?: MissionScheduleDraft;
  value?: MissionScheduleDraft;
  mode?: 'create' | 'edit';
  onDraftChange?: (draft: MissionScheduleDraft) => void;
  onSave?: (draft: MissionScheduleDraft) => Promise<void> | void;
};

const REMINDER_OPTIONS: (ReminderOffsetMinutes | undefined)[] = [undefined, 0, 5, 15, 30, 60];

function localDayTimestamp(timestamp: number) {
  const value = new Date(timestamp);
  return new Date(value.getFullYear(), value.getMonth(), value.getDate(), 12).getTime();
}

function combineDayAndTime(dayTimestamp: number, timeTimestamp: number) {
  const day = new Date(dayTimestamp);
  const time = new Date(timeTimestamp);
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    time.getHours(),
    time.getMinutes(),
    0,
    0,
  ).getTime();
}

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat('es', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(timestamp));
}

function formatTime(timestamp: number) {
  return new Intl.DateTimeFormat('es', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function validateMissionScheduleDraft(draft: MissionScheduleDraft, now = Date.now()) {
  if (
    draft.targetDate !== undefined &&
    localDayTimestamp(draft.targetDate) < localDayTimestamp(now)
  ) {
    return 'Elige hoy o una fecha futura.';
  }
  if (draft.scheduledAt !== undefined) {
    if (draft.targetDate === undefined) return 'Elige una fecha antes de añadir una hora.';
    if (localDayTimestamp(draft.scheduledAt) !== localDayTimestamp(draft.targetDate)) {
      return 'La hora debe pertenecer a la fecha elegida.';
    }
    if (draft.scheduledAt <= now) return 'La hora elegida ya pasó.';
  }
  if (draft.reminderOffsetMinutes !== undefined && draft.scheduledAt === undefined) {
    return 'Añade una hora antes de elegir un recordatorio.';
  }
  return null;
}

export function MissionSchedulingControls({
  disabled = false,
  initialValue = {},
  value,
  mode = 'create',
  onDraftChange,
  onSave,
}: MissionSchedulingControlsProps) {
  const [expanded, setExpanded] = useState(mode === 'edit');
  const [internalDraft, setInternalDraft] = useState<MissionScheduleDraft>(initialValue);
  const draft = value ?? internalDraft;
  const [pickerMode, setPickerMode] = useState<'date' | 'time' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const today = useMemo(() => new Date(), []);

  const updateDraft = (next: MissionScheduleDraft) => {
    setInternalDraft(next);
    setError(null);
    onDraftChange?.(next);
  };

  const selectedDate = draft.targetDate ?? today.getTime();
  const selectedTime = draft.scheduledAt ?? selectedDate;
  const summary = draft.scheduledAt
    ? `${formatDate(draft.targetDate ?? draft.scheduledAt)} · ${formatTime(draft.scheduledAt)}`
    : draft.targetDate
      ? `${formatDate(draft.targetDate)} · sin hora`
      : 'Sin fecha ni hora';

  const handlePickerChange = (event: DateTimePickerEvent, value?: Date) => {
    setPickerMode(null);
    if (event.type !== 'set' || !value) return;
    if (pickerMode === 'date') {
      const targetDate = localDayTimestamp(value.getTime());
      updateDraft({
        ...draft,
        targetDate,
        scheduledAt:
          draft.scheduledAt === undefined
            ? undefined
            : combineDayAndTime(targetDate, draft.scheduledAt),
      });
    } else {
      const targetDate = draft.targetDate ?? localDayTimestamp(value.getTime());
      updateDraft({
        ...draft,
        targetDate,
        scheduledAt: combineDayAndTime(targetDate, value.getTime()),
      });
    }
  };

  const handleSave = async (_event?: GestureResponderEvent) => {
    const nextError = validateMissionScheduleDraft(draft);
    if (nextError) {
      setError(nextError);
      return;
    }
    if (!onSave) return;
    setSaving(true);
    try {
      await onSave(draft);
    } catch {
      // The parent owns the backend error copy; keep the controls open for retry.
    } finally {
      setSaving(false);
    }
  };

  return (
    <View accessibilityLabel="Programación de misión" style={styles.container}>
      <Pressable
        accessibilityLabel={expanded ? 'Ocultar programación' : 'Programar fecha y hora'}
        accessibilityRole="button"
        accessibilityState={{ disabled, expanded }}
        disabled={disabled}
        onPress={() => setExpanded((value) => !value)}
        style={({ pressed }) => [styles.disclosure, pressed && styles.pressed]}
      >
        <View style={styles.disclosureIcon}>
          <AppText tone="sky" variant="numeric">
            ◷
          </AppText>
        </View>
        <View style={styles.disclosureCopy}>
          <AppText variant="bodyStrong">Programar misión</AppText>
          <AppText numberOfLines={1} tone="muted" variant="caption">
            {expanded ? 'Fecha, hora y recordatorio opcionales' : summary}
          </AppText>
        </View>
        <AppText tone="sky" variant="bodyStrong">
          {expanded ? '−' : '+'}
        </AppText>
      </Pressable>

      {expanded ? (
        <View style={styles.editor}>
          <View style={styles.row}>
            <AppText style={styles.rowLabel} tone="muted" variant="caption">
              Fecha
            </AppText>
            <AppButton
              accessibilityLabel={`Fecha: ${formatDate(selectedDate)}`}
              disabled={disabled}
              label={formatDate(selectedDate)}
              onPress={() => setPickerMode('date')}
              size="compact"
              style={styles.valueButton}
              variant="secondary"
            />
          </View>

          <View style={styles.row}>
            <AppText style={styles.rowLabel} tone="muted" variant="caption">
              Hora
            </AppText>
            <AppButton
              accessibilityLabel={
                draft.scheduledAt ? `Hora: ${formatTime(draft.scheduledAt)}` : 'Añadir hora'
              }
              disabled={disabled}
              label={draft.scheduledAt ? formatTime(draft.scheduledAt) : 'Añadir hora'}
              onPress={() => setPickerMode('time')}
              size="compact"
              style={styles.valueButton}
              variant={draft.scheduledAt ? 'secondary' : 'ghost'}
            />
            {draft.scheduledAt ? (
              <Pressable
                accessibilityLabel="Quitar hora"
                accessibilityRole="button"
                accessibilityState={{ disabled }}
                disabled={disabled}
                hitSlop={8}
                onPress={() =>
                  updateDraft({
                    ...draft,
                    scheduledAt: undefined,
                    reminderOffsetMinutes: undefined,
                  })
                }
                style={styles.clearButton}
              >
                <AppText tone="coral" variant="caption">
                  Quitar
                </AppText>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.reminderBlock}>
            <AppText tone="muted" variant="caption">
              Recordatorio
            </AppText>
            <View style={styles.reminderOptions}>
              {REMINDER_OPTIONS.map((offset) => {
                const selected = draft.reminderOffsetMinutes === offset;
                const label =
                  offset === undefined
                    ? 'Sin aviso'
                    : offset === 0
                      ? 'Al empezar'
                      : `${offset} min antes`;
                return (
                  <Pressable
                    accessibilityLabel={label}
                    accessibilityRole="radio"
                    accessibilityState={{ disabled: !draft.scheduledAt || disabled, selected }}
                    disabled={!draft.scheduledAt || disabled}
                    key={offset ?? 'none'}
                    onPress={() => updateDraft({ ...draft, reminderOffsetMinutes: offset })}
                    style={[styles.reminderOption, selected && styles.reminderSelected]}
                  >
                    <AppText numberOfLines={1} tone={selected ? 'sky' : 'muted'} variant="caption">
                      {label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
            {!draft.scheduledAt ? (
              <AppText tone="subtle" variant="caption">
                Añade una hora para activar recordatorios.
              </AppText>
            ) : null}
          </View>

          {pickerMode ? (
            <DateTimePicker
              display="default"
              minimumDate={pickerMode === 'date' ? today : undefined}
              mode={pickerMode}
              value={new Date(pickerMode === 'date' ? selectedDate : selectedTime)}
              onChange={handlePickerChange}
            />
          ) : null}

          {error ? (
            <AppText accessibilityLiveRegion="assertive" tone="coral" variant="caption">
              {error}
            </AppText>
          ) : null}

          {mode === 'edit' ? (
            <AppButton
              disabled={disabled}
              label="Guardar programación"
              loading={saving}
              onPress={handleSave}
              size="compact"
              variant="primary"
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  disclosure: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: '#CFE5FF',
  },
  disclosureIcon: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
    backgroundColor: colors.white,
  },
  disclosureCopy: {
    flex: 1,
    gap: 2,
  },
  pressed: {
    opacity: 0.8,
  },
  editor: {
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowLabel: {
    width: 58,
  },
  valueButton: {
    flex: 1,
  },
  clearButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  reminderBlock: {
    gap: spacing.xs,
  },
  reminderOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  reminderOption: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radius.round,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reminderSelected: {
    backgroundColor: colors.skySoft,
    borderColor: colors.sky,
  },
});
