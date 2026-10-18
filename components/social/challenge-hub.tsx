import { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { api } from '@/convex/_generated/api';
import type { Id } from '@/convex/_generated/dataModel';
import { isBillingEnabled } from '@/lib/billing';
import { paywallHref } from '@/lib/constants/routes';
import { reportError, trackEvent } from '@/lib/observability';
import { colors, radius, spacing } from '@/lib/theme';

import { AppButton, AppText, GlassCard, LimitReachedModal, ProgressBar } from '../ui';

type Friend = {
  userId: Id<'users'>;
  name: string;
};

export function ChallengeHub({ friends }: { friends: Friend[] }) {
  const router = useRouter();
  const entitlements = useQuery(api.subscriptions.getEntitlements);
  const challenges = useQuery(api.challenges.getMyChallenges);
  const leaderboard = useQuery(api.challenges.getFriendLeaderboard);
  const createChallenge = useMutation(api.challenges.createFriendChallenge);
  const joinChallenge = useMutation(api.challenges.joinChallenge);
  const updateProgress = useMutation(api.challenges.updateProgress);
  const completeChallenge = useMutation(api.challenges.completeChallenge);
  const [showComposer, setShowComposer] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [selectedFriendId, setSelectedFriendId] = useState<Id<'users'> | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isFree = entitlements?.plan === 'free';
  // Challenges are a paid feature. Without purchasable plans, Free users would only see
  // a locked teaser they can never unlock, so the whole section stays hidden.
  const showChallenges = !isFree || isBillingEnabled();

  function openComposer() {
    if (isFree) {
      setShowPaywall(true);
      return;
    }
    setShowComposer((current) => !current);
    setFeedback(null);
  }

  async function runAction(
    key: string,
    action: () => Promise<unknown>,
    success: string,
    onSuccess?: () => void,
  ) {
    setPendingAction(key);
    setFeedback(null);
    try {
      await action();
      onSuccess?.();
      setFeedback(success);
      return true;
    } catch (error) {
      reportError('challenge_update');
      const message = error instanceof Error ? error.message : '';
      if (message.includes('FRIEND_CHALLENGES_REQUIRE_PRO')) {
        setShowPaywall(true);
      } else {
        setFeedback('No pudimos actualizar el reto. Inténtalo de nuevo.');
      }
      return false;
    } finally {
      setPendingAction(null);
    }
  }

  async function handleCreate() {
    if (!selectedFriendId || title.trim().length < 3 || description.trim().length < 3) return;
    const created = await runAction(
      'create',
      () =>
        createChallenge({
          title: title.trim(),
          description: description.trim(),
          friendUserId: selectedFriendId,
          durationDays: 7,
        }),
      'Reto creado. Tu amigo ya tiene la invitación.',
      () => trackEvent('challenge_started', { source: 'created' }),
    );
    if (!created) return;
    setTitle('');
    setDescription('');
    setSelectedFriendId(null);
    setShowComposer(false);
  }

  return (
    <View style={styles.container}>
      {showChallenges ? (
        <>
          <View style={styles.heading}>
            <View style={styles.headingCopy}>
              <AppText tone="lavender" variant="overline">
                RETOS CON AMIGOS
              </AppText>
              <AppText variant="h2">Una semana, un impulso compartido</AppText>
            </View>
            <AppButton
              disabled={entitlements === undefined}
              label="Crear reto"
              onPress={openComposer}
              size="compact"
              variant="navy"
            />
          </View>

          {isFree ? (
            <GlassCard style={styles.previewCard} tone="lavender">
              <View style={styles.previewMark}>
                <AppText tone="lavender" variant="h2">
                  ⚡
                </AppText>
              </View>
              <View style={styles.headingCopy}>
                <AppText variant="bodyStrong">Retos compartidos en Pro</AppText>
                <AppText tone="muted" variant="caption">
                  Invita a un amigo, comparen avance y ganen recompensas al completar el reto.
                </AppText>
              </View>
            </GlassCard>
          ) : null}

          {showComposer ? (
            <GlassCard style={styles.composer} tone="lavender">
              <AppText variant="h3">Diseña el reto</AppText>
              <TextInput
                accessibilityLabel="Nombre del reto"
                maxLength={80}
                onChangeText={setTitle}
                placeholder="Ej. Caminar 20 minutos"
                placeholderTextColor={colors.textSubtle}
                style={styles.input}
                value={title}
              />
              <TextInput
                accessibilityLabel="Descripción del reto"
                maxLength={240}
                multiline
                onChangeText={setDescription}
                placeholder="¿Qué completarán durante los próximos 7 días?"
                placeholderTextColor={colors.textSubtle}
                style={[styles.input, styles.descriptionInput]}
                value={description}
              />
              <AppText tone="muted" variant="caption">
                Elige a tu compañero
              </AppText>
              {friends.length === 0 ? (
                <AppText tone="muted" variant="caption">
                  Primero agrega un amigo desde la búsqueda de esta pantalla.
                </AppText>
              ) : (
                <View style={styles.friendChoices}>
                  {friends.map((friend) => {
                    const selected = selectedFriendId === friend.userId;
                    return (
                      <Pressable
                        accessibilityLabel={`Retar a ${friend.name}`}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        key={friend.userId}
                        onPress={() => setSelectedFriendId(friend.userId)}
                        style={[styles.friendChoice, selected && styles.friendChoiceSelected]}
                      >
                        <AppText tone={selected ? 'inverse' : 'default'} variant="caption">
                          {friend.name}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              )}
              <View style={styles.actions}>
                <AppButton
                  label="Cancelar"
                  onPress={() => setShowComposer(false)}
                  size="compact"
                  variant="ghost"
                />
                <AppButton
                  disabled={
                    !selectedFriendId || title.trim().length < 3 || description.trim().length < 3
                  }
                  label="Enviar invitación"
                  loading={pendingAction === 'create'}
                  onPress={() => void handleCreate()}
                  size="compact"
                />
              </View>
            </GlassCard>
          ) : null}

          {feedback ? (
            <View accessibilityLiveRegion="polite" style={styles.feedback}>
              <AppText tone="muted" variant="caption">
                {feedback}
              </AppText>
            </View>
          ) : null}

          {challenges === undefined ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={colors.lavenderDeep} size="small" />
              <AppText tone="muted" variant="caption">
                Cargando retos…
              </AppText>
            </View>
          ) : challenges.length === 0 && !isFree ? (
            <GlassCard style={styles.emptyCard}>
              <AppText align="center" variant="h2">
                ◇
              </AppText>
              <AppText align="center" variant="bodyStrong">
                Tu próximo reto empieza aquí
              </AppText>
              <AppText align="center" tone="muted" variant="caption">
                Elige un hábito pequeño y a una persona que te ayude a sostenerlo.
              </AppText>
            </GlassCard>
          ) : (
            challenges.map((challenge) => {
              const invited = challenge.currentUserStatus === 'invited';
              const active =
                challenge.currentUserStatus === 'active' && challenge.status === 'active';
              const completed = challenge.currentUserStatus === 'completed';
              const winner = challenge.participants.find(
                (entry) => entry.userId === challenge.winnerUserId,
              );
              return (
                <GlassCard key={challenge.challengeId} style={styles.challengeCard} tone="default">
                  <View style={styles.challengeTopline}>
                    <View style={styles.headingCopy}>
                      <AppText variant="bodyStrong">{challenge.title}</AppText>
                      <AppText tone="muted" variant="caption">
                        {challenge.description}
                      </AppText>
                    </View>
                    <View style={styles.rewardBadge}>
                      <AppText tone="lavender" variant="caption">
                        +{challenge.xpReward} XP
                      </AppText>
                    </View>
                  </View>
                  <ProgressBar
                    accessibilityLabel={`Tu avance en ${challenge.title}`}
                    max={100}
                    showValue
                    color={colors.lavender}
                    value={challenge.currentUserProgress}
                  />
                  <View style={styles.participantRow}>
                    {challenge.participants.map((participant) => (
                      <View key={participant.userId} style={styles.participantPill}>
                        <AppText variant="caption">
                          {participant.name} · {participant.progress}%
                        </AppText>
                      </View>
                    ))}
                  </View>
                  {invited ? (
                    <AppButton
                      label="Aceptar reto"
                      loading={pendingAction === `join-${challenge.challengeId}`}
                      onPress={() =>
                        void runAction(
                          `join-${challenge.challengeId}`,
                          () => joinChallenge({ challengeId: challenge.challengeId }),
                          'Reto aceptado. ¡A avanzar!',
                          () => trackEvent('challenge_started', { source: 'joined' }),
                        )
                      }
                    />
                  ) : null}
                  {active ? (
                    <View style={styles.actions}>
                      <AppButton
                        disabled={challenge.currentUserProgress >= 99}
                        label="Sumar 25%"
                        loading={pendingAction === `progress-${challenge.challengeId}`}
                        onPress={() =>
                          void runAction(
                            `progress-${challenge.challengeId}`,
                            () =>
                              updateProgress({
                                challengeId: challenge.challengeId,
                                progress: Math.min(challenge.currentUserProgress + 25, 99),
                              }),
                            'Progreso actualizado.',
                          )
                        }
                        size="compact"
                        variant="secondary"
                      />
                      <AppButton
                        label="Completar"
                        loading={pendingAction === `complete-${challenge.challengeId}`}
                        onPress={() =>
                          void runAction(
                            `complete-${challenge.challengeId}`,
                            () => completeChallenge({ challengeId: challenge.challengeId }),
                            'Reto completado. Recompensas añadidas.',
                          )
                        }
                        size="compact"
                      />
                    </View>
                  ) : null}
                  {completed ? (
                    <AppText tone="mint" variant="caption">
                      Completado ·{' '}
                      {winner ? `${winner.name} llegó primero` : 'esperando resultados'}
                    </AppText>
                  ) : null}
                </GlassCard>
              );
            })
          )}
        </>
      ) : null}

      <View style={styles.leaderboardHeader}>
        <View>
          <AppText style={styles.goldText} variant="overline">
            XP DE LA SEMANA
          </AppText>
          <AppText variant="h2">Leaderboard del círculo</AppText>
        </View>
        <AppText tone="muted" variant="caption">
          Solo amigos
        </AppText>
      </View>
      <GlassCard style={styles.leaderboardCard} tone="default">
        {leaderboard === undefined ? (
          <ActivityIndicator color={colors.gold} size="small" />
        ) : (
          leaderboard.entries.map((entry) => (
            <View
              key={entry.userId}
              style={[styles.leaderRow, entry.isCurrentUser && styles.currentLeaderRow]}
            >
              <AppText align="center" style={styles.rank} variant="numeric">
                {entry.rank}
              </AppText>
              <View style={styles.headingCopy}>
                <AppText numberOfLines={1} variant="bodyStrong">
                  {entry.name}
                  {entry.isCurrentUser ? ' · Tú' : ''}
                </AppText>
              </View>
              <AppText tone="lavender" variant="bodyStrong">
                {entry.weeklyXp} XP
              </AppText>
            </View>
          ))
        )}
      </GlassCard>

      <LimitReachedModal
        benefit="Pro incluye retos uno a uno, progreso compartido y recompensas por completarlos."
        onClose={() => setShowPaywall(false)}
        onUpgrade={() => {
          setShowPaywall(false);
          router.push(paywallHref('friend-challenge'));
        }}
        title="Los retos con amigos son Pro"
        visible={showPaywall}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  heading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  headingCopy: { flex: 1, gap: spacing.xxs },
  previewCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  previewMark: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: colors.surface,
  },
  composer: { gap: spacing.sm },
  input: {
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 16,
  },
  descriptionInput: { minHeight: 82, textAlignVertical: 'top' },
  friendChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  friendChoice: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.round,
    backgroundColor: colors.surface,
  },
  friendChoiceSelected: { borderColor: colors.navy, backgroundColor: colors.navy },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.xs },
  feedback: {
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.mintSoft,
  },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  emptyCard: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.lg },
  challengeCard: { gap: spacing.sm },
  challengeTopline: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  rewardBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.round,
    backgroundColor: colors.lavenderSoft,
  },
  participantRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  participantPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.round,
    backgroundColor: colors.surfaceMuted,
  },
  leaderboardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  leaderboardCard: { gap: spacing.xxs },
  leaderRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
  },
  currentLeaderRow: { backgroundColor: colors.goldSoft },
  goldText: { color: colors.gold },
  rank: { width: 26 },
});
