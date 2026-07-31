import { PlaceholderScreen } from '@/components/ui/placeholder-screen';
import { ROUTES } from '@/lib/constants/routes';

export default function NotFoundScreen() {
  return (
    <PlaceholderScreen
      group="404"
      title="Ruta no encontrada"
      description="Esta pantalla no existe. Revisa las constantes en lib/constants/routes.ts."
      builtBy="—"
      links={[{ label: '← Volver al inicio', href: ROUTES.root }]}
    />
  );
}
