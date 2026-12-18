import {showToast, type ToastAction, type ToastTone} from './toastBus';

export function showAppToast(
  title: string,
  message: string,
  options?: {
    tone?: ToastTone;
    durationMs?: number;
    action?: ToastAction;
  },
): void {
  showToast({
    title,
    message,
    tone: options?.tone ?? 'error',
    durationMs: options?.durationMs,
    action: options?.action,
  });
}
