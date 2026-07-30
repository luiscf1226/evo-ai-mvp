import { PlaceholderScreen } from '@/components/ui/placeholder-screen';
import { ROUTES } from '@/lib/constants/routes';

export default function OnboardingWelcomeScreen() {
  return (
    <PlaceholderScreen
      group="(onboarding)"
      title="Bienvenida"
      description="Aqui se eligen areas de vida y objetivos, y luego se genera el primer plan con IA desde el backend."
      builtBy="Issues 09-13"
      links={[{ label: '← Volver al inicio', href: ROUTES.root }]}
    />
  );
}
