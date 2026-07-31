import { Redirect } from 'expo-router';

import { ROUTES } from '@/lib/constants/routes';

export default function IndexScreen() {
  return <Redirect href={ROUTES.auth.welcome} />;
}
