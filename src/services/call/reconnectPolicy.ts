export const RECONNECT_MAX_ATTEMPTS = 5;
export const RECONNECT_BUDGET_MS = 30_000;
export const RECONNECT_BASE_DELAY_MS = 1_000;
export const RECONNECT_MAX_DELAY_MS = 8_000;

/**
 * Exponential backoff delays: 1s, 2s, 4s, 8s, 8s…
 * attempt is 0-based.
 */
export function reconnectDelayMs(attempt: number): number {
  const exp = Math.max(0, attempt);
  const delay = RECONNECT_BASE_DELAY_MS * 2 ** exp;
  return Math.min(delay, RECONNECT_MAX_DELAY_MS);
}

export function canAttemptReconnect(args: {
  attempt: number;
  startedAtMs: number;
  nowMs: number;
}): boolean {
  if (args.attempt >= RECONNECT_MAX_ATTEMPTS) {
    return false;
  }
  return args.nowMs - args.startedAtMs < RECONNECT_BUDGET_MS;
}
