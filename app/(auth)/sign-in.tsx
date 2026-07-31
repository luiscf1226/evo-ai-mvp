import { PlaceholderScreen } from '@/components/ui/placeholder-screen';
import { ROUTES } from '@/lib/constants/routes';

export default function SignInScreen() {
  return (
    <PlaceholderScreen
      group="(auth)"
      title="Sign in"
      description="Aqui vivira el login con email, el sign up y el manejo de sesion contra Convex."
      builtBy="Issue 05"
      links={[{ label: '← Volver al inicio', href: ROUTES.root }]}
    />
  );
}
