import {
  initialCallMachineContext,
  reduceCallState,
} from '../src/state/callStateMachine';

describe('callStateMachine', () => {
  it('starts hosting from idle', () => {
    const next = reduceCallState(initialCallMachineContext, {
      type: 'START_HOSTING',
    });
    expect(next.state).toBe('hosting');
    expect(next.connectionStatus).toBe('advertising');
  });

  it('moves host through accept into negotiating', () => {
    let ctx = reduceCallState(initialCallMachineContext, {
      type: 'START_HOSTING',
    });
    ctx = reduceCallState(ctx, {
      type: 'INCOMING_CALL',
      peerName: 'Client A',
    });
    expect(ctx.state).toBe('ringing_in');
    expect(ctx.peerName).toBe('Client A');

    ctx = reduceCallState(ctx, { type: 'CALL_ACCEPTED' });
    expect(ctx.state).toBe('negotiating');
    expect(ctx.connectionStatus).toBe('ice_checking');
  });

  it('ignores events after failed until reset', () => {
    let ctx = reduceCallState(initialCallMachineContext, {
      type: 'FAIL',
      reason: 'busy',
    });
    expect(ctx.state).toBe('failed');

    ctx = reduceCallState(ctx, { type: 'START_HOSTING' });
    expect(ctx.state).toBe('failed');

    ctx = reduceCallState(ctx, { type: 'RESET' });
    expect(ctx).toEqual(initialCallMachineContext);
  });

  it('moves connected → reconnecting → connected', () => {
    let ctx = reduceCallState(initialCallMachineContext, {
      type: 'START_HOSTING',
    });
    ctx = reduceCallState(ctx, {
      type: 'INCOMING_CALL',
      peerName: 'Client A',
    });
    ctx = reduceCallState(ctx, { type: 'CALL_ACCEPTED' });
    ctx = reduceCallState(ctx, { type: 'MEDIA_CONNECTED' });
    expect(ctx.state).toBe('connected');

    ctx = reduceCallState(ctx, { type: 'RECONNECT_STARTED' });
    expect(ctx.state).toBe('reconnecting');
    expect(ctx.connectionStatus).toBe('reconnecting');

    ctx = reduceCallState(ctx, { type: 'RECONNECT_SUCCEEDED' });
    expect(ctx.state).toBe('connected');
    expect(ctx.connectionStatus).toBe('ice_connected');
  });

  it('fails reconnect with a clear reason', () => {
    let ctx = reduceCallState(initialCallMachineContext, {
      type: 'MEDIA_CONNECTED',
    });
    ctx = reduceCallState(ctx, { type: 'RECONNECT_STARTED' });
    ctx = reduceCallState(ctx, {
      type: 'FAIL',
      reason: 'reconnect_timeout',
    });
    expect(ctx.state).toBe('failed');
    expect(ctx.failureReason).toBe('reconnect_timeout');
  });
});
