import { PlaceholderScreen } from '@/components/ui/placeholder-screen';
import { ROUTES } from '@/lib/constants/routes';

export default function OnboardingSetupScreen() {
  return (
    <PlaceholderScreen
      group="(onboarding) · pantalla 2"
      title="Setup inicial"
      description="Seleccion de areas de vida y del objetivo principal, guiada por el pet."
      builtBy="Issues 09 y 10"
      links={[
        { label: 'Ver plan generado →', href: ROUTES.onboarding.planPreview },
        { label: '← Volver al inicio', href: ROUTES.root },
      ]}
    />
  );
}
