import { PlaceholderScreen } from '@/components/ui/placeholder-screen';
import { ROUTES } from '@/lib/constants/routes';

export default function HomeTabScreen() {
  return (
    <PlaceholderScreen
      group="(tabs) · pantalla 4"
      title="Home: Pet Mission Hub"
      description="El pet queda al centro y coordina 2-3 misiones como burbujas a su alrededor, mas XP, coins, racha y conversacion. Nunca una lista larga."
      builtBy="Issues 18-20"
      links={[{ label: '← Volver al inicio', href: ROUTES.root }]}
    />
  );
}
