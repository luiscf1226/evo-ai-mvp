import { PlaceholderScreen } from '@/components/ui/placeholder-screen';
import { ROUTES } from '@/lib/constants/routes';

export default function ProgressTabScreen() {
  return (
    <PlaceholderScreen
      group="(tabs) · pantalla 5"
      title="Progreso y evolucion"
      description="Nivel, XP, coins, rachas, avance por objetivo y la evolucion del avatar no humano con sus desbloqueos."
      builtBy="Issues 24 y 25"
      links={[{ label: '← Volver al inicio', href: ROUTES.root }]}
    />
  );
}
