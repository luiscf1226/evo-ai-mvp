import { PlaceholderScreen } from '@/components/ui/placeholder-screen';
import { ROUTES } from '@/lib/constants/routes';

export default function FriendsTabScreen() {
  return (
    <PlaceholderScreen
      group="(tabs) · pantalla 6a"
      title="Amigos"
      description="Amigos, retos compartidos y un leaderboard simple, sin convertirse en red social."
      builtBy="Issues 28 y 29"
      links={[{ label: '← Volver al inicio', href: ROUTES.root }]}
    />
  );
}
