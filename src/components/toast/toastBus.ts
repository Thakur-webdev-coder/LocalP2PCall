export type ToastTone = 'error' | 'warning' | 'info' | 'success';

export type ToastAction = {
  label: string;
  onPress: () => void;
};

export type ToastPayload = {
  title?: string;
  message: string;
  tone?: ToastTone;
  durationMs?: number;
  action?: ToastAction;
};

type ToastListener = (payload: ToastPayload | null) => void;

let listener: ToastListener | null = null;

export function setToastListener(next: ToastListener | null): void {
  listener = next;
}

export function showToast(payload: ToastPayload): void {
  listener?.(payload);
}

export function hideToast(): void {
  listener?.(null);
}
