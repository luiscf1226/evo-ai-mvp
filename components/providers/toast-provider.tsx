import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Toast } from '@/components/ui/toast';
import {
  createToastItem,
  MAX_VISIBLE_TOASTS,
  setToastListener,
  showToast as showToastImperative,
  toastIdentity,
  type ToastInput,
  type ToastItem,
} from '@/lib/toast/toast';
import { spacing } from '@/lib/theme';

type ToastContextValue = {
  showToast: (input: ToastInput) => void;
  dismissToast: (id: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const recentIdentities = useRef(new Map<string, number>());

  const clearTimer = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const dismissToast = useCallback(
    (id: string) => {
      clearTimer(id);
      setToasts((current) => current.filter((toast) => toast.id !== id));
    },
    [clearTimer],
  );

  const enqueue = useCallback(
    (input: ToastInput) => {
      const identity = toastIdentity(input);
      const now = Date.now();
      const lastSeen = recentIdentities.current.get(identity);
      if (lastSeen && now - lastSeen < 1200) return;
      recentIdentities.current.set(identity, now);

      const item = createToastItem(input);
      setToasts((current) => {
        const next = [...current, item];
        if (next.length <= MAX_VISIBLE_TOASTS) return next;
        const overflow = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
        for (const stale of overflow) clearTimer(stale.id);
        return next.slice(-MAX_VISIBLE_TOASTS);
      });

      if (item.durationMs > 0) {
        const timer = setTimeout(() => dismissToast(item.id), item.durationMs);
        timers.current.set(item.id, timer);
      }
    },
    [clearTimer, dismissToast],
  );

  useEffect(() => {
    setToastListener(enqueue);
    const activeTimers = timers.current;
    return () => {
      setToastListener(null);
      for (const timer of activeTimers.values()) clearTimeout(timer);
      activeTimers.clear();
    };
  }, [enqueue]);

  const value = useMemo(
    () => ({
      showToast: enqueue,
      dismissToast,
    }),
    [dismissToast, enqueue],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <View
        pointerEvents="box-none"
        style={[styles.host, { paddingTop: Math.max(insets.top, spacing.sm) + spacing.xs }]}
      >
        {toasts.map((toast) => (
          <Toast key={toast.id} onDismiss={dismissToast} toast={toast} />
        ))}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context;
}

/** Safe imperative helper — no-ops until ToastProvider mounts. */
export const showToast = showToastImperative;

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
});
