import { useQuery } from 'convex/react';
import { StyleSheet, View } from 'react-native';

import { api } from '@/convex/_generated/api';
import { colors, radius, spacing } from '@/lib/theme';

import { isConvexConfigured } from '@/components/providers';
import { AppText, GlassCard } from '@/components/ui';

export function ConvexHealthCard() {
  if (!isConvexConfigured) {
    return (
      <HealthCard
        detail="Ejecuta npm run convex:dev y reinicia Expo para conectar tu deployment."
        label="Configuración pendiente"
        status="setup"
      />
    );
  }

  return <LiveConvexHealthCard />;
}

function LiveConvexHealthCard() {
  const health = useQuery(api.health.healthCheck);

  if (health === undefined) {
    return (
      <HealthCard
        detail="Consultando health:healthCheck en el deployment de desarrollo."
        label="Conectando con Convex"
        status="loading"
      />
    );
  }

  return (
    <HealthCard
      detail={`${health.service} · schema activo · API v${health.version}`}
      label="Backend online"
      status="online"
    />
  );
}

type HealthCardProps = {
  detail: string;
  label: string;
  status: 'loading' | 'online' | 'setup';
};

const statusConfig = {
  loading: {
    dot: colors.sky,
    eyebrow: 'Query en curso',
    tone: 'sky',
  },
  online: {
    dot: colors.success,
    eyebrow: 'Convex foundation',
    tone: 'mint',
  },
  setup: {
    dot: colors.warning,
    eyebrow: 'Convex foundation',
    tone: 'default',
  },
} as const;

function HealthCard({ detail, label, status }: HealthCardProps) {
  const configuration = statusConfig[status];

  return (
    <GlassCard
      accessibilityLabel={`${label}. ${detail}`}
      style={styles.card}
      tone={configuration.tone}
    >
      <View style={styles.statusIcon}>
        <View style={[styles.statusDot, { backgroundColor: configuration.dot }]} />
        <View style={styles.statusRing} />
      </View>
      <View style={styles.copy}>
        <AppText variant="overline" tone={status === 'online' ? 'mint' : 'muted'}>
          {configuration.eyebrow}
        </AppText>
        <AppText variant="h3">{label}</AppText>
        <AppText variant="caption" tone="muted">
          {detail}
        </AppText>
        <AppText variant="caption" tone="muted" style={styles.queryText}>
          health:healthCheck
        </AppText>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
  },
  statusIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: radius.round,
  },
  statusRing: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderRadius: radius.round,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  queryText: {
    marginTop: 2,
    fontWeight: '700',
    opacity: 0.72,
  },
});
