import { PlaceholderScreen } from '@/components/ui/placeholder-screen';
import { ROUTES } from '@/lib/constants/routes';

export default function HomeTabScreen() {
  return (
    <PlaceholderScreen
      group="(tabs) · home"
      title="Home pet-first"
      description="El pet quedara al centro y coordinara 2-3 misiones diarias, XP, coins, racha y conversaciones."
      builtBy="Issues 18-20"
      links={[{ label: '← Volver al inicio', href: ROUTES.root }]}
    />
  );
}
