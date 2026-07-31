import { SignOutButton } from '@/components/auth';
import { AppScreen, AppText, GlassCard } from '@/components/ui';

export default function OnboardingSetupScreen() {
  return (
    <AppScreen contentContainerStyle={{ justifyContent: 'center', gap: 20 }} tone="mint">
      <GlassCard style={{ gap: 16 }} tone="mint">
        <AppText tone="mint" variant="caption">
          CUENTA LISTA
        </AppText>
        <AppText variant="display">Ahora conozcámonos</AppText>
        <AppText tone="muted">
          Tu cuenta Free y tu progreso inicial ya están seguros. La configuración guiada llega en
          los próximos pasos del MVP.
        </AppText>
        <SignOutButton fullWidth variant="secondary" />
      </GlassCard>
    </AppScreen>
  );
}
