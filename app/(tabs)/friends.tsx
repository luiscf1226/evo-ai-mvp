import { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Share,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { ChallengeHub } from '@/components/social';
import { ScreenErrorBoundary } from '@/components/system/screen-error-boundary';
import { AppButton, AppIcon, AppScreen, AppText, GlassCard } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import type { Id } from '@/convex/_generated/dataModel';
import { reportError, trackEvent } from '@/lib/observability';
import { colors, radius, shadows, spacing } from '@/lib/theme';

function Avatar({ name, tone = 'sky' }: { name: string; tone?: 'coral' | 'mint' | 'sky' }) {
  const backgroundColor = {
    coral: colors.coralSoft,
    mint: colors.mintSoft,
    sky: colors.skySoft,
  }[tone];
  const textTone = tone === 'coral' ? 'coral' : tone;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.avatar, { backgroundColor }]}
    >
      <AppText tone={textTone} variant="h3">
        {name.trim().charAt(0).toLocaleUpperCase('es') || 'E'}
      </AppText>
    </View>
  );
}

function mutationMessage(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('FRIEND_REQUEST_EXISTS')) return 'Esa solicitud ya está en camino.';
  if (message.includes('ALREADY_FRIENDS')) return 'Ya están conectados.';
  if (message.includes('FRIEND_REQUEST_NOT_FOUND')) {
    return 'La solicitud ya cambió. Tu lista se actualizará enseguida.';
  }
  return 'No pudimos completar la acción. Inténtalo otra vez.';
}

function FriendsContent() {
  const social = useQuery(api.friends.getFriends);
  const [searchTerm, setSearchTerm] = useState('');
  const normalizedSearch = searchTerm.trim();
  const searchResults = useQuery(
    api.friends.searchUsers,
    normalizedSearch.length >= 2 ? { searchTerm: normalizedSearch } : 'skip',
  );
  const sendFriendRequest = useMutation(api.friends.sendFriendRequest);
  const acceptFriendRequest = useMutation(api.friends.acceptFriendRequest);
  const rejectFriendRequest = useMutation(api.friends.rejectFriendRequest);
  const removeFriend = useMutation(api.friends.removeFriend);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function runAction(key: string, action: () => Promise<unknown>, onSuccess?: () => void) {
    setPendingAction(key);
    setActionError(null);
    try {
      await action();
      onSuccess?.();
    } catch (error) {
      reportError('friend_update');
      setActionError(mutationMessage(error));
    } finally {
      setPendingAction(null);
    }
  }

  function confirmRemoval(friendUserId: Id<'users'>, name: string) {
    Alert.alert('Eliminar amistad', `¿Quieres quitar a ${name} de tus amigos?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          void runAction(`remove-${friendUserId}`, () => removeFriend({ friendUserId }));
        },
      },
    ]);
  }

  if (social === undefined) {
    return (
      <AppScreen tone="sky">
        <View style={styles.centeredState}>
          <ActivityIndicator color={colors.skyDeep} size="large" />
          <AppText align="center" tone="muted">
            Buscando a tu círculo…
          </AppText>
        </View>
      </AppScreen>
    );
  }

  return (
    <AppScreen contentContainerStyle={styles.screen} keyboardAvoiding scroll tone="sky">
      <View style={styles.hero}>
        <View style={styles.heroOrb}>
          <AppText align="center" variant="h1">
            ◌
          </AppText>
        </View>
        <View style={styles.heroCopy}>
          <AppText tone="sky" variant="overline">
            TU CÍRCULO EVO
          </AppText>
          <AppText variant="h1">Crecer se siente mejor juntos</AppText>
          <AppText tone="muted">
            Encuentra a alguien por su nombre y acompáñense sin convertirlo en competencia.
          </AppText>
        </View>
      </View>

      <GlassCard style={styles.inviteCard} tone="mint">
        <View style={styles.inviteIcon}>
          <AppIcon color={colors.mintDeep} name="users" size={22} />
        </View>
        <View style={styles.inviteCopy}>
          <AppText variant="bodyStrong">Invita a alguien a Evo</AppText>
          <AppText tone="muted" variant="caption">
            Comparte una invitación; cuando cree su cuenta podrás encontrarle por nombre.
          </AppText>
        </View>
        <AppButton
          label="Invitar"
          onPress={() =>
            void Share.share({ message: 'Acompáñame a crecer con pequeños pasos en Evo AI.' })
          }
          size="compact"
          variant="secondary"
        />
      </GlassCard>

      <GlassCard style={styles.searchCard}>
        <AppText variant="h3">Encuentra a una persona</AppText>
        <View style={styles.searchBox}>
          <AppText tone="sky" variant="h3">
            ⌕
          </AppText>
          <TextInput
            accessibilityLabel="Buscar personas por nombre"
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={50}
            onChangeText={setSearchTerm}
            placeholder="Escribe al menos 2 letras"
            placeholderTextColor={colors.textSubtle}
            returnKeyType="search"
            style={styles.searchInput}
            value={searchTerm}
          />
          {searchTerm.length > 0 ? (
            <Pressable
              accessibilityLabel="Limpiar búsqueda"
              accessibilityRole="button"
              hitSlop={10}
              onPress={() => setSearchTerm('')}
            >
              <AppText tone="muted" variant="bodyStrong">
                ×
              </AppText>
            </Pressable>
          ) : null}
        </View>

        {normalizedSearch.length === 1 ? (
          <AppText tone="muted" variant="caption">
            Añade una letra más para buscar.
          </AppText>
        ) : null}
        {normalizedSearch.length >= 2 && searchResults === undefined ? (
          <View style={styles.inlineLoading}>
            <ActivityIndicator color={colors.skyDeep} size="small" />
            <AppText tone="muted" variant="caption">
              Buscando…
            </AppText>
          </View>
        ) : null}
        {searchResults?.length === 0 ? (
          <View style={styles.searchEmpty}>
            <AppText variant="bodyStrong">Aún no encontramos a esa persona</AppText>
            <AppText tone="muted" variant="caption">
              Prueba con otro nombre. Nunca mostramos emails ni datos privados.
            </AppText>
          </View>
        ) : null}
        {searchResults?.map((person) => {
          const actionKey = `send-${person.userId}`;
          const labels = {
            friend: 'Ya es tu amigo',
            pending_received: 'Te envió solicitud',
            pending_sent: 'Solicitud enviada',
          } as const;
          return (
            <View key={person.userId} style={styles.personRow}>
              <Avatar name={person.name} tone="mint" />
              <View style={styles.personCopy}>
                <AppText numberOfLines={1} variant="bodyStrong">
                  {person.name}
                </AppText>
                <AppText tone="muted" variant="caption">
                  Perfil Evo
                </AppText>
              </View>
              {person.relationship === 'none' ? (
                <AppButton
                  label="Agregar"
                  loading={pendingAction === actionKey}
                  onPress={() =>
                    void runAction(actionKey, () =>
                      sendFriendRequest({ receiverUserId: person.userId }),
                    )
                  }
                  size="compact"
                />
              ) : (
                <AppText align="right" tone="muted" variant="caption">
                  {labels[person.relationship]}
                </AppText>
              )}
            </View>
          );
        })}
      </GlassCard>

      {actionError ? (
        <View accessibilityLiveRegion="polite" style={styles.errorBanner}>
          <AppText tone="coral" variant="caption">
            {actionError}
          </AppText>
        </View>
      ) : null}

      <ChallengeHub friends={social.friends} />

      <View style={styles.sectionHeader}>
        <View>
          <AppText tone="coral" variant="overline">
            SOLICITUDES
          </AppText>
          <AppText variant="h2">Quieren crecer contigo</AppText>
        </View>
        {social.incomingRequests.length > 0 ? (
          <View style={styles.countBadge}>
            <AppText tone="coral" variant="bodyStrong">
              {social.incomingRequests.length}
            </AppText>
          </View>
        ) : null}
      </View>

      {social.incomingRequests.length === 0 ? (
        <GlassCard style={styles.emptyCard} tone="default">
          <Avatar name="Evo" tone="coral" />
          <View style={styles.emptyCopy}>
            <AppText variant="bodyStrong">Todo tranquilo por aquí</AppText>
            <AppText tone="muted" variant="caption">
              Las nuevas solicitudes aparecerán en este espacio.
            </AppText>
          </View>
        </GlassCard>
      ) : (
        social.incomingRequests.map((request) => (
          <GlassCard key={request.requestId} style={styles.requestCard} tone="default">
            <View style={styles.personRow}>
              <Avatar name={request.name} tone="coral" />
              <View style={styles.personCopy}>
                <AppText variant="bodyStrong">{request.name}</AppText>
                <AppText tone="muted" variant="caption">
                  Quiere ser tu amigo
                </AppText>
              </View>
            </View>
            <View style={styles.requestActions}>
              <AppButton
                label="Aceptar"
                loading={pendingAction === `accept-${request.requestId}`}
                onPress={() =>
                  void runAction(
                    `accept-${request.requestId}`,
                    () => acceptFriendRequest({ requestId: request.requestId }),
                    () => trackEvent('friend_added', { source: 'request_accepted' }),
                  )
                }
                style={styles.actionButton}
              />
              <AppButton
                disabled={pendingAction !== null}
                label="Ahora no"
                loading={pendingAction === `reject-${request.requestId}`}
                onPress={() =>
                  void runAction(`reject-${request.requestId}`, () =>
                    rejectFriendRequest({ requestId: request.requestId }),
                  )
                }
                style={styles.actionButton}
                variant="ghost"
              />
            </View>
          </GlassCard>
        ))
      )}

      <View style={styles.sectionHeader}>
        <View>
          <AppText tone="mint" variant="overline">
            AMIGOS
          </AppText>
          <AppText variant="h2">Tu equipo cercano</AppText>
        </View>
        <AppText tone="muted" variant="caption">
          {social.friends.length} {social.friends.length === 1 ? 'persona' : 'personas'}
        </AppText>
      </View>

      {social.friends.length === 0 ? (
        <GlassCard style={styles.friendEmpty} tone="mint">
          <AppText align="center" variant="h2">
            ✦
          </AppText>
          <AppText align="center" variant="bodyStrong">
            Tu círculo empieza con una búsqueda
          </AppText>
          <AppText align="center" tone="muted" variant="caption">
            Agrega a alguien de confianza y celebra sus pequeñas rachas.
          </AppText>
        </GlassCard>
      ) : (
        social.friends.map((friend) => (
          <GlassCard key={friend.userId} style={styles.friendCard}>
            <Avatar name={friend.name} tone="sky" />
            <View style={styles.personCopy}>
              <AppText numberOfLines={1} variant="bodyStrong">
                {friend.name}
              </AppText>
              <View style={styles.statsRow}>
                <View style={styles.statChip}>
                  <AppText tone="sky" variant="caption">
                    Nivel {friend.level}
                  </AppText>
                </View>
                <View style={[styles.statChip, styles.streakChip]}>
                  <AppText tone="coral" variant="caption">
                    {friend.currentStreak}d de racha
                  </AppText>
                </View>
              </View>
            </View>
            <Pressable
              accessibilityLabel={`Eliminar a ${friend.name} de amigos`}
              accessibilityRole="button"
              disabled={pendingAction !== null}
              hitSlop={10}
              onPress={() => confirmRemoval(friend.userId, friend.name)}
              style={({ pressed }) => [styles.moreButton, pressed && styles.pressed]}
            >
              <AppText tone="muted" variant="h3">
                ···
              </AppText>
            </Pressable>
          </GlassCard>
        ))
      )}

      <AppText align="center" tone="subtle" variant="caption">
        Solo compartimos nombre, nivel y racha con tus amigos.
      </AppText>
    </AppScreen>
  );
}

export default function FriendsTabScreen() {
  return (
    <ScreenErrorBoundary
      message="No pudimos cargar tus amigos. Revisa tu conexión e inténtalo otra vez."
      reportOperation="friend_update"
      title="La señal social se tomó una pausa"
      tone="sky"
    >
      {(retryKey) => <FriendsContent key={retryKey} />}
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: spacing.xl,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  hero: {
    minHeight: 154,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  heroOrb: {
    width: 86,
    height: 86,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 43,
    backgroundColor: colors.mint,
    borderWidth: 8,
    borderColor: colors.surface,
    ...shadows.soft,
  },
  heroCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  inviteCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  inviteIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  inviteCopy: { flex: 1, gap: spacing.xxs },
  searchCard: {
    gap: spacing.md,
  },
  searchBox: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceRaised,
  },
  searchInput: {
    flex: 1,
    minHeight: 50,
    color: colors.text,
    fontSize: 16,
  },
  inlineLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchEmpty: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  personCopy: {
    flex: 1,
    gap: 2,
  },
  avatar: {
    width: 48,
    height: 48,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
  errorBanner: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.coral,
    backgroundColor: colors.coralSoft,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  countBadge: {
    minWidth: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: colors.coralSoft,
  },
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  emptyCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  requestCard: {
    gap: spacing.md,
  },
  requestActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionButton: {
    flex: 1,
  },
  friendEmpty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  friendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  statChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.round,
    backgroundColor: colors.skySoft,
  },
  streakChip: {
    backgroundColor: colors.coralSoft,
  },
  moreButton: {
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  pressed: {
    opacity: 0.6,
  },
});
