import { useMemo, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { useLocalSearchParams } from 'expo-router';
import type { Id } from '@/convex/_generated/dataModel';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ScreenErrorBoundary } from '@/components/system/screen-error-boundary';
import { DeviceCalendarSyncCard } from '@/components/calendar/device-calendar-sync-card';
import { MissionSchedulingControls, type MissionScheduleDraft } from '@/components/missions';
import { AppButton, AppIcon, AppScreen, AppText, GlassCard } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import {
  addLocalDays,
  addLocalMonths,
  calendarGridEnd,
  calendarGridStart,
  formatLongDate,
  formatMissionDate,
  formatMissionTime,
  formatMonth,
  formatShortDay,
  isSameLocalDay,
  localDateKey,
  startOfLocalMonth,
  timestampForLocalDay,
} from '@/lib/calendar/calendar-date';
import { colors, radius, spacing } from '@/lib/theme';

type CalendarMission = {
  _id: Id<'missions'>;
  title: string;
  description: string;
  date: number;
  scheduledAt?: number;
  reminderOffsetMinutes?: 0 | 5 | 10 | 15 | 30 | 60;
  estimatedMinutes: number;
  xpReward: number;
  coinReward: number;
  status: 'active_today' | 'pending' | 'postponed' | 'completed' | 'archived';
};

type CalendarAction = 'complete' | 'move' | 'archive' | 'schedule';

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function missionTimeLabel(mission: CalendarMission) {
  return mission.scheduledAt === undefined
    ? 'Todo el día · cualquier hora'
    : `${formatMissionTime(mission.scheduledAt)} · ${mission.estimatedMinutes} min`;
}

function missionStatusLabel(status: CalendarMission['status']) {
  if (status === 'completed') return 'completada';
  if (status === 'postponed') return 'pospuesta';
  return 'pendiente';
}

function CalendarMissionRow({
  mission,
  onPress,
  onToggleComplete,
  selected,
}: {
  mission: CalendarMission;
  onPress: () => void;
  onToggleComplete: () => void;
  selected: boolean;
}) {
  const completed = mission.status === 'completed';
  const timeLabel = missionTimeLabel(mission);
  return (
    <Pressable
      accessibilityLabel={`${mission.title}. ${timeLabel}. ${missionStatusLabel(mission.status)}`}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.missionRow,
        selected && styles.missionRowSelected,
        pressed && styles.pressed,
      ]}
    >
      <Pressable
        accessibilityLabel={`${completed ? 'Completada' : 'Completar'} ${mission.title}`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: completed, disabled: completed }}
        disabled={completed}
        hitSlop={8}
        onPress={onToggleComplete}
        style={[styles.checkbox, completed && styles.checkboxCompleted]}
      >
        {completed ? (
          <AppText tone="inverse" variant="caption">
            ✓
          </AppText>
        ) : null}
      </Pressable>
      <View style={styles.missionCopy}>
        <AppText numberOfLines={2} style={completed && styles.completedTitle} variant="bodyStrong">
          {mission.title}
        </AppText>
        <AppText tone="muted" variant="caption">
          {timeLabel} · {mission.xpReward} XP
        </AppText>
      </View>
      <AppText tone={completed ? 'mint' : 'subtle'} variant="caption">
        {completed ? 'Listo' : 'Ver'}
      </AppText>
    </Pressable>
  );
}

function CalendarContent() {
  const params = useLocalSearchParams<{ date?: string; missionId?: string }>();
  const today = useMemo(() => timestampForLocalDay(new Date()), []);
  const notificationDate =
    typeof params.date === 'string' && Number.isFinite(Number(params.date))
      ? timestampForLocalDay(Number(params.date))
      : today;
  const [month, setMonth] = useState(() => startOfLocalMonth(notificationDate));
  const [selectedDay, setSelectedDay] = useState(notificationDate);
  const [selectedMissionId, setSelectedMissionId] = useState<Id<'missions'> | null>(() =>
    typeof params.missionId === 'string' ? (params.missionId as Id<'missions'>) : null,
  );
  const [pendingAction, setPendingAction] = useState<CalendarAction | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [addingTodo, setAddingTodo] = useState(false);

  const range = useMemo(
    () => ({
      startDate: timestampForLocalDay(calendarGridStart(month)),
      endDate: timestampForLocalDay(calendarGridEnd(month)),
    }),
    [month],
  );
  const missions = useQuery(api.missions.getMissionsInRange, range) as
    CalendarMission[] | undefined;
  const completeMission = useMutation(api.missions.completeMission);
  const moveMission = useMutation(api.missions.moveMission);
  const deleteMission = useMutation(api.missions.deleteMission);
  const setMissionSchedule = useMutation(api.missions.setMissionSchedule);
  const createQuickTodo = useMutation(api.missions.createQuickTodo);

  const gridDays = useMemo(
    () => Array.from({ length: 42 }, (_, index) => addLocalDays(calendarGridStart(month), index)),
    [month],
  );
  const missionsByDay = useMemo(() => {
    const grouped = new Map<string, CalendarMission[]>();
    for (const mission of missions ?? []) {
      const key = localDateKey(mission.date);
      const current = grouped.get(key) ?? [];
      current.push(mission);
      grouped.set(key, current);
    }
    return grouped;
  }, [missions]);
  const selectedMissions = missionsByDay.get(localDateKey(selectedDay)) ?? [];
  const selectedMission = selectedMissions.find((mission) => mission._id === selectedMissionId);
  const dayIsComplete =
    selectedMissions.length > 0 &&
    selectedMissions.every((mission) => mission.status === 'completed');

  const changeMonth = (delta: number) => {
    const nextMonth = addLocalMonths(month, delta);
    setMonth(nextMonth);
    setSelectedDay(timestampForLocalDay(nextMonth));
    setSelectedMissionId(null);
    setFeedback(null);
    setError(null);
  };

  const addTodo = async () => {
    const title = draftTitle.trim();
    if (title.length < 3 || addingTodo) return;
    setAddingTodo(true);
    setError(null);
    try {
      await createQuickTodo({ title, targetDate: selectedDay });
      setDraftTitle('');
      setAddOpen(false);
      setFeedback('Tarea añadida a este día.');
    } catch {
      setError('No pudimos añadir la tarea. Revisa el texto e inténtalo de nuevo.');
    } finally {
      setAddingTodo(false);
    }
  };

  const runAction = async (action: CalendarAction, missionOverride?: CalendarMission) => {
    const mission = missionOverride ?? selectedMission;
    if (!mission || pendingAction) return;
    setPendingAction(action);
    setFeedback(null);
    setError(null);
    try {
      if (action === 'complete') {
        const result = await completeMission({ missionId: mission._id });
        setFeedback(
          result.alreadyCompleted
            ? 'Esta misión ya estaba completada.'
            : `¡Listo! Ganaste +${result.xpAwarded} XP y +${result.coinsAwarded} coins.`,
        );
      } else if (action === 'move') {
        await moveMission({
          missionId: mission._id,
          targetDate: timestampForLocalDay(addLocalDays(selectedDay, 1)),
        });
        setFeedback('Misión movida al día siguiente.');
      } else {
        await deleteMission({ missionId: mission._id });
        setSelectedMissionId(null);
        setFeedback('Misión archivada.');
      }
    } catch {
      setError('No pudimos actualizar la misión. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setPendingAction(null);
    }
  };

  if (missions === undefined) {
    return (
      <AppScreen accessibilityLabel="Calendario cargando" tone="lavender">
        <View style={styles.loading}>
          <AppText tone="lavender" variant="overline">
            TU RITMO
          </AppText>
          <AppText variant="h1">Calendario</AppText>
          <AppText tone="muted">Evo está reuniendo tus próximos pasos…</AppText>
        </View>
      </AppScreen>
    );
  }

  return (
    <AppScreen contentContainerStyle={styles.screen} scroll tone="lavender">
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <AppText tone="lavender" variant="overline">
            TU RITMO CON EVO
          </AppText>
          <AppText variant="h1">Calendario</AppText>
          <AppText tone="muted">Mira tus misiones por día y elige el siguiente paso.</AppText>
        </View>
        <View accessibilityLabel="Mes visible" style={styles.monthBadge}>
          <AppText align="center" tone="lavender" variant="numeric">
            {month.getMonth() + 1}
          </AppText>
        </View>
      </View>

      {addOpen ? (
        <GlassCard accessibilityLabel="Añadir tarea al calendario" style={styles.addCard}>
          <AppText variant="h3">Añadir tarea</AppText>
          <AppText tone="muted" variant="caption">
            Se guardará en {formatLongDate(selectedDay)}.
          </AppText>
          <TextInput
            accessibilityLabel="Título de la nueva tarea"
            autoFocus
            maxLength={90}
            onChangeText={setDraftTitle}
            onSubmitEditing={() => void addTodo()}
            placeholder="¿Qué quieres hacer?"
            placeholderTextColor={colors.textMuted}
            returnKeyType="done"
            style={styles.addInput}
            value={draftTitle}
          />
          <View style={styles.addActions}>
            <AppButton
              label="Cancelar"
              onPress={() => setAddOpen(false)}
              size="compact"
              variant="ghost"
            />
            <AppButton
              disabled={draftTitle.trim().length < 3}
              label="Añadir tarea"
              loading={addingTodo}
              onPress={() => void addTodo()}
              size="compact"
            />
          </View>
        </GlassCard>
      ) : (
        <AppButton
          fullWidth
          iconLeft={<AppIcon color={colors.navy} name="plus" size={20} />}
          label="Añadir tarea"
          onPress={() => setAddOpen(true)}
        />
      )}

      <GlassCard accessibilityLabel="Navegador mensual" style={styles.calendarCard}>
        <View style={styles.monthHeader}>
          <AppButton
            accessibilityLabel="Mes anterior"
            label="‹"
            onPress={() => changeMonth(-1)}
            size="compact"
            variant="ghost"
          />
          <AppText align="center" style={styles.monthTitle} variant="h3">
            {capitalize(formatMonth(month))}
          </AppText>
          <AppButton
            accessibilityLabel="Mes siguiente"
            label="›"
            onPress={() => changeMonth(1)}
            size="compact"
            variant="ghost"
          />
        </View>
        <View accessibilityLabel="Días de la semana" style={styles.weekdayRow}>
          {WEEKDAYS.map((day) => (
            <AppText align="center" key={day} style={styles.weekday} tone="muted" variant="caption">
              {day}
            </AppText>
          ))}
        </View>
        <View accessibilityLabel="Días del mes" style={styles.grid}>
          {gridDays.map((day) => {
            const key = localDateKey(day);
            const dayMissions = missionsByDay.get(key) ?? [];
            const selected = isSameLocalDay(day, selectedDay);
            const inMonth = day.getMonth() === month.getMonth();
            const label = `${formatLongDate(day)}${dayMissions.length ? `, ${dayMissions.length} misiones` : ''}`;
            return (
              <Pressable
                accessibilityLabel={label}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                key={key}
                onPress={() => {
                  setSelectedDay(timestampForLocalDay(day));
                  setSelectedMissionId(null);
                  setFeedback(null);
                  setError(null);
                }}
                style={({ pressed }) => [
                  styles.dayCell,
                  !inMonth && styles.dayOutsideMonth,
                  selected && styles.daySelected,
                  isSameLocalDay(day, today) && styles.dayToday,
                  pressed && styles.pressed,
                ]}
              >
                <AppText
                  align="center"
                  style={inMonth ? undefined : styles.dayOutsideText}
                  tone={selected ? 'inverse' : 'default'}
                  variant="bodyStrong"
                >
                  {formatShortDay(day)}
                </AppText>
                {dayMissions.length ? (
                  <View style={[styles.missionMarker, selected && styles.missionMarkerSelected]}>
                    <AppText
                      align="center"
                      tone={selected ? 'lavender' : 'inverse'}
                      variant="caption"
                    >
                      {dayMissions.length > 9 ? '9+' : dayMissions.length}
                    </AppText>
                  </View>
                ) : (
                  <View style={styles.markerPlaceholder} />
                )}
              </Pressable>
            );
          })}
        </View>
      </GlassCard>

      <GlassCard
        accessibilityLabel={`Agenda de ${formatLongDate(selectedDay)}`}
        style={styles.agendaCard}
      >
        <View style={styles.agendaHeader}>
          <View style={styles.agendaCopy}>
            <AppText tone="lavender" variant="overline">
              AGENDA DEL DÍA
            </AppText>
            <AppText accessibilityLiveRegion="polite" variant="h2">
              {capitalize(formatLongDate(selectedDay))}
            </AppText>
          </View>
          <View style={styles.countBadge}>
            <AppText tone="lavender" variant="caption">
              {selectedMissions.length}
            </AppText>
          </View>
        </View>

        {dayIsComplete ? (
          <View accessibilityLabel="Día completado" style={styles.completeBanner}>
            <AppText align="center" tone="mint" variant="bodyStrong">
              Día completado ✦
            </AppText>
            <AppText align="center" tone="muted" variant="caption">
              Orbit está orgulloso de tu constancia.
            </AppText>
          </View>
        ) : null}

        {selectedMissions.length ? (
          <View style={styles.missionList}>
            {selectedMissions.map((mission) => (
              <CalendarMissionRow
                key={mission._id}
                mission={mission}
                onPress={() => {
                  setSelectedMissionId(mission._id);
                  setFeedback(null);
                  setError(null);
                }}
                onToggleComplete={() => {
                  setSelectedMissionId(mission._id);
                  void runAction('complete', mission);
                }}
                selected={selectedMissionId === mission._id}
              />
            ))}
          </View>
        ) : (
          <View accessibilityLabel="Agenda vacía" style={styles.emptyAgenda}>
            <AppText align="center" variant="h3">
              Día en blanco
            </AppText>
            <AppText align="center" tone="muted" variant="caption">
              No hay misiones aquí todavía. Puedes programar una desde Home.
            </AppText>
          </View>
        )}
      </GlassCard>

      <DeviceCalendarSyncCard missions={missions} />

      {!selectedMission && feedback ? (
        <AppText accessibilityLiveRegion="polite" tone="mint" variant="caption">
          {feedback}
        </AppText>
      ) : null}

      {selectedMission ? (
        <GlassCard
          accessibilityLabel="Acciones de la misión seleccionada"
          style={styles.actionsCard}
        >
          <AppText tone="lavender" variant="overline">
            MISIÓN SELECCIONADA
          </AppText>
          <AppText numberOfLines={2} variant="h3">
            {selectedMission.title}
          </AppText>
          <AppText tone="muted" variant="caption">
            {selectedMission.scheduledAt === undefined
              ? `Cualquier hora · ${selectedMission.estimatedMinutes} min`
              : `${formatMissionDate(selectedMission.date)} · ${formatMissionTime(selectedMission.scheduledAt)}`}
          </AppText>
          {selectedMission.status !== 'completed' ? (
            <MissionSchedulingControls
              disabled={pendingAction !== null}
              initialValue={{
                targetDate: selectedMission.date,
                scheduledAt: selectedMission.scheduledAt,
                reminderOffsetMinutes: selectedMission.reminderOffsetMinutes,
              }}
              key={selectedMission._id}
              mode="edit"
              onSave={async (draft: MissionScheduleDraft) => {
                setPendingAction('schedule');
                setError(null);
                try {
                  await setMissionSchedule({
                    missionId: selectedMission._id,
                    targetDate: draft.targetDate ?? selectedMission.date,
                    schedule: {
                      scheduledAt: draft.scheduledAt,
                      reminderOffsetMinutes: draft.reminderOffsetMinutes,
                    },
                  });
                  setFeedback('Programación actualizada.');
                } catch {
                  setError('No pudimos guardar la programación. Inténtalo de nuevo.');
                } finally {
                  setPendingAction(null);
                }
              }}
            />
          ) : null}
          {pendingAction === null && error ? (
            <AppText accessibilityLiveRegion="assertive" tone="coral" variant="caption">
              {error}
            </AppText>
          ) : null}
          {feedback ? (
            <AppText accessibilityLiveRegion="polite" tone="mint" variant="caption">
              {feedback}
            </AppText>
          ) : null}
          <AppButton
            disabled={pendingAction !== null || selectedMission.status === 'completed'}
            label="Completar misión"
            loading={pendingAction === 'complete'}
            onPress={() => void runAction('complete')}
            variant="primary"
          />
          <View style={styles.secondaryActions}>
            <AppButton
              disabled={pendingAction !== null || selectedMission.status === 'completed'}
              label="Mover al día siguiente"
              loading={pendingAction === 'move'}
              onPress={() => void runAction('move')}
              size="compact"
              style={styles.secondaryButton}
              variant="secondary"
            />
            <AppButton
              disabled={pendingAction !== null}
              label="Archivar"
              loading={pendingAction === 'archive'}
              onPress={() => void runAction('archive')}
              size="compact"
              style={styles.secondaryButton}
              variant="ghost"
            />
          </View>
        </GlassCard>
      ) : null}
    </AppScreen>
  );
}

export default function CalendarTabScreen() {
  return (
    <ScreenErrorBoundary
      message="No pudimos cargar tu calendario. Revisa tu conexión e inténtalo otra vez."
      reportOperation="calendar_render"
      title="Evo perdió la señal"
      tone="lavender"
    >
      {(retryKey) => <CalendarContent key={retryKey} />}
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerCopy: { flex: 1, gap: spacing.xxs },
  monthBadge: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    backgroundColor: colors.lavenderSoft,
    borderWidth: 1,
    borderColor: '#DCCEFF',
  },
  calendarCard: { gap: spacing.md },
  addCard: { gap: spacing.sm, borderColor: colors.mint },
  addInput: {
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 16,
  },
  addActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.xs },
  monthHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  monthTitle: { flex: 1 },
  weekdayRow: { flexDirection: 'row' },
  weekday: { flex: 1, fontWeight: '800' },
  // No column gap: seven cells of exactly 1/7 always fit one week per row at any width.
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.xxs },
  dayCell: {
    width: `${100 / 7}%`,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.transparent,
  },
  dayOutsideMonth: { opacity: 0.4 },
  dayOutsideText: { color: colors.textSubtle },
  daySelected: { backgroundColor: colors.lavender, borderColor: colors.lavender },
  dayToday: { borderColor: colors.mint, borderWidth: 2 },
  missionMarker: {
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderRadius: radius.round,
    backgroundColor: colors.lavender,
  },
  missionMarkerSelected: { backgroundColor: colors.white },
  markerPlaceholder: { height: 18 },
  agendaCard: { gap: spacing.md },
  agendaHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  agendaCopy: { flex: 1, gap: spacing.xxs },
  countBadge: {
    minWidth: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
    backgroundColor: colors.lavenderSoft,
  },
  completeBanner: {
    gap: spacing.xxs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.mintSoft,
  },
  missionList: { gap: spacing.xs },
  missionRow: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  missionRowSelected: { backgroundColor: colors.lavenderSoft, borderColor: colors.lavender },
  checkbox: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
    borderWidth: 2,
    borderColor: colors.mintDeep,
    backgroundColor: colors.white,
  },
  checkboxCompleted: { backgroundColor: colors.mintDeep, borderColor: colors.mintDeep },
  missionCopy: { flex: 1, gap: 2 },
  completedTitle: { textDecorationLine: 'line-through', color: colors.textMuted },
  emptyAgenda: {
    gap: spacing.xxs,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
  },
  actionsCard: { gap: spacing.sm },
  secondaryActions: { flexDirection: 'row', gap: spacing.xs },
  secondaryButton: { flex: 1 },
  pressed: { opacity: 0.8 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.sm },
});
