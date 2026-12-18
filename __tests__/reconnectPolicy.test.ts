import {
  canAttemptReconnect,
  reconnectDelayMs,
  RECONNECT_BUDGET_MS,
  RECONNECT_MAX_ATTEMPTS,
} from '../src/services/call/reconnectPolicy';
import {
  createCallReadyPayload,
  createPingPayload,
  isCallReadyPayload,
  isHeartbeatTimedOut,
  HEARTBEAT_TIMEOUT_MS,
} from '../src/services/call/heartbeat';

describe('reconnectPolicy', () => {
  it('uses exponential backoff capped at max', () => {
    expect(reconnectDelayMs(0)).toBe(1000);
    expect(reconnectDelayMs(1)).toBe(2000);
    expect(reconnectDelayMs(2)).toBe(4000);
    expect(reconnectDelayMs(3)).toBe(8000);
    expect(reconnectDelayMs(4)).toBe(8000);
  });

  it('stops after max attempts or budget', () => {
    const startedAtMs = 1_000;
    expect(
      canAttemptReconnect({
        attempt: 0,
        startedAtMs,
        nowMs: startedAtMs + 100,
      }),
    ).toBe(true);
    expect(
      canAttemptReconnect({
        attempt: RECONNECT_MAX_ATTEMPTS,
        startedAtMs,
        nowMs: startedAtMs + 100,
      }),
    ).toBe(false);
    expect(
      canAttemptReconnect({
        attempt: 0,
        startedAtMs,
        nowMs: startedAtMs + RECONNECT_BUDGET_MS,
      }),
    ).toBe(false);
  });
});

describe('heartbeat', () => {
  it('builds heartbeat ping payloads', () => {
    expect(createPingPayload(3)).toEqual({seq: 3, kind: 'heartbeat'});
  });

  it('recognizes call-ready payloads', () => {
    expect(isCallReadyPayload(createCallReadyPayload())).toBe(true);
    expect(isCallReadyPayload(createPingPayload(1))).toBe(false);
  });

  it('detects heartbeat timeout', () => {
    const lastPongAtMs = 10_000;
    expect(
      isHeartbeatTimedOut({
        lastPongAtMs,
        nowMs: lastPongAtMs + HEARTBEAT_TIMEOUT_MS - 1,
      }),
    ).toBe(false);
    expect(
      isHeartbeatTimedOut({
        lastPongAtMs,
        nowMs: lastPongAtMs + HEARTBEAT_TIMEOUT_MS,
      }),
    ).toBe(true);
  });
});
