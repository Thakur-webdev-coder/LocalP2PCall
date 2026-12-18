export const HEARTBEAT_INTERVAL_MS = 3_000;
export const HEARTBEAT_TIMEOUT_MS = 9_000;

export function isHeartbeatTimedOut(args: {
  lastPongAtMs: number;
  nowMs: number;
}): boolean {
  return args.nowMs - args.lastPongAtMs >= HEARTBEAT_TIMEOUT_MS;
}

export function createPingPayload(seq: number): Record<string, unknown> {
  return {seq, kind: 'heartbeat'};
}

export function createCallReadyPayload(): Record<string, unknown> {
  return {kind: 'call-ready'};
}

export function isHeartbeatPayload(
  payload: Record<string, unknown> | undefined,
): boolean {
  return payload?.kind === 'heartbeat';
}

export function isCallReadyPayload(
  payload: Record<string, unknown> | undefined,
): boolean {
  return payload?.kind === 'call-ready';
}
