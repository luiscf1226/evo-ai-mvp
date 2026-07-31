import { PlaceholderScreen } from '@/components/ui/placeholder-screen';
import { ROUTES } from '@/lib/constants/routes';

export default function WelcomeScreen() {
  return (
    <PlaceholderScreen
      group="(auth) · pantalla 1"
      title="Bienvenida"
      description="Logo, pet visible con su aura de progreso, la promesa principal y el boton Comenzar mi evolucion."
      builtBy="Issues 02 y 05"
      links={[
        { label: 'Ir a sign in →', href: ROUTES.auth.signIn },
        { label: '← Volver al inicio', href: ROUTES.root },
      ]}
    />
  );
}
