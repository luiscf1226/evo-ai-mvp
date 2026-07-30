import { PlaceholderScreen } from '@/components/ui/placeholder-screen';
import { ROUTES } from '@/lib/constants/routes';

export default function PlanPreviewScreen() {
  return (
    <PlaceholderScreen
      group="(onboarding) · pantalla 3"
      title="Plan generado por IA"
      description="Preview del plan que devuelve el backend, con opciones de aceptar o regenerar."
      builtBy="Issues 12 y 13"
      links={[
        { label: 'Entrar a la app →', href: ROUTES.tabs.home },
        { label: '← Volver al inicio', href: ROUTES.root },
      ]}
    />
  );
}
