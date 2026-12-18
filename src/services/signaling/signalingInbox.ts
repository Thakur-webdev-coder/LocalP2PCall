import type {SignalingMessage, SignalingMessageType} from '../../types/signaling';

const WEBRTC_TYPES: ReadonlySet<SignalingMessageType> = new Set([
  'offer',
  'answer',
  'ice-candidate',
]);

type Listener = (message: SignalingMessage) => void;

const buffer: SignalingMessage[] = [];
const listeners = new Set<Listener>();

export function isWebRtcSignalingMessage(message: SignalingMessage): boolean {
  return WEBRTC_TYPES.has(message.type);
}

export function publishSignalingMessage(message: SignalingMessage): void {
  if (!isWebRtcSignalingMessage(message)) {
    return;
  }
  if (listeners.size === 0) {
    buffer.push(message);
    return;
  }
  listeners.forEach(listener => {
    listener(message);
  });
}

export function subscribeSignalingInbox(listener: Listener): () => void {
  listeners.add(listener);
  if (buffer.length > 0) {
    const queued = buffer.splice(0, buffer.length);
    queued.forEach(message => {
      listener(message);
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

export function clearSignalingInbox(): void {
  buffer.splice(0, buffer.length);
}
