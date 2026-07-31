import { PlaceholderScreen } from '@/components/ui/placeholder-screen';
import { ROUTES } from '@/lib/constants/routes';

export default function ProfileTabScreen() {
  return (
    <PlaceholderScreen
      group="(tabs) · pantalla 6b"
      title="Perfil"
      description="Preferencias, plan Free/Pro/Max, notificaciones y controles de privacidad."
      builtBy="Issues 06, 26 y 32"
      links={[{ label: '← Volver al inicio', href: ROUTES.root }]}
    />
  );
}
