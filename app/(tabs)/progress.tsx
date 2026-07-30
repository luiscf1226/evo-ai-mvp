import { PlaceholderScreen } from '@/components/ui/placeholder-screen';
import { ROUTES } from '@/lib/constants/routes';

export default function ProgressTabScreen() {
  return (
    <PlaceholderScreen
      group="(tabs) · progreso"
      title="Progreso"
      description="Aqui se veran nivel, XP, rachas, avance por objetivo y desbloqueos del avatar."
      builtBy="Issue 24"
      links={[{ label: '← Volver al inicio', href: ROUTES.root }]}
    />
  );
}
