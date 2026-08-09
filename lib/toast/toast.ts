export type ToastTone = 'success' | 'info' | 'warning' | 'error';

export type ToastAction = {
  label: string;
  onPress: () => void;
};

export type ToastInput = {
  title: string;
  body?: string;
  tone?: ToastTone;
  durationMs?: number;
  action?: ToastAction;
};

export type ToastItem = ToastInput & {
  id: string;
  tone: ToastTone;
  durationMs: number;
};

type ToastListener = (input: ToastInput) => void;

let listener: ToastListener | null = null;
let toastSequence = 0;

export const DEFAULT_TOAST_DURATION_MS = 3400;
export const MAX_VISIBLE_TOASTS = 2;

export function setToastListener(next: ToastListener | null) {
  listener = next;
}

/** Imperative entry point usable outside React (mutations, async handlers). */
export function showToast(input: ToastInput): void {
  listener?.(input);
}

export function createToastItem(input: ToastInput): ToastItem {
  toastSequence += 1;
  return {
    ...input,
    id: `toast-${toastSequence}-${Date.now()}`,
    tone: input.tone ?? 'info',
    durationMs: input.durationMs ?? DEFAULT_TOAST_DURATION_MS,
  };
}

/** Coalesce key so rapid identical toasts do not stack. */
export function toastIdentity(input: Pick<ToastInput, 'title' | 'body' | 'tone'>): string {
  return `${input.tone ?? 'info'}|${input.title}|${input.body ?? ''}`;
}
