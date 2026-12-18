import type {
  CallFailureReason,
  CallState,
  ConnectionStatus,
} from '../types/call';

export type CallEvent =
  | { type: 'START_HOSTING' }
  | { type: 'START_DISCOVERING' }
  | { type: 'SIGNALING_CONNECTING' }
  | { type: 'INCOMING_CALL'; peerName: string }
  | { type: 'OUTGOING_CALL'; peerName: string }
  | { type: 'CALL_ACCEPTED' }
  | { type: 'CALL_REJECTED' }
  | { type: 'NEGOTIATION_STARTED' }
  | { type: 'MEDIA_CONNECTED' }
  | { type: 'PEER_LOST' }
  | { type: 'RECONNECT_STARTED' }
  | { type: 'RECONNECT_SUCCEEDED' }
  | { type: 'FAIL'; reason: CallFailureReason }
  | { type: 'END' }
  | { type: 'RESET' };

export type CallMachineContext = {
  state: CallState;
  connectionStatus: ConnectionStatus;
  peerName: string | null;
  failureReason: CallFailureReason | null;
};

export const initialCallMachineContext: CallMachineContext = {
  state: 'idle',
  connectionStatus: 'offline',
  peerName: null,
  failureReason: null,
};

const TERMINAL_STATES: ReadonlySet<CallState> = new Set(['failed', 'ended']);

function canTransition(from: CallState, event: CallEvent['type']): boolean {
  if (event === 'RESET') {
    return true;
  }
  if (TERMINAL_STATES.has(from)) {
    return false;
  }
  return true;
}

export function reduceCallState(
  context: CallMachineContext,
  event: CallEvent,
): CallMachineContext {
  if (!canTransition(context.state, event.type)) {
    return context;
  }

  switch (event.type) {
    case 'START_HOSTING':
      return {
        ...context,
        state: 'hosting',
        connectionStatus: 'advertising',
        peerName: null,
        failureReason: null,
      };
    case 'START_DISCOVERING':
      return {
        ...context,
        state: 'discovering',
        connectionStatus: 'discovering',
        peerName: null,
        failureReason: null,
      };
    case 'SIGNALING_CONNECTING':
      return {
        ...context,
        state: 'connecting',
        connectionStatus: 'signaling_connected',
        failureReason: null,
      };
    case 'INCOMING_CALL':
      return {
        ...context,
        state: 'ringing_in',
        connectionStatus: 'signaling_connected',
        peerName: event.peerName,
        failureReason: null,
      };
    case 'OUTGOING_CALL':
      return {
        ...context,
        state: 'ringing_out',
        connectionStatus: 'signaling_connected',
        peerName: event.peerName,
        failureReason: null,
      };
    case 'CALL_ACCEPTED':
    case 'NEGOTIATION_STARTED':
      return {
        ...context,
        state: 'negotiating',
        connectionStatus: 'ice_checking',
        failureReason: null,
      };
    case 'CALL_REJECTED':
      return {
        ...context,
        state: 'ended',
        connectionStatus: 'failed',
        failureReason: 'rejected',
      };
    case 'MEDIA_CONNECTED':
      return {
        ...context,
        state: 'connected',
        connectionStatus: 'ice_connected',
        failureReason: null,
      };
    case 'PEER_LOST':
    case 'RECONNECT_STARTED':
      return {
        ...context,
        state: 'reconnecting',
        connectionStatus: 'reconnecting',
      };
    case 'RECONNECT_SUCCEEDED':
      return {
        ...context,
        state: 'connected',
        connectionStatus: 'ice_connected',
        failureReason: null,
      };
    case 'FAIL':
      return {
        ...context,
        state: 'failed',
        connectionStatus: 'failed',
        failureReason: event.reason,
      };
    case 'END':
      return {
        ...context,
        state: 'ended',
        connectionStatus: 'offline',
        failureReason: null,
      };
    case 'RESET':
      return { ...initialCallMachineContext };
    default: {
      const _exhaustive: never = event;
      return _exhaustive;
    }
  }
}
