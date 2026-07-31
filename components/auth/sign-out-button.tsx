import { useAuthActions } from '@convex-dev/auth/react';
import { useState } from 'react';

import { AppButton, type AppButtonProps } from '@/components/ui';

export function SignOutButton(props: Omit<AppButtonProps, 'label' | 'loading' | 'onPress'>) {
  const { signOut } = useAuthActions();
  const [loading, setLoading] = useState(false);

  return (
    <AppButton
      {...props}
      label="Cerrar sesión"
      loading={loading}
      onPress={() => {
        setLoading(true);
        void signOut().finally(() => setLoading(false));
      }}
    />
  );
}
