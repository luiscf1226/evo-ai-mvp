import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { ProgressRing, RewardCard, StatPill } from '@/components/gamification';
import {
  FirstStepCard,
  MissionSchedulingControls,
  MissionBubble,
  MissionTodoRow,
  type MissionScheduleDraft,
  validateMissionScheduleDraft,
} from '@/components/missions';
import { PetStage } from '@/components/pet';
import { ScreenErrorBoundary } from '@/components/system/screen-error-boundary';
import {
  AppButton,
  AppIcon,
  AppScreen,
  AppText,
  DisclosureCard,
  GlassCard,
  ProgressBar,
} from '@/components/ui';
import { NativeSpeechTodoButton } from '@/components/voice';
import { api } from '@/convex/_generated/api';
import type { Id } from '@/convex/_generated/dataModel';
import { ROUTES } from '@/lib/constants/routes';
import { parseTodoNaturalTime } from '@/lib/missions/natural-time';
import { requestNotificationSetup } from '@/lib/notifications/notifications';
import { reportError, trackEvent } from '@/lib/observability';
import { getOrbitMoodAsset, resolveHomeOrbitMood, type BackendPetMood } from '@/lib/pet/orbit-mood';
import { colors, radius, shadows, spacing } from '@/lib/theme';

const DAY_MS = 24 * 60 * 60 * 1000;

type MissionAction = 'complete' | 'delete' | 'move' | 'schedule';

type MissionFeedback = {
  message: string;
  reward?: string;
};

function getTomorrowTimestamp() {
  return Date.now() + DAY_MS;
}

function formatMissionDuration(estimatedMinutes: number, scheduledAt?: number) {
  if (scheduledAt === undefined) return `${estimatedMinutes} min`;
  return `${new Intl.DateTimeFormat('es', { hour: 'numeric', minute: '2-digit' }).format(new Date(scheduledAt))} · ${estimatedMinutes} min`;
}

const rewardRequirementLabels = {
  challenge: 'Desafío',
  coins: 'Coins',
  goal: 'Meta',
  level: 'Nivel',
  none: 'Avance',
  plan: 'Plan',
  streak: 'Racha',
} as const;

function HomeLoading() {
  return (
    <AppScreen tone="sky">
      <View style={styles.centeredState}>
        <View style={styles.loadingOrbit}>
          <ActivityIndicator color={colors.skyDeep} size="large" />
        </View>
        <AppText align="center" variant="h2">
          Evo prepara tu día
        </AppText>
        <AppText align="center" tone="muted">
          Reuniendo tus próximos pequeños pasos…
        </AppText>
      </View>
    </AppScreen>
  );
}

function HomeContent() {
  const home = useQuery(api.home.getHomeState);
  const completeMission = useMutation(api.missions.completeMission);
  const moveMission = useMutation(api.missions.moveMission);
  const deleteMission = useMutation(api.missions.deleteMission);
  const createQuickTodo = useMutation(api.missions.createQuickTodo);
  const setMissionSchedule = useMutation(api.missions.setMissionSchedule);
  const enableScheduledMissionReminders = useMutation(
    api.notifications.enableScheduledMissionReminders,
  );
  const router = useRouter();
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const compact = width <= 375;
  const [dismissedMissionIds, setDismissedMissionIds] = useState<Set<string>>(() => new Set());
  const [selectedMissionId, setSelectedMissionId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<MissionAction | null>(null);
  const [pendingTodoAdd, setPendingTodoAdd] = useState(false);
  const [draftTodo, setDraftTodo] = useState('');
  const [todoSchedule, setTodoSchedule] = useState<MissionScheduleDraft>({});
  const [voiceReviewPending, setVoiceReviewPending] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [listExpanded, setListExpanded] = useState(false);
  const [reflectionsExpanded, setReflectionsExpanded] = useState(false);
  const [voiceSubmittedMission, setVoiceSubmittedMission] = useState<{
    id: Id<'missions'>;
    title: string;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<MissionFeedback | null>(null);
  const trackedHome = useRef(false);

  const visibleMissions = (home?.missions ?? []).filter(
    (mission) => !dismissedMissionIds.has(mission._id),
  );
  const selectedMission = visibleMissions.find((mission) => mission._id === selectedMissionId);
  const selectedMissionPosition = selectedMission
    ? visibleMissions.findIndex((mission) => mission._id === selectedMission._id) + 1
    : 0;
  const draftReady = draftTodo.trim().length >= 3;

  useEffect(() => {
    if (!home || trackedHome.current) return;
    trackedHome.current = true;
    trackEvent('home_viewed', { mission_count: home.missions.length });
  }, [home]);

  if (home === undefined) return <HomeLoading />;

  const xpLevelTotal = home.progress.xpIntoLevel + home.progress.xpToNextLevel;
  const xpPercent =
    xpLevelTotal > 0 ? Math.round((home.progress.xpIntoLevel / xpLevelTotal) * 100) : 100;
  const hasMissions = visibleMissions.length > 0;
  const celebrating = feedback?.message.includes('celebra') ?? false;
  const orbitMood = resolveHomeOrbitMood({
    backendMood: home.pet.mood as BackendPetMood,
    celebrating,
    hasMissions,
  });
  const petArtwork = getOrbitMoodAsset(orbitMood);
  // First use: until the first XP lands, point at one concrete mission so the
  // person knows exactly what to do instead of hunting through a collapsed list.
  const firstStepMission = home.progress.totalXp === 0 ? visibleMissions[0] : undefined;

  const runMissionAction = async (action: MissionAction, missionId = selectedMission?._id) => {
    if (!missionId || pendingAction) return;
    const mission =
      visibleMissions.find((item) => item._id === missionId) ??
      (selectedMission?._id === missionId ? selectedMission : null);
    if (!mission) return;

    setPendingAction(action);
    setActionError(null);
    setFeedback(null);

    try {
      if (action === 'complete') {
        const result = await completeMission({ missionId: mission._id });
        if (!result.alreadyCompleted) {
          trackEvent('mission_completed', { difficulty: mission.difficulty });
          if (result.xpAwarded > 0) {
            trackEvent('xp_earned', { amount: result.xpAwarded, source: 'mission' });
          }
          if (result.coinsAwarded > 0) {
            trackEvent('coins_earned', { amount: result.coinsAwarded, source: 'mission' });
          }
          if (result.leveledUp) trackEvent('level_up', { level: result.level });
          result.newlyUnlocked?.forEach((item) =>
            trackEvent('item_unlocked', { target: item.targetType }),
          );
        }
        setFeedback({
          message: `¡Lo lograste! ${home.pet.name} celebra contigo.`,
          reward:
            result.xpAwarded > 0 || result.coinsAwarded > 0
              ? `+${result.xpAwarded} XP · +${result.coinsAwarded} coins`
              : 'Misión ya completada',
        });
      } else if (action === 'move') {
        await moveMission({
          missionId: mission._id,
          targetDate: getTomorrowTimestamp(),
        });
        trackEvent('mission_moved', { destination: 'tomorrow' });
        setFeedback({ message: `${home.pet.name} guardó esta misión para mañana.` });
      } else {
        await deleteMission({ missionId: mission._id });
        setFeedback({ message: `${home.pet.name} retiró esta misión de tu camino.` });
      }

      setDismissedMissionIds((current) => new Set(current).add(mission._id));
      setSelectedMissionId(null);
    } catch {
      reportError('mission_update');
      setActionError('No pudimos actualizar la misión. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setPendingAction(null);
    }
  };

  const detectTodoTime = (text: string) => {
    const detected = parseTodoNaturalTime(text);
    if (!detected) return null;
    setDraftTodo(detected.title);
    setTodoSchedule({
      targetDate: detected.targetDate,
      scheduledAt: detected.scheduledAt,
      reminderOffsetMinutes: detected.reminderOffsetMinutes,
    });
    return detected;
  };

  const addTodo = async (options?: { title?: string; voice?: boolean }) => {
    const todoText = options?.title ?? draftTodo;
    if (todoText.trim().length < 3 || pendingTodoAdd) return;
    const detected = parseTodoNaturalTime(todoText);
    const effectiveTitle = detected?.title ?? todoText.trim();
    const effectiveSchedule = detected
      ? {
          targetDate: detected.targetDate,
          scheduledAt: detected.scheduledAt,
          reminderOffsetMinutes: detected.reminderOffsetMinutes,
        }
      : todoSchedule;
    const scheduleError = validateMissionScheduleDraft(effectiveSchedule);
    if (scheduleError) {
      setActionError(scheduleError);
      return;
    }
    setPendingTodoAdd(true);
    setActionError(null);
    try {
      const createArgs: {
        title: string;
        targetDate?: number;
        schedule?: {
          scheduledAt?: number;
          reminderOffsetMinutes?: 0 | 5 | 10 | 15 | 30 | 60;
        };
      } = { title: effectiveTitle };
      if (effectiveSchedule.targetDate !== undefined) {
        createArgs.targetDate = effectiveSchedule.targetDate;
      }
      if (
        effectiveSchedule.scheduledAt !== undefined ||
        effectiveSchedule.reminderOffsetMinutes !== undefined
      ) {
        createArgs.schedule = {
          scheduledAt: effectiveSchedule.scheduledAt,
          reminderOffsetMinutes: effectiveSchedule.reminderOffsetMinutes,
        };
      }
      const mission = await createQuickTodo(createArgs);
      let reminderPermission: 'granted' | 'denied' | 'undetermined' | 'unavailable' | null = null;
      if (effectiveSchedule.reminderOffsetMinutes !== undefined) {
        try {
          const setup = await requestNotificationSetup();
          reminderPermission = setup.permission;
          if (setup.permission === 'granted') await enableScheduledMissionReminders({});
        } catch {
          // The task is already saved; a notification setup failure must not invite a duplicate.
          reminderPermission = 'unavailable';
          reportError('mission_reminder_setup');
        }
      }
      trackEvent('mission_created', {
        source: options?.voice || voiceReviewPending ? 'quick_todo_voice' : 'quick_todo',
      });
      if (options?.voice) setVoiceSubmittedMission({ id: mission._id, title: effectiveTitle });
      setDraftTodo('');
      setTodoSchedule({});
      setVoiceReviewPending(false);
      setComposerOpen(false);
      setFeedback({
        message:
          reminderPermission && reminderPermission !== 'granted'
            ? `${home.pet.name} guardó la hora. Activa las notificaciones del dispositivo para recibir el aviso.`
            : effectiveSchedule.reminderOffsetMinutes !== undefined
              ? `${home.pet.name} programó la tarea y su recordatorio.`
              : options?.voice || voiceReviewPending
                ? `${home.pet.name} guardó la tarea que dictaste.`
                : `${home.pet.name} añadió tu tarea a la lista de hoy.`,
      });
    } catch {
      reportError('mission_create');
      setActionError('No pudimos añadir la tarea. Revisa el texto e inténtalo de nuevo.');
    } finally {
      setPendingTodoAdd(false);
    }
  };

  const undoVoiceTodo = async (restoreForEditing: boolean) => {
    if (!voiceSubmittedMission || pendingTodoAdd) return;
    setPendingTodoAdd(true);
    try {
      await deleteMission({ missionId: voiceSubmittedMission.id });
      if (restoreForEditing) {
        setDraftTodo(voiceSubmittedMission.title);
        setVoiceReviewPending(true);
        trackEvent('voice_submission_edited', { flow: 'todo' });
      } else {
        trackEvent('voice_submission_undone', { flow: 'todo' });
      }
      setDismissedMissionIds((current) => new Set(current).add(voiceSubmittedMission.id));
      setVoiceSubmittedMission(null);
    } catch {
      reportError('mission_update');
      setActionError('No pudimos deshacer la tarea. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setPendingTodoAdd(false);
    }
  };

  return (
    <AppScreen contentContainerStyle={styles.screen} scroll tone="sky">
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <AppText tone="sky" variant="overline">
            TU DÍA CON EVO
          </AppText>
          <AppText numberOfLines={1} variant="h1">
            Hola, soy {home.pet.name}
          </AppText>
          <AppText tone="muted">Tu lista de hoy, con un compañero a tu lado.</AppText>
        </View>
        <ProgressRing
          color={colors.sky}
          label={`Nivel ${home.progress.level}`}
          max={100}
          size={compact ? 76 : 86}
          trackColor={colors.surface}
          value={xpPercent}
        />
      </View>

      <View style={styles.statsRow}>
        <StatPill
          icon="◆"
          label="Nivel"
          style={styles.stat}
          tone="sky"
          value={home.progress.level}
        />
        <StatPill
          icon="●"
          label="Racha"
          style={styles.stat}
          tone="gold"
          value={`${home.progress.currentStreak}d`}
        />
        <StatPill
          icon="★"
          label="Coins"
          style={styles.stat}
          tone="lavender"
          value={home.progress.coinBalance}
        />
      </View>

      {firstStepMission ? (
        <FirstStepCard
          duration={formatMissionDuration(
            firstStepMission.estimatedMinutes,
            firstStepMission.scheduledAt,
          )}
          onComplete={() => void runMissionAction('complete', firstStepMission._id)}
          pending={pendingAction === 'complete'}
          petName={home.pet.name}
          reward={`${firstStepMission.xpReward} XP`}
          title={firstStepMission.title}
        />
      ) : null}

      <Animated.View entering={reducedMotion ? undefined : FadeInDown.duration(320)}>
        <PetStage
          imageSource={petArtwork}
          level={home.progress.level}
          message={feedback?.message ?? home.petMessage}
          onPetPress={() => {
            setComposerOpen(true);
            trackEvent('pet_tapped', {});
          }}
          petAccessibilityHint="Abre el campo para añadir una tarea"
          petAccessibilityLabel={`Añadir una tarea con ${home.pet.name}`}
          progress={xpPercent}
          style={[styles.petStage, compact && styles.petStageCompact]}
          title={hasMissions ? 'Tus pasos de hoy' : `${home.pet.name} está orgulloso de ti`}
          xpToNextLevel={home.progress.xpToNextLevel}
        >
          {visibleMissions.slice(0, 3).map((mission, index) => (
            <MissionBubble
              duration={formatMissionDuration(mission.estimatedMinutes, mission.scheduledAt)}
              key={mission._id}
              onPress={() => {
                setSelectedMissionId(mission._id);
                setListExpanded(true);
                setActionError(null);
              }}
              reward={`${mission.xpReward} XP`}
              style={[
                styles.orbitTodo,
                index === 0
                  ? styles.orbitTodoTop
                  : index === 1
                    ? styles.orbitTodoLeft
                    : styles.orbitTodoRight,
              ]}
              title={mission.title}
              tone={index === 0 ? 'mint' : index === 1 ? 'sky' : 'lavender'}
            />
          ))}
        </PetStage>
      </Animated.View>

      <View style={styles.goalCard}>
        <View style={styles.goalHeading}>
          <View style={styles.goalIcon}>
            <AppIcon color={colors.mintDeep} name="target" size={20} />
          </View>
          <View style={styles.sectionCopy}>
            <AppText tone="mint" variant="overline">
              OBJETIVO PRINCIPAL
            </AppText>
            <AppText variant="h3">{home.mainGoal?.title ?? 'Elige tu próxima meta'}</AppText>
          </View>
          <AppText tone="mint" variant="numeric">
            {home.mainGoal?.progressPercent ?? 0}%
          </AppText>
        </View>
        <ProgressBar
          accessibilityLabel="Progreso del objetivo principal"
          color={colors.mintDeep}
          height={8}
          value={home.mainGoal?.progressPercent ?? 0}
        />
        {!home.mainGoal ? (
          <AppText tone="muted" variant="caption">
            Cuando actives una meta, Orbit organizará aquí tus siguientes pasos.
          </AppText>
        ) : null}
      </View>

      {composerOpen ? (
        <GlassCard accessibilityLabel="Añadir tarea" style={styles.composerCard}>
          <View style={styles.composerHeading}>
            <View style={styles.composerIcon}>
              <AppIcon color={colors.navy} name="plus" size={20} />
            </View>
            <View style={styles.sectionCopy}>
              <AppText variant="bodyStrong">¿Qué quieres hacer?</AppText>
              <AppText tone="muted" variant="caption">
                Escribe o dicta. Puedes incluir “mañana a las 8”.
              </AppText>
            </View>
          </View>
          <View style={styles.addTodoRow}>
            <TextInput
              accessibilityLabel="Nueva tarea"
              autoFocus
              maxLength={90}
              onChangeText={setDraftTodo}
              onEndEditing={(event) => detectTodoTime(event.nativeEvent.text)}
              onSubmitEditing={() => void addTodo()}
              placeholder="Añadir tarea…"
              placeholderTextColor={colors.textMuted}
              returnKeyType="done"
              style={styles.addTodoInput}
              value={draftTodo}
            />
            <NativeSpeechTodoButton
              disabled={pendingTodoAdd}
              maxLength={90}
              onChangeText={setDraftTodo}
              onTranscriptReady={(text) => {
                detectTodoTime(text);
                setVoiceReviewPending(true);
              }}
              onAutoSubmit={(text) => {
                setVoiceReviewPending(false);
                void addTodo({ title: text, voice: true });
              }}
              value={draftTodo}
            />
          </View>
          {voiceReviewPending ? (
            <View accessibilityLiveRegion="polite" style={styles.voiceReviewHint}>
              <AppText tone="sky" variant="caption">
                Revisa el texto y pulsa Confirmar para guardar la tarea.
              </AppText>
            </View>
          ) : null}
          <MissionSchedulingControls
            disabled={pendingTodoAdd}
            onDraftChange={setTodoSchedule}
            value={todoSchedule}
          />
          <View style={styles.composerActions}>
            <AppButton
              disabled={pendingTodoAdd}
              label="Cancelar"
              onPress={() => {
                setComposerOpen(false);
                setDraftTodo('');
                setTodoSchedule({});
              }}
              size="compact"
              variant="ghost"
            />
            <AppButton
              accessibilityLabel={voiceReviewPending ? 'Confirmar tarea dictada' : 'Añadir tarea'}
              disabled={!draftReady || pendingTodoAdd}
              label={voiceReviewPending ? 'Confirmar' : 'Añadir tarea'}
              loading={pendingTodoAdd}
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
          onPress={() => setComposerOpen(true)}
        />
      )}

      <DisclosureCard
        badge={hasMissions ? `${visibleMissions.length} pendientes` : undefined}
        expanded={listExpanded}
        onToggle={() => setListExpanded((current) => !current)}
        subtitle={hasMissions ? 'Toca para ver, completar o programar' : 'Todo listo por hoy'}
        title="Lista de hoy"
      >
        {hasMissions ? (
          <View style={styles.todoList}>
            {visibleMissions.map((mission) => (
              <MissionTodoRow
                duration={formatMissionDuration(mission.estimatedMinutes, mission.scheduledAt)}
                key={mission._id}
                pending={pendingAction !== null}
                reward={`${mission.xpReward} XP · ${mission.coinReward} coins`}
                selected={selectedMission?._id === mission._id}
                title={mission.title}
                onPress={() => {
                  setSelectedMissionId(mission._id);
                  setActionError(null);
                  setFeedback(null);
                }}
                onToggleComplete={() => void runMissionAction('complete', mission._id)}
              />
            ))}
          </View>
        ) : (
          <View accessibilityLabel="Misiones de hoy completadas" style={styles.emptyTodo}>
            <AppText align="center" variant="h3">
              Todo listo por hoy
            </AppText>
            <AppText align="center" tone="muted" variant="caption">
              Añade una tarea abajo, o deja que Evo te prepare el próximo paso.
            </AppText>
          </View>
        )}

        {hasMissions ? (
          <AppText tone="muted" variant="caption">
            Seleccionada: {selectedMissionPosition} de {visibleMissions.length}
          </AppText>
        ) : null}
      </DisclosureCard>

      {voiceSubmittedMission ? (
        <GlassCard accessibilityLiveRegion="polite" style={styles.voiceReviewHint} tone="sky">
          <AppText tone="sky" variant="caption">
            “{voiceSubmittedMission.title}” se añadió automáticamente.
          </AppText>
          <View style={styles.voiceActionRow}>
            <AppButton
              label="Deshacer"
              onPress={() => void undoVoiceTodo(false)}
              size="compact"
              variant="ghost"
            />
            <AppButton
              label="Editar"
              onPress={() => void undoVoiceTodo(true)}
              size="compact"
              variant="secondary"
            />
          </View>
        </GlassCard>
      ) : null}

      {selectedMission ? (
        <GlassCard accessibilityLabel="Acciones de la misión" style={styles.missionActions}>
          <View style={styles.missionActionHeading}>
            <View style={styles.missionActionCopy}>
              <AppText tone="mint" variant="overline">
                TAREA SELECCIONADA
              </AppText>
              <AppText numberOfLines={2} variant="h3">
                {selectedMission.title}
              </AppText>
            </View>
          </View>
          <MissionSchedulingControls
            disabled={pendingAction !== null}
            initialValue={{
              targetDate: selectedMission.date,
              scheduledAt: selectedMission.scheduledAt,
              reminderOffsetMinutes: selectedMission.reminderOffsetMinutes,
            }}
            key={selectedMission._id}
            mode="edit"
            onSave={async (draft) => {
              setPendingAction('schedule');
              setActionError(null);
              try {
                await setMissionSchedule({
                  missionId: selectedMission._id,
                  targetDate: draft.targetDate ?? selectedMission.date,
                  schedule: {
                    scheduledAt: draft.scheduledAt,
                    reminderOffsetMinutes: draft.reminderOffsetMinutes,
                  },
                });
                setFeedback({ message: `${home.pet.name} actualizó el momento de esta misión.` });
              } catch {
                reportError('mission_update');
                setActionError(
                  'No pudimos guardar la programación. Revisa los datos e inténtalo de nuevo.',
                );
              } finally {
                setPendingAction(null);
              }
            }}
          />
          <AppButton
            disabled={pendingAction !== null}
            fullWidth
            label="Completar"
            loading={pendingAction === 'complete'}
            onPress={() => void runMissionAction('complete')}
            variant="primary"
          />
          <View style={styles.secondaryMissionActions}>
            <AppButton
              disabled={pendingAction !== null}
              label="Mover a mañana"
              loading={pendingAction === 'move'}
              onPress={() => void runMissionAction('move')}
              size="compact"
              style={styles.secondaryMissionButton}
              variant="secondary"
            />
            <AppButton
              disabled={pendingAction !== null}
              label="Eliminar"
              loading={pendingAction === 'delete'}
              onPress={() => void runMissionAction('delete')}
              size="compact"
              style={styles.secondaryMissionButton}
              variant="ghost"
            />
          </View>
        </GlassCard>
      ) : null}

      {feedback?.reward ? (
        <Animated.View
          accessibilityLiveRegion="polite"
          entering={reducedMotion ? undefined : FadeInDown.duration(240)}
          style={styles.feedbackBanner}
        >
          <AppText align="center" tone="mint" variant="numeric">
            {feedback.reward}
          </AppText>
        </Animated.View>
      ) : null}

      {actionError ? (
        <View accessibilityLiveRegion="assertive" style={styles.actionError}>
          <AppText align="center" tone="coral" variant="caption">
            {actionError}
          </AppText>
        </View>
      ) : null}

      <DisclosureCard
        badge={
          home.dailyCheckIns.morningPending || home.dailyCheckIns.nightPending
            ? 'Pendiente'
            : undefined
        }
        expanded={reflectionsExpanded}
        onToggle={() => setReflectionsExpanded((current) => !current)}
        subtitle={
          home.dailyCheckIns.morningPending || home.dailyCheckIns.nightPending
            ? 'Tienes un momento diario por completar'
            : 'Tus momentos diarios están al día'
        }
        title="Reflexiones"
      >
        <AppButton
          disabled={!home.dailyCheckIns.morningPending}
          fullWidth
          label={
            home.dailyCheckIns.morningPending
              ? 'Completar check-in de mañana'
              : 'Check-in completado'
          }
          onPress={() => router.push(ROUTES.tabs.morningCheckIn)}
          variant="secondary"
        />
        <AppButton
          disabled={!home.dailyCheckIns.nightPending}
          fullWidth
          label={
            home.dailyCheckIns.nightPending
              ? 'Completar reflexión nocturna'
              : 'Reflexión completada'
          }
          onPress={() => router.push(ROUTES.tabs.nightReflection)}
          variant="secondary"
        />
      </DisclosureCard>

      <View style={styles.primaryActions}>
        <AppButton
          fullWidth
          label="Hablar con Evo"
          onPress={() => router.push(ROUTES.tabs.coach)}
          style={styles.talkButton}
          variant="navy"
        />
        <AppText align="center" tone="muted" variant="caption">
          {home.usage.aiRemaining} mensajes disponibles
        </AppText>
      </View>

      {home.nextReward ? (
        <View style={styles.sectionBlock}>
          <AppText tone="lavender" variant="overline">
            PRÓXIMA RECOMPENSA
          </AppText>
          <RewardCard
            icon="✦"
            locked
            meta={`${rewardRequirementLabels[home.nextReward.requirementType]} ${home.nextReward.current}/${home.nextReward.required}`}
            progress={home.nextReward.progressPercent}
            subtitle="Sigue avanzando para desbloquearla"
            title={home.nextReward.item.name}
          />
        </View>
      ) : null}

      <GlassCard accessibilityLabel="Acciones rápidas" style={styles.quickActions}>
        <View style={styles.quickCopy}>
          <AppText variant="bodyStrong">¿Qué quieres revisar?</AppText>
          <AppText tone="muted" variant="caption">
            Evo mantiene lo importante a un toque.
          </AppText>
        </View>
        <View style={styles.quickButtons}>
          <AppButton
            label="Ver progreso"
            onPress={() => router.push(ROUTES.tabs.progress)}
            size="compact"
            variant="secondary"
          />
          <AppButton
            label="Ajustar perfil"
            onPress={() => router.push(ROUTES.tabs.profile)}
            size="compact"
            variant="ghost"
          />
        </View>
      </GlassCard>
    </AppScreen>
  );
}

export default function HomeTabScreen() {
  return (
    <ScreenErrorBoundary
      message="No pudimos cargar tu espacio. Revisa tu conexión e inténtalo otra vez."
      reportOperation="home_render"
      title="Evo perdió la señal"
      tone="sky"
    >
      {(retryKey) => <HomeContent key={retryKey} />}
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerCopy: {
    flex: 1,
    gap: spacing.xxs,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  stat: {
    minWidth: 0,
    flex: 1,
  },
  petStage: {
    borderColor: colors.white,
  },
  petStageCompact: {
    marginHorizontal: -spacing.xs,
  },
  goalCard: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  goalHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  goalIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.mintSoft,
  },
  orbitTodo: {
    position: 'absolute',
    minWidth: 0,
    width: '43%',
    maxWidth: 178,
  },
  orbitTodoTop: {
    top: 14,
    alignSelf: 'center',
  },
  orbitTodoLeft: {
    left: 12,
    bottom: 24,
  },
  orbitTodoRight: {
    right: 12,
    bottom: 24,
  },
  composerCard: {
    gap: spacing.md,
    borderColor: colors.mint,
  },
  composerHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  composerIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.mintSoft,
  },
  composerActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.xs,
  },
  todoList: {
    gap: spacing.xs,
  },
  emptyTodo: {
    gap: spacing.xxs,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addTodoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  addTodoInput: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    color: colors.text,
    fontSize: 15,
  },
  voiceReviewHint: {
    paddingHorizontal: spacing.xs,
    gap: spacing.xs,
  },
  voiceActionRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  missionActions: {
    gap: spacing.sm,
  },
  missionActionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  missionActionCopy: {
    flex: 1,
    gap: spacing.xxs,
  },
  secondaryMissionActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  secondaryMissionButton: {
    flex: 1,
    paddingHorizontal: spacing.xs,
  },
  feedbackBanner: {
    gap: spacing.xxs,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.mint,
    ...shadows.soft,
  },
  actionError: {
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.coralSoft,
  },
  primaryActions: {
    gap: spacing.xxs,
    alignItems: 'center',
  },
  talkButton: {
    minHeight: 56,
  },
  section: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.soft,
  },
  sectionBlock: {
    gap: spacing.xs,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  sectionCopy: {
    flex: 1,
    gap: spacing.xxs,
  },
  quickActions: {
    gap: spacing.md,
  },
  quickCopy: {
    gap: spacing.xxs,
  },
  quickButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  loadingOrbit: {
    width: 92,
    height: 92,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
    backgroundColor: colors.surface,
    borderWidth: 8,
    borderColor: colors.skySoft,
    ...shadows.card,
  },
});
